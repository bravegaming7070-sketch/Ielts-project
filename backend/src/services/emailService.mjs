import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { Queue, UnrecoverableError, Worker } from 'bullmq';
import { ensureDatabaseReady, isDatabaseConnected } from '../config/database.mjs';
import { SERVER_CONFIG } from '../config/envConfig.mjs';
import { buildRedisOptions, createThrottledRedisLogger } from '../config/redisConfig.mjs';
import { SmtpConfigModel } from '../models/db/SmtpConfigModel.mjs';
import { ensureRedisHealthy } from './evaluationQueueService.mjs';
import {
  decryptSecret,
  isAllowedSmtpHost,
  isValidEmail,
  stripCrlf,
} from '../utils/securityHelpers.mjs';

let sharedEmailQueue = null;

export function getEmailQueue() {
  if (!sharedEmailQueue) {
    const queueLogger = createThrottledRedisLogger('[LexiBand Email Queue]');
    sharedEmailQueue = new Queue(SERVER_CONFIG.emailQueue.name, {
      connection: buildRedisOptions(),
      defaultJobOptions: {
        attempts: SERVER_CONFIG.emailQueue.maxAttempts,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: {
          age: Math.floor(SERVER_CONFIG.queue.jobTtlMs / 1000),
          count: 500,
        },
        removeOnFail: {
          age: Math.floor(SERVER_CONFIG.queue.jobTtlMs / 1000),
          count: 500,
        },
      },
    });
    sharedEmailQueue.on('error', (err) => queueLogger.warn(err));
  }
  return sharedEmailQueue;
}

/**
 * Resolves the active SMTP configuration cleanly:
 * 1. MongoDB `smtpconfigs` (`configKey: 'default'`) when a DB host is configured.
 * 2. `.env` (`SERVER_CONFIG.smtp`) fallback when DB has no configured SMTP host.
 * Never mixes DB host/user with `.env` passwords.
 */
export async function resolveEffectiveSmtpConfig() {
  if (isDatabaseConnected()) {
    const dbDoc = await SmtpConfigModel.findOne({ configKey: 'default' }).select('+pass').lean();
    const dbHost = String(dbDoc?.host || '').trim();
    if (dbDoc && dbHost) {
      return {
        configured: true,
        source: 'database',
        config: {
          host: dbHost,
          port: Number(dbDoc.port) || 587,
          secure: Boolean(dbDoc.secure),
          user: String(dbDoc.user || '').trim(),
          pass: decryptSecret(dbDoc.pass),
          fromEmail: String(dbDoc.fromEmail || SERVER_CONFIG.smtp.fromEmail || 'noreply@lexiband.local').trim(),
          fromName: String(dbDoc.fromName || SERVER_CONFIG.smtp.fromName || 'LexiBand IELTS Platform').trim(),
        },
      };
    }
  }

  const envHost = String(SERVER_CONFIG.smtp.host || '').trim();
  const isUneditedTemplate =
    envHost.toLowerCase() === 'smtp.gmail.com' &&
    !SERVER_CONFIG.smtp.user &&
    !SERVER_CONFIG.smtp.pass;
  if (envHost && !isUneditedTemplate) {
    return {
      configured: true,
      source: 'env',
      config: { ...SERVER_CONFIG.smtp, host: envHost },
    };
  }

  return {
    configured: false,
    source: 'none',
    config: { ...SERVER_CONFIG.smtp, host: '' },
  };
}

function createSmtpTransporter(cfg) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: Number(cfg.port) || 587,
    secure: Boolean(cfg.secure),
    auth: cfg.user ? { user: cfg.user, pass: cfg.pass || '' } : undefined,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
}

export async function verifySmtpConnection(cfg) {
  if (!cfg?.host || !isAllowedSmtpHost(cfg.host)) {
    throw new Error('Invalid or disallowed SMTP hostname.');
  }
  const transporter = createSmtpTransporter(cfg);
  await transporter.verify();
}

