import type {
  FlashcardDeck,
  FlashcardItem,
  LearnerProfile,
  ListeningTest,
  ReadingTest,
  SkillType,
  SmtpPublicConfig,
  SpeakingTest,
  TestAttemptRecord,
  WritingPrompt,
} from '../models/ielts.types';

export const SESSION_STORAGE_KEYS = {
  learner: 'lexiband_learner_v1',
  decks: 'lexiband_decks_v1',
};

const LEGACY_TOKEN_KEYS = ['lexiband_token_v1', 'lexiband_refresh_v1'];

export interface TestCommentItem {
  id: string;
  skill: SkillType;
  testId: string;
  authorName: string;
  content: string;
  createdAt: string;
  canDelete: boolean;
}

export interface DbTestsResponse {
  source: 'server' | 'fallback';
  readingTests: ReadingTest[];
  listeningTests: ListeningTest[];
  writingPrompts: WritingPrompt[];
  speakingTests: SpeakingTest[];
}

export interface DbWorkspaceResponse {
  source: 'server' | 'fallback';
  learner: LearnerProfile | null;
  attempts: TestAttemptRecord[];
  decks: FlashcardDeck[];
  usedTests?: Array<{ skill: string; testId: string; submissionsUsed: number }>;
}

export interface SaveAttemptResult {
  ok: boolean;
  limitReached?: boolean;
  message?: string;
}

export interface AuthResponse {
  status: 'ok' | 'error';
  code?: string;
  expiresAt?: string;
  refreshExpiresAt?: string;
  rotateIntervalMs?: number;
  learner?: LearnerProfile;
  message?: string;
  welcomeEmail?: { status: 'queued' | 'failed'; jobId?: string; smtpSource?: string; code?: string; error?: string };
}

type SessionUpdateListener = (session: {
  rotateIntervalMs?: number;
  learner?: LearnerProfile;
}) => void;

type SessionInvalidListener = () => void;

let onSessionUpdate: SessionUpdateListener | null = null;
let onSessionInvalid: SessionInvalidListener | null = null;
let inFlightRefresh: Promise<{
  ok: boolean;
  revoked?: boolean;
  rotateIntervalMs?: number;
  learner?: LearnerProfile;
}> | null = null;

export function registerSessionListeners(
  updateCb: SessionUpdateListener,
  invalidCb: SessionInvalidListener,
) {
  onSessionUpdate = updateCb;
  onSessionInvalid = invalidCb;
}

export function clearLegacyStoredTokens() {
  try {
    for (const key of LEGACY_TOKEN_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access restrictions
  }
}

export async function refreshSessionApi(): Promise<{
  ok: boolean;
  revoked?: boolean;
  rotateIntervalMs?: number;
  learner?: LearnerProfile;
}> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          onSessionInvalid?.();
          return { ok: false, revoked: true };
        }
        return { ok: false, revoked: false };
      }

      const data = (await res.json()) as AuthResponse;
      if (data.status === 'ok') {
        onSessionUpdate?.({
          rotateIntervalMs: data.rotateIntervalMs,
          learner: data.learner,
        });
        return {
          ok: true,
          rotateIntervalMs: data.rotateIntervalMs,
          learner: data.learner,
        };
      }
      return { ok: false, revoked: false };
    } catch {
      // Preserve session across transient network hiccups
      return { ok: false, revoked: false };
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

export async function authorizedFetch(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  const makeRequest = () => {
    const headers = new Headers(init.headers || {});
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(input, {
      ...init,
      credentials: 'include',
      headers,
    });
  };

  let res = await makeRequest();

  if (res.status === 401) {
    const refreshed = await refreshSessionApi();
    if (refreshed.ok) {
      res = await makeRequest();
    }
  }

  return res;
}

export async function loginUserApi(email: string, password: string): Promise<AuthResponse> {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    return (await res.json()) as AuthResponse;
  } catch {
    return { status: 'error', message: 'Unable to reach authentication server.' };
  }
}

export async function registerUserApi(
  name: string,
  email: string,
  password: string,
  targetBand: number,
): Promise<AuthResponse> {
  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, targetBand }),
    });
    return (await res.json()) as AuthResponse;
  } catch {
    return { status: 'error', message: 'Unable to reach registration server.' };
  }
}

export async function googleAuthApi(
  idToken: string,
  mode: 'login' | 'register',
  targetBand?: number,
): Promise<AuthResponse> {
  try {
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idToken,
        mode,
        ...(mode === 'register' && targetBand !== undefined ? { targetBand } : {}),
      }),
    });
    return (await res.json()) as AuthResponse;
  } catch {
    return { status: 'error', message: 'Unable to reach authentication server.' };
  }
}

export async function logoutUserApi(): Promise<void> {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
  } catch {
    // Always clear client session state cleanly even if offline
  } finally {
    clearLegacyStoredTokens();
  }
}

