import { ensureDatabaseReady } from '../config/database.mjs';
import { LearnerProfileModel } from '../models/db/LearnerProfileModel.mjs';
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
  if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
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

  const { SessionModel } = await import('../models/db/SessionModel.mjs');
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
  if (!user || !user.passwordHash) {
    return sendJson(res, 401, { status: 'error', message: 'Account not found.' }, origin);
  }

  if (computePasswordFingerprint(user.email, user.passwordHash) !== sessionDoc.passwordFingerprint) {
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
