import Redis from 'ioredis';
import { SERVER_CONFIG } from './envConfig.mjs';

export function buildRedisOptions(overrides = {}) {
  const parsed = new URL(SERVER_CONFIG.redis.url);
  const dbNum = parsed.pathname && parsed.pathname.length > 1
    ? Number(parsed.pathname.slice(1))
    : 0;

  return {
    host: parsed.hostname || '127.0.0.1',
    port: parsed.port ? Number(parsed.port) : 6379,
    ...(parsed.username ? { username: decodeURIComponent(parsed.username) } : {}),
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
    ...(Number.isFinite(dbNum) && dbNum >= 0 ? { db: dbNum } : {}),
    ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    retryStrategy(times) {
      return Math.min(times * 250, 3000);
    },
    ...overrides,
  };
}

/**
 * Deduplicates and throttles repeated Redis connection error logs so transient
 * outages do not flood console output on every reconnect backoff tick.
 */
export function createThrottledRedisLogger(prefix, cooldownMs = 30000) {
  let lastMessage = '';
  let lastLoggedAt = 0;

  return {
    warn(err) {
      const message = err instanceof Error ? err.message : String(err);
      const now = Date.now();
      if (message === lastMessage && now - lastLoggedAt < cooldownMs) {
        return;
      }
      lastMessage = message;
      lastLoggedAt = now;
      console.warn(prefix, message);
    },
    reset() {
      lastMessage = '';
      lastLoggedAt = 0;
    },
  };
}

/**
 * Performs a single-shot PING against Redis without starting a background
 * reconnect loop, returning the real socket/auth error when unreachable.
 */
export async function probeRedisConnection(timeoutMs = 1500) {
  const client = new Redis(
    buildRedisOptions({
      lazyConnect: true,
      connectTimeout: timeoutMs,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 0,
      enableReadyCheck: false,
      retryStrategy: () => null,
      reconnectOnError: () => false,
    }),
  );

  let lastSocketError = null;
  client.on('error', (err) => {
    lastSocketError = err;
  });

  try {
    await Promise.race([
      (async () => {
        await client.connect();
        const reply = await client.ping();
        if (reply !== 'PONG') {
          throw new Error(`Unexpected Redis PING response: ${String(reply)}`);
        }
      })(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('REDIS_PING_TIMEOUT')), timeoutMs),
      ),
    ]);
    return { ok: true, error: null };
  } catch (err) {
    const rootErr = lastSocketError || err;
    return {
      ok: false,
      error: rootErr instanceof Error ? rootErr.message : String(rootErr),
    };
  } finally {
    try {
      client.disconnect(false);
    } catch {
      // Ignore cleanup errors on failed probes
    }
  }
}

export function createRedisClient(label = 'shared', overrides = {}) {
  const logger = createThrottledRedisLogger(`[LexiBand Redis:${label}]`);
  const client = new Redis(buildRedisOptions(overrides));
  client.on('ready', () => logger.reset());
  client.on('error', (err) => logger.warn(err));
  return client;
}
