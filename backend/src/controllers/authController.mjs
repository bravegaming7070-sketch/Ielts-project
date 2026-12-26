import crypto from 'node:crypto';
import { ensureDatabaseReady } from '../config/database.mjs';
import { SERVER_CONFIG } from '../config/envConfig.mjs';
import { LearnerProfileModel } from '../models/db/LearnerProfileModel.mjs';
import { SessionModel } from '../models/db/SessionModel.mjs';
import { queueEmail, resolveEffectiveSmtpConfig } from '../services/emailService.mjs';
import { ensureRedisHealthy } from '../services/evaluationQueueService.mjs';
import {
  createDbSession,
  hashPassword,
  hashTokenDigest,
  isWithinRefreshGrace,
  computePasswordFingerprint,
  resolveAuthSession,
  revokeDbSession,
  rotateDbSession,
  toPublicLearner,
  verifyFirebaseIdToken,
  verifyJwtToken,
  verifyPassword,
} from '../utils/authHelpers.mjs';
import { readJsonBody, sendJson } from '../utils/httpHelpers.mjs';
import {
  consumeRateLimit,
  isValidEmail,
  normalizeEmail,
  stripCrlf,
  validatePasswordStrength,
} from '../utils/securityHelpers.mjs';

export async function handleLogin(req, res, origin) {
  const rl = consumeRateLimit(req, 'auth:login', 15, 5 * 60 * 1000);
  if (!rl.allowed) {
    return sendJson(
      res,
      429,
      { status: 'error', message: 'Too many sign-in attempts. Please wait a moment and try again.' },
      origin,
      { 'Retry-After': String(rl.retryAfterSec) },
    );
  }

  if (!(await ensureDatabaseReady())) {
    return sendJson(
      res,
      503,
      { status: 'error', message: 'Authentication service is unavailable because MongoDB is offline.' },
      origin,
    );
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(
      res,
      err?.statusCode === 413 ? 413 : 400,
      { status: 'error', message: 'Invalid sign-in request payload.' },
      origin,
    );
  }

  const email = normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';

  if (!isValidEmail(email) || !password || password.length > 128) {
    return sendJson(res, 400, { status: 'error', message: 'Please provide a valid email and password.' }, origin);
  }

  const user = await LearnerProfileModel.findOne({ email }).select('+passwordHash');
  if (!user) {
    return sendJson(res, 401, { status: 'error', message: 'Invalid email or password.' }, origin);
  }
  if (!user.passwordHash) {
    return sendJson(
      res,
      401,
      {
        status: 'error',
        message: 'This account uses Google Sign-In. Click "Continue with Google" or reset your password.',
      },
      origin,
    );
  }
  if (!verifyPassword(password, user.passwordHash)) {
    return sendJson(res, 401, { status: 'error', message: 'Invalid email or password.' }, origin);
  }

  const session = await createDbSession(user, req, res);
  return sendJson(
    res,
    200,
    {
      status: 'ok',
      token: session.accessToken,
      refreshToken: session.refreshToken,
      expiresAt: session.accessExpiresAt.toISOString(),
      refreshExpiresAt: session.refreshExpiresAt.toISOString(),
      rotateIntervalMs: session.rotateIntervalMs,
      learner: toPublicLearner(user),
    },
    origin,
  );
}