async function deliverEmailWithResolvedSmtp({ to, subject, text, html }) {
  await ensureDatabaseReady();
  const resolved = await resolveEffectiveSmtpConfig();

  if (!resolved.configured) {
    throw new UnrecoverableError(
      'SMTP_NOT_CONFIGURED: Configure SMTP in Admin Settings (smtpconfigs) or set SMTP_HOST in .env.',
    );
  }
  if (!isAllowedSmtpHost(resolved.config.host)) {
    throw new UnrecoverableError(`DISALLOWED_SMTP_HOST: Invalid or blocked SMTP host "${resolved.config.host}".`);
  }

  const cleanFromName = stripCrlf(resolved.config.fromName || 'LexiBand IELTS Platform', 120).replace(/"/g, '');
  const cleanFromEmail = stripCrlf(resolved.config.fromEmail || 'noreply@lexiband.local', 254);
  const cleanTo = stripCrlf(to, 254);
  const cleanSubject = stripCrlf(subject, 240);

  const transporter = createSmtpTransporter(resolved.config);
  const info = await transporter.sendMail({
    from: `"${cleanFromName}" <${cleanFromEmail}>`,
    to: cleanTo,
    subject: cleanSubject,
    text: String(text || ''),
    ...(html ? { html: String(html) } : {}),
  });

  return {
    messageId: info?.messageId || null,
    smtpSource: resolved.source,
    sentAt: new Date().toISOString(),
  };
}

/**
 * Enqueues an email into Redis/BullMQ without storing SMTP credentials in Redis.
 * Fails with explicit error codes if recipient, SMTP config, or Redis queue is unavailable.
 */
export async function queueEmail({ to, subject, text, html, tag = 'general', jobId }) {
  const cleanTo = stripCrlf(String(to || ''), 254).toLowerCase();
  const cleanSubject = stripCrlf(String(subject || ''), 240);
  const cleanText = String(text || '').trim();

  if (!isValidEmail(cleanTo)) {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_RECIPIENT',
      message: 'A valid recipient email address is required.',
    };
  }
  if (!cleanSubject || !cleanText) {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_EMAIL_CONTENT',
      message: 'Email subject and body text are required.',
    };
  }

  const resolved = await resolveEffectiveSmtpConfig();
  if (!resolved.configured) {
    return {
      ok: false,
      statusCode: 400,
      code: 'SMTP_NOT_CONFIGURED',
      message:
        'SMTP is not configured. Save settings in Admin SMTP Settings (database smtpconfigs) or set SMTP_HOST in .env.',
    };
  }
  if (!isAllowedSmtpHost(resolved.config.host)) {
    return {
      ok: false,
      statusCode: 400,
      code: 'DISALLOWED_SMTP_HOST',
      message: 'Configured SMTP host is invalid or disallowed.',
    };
  }

  const redisUp = await ensureRedisHealthy();
  if (!redisUp) {
    return {
      ok: false,
      statusCode: 503,
      code: 'EMAIL_QUEUE_UNAVAILABLE',
      message:
        'Redis email queue is offline. Start Redis (e.g., docker start lexiband-redis) to send queued emails.',
    };
  }

  try {
    const queue = getEmailQueue();
    const waitingCount = await queue.getWaitingCount();
    if (waitingCount >= SERVER_CONFIG.emailQueue.maxDepth) {
      return {
        ok: false,
        statusCode: 429,
        code: 'EMAIL_QUEUE_FULL',
        message: 'Email queue is at capacity. Please wait briefly and try again.',
      };
    }

    const finalJobId = jobId || `mail_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
    const job = await queue.add(
      `email:${stripCrlf(tag, 40) || 'general'}`,
      {
        to: cleanTo,
        subject: cleanSubject,
        text: cleanText,
        ...(html ? { html: String(html) } : {}),
        tag: stripCrlf(tag, 40) || 'general',
        queuedAt: new Date().toISOString(),
      },
      { jobId: finalJobId },
    );

    return {
      ok: true,
      status: 'queued',
      jobId: String(job.id),
      smtpSource: resolved.source,
    };
  } catch (err) {
    return {
      ok: false,
      statusCode: 503,
      code: 'EMAIL_ENQUEUE_FAILED',
      message: stripCrlf(
        err instanceof Error ? err.message : 'Unable to enqueue email job in Redis.',
        200,
      ),
    };
  }
}

export async function getQueuedEmailStatus(jobId) {
  const redisUp = await ensureRedisHealthy();
  if (!redisUp) {
    return { available: false, found: false };
  }
  const queue = getEmailQueue();
  const job = await queue.getJob(jobId);
  if (!job) return { available: true, found: false };

  const state = await job.getState();
  if (state === 'completed') {
    return {
      available: true,
      found: true,
      jobId: String(job.id),
      status: 'completed',
      attemptsMade: job.attemptsMade || 1,
      result: job.returnvalue || null,
    };
  }
  if (state === 'failed') {
    return {
      available: true,
      found: true,
      jobId: String(job.id),
      status: 'failed',
      attemptsMade: job.attemptsMade || 1,
      message: stripCrlf(job.failedReason || 'Email delivery failed in worker.', 220),
    };
  }
  return {
    available: true,
    found: true,
    jobId: String(job.id),
    status: state === 'active' ? 'processing' : 'queued',
    attemptsMade: job.attemptsMade || 0,
  };
}

export function startEmailWorker() {
  const worker = new Worker(
    SERVER_CONFIG.emailQueue.name,
    async (job) => {
      const { to, subject, text, html } = job.data || {};
      return await deliverEmailWithResolvedSmtp({ to, subject, text, html });
    },
    {
      connection: buildRedisOptions(),
      concurrency: SERVER_CONFIG.emailQueue.concurrency,
      limiter: {
        max: SERVER_CONFIG.emailQueue.rateMax,
        duration: SERVER_CONFIG.emailQueue.rateDurationMs,
      },
    },
  );

  const workerLogger = createThrottledRedisLogger('[LexiBand Email Worker Error]');
  worker.on('ready', () => workerLogger.reset());
  worker.on('completed', (job, res) => {
    console.log(
      `[LexiBand Email Worker] Sent job ${job.id} (${job.name}) via ${res?.smtpSource || 'smtp'}`,
    );
  });
  worker.on('failed', (job, err) => {
    console.warn(
      `[LexiBand Email Worker] Failed job ${job?.id ?? 'unknown'} (attempt ${job?.attemptsMade ?? 0}):`,
      err instanceof Error ? err.message : String(err),
    );
  });
  worker.on('error', (err) => workerLogger.warn(err));

  return worker;
}

export async function closeEmailQueueConnections() {
  await Promise.allSettled([sharedEmailQueue?.close()]);
  sharedEmailQueue = null;
}