export async function fetchCurrentUserApi(): Promise<{
  status: 'ok' | 'unauthenticated' | 'offline';
  learner: LearnerProfile | null;
}> {
  try {
    const res = await authorizedFetch('/api/auth/me', { method: 'GET' });
    if (res.status === 401 || res.status === 403) {
      return { status: 'unauthenticated', learner: null };
    }
    if (!res.ok) return { status: 'offline', learner: null };
    const data = (await res.json()) as { status: string; learner?: LearnerProfile };
    return { status: 'ok', learner: data.learner ?? null };
  } catch {
    return { status: 'offline', learner: null };
  }
}

export async function fetchTestsFromDb(): Promise<DbTestsResponse | null> {
  try {
    const res = await fetch('/api/tests', { credentials: 'include' });
    if (!res.ok) return null;
    return (await res.json()) as DbTestsResponse;
  } catch {
    return null;
  }
}

export async function createTestInDb(
  skill: SkillType,
  item: ReadingTest | ListeningTest | WritingPrompt | SpeakingTest,
): Promise<{ status: 'ok' | 'error'; item?: unknown; message?: string }> {
  try {
    const res = await authorizedFetch('/api/tests', {
      method: 'POST',
      body: JSON.stringify({ skill, item }),
    });
    return (await res.json()) as { status: 'ok' | 'error'; item?: unknown; message?: string };
  } catch {
    return { status: 'error', message: 'Network error while creating test.' };
  }
}

