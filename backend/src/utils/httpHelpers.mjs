import { SERVER_CONFIG } from '../config/envConfig.mjs';
import { hasUnsafeMongoKeys } from './securityHelpers.mjs';

export function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (origin === SERVER_CONFIG.server.clientOrigin) return true;
  return /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
}

export function buildCorsAndSecurityHeaders(origin, extraHeaders = {}) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    Pragma: 'no-cache',
    ...extraHeaders,
  };

  if (origin && isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
    headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization, X-Refresh-Token, X-Job-Token';
    headers['Access-Control-Expose-Headers'] = 'X-Refreshed-Access-Token, X-Refreshed-Refresh-Token, X-Session-Rotated-At';
    headers.Vary = 'Origin, Cookie';
  } else {
    headers.Vary = 'Origin, Cookie';
  }

  return headers;
}

export function appendSetCookie(res, cookieStrings) {
  if (!Array.isArray(cookieStrings) || cookieStrings.length === 0) return;
  const existing = res.getHeader('Set-Cookie');
  const prev = Array.isArray(existing) ? existing : existing ? [String(existing)] : [];
  res.setHeader('Set-Cookie', [...prev, ...cookieStrings]);
}

export function parseCookies(req) {
  const raw = req?.headers?.cookie;
  if (!raw || typeof raw !== 'string') return {};
  const cookies = {};
  for (const part of raw.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

export function sendJson(res, status, data, origin, extraHeaders = {}) {
  res.writeHead(status, buildCorsAndSecurityHeaders(origin, extraHeaders));
  res.end(JSON.stringify(data));
}

export function readJsonBody(req, maxBytesOverride) {
  return new Promise((resolve, reject) => {
    const limit = maxBytesOverride ?? SERVER_CONFIG.server.maxPayloadBytes;
    const chunks = [];
    let total = 0;

    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limit) {
        const err = new Error('PAYLOAD_TOO_LARGE');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        if (!raw.trim()) {
          resolve({});
          return;
        }
        const parsed = JSON.parse(raw);
        if (hasUnsafeMongoKeys(parsed)) {
          const err = new Error('INVALID_INPUT_KEYS');
          err.statusCode = 400;
          reject(err);
          return;
        }
        resolve(parsed);
      } catch {
        const err = new Error('INVALID_JSON');
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on('error', reject);
  });
}
