import crypto from 'node:crypto';
import { isDatabaseConnected } from '../config/database.mjs';
import { SERVER_CONFIG } from '../config/envConfig.mjs';
import { LearnerProfileModel } from '../models/db/LearnerProfileModel.mjs';
import { SessionModel } from '../models/db/SessionModel.mjs';
import { appendSetCookie, parseCookies, sendJson } from './httpHelpers.mjs';
import { getClientIp, normalizeEmail } from './securityHelpers.mjs';

export const ACCESS_COOKIE_NAME = 'lexiband_access';
export const REFRESH_COOKIE_NAME = 'lexiband_refresh';

const JWT_HEADER_B64 = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

/**
 * Binds stored session records directly to both the user's email and current password hash.
 */
export function computePasswordFingerprint(email, passwordHash) {
  return crypto
    .createHmac('sha256', SERVER_CONFIG.auth.secret)
    .update(`${normalizeEmail(email)}::${String(passwordHash || '')}`)
    .digest('hex');
}

const REFRESH_GRACE_WINDOW_MS = 10_000;

export function isWithinRefreshGrace(sessionDoc, refreshHash, now = new Date()) {
  return Boolean(
    sessionDoc?.previousRefreshTokenHash &&
      sessionDoc.previousRefreshTokenHash === refreshHash &&
      sessionDoc.previousRefreshGraceUntil &&
      new Date(sessionDoc.previousRefreshGraceUntil).getTime() > now.getTime(),
  );
}

export function hashTokenDigest(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

function getSecretForType(tokenType) {
  return tokenType === 'refresh'
    ? SERVER_CONFIG.auth.refreshSecret
    : SERVER_CONFIG.auth.accessSecret;
}

export function signJwtToken(payload, { type = 'access', ttlMs } = {}) {
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = Math.floor((Date.now() + ttlMs) / 1000);
  const claims = {
    ...payload,
    typ: type,
    jti: crypto.randomUUID(),
    iat: nowSec,
    exp: expSec,
  };
  const bodyB64 = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const signingInput = `${JWT_HEADER_B64}.${bodyB64}`;
  const sig = crypto
    .createHmac('sha256', getSecretForType(type))
    .update(signingInput)
    .digest('base64url');
  return `${signingInput}.${sig}`;
}

export function verifyJwtToken(token, expectedType = 'access', { ignoreExpiration = false } = {}) {
  if (!token || typeof token !== 'string') return { valid: false, reason: 'missing' };
  const parts = token.split('.');
  if (parts.length !== 3) return { valid: false, reason: 'malformed' };

  const [headerB64, bodyB64, sigB64] = parts;
  try {
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    if (header.alg !== 'HS256' || header.typ !== 'JWT') {
      return { valid: false, reason: 'invalid_header' };
    }
    const expectedSig = crypto
      .createHmac('sha256', getSecretForType(expectedType))
      .update(`${headerB64}.${bodyB64}`)
      .digest('base64url');
    const a = Buffer.from(sigB64);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { valid: false, reason: 'invalid_signature' };
    }

    const payload = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8'));
    if (payload.typ !== expectedType || !payload.sid || !payload.sub) {
      return { valid: false, reason: 'invalid_claims' };
    }
    const nowSec = Math.floor(Date.now() / 1000);
    const expired = typeof payload.exp !== 'number' || payload.exp <= nowSec;
    if (expired && !ignoreExpiration) {
      return { valid: false, expired: true, payload };
    }
    return { valid: true, expired, payload };
  } catch {
    return { valid: false, reason: 'parse_error' };
  }
}

