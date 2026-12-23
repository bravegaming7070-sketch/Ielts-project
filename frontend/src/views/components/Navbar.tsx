import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, Plus, Search, Settings, User, X } from 'lucide-react';
import { useApp } from '../../controllers/AppController';
import { BrandLogo } from './BrandLogo';

type NavDropdownKey = 'ielts' | 'tools' | 'profile';

const HOVER_CLOSE_DELAY_MS = 2000;

export const Navbar: React.FC = () => {
  const {
    learner,
    isAdmin,
    logoutLearner,
    setSearchOpen,
    setAuthModalOpen,
    setAdminSettingsOpen,
    openModuleEditor,
  } = useApp();

  const [openMenu, setOpenMenu] = useState<NavDropdownKey | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const closeTimerRef = useRef<number | null>(null);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleOpenHover = (key: NavDropdownKey) => {
    clearCloseTimer();
    setOpenMenu(key);
  };

  const handleLeaveHover = (key: NavDropdownKey) => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpenMenu((curr) => (curr === key ? null : curr));
    }, HOVER_CLOSE_DELAY_MS);
  };

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  useEffect(() => {
    clearCloseTimer();
    setOpenMenu(null);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === 'Escape') {
        clearCloseTimer();
        setOpenMenu(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setSearchOpen]);

  return (
    <>
      <header className="lb-header">
        <div className="lb-header-inner">
          <Link to="/" className="lb-logo" aria-label="LexiBand Home">
            <BrandLogo />
          </Link>

          <nav className="lb-nav" aria-label="Primary Navigation">
            <div
              className="lb-nav-item"
              onMouseEnter={() => handleOpenHover('ielts')}
              onMouseLeave={() => handleLeaveHover('ielts')}
            >
              <button
                type="button"
                className={`lb-nav-link ${location.pathname.startsWith('/ielts') || location.pathname.startsWith('/test') ? 'active' : ''}`}
                onClick={() => {
                  clearCloseTimer();
                  setOpenMenu(openMenu === 'ielts' ? null : 'ielts');
                }}
                aria-expanded={openMenu === 'ielts'}
              >
                IELTS <ChevronDown size={15} style={{ transition: 'transform 0.25s', transform: openMenu === 'ielts' ? 'rotate(180deg)' : 'rotate(0deg)' }} />
              </button>
              <div className={`lb-dropdown ${openMenu === 'ielts' ? 'is-open' : ''}`}>
                <Link to="/ielts" onClick={() => setOpenMenu(null)}>All IELTS Tests Hub</Link>
                <Link to="/ielts/reading" onClick={() => setOpenMenu(null)}>Reading Practice Tests</Link>
                <Link to="/ielts/listening" onClick={() => setOpenMenu(null)}>Listening Practice Tests</Link>
                <Link to="/ielts/writing" onClick={() => setOpenMenu(null)}>Writing Prompts &amp; Evaluator</Link>
                <Link to="/ielts/speaking" onClick={() => setOpenMenu(null)}>Speaking Cue Cards</Link>
                <Link to="/test/reading/reading-level-check" onClick={() => setOpenMenu(null)}>10-Min Level Diagnostic</Link>
              </div>
            </div>

            <Link
              to="/daily-challenge"
              className={`lb-nav-link ${location.pathname === '/daily-challenge' ? 'active' : ''}`}
            >
              Daily Exam
            </Link>

            <Link
              to="/tools/writing-evaluator"
              className={`lb-nav-link ${location.pathname === '/tools/writing-evaluator' ? 'active' : ''}`}
            >
              Writing Studio
            </Link>

            <Link
              to="/tools/dictation"
              className={`lb-nav-link ${location.pathname === '/tools/dictation' ? 'active' : ''}`}
            >
              Dictation
            </Link>

            <Link
              to="/flashcards"
              className={`lb-nav-link ${location.pathname === '/flashcards' ? 'active' : ''}`}
            >
              Flashcards
            </Link>

            <Link
              to="/calculators/overall"
              className={`lb-nav-link ${location.pathname.startsWith('/calculators') ? 'active' : ''}`}
            >
              Band Calculators
            </Link>

            <div
              className="lb-nav-item"
              onMouseEnter={() => handleOpenHover('tools')}
              onMouseLeave={() => handleLeaveHover('tools')}
            >
              <button
                type="button"
                className={`lb-nav-link ${location.pathname.startsWith('/tools') || location.pathname === '/progress' ? 'active' : ''}`}
                onClick={() => {
                  clearCloseTimer();
                  setOpenMenu(openMenu === 'tools' ? null : 'tools');
                }}
                aria-expanded={openMenu === 'tools'}
              >
                Tools <ChevronDown size={15} style={{ transition: 'transform 0.25s', transform: openMenu === 'tools' ? 'rotate(180deg)' : 'rotate(0deg)' }} />
              </button>
              <div className={`lb-dropdown ${openMenu === 'tools' ? 'is-open' : ''}`}>
                <Link to="/tools" onClick={() => setOpenMenu(null)}>All Learning Tools</Link>
                <Link to="/tools/writing-evaluator" onClick={() => setOpenMenu(null)}>Writing Task Evaluator</Link>
                <Link to="/tools/grammar-improver" onClick={() => setOpenMenu(null)}>Grammar &amp; Clarity Improver</Link>
                <Link to="/tools/paraphrase-lab" onClick={() => setOpenMenu(null)}>Academic Paraphrase Lab</Link>
                <Link to="/tools/dictation" onClick={() => setOpenMenu(null)}>Dictation &amp; Shadowing</Link>
                <Link to="/progress" onClick={() => setOpenMenu(null)}>Progress &amp; Mistake Analytics</Link>
              </div>
            </div>
          </nav>

          <div className="lb-header-actions">
            <button
              type="button"
              className="lb-icon-btn"
              onClick={() => setSearchOpen(true)}
              aria-label="Search tests and tools"
            >
              <Search size={16} />
              <span>Search</span>
            </button>

            {learner ? (
              <div
                className="lb-nav-item"
                onMouseEnter={() => handleOpenHover('profile')}
                onMouseLeave={() => handleLeaveHover('profile')}
              >
                <button
                  type="button"
                  className="lb-login-btn"
                  onClick={() => {
                    clearCloseTimer();
                    setOpenMenu(openMenu === 'profile' ? null : 'profile');
                  }}
                  aria-expanded={openMenu === 'profile'}
                >
                  <User size={16} />
                  <span>{learner.name.split(' ')[0]}</span>
                  <ChevronDown size={14} />
                </button>

                <div className={`lb-dropdown lb-dropdown-right ${openMenu === 'profile' ? 'is-open' : ''}`}>
                  <div style={{ padding: '8px 12px 10px', borderBottom: '1px solid var(--lb-line)', marginBottom: 4 }}>
                    <div style={{ fontWeight: 800, fontSize: '0.86rem', color: 'var(--lb-ink)' }}>{learner.name}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--lb-muted)' }}>
                      {learner.email}
                    </div>
                  </div>

                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        className="lb-dropdown-action"
                        onClick={() => {
                          setOpenMenu(null);
                          setAdminSettingsOpen(true);
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                          <Settings size={15} color="var(--lb-red)" /> Settings (SMTP Config)
                        </span>
                      </button>
                      <button
                        type="button"
                        className="lb-dropdown-action"
                        onClick={() => {
                          setOpenMenu(null);
                          openModuleEditor('reading', 'create');
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                          <Plus size={15} color="var(--lb-blue-accent)" /> Add IELTS Content
                        </span>
                      </button>
                    </>
                  )}

                  <Link to="/progress" onClick={() => setOpenMenu(null)}>Progress Dashboard</Link>

                  <button
                    type="button"
                    className="lb-dropdown-action"
                    onClick={() => {
                      setOpenMenu(null);
                      setAuthModalOpen(true);
                    }}
                  >
                    Account Profile
                  </button>

                  <button
                    type="button"
                    className="lb-dropdown-action"
                    onClick={() => {
                      setOpenMenu(null);
                      logoutLearner();
                    }}
                    style={{ color: 'var(--lb-red)' }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <LogOut size={14} /> Sign Out
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="lb-login-btn"
                onClick={() => setAuthModalOpen(true)}
              >
                <User size={16} />
                <span>Log In</span>
              </button>
            )}

            <button
              type="button"
              className="lb-mobile-menu-btn"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div
            style={{
              padding: '12px 24px 20px',
              borderTop: '1px solid var(--lb-line)',
              display: 'grid',
              gap: 6,
              background: '#fff',
            }}
          >
            <Link to="/ielts" className="lb-nav-link">IELTS Practice Hub</Link>
            <Link to="/daily-challenge" className="lb-nav-link">Daily IELTS Challenge</Link>
            <Link to="/calculators/overall" className="lb-nav-link">Band Score Calculators</Link>
            <Link to="/flashcards" className="lb-nav-link">Flashcards Studio</Link>
            <Link to="/tools" className="lb-nav-link">All Learning Tools</Link>
            <Link to="/progress" className="lb-nav-link">Progress Dashboard</Link>
            {isAdmin && (
              <button
                type="button"
                className="lb-nav-link"
                onClick={() => {
                  setMobileOpen(false);
                  setAdminSettingsOpen(true);
                }}
              >
                Settings (SMTP Config)
              </button>
            )}
          </div>
        )}
      </header>
    </>
  );
};
