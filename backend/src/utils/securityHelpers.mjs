import crypto from 'node:crypto';
import { SERVER_CONFIG } from '../config/envConfig.mjs';

const RATE_BUCKETS = new Map();
const MAX_RATE_BUCKETS = 5000;
const EMAIL_REGEX = /^[^\s@]{1,64}@[a-zA-Z0-9.-]{1,189}\.[a-zA-Z]{2,}$/;
const SAFE_HOSTNAME_REGEX = /^[a-zA-Z0-9.-]{1,253}$/;

export function getClientIp(req) {
  const remote = req?.socket?.remoteAddress || 'unknown';
  return String(remote).slice(0, 64);
}

/**
 * In-memory sliding window limiter to protect auth and AI routes from abuse.
 */
export function consumeRateLimit(req, scope, maxRequests, windowMs) {
  const now = Date.now();
  const key = `${scope}:${getClientIp(req)}`;

  if (RATE_BUCKETS.size >= MAX_RATE_BUCKETS) {
    for (const [bucketKey, timestamps] of RATE_BUCKETS.entries()) {
      const fresh = timestamps.filter((t) => now - t < windowMs);
      if (fresh.length === 0) RATE_BUCKETS.delete(bucketKey);
      else RATE_BUCKETS.set(bucketKey, fresh);
    }
    if (RATE_BUCKETS.size >= MAX_RATE_BUCKETS) {
      const firstKey = RATE_BUCKETS.keys().next().value;
      if (firstKey) RATE_BUCKETS.delete(firstKey);
    }
  }

  const existing = RATE_BUCKETS.get(key) || [];
  const active = existing.filter((t) => now - t < windowMs);

  if (active.length >= maxRequests) {
    const oldest = active[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    RATE_BUCKETS.set(key, active);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  active.push(now);
  RATE_BUCKETS.set(key, active);
  return { allowed: true, remaining: Math.max(0, maxRequests - active.length), retryAfterSec: 0 };
}

/**
 * Rejects MongoDB operator injection ($gt, $ne, etc.) and prototype pollution keys.
 */
export function hasUnsafeMongoKeys(value, depth = 0) {
  if (depth > 14 || value === null || value === undefined) return false;
  if (typeof value !== 'object') return false;

  if (Array.isArray(value)) {
    return value.some((item) => hasUnsafeMongoKeys(item, depth + 1));
  }

  for (const key of Object.keys(value)) {
    if (
      key.startsWith('$') ||
      key.includes('.') ||
      key === '__proto__' ||
      key === 'constructor' ||
      key === 'prototype'
    ) {
      return true;
    }
    if (hasUnsafeMongoKeys(value[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

export function normalizeEmail(email) {
  if (typeof email !== 'string') return '';
  return email.trim().toLowerCase();
}

export function isValidEmail(email) {
  const normalized = normalizeEmail(email);
  return normalized.length >= 5 && normalized.length <= 254 && EMAIL_REGEX.test(normalized);
}

export function validatePasswordStrength(password) {
  if (typeof password !== 'string') {
    return { valid: false, message: 'Password must be a valid string.' };
  }
  if (password.length < 8 || password.length > 128) {
    return { valid: false, message: 'Password must be between 8 and 128 characters.' };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one letter and one number.' };
  }
  return { valid: true };
}

export function stripCrlf(value, maxLen = 255) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n\0]+/g, ' ').trim().slice(0, maxLen);
}

export function isValidSlug(value, maxLen = 100) {
  return typeof value === 'string' && value.length >= 1 && value.length <= maxLen && /^[a-zA-Z0-9_-]+$/.test(value);
}

export function isAllowedSmtpHost(host) {
  const cleaned = stripCrlf(host, 253).toLowerCase();
  if (!cleaned || !SAFE_HOSTNAME_REGEX.test(cleaned)) return false;

  // Block link-local and cloud instance metadata endpoints (SSRF mitigation)
  if (
    cleaned === 'metadata' ||
    cleaned === 'metadata.google.internal' ||
    cleaned.startsWith('169.254.') ||
    cleaned === '100.100.100.200' ||
    cleaned.startsWith('::ffff:169.254.')
  ) {
    return false;
  }
  return true;
}

function deriveEncryptionKey() {
  return crypto
    .createHash('sha256')
    .update(String(SERVER_CONFIG.auth.secret || ''))
    .digest();
}

export function encryptSecret(plainText) {
  if (typeof plainText !== 'string' || !plainText) return '';
  if (plainText.startsWith('enc:v1:')) return plainText;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptSecret(stored) {
  if (typeof stored !== 'string' || !stored) return '';
  if (!stored.startsWith('enc:v1:')) return stored;
  const parts = stored.split(':');
  if (parts.length !== 5) return '';
  try {
    const iv = Buffer.from(parts[2], 'base64url');
    const tag = Buffer.from(parts[3], 'base64url');
    const ciphertext = Buffer.from(parts[4], 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', deriveEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}