export async function handleRegister(req, res, origin) {
  const rl = consumeRateLimit(req, 'auth:register', 10, 10 * 60 * 1000);
  if (!rl.allowed) {
    return sendJson(
      res,
      429,
      { status: 'error', message: 'Too many registration attempts. Please try again shortly.' },
      origin,
      { 'Retry-After': String(rl.retryAfterSec) },
    );
  }

  if (!(await ensureDatabaseReady())) {
    return sendJson(
      res,
      503,
      { status: 'error', message: 'Registration service is unavailable because MongoDB is offline.' },
      origin,
    );
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(
      res,
      err?.statusCode === 413 ? 413 : 400,
      { status: 'error', message: 'Invalid registration payload.' },
      origin,
    );
  }

  const name = stripCrlf(body.name, 80);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  const rawBand = Number(body.targetBand);
  const boundedBand = Number.isFinite(rawBand)
    ? Math.min(9.0, Math.max(4.0, Math.round(rawBand * 2) / 2))
    : 7.5;

  if (name.length < 2) {
    return sendJson(res, 400, { status: 'error', message: 'Please provide your full name (2–80 characters).' }, origin);
  }
  if (!isValidEmail(email)) {
    return sendJson(res, 400, { status: 'error', message: 'Please provide a valid email address.' }, origin);
  }
  const pwCheck = validatePasswordStrength(password);
  if (!pwCheck.valid) {
    return sendJson(res, 400, { status: 'error', message: pwCheck.message }, origin);
  }

  const existing = await LearnerProfileModel.findOne({ email }).lean();
  if (existing) {
    return sendJson(
      res,
      409,
      { status: 'error', message: 'An account with this email already exists. Please sign in instead.' },
      origin,
    );
  }

  const created = await LearnerProfileModel.create({
    name,
    email,
    role: 'user',
    passwordHash: hashPassword(password),
    targetBand: boundedBand,
    isPro: false,
  });

  const session = await createDbSession(created, req, res);
  const welcomeEmail = await queueEmail({
    to: email,
    subject: 'Welcome to LexiBand IELTS Platform',
    text: `Hi ${name},\n\nWelcome to LexiBand! Your account is ready (Target Band: ${boundedBand.toFixed(1)}).\n\nYou can now take Reading, Listening, Writing, and Speaking practice tests, save vocabulary flashcards, and track your band progress.\n\nBest of luck with your IELTS preparation,\nLexiBand IELTS Platform`,
    tag: 'welcome',
    jobId: `welcome_${String(created._id)}`,
  });
  if (!welcomeEmail.ok) {
    console.warn(`[LexiBand Welcome Email] Not queued for ${email}: ${welcomeEmail.code} — ${welcomeEmail.message}`);
  }

  return sendJson(
    res,
    201,
    {
      status: 'ok',
      token: session.accessToken,
      refreshToken: session.refreshToken,
      expiresAt: session.accessExpiresAt.toISOString(),
      refreshExpiresAt: session.refreshExpiresAt.toISOString(),
      rotateIntervalMs: session.rotateIntervalMs,
      learner: toPublicLearner(created),
      welcomeEmail: welcomeEmail.ok
        ? { status: 'queued', jobId: welcomeEmail.jobId, smtpSource: welcomeEmail.smtpSource }
        : { status: 'failed', code: welcomeEmail.code, error: welcomeEmail.message },
    },
    origin,
  );
}

export async function handleRefreshToken(req, res, origin) {
  const rl = consumeRateLimit(req, 'auth:refresh', 60, 5 * 60 * 1000);
  if (!rl.allowed) {
    return sendJson(
      res,
      429,
      { status: 'error', message: 'Too many token refresh requests.' },
      origin,
      { 'Retry-After': String(rl.retryAfterSec) },
    );
  }

  if (!(await ensureDatabaseReady())) {
    return sendJson(
      res,
      503,
      { status: 'error', message: 'Session service is unavailable because MongoDB is offline.' },
      origin,
    );
  }

  let body = {};
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(
      res,
      err?.statusCode === 413 ? 413 : 400,
      { status: 'error', message: 'Invalid refresh request.' },
      origin,
    );
  }

  const cookies = (await import('../utils/httpHelpers.mjs')).parseCookies(req);
  const candidateRefresh =
    (typeof body.refreshToken === 'string' && body.refreshToken.trim()) ||
    (typeof req.headers['x-refresh-token'] === 'string' && req.headers['x-refresh-token'].trim()) ||
    cookies.lexiband_refresh ||
    null;

  if (!candidateRefresh) {
    return sendJson(res, 401, { status: 'error', message: 'Refresh token missing.' }, origin);
  }

  const verified = verifyJwtToken(candidateRefresh, 'refresh');
  if (!verified.valid || verified.expired) {
    return sendJson(res, 401, { status: 'error', message: 'Refresh session expired or invalid.' }, origin);
  }

  const sessionDoc = await SessionModel.findOne({
    sessionId: verified.payload.sid,
    learnerEmail: verified.payload.sub,
    revoked: false,
  });

  if (!sessionDoc || sessionDoc.refreshExpiresAt <= new Date()) {
    return sendJson(res, 401, { status: 'error', message: 'Session no longer active. Please sign in.' }, origin);
  }

  const refreshHash = hashTokenDigest(candidateRefresh);
  if (sessionDoc.refreshTokenHash !== refreshHash) {
    if (isWithinRefreshGrace(sessionDoc, refreshHash)) {
      return sendJson(
        res,
        409,
        { status: 'error', message: 'Session rotation already in progress. Please retry.' },
        origin,
      );
    }
    await SessionModel.updateOne({ sessionId: sessionDoc.sessionId }, { $set: { revoked: true } });
    return sendJson(res, 401, { status: 'error', message: 'Session token invalidated. Please sign in again.' }, origin);
  }

  const user = await LearnerProfileModel.findOne({ email: sessionDoc.learnerEmail }).select('+passwordHash');
  if (!user) {
    return sendJson(res, 401, { status: 'error', message: 'Account not found.' }, origin);
  }

  if (computePasswordFingerprint(user.email, user.passwordHash || '') !== sessionDoc.passwordFingerprint) {
    await SessionModel.updateOne({ sessionId: sessionDoc.sessionId }, { $set: { revoked: true } });
    return sendJson(res, 401, { status: 'error', message: 'Credentials updated. Please sign in again.' }, origin);
  }

  const rotated = await rotateDbSession(sessionDoc, user, req, res);
  if (!rotated) {
    return sendJson(res, 401, { status: 'error', message: 'Unable to rotate session token.' }, origin);
  }

  return sendJson(
    res,
    200,
    {
      status: 'ok',
      token: rotated.accessToken,
      refreshToken: rotated.refreshToken,
      expiresAt: rotated.accessExpiresAt.toISOString(),
      refreshExpiresAt: rotated.refreshExpiresAt.toISOString(),
      rotateIntervalMs: rotated.rotateIntervalMs,
      learner: toPublicLearner(user),
    },
    origin,
  );
}

