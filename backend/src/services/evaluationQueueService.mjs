import crypto from 'node:crypto';
import { Queue, QueueEvents } from 'bullmq';
import { SERVER_CONFIG } from '../config/envConfig.mjs';
import {
  buildRedisOptions,
  createRedisClient,
  createThrottledRedisLogger,
  probeRedisConnection,
} from '../config/redisConfig.mjs';

let sharedQueue = null;
let sharedQueueEvents = null;
let sharedCommandRedis = null;
let redisReady = false;

function getCommandRedis() {
  if (!sharedCommandRedis) {
    sharedCommandRedis = createRedisClient('queue-cmd');
    sharedCommandRedis.on('ready', () => {
      redisReady = true;
    });
    sharedCommandRedis.on('end', () => {
      redisReady = false;
    });
    sharedCommandRedis.on('close', () => {
      redisReady = false;
    });
  }
  return sharedCommandRedis;
}

export function getEvaluationQueue() {
  if (!sharedQueue) {
    getCommandRedis();
    const queueLogger = createThrottledRedisLogger('[LexiBand BullMQ Queue]');
    sharedQueue = new Queue(SERVER_CONFIG.queue.name, {
      connection: buildRedisOptions(),
      defaultJobOptions: {
        attempts: SERVER_CONFIG.queue.maxAttempts,
        backoff: {
          type: 'exponential',
          delay: 3000,
        },
        removeOnComplete: {
          age: Math.floor(SERVER_CONFIG.queue.jobTtlMs / 1000),
          count: 500,
        },
        removeOnFail: {
          age: Math.floor(SERVER_CONFIG.queue.jobTtlMs / 1000),
          count: 200,
        },
      },
    });
    sharedQueue.on('error', (err) => queueLogger.warn(err));
  }
  return sharedQueue;
}

export function getEvaluationQueueEvents() {
  if (!sharedQueueEvents) {
    const eventsLogger = createThrottledRedisLogger('[LexiBand BullMQ Events]');
    sharedQueueEvents = new QueueEvents(SERVER_CONFIG.queue.name, {
      connection: buildRedisOptions(),
    });
    sharedQueueEvents.on('error', (err) => eventsLogger.warn(err));
  }
  return sharedQueueEvents;
}

export async function ensureRedisHealthy(timeoutMs = 1500) {
  try {
    // When no healthy command client is connected yet, probe cleanly without
    // spawning a persistent background reconnect loop on offline environments.
    if (!sharedCommandRedis || sharedCommandRedis.status !== 'ready') {
      const probe = await probeRedisConnection(timeoutMs);
      if (!probe.ok) {
        redisReady = false;
        return false;
      }
    }

    const cmd = getCommandRedis();
    const res = await Promise.race([
      cmd.ping(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('REDIS_PING_TIMEOUT')), timeoutMs)),
    ]);
    redisReady = res === 'PONG';
    return redisReady;
  } catch {
    redisReady = false;
    return false;
  }
}

export function isRedisHealthy() {
  return redisReady;
}

export function signJobAccessToken(jobId, ownerEmail = '') {
  const payload = `${String(jobId)}::${String(ownerEmail || '').toLowerCase()}`;
  return crypto
    .createHmac('sha256', SERVER_CONFIG.auth.secret)
    .update(payload)
    .digest('base64url');
}

