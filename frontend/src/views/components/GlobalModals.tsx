import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, Check, Plus, Search, Settings, Sparkles, X } from 'lucide-react';
import { useApp } from '../../controllers/AppController';
import { forgotPasswordApi, resetPasswordApi } from '../../controllers/workspaceApiClient';
import { isFirebaseAuthConfigured } from '../../models/firebaseAuth';
import { TOOL_CATALOG } from '../../models/toolsCatalogModel';
import { AdminModuleModal } from './AdminModuleModal';
import { AdminSmtpModal } from './AdminSmtpModal';

export const GlobalModals: React.FC = () => {
  return (
    <>
      <SearchModal />
      <AuthModal />
      <PricingModal />
      <SubmissionLimitModal />
      <SelectionFlashcardPopup />
      <AdminModuleModal />
      <AdminSmtpModal />
    </>
  );
};

const SearchModal: React.FC = () => {
  const { searchOpen, setSearchOpen, decks, readingTests, listeningTests, writingPrompts, speakingTests } = useApp();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const items = useMemo(() => {
    const all = [
      ...readingTests.map((t) => ({
        title: t.title,
        kind: `Reading · ${t.category}`,
        route: `/test/reading/${t.id}`,
      })),
      ...listeningTests.map((t) => ({
        title: t.title,
        kind: 'Listening Test',
        route: `/test/listening/${t.id}`,
      })),
      ...writingPrompts.map((t) => ({
        title: t.title,
        kind: `Writing · ${t.taskType}`,
        route: `/test/writing/${t.id}`,
      })),
      ...speakingTests.map((t) => ({
        title: t.title,
        kind: 'Speaking Mock',
        route: `/test/speaking/${t.id}`,
      })),
      ...TOOL_CATALOG.map((t) => ({
        title: t.title,
        kind: t.group,
        route: t.route,
      })),
      ...decks.map((d) => ({
        title: d.title,
        kind: `Flashcards · ${d.cards.length} cards`,
        route: `/flashcards?deck=${encodeURIComponent(d.id)}`,
      })),
    ];
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, 10);
    return all.filter(
      (i) => i.title.toLowerCase().includes(q) || i.kind.toLowerCase().includes(q),
    );
  }, [query, decks, readingTests, listeningTests, writingPrompts, speakingTests]);

  if (!searchOpen) return null;

  return (
    <div className="lb-modal-backdrop" onClick={() => setSearchOpen(false)}>
      <div className="lb-modal" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="lb-modal-close"
          onClick={() => setSearchOpen(false)}
          aria-label="Close search"
        >
          <X size={18} />
        </button>

        <h3 style={{ margin: '0 0 14px', color: 'var(--lb-ink)' }}>Search Tests, Tools &amp; Flashcards</h3>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 14px',
            border: '1.5px solid var(--lb-line)',
            borderRadius: 12,
            marginBottom: 16,
          }}
        >
          <Search size={18} color="#64748b" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Try 'reading', 'band score', 'writing', 'flashcards'..."
            style={{ border: 0, outline: 0, width: '100%', fontSize: '0.95rem' }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 360, overflowY: 'auto' }}>
          {items.length === 0 ? (
            <p style={{ color: 'var(--lb-muted)', textAlign: 'center', padding: 24 }}>
              No matching resources found.
            </p>
          ) : (
            items.map((item) => (
              <button
                key={item.route + item.title}
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  navigate(item.route);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '11px 14px',
                  borderRadius: 12,
                  border: '1px solid var(--lb-line)',
                  background: '#fff',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontWeight: 700, color: 'var(--lb-ink)', fontSize: '0.9rem' }}>
                  {item.title}
                </span>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: 999,
                    background: 'var(--lb-surface)',
                    color: 'var(--lb-muted)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {item.kind}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const AuthModal: React.FC = () => {
  const {
    learner,
    isAdmin,
    loginWithPassword,
    registerWithPassword,
    loginWithGoogle,
    logoutLearner,
    authModalOpen,
    setAuthModalOpen,
    authModalMode,
    authModalNotice,
    setAdminSettingsOpen,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>(authModalMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [targetBand, setTargetBand] = useState(7.5);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (authModalOpen) {
      setMode(authModalMode);
      setErrorMsg(null);
      setInfoMsg(null);
      setResetCode('');
    }
  }, [authModalOpen, authModalMode]);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);

    if (mode === 'forgot') {
      const res = await forgotPasswordApi(email.trim());
      setSubmitting(false);
      if (res.status !== 'ok') {
        setErrorMsg(res.message || 'Could not queue password reset email.');
      } else {
        setInfoMsg(res.message || 'Reset code queued. Check your inbox and enter the code below.');
        setMode('reset');
      }
      return;
    }

    if (mode === 'reset') {
      const res = await resetPasswordApi(email.trim(), resetCode.trim(), password);
      setSubmitting(false);
      if (res.status !== 'ok') {
        setErrorMsg(res.message || 'Unable to reset password.');
      } else {
        setPassword('');
        setResetCode('');
        setInfoMsg(res.message || 'Password updated. Please sign in.');
        setMode('login');
      }
      return;
    }

    const res =
      mode === 'login'
        ? await loginWithPassword(email.trim(), password)
        : await registerWithPassword(name.trim(), email.trim(), password, targetBand);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Authentication failed.');
    } else {
      setPassword('');
    }
  };

  const handleGoogleClick = async () => {
    if (mode !== 'login' && mode !== 'register') return;
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    const res = await loginWithGoogle(mode, mode === 'register' ? targetBand : undefined);
    setSubmitting(false);
    if (!res.ok) {
      if (res.code === 'ACCOUNT_NOT_FOUND') {
        setMode('register');
      } else if (res.code === 'ACCOUNT_EXISTS') {
        setMode('login');
      }
      setErrorMsg(res.error || 'Google authentication failed.');
    }
  };

  return (
    <div className="lb-modal-backdrop" onClick={() => setAuthModalOpen(false)}>
      <div className="lb-modal" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="lb-modal-close"
          onClick={() => setAuthModalOpen(false)}
          aria-label="Close account modal"
        >
          <X size={18} />
        </button>

        {learner ? (
          <div>
            <p className="lb-eyebrow" style={{ marginBottom: 4 }}>
              Account Profile
            </p>
            <h3 style={{ margin: '0 0 8px', color: 'var(--lb-ink)' }}>{learner.name}</h3>
            <p style={{ margin: '0 0 18px', color: 'var(--lb-muted)', fontSize: '0.9rem' }}>
              {learner.email} · Target Band <strong>{learner.targetBand.toFixed(1)}</strong> ·{' '}
              {learner.isPro ? 'Pro Study Pass Active' : 'Standard Account'}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {isAdmin && (
                <button
                  type="button"
                  className="lb-btn"
                  onClick={() => {
                    setAuthModalOpen(false);
                    setAdminSettingsOpen(true);
                  }}
                >
                  <Settings size={15} /> SMTP Settings
                </button>
              )}
              <button type="button" className="lb-btn lb-btn-light" onClick={logoutLearner}>
                Sign Out
              </button>
              <button type="button" className="lb-btn lb-btn-light" onClick={() => setAuthModalOpen(false)}>
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 14 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className={`lb-btn ${mode === 'login' ? '' : 'lb-btn-light'}`}
                style={{ padding: '7px 14px', fontSize: '0.82rem' }}
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                className={`lb-btn ${mode === 'register' ? '' : 'lb-btn-light'}`}
                style={{ padding: '7px 14px', fontSize: '0.82rem' }}
                onClick={() => {
                  setMode('register');
                  setErrorMsg(null);
                }}
              >
                Create Account
              </button>
            </div>

            <h3 style={{ margin: 0, color: 'var(--lb-ink)' }}>
              {mode === 'login'
                ? 'Sign In to LexiBand'
                : mode === 'register'
                  ? 'Create LexiBand Account'
                  : mode === 'forgot'
                    ? 'Reset Your Password'
                    : 'Enter Reset Code'}
            </h3>
            <p style={{ margin: 0, color: 'var(--lb-muted)', fontSize: '0.86rem' }}>
              {mode === 'login'
                ? 'Sign in with your account email and password to sync your sessions.'
                : mode === 'register'
                  ? 'Create an account to save your band history, target band, and flashcards.'
                  : mode === 'forgot'
                    ? 'Enter your account email and we will queue a reset code via SMTP.'
                    : 'Enter the reset code from your email and choose a new password.'}
            </p>

            {infoMsg && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--lb-green-wash)',
                  color: 'var(--lb-green-accent)',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                }}
              >
                {infoMsg}
              </div>
            )}

            {authModalNotice && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--lb-orange-wash)',
                  color: 'var(--lb-ink)',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                }}
              >
                {authModalNotice}
              </div>
            )}

            {mode === 'register' && (
              <label style={{ display: 'grid', gap: 6, fontSize: '0.86rem', fontWeight: 700 }}>
                Full Name
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>
            )}

            <label style={{ display: 'grid', gap: 6, fontSize: '0.86rem', fontWeight: 700 }}>
              Email Address
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
              />
            </label>

            {mode === 'reset' && (
              <label style={{ display: 'grid', gap: 6, fontSize: '0.86rem', fontWeight: 700 }}>
                Reset Code
                <input
                  type="text"
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  placeholder="8-character code from email"
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>
            )}

            {mode !== 'forgot' && (
              <label style={{ display: 'grid', gap: 6, fontSize: '0.86rem', fontWeight: 700 }}>
                {mode === 'reset' ? 'New Password' : 'Password'}
                <input
                  type="password"
                  required
                  minLength={mode === 'register' || mode === 'reset' ? 8 : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'register' || mode === 'reset'
                      ? 'At least 8 characters with letters & numbers'
                      : '••••••••'
                  }
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>
            )}

            {mode === 'register' && (
              <label style={{ display: 'grid', gap: 6, fontSize: '0.86rem', fontWeight: 700 }}>
                Target Overall Band ({targetBand.toFixed(1)})
                <input
                  type="range"
                  min={5.0}
                  max={9.0}
                  step={0.5}
                  value={targetBand}
                  onChange={(e) => setTargetBand(parseFloat(e.target.value))}
                />
              </label>
            )}

            {errorMsg && (
              <p
                style={{
                  margin: 0,
                  padding: '8px 12px',
                  borderRadius: 10,
                  background: 'var(--lb-red-wash)',
                  color: 'var(--lb-red-accent)',
                  fontSize: '0.84rem',
                }}
              >
                {errorMsg}
              </p>
            )}

            <button type="submit" className="lb-btn" disabled={submitting}>
              {submitting
                ? 'Submitting...'
                : mode === 'login'
                  ? 'Sign In to Account'
                  : mode === 'register'
                    ? 'Create Account'
                    : mode === 'forgot'
                      ? 'Send Reset Code'
                      : 'Update Password'}
            </button>

            {(mode === 'login' || mode === 'register') && isFirebaseAuthConfigured() && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--lb-muted)', fontSize: '0.78rem' }}>
                  <span style={{ flex: 1, height: 1, background: 'var(--lb-line)' }} />
                  <span>or</span>
                  <span style={{ flex: 1, height: 1, background: 'var(--lb-line)' }} />
                </div>
                <button
                  type="button"
                  className="lb-btn lb-btn-light"
                  disabled={submitting}
                  onClick={() => void handleGoogleClick()}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.08.72-2.45 1.16-4.225 1.16-3.25 0-6.01-2.19-7-5.15H.99v3.14C3.03 21.19 7.21 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5 14c-.25-.72-.39-1.5-.39-2.3s.14-1.58.39-2.3V6.26H.99A11.98 11.98 0 0 0 0 11.7c0 1.93.46 3.76 1.29 5.44L5 14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.075 1.19 15.295 0 12 0 7.21 0 3.03 2.81.99 6.26L5 9.4c.99-2.96 3.75-4.65 7-4.65Z"
                    />
                  </svg>
                  <span>{mode === 'register' ? 'Sign up with Google' : 'Continue with Google'}</span>
                </button>
              </>
            )}

            {mode === 'login' && (
              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                style={{
                  background: 'none',
                  border: 0,
                  padding: 0,
                  color: 'var(--lb-muted)',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                Forgot password? Reset via email
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
};

const PricingModal: React.FC = () => {
  const { learner, togglePro, pricingModalOpen, setPricingModalOpen } = useApp();
  if (!pricingModalOpen) return null;

  return (
    <div className="lb-modal-backdrop" onClick={() => setPricingModalOpen(false)}>
      <div className="lb-modal" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="lb-modal-close"
          onClick={() => setPricingModalOpen(false)}
          aria-label="Close pricing"
        >
          <X size={18} />
        </button>

        <p className="lb-eyebrow">Study Plans</p>
        <h3 style={{ margin: '0 0 8px', color: 'var(--lb-ink)' }}>Track Your Band Score &amp; Unlock Pro Analytics</h3>
        <p style={{ margin: '0 0 20px', color: 'var(--lb-muted)', fontSize: '0.9rem' }}>
          In this local workspace build, you can preview the Pro Study Pass features with one click—no payment required.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
          <div style={{ padding: 20, borderRadius: 18, border: '1px solid var(--lb-line)' }}>
            <h4 style={{ margin: '0 0 6px', color: 'var(--lb-ink)' }}>Free Starter</h4>
            <p style={{ fontSize: '1.5rem', fontWeight: 800, margin: '0 0 12px', color: 'var(--lb-ink)' }}>$0</p>
            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 18px', display: 'grid', gap: 8, fontSize: '0.86rem' }}>
              <li style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Check size={16} color="#15803d" /> Practice Reading &amp; Listening tests</li>
              <li style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Check size={16} color="#15803d" /> All 5 IELTS Band Score Calculators</li>
              <li style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Check size={16} color="#15803d" /> Prebuilt Vocabulary Flashcards</li>
            </ul>
            <button type="button" className="lb-btn lb-btn-light" style={{ width: '100%' }} onClick={() => setPricingModalOpen(false)}>
              Keep Free Plan
            </button>
          </div>

          <div
            style={{
              padding: 20,
              borderRadius: 18,
              border: '2px solid var(--lb-red)',
              background: 'var(--lb-red-wash)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ margin: '0 0 6px', color: 'var(--lb-ink)' }}>Pro Study Pass</h4>
            </div>
            <p style={{ fontSize: '1.5rem', fontWeight: 800, margin: '0 0 12px', color: 'var(--lb-ink)' }}>
              $9<span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--lb-muted)' }}>/mo (Local Session Preview)</span>
            </p>
            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 18px', display: 'grid', gap: 8, fontSize: '0.86rem' }}>
              <li style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Check size={16} color="#d00000" /> Unlimited Writing &amp; Speaking reviews</li>
              <li style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Check size={16} color="#d00000" /> Question-type mistake breakdown</li>
              <li style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Check size={16} color="#d00000" /> Custom Highlight-to-Flashcard decks</li>
            </ul>
            <button type="button" className="lb-btn" style={{ width: '100%' }} onClick={togglePro}>
              <Sparkles size={16} />
              {learner?.isPro ? 'Pro Preview Active (Disable)' : 'Toggle Local Pro Preview'}
            </button>
            <p style={{ margin: '8px 0 0', fontSize: '0.74rem', color: 'var(--lb-muted)', textAlign: 'center' }}>
              Preview badge only — does not persist or unlock paid quotas.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const SelectionFlashcardPopup: React.FC = () => {
  const location = useLocation();
  const isExamMode = location.pathname.startsWith('/test/');
  const {
    decks,
    addFlashcardToDeck,
    flashcardDraftTerm,
    flashcardDraftNewDeck,
    openFlashcardModalWithTerm,
    closeFlashcardModal,
  } = useApp();
  const [floatingPos, setFloatingPos] = useState<{ top: number; left: number; text: string } | null>(null);
  const [term, setTerm] = useState('');
  const [definition, setDefinition] = useState('');
  const [selectedDeck, setSelectedDeck] = useState(decks[0]?.id ?? '');
  const [newDeckMode, setNewDeckMode] = useState(false);
  const [newDeckName, setNewDeckName] = useState('');

  useEffect(() => {
    if (flashcardDraftTerm !== null) {
      setTerm(flashcardDraftTerm);
      setDefinition('');
      setSelectedDeck(decks[0]?.id ?? '');
      setNewDeckMode(flashcardDraftNewDeck);
      setNewDeckName('');
    }
  }, [flashcardDraftTerm, flashcardDraftNewDeck, decks]);

  useEffect(() => {
    if (isExamMode) {
      setFloatingPos(null);
      return;
    }
    const onMouseUp = () => {
      const sel = window.getSelection();
      const text = sel?.toString().trim() ?? '';
      if (!text || text.length > 90 || !sel || sel.rangeCount === 0) {
        setFloatingPos(null);
        return;
      }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      setFloatingPos({
        top: Math.max(12, rect.top + window.scrollY - 44),
        left: Math.min(window.innerWidth - 150, Math.max(12, rect.left + window.scrollX)),
        text,
      });
    };
    document.addEventListener('mouseup', onMouseUp);
    return () => document.removeEventListener('mouseup', onMouseUp);
  }, [isExamMode]);

  if (isExamMode) return null;

  return (
    <>
      {floatingPos && flashcardDraftTerm === null && (
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            openFlashcardModalWithTerm(floatingPos.text);
            setFloatingPos(null);
          }}
          style={{
            position: 'absolute',
            top: floatingPos.top,
            left: floatingPos.left,
            zIndex: 85,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 12px',
            borderRadius: 999,
            border: '1px solid rgba(255,255,255,0.2)',
            background: 'var(--lb-ink)',
            color: '#fff',
            fontSize: '0.78rem',
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 10px 24px -8px rgba(15,23,42,0.5)',
          }}
        >
          <Plus size={14} /> Add Flashcard
        </button>
      )}

      {flashcardDraftTerm !== null && (
        <div className="lb-modal-backdrop" onClick={closeFlashcardModal}>
          <div className="lb-modal" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="lb-modal-close" onClick={closeFlashcardModal} aria-label="Close">
              <X size={18} />
            </button>
            <p className="lb-eyebrow">Quick Vocabulary Capture</p>
            <h3 style={{ margin: '0 0 14px', color: 'var(--lb-ink)' }}>Save Flashcard</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!term.trim()) return;
                addFlashcardToDeck(
                  newDeckMode ? newDeckName : selectedDeck,
                  newDeckMode,
                  { term: term.trim(), definition: definition.trim() || 'Saved during IELTS study.' },
                );
                closeFlashcardModal();
              }}
              style={{ display: 'grid', gap: 12 }}
            >
              <label style={{ display: 'grid', gap: 6, fontSize: '0.86rem', fontWeight: 700 }}>
                Deck
                {!newDeckMode ? (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <select
                      value={selectedDeck}
                      onChange={(e) => setSelectedDeck(e.target.value)}
                      style={{ flex: 1, padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                    >
                      {decks.map((d) => (
                        <option key={d.id} value={d.id}>{d.title}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="lb-icon-btn"
                      onClick={() => setNewDeckMode(true)}
                    >
                      + New Set
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      type="text"
                      required
                      value={newDeckName}
                      onChange={(e) => setNewDeckName(e.target.value)}
                      placeholder="e.g. Academic Reading Notes"
                      style={{ flex: 1, padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                    />
                    <button type="button" className="lb-icon-btn" onClick={() => setNewDeckMode(false)}>
                      Existing
                    </button>
                  </div>
                )}
              </label>
              <label style={{ display: 'grid', gap: 6, fontSize: '0.86rem', fontWeight: 700 }}>
                Term / Phrase
                <input
                  type="text"
                  required
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>
              <label style={{ display: 'grid', gap: 6, fontSize: '0.86rem', fontWeight: 700 }}>
                Definition / Meaning
                <textarea
                  rows={3}
                  value={definition}
                  onChange={(e) => setDefinition(e.target.value)}
                  placeholder="Write a concise definition or translation..."
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>
              <button type="submit" className="lb-btn">
                Save to Deck
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

const SubmissionLimitModal: React.FC = () => {
  const { limitReachedNotice, closeLimitReachedNotice } = useApp();
  const navigate = useNavigate();

  if (!limitReachedNotice) return null;

  return (
    <div className="lb-modal-backdrop" style={{ zIndex: 130 }} onClick={closeLimitReachedNotice}>
      <div
        className="lb-modal"
        role="alertdialog"
        aria-modal="true"
        data-testid="limit-reached-modal"
        style={{ maxWidth: 450 }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="lb-modal-close"
          onClick={closeLimitReachedNotice}
          aria-label="Close limit notice"
        >
          <X size={18} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <span
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: 'var(--lb-red-wash)',
              color: 'var(--lb-red)',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <AlertTriangle size={22} />
          </span>
          <div>
            <p className="lb-eyebrow" style={{ margin: 0 }}>Limit Reached</p>
            <h3 style={{ margin: 0, color: 'var(--lb-ink)' }}>Submission Limit Reached</h3>
          </div>
        </div>

        <p style={{ margin: '0 0 20px', color: 'var(--lb-text)', fontSize: '0.92rem', lineHeight: 1.55 }}>
          {limitReachedNotice}
        </p>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="lb-btn lb-btn-light"
            onClick={() => {
              closeLimitReachedNotice();
              navigate('/ielts');
            }}
          >
            Try Another Test
          </button>
          <button type="button" className="lb-btn" onClick={closeLimitReachedNotice}>
            OK, Got It
          </button>
        </div>
      </div>
    </div>
  );
};