export async function handleGetMe(req, res, origin) {
  if (!(await ensureDatabaseReady())) {
    return sendJson(
      res,
      503,
      { status: 'error', message: 'Session service unavailable because MongoDB is offline.' },
      origin,
    );
  }

  const resolved = await resolveAuthSession(req, res);
  if (!resolved) {
    return sendJson(res, 401, { status: 'error', message: 'Not authenticated.' }, origin);
  }

  return sendJson(
    res,
    200,
    {
      status: 'ok',
      learner: toPublicLearner(resolved.user),
      ...(resolved.rotatedTokens
        ? {
            token: resolved.rotatedTokens.accessToken,
            refreshToken: resolved.rotatedTokens.refreshToken,
            expiresAt: resolved.rotatedTokens.accessExpiresAt.toISOString(),
            refreshExpiresAt: resolved.rotatedTokens.refreshExpiresAt.toISOString(),
          }
        : {}),
    },
    origin,
  );
}

export async function handleLogout(req, res, origin) {
  await revokeDbSession(req, res);
  return sendJson(res, 200, { status: 'ok', message: 'Signed out cleanly.' }, origin);
}

export async function handleGoogleAuth(req, res, origin) {
  const rl = consumeRateLimit(req, 'auth:google', 15, 5 * 60 * 1000);
  if (!rl.allowed) {
    return sendJson(
      res,
      429,
      { status: 'error', message: 'Too many Google sign-in attempts. Please wait briefly.' },
      origin,
      { 'Retry-After': String(rl.retryAfterSec) },
    );
  }

  if (!(await ensureDatabaseReady())) {
    return sendJson(
      res,
      503,
      { status: 'error', message: 'Authentication service is unavailable because MongoDB is offline.' },
      origin,
    );
  }

  if (!SERVER_CONFIG.firebase.projectId) {
    return sendJson(
      res,
      503,
      { status: 'error', code: 'FIREBASE_NOT_CONFIGURED', message: 'Firebase Google Auth is not configured on the server.' },
      origin,
    );
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(
      res,
      err?.statusCode === 413 ? 413 : 400,
      { status: 'error', message: 'Invalid Google sign-in payload.' },
      origin,
    );
  }

  const mode = body.mode === 'login' || body.mode === 'register' ? body.mode : null;
  if (!mode) {
    return sendJson(
      res,
      400,
      { status: 'error', message: 'Google auth mode must be "login" or "register".' },
      origin,
    );
  }

  const verified = await verifyFirebaseIdToken(body.idToken, SERVER_CONFIG.firebase.projectId).catch((err) => ({
    valid: false,
    reason: err instanceof Error ? err.message : 'Unable to verify Firebase token.',
  }));

  if (!verified.valid) {
    return sendJson(
      res,
      401,
      { status: 'error', message: verified.reason || 'Google authentication failed.' },
      origin,
    );
  }

  const email = verified.email;
  const fallbackName = email.split('@')[0] || 'LexiBand Learner';
  const cleanName = stripCrlf(verified.name || fallbackName, 80);
  const rawBand = Number(body.targetBand);
  const boundedBand = Number.isFinite(rawBand)
    ? Math.min(9.0, Math.max(4.0, Math.round(rawBand * 2) / 2))
    : 7.5;

  let user = await LearnerProfileModel.findOne({ email }).select('+passwordHash');
  let isNewUser = false;

  if (mode === 'login') {
    if (!user) {
      return sendJson(
        res,
        404,
        {
          status: 'error',
          code: 'ACCOUNT_NOT_FOUND',
          message: 'No account found for this Google email. Please sign up with Google first.',
        },
        origin,
      );
    }
    if (user.firebaseUid && user.firebaseUid !== verified.uid) {
      return sendJson(
        res,
        409,
        { status: 'error', message: 'This email is already linked to another Google account.' },
        origin,
      );
    }
    const nextProvider = user.passwordHash ? 'local+google' : 'google';
    if (!user.firebaseUid || user.authProvider !== nextProvider) {
      await LearnerProfileModel.updateOne(
        { _id: user._id },
        { $set: { firebaseUid: verified.uid, authProvider: nextProvider } },
      );
    }
  } else {
    if (user) {
      return sendJson(
        res,
        409,
        {
          status: 'error',
          code: 'ACCOUNT_EXISTS',
          message: 'An account with this email already exists. Please sign in instead.',
        },
        origin,
      );
    }
    isNewUser = true;
    user = await LearnerProfileModel.create({
      name: cleanName.length >= 2 ? cleanName : 'LexiBand Learner',
      email,
      role: 'user',
      authProvider: 'google',
      firebaseUid: verified.uid,
      targetBand: boundedBand,
      isPro: false,
    });
  }

  const session = await createDbSession(user, req, res);
  let welcomeEmail;
  if (isNewUser) {
    const mail = await queueEmail({
      to: email,
      subject: 'Welcome to LexiBand IELTS Platform',
      text: `Hi ${user.name},\n\nWelcome to LexiBand! Your account is ready via Google Sign-In (Target Band: ${Number(user.targetBand || 7.5).toFixed(1)}).\n\nBest of luck with your IELTS preparation,\nLexiBand IELTS Platform`,
      tag: 'welcome',
      jobId: `welcome_${String(user._id)}`,
    });
    if (!mail.ok) {
      console.warn(`[LexiBand Welcome Email] Not queued for ${email}: ${mail.code} — ${mail.message}`);
    }
    welcomeEmail = mail.ok
      ? { status: 'queued', jobId: mail.jobId, smtpSource: mail.smtpSource }
      : { status: 'failed', code: mail.code, error: mail.message };
  }

  return sendJson(
    res,
    isNewUser ? 201 : 200,
    {
      status: 'ok',
      isNewUser,
      token: session.accessToken,
      refreshToken: session.refreshToken,
      expiresAt: session.accessExpiresAt.toISOString(),
      refreshExpiresAt: session.refreshExpiresAt.toISOString(),
      rotateIntervalMs: session.rotateIntervalMs,
      learner: toPublicLearner(user),
      ...(welcomeEmail ? { welcomeEmail } : {}),
    },
    origin,
  );
}

