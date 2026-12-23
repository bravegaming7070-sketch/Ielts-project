import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { INITIAL_FLASHCARD_DECKS } from '../models/flashcardsModel';
import { LISTENING_TESTS, READING_TESTS, SPEAKING_TESTS, WRITING_PROMPTS } from '../models/testsModel';
import type {
  AiHealthStatus,
  FlashcardDeck,
  FlashcardItem,
  LearnerProfile,
  ListeningTest,
  ReadingTest,
  SkillType,
  SpeakingTest,
  TestAttemptRecord,
  WritingPrompt,
} from '../models/ielts.types';
import { fetchAiHealth } from './evaluationApiClient';
import {
  SESSION_STORAGE_KEYS,
  addFlashcardToDb,
  createTestInDb,
  deleteFlashcardFromDb,
  deleteTestInDb,
  fetchCurrentUserApi,
  fetchTestsFromDb,
  fetchWorkspaceFromDb,
  getStoredRefreshToken,
  loginUserApi,
  logoutUserApi,
  refreshSessionApi,
  registerSessionListeners,
  registerUserApi,
  saveAttemptToDb,
  saveLearnerToDb,
  updateTestInDb,
} from './workspaceApiClient';

export type AnyModuleItem = ReadingTest | ListeningTest | WritingPrompt | SpeakingTest;

export interface ModuleEditorState {
  open: boolean;
  skill: SkillType;
  mode: 'create' | 'edit';
  item?: AnyModuleItem;
}

interface AppContextValue {
  learner: LearnerProfile | null;
  authToken: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  loginWithPassword: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  registerWithPassword: (
    name: string,
    email: string,
    password: string,
    targetBand: number,
  ) => Promise<{ ok: boolean; error?: string }>;
  logoutLearner: () => void;
  togglePro: () => void;

  decks: FlashcardDeck[];
  addFlashcardToDeck: (deckIdOrNewTitle: string, isNew: boolean, card: Omit<FlashcardItem, 'id'>) => void;
  removeCardFromDeck: (deckId: string, cardId: string) => void;

  attempts: TestAttemptRecord[];
  recordAttempt: (
    attempt: Omit<TestAttemptRecord, 'id' | 'completedAt'> & { id?: string },
  ) => Promise<{ ok: boolean; id: string; limitReached?: boolean; message?: string }>;
  limitReachedNotice: string | null;
  openLimitReachedNotice: (message?: string) => void;
  closeLimitReachedNotice: () => void;

  readingTests: ReadingTest[];
  listeningTests: ListeningTest[];
  writingPrompts: WritingPrompt[];
  speakingTests: SpeakingTest[];
  createModuleItem: (skill: SkillType, item: AnyModuleItem) => Promise<{ ok: boolean; error?: string }>;
  updateModuleItem: (skill: SkillType, testId: string, item: AnyModuleItem) => Promise<{ ok: boolean; error?: string }>;
  deleteModuleItem: (skill: SkillType, testId: string) => Promise<{ ok: boolean; error?: string }>;

  aiHealth: AiHealthStatus | null;
  refreshAiHealth: () => Promise<void>;

  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  authModalMode: 'login' | 'register';
  authModalNotice: string | null;
  openAuthModal: (mode?: 'login' | 'register', notice?: string) => void;
  pricingModalOpen: boolean;
  setPricingModalOpen: (open: boolean) => void;
  adminSettingsOpen: boolean;
  setAdminSettingsOpen: (open: boolean) => void;

  moduleEditor: ModuleEditorState;
  openModuleEditor: (skill: SkillType, mode: 'create' | 'edit', item?: AnyModuleItem) => void;
  closeModuleEditor: () => void;