export function verifyJobAccessToken(token, jobId, ownerEmail = '') {
  if (!token || typeof token !== 'string' || !jobId) return false;
  const expected = signJobAccessToken(jobId, ownerEmail);
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Removes internal AI model / provider metadata before persisting or serving results.
 */
export function sanitizeEvaluationEnvelope(rawResult) {
  if (!rawResult || typeof rawResult !== 'object') {
    return { status: 'error', message: 'Invalid evaluation output.' };
  }
  return {
    status: rawResult.status || 'error',
    ...(rawResult.status === 'unconfigured'
      ? { message: 'Automated examiner scoring is currently in local rubric mode.' }
      : rawResult.message
        ? { message: rawResult.message }
        : {}),
    ...(rawResult.evaluation !== undefined ? { evaluation: rawResult.evaluation } : {}),
  };
}

export async function enqueueEvaluationJob({
  module,
  action = 'evaluate',
  payload,
  ownerEmail = '',
  attemptId = null,
}) {
  const queue = getEvaluationQueue();
  const cmd = getCommandRedis();

  const waitingCount = await queue.getWaitingCount();
  if (waitingCount >= SERVER_CONFIG.queue.maxDepth) {
    return { rejected: 'queue_full', waitingCount };
  }

  const normalizedOwner = String(ownerEmail || '').trim().toLowerCase();
  const payloadDigest = crypto
    .createHash('sha256')
    .update(`${normalizedOwner}::${module}::${action}::${JSON.stringify(payload).slice(0, 8192)}`)
    .digest('hex')
    .slice(0, 20);
  const dedupRedisKey = `${SERVER_CONFIG.queue.name}:dedup:${payloadDigest}`;

  // Check short 10s dedup window so accidental double-clicks reuse active job cleanly
  const existingActiveId = await cmd.get(dedupRedisKey);
  if (existingActiveId) {
    const existingJob = await queue.getJob(existingActiveId);
    if (existingJob) {
      const state = await existingJob.getState();
      if (state === 'waiting' || state === 'active' || state === 'delayed') {
        return {
          status: state === 'active' ? 'processing' : 'queued',
          jobId: existingJob.id,
          jobToken: signJobAccessToken(existingJob.id, normalizedOwner),
          queuePosition: Math.max(1, waitingCount),
          deduplicated: true,
        };
      }
    }
  }

  const jobId = `eval_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  const job = await queue.add(
    `${module}:${action}`,
    {
      module,
      action,
      payload,
      ownerEmail: normalizedOwner || null,
      attemptId: attemptId || null,
      submittedAt: new Date().toISOString(),
    },
    { jobId },
  );

  await cmd.set(dedupRedisKey, String(job.id), 'EX', 10);

  return {
    status: 'queued',
    jobId: String(job.id),
    jobToken: signJobAccessToken(String(job.id), normalizedOwner),
    queuePosition: Math.max(1, waitingCount + 1),
    deduplicated: false,
  };
}

export async function getQueuedJobStatus(jobId) {
  const queue = getEvaluationQueue();
  const job = await queue.getJob(jobId);
  if (!job) return null;

  const state = await job.getState();
  const ownerEmail = String(job.data?.ownerEmail || '');

  if (state === 'completed') {
    return {
      found: true,
      ownerEmail,
      jobId: String(job.id),
      status: 'completed',
      attemptsMade: job.attemptsMade || 1,
      result: sanitizeEvaluationEnvelope(job.returnvalue),
    };
  }

  if (state === 'failed') {
    return {
      found: true,
      ownerEmail,
      jobId: String(job.id),
      status: 'failed',
      attemptsMade: job.attemptsMade || 1,
      message: 'Automated examiner queue could not complete this review. Please try again.',
    };
  }

  if (state === 'active') {
    return {
      found: true,
      ownerEmail,
      jobId: String(job.id),
      status: 'processing',
      attemptsMade: job.attemptsMade || 0,
      progress: typeof job.progress === 'number' ? job.progress : 25,
    };
  }

  const waiting = await queue.getWaiting(0, 50);
  const idx = waiting.findIndex((w) => String(w.id) === String(job.id));
  return {
    found: true,
    ownerEmail,
    jobId: String(job.id),
    status: 'queued',
    queuePosition: idx >= 0 ? idx + 1 : 1,
    attemptsMade: job.attemptsMade || 0,
  };
}

export function subscribeToEvaluationJob(jobId, onEvent) {
  const events = getEvaluationQueueEvents();

  const onActive = ({ jobId: id }) => {
    if (String(id) === String(jobId)) {
      onEvent({ type: 'status', status: 'processing', jobId: String(id) });
    }
  };
  const onCompleted = async ({ jobId: id }) => {
    if (String(id) === String(jobId)) {
      const snap = await getQueuedJobStatus(String(jobId));
      onEvent({
        type: 'completed',
        status: 'completed',
        jobId: String(id),
        result: snap?.result ?? { status: 'ok' },
      });
    }
  };
  const onFailed = ({ jobId: id }) => {
    if (String(id) === String(jobId)) {
      onEvent({
        type: 'failed',
        status: 'failed',
        jobId: String(id),
        message: 'Automated examiner queue could not complete this review. Please try again.',
      });
    }
  };

  events.on('active', onActive);
  events.on('completed', onCompleted);
  events.on('failed', onFailed);

  return () => {
    events.off('active', onActive);
    events.off('completed', onCompleted);
    events.off('failed', onFailed);
  };
}

export async function closeQueueConnections() {
  redisReady = false;
  await Promise.allSettled([
    sharedQueue?.close(),
    sharedQueueEvents?.close(),
    sharedCommandRedis?.status === 'ready'
      ? sharedCommandRedis.quit()
      : sharedCommandRedis?.disconnect(false),
  ]);
  sharedQueue = null;
  sharedQueueEvents = null;
  sharedCommandRedis = null;
}