export async function handleForgotPassword(req, res, origin) {
  const rl = consumeRateLimit(req, 'auth:forgot', 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return sendJson(
      res,
      429,
      { status: 'error', message: 'Too many password reset requests. Please try again later.' },
      origin,
      { 'Retry-After': String(rl.retryAfterSec) },
    );
  }

  if (!(await ensureDatabaseReady())) {
    return sendJson(
      res,
      503,
      { status: 'error', message: 'Password reset service is unavailable because MongoDB is offline.' },
      origin,
    );
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(
      res,
      err?.statusCode === 413 ? 413 : 400,
      { status: 'error', message: 'Invalid password reset request.' },
      origin,
    );
  }

  const email = normalizeEmail(body.email);
  if (!isValidEmail(email)) {
    return sendJson(res, 400, { status: 'error', message: 'Please enter a valid email address.' }, origin);
  }

  const smtp = await resolveEffectiveSmtpConfig();
  if (!smtp.configured) {
    return sendJson(
      res,
      503,
      {
        status: 'error',
        code: 'SMTP_NOT_CONFIGURED',
        message: 'Password reset email cannot be sent because SMTP is not configured in Admin Settings or .env.',
      },
      origin,
    );
  }

  if (!(await ensureRedisHealthy())) {
    return sendJson(
      res,
      503,
      {
        status: 'error',
        code: 'EMAIL_QUEUE_UNAVAILABLE',
        message: 'Password reset email queue (Redis) is offline. Please start Redis and try again.',
      },
      origin,
    );
  }

  const user = await LearnerProfileModel.findOne({ email }).select('_id name email');
  if (!user) {
    return sendJson(
      res,
      200,
      {
        status: 'ok',
        message: 'If an account matches that email, a password reset code has been queued.',
      },
      origin,
    );
  }

  const resetCode = crypto.randomBytes(4).toString('hex').toUpperCase();
  await LearnerProfileModel.updateOne(
    { _id: user._id },
    {
      $set: {
        resetTokenHash: hashTokenDigest(resetCode),
        resetTokenExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
      },
    },
  );

  const queued = await queueEmail({
    to: user.email,
    subject: 'LexiBand Password Reset Code',
    text: `Hi ${user.name},\n\nUse this code within 15 minutes to reset your LexiBand password:\n\n${resetCode}\n\nIf you did not request a password reset, you can ignore this email.`,
    tag: 'password_reset',
  });

  if (!queued.ok) {
    return sendJson(
      res,
      queued.statusCode || 503,
      { status: 'error', code: queued.code, message: queued.message },
      origin,
    );
  }

  return sendJson(
    res,
    202,
    {
      status: 'ok',
      jobId: queued.jobId,
      smtpSource: queued.smtpSource,
      message: 'If an account matches that email, a password reset code has been queued.',
    },
    origin,
  );
}

