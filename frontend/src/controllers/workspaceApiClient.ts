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
  accessToken: 'lexiband_token_v1',
  refreshToken: 'lexiband_refresh_v1',
  learner: 'lexiband_learner_v1',
  decks: 'lexiband_decks_v1',
};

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
  token?: string;
  refreshToken?: string;
  expiresAt?: string;
  refreshExpiresAt?: string;
  rotateIntervalMs?: number;
  learner?: LearnerProfile;
  message?: string;
}

type TokenUpdateListener = (tokens: {
  token: string;
  refreshToken: string;
  rotateIntervalMs?: number;
  learner?: LearnerProfile;
}) => void;

type SessionInvalidListener = () => void;

let onTokenUpdate: TokenUpdateListener | null = null;
let onSessionInvalid: SessionInvalidListener | null = null;
let inFlightRefresh: Promise<{
  ok: boolean;
  revoked?: boolean;
  token?: string;
  refreshToken?: string;
  rotateIntervalMs?: number;
  learner?: LearnerProfile;
}> | null = null;

export function registerSessionListeners(
  updateCb: TokenUpdateListener,
  invalidCb: SessionInvalidListener,
) {
  onTokenUpdate = updateCb;
  onSessionInvalid = invalidCb;
}

export function getStoredAccessToken(): string | null {
  try {
    return localStorage.getItem(SESSION_STORAGE_KEYS.accessToken);
  } catch {
    return null;
  }
}

export function getStoredRefreshToken(): string | null {
  try {
    return localStorage.getItem(SESSION_STORAGE_KEYS.refreshToken);
  } catch {
    return null;
  }
}

export function persistTokens(token: string | null, refreshToken: string | null) {
  try {
    if (token) localStorage.setItem(SESSION_STORAGE_KEYS.accessToken, token);
    else localStorage.removeItem(SESSION_STORAGE_KEYS.accessToken);

    if (refreshToken) localStorage.setItem(SESSION_STORAGE_KEYS.refreshToken, refreshToken);
    else localStorage.removeItem(SESSION_STORAGE_KEYS.refreshToken);
  } catch {
    // Ignore storage quota restrictions
  }
}

function captureRotatedHeaders(res: Response) {
  const nextAccess = res.headers.get('X-Refreshed-Access-Token');
  const nextRefresh = res.headers.get('X-Refreshed-Refresh-Token');
  if (nextAccess && nextRefresh) {
    persistTokens(nextAccess, nextRefresh);
    onTokenUpdate?.({ token: nextAccess, refreshToken: nextRefresh });
  }
}

export async function refreshSessionApi(explicitRefreshToken?: string | null): Promise<{
  ok: boolean;
  revoked?: boolean;
  token?: string;
  refreshToken?: string;
  rotateIntervalMs?: number;
  learner?: LearnerProfile;
}> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  const refreshToken = explicitRefreshToken ?? getStoredRefreshToken();
  if (!refreshToken) {
    return { ok: false, revoked: true };
  }

  inFlightRefresh = (async () => {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Refresh-Token': refreshToken,
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          persistTokens(null, null);
          onSessionInvalid?.();
          return { ok: false, revoked: true };
        }
        return { ok: false, revoked: false };
      }

      const data = (await res.json()) as AuthResponse;
      if (data.status === 'ok' && data.token && data.refreshToken) {
        persistTokens(data.token, data.refreshToken);
        onTokenUpdate?.({
          token: data.token,
          refreshToken: data.refreshToken,
          rotateIntervalMs: data.rotateIntervalMs,
          learner: data.learner,
        });
        return {
          ok: true,
          token: data.token,
          refreshToken: data.refreshToken,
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
  explicitAccessToken?: string | null,
): Promise<Response> {
  const makeRequest = (tokenOverride?: string | null) => {
    const accessToken = tokenOverride ?? explicitAccessToken ?? getStoredAccessToken();
    const refreshToken = getStoredRefreshToken();
    const headers = new Headers(init.headers || {});
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (accessToken) {
      headers.set('Authorization', `Bearer ${accessToken}`);
    }
    if (refreshToken) {
      headers.set('X-Refresh-Token', refreshToken);
    }
    return fetch(input, {
      ...init,
      credentials: 'include',
      headers,
    });
  };

  let res = await makeRequest();
  captureRotatedHeaders(res);

  if (res.status === 401 && getStoredRefreshToken()) {
    const refreshed = await refreshSessionApi();
    if (refreshed.ok && refreshed.token) {
      res = await makeRequest(refreshed.token);
      captureRotatedHeaders(res);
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
    const data = (await res.json()) as AuthResponse;
    if (data.status === 'ok' && data.token && data.refreshToken) {
      persistTokens(data.token, data.refreshToken);
    }
    return data;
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
    const data = (await res.json()) as AuthResponse;
    if (data.status === 'ok' && data.token && data.refreshToken) {
      persistTokens(data.token, data.refreshToken);
    }
    return data;
  } catch {
    return { status: 'error', message: 'Unable to reach registration server.' };
  }
}

export async function logoutUserApi(
  token?: string | null,
  refreshToken?: string | null,
): Promise<void> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (refreshToken) headers['X-Refresh-Token'] = refreshToken;
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({}),
    });
  } catch {
    // Always clear client credentials cleanly even if offline
  } finally {
    persistTokens(null, null);
  }
}

