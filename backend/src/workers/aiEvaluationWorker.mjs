import path from 'node:path';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { Worker } from 'bullmq';
import {
  connectDatabase,
  isDatabaseConnected,
} from '../config/database.mjs';
import { SERVER_CONFIG } from '../config/envConfig.mjs';
import {
  buildRedisOptions,
  createThrottledRedisLogger,
  probeRedisConnection,
} from '../config/redisConfig.mjs';
import {
  closeEmailQueueConnections,
  startEmailWorker,
} from '../services/emailService.mjs';
import {
  persistEvaluatedAttempt,
  sanitizeEvaluationEnvelope,
} from '../services/evaluationQueueService.mjs';
import { runIeltsEvaluation } from '../services/geminiEvaluatorService.mjs';
import { releaseSubmissionSlot } from '../services/submissionQuotaService.mjs';

export function startEvaluationWorker() {
  const worker = new Worker(
    SERVER_CONFIG.queue.name,
    async (job) => {
      const { module, action = 'evaluate', payload, ownerEmail, attemptId } = job.data || {};
      await job.updateProgress(25);

      const controller = new AbortController();
      const timeoutMs = Math.max(25000, SERVER_CONFIG.server.requestTimeoutMs);
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const rawResult = await runIeltsEvaluation({
          module,
          action,
          payload,
          abortSignal: controller.signal,
        });

        if (rawResult.status === 'error') {
          throw new Error(rawResult.message || 'AI evaluation failed');
        }

        const sanitized = sanitizeEvaluationEnvelope(rawResult);
        await job.updateProgress(90);

        if (sanitized.status === 'ok' && attemptId && ownerEmail) {
          await persistEvaluatedAttempt({
            ownerEmail,
            attemptId,
            module,
            action,
            testId: job.data?.testId,
            title: payload?.testTitle || payload?.title || payload?.topic || job.data?.testId,
            evaluation: sanitized.evaluation,
          });
        }

        await job.updateProgress(100);
        return sanitized;
      } finally {
        clearTimeout(timer);
      }
    },
    {
      connection: buildRedisOptions(),
      concurrency: SERVER_CONFIG.queue.concurrency,
      limiter: {
        max: SERVER_CONFIG.queue.rateMax,
        duration: SERVER_CONFIG.queue.rateDurationMs,
      },
    },
  );

  const workerLogger = createThrottledRedisLogger('[LexiBand AI Worker Error]');

  worker.on('ready', () => {
    workerLogger.reset();
  });

  worker.on('completed', (job) => {
    console.log(`[LexiBand AI Worker] Completed job ${job.id} (${job.name})`);
  });

  worker.on('failed', (job, err) => {
    console.warn(
      `[LexiBand AI Worker] Failed job ${job?.id ?? 'unknown'} (attempt ${job?.attemptsMade ?? 0}):`,
      err instanceof Error ? err.message : String(err),
    );
    const maxAttempts = job?.opts?.attempts ?? 1;
    if (job?.data?.quotaClaimedByJob && (job.attemptsMade || 0) >= maxAttempts) {
      void releaseSubmissionSlot({
        learnerEmail: job.data.ownerEmail,
        skill: job.data.module,
        testId: job.data.testId,
        attemptId: job.data.attemptId,
      }).catch((releaseErr) => {
        console.warn(
          '[LexiBand AI Worker] Failed to release quota slot:',
          releaseErr instanceof Error ? releaseErr.message : String(releaseErr),
        );
      });
    }
  });

  worker.on('error', (err) => {
    workerLogger.warn(err);
  });

  return worker;
}

// Standalone worker CLI execution: `npm run worker`
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await connectDatabase();

  let worker = null;
  let emailWorker = null;
  let retryTimer = null;
  let shuttingDown = false;
  let loggedOfflineNotice = false;

  const attachWorkerWhenReady = async () => {
    if (shuttingDown || worker) return;
    const probe = await probeRedisConnection(2000);
    if (shuttingDown) return;
    if (!probe.ok) {
      if (!loggedOfflineNotice) {
        loggedOfflineNotice = true;
        console.warn(
          `[LexiBand AI Worker] Redis is offline at ${SERVER_CONFIG.redis.url} (${probe.error}). Start Docker Desktop / "docker start lexiband-redis" — waiting for Redis...`,
        );
      }
      if (!shuttingDown) {
        retryTimer = setTimeout(() => {
          void attachWorkerWhenReady();
        }, 5000);
      }
      return;
    }

    worker = startEvaluationWorker();
    emailWorker = startEmailWorker();
    console.log(
      `[LexiBand Workers] Listening on "${SERVER_CONFIG.queue.name}" & "${SERVER_CONFIG.emailQueue.name}" | concurrency=${SERVER_CONFIG.queue.concurrency}`,
    );
  };

  await attachWorkerWhenReady();

  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (worker) await worker.close();
    if (emailWorker) await emailWorker.close();
    await closeEmailQueueConnections();
    if (isDatabaseConnected()) await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
