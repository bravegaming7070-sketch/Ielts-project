import net from 'node:net';
import mongoose from 'mongoose';
import { SERVER_CONFIG } from './envConfig.mjs';

let lastDbError = null;
let inFlightConnect = null;
let lastAttemptAt = 0;

function parseStandardMongoEndpoints(uri) {
  if (!uri || !uri.startsWith('mongodb://')) return null;
  const withoutScheme = uri.slice('mongodb://'.length);
  const authorityEnd = withoutScheme.search(/[/?]/);
  const authority = authorityEnd === -1 ? withoutScheme : withoutScheme.slice(0, authorityEnd);
  const atIndex = authority.lastIndexOf('@');
  const hostsPart = atIndex === -1 ? authority : authority.slice(atIndex + 1);
  if (!hostsPart) return null;

  return hostsPart
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const colonIdx = entry.lastIndexOf(':');
      if (colonIdx > 0 && !entry.endsWith(']')) {
        const port = Number(entry.slice(colonIdx + 1));
        return {
          host: entry.slice(0, colonIdx),
          port: Number.isFinite(port) && port > 0 ? port : 27017,
        };
      }
      return { host: entry, port: 27017 };
    });
}

function probeTcpEndpoint(host, port, timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    let settled = false;

    const finish = (ok, error = null) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({ ok, error });
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true, null));
    socket.once('timeout', () => finish(false, `connect ETIMEDOUT ${host}:${port}`));
    socket.once('error', (err) => finish(false, err?.message || `connect failed ${host}:${port}`));
  });
}

export async function probeMongoReachable(timeoutMs = 800) {
  const endpoints = parseStandardMongoEndpoints(SERVER_CONFIG.database.uri);
  if (!endpoints || endpoints.length === 0) {
    return { ok: true, error: null, skipped: true };
  }

  let lastError = null;
  for (const ep of endpoints) {
    const res = await probeTcpEndpoint(ep.host, ep.port, timeoutMs);
    if (res.ok) return { ok: true, error: null, skipped: false };
    lastError = res.error;
  }

  return { ok: false, error: lastError || 'MongoDB port unreachable', skipped: false };
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

export function getDatabaseHealth() {
  return {
    provider: 'mongodb',
    dbName: SERVER_CONFIG.database.dbName,
    connected: isDatabaseConnected(),
    readyState: mongoose.connection.readyState,
    ...(lastDbError ? { error: lastDbError } : {}),
  };
}

export async function connectDatabase({ quiet = false } = {}) {
  if (isDatabaseConnected()) return true;
  if (inFlightConnect) return await inFlightConnect;

  inFlightConnect = (async () => {
    lastAttemptAt = Date.now();
    try {
      const probe = await probeMongoReachable(800);
      if (!probe.ok) {
        lastDbError = probe.error;
        if (!quiet) {
          console.warn(`[LexiBand DB] MongoDB connection warning: ${lastDbError}`);
        }
        return false;
      }

      lastDbError = null;
      await mongoose.connect(SERVER_CONFIG.database.uri, {
        dbName: SERVER_CONFIG.database.dbName,
        serverSelectionTimeoutMS: SERVER_CONFIG.database.connectTimeoutMs,
      });
      return true;
    } catch (err) {
      lastDbError = err instanceof Error ? err.message : 'Unable to connect to MongoDB.';
      if (!quiet) {
        console.warn(`[LexiBand DB] MongoDB connection warning: ${lastDbError}`);
      }
      return false;
    } finally {
      inFlightConnect = null;
    }
  })();

  return await inFlightConnect;
}

/**
 * Ensures MongoDB is connected, attempting a fast reconnect when offline
 * so starting the MongoDB service after server boot recovers automatically.
 */
export async function ensureDatabaseReady() {
  if (isDatabaseConnected()) return true;
  if (inFlightConnect) return await inFlightConnect;
  if (Date.now() - lastAttemptAt < 1000) return false;
  return await connectDatabase({ quiet: true });
}