export async function handleResetPassword(req, res, origin) {
  const rl = consumeRateLimit(req, 'auth:reset', 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return sendJson(
      res,
      429,
      { status: 'error', message: 'Too many password reset attempts. Please wait and try again.' },
      origin,
      { 'Retry-After': String(rl.retryAfterSec) },
    );
  }

  if (!(await ensureDatabaseReady())) {
    return sendJson(
      res,
      503,
      { status: 'error', message: 'Password reset service is unavailable because MongoDB is offline.' },
      origin,
    );
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(
      res,
      err?.statusCode === 413 ? 413 : 400,
      { status: 'error', message: 'Invalid password reset payload.' },
      origin,
    );
  }

  const email = normalizeEmail(body.email);
  const code = stripCrlf(String(body.code || ''), 32).toUpperCase();
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

  if (!isValidEmail(email) || !code) {
    return sendJson(res, 400, { status: 'error', message: 'Email and reset code are required.' }, origin);
  }

  const pwCheck = validatePasswordStrength(newPassword);
  if (!pwCheck.valid) {
    return sendJson(res, 400, { status: 'error', message: pwCheck.message }, origin);
  }

  const user = await LearnerProfileModel.findOne({ email }).select('+resetTokenHash +resetTokenExpiresAt');
  if (!user || !user.resetTokenHash || !user.resetTokenExpiresAt || user.resetTokenExpiresAt <= new Date()) {
    return sendJson(res, 400, { status: 'error', message: 'Reset code is invalid or has expired.' }, origin);
  }

  const expected = Buffer.from(user.resetTokenHash);
  const candidate = Buffer.from(hashTokenDigest(code));
  if (expected.length !== candidate.length || !crypto.timingSafeEqual(expected, candidate)) {
    return sendJson(res, 400, { status: 'error', message: 'Reset code is invalid or has expired.' }, origin);
  }

  await LearnerProfileModel.updateOne(
    { _id: user._id },
    {
      $set: { passwordHash: hashPassword(newPassword) },
      $unset: { resetTokenHash: 1, resetTokenExpiresAt: 1 },
    },
  );
  await SessionModel.updateMany({ learnerEmail: email, revoked: false }, { $set: { revoked: true } });

  return sendJson(
    res,
    200,
    { status: 'ok', message: 'Password updated successfully. Please sign in with your new password.' },
    origin,
  );
}
