import { isDatabaseConnected } from '../config/database.mjs';
import { SERVER_CONFIG } from '../config/envConfig.mjs';
import { SmtpConfigModel } from '../models/db/SmtpConfigModel.mjs';
import {
  getQueuedEmailStatus,
  queueEmail,
  resolveEffectiveSmtpConfig,
  verifySmtpConnection,
} from '../services/emailService.mjs';
import { requireAdmin } from '../utils/authHelpers.mjs';
import { readJsonBody, sendJson } from '../utils/httpHelpers.mjs';
import {
  decryptSecret,
  encryptSecret,
  isAllowedSmtpHost,
  isValidEmail,
  isValidSlug,
  stripCrlf,
} from '../utils/securityHelpers.mjs';

function serializePublicSmtp(cfg, source) {
  return {
    host: cfg.host || '',
    port: Number(cfg.port) || 587,
    secure: Boolean(cfg.secure),
    user: cfg.user || '',
    hasPassword: Boolean(cfg.pass),
    fromEmail: cfg.fromEmail || 'noreply@lexiband.local',
    fromName: cfg.fromName || 'LexiBand IELTS Platform',
    source,
  };
}

export async function handleGetSmtpConfig(req, res, origin) {
  const admin = await requireAdmin(req, res, origin);
  if (!admin) return;

  try {
    const { config, source } = await resolveEffectiveSmtpConfig();
    return sendJson(
      res,
      200,
      { status: 'ok', config: serializePublicSmtp(config, source) },
      origin,
    );
  } catch {
    return sendJson(res, 500, { status: 'error', message: 'Failed to load SMTP settings.' }, origin);
  }
}

export async function handleUpdateSmtpConfig(req, res, origin) {
  const admin = await requireAdmin(req, res, origin);
  if (!admin) return;

  if (!isDatabaseConnected()) {
    return sendJson(res, 503, { status: 'error', message: 'Database connection is unavailable.' }, origin);
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(
      res,
      err?.statusCode === 413 ? 413 : 400,
      { status: 'error', message: 'Invalid SMTP configuration payload.' },
      origin,
    );
  }

  const host = stripCrlf(body.host, 253);
  const port = Math.round(Number(body.port ?? SERVER_CONFIG.smtp.port));
  const secure = Boolean(body.secure);
  const user = stripCrlf(body.user, 160);
  const fromEmail = stripCrlf(body.fromEmail || SERVER_CONFIG.smtp.fromEmail, 254);
  const fromName = stripCrlf(body.fromName || SERVER_CONFIG.smtp.fromName, 120);

  if (!isAllowedSmtpHost(host)) {
    return sendJson(res, 400, { status: 'error', message: 'Please enter a valid, permitted SMTP hostname.' }, origin);
  }
  if (!Number.isFinite(port) || port < 1 || port > 65535) {
    return sendJson(res, 400, { status: 'error', message: 'SMTP port must be between 1 and 65535.' }, origin);
  }
  if (fromEmail && !isValidEmail(fromEmail)) {
    return sendJson(res, 400, { status: 'error', message: 'Invalid From email address.' }, origin);
  }

  const existingDoc = await SmtpConfigModel.findOne({ configKey: 'default' }).select('+pass').lean();
  const nextPlainPass =
    typeof body.pass === 'string' && body.pass.trim() !== ''
      ? body.pass.slice(0, 256)
      : existingDoc
        ? decryptSecret(existingDoc.pass)
        : '';

  const encryptedPass = nextPlainPass ? encryptSecret(nextPlainPass) : '';

  const saved = await SmtpConfigModel.findOneAndUpdate(
    { configKey: 'default' },
    {
      $set: {
        configKey: 'default',
        host,
        port,
        secure,
        user,
        pass: encryptedPass,
        fromEmail,
        fromName,
        updatedBy: admin.user.email,
      },
    },
    { upsert: true, returnDocument: 'after' },
  )
    .select('+pass')
    .lean();

  return sendJson(
    res,
    200,
    {
      status: 'ok',
      config: serializePublicSmtp(
        {
          ...saved,
          pass: decryptSecret(saved?.pass),
        },
        'database',
      ),
    },
    origin,
  );
}