export async function updateTestInDb(
  skill: SkillType,
  testId: string,
  item: ReadingTest | ListeningTest | WritingPrompt | SpeakingTest,
): Promise<{ status: 'ok' | 'error'; item?: unknown; message?: string }> {
  try {
    const res = await authorizedFetch(
      `/api/tests/${encodeURIComponent(skill)}/${encodeURIComponent(testId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ item }),
      },
    );
    return (await res.json()) as { status: 'ok' | 'error'; item?: unknown; message?: string };
  } catch {
    return { status: 'error', message: 'Network error while updating test.' };
  }
}

export async function deleteTestInDb(
  skill: SkillType,
  testId: string,
): Promise<{ status: 'ok' | 'error'; message?: string }> {
  try {
    const res = await authorizedFetch(
      `/api/tests/${encodeURIComponent(skill)}/${encodeURIComponent(testId)}`,
      { method: 'DELETE' },
    );
    return (await res.json()) as { status: 'ok' | 'error'; message?: string };
  } catch {
    return { status: 'error', message: 'Network error while deleting test.' };
  }
}

export async function fetchSmtpConfigApi(): Promise<{
  status: 'ok' | 'error';
  config?: SmtpPublicConfig;
  message?: string;
}> {
  try {
    const res = await authorizedFetch('/api/admin/smtp', { method: 'GET' });
    return (await res.json()) as { status: 'ok' | 'error'; config?: SmtpPublicConfig; message?: string };
  } catch {
    return { status: 'error', message: 'Failed to load SMTP configuration.' };
  }
}

export async function saveSmtpConfigApi(
  payload: Omit<SmtpPublicConfig, 'hasPassword' | 'source'> & { pass?: string },
): Promise<{ status: 'ok' | 'error'; config?: SmtpPublicConfig; message?: string }> {
  try {
    const res = await authorizedFetch('/api/admin/smtp', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { status: 'ok' | 'error'; config?: SmtpPublicConfig; message?: string };
  } catch {
    return { status: 'error', message: 'Failed to save SMTP configuration.' };
  }
}

export async function testSmtpConfigApi(
  payload: Omit<SmtpPublicConfig, 'hasPassword' | 'source'> & { pass?: string; testRecipient?: string },
): Promise<{
  status: 'ok' | 'queued' | 'error';
  jobId?: string;
  smtpSource?: string;
  code?: string;
  message?: string;
}> {
  try {
    const res = await authorizedFetch('/api/admin/smtp/test', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return (await res.json()) as {
      status: 'ok' | 'queued' | 'error';
      jobId?: string;
      smtpSource?: string;
      code?: string;
      message?: string;
    };
  } catch {
    return { status: 'error', message: 'Failed to verify SMTP connection.' };
  }
}

export async function fetchEmailJobStatusApi(jobId: string): Promise<{
  status: 'queued' | 'processing' | 'completed' | 'failed' | 'error';
  jobId?: string;
  attemptsMade?: number;
  result?: { smtpSource?: string; sentAt?: string; messageId?: string };
  message?: string;
}> {
  try {
    const res = await authorizedFetch(`/api/admin/email/jobs/${encodeURIComponent(jobId)}`, {
      method: 'GET',
    });
    return (await res.json()) as {
      status: 'queued' | 'processing' | 'completed' | 'failed' | 'error';
      jobId?: string;
      attemptsMade?: number;
      result?: { smtpSource?: string; sentAt?: string; messageId?: string };
      message?: string;
    };
  } catch {
    return { status: 'error', message: 'Failed to check email delivery status.' };
  }
}

export async function forgotPasswordApi(email: string): Promise<{
  status: 'ok' | 'error';
  code?: string;
  message?: string;
}> {
  try {
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    return (await res.json()) as { status: 'ok' | 'error'; code?: string; message?: string };
  } catch {
    return { status: 'error', message: 'Unable to reach password reset service.' };
  }
}

export async function resetPasswordApi(
  email: string,
  code: string,
  newPassword: string,
): Promise<{ status: 'ok' | 'error'; message?: string }> {
  try {
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code, newPassword }),
    });
    return (await res.json()) as { status: 'ok' | 'error'; message?: string };
  } catch {
    return { status: 'error', message: 'Unable to reach password reset service.' };
  }
}

export async function emailEvaluationReportApi(attemptId: string): Promise<{
  status: 'queued' | 'error';
  jobId?: string;
  smtpSource?: string;
  code?: string;
  message?: string;
}> {
  try {
    const res = await authorizedFetch('/api/evaluations/email-report', {
      method: 'POST',
      body: JSON.stringify({ attemptId }),
    });
    return (await res.json()) as {
      status: 'queued' | 'error';
      jobId?: string;
      smtpSource?: string;
      code?: string;
      message?: string;
    };
  } catch {
    return { status: 'error', message: 'Unable to reach evaluation email service.' };
  }
}

export async function extractModuleFromPdfApi(
  skill: SkillType,
  file: File,
  hint = '',
): Promise<{ status: 'ok' | 'error'; warning?: string; extracted?: unknown; message?: string }> {
  if (file.size > 8 * 1024 * 1024) {
    return { status: 'error', message: 'PDF file exceeds 8 MB limit. Please upload a smaller PDF.' };
  }

  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve(result.replace(/^data:application\/pdf;base64,/i, ''));
    };
    reader.onerror = () => reject(new Error('Could not read the selected PDF file.'));
    reader.readAsDataURL(file);
  });

  try {
    const res = await authorizedFetch('/api/admin/extract-pdf', {
      method: 'POST',
      body: JSON.stringify({
        skill,
        fileName: file.name,
        pdfBase64: base64,
        hint,
      }),
    });
    return (await res.json()) as {
      status: 'ok' | 'error';
      warning?: string;
      extracted?: unknown;
      message?: string;
    };
  } catch {
    return { status: 'error', message: 'Failed to reach PDF extraction endpoint.' };
  }
}

export async function fetchWorkspaceFromDb(): Promise<DbWorkspaceResponse | null> {
  try {
    const res = await authorizedFetch('/api/workspace', { method: 'GET' });
    if (!res.ok) return null;
    return (await res.json()) as DbWorkspaceResponse;
  } catch {
    return null;
  }
}

export async function saveLearnerToDb(profile: Partial<LearnerProfile>): Promise<boolean> {
  try {
    const res = await authorizedFetch('/api/learner', {
      method: 'PUT',
      body: JSON.stringify({
        name: profile.name,
        targetBand: profile.targetBand,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function saveAttemptToDb(attempt: TestAttemptRecord): Promise<SaveAttemptResult> {
  try {
    const res = await authorizedFetch('/api/attempts', {
      method: 'POST',
      body: JSON.stringify(attempt),
    });
    if (res.ok) return { ok: true };
    const data = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    return {
      ok: false,
      limitReached: res.status === 403 || data.code === 'SUBMISSION_LIMIT_REACHED',
      message: data.message,
    };
  } catch {
    return { ok: false, message: 'Failed to save attempt.' };
  }
}

export async function addFlashcardToDb(params: {
  deckId?: string;
  deckTitle?: string;
  isNew: boolean;
  card: FlashcardItem;
}): Promise<boolean> {
  try {
    const res = await authorizedFetch('/api/flashcards/cards', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteFlashcardFromDb(deckId: string, cardId: string): Promise<boolean> {
  try {
    const res = await authorizedFetch(
      `/api/flashcards/${encodeURIComponent(deckId)}/cards/${encodeURIComponent(cardId)}`,
      { method: 'DELETE' },
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchTestCommentsApi(
  skill: SkillType,
  testId: string,
): Promise<TestCommentItem[]> {
  try {
    const res = await authorizedFetch(
      `/api/tests/${encodeURIComponent(skill)}/${encodeURIComponent(testId)}/comments`,
      { method: 'GET' },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { status: string; comments?: TestCommentItem[] };
    return Array.isArray(data.comments) ? data.comments : [];
  } catch {
    return [];
  }
}

export async function createTestCommentApi(
  skill: SkillType,
  testId: string,
  content: string,
): Promise<{ status: 'ok' | 'error'; comment?: TestCommentItem; message?: string }> {
  try {
    const res = await authorizedFetch(
      `/api/tests/${encodeURIComponent(skill)}/${encodeURIComponent(testId)}/comments`,
      {
        method: 'POST',
        body: JSON.stringify({ content }),
      },
    );
    return (await res.json()) as {
      status: 'ok' | 'error';
      comment?: TestCommentItem;
      message?: string;
    };
  } catch {
    return { status: 'error', message: 'Failed to submit comment.' };
  }
}

export async function deleteTestCommentApi(
  skill: SkillType,
  testId: string,
  commentId: string,
): Promise<boolean> {
  try {
    const res = await authorizedFetch(
      `/api/tests/${encodeURIComponent(skill)}/${encodeURIComponent(testId)}/comments/${encodeURIComponent(commentId)}`,
      { method: 'DELETE' },
    );
    return res.ok;
  } catch {
    return false;
  }
}
