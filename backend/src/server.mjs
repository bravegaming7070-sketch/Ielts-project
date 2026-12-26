import http from 'node:http';
import mongoose from 'mongoose';
import { connectDatabase, isDatabaseConnected } from './config/database.mjs';
import { SERVER_CONFIG, getPublicHealthConfig } from './config/envConfig.mjs';
import { routeApiRequest } from './routes/apiRoutes.mjs';
import { ensureDatabaseSeeded } from './seed/seedDatabase.mjs';
import {
  closeEmailQueueConnections,
  startEmailWorker,
} from './services/emailService.mjs';
import {
  closeQueueConnections,
  ensureRedisHealthy,
} from './services/evaluationQueueService.mjs';
import { startEvaluationWorker } from './workers/aiEvaluationWorker.mjs';

let databaseSeeded = false;
let seedInFlight = null;

async function syncDatabaseSeedIfEnabled() {
  if (!SERVER_CONFIG.database.autoSeed || databaseSeeded || !isDatabaseConnected()) return;
  if (seedInFlight) return await seedInFlight;
  seedInFlight = (async () => {
    try {
      const seedSummary = await ensureDatabaseSeeded();
      databaseSeeded = true;
      console.log(
        `[LexiBand DB] MongoDB connected (${SERVER_CONFIG.database.dbName}) | tests=${seedSummary.testsCount} decks=${seedSummary.decksCount} attempts=${seedSummary.attemptsCount}`,
      );
    } catch (err) {
      console.warn('[LexiBand DB] Seed warning:', err instanceof Error ? err.message : err);
    } finally {
      seedInFlight = null;
    }
  })();
  return await seedInFlight;
}

mongoose.connection.on('connected', () => {
  void syncDatabaseSeedIfEnabled();
});

const dbConnected = await connectDatabase();
if (dbConnected) {
  await syncDatabaseSeedIfEnabled();
}

let dbRetryTimer = null;
if (!dbConnected) {
  dbRetryTimer = setInterval(async () => {
    if (isDatabaseConnected()) {
      clearInterval(dbRetryTimer);
      dbRetryTimer = null;
      return;
    }
    const connected = await connectDatabase({ quiet: true });
    if (connected) {
      clearInterval(dbRetryTimer);
      dbRetryTimer = null;
      await syncDatabaseSeedIfEnabled();
    }
  }, 10000);
  dbRetryTimer.unref();
}

const redisReady = await ensureRedisHealthy();
let embeddedWorker = null;
let embeddedEmailWorker = null;
let embeddedWorkerRetryTimer = null;

if (redisReady && SERVER_CONFIG.queue.embeddedWorker) {
  embeddedWorker = startEvaluationWorker();
  embeddedEmailWorker = startEmailWorker();
} else if (!redisReady && SERVER_CONFIG.queue.embeddedWorker) {
  embeddedWorkerRetryTimer = setInterval(async () => {
    if (embeddedWorker) {
      clearInterval(embeddedWorkerRetryTimer);
      embeddedWorkerRetryTimer = null;
      return;
    }
    const ready = await ensureRedisHealthy(1000);
    if (ready && !embeddedWorker) {
      embeddedWorker = startEvaluationWorker();
      embeddedEmailWorker = startEmailWorker();
      clearInterval(embeddedWorkerRetryTimer);
      embeddedWorkerRetryTimer = null;
      console.log('[LexiBand API] Redis connected — embedded AI & Email workers started.');
    }
  }, 10000);
  embeddedWorkerRetryTimer.unref();
}

const server = http.createServer(async (req, res) => {
  await routeApiRequest(req, res);
});

server.listen(SERVER_CONFIG.server.port, SERVER_CONFIG.server.host, () => {
  const health = getPublicHealthConfig();
  console.log(
    `[LexiBand API] Listening on http://${SERVER_CONFIG.server.host}:${SERVER_CONFIG.server.port} | db=${isDatabaseConnected() ? 'mongodb' : 'fallback'} | redis=${redisReady ? 'connected' : 'offline'} | worker=${embeddedWorker ? 'embedded' : 'external'} | model=${SERVER_CONFIG.geminiModel} | key=${health.aiConfigured ? 'configured' : 'missing'}`,
  );
});

async function shutdown() {
  if (dbRetryTimer) {
    clearInterval(dbRetryTimer);
    dbRetryTimer = null;
  }
  if (embeddedWorkerRetryTimer) {
    clearInterval(embeddedWorkerRetryTimer);
    embeddedWorkerRetryTimer = null;
  }
  if (embeddedWorker) await embeddedWorker.close();
  if (embeddedEmailWorker) await embeddedEmailWorker.close();
  await closeEmailQueueConnections();
  await closeQueueConnections();
  server.close();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
