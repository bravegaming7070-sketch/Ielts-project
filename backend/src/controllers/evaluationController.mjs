import { SERVER_CONFIG, getPublicHealthConfig } from '../config/envConfig.mjs';
import {
  enqueueEvaluationJob,
  ensureRedisHealthy,
  getQueuedJobStatus,
  persistEvaluatedAttempt,
  sanitizeEvaluationEnvelope,
  subscribeToEvaluationJob,
} from '../services/evaluationQueueService.mjs';
import { runIeltsEvaluation } from '../services/geminiEvaluatorService.mjs';
import { claimSubmissionSlot, releaseSubmissionSlot } from '../services/submissionQuotaService.mjs';
import { requireAuth } from '../utils/authHelpers.mjs';
import { buildCorsAndSecurityHeaders, readJsonBody, sendJson } from '../utils/httpHelpers.mjs';
import { consumeRateLimit, isValidSlug, stripCrlf } from '../utils/securityHelpers.mjs';

const VALID_EVAL_MODULES = new Set([
  'reading',
  'listening',
  'writing',
  'speaking',
  'writing_tool',
]);

async function authorizeAuthenticatedEvaluationJob(req, res, origin, snap, resolvedUser) {
  const resolved = resolvedUser || (await requireAuth(req, res, origin));
  if (!resolved) return false;

  if (!snap.ownerEmail || resolved.user.email !== snap.ownerEmail) {
    sendJson(
      res,
      403,
      { status: 'error', message: 'Forbidden: you do not have access to this evaluation job.' },
      origin,
    );
    return false;
  }

  return true;
}

export function handleHealthCheck(_req, res, origin) {
  sendJson(
    res,
    200,
    {
      ...getPublicHealthConfig(),
    },
    origin,
  );
}

export async function handleEvaluateSubmission(req, res, origin) {
  const rl = consumeRateLimit(req, 'ai:evaluate', 30, 5 * 60 * 1000);
  if (!rl.allowed) {
    return sendJson(
      res,
      429,
      {
        status: 'error',
        message: 'Too many evaluation requests. Please wait briefly before submitting again.',
      },
      origin,
      { 'Retry-After': String(rl.retryAfterSec) },
    );
  }

  // Strictly block unauthenticated users from any AI evaluation service
  const resolved = await requireAuth(req, res, origin);
  if (!resolved) return;

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(
      res,
      err?.statusCode === 413 ? 413 : 400,
      { status: 'error', message: 'Invalid evaluation payload.' },
      origin,
    );
  }

  const { module, action = 'evaluate', payload, attemptId } = body;
  if (
    typeof module !== 'string' ||
    !VALID_EVAL_MODULES.has(module) ||
    !payload ||
    typeof payload !== 'object' ||
    Array.isArray(payload)
  ) {
    return sendJson(
      res,
      400,
      { status: 'error', message: 'Missing or invalid evaluation module or payload.' },
      origin,
    );
  }

  const cleanAction = stripCrlf(String(action || 'evaluate'), 48) || 'evaluate';
  const rawTestId = body.testId ?? payload.testId;
  const safeTestId = isValidSlug(rawTestId, 120) ? rawTestId : null;
  const safeAttemptId = isValidSlug(attemptId, 100) ? attemptId : `att-${Date.now()}`;
  const ownerEmail = resolved.user.email;

  let quotaClaimedByJob = false;
  if (module !== 'writing_tool') {
    if (!safeTestId) {
      return sendJson(
        res,
        400,
        { status: 'error', message: 'Valid test identifier is required for evaluation submission.' },
        origin,
      );
    }

    const quota = await claimSubmissionSlot({
      learnerEmail: ownerEmail,
      skill: module,
      testId: safeTestId,
      attemptId: safeAttemptId,
    });

    if (!quota.allowed) {
      return sendJson(
        res,
        quota.code === 'SERVICE_UNAVAILABLE' ? 503 : 403,
        {
          status: 'error',
          code: quota.code || 'SUBMISSION_LIMIT_REACHED',
          limit: quota.limit,
          used: quota.used,
          message: quota.message || 'Submission limit reached for this test.',
        },
        origin,
      );
    }
    quotaClaimedByJob = !quota.reusedSlot;
  }

  const refundClaimedSlot = async () => {
    if (!quotaClaimedByJob) return;
    quotaClaimedByJob = false;
    try {
      await releaseSubmissionSlot({
        learnerEmail: ownerEmail,
        skill: module,
        testId: safeTestId,
        attemptId: safeAttemptId,
      });
    } catch (releaseErr) {
      console.warn(
        '[LexiBand Quota Release Warning]',
        releaseErr instanceof Error ? releaseErr.message : releaseErr,
      );
    }
  };

  const redisUp = await ensureRedisHealthy();
  if (redisUp) {
    try {
      const queued = await enqueueEvaluationJob({
        module,
        action: cleanAction,
        payload,
        ownerEmail,
        attemptId: safeAttemptId,
        testId: safeTestId,
        quotaClaimedByJob,
      });

      if (queued.rejected === 'queue_full') {
        await refundClaimedSlot();
        return sendJson(
          res,
          429,
          {
            status: 'error',
            message: 'Evaluation queue is currently at capacity. Please retry shortly.',
          },
          origin,
          { 'Retry-After': '15' },
        );
      }

      if (queued.deduplicated) {
        await refundClaimedSlot();
      }

      return sendJson(
        res,
        202,
        {
          status: queued.status,
          jobId: queued.jobId,
          queuePosition: queued.queuePosition,
          deduplicated: Boolean(queued.deduplicated),
          message: 'Submission queued for Experienced IELTS Examiner evaluation.',
        },
        origin,
      );
    } catch (queueErr) {
      console.warn('[LexiBand Queue Enqueue Warning]', queueErr instanceof Error ? queueErr.message : queueErr);
    }
  }

  // Fallback synchronous execution if Redis queue service is temporarily offline
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SERVER_CONFIG.server.requestTimeoutMs);

    try {
      const result = await runIeltsEvaluation({
        module,
        action: cleanAction,
        payload,
        abortSignal: controller.signal,
      });

      const sanitized = sanitizeEvaluationEnvelope(result);
      if (result.status === 'error') {
        await refundClaimedSlot();
      } else if (sanitized.status === 'ok' && module !== 'writing_tool') {
        await persistEvaluatedAttempt({
          ownerEmail,
          attemptId: safeAttemptId,
          module,
          action: cleanAction,
          testId: safeTestId,
          title: stripCrlf(String(payload.testTitle || payload.title || payload.topic || safeTestId), 200),
          evaluation: sanitized.evaluation,
        }).catch((persistErr) => {
          console.warn(
            '[LexiBand Persist Evaluation Warning]',
            persistErr instanceof Error ? persistErr.message : persistErr,
          );
        });
      }
      const statusCode = result.status === 'error' ? 502 : 200;
      return sendJson(res, statusCode, sanitized, origin);
    } finally {
      clearTimeout(timer);
    }
  } catch {
    await refundClaimedSlot();
    return sendJson(
      res,
      500,
      {
        status: 'error',
        message: 'Evaluation service encountered an unexpected error. Using instant local rubric scoring.',
      },
      origin,
    );
  }
}