export function setAuthCookies(res, accessToken, refreshToken) {
  const isProd = process.env.NODE_ENV === 'production';
  const secureFlag = isProd ? '; Secure' : '';
  const accessMaxAge = Math.floor(SERVER_CONFIG.auth.accessTtlMs / 1000);
  const refreshMaxAge = Math.floor(SERVER_CONFIG.auth.refreshTtlMs / 1000);

  appendSetCookie(res, [
    `${ACCESS_COOKIE_NAME}=${encodeURIComponent(accessToken)}; HttpOnly; SameSite=Lax; Path=/api; Max-Age=${accessMaxAge}${secureFlag}`,
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(refreshToken)}; HttpOnly; SameSite=Lax; Path=/api; Max-Age=${refreshMaxAge}${secureFlag}`,
  ]);
}

export function clearAuthCookies(res) {
  appendSetCookie(res, [
    `${ACCESS_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/api; Max-Age=0`,
    `${REFRESH_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/api; Max-Age=0`,
  ]);
}

function attachRotatedHeaders(res, tokens) {
  if (!res || !tokens) return;
  res.setHeader('X-Refreshed-Access-Token', tokens.accessToken);
  res.setHeader('X-Refreshed-Refresh-Token', tokens.refreshToken);
  res.setHeader('X-Session-Rotated-At', tokens.rotatedAt.toISOString());
  setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
}

/**
 * Generates a fresh 5-minute JWT access token + rolling refresh token and persists their SHA-256 digests in MongoDB.
 */
export async function createDbSession(user, req, res) {
  const sessionId = crypto.randomUUID();
  const now = new Date();
  const accessExpiresAt = new Date(now.getTime() + SERVER_CONFIG.auth.accessTtlMs);
  const refreshExpiresAt = new Date(now.getTime() + SERVER_CONFIG.auth.refreshTtlMs);

  const email = normalizeEmail(user.email);
  const accessToken = signJwtToken(
    { sid: sessionId, sub: email },
    { type: 'access', ttlMs: SERVER_CONFIG.auth.accessTtlMs },
  );
  const refreshToken = signJwtToken(
    { sid: sessionId, sub: email },
    { type: 'refresh', ttlMs: SERVER_CONFIG.auth.refreshTtlMs },
  );

  const passwordFingerprint = computePasswordFingerprint(email, user.passwordHash);
  const userAgent = String(req?.headers?.['user-agent'] || '').slice(0, 240);
  const ip = getClientIp(req);

  await SessionModel.create({
    sessionId,
    learnerEmail: email,
    passwordFingerprint,
    accessTokenHash: hashTokenDigest(accessToken),
    refreshTokenHash: hashTokenDigest(refreshToken),
    accessExpiresAt,
    refreshExpiresAt,
    lastRotatedAt: now,
    rotationCount: 0,
    userAgent,
    ip,
    revoked: false,
  });

  if (res) {
    setAuthCookies(res, accessToken, refreshToken);
  }

  return {
    sessionId,
    accessToken,
    refreshToken,
    accessExpiresAt,
    refreshExpiresAt,
    rotateIntervalMs: SERVER_CONFIG.auth.rotateIntervalMs,
  };
}

/**
 * Generates a brand-new token pair and atomically replaces the old token hashes stored in MongoDB.
 */
export async function rotateDbSession(sessionDoc, user, req, res) {
  const email = normalizeEmail(user.email);
  const expectedFingerprint = computePasswordFingerprint(email, user.passwordHash);
  if (sessionDoc.passwordFingerprint !== expectedFingerprint) {
    await SessionModel.updateOne({ sessionId: sessionDoc.sessionId }, { $set: { revoked: true } });
    return null;
  }

  const now = new Date();
  const accessExpiresAt = new Date(now.getTime() + SERVER_CONFIG.auth.accessTtlMs);
  const refreshExpiresAt = new Date(now.getTime() + SERVER_CONFIG.auth.refreshTtlMs);

  const newAccessToken = signJwtToken(
    { sid: sessionDoc.sessionId, sub: email },
    { type: 'access', ttlMs: SERVER_CONFIG.auth.accessTtlMs },
  );
  const newRefreshToken = signJwtToken(
    { sid: sessionDoc.sessionId, sub: email },
    { type: 'refresh', ttlMs: SERVER_CONFIG.auth.refreshTtlMs },
  );

  const updated = await SessionModel.findOneAndUpdate(
    {
      sessionId: sessionDoc.sessionId,
      refreshTokenHash: sessionDoc.refreshTokenHash,
      revoked: false,
    },
    {
      $set: {
        accessTokenHash: hashTokenDigest(newAccessToken),
        previousRefreshTokenHash: sessionDoc.refreshTokenHash,
        previousRefreshGraceUntil: new Date(now.getTime() + REFRESH_GRACE_WINDOW_MS),
        refreshTokenHash: hashTokenDigest(newRefreshToken),
        accessExpiresAt,
        refreshExpiresAt,
        lastRotatedAt: now,
        userAgent: String(req?.headers?.['user-agent'] || '').slice(0, 240),
        ip: getClientIp(req),
      },
      $inc: { rotationCount: 1 },
    },
    { returnDocument: 'after' },
  );

  if (!updated) {
    return null;
  }

  const tokens = {
    sessionId: sessionDoc.sessionId,
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    accessExpiresAt,
    refreshExpiresAt,
    rotatedAt: now,
    rotateIntervalMs: SERVER_CONFIG.auth.rotateIntervalMs,
  };

  if (res) {
    attachRotatedHeaders(res, tokens);
  }
  return tokens;
}

export function extractTokensFromRequest(req) {
  const cookies = parseCookies(req);
  const authHeader = req?.headers?.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const headerRefresh =
    typeof req?.headers?.['x-refresh-token'] === 'string'
      ? req.headers['x-refresh-token'].trim()
      : null;

  return {
    accessToken: bearerToken || cookies[ACCESS_COOKIE_NAME] || null,
    refreshToken: headerRefresh || cookies[REFRESH_COOKIE_NAME] || null,
  };
}

export function toPublicLearner(userDoc) {
  if (!userDoc) return null;
  return {
    name: userDoc.name,
    email: userDoc.email,
    targetBand: userDoc.targetBand ?? 7.5,
    isPro: Boolean(userDoc.isPro),
    ...(userDoc.role === 'admin' ? { canManage: true } : {}),
  };
}

/**
 * Verifies incoming JWT against MongoDB SessionModel & password digest;
 * transparently rotates when 5-min window elapses if a valid refresh token accompanies the request.
 */
export async function resolveAuthSession(req, res) {
  if (!isDatabaseConnected()) return null;

  const { accessToken, refreshToken } = extractTokensFromRequest(req);
  const now = new Date();

  if (accessToken) {
    const check = verifyJwtToken(accessToken, 'access');
    if (check.valid && !check.expired) {
      const accessHash = hashTokenDigest(accessToken);
      const sessionDoc = await SessionModel.findOne({
        sessionId: check.payload.sid,
        learnerEmail: check.payload.sub,
        accessTokenHash: accessHash,
        revoked: false,
      });

      if (!sessionDoc || sessionDoc.refreshExpiresAt <= now) {
        return null;
      }

      const user = await LearnerProfileModel.findOne({ email: sessionDoc.learnerEmail }).select('+passwordHash');
      if (!user) return null;

      if (computePasswordFingerprint(user.email, user.passwordHash || '') !== sessionDoc.passwordFingerprint) {
        await SessionModel.updateOne({ sessionId: sessionDoc.sessionId }, { $set: { revoked: true } });
        return null;
      }

      let rotatedTokens = null;
      const elapsedSinceRotation = now.getTime() - new Date(sessionDoc.lastRotatedAt).getTime();
      if (elapsedSinceRotation >= SERVER_CONFIG.auth.rotateIntervalMs && refreshToken) {
        const refreshCheck = verifyJwtToken(refreshToken, 'refresh');
        if (
          refreshCheck.valid &&
          !refreshCheck.expired &&
          refreshCheck.payload.sid === sessionDoc.sessionId &&
          hashTokenDigest(refreshToken) === sessionDoc.refreshTokenHash
        ) {
          rotatedTokens = await rotateDbSession(sessionDoc, user, req, res);
        }
      }

      return { user, session: sessionDoc, rotatedTokens };
    }
  }

  // Fallback seamless refresh on API call when 5-min access token has expired/is missing but valid DB-matched refresh token is present
  if (refreshToken) {
    const refreshCheck = verifyJwtToken(refreshToken, 'refresh');
    if (!refreshCheck.valid || refreshCheck.expired) return null;

    const refreshHash = hashTokenDigest(refreshToken);
    const sessionDoc = await SessionModel.findOne({
      sessionId: refreshCheck.payload.sid,
      learnerEmail: refreshCheck.payload.sub,
      revoked: false,
    });

    if (!sessionDoc || sessionDoc.refreshExpiresAt <= now) return null;

    if (sessionDoc.refreshTokenHash !== refreshHash) {
      if (isWithinRefreshGrace(sessionDoc, refreshHash, now)) {
        const user = await LearnerProfileModel.findOne({ email: sessionDoc.learnerEmail }).select('+passwordHash');
        if (!user) return null;
        if (computePasswordFingerprint(user.email, user.passwordHash || '') !== sessionDoc.passwordFingerprint) {
          await SessionModel.updateOne({ sessionId: sessionDoc.sessionId }, { $set: { revoked: true } });
          return null;
        }
        return { user, session: sessionDoc, rotatedTokens: null };
      }
      // Stale/reused refresh token detected outside grace window -> invalidate session
      await SessionModel.updateOne({ sessionId: sessionDoc.sessionId }, { $set: { revoked: true } });
      return null;
    }

    const user = await LearnerProfileModel.findOne({ email: sessionDoc.learnerEmail }).select('+passwordHash');
    if (!user) return null;

    const rotatedTokens = await rotateDbSession(sessionDoc, user, req, res);
    if (!rotatedTokens) return null;

    return { user, session: sessionDoc, rotatedTokens };
  }

  return null;
}

export async function revokeDbSession(req, res) {
  if (!isDatabaseConnected()) {
    if (res) clearAuthCookies(res);
    return;
  }

  const { accessToken, refreshToken } = extractTokensFromRequest(req);
  const candidate = accessToken
    ? verifyJwtToken(accessToken, 'access', { ignoreExpiration: true })
    : refreshToken
      ? verifyJwtToken(refreshToken, 'refresh', { ignoreExpiration: true })
      : null;

  if (candidate?.payload?.sid) {
    await SessionModel.deleteOne({
      sessionId: candidate.payload.sid,
      learnerEmail: candidate.payload.sub,
    });
  } else if (accessToken) {
    await SessionModel.deleteOne({ accessTokenHash: hashTokenDigest(accessToken) });
  } else if (refreshToken) {
    await SessionModel.deleteOne({ refreshTokenHash: hashTokenDigest(refreshToken) });
  }

  if (res) {
    clearAuthCookies(res);
  }
}

export async function requireAuth(req, res, origin) {
  const resolved = await resolveAuthSession(req, res);
  if (!resolved) {
    sendJson(
      res,
      401,
      { status: 'error', message: 'Authentication required. Please sign in again.' },
      origin,
    );
    return null;
  }
  return resolved;
}

export async function requireAdmin(req, res, origin) {
  const resolved = await requireAuth(req, res, origin);
  if (!resolved) return null;
  if (resolved.user.role !== 'admin') {
    sendJson(
      res,
      403,
      { status: 'error', message: 'Forbidden: elevated privileges are required.' },
      origin,
    );
    return null;
  }
  return resolved;
}

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let cachedFirebaseCerts = { certs: null, expiresAt: 0 };

async function fetchGoogleSecureTokenCerts(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedFirebaseCerts.certs && now < cachedFirebaseCerts.expiresAt) {
    return cachedFirebaseCerts.certs;
  }
  const resp = await fetch(FIREBASE_CERTS_URL, { signal: AbortSignal.timeout(8000) });
  if (!resp.ok) {
    throw new Error(`Unable to fetch Firebase public keys (HTTP ${resp.status}).`);
  }
  const certs = await resp.json();
  const cacheHeader = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheHeader.match(/max-age=(\d+)/i);
  const maxAgeMs = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) * 1000 : 300_000;
  cachedFirebaseCerts = { certs, expiresAt: now + maxAgeMs };
  return certs;
}

/**
 * Verifies a Firebase ID token using Google's X.509 certificates and Node's native crypto.
 * Optionally accepts a certMap override for offline unit testing.
 */
export async function verifyFirebaseIdToken(idToken, expectedProjectId, certMapOverride = null) {
  if (!expectedProjectId) {
    return { valid: false, reason: 'Firebase project ID is not configured on the server.' };
  }
  if (!idToken || typeof idToken !== 'string') {
    return { valid: false, reason: 'Missing Firebase ID token.' };
  }
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    return { valid: false, reason: 'Malformed Firebase ID token.' };
  }

  const [headerB64, bodyB64, sigB64] = parts;
  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8'));
  } catch {
    return { valid: false, reason: 'Unreadable Firebase token payload.' };
  }

  if (header?.alg !== 'RS256' || typeof header?.kid !== 'string' || !header.kid) {
    return { valid: false, reason: 'Unsupported Firebase token algorithm or key ID.' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;
  if (payload?.aud !== expectedProjectId || payload?.iss !== expectedIssuer) {
    return { valid: false, reason: 'Firebase token project mismatch.' };
  }
  if (typeof payload?.sub !== 'string' || !payload.sub || payload.sub.length > 128) {
    return { valid: false, reason: 'Invalid Firebase subject.' };
  }
  if (typeof payload?.exp !== 'number' || payload.exp <= nowSec) {
    return { valid: false, reason: 'Firebase session expired. Please sign in with Google again.' };
  }
  if (typeof payload?.iat !== 'number' || payload.iat > nowSec + 300) {
    return { valid: false, reason: 'Invalid Firebase issued-at timestamp.' };
  }
  if (typeof payload?.auth_time !== 'number' || payload.auth_time > nowSec + 300) {
    return { valid: false, reason: 'Invalid Firebase auth_time claim.' };
  }
  if (payload?.email_verified !== true || typeof payload?.email !== 'string') {
    return { valid: false, reason: 'A verified Google email address is required.' };
  }

  let certPem = certMapOverride?.[header.kid];
  if (!certPem && !certMapOverride) {
    let certs = await fetchGoogleSecureTokenCerts(false);
    certPem = certs?.[header.kid];
    if (!certPem) {
      certs = await fetchGoogleSecureTokenCerts(true);
      certPem = certs?.[header.kid];
    }
  }
  if (!certPem) {
    return { valid: false, reason: 'Matching Google signing certificate not found.' };
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${bodyB64}`);
  verifier.end();
  const signatureOk = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
  if (!signatureOk) {
    return { valid: false, reason: 'Invalid Firebase token signature.' };
  }

  return {
    valid: true,
    uid: payload.sub,
    email: normalizeEmail(payload.email),
    name: typeof payload.name === 'string' ? payload.name.trim() : '',
  };
}