  flashcardDraftTerm: string | null;
  openFlashcardModalWithTerm: (term: string) => void;
  closeFlashcardModal: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const FIVE_MINUTES_MS = 5 * 60 * 1000;
const ATTEMPTS_CACHE_PREFIX = 'lexiband_attempts_v2_';

function attemptsCacheKey(email?: string | null): string | null {
  return email ? `${ATTEMPTS_CACHE_PREFIX}${email.toLowerCase()}` : null;
}

function loadCachedAttempts(email?: string | null): TestAttemptRecord[] {
  const key = attemptsCacheKey(email);
  if (!key) return [];
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as TestAttemptRecord[]) : [];
  } catch {
    return [];
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authToken, setAuthToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(SESSION_STORAGE_KEYS.accessToken);
    } catch {
      return null;
    }
  });

  const [refreshToken, setRefreshToken] = useState<string | null>(() => getStoredRefreshToken());

  const [learner, setLearner] = useState<LearnerProfile | null>(() => {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEYS.learner);
      return raw ? (JSON.parse(raw) as LearnerProfile) : null;
    } catch {
      return null;
    }
  });

  const [rotateIntervalMs, setRotateIntervalMs] = useState<number>(FIVE_MINUTES_MS);
  const lastRotatedAtRef = useRef<number>(Date.now());

  const [decks, setDecks] = useState<FlashcardDeck[]>(() => {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEYS.decks);
      return raw ? (JSON.parse(raw) as FlashcardDeck[]) : INITIAL_FLASHCARD_DECKS;
    } catch {
      return INITIAL_FLASHCARD_DECKS;
    }
  });

  // Always start empty (null/[]) unless authenticated user has recorded attempts
  const [attempts, setAttempts] = useState<TestAttemptRecord[]>(() =>
    loadCachedAttempts(learner?.email),
  );

  const [aiHealth, setAiHealth] = useState<AiHealthStatus | null>(null);
  const [dbTests, setDbTests] = useState<{
    reading: ReadingTest[];
    listening: ListeningTest[];
    writing: WritingPrompt[];
    speaking: SpeakingTest[];
  } | null>(null);

  const [searchOpen, setSearchOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [authModalNotice, setAuthModalNotice] = useState<string | null>(null);
  const [limitReachedNotice, setLimitReachedNotice] = useState<string | null>(null);
  const [pricingModalOpen, setPricingModalOpen] = useState(false);
  const [adminSettingsOpen, setAdminSettingsOpen] = useState(false);
  const [moduleEditor, setModuleEditor] = useState<ModuleEditorState>({
    open: false,
    skill: 'reading',
    mode: 'create',
  });
  const [flashcardDraftTerm, setFlashcardDraftTerm] = useState<string | null>(null);

  const isAuthenticated = Boolean(learner && authToken);
  const isAdmin = Boolean(learner?.canManage && authToken);

  const openAuthModal = (mode: 'login' | 'register' = 'login', notice?: string) => {
    setAuthModalMode(mode);
    setAuthModalNotice(notice ?? null);
    setAuthModalOpen(true);
  };

  const openLimitReachedNotice = (message?: string) => {
    setLimitReachedNotice(
      message ||
        'Limit reached: each account includes 1 free submission per test, and you have already submitted this test.',
    );
  };

  const closeLimitReachedNotice = () => setLimitReachedNotice(null);

  const refreshAiHealth = async () => {
    const status = await fetchAiHealth();
    setAiHealth(status);
  };

  useEffect(() => {
    registerSessionListeners(
      ({ token, refreshToken: nextRefresh, rotateIntervalMs: nextInterval, learner: nextLearner }) => {
        setAuthToken(token);
        setRefreshToken(nextRefresh);
        lastRotatedAtRef.current = Date.now();
        if (nextInterval && nextInterval >= 60000) {
          setRotateIntervalMs(nextInterval);
        }
        if (nextLearner) {
          setLearner(nextLearner);
        }
      },
      () => {
        setAuthToken(null);
        setRefreshToken(null);
        setLearner(null);
        setAttempts([]);
        setAdminSettingsOpen(false);
      },
    );
  }, []);

  useEffect(() => {
    try {
      localStorage.removeItem('lexiband_attempts_v1');
    } catch {
      // Ignore storage cleanup errors
    }

    void refreshAiHealth();

    void fetchTestsFromDb().then((res) => {
      if (res && res.source === 'server' && res.readingTests.length > 0) {
        setDbTests({
          reading: res.readingTests,
          listening: res.listeningTests,
          writing: res.writingPrompts,
          speaking: res.speakingTests,
        });
      }
    });

    if (authToken || refreshToken) {
      void fetchCurrentUserApi(authToken).then((meRes) => {
        if (meRes.status === 'ok' && meRes.learner) {
          setLearner(meRes.learner);
        } else if (meRes.status === 'unauthenticated') {
          setAuthToken(null);
          setRefreshToken(null);
          setLearner(null);
          setAttempts([]);
        }
      });
    }

    void fetchWorkspaceFromDb(authToken).then((ws) => {
      if (!ws || ws.source !== 'server') return;
      if (ws.learner) {
        setLearner(ws.learner);
        setAttempts(ws.attempts);
      } else {
        setAttempts([]);
      }
      if (ws.decks.length > 0) setDecks(ws.decks);
    });
    // Hydrate workspace cleanly once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rotate JWT tokens every 5 minutes against database so active sessions never unexpectedly expire
  useEffect(() => {
    if (!learner || (!authToken && !refreshToken)) return;

    const tickMs = Math.max(60000, rotateIntervalMs);
    const intervalId = window.setInterval(() => {
      void refreshSessionApi(refreshToken);
    }, tickMs);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'hidden') return;
      const elapsed = Date.now() - lastRotatedAtRef.current;
      if (elapsed >= tickMs - 15000) {
        void refreshSessionApi(refreshToken);
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [learner, authToken, refreshToken, rotateIntervalMs]);

  useEffect(() => {
    try {
      if (learner) localStorage.setItem(SESSION_STORAGE_KEYS.learner, JSON.stringify(learner));
      else localStorage.removeItem(SESSION_STORAGE_KEYS.learner);
    } catch {
      // Ignore storage quota errors
    }
  }, [learner]);

  useEffect(() => {
    try {
      if (authToken) localStorage.setItem(SESSION_STORAGE_KEYS.accessToken, authToken);
      else localStorage.removeItem(SESSION_STORAGE_KEYS.accessToken);
    } catch {
      // Ignore storage quota errors
    }
  }, [authToken]);

  useEffect(() => {
    try {
      if (refreshToken) localStorage.setItem(SESSION_STORAGE_KEYS.refreshToken, refreshToken);
      else localStorage.removeItem(SESSION_STORAGE_KEYS.refreshToken);
    } catch {
      // Ignore storage quota errors
    }
  }, [refreshToken]);

  useEffect(() => {
    try {
      localStorage.setItem(SESSION_STORAGE_KEYS.decks, JSON.stringify(decks));
    } catch {
      // Ignore storage quota errors
    }
  }, [decks]);

  useEffect(() => {
    const key = attemptsCacheKey(learner?.email);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(attempts));
    } catch {
      // Ignore storage quota errors
    }
  }, [attempts, learner?.email]);

  const hydrateAuthenticatedWorkspace = async (token: string) => {
    const ws = await fetchWorkspaceFromDb(token);
    if (ws && ws.source === 'server') {
      setAttempts(ws.attempts);
      if (ws.decks.length > 0) setDecks(ws.decks);
    }
  };

  const loginWithPassword = async (email: string, password: string) => {
    const res = await loginUserApi(email, password);
    if (res.status !== 'ok' || !res.token || !res.learner) {
      return { ok: false, error: res.message || 'Invalid email or password.' };
    }
    lastRotatedAtRef.current = Date.now();
    if (res.rotateIntervalMs) setRotateIntervalMs(res.rotateIntervalMs);
    setAuthToken(res.token);
    setRefreshToken(res.refreshToken ?? null);
    setLearner(res.learner);
    setAttempts([]);
    setAuthModalOpen(false);
    await hydrateAuthenticatedWorkspace(res.token);
    return { ok: true };
  };

  const registerWithPassword = async (
    name: string,
    email: string,
    password: string,
    targetBand: number,
  ) => {
    const res = await registerUserApi(name, email, password, targetBand);
    if (res.status !== 'ok' || !res.token || !res.learner) {
      return { ok: false, error: res.message || 'Registration failed.' };
    }
    lastRotatedAtRef.current = Date.now();
    if (res.rotateIntervalMs) setRotateIntervalMs(res.rotateIntervalMs);
    setAuthToken(res.token);
    setRefreshToken(res.refreshToken ?? null);
    setLearner(res.learner);
    setAttempts([]);
    setAuthModalOpen(false);
    await hydrateAuthenticatedWorkspace(res.token);
    return { ok: true };
  };

  const logoutLearner = () => {
    void logoutUserApi(authToken, refreshToken);
    setAuthToken(null);
    setRefreshToken(null);
    setLearner(null);
    setAttempts([]);
    setDecks(INITIAL_FLASHCARD_DECKS);
    setAdminSettingsOpen(false);
  };

  const togglePro = () => {
    if (!learner || !authToken) {
      setPricingModalOpen(false);
      setAuthModalOpen(true);
      return;
    }
    setLearner((prev) => {
      if (!prev) return prev;
      const next: LearnerProfile = { ...prev, isPro: !prev.isPro };
      void saveLearnerToDb(next);
      return next;
    });
    setPricingModalOpen(false);
  };

  const addFlashcardToDeck = (
    deckIdOrNewTitle: string,
    isNew: boolean,
    card: Omit<FlashcardItem, 'id'>,
  ) => {
    const newCard: FlashcardItem = { ...card, id: `card-${Date.now()}` };
    const newDeckId = isNew ? `deck-${Date.now()}` : deckIdOrNewTitle;
    const newDeckTitle = isNew ? deckIdOrNewTitle.trim() || 'My Study Set' : undefined;

    setDecks((prev) => {
      if (isNew) {
        const newDeck: FlashcardDeck = {
          id: newDeckId,
          title: newDeckTitle || 'My Study Set',
          category: 'Your Saved Sets',
          description: 'Custom flashcard set saved from reading or study sessions.',
          isUserCreated: true,
          cards: [newCard],
        };
        return [newDeck, ...prev];
      }
      return prev.map((d) =>
        d.id === deckIdOrNewTitle ? { ...d, cards: [newCard, ...d.cards] } : d,
      );
    });

    if (authToken) {
      void addFlashcardToDb({
        deckId: newDeckId,
        deckTitle: newDeckTitle,
        isNew,
        card: newCard,
      });
    }
  };

  const removeCardFromDeck = (deckId: string, cardId: string) => {
    setDecks((prev) =>
      prev.map((d) =>
        d.id === deckId ? { ...d, cards: d.cards.filter((c) => c.id !== cardId) } : d,
      ),
    );
    if (authToken) {
      void deleteFlashcardFromDb(deckId, cardId);
    }
  };

  const recordAttempt = async (
    attempt: Omit<TestAttemptRecord, 'id' | 'completedAt'> & { id?: string },
  ): Promise<{ ok: boolean; id: string; limitReached?: boolean; message?: string }> => {
    const attemptId = attempt.id || `att-${Date.now()}`;
    const fullRecord: TestAttemptRecord = {
      ...attempt,
      id: attemptId,
      completedAt: new Date().toISOString(),
    };

    if (authToken) {
      const saved = await saveAttemptToDb(fullRecord);
      if (!saved.ok && saved.limitReached) {
        return {
          ok: false,
          id: attemptId,
          limitReached: true,
          message: saved.message || 'Submission limit reached for this test.',
        };
      }
    }

    setAttempts((prev) => {
      if (prev.some((existing) => existing.id === attemptId)) return prev;
      return [fullRecord, ...prev];
    });
    return { ok: true, id: attemptId };
  };

  const readingTests = useMemo(() => (dbTests ? dbTests.reading : READING_TESTS), [dbTests]);
  const listeningTests = useMemo(() => (dbTests ? dbTests.listening : LISTENING_TESTS), [dbTests]);
  const writingPrompts = useMemo(() => (dbTests ? dbTests.writing : WRITING_PROMPTS), [dbTests]);
  const speakingTests = useMemo(
    () => (dbTests && dbTests.speaking.length > 0 ? dbTests.speaking : SPEAKING_TESTS),
    [dbTests],
  );

  const ensureTestsSnapshot = () =>
    dbTests ?? {
      reading: READING_TESTS,
      listening: LISTENING_TESTS,
      writing: WRITING_PROMPTS,
      speaking: SPEAKING_TESTS,
    };

  const createModuleItem = async (skill: SkillType, item: AnyModuleItem) => {
    if (!authToken || !isAdmin) {
      return { ok: false, error: 'Authorized sign-in is required to add module content.' };
    }
    const res = await createTestInDb(authToken, skill, item);
    if (res.status !== 'ok' || !res.item) {
      return { ok: false, error: res.message || 'Unable to create test item.' };
    }
    const saved = res.item as AnyModuleItem;
    const base = ensureTestsSnapshot();
    setDbTests({
      ...base,
      [skill]: [saved, ...base[skill]],
    });
    return { ok: true };
  };

  const updateModuleItem = async (skill: SkillType, testId: string, item: AnyModuleItem) => {
    if (!authToken || !isAdmin) {
      return { ok: false, error: 'Authorized sign-in is required to edit module content.' };
    }
    const res = await updateTestInDb(authToken, skill, testId, item);
    if (res.status !== 'ok' || !res.item) {
      return { ok: false, error: res.message || 'Unable to update test item.' };
    }
    const updated = res.item as AnyModuleItem;
    const base = ensureTestsSnapshot();
    setDbTests({
      ...base,
      [skill]: base[skill].map((existing) => (existing.id === testId ? updated : existing)),
    });
    return { ok: true };
  };

  const deleteModuleItem = async (skill: SkillType, testId: string) => {
    if (!authToken || !isAdmin) {
      return { ok: false, error: 'Authorized sign-in is required to delete module content.' };
    }
    const res = await deleteTestInDb(authToken, skill, testId);
    if (res.status !== 'ok') {
      return { ok: false, error: res.message || 'Unable to delete item.' };
    }
    const base = ensureTestsSnapshot();
    setDbTests({
      ...base,
      [skill]: base[skill].filter((existing) => existing.id !== testId),
    });
    return { ok: true };
  };

  const openModuleEditor = (skill: SkillType, mode: 'create' | 'edit', item?: AnyModuleItem) => {
    setModuleEditor({ open: true, skill, mode, item });
  };
  const closeModuleEditor = () =>
    setModuleEditor((prev) => ({ ...prev, open: false, item: undefined }));

  const openFlashcardModalWithTerm = (term: string) => setFlashcardDraftTerm(term);
  const closeFlashcardModal = () => setFlashcardDraftTerm(null);

  return (
    <AppContext.Provider
      value={{
        learner,
        authToken,
        isAuthenticated,
        isAdmin,
        loginWithPassword,
        registerWithPassword,
        logoutLearner,
        togglePro,
        decks,
        addFlashcardToDeck,
        removeCardFromDeck,
        attempts,
        recordAttempt,
        limitReachedNotice,
        openLimitReachedNotice,
        closeLimitReachedNotice,
        readingTests,
        listeningTests,
        writingPrompts,
        speakingTests,
        createModuleItem,
        updateModuleItem,
        deleteModuleItem,
        aiHealth,
        refreshAiHealth,
        searchOpen,
        setSearchOpen,
        authModalOpen,
        setAuthModalOpen,
        authModalMode,
        authModalNotice,
        openAuthModal,
        pricingModalOpen,
        setPricingModalOpen,
        adminSettingsOpen,
        setAdminSettingsOpen,
        moduleEditor,
        openModuleEditor,
        closeModuleEditor,
        flashcardDraftTerm,
        openFlashcardModalWithTerm,
        closeFlashcardModal,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