export async function handleTestSmtpConfig(req, res, origin) {
  const admin = await requireAdmin(req, res, origin);
  if (!admin) return;

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(
      res,
      err?.statusCode === 413 ? 413 : 400,
      { status: 'error', message: 'Invalid SMTP test payload.' },
      origin,
    );
  }

  const testRecipient = stripCrlf(body.testRecipient || '', 254);

  // Sending a test email always runs through the Redis queue using saved smtpconfigs / .env
  if (testRecipient) {
    if (!isValidEmail(testRecipient)) {
      return sendJson(res, 400, { status: 'error', message: 'Invalid test recipient email address.' }, origin);
    }

    const queued = await queueEmail({
      to: testRecipient,
      subject: 'LexiBand SMTP Configuration Verification',
      text: 'Your LexiBand Redis email queue delivered this message using the configured SMTP transport.',
      tag: 'admin_test',
    });

    if (!queued.ok) {
      return sendJson(
        res,
        queued.statusCode || 400,
        { status: 'error', code: queued.code, message: queued.message },
        origin,
      );
    }

    return sendJson(
      res,
      202,
      {
        status: 'queued',
        jobId: queued.jobId,
        smtpSource: queued.smtpSource,
        message: `Test email queued for ${testRecipient} (SMTP source: ${queued.smtpSource}).`,
      },
      origin,
    );
  }

  // Connection handshake test (no email sent) supports unsaved draft validation before saving
  const { config: current } = await resolveEffectiveSmtpConfig();
  const host = stripCrlf(body.host || current.host, 253);
  const port = Math.round(Number(body.port ?? current.port ?? 587));
  const secure = body.secure !== undefined ? Boolean(body.secure) : Boolean(current.secure);
  const user = stripCrlf(body.user ?? current.user, 160);
  const pass =
    typeof body.pass === 'string' && body.pass.trim() !== ''
      ? body.pass.slice(0, 256)
      : current.pass;

  if (!isAllowedSmtpHost(host)) {
    return sendJson(res, 400, { status: 'error', message: 'Invalid or disallowed SMTP hostname.' }, origin);
  }
  if (!Number.isFinite(port) || port < 1 || port > 65535) {
    return sendJson(res, 400, { status: 'error', message: 'Invalid SMTP port.' }, origin);
  }

  try {
    await verifySmtpConnection({ host, port, secure, user, pass });
    return sendJson(res, 200, { status: 'ok', message: 'SMTP server handshake verified successfully.' }, origin);
  } catch (err) {
    const safeMsg = stripCrlf(err instanceof Error ? err.message : 'SMTP verification failed.', 200);
    return sendJson(res, 400, { status: 'error', message: `SMTP connection failed: ${safeMsg}` }, origin);
  }
}

export async function handleGetEmailJobStatus(req, res, origin, jobId) {
  const admin = await requireAdmin(req, res, origin);
  if (!admin) return;

  if (!isValidSlug(jobId, 80)) {
    return sendJson(res, 400, { status: 'error', message: 'Invalid email job identifier.' }, origin);
  }

  const snap = await getQueuedEmailStatus(jobId);
  if (!snap.available) {
    return sendJson(
      res,
      503,
      { status: 'error', code: 'EMAIL_QUEUE_UNAVAILABLE', message: 'Redis email queue is offline.' },
      origin,
    );
  }
  if (!snap.found) {
    return sendJson(res, 404, { status: 'error', message: 'Email job not found or expired.' }, origin);
  }

  return sendJson(
    res,
    200,
    {
      status: snap.status,
      jobId: snap.jobId,
      attemptsMade: snap.attemptsMade,
      ...(snap.result ? { result: snap.result } : {}),
      ...(snap.message ? { message: snap.message } : {}),
    },
    origin,
  );
}
