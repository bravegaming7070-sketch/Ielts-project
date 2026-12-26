import { execFile, spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { probeMongoReachable } from '../backend/src/config/database.mjs';
import { SERVER_CONFIG } from '../backend/src/config/envConfig.mjs';
import { probeRedisConnection } from '../backend/src/config/redisConfig.mjs';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

async function ensureLocalMongoNoticeIfNeeded() {
  const probe = await probeMongoReachable(800);
  if (probe.ok) return;
  console.warn(
    `[LexiBand Dev] MongoDB not reachable at ${SERVER_CONFIG.database.uri} (${probe.error}). Start the "MongoDB" Windows service (Admin terminal: net start MongoDB) to enable login, registration, and persistence.`,
  );
}

async function ensureLocalRedisContainerIfNeeded() {
  const initialProbe = await probeRedisConnection(1200);
  if (initialProbe.ok) return;

  let isLocalHost = false;
  try {
    const parsed = new URL(SERVER_CONFIG.redis.url);
    isLocalHost = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
  } catch {
    isLocalHost = false;
  }

  if (isLocalHost) {
    try {
      await execFileAsync('docker', ['start', 'lexiband-redis'], {
        timeout: 4000,
        windowsHide: true,
      });
      await new Promise((resolve) => setTimeout(resolve, 400));
      const retryProbe = await probeRedisConnection(1500);
      if (retryProbe.ok) {
        console.log('[LexiBand Dev] Started existing Docker Redis container "lexiband-redis".');
        return;
      }
    } catch {
      // Docker Desktop may be stopped or container not present; continue with graceful fallback
    }
  }

  console.warn(
    `[LexiBand Dev] Redis not reachable at ${SERVER_CONFIG.redis.url} (${initialProbe.error}). Start Docker Desktop ("lexiband-redis") or a local Redis server to enable the BullMQ queue; API synchronous fallback remains active.`,
  );
}

async function isDockerWorkerRunning() {
  try {
    const { stdout } = await execFileAsync(
      'docker',
      ['inspect', '-f', '{{.State.Running}}', 'lexiband-worker'],
      { timeout: 2500, windowsHide: true },
    );
    return stdout.trim() === 'true';
  } catch {
    return false;
  }
}

const [, , dockerWorkerRunning] = await Promise.all([
  ensureLocalMongoNoticeIfNeeded(),
  ensureLocalRedisContainerIfNeeded(),
  isDockerWorkerRunning(),
]);

const apiProc = spawn(process.execPath, [path.join(rootDir, 'backend', 'src', 'server.mjs')], {
  cwd: rootDir,
  stdio: 'inherit',
  env: { ...process.env, EMBEDDED_WORKER: 'false' },
});

let workerProc = null;
if (dockerWorkerRunning && process.env.LOCAL_WORKER !== 'true') {
  console.log(
    '[LexiBand Dev] Docker worker "lexiband-worker" is running — skipping local worker process.',
  );
} else {
  workerProc = spawn(
    process.execPath,
    [path.join(rootDir, 'backend', 'src', 'workers', 'aiEvaluationWorker.mjs')],
    {
      cwd: rootDir,
      stdio: 'inherit',
      env: process.env,
    },
  );
}

const viteEntry = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
const viteProc = spawn(process.execPath, [viteEntry], {
  cwd: rootDir,
  stdio: 'inherit',
  env: process.env,
});

function shutdown(signal) {
  apiProc.kill(signal);
  workerProc?.kill(signal);
  viteProc.kill(signal);
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

apiProc.on('exit', (code) => {
  if (code && code !== 0) {
    workerProc?.kill();
    viteProc.kill();
    process.exit(code);
  }
});

workerProc?.on('exit', (code) => {
  if (code && code !== 0) {
    console.warn(`[LexiBand Dev] AI queue worker exited with code ${code}`);
  }
});

viteProc.on('exit', (code) => {
  apiProc.kill();
  workerProc?.kill();
  process.exit(code ?? 0);
});
