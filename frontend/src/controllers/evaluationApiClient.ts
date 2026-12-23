import type { AiEvaluationEnvelope, AiHealthStatus } from '../models/ielts.types';
import {
  authorizedFetch,
  getStoredAccessToken,
  getStoredRefreshToken,
} from './workspaceApiClient';

export type EvaluationModule = 'reading' | 'listening' | 'writing' | 'speaking' | 'writing_tool';

export interface QueueProgressUpdate {
  status: 'queued' | 'processing' | 'completed' | 'failed';
  jobId: string;
  queuePosition?: number;
  message?: string;
}

export interface EvaluateWithAiOptions {
  attemptId?: string;
  testId?: string;
  onQueueUpdate?: (update: QueueProgressUpdate) => void;
}

interface EnqueuedJobResponse {
  status: 'queued' | 'processing' | 'error';
  jobId?: string;
  jobToken?: string;
  queuePosition?: number;
  message?: string;
}

interface JobStatusPollResponse<T> {
  status: 'queued' | 'processing' | 'completed' | 'failed';
  jobId: string;
  queuePosition?: number;
  result?: AiEvaluationEnvelope<T>;
  message?: string;
}

export async function fetchAiHealth(): Promise<AiHealthStatus | null> {
  try {
    const res = await fetch('/api/health', { method: 'GET', credentials: 'include' });
    if (!res.ok) return null;
    return (await res.json()) as AiHealthStatus;
  } catch {
    return null;
  }
}

async function waitForQueuedEvaluation<T>(
  jobId: string,
  jobToken: string | undefined,
  onQueueUpdate?: (update: QueueProgressUpdate) => void,
): Promise<AiEvaluationEnvelope<T>> {
  return new Promise((resolve) => {
    let settled = false;
    let sse: EventSource | null = null;
    let pollTimer: number | null = null;
    let timeoutTimer: number | null = null;

    const cleanup = () => {
      if (sse) {
        sse.close();
        sse = null;
      }
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
      if (timeoutTimer !== null) {
        window.clearTimeout(timeoutTimer);
        timeoutTimer = null;
      }
    };

    const finish = (envelope: AiEvaluationEnvelope<T>) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(envelope);
    };

    // Real-time Server-Sent Events stream from BullMQ QueueEvents
    if (typeof EventSource !== 'undefined') {
      try {
        const tokenParam = jobToken ? `?token=${encodeURIComponent(jobToken)}` : '';
        const streamUrl = `/api/evaluations/jobs/${encodeURIComponent(jobId)}/stream${tokenParam}`;
        sse = new EventSource(streamUrl, { withCredentials: true });

        sse.addEventListener('status', (evt) => {
          try {
            const parsed = JSON.parse((evt as MessageEvent).data) as QueueProgressUpdate;
            onQueueUpdate?.({
              status: parsed.status || 'processing',
              jobId,
              queuePosition: parsed.queuePosition,
            });
          } catch {
            // Ignore malformed SSE frame
          }
        });

        sse.addEventListener('completed', (evt) => {
          try {
            const parsed = JSON.parse((evt as MessageEvent).data) as {
              result?: AiEvaluationEnvelope<T>;
            };
            onQueueUpdate?.({ status: 'completed', jobId });
            finish(
              parsed.result ?? {
                status: 'error',
                message: 'Completed job returned no evaluation payload.',
              },
            );
          } catch {
            finish({ status: 'error', message: 'Failed to decode evaluation response.' });
          }
        });

        sse.addEventListener('failed', (evt) => {
          try {
            const parsed = JSON.parse((evt as MessageEvent).data) as { message?: string };
            onQueueUpdate?.({ status: 'failed', jobId, message: parsed.message });
            finish({
              status: 'error',
              message: parsed.message || 'Evaluation job failed in queue worker.',
            });
          } catch {
            finish({ status: 'error', message: 'Evaluation job failed in queue worker.' });
          }
        });

        sse.onerror = () => {
          // Close broken stream and let backup polling resolve reliably
          if (sse) {
            sse.close();
            sse = null;
          }
        };
      } catch {
        sse = null;
      }
    }

    // Resilient polling backup
    const pollOnce = async () => {
      if (settled) return;
      try {
        const headers: Record<string, string> = {};
        if (jobToken) headers['X-Job-Token'] = jobToken;
        const res = await authorizedFetch(
          `/api/evaluations/jobs/${encodeURIComponent(jobId)}`,
          { method: 'GET', headers },
        );
        if (!res.ok) return;
        const snap = (await res.json()) as JobStatusPollResponse<T>;
        if (snap.status === 'queued' || snap.status === 'processing') {
          onQueueUpdate?.({
            status: snap.status,
            jobId,
            queuePosition: snap.queuePosition,
          });
          return;
        }
        if (snap.status === 'completed') {
          onQueueUpdate?.({ status: 'completed', jobId });
          finish(
            snap.result ?? {
              status: 'error',
              message: 'Completed job returned no evaluation payload.',
            },
          );
          return;
        }
        if (snap.status === 'failed') {
          onQueueUpdate?.({ status: 'failed', jobId, message: snap.message });
          finish({
            status: 'error',
            message: snap.message || 'Evaluation job failed.',
          });
        }
      } catch {
        // Keep polling across temporary hiccups until timeout
      }
    };

    pollTimer = window.setInterval(() => {
      void pollOnce();
    }, 1500);

    timeoutTimer = window.setTimeout(() => {
      finish({
        status: 'error',
        message: 'Evaluation queue timed out waiting for worker response. Using instant local rubric scoring.',
      });
    }, 115000);
  });
}

export async function evaluateWithAi<T>(
  module: EvaluationModule,
  payload: Record<string, unknown>,
  action = 'evaluate',
  options?: EvaluateWithAiOptions,
): Promise<AiEvaluationEnvelope<T>> {
  if (!getStoredAccessToken() && !getStoredRefreshToken()) {
    return {
      status: 'error',
      message: 'Please create an account or sign in to access AI evaluation.',
    };
  }

  try {
    const res = await authorizedFetch('/api/evaluate', {
      method: 'POST',
      body: JSON.stringify({
        module,
        action,
        payload,
        ...(options?.testId ? { testId: options.testId } : {}),
        ...(options?.attemptId ? { attemptId: options.attemptId } : {}),
      }),
    });

    if (res.status === 202) {
      const queued = (await res.json()) as EnqueuedJobResponse;
      if (queued.jobId) {
        options?.onQueueUpdate?.({
          status: queued.status === 'processing' ? 'processing' : 'queued',
          jobId: queued.jobId,
          queuePosition: queued.queuePosition,
          message: queued.message,
        });
        return await waitForQueuedEvaluation<T>(queued.jobId, queued.jobToken, options?.onQueueUpdate);
      }
    }

    const data = (await res.json()) as AiEvaluationEnvelope<T>;
    if (!res.ok && data.status !== 'unconfigured') {
      return {
        status: 'error',
        ...(data.code ? { code: data.code } : {}),
        message: data.message || `Server returned status ${res.status}`,
      };
    }
    return data;
  } catch {
    return {
      status: 'error',
      message: 'Evaluation server is temporarily unreachable. Using instant local rubric scoring.',
    };
  }
}