export async function fetchCurrentUserApi(
  token?: string | null,
): Promise<{ status: 'ok' | 'unauthenticated' | 'offline'; learner: LearnerProfile | null }> {
  try {
    const res = await authorizedFetch('/api/auth/me', { method: 'GET' }, token);
    if (res.status === 401 || res.status === 403) {
      return { status: 'unauthenticated', learner: null };
    }
    if (!res.ok) return { status: 'offline', learner: null };
    const data = (await res.json()) as {
      status: string;
      learner?: LearnerProfile;
      token?: string;
      refreshToken?: string;
    };
    if (data.token && data.refreshToken) {
      persistTokens(data.token, data.refreshToken);
      onTokenUpdate?.({ token: data.token, refreshToken: data.refreshToken, learner: data.learner });
    }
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
  token: string,
  skill: SkillType,
  item: ReadingTest | ListeningTest | WritingPrompt | SpeakingTest,
): Promise<{ status: 'ok' | 'error'; item?: unknown; message?: string }> {
  try {
    const res = await authorizedFetch(
      '/api/tests',
      {
        method: 'POST',
        body: JSON.stringify({ skill, item }),
      },
      token,
    );
    return (await res.json()) as { status: 'ok' | 'error'; item?: unknown; message?: string };
  } catch {
    return { status: 'error', message: 'Network error while creating test.' };
  }
}

export async function updateTestInDb(
  token: string,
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
      token,
    );
    return (await res.json()) as { status: 'ok' | 'error'; item?: unknown; message?: string };
  } catch {
    return { status: 'error', message: 'Network error while updating test.' };
  }
}

export async function deleteTestInDb(
  token: string,
  skill: SkillType,
  testId: string,
): Promise<{ status: 'ok' | 'error'; message?: string }> {
  try {
    const res = await authorizedFetch(
      `/api/tests/${encodeURIComponent(skill)}/${encodeURIComponent(testId)}`,
      { method: 'DELETE' },
      token,
    );
    return (await res.json()) as { status: 'ok' | 'error'; message?: string };
  } catch {
    return { status: 'error', message: 'Network error while deleting test.' };
  }
}

export async function fetchSmtpConfigApi(
  token: string,
): Promise<{ status: 'ok' | 'error'; config?: SmtpPublicConfig; message?: string }> {
  try {
    const res = await authorizedFetch('/api/admin/smtp', { method: 'GET' }, token);
    return (await res.json()) as { status: 'ok' | 'error'; config?: SmtpPublicConfig; message?: string };
  } catch {
    return { status: 'error', message: 'Failed to load SMTP configuration.' };
  }
}

export async function saveSmtpConfigApi(
  token: string,
  payload: Omit<SmtpPublicConfig, 'hasPassword' | 'source'> & { pass?: string },
): Promise<{ status: 'ok' | 'error'; config?: SmtpPublicConfig; message?: string }> {
  try {
    const res = await authorizedFetch(
      '/api/admin/smtp',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token,
    );
    return (await res.json()) as { status: 'ok' | 'error'; config?: SmtpPublicConfig; message?: string };
  } catch {
    return { status: 'error', message: 'Failed to save SMTP configuration.' };
  }
}

export async function testSmtpConfigApi(
  token: string,
  payload: Omit<SmtpPublicConfig, 'hasPassword' | 'source'> & { pass?: string; testRecipient?: string },
): Promise<{ status: 'ok' | 'error'; message?: string }> {
  try {
    const res = await authorizedFetch(
      '/api/admin/smtp/test',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token,
    );
    return (await res.json()) as { status: 'ok' | 'error'; message?: string };
  } catch {
    return { status: 'error', message: 'Failed to verify SMTP connection.' };
  }
}

export async function extractModuleFromPdfApi(
  token: string,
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
    const res = await authorizedFetch(
      '/api/admin/extract-pdf',
      {
        method: 'POST',
        body: JSON.stringify({
          skill,
          fileName: file.name,
          pdfBase64: base64,
          hint,
        }),
      },
      token,
    );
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

export async function fetchWorkspaceFromDb(token?: string | null): Promise<DbWorkspaceResponse | null> {
  try {
    const res = await authorizedFetch('/api/workspace', { method: 'GET' }, token);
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
        isPro: profile.isPro,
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
