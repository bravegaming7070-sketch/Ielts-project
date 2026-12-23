import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Headphones,
  Mic,
  Pencil,
  PenTool,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { useApp, type AnyModuleItem } from '../../controllers/AppController';
import type { ReadingTest, SkillType } from '../../models/ielts.types';

export const IeltsHubPage: React.FC = () => {
  const { skill } = useParams<{ skill?: string }>();
  const {
    isAdmin,
    readingTests,
    listeningTests,
    writingPrompts,
    speakingTests,
    openModuleEditor,
    deleteModuleItem,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'all' | 'reading' | 'listening' | 'writing' | 'speaking'>(
    skill === 'reading' || skill === 'listening' || skill === 'writing' || skill === 'speaking'
      ? skill
      : 'all',
  );
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sectionPickerTest, setSectionPickerTest] = useState<ReadingTest | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  React.useEffect(() => {
    if (skill === 'reading' || skill === 'listening' || skill === 'writing' || skill === 'speaking') {
      setActiveTab(skill);
    } else if (!skill) {
      setActiveTab('all');
    }
  }, [skill]);

  const query = search.trim().toLowerCase();

  const filteredReading = useMemo(
    () =>
      readingTests.filter(
        (t) =>
          (categoryFilter === 'All' || t.category === categoryFilter) &&
          (!query || t.title.toLowerCase().includes(query) || t.description.toLowerCase().includes(query)),
      ),
    [readingTests, categoryFilter, query],
  );

  const filteredListening = useMemo(
    () =>
      listeningTests.filter(
        (t) => !query || t.title.toLowerCase().includes(query) || t.description.toLowerCase().includes(query),
      ),
    [listeningTests, query],
  );

  const filteredWriting = useMemo(
    () =>
      writingPrompts.filter(
        (t) => !query || t.title.toLowerCase().includes(query) || t.prompt.toLowerCase().includes(query),
      ),
    [writingPrompts, query],
  );

  const filteredSpeaking = useMemo(
    () =>
      speakingTests.filter(
        (t) => !query || t.title.toLowerCase().includes(query) || t.topic.toLowerCase().includes(query),
      ),
    [speakingTests, query],
  );

  const handleDelete = async (targetSkill: SkillType, item: AnyModuleItem) => {
    if (!window.confirm(`Delete "${item.title}" from MongoDB?`)) return;
    setDeletingId(item.id);
    await deleteModuleItem(targetSkill, item.id);
    setDeletingId(null);
  };

  const renderAdminCardActions = (targetSkill: SkillType, item: AnyModuleItem) => {
    if (!isAdmin) return null;
    return (
      <>
        <button
          type="button"
          className="lb-icon-btn"
          style={{ padding: '7px 10px', fontSize: '0.78rem' }}
          onClick={() => openModuleEditor(targetSkill, 'edit', item)}
          title="Edit module item"
        >
          <Pencil size={13} /> Edit
        </button>
        <button
          type="button"
          className="lb-icon-btn"
          style={{ padding: '7px 10px', fontSize: '0.78rem', color: 'var(--lb-red)' }}
          disabled={deletingId === item.id}
          onClick={() => void handleDelete(targetSkill, item)}
          title="Delete module item"
        >
          <Trash2 size={13} /> {deletingId === item.id ? 'Deleting...' : 'Delete'}
        </button>
      </>
    );
  };

  return (
    <main className="lb-page">
      <div className="lb-container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16, marginBottom: 32 }}>
          <div>
            <p className="lb-eyebrow">IELTS Practice Hub</p>
            <h1 className="lb-title">Computer-Based IELTS Test Collection</h1>
            <p className="lb-lead" style={{ maxWidth: 740 }}>
              Full-length Academic &amp; General Training Reading passages, 4-part Listening tests, Writing tasks, and AI
              Examiner evaluation configured to official IELTS band descriptors.
            </p>
          </div>

          {isAdmin && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end' }}>
              <button
                type="button"
                className="lb-btn"
                style={{ padding: '9px 16px', fontSize: '0.84rem' }}
                onClick={() => openModuleEditor(activeTab === 'all' ? 'reading' : activeTab, 'create')}
              >
                <Plus size={15} /> Add New Module Content
              </button>
            </div>
          )}
        </div>

        {/* Filter Bar */}
        <div
          className="lb-panel"
          style={{
            padding: 20,
            borderRadius: 22,
            marginBottom: 32,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {(['all', 'reading', 'listening', 'writing', 'speaking'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                style={{
                  padding: '8px 16px',
                  borderRadius: 999,
                  border: activeTab === tab ? '1px solid var(--lb-red)' : '1px solid var(--lb-line)',
                  background: activeTab === tab ? 'var(--lb-red)' : '#fff',
                  color: activeTab === tab ? '#fff' : 'var(--lb-ink)',
                  fontWeight: 700,
                  fontSize: '0.86rem',
                  textTransform: 'capitalize',
                  cursor: 'pointer',
                }}
              >
                {tab === 'all' ? 'All Skills' : tab}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            {(activeTab === 'all' || activeTab === 'reading') && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.85rem', fontWeight: 700 }}>
                <SlidersHorizontal size={15} />
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  style={{ padding: '7px 12px', borderRadius: 10, border: '1px solid #cbd5e1', background: '#fff' }}
                >
                  <option value="All">All Reading Categories</option>
                  <option value="Academic">Academic</option>
                  <option value="General Training">General Training</option>
                  <option value="Diagnostic">10-Min Diagnostic</option>
                </select>
              </label>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                background: '#fff',
                border: '1px solid #cbd5e1',
                borderRadius: 10,
                padding: '6px 12px',
              }}
            >
              <Search size={15} color="#64748b" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tests..."
                style={{ border: 0, outline: 0, fontSize: '0.88rem', width: 180 }}
              />
            </div>
          </div>
        </div>

        {/* Reading Section */}
        {(activeTab === 'all' || activeTab === 'reading') && (
          <section className="lb-section" style={{ marginBottom: 48 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: 10, margin: 0, color: 'var(--lb-ink)' }}>
                <BookOpen size={22} color="var(--lb-blue-accent)" /> IELTS Reading Tests
              </h2>
              {isAdmin && (
                <button
                  type="button"
                  className="lb-btn lb-btn-light"
                  style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                  onClick={() => openModuleEditor('reading', 'create')}
                >
                  <Plus size={14} /> Add Reading Test
                </button>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 18 }}>
              {filteredReading.map((test) => {
                const totalQs = test.parts.reduce(
                  (acc, p) => acc + p.groups.reduce((gAcc, g) => gAcc + g.items.length, 0),
                  0,
                );
                return (
                  <article
                    key={test.id}
                    className="lb-theme-blue"
                    style={{
                      padding: 24,
                      borderRadius: 22,
                      border: '1px solid var(--lb-line)',
                      background: '#fff',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '0.74rem', fontWeight: 800, padding: '4px 10px', borderRadius: 999, background: 'var(--lb-wash)', color: 'var(--lb-accent)' }}>
                        {test.category}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.8rem', color: 'var(--lb-muted)' }}>
                        <Clock size={14} /> {test.durationMinutes} min · {totalQs} Qs
                      </span>
                    </div>
                    <h3 style={{ margin: 0, fontSize: '1.06rem', color: 'var(--lb-ink)' }}>{test.title}</h3>
                    <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--lb-muted)', flexGrow: 1 }}>{test.description}</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6, alignItems: 'center' }}>
                      <Link to={`/test/reading/${test.id}`} className="lb-btn" style={{ padding: '9px 18px', fontSize: '0.84rem' }}>
                        Take Full Test <ArrowRight size={15} />
                      </Link>
                      {test.parts.length > 1 && (
                        <button
                          type="button"
                          className="lb-btn lb-btn-light"
                          style={{ padding: '9px 14px', fontSize: '0.84rem' }}
                          onClick={() => setSectionPickerTest(test)}
                        >
                          Practice Section
                        </button>
                      )}
                      {renderAdminCardActions('reading', test)}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Listening Section */}
        {(activeTab === 'all' || activeTab === 'listening') && (
          <section className="lb-section" style={{ marginBottom: 48 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: 10, margin: 0, color: 'var(--lb-ink)' }}>
                <Headphones size={22} color="var(--lb-purple-accent)" /> IELTS Listening Tests
              </h2>
              {isAdmin && (
                <button
                  type="button"
                  className="lb-btn lb-btn-light"
                  style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                  onClick={() => openModuleEditor('listening', 'create')}
                >
                  <Plus size={14} /> Add Listening Test
                </button>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 18 }}>
              {filteredListening.map((test) => {
                const totalQs = test.parts.reduce(
                  (acc, p) => acc + p.groups.reduce((gAcc, g) => gAcc + g.items.length, 0),
                  0,
                );
                return (
                  <article
                    key={test.id}
                    className="lb-theme-purple"
                    style={{
                      padding: 24,
                      borderRadius: 22,
                      border: '1px solid var(--lb-line)',
                      background: '#fff',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.74rem', fontWeight: 800, padding: '4px 10px', borderRadius: 999, background: 'var(--lb-wash)', color: 'var(--lb-accent)' }}>
                        {test.category}
                      </span>
                      <span style={{ fontSize: '0.8rem', color: 'var(--lb-muted)' }}>
                        {test.durationMinutes} min · {totalQs} Qs
                      </span>
                    </div>
                    <h3 style={{ margin: 0, fontSize: '1.06rem', color: 'var(--lb-ink)' }}>{test.title}</h3>
                    <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--lb-muted)', flexGrow: 1 }}>{test.description}</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                      <Link to={`/test/listening/${test.id}`} className="lb-btn" style={{ padding: '9px 18px', fontSize: '0.84rem' }}>
                        Start Listening Test <ArrowRight size={15} />
                      </Link>
                      {renderAdminCardActions('listening', test)}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Writing Section */}
        {(activeTab === 'all' || activeTab === 'writing') && (
          <section className="lb-section" style={{ marginBottom: 48 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: 10, margin: 0, color: 'var(--lb-ink)' }}>
                <PenTool size={22} color="var(--lb-orange-accent)" /> IELTS Writing Tasks
              </h2>
              {isAdmin && (
                <button
                  type="button"
                  className="lb-btn lb-btn-light"
                  style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                  onClick={() => openModuleEditor('writing', 'create')}
                >
                  <Plus size={14} /> Add Writing Task
                </button>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 18 }}>
              {filteredWriting.map((w) => (
                <article
                  key={w.id}
                  className="lb-theme-orange"
                  style={{
                    padding: 24,
                    borderRadius: 22,
                    border: '1px solid var(--lb-line)',
                    background: '#fff',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 800, padding: '4px 10px', borderRadius: 999, background: 'var(--lb-wash)', color: 'var(--lb-accent)' }}>
                      {w.taskType}
                    </span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--lb-muted)' }}>
                      {w.durationMinutes} min · {w.minWords}+ words
                    </span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: '1.06rem', color: 'var(--lb-ink)' }}>{w.title}</h3>
                  <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--lb-muted)', flexGrow: 1 }}>{w.prompt}</p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                    <Link to={`/test/writing/${w.id}`} className="lb-btn" style={{ padding: '9px 18px', fontSize: '0.84rem' }}>
                      Open Writing Studio <ArrowRight size={15} />
                    </Link>
                    {renderAdminCardActions('writing', w)}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Speaking Section */}
        {(activeTab === 'all' || activeTab === 'speaking') && (
          <section className="lb-section" style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: 10, margin: 0, color: 'var(--lb-ink)' }}>
                <Mic size={22} color="var(--lb-green-accent)" /> IELTS Speaking Mocks
              </h2>
              {isAdmin && (
                <button
                  type="button"
                  className="lb-btn lb-btn-light"
                  style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                  onClick={() => openModuleEditor('speaking', 'create')}
                >
                  <Plus size={14} /> Add Speaking Mock
                </button>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 18 }}>
              {filteredSpeaking.map((s) => (
                <article
                  key={s.id}
                  className="lb-theme-green"
                  style={{
                    padding: 24,
                    borderRadius: 22,
                    border: '1px solid var(--lb-line)',
                    background: '#fff',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 800, padding: '4px 10px', borderRadius: 999, background: 'var(--lb-wash)', color: 'var(--lb-accent)' }}>
                      Parts 1–3
                    </span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--lb-muted)' }}>{s.topic}</span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: '1.06rem', color: 'var(--lb-ink)' }}>{s.title}</h3>
                  <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--lb-muted)', flexGrow: 1 }}>
                    Cue card: {s.part2CueCard.topic}
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                    <Link to={`/test/speaking/${s.id}`} className="lb-btn" style={{ padding: '9px 18px', fontSize: '0.84rem' }}>
                      Start Speaking Mock <ArrowRight size={15} />
                    </Link>
                    {renderAdminCardActions('speaking', s)}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Section Picker Modal */}
        {sectionPickerTest && (
          <div className="lb-modal-backdrop" onClick={() => setSectionPickerTest(null)}>
            <div className="lb-modal" onClick={(e) => e.stopPropagation()}>
              <button type="button" className="lb-modal-close" onClick={() => setSectionPickerTest(null)} aria-label="Close">
                <X size={18} />
              </button>
              <p className="lb-eyebrow">Practice Single Part</p>
              <h3 style={{ margin: '0 0 14px', color: 'var(--lb-ink)' }}>{sectionPickerTest.title}</h3>
              <div style={{ display: 'grid', gap: 10 }}>
                {sectionPickerTest.parts.map((p) => (
                  <Link
                    key={p.partNumber}
                    to={`/test/reading/${sectionPickerTest.id}?part=${p.partNumber}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 16px',
                      borderRadius: 12,
                      border: '1px solid var(--lb-line)',
                      textDecoration: 'none',
                      color: 'var(--lb-ink)',
                    }}
                  >
                    <div>
                      <strong style={{ display: 'block' }}>{p.title}: {p.passageTitle}</strong>
                      <span style={{ fontSize: '0.82rem', color: 'var(--lb-muted)' }}>{p.subtitle}</span>
                    </div>
                    <ArrowRight size={16} color="var(--lb-red)" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
