import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../../../.env');
dotenv.config({ path: rootEnvPath, quiet: true });

function parseNumber(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function parseBool(value, fallback) {
  if (value === undefined || value === '') return fallback;
  return String(value).toLowerCase() === 'true';
}

const isProduction = process.env.NODE_ENV === 'production';

const rawAuthSecret = (process.env.AUTH_SECRET || '').trim();
if (!rawAuthSecret && isProduction) {
  throw new Error('[LexiBand Security] AUTH_SECRET must be set in production.');
}
const authSecret =
  rawAuthSecret ||
  (() => {
    console.warn('[LexiBand Security] AUTH_SECRET missing in .env; generating ephemeral dev secret.');
    return crypto.randomBytes(48).toString('hex');
  })();

const accessSecret = (process.env.JWT_ACCESS_SECRET || '').trim() || authSecret;
const refreshSecret = (process.env.JWT_REFRESH_SECRET || '').trim() || authSecret;
if (
  isProduction &&
  (!(process.env.JWT_ACCESS_SECRET || '').trim() || !(process.env.JWT_REFRESH_SECRET || '').trim())
) {
  console.warn('[LexiBand Security] JWT_ACCESS_SECRET/JWT_REFRESH_SECRET unset; deriving from AUTH_SECRET.');
}

const rawApiKey = (process.env.GEMINI_API_KEY || '').trim();
const isPlaceholderKey =
  !rawApiKey ||
  rawApiKey === 'your_gemini_api_key_here' ||
  rawApiKey.startsWith('PASTE_');

export const SERVER_CONFIG = {
  aiProvider: (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase(),
  geminiApiKey: isPlaceholderKey ? '' : rawApiKey,
  aiConfigured: !isPlaceholderKey,
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
  geminiFallbackModel: (process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.1-flash-lite').trim(),
  generation: {
    freeTierMode: parseBool(process.env.AI_FREE_TIER_MODE, true),
    temperature: Math.max(0, Math.min(2, parseNumber(process.env.AI_TEMPERATURE, 0.2))),
    topP: Math.max(0.05, Math.min(1, parseNumber(process.env.AI_TOP_P, 0.9))),
    maxOutputTokens: Math.max(512, Math.min(16384, Math.round(parseNumber(process.env.AI_MAX_OUTPUT_TOKENS, 3072)))),
    seed: process.env.AI_SEED ? Math.round(parseNumber(process.env.AI_SEED, 42)) : undefined,
    thinkingLevel: (process.env.AI_THINKING_LEVEL || 'low').trim().toLowerCase(),
    storeInteractions: parseBool(process.env.AI_STORE_INTERACTIONS, false),
  },
  ielts: {
    defaultVariant: process.env.IELTS_DEFAULT_VARIANT || 'Academic',
    bandPrecision: parseNumber(process.env.IELTS_BAND_PRECISION, 0.5),
    strictExaminerMode: parseBool(process.env.IELTS_STRICT_EXAMINER_MODE, true),
    includeFewShotExamples: parseBool(process.env.IELTS_INCLUDE_FEW_SHOT_EXAMPLES, true),
  },
  server: {
    host: (process.env.API_HOST || '127.0.0.1').trim(),
    port: Math.round(parseNumber(process.env.API_PORT, 8787)),
    clientOrigin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').trim(),
    requestTimeoutMs: Math.round(parseNumber(process.env.REQUEST_TIMEOUT_MS, 45000)),
    maxPayloadBytes: Math.round(parseNumber(process.env.MAX_PAYLOAD_BYTES, 524288)),
  },
  database: {
    uri: (process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/lexiband_ielts').trim(),
    dbName: (process.env.MONGODB_DB_NAME || 'lexiband_ielts').trim(),
    connectTimeoutMs: Math.max(1000, Math.round(parseNumber(process.env.MONGODB_CONNECT_TIMEOUT_MS, 5000))),
    autoSeed: parseBool(process.env.MONGODB_AUTO_SEED, true),
  },
  auth: {
    secret: authSecret,
    accessSecret,
    refreshSecret,
    accessTtlMs: Math.max(60000, Math.round(parseNumber(process.env.JWT_ACCESS_TTL_MS, 300000))),
    refreshTtlMs: Math.max(3600000, Math.round(parseNumber(process.env.JWT_REFRESH_TTL_MS, 2592000000))),
    rotateIntervalMs: Math.max(60000, Math.round(parseNumber(process.env.TOKEN_ROTATE_INTERVAL_MS, 300000))),
    tokenTtlMs: 30 * 24 * 60 * 60 * 1000,
  },
  adminSeed: {
    email: (process.env.ADMIN_SEED_EMAIL || '').trim().toLowerCase(),
    password: process.env.ADMIN_SEED_PASSWORD || '',
  },
  smtp: {
    host: (process.env.SMTP_HOST || '').trim(),
    port: Math.round(parseNumber(process.env.SMTP_PORT, 587)),
    secure: parseBool(process.env.SMTP_SECURE, false),
    user: (process.env.SMTP_USER || '').trim(),
    pass: process.env.SMTP_PASS || '',
    fromEmail: (process.env.SMTP_FROM_EMAIL || 'noreply@lexiband.local').trim(),
    fromName: (process.env.SMTP_FROM_NAME || 'LexiBand IELTS Platform').trim(),
  },
  redis: {
    url: (process.env.REDIS_URL || 'redis://127.0.0.1:6379').trim(),
  },
  queue: {
    name: (process.env.QUEUE_NAME || 'lexiband-ai-evaluation').trim(),
    concurrency: Math.max(1, Math.min(8, Math.round(parseNumber(process.env.QUEUE_CONCURRENCY, 2)))),
    rateMax: Math.max(1, Math.round(parseNumber(process.env.QUEUE_RATE_MAX, 10))),
    rateDurationMs: Math.max(1000, Math.round(parseNumber(process.env.QUEUE_RATE_DURATION_MS, 60000))),
    maxAttempts: Math.max(1, Math.min(5, Math.round(parseNumber(process.env.QUEUE_MAX_ATTEMPTS, 3)))),
    maxDepth: Math.max(10, Math.round(parseNumber(process.env.QUEUE_MAX_DEPTH, 200))),
    jobTtlMs: Math.max(60000, Math.round(parseNumber(process.env.QUEUE_JOB_TTL_MS, 3600000))),
    embeddedWorker: parseBool(process.env.EMBEDDED_WORKER, true),
  },
  emailQueue: {
    name: (process.env.EMAIL_QUEUE_NAME || 'lexiband-email').trim(),
    concurrency: Math.max(1, Math.min(8, Math.round(parseNumber(process.env.EMAIL_QUEUE_CONCURRENCY, 2)))),
    rateMax: Math.max(1, Math.round(parseNumber(process.env.EMAIL_RATE_MAX, 20))),
    rateDurationMs: Math.max(1000, Math.round(parseNumber(process.env.EMAIL_RATE_DURATION_MS, 60000))),
    maxAttempts: Math.max(1, Math.min(5, Math.round(parseNumber(process.env.EMAIL_MAX_ATTEMPTS, 3)))),
    maxDepth: Math.max(10, Math.round(parseNumber(process.env.EMAIL_QUEUE_MAX_DEPTH, 500))),
  },
  quota: {
    freeSubmissionsPerTest: Math.max(1, Math.round(parseNumber(process.env.FREE_SUBMISSIONS_PER_TEST, 1))),
  },
  firebase: {
    projectId: (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '').trim(),
  },
};

export function getPublicHealthConfig() {
  return {
    status: 'ok',
    aiConfigured: SERVER_CONFIG.aiConfigured,
    ieltsStandards: {
      bandPrecision: SERVER_CONFIG.ielts.bandPrecision,
      strictExaminerMode: SERVER_CONFIG.ielts.strictExaminerMode,
      fewShotCalibrationEnabled: SERVER_CONFIG.ielts.includeFewShotExamples,
    },
  };
}