export async function handleGetEvaluationJobStatus(req, res, origin, jobId) {
  const resolved = await requireAuth(req, res, origin);
  if (!resolved) return;

  if (!isValidSlug(jobId, 80)) {
    return sendJson(res, 400, { status: 'error', message: 'Invalid job identifier.' }, origin);
  }

  const redisUp = await ensureRedisHealthy();
  if (!redisUp) {
    return sendJson(res, 503, { status: 'error', message: 'Evaluation queue is unavailable.' }, origin);
  }

  const snap = await getQueuedJobStatus(jobId);
  if (!snap) {
    return sendJson(res, 404, { status: 'error', message: 'Evaluation job not found or expired.' }, origin);
  }

  const authorized = await authorizeAuthenticatedEvaluationJob(req, res, origin, snap, resolved);
  if (!authorized) return;

  return sendJson(
    res,
    200,
    {
      status: snap.status,
      jobId: snap.jobId,
      ...(snap.queuePosition !== undefined ? { queuePosition: snap.queuePosition } : {}),
      ...(snap.progress !== undefined ? { progress: snap.progress } : {}),
      attemptsMade: snap.attemptsMade,
      ...(snap.result ? { result: snap.result } : {}),
      ...(snap.message ? { message: snap.message } : {}),
    },
    origin,
  );
}

export async function handleStreamEvaluationJob(req, res, origin, jobId) {
  const resolved = await requireAuth(req, res, origin);
  if (!resolved) return;

  if (!isValidSlug(jobId, 80)) {
    return sendJson(res, 400, { status: 'error', message: 'Invalid job identifier.' }, origin);
  }

  const redisUp = await ensureRedisHealthy();
  if (!redisUp) {
    return sendJson(res, 503, { status: 'error', message: 'Evaluation queue is unavailable.' }, origin);
  }

  const snap = await getQueuedJobStatus(jobId);
  if (!snap) {
    return sendJson(res, 404, { status: 'error', message: 'Evaluation job not found or expired.' }, origin);
  }

  const authorized = await authorizeAuthenticatedEvaluationJob(req, res, origin, snap, resolved);
  if (!authorized) return;

  const headers = buildCorsAndSecurityHeaders(origin, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
  });
  res.writeHead(200, headers);

  const sendSseEvent = (eventName, data) => {
    if (res.writableEnded) return;
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  if (snap.status === 'completed' || snap.status === 'failed') {
    sendSseEvent(snap.status, {
      status: snap.status,
      jobId: snap.jobId,
      ...(snap.result ? { result: snap.result } : {}),
      ...(snap.message ? { message: snap.message } : {}),
    });
    res.end();
    return;
  }

  sendSseEvent('status', {
    status: snap.status,
    jobId: snap.jobId,
    ...(snap.queuePosition !== undefined ? { queuePosition: snap.queuePosition } : {}),
  });

  let closed = false;
  let unsubscribe = () => {};
  const keepAliveTimer = setInterval(() => {
    if (!closed && !res.writableEnded) {
      res.write(': keepalive\n\n');
    }
  }, 15000);

  const maxStreamTimer = setTimeout(() => {
    cleanup();
    if (!res.writableEnded) res.end();
  }, 120000);

  const cleanup = () => {
    if (closed) return;
    closed = true;
    clearInterval(keepAliveTimer);
    clearTimeout(maxStreamTimer);
    unsubscribe();
  };

  unsubscribe = subscribeToEvaluationJob(jobId, (ev) => {
    if (closed) return;
    sendSseEvent(ev.type, ev);
    if (ev.type === 'completed' || ev.type === 'failed') {
      cleanup();
      if (!res.writableEnded) res.end();
    }
  });

  req.on('close', cleanup);
}
