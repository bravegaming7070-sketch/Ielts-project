import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FileText,
  Gamepad2,
  GraduationCap,
  Headphones,
  Layers,
  Mic,
  PenTool,
  Repeat,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import { useApp } from '../../controllers/AppController';
import { TOOL_CATALOG } from '../../models/toolsCatalogModel';

export const HomePage: React.FC = () => {
  const { setPricingModalOpen, attempts, learner } = useApp();
  const latestBand = attempts.length > 0 ? attempts[0].bandScore.toFixed(1) : null;
  const targetBand = (learner?.targetBand ?? 8.0).toFixed(1);
  const latestBySkill = (skill: 'reading' | 'listening' | 'writing' | 'speaking') => {
    const match = attempts.find((a) => a.skill === skill);
    return match ? match.bandScore.toFixed(1) : '—';
  };

  return (
    <main className="lb-page">
      <div className="lb-container">
        {/* Hero */}
        <section className="lb-section lb-hero">
          <div>
            <p className="lb-pill">
              <span className="lb-pill-dot" />
              LexiBand · Computer-Delivered IELTS Workspace
            </p>
            <h1 className="lb-hero-title">
              The Complete Platform for English &amp; <span className="lb-highlight">IELTS</span> Mastery
            </h1>
            <p className="lb-lead" style={{ maxWidth: 560, marginBottom: 28 }}>
              Take realistic computer-based IELTS practice tests across all four skills, calculate official band
              scores instantly, review writing drafts with rubric diagnostics, and build active vocabulary with
              flashcards.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <Link to="/ielts" className="lb-btn">
                Start a Free IELTS Test <ArrowRight size={17} />
              </Link>
              <button type="button" className="lb-btn lb-btn-light" onClick={() => setPricingModalOpen(true)}>
                Explore Study Plans
              </button>
            </div>
            <ul className="lb-stats">
              <li>
                <strong>4 Skills</strong>
                Computer-delivered layout
              </li>
              <li>
                <strong>Instant</strong>
                Band score &amp; explanations
              </li>
              <li>
                <strong>10+ Tools</strong>
                Calculators, flashcards &amp; drills
              </li>
            </ul>
          </div>

          <div className="lb-hero-art">
            <div className="lb-skill-tiles">
              <Link to="/ielts/reading" className="lb-skill-tile lb-theme-blue">
                <span className="lb-icon-badge">
                  <BookOpen size={22} />
                </span>
                Reading
              </Link>
              <Link to="/ielts/listening" className="lb-skill-tile lb-theme-purple">
                <span className="lb-icon-badge">
                  <Headphones size={22} />
                </span>
                Listening
              </Link>
              <Link to="/ielts/writing" className="lb-skill-tile lb-theme-orange">
                <span className="lb-icon-badge">
                  <PenTool size={22} />
                </span>
                Writing
              </Link>
              <Link to="/ielts/speaking" className="lb-skill-tile lb-theme-green">
                <span className="lb-icon-badge">
                  <Mic size={22} />
                </span>
                Speaking
              </Link>
            </div>
            <div className="lb-hub" aria-hidden="true">
              <GraduationCap size={32} />
            </div>
          </div>
        </section>

        {/* Exam Simulator Highlight + Learner Feedback */}
        <section className="lb-section lb-panel" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 36, alignItems: 'center' }}>
          <div>
            <p className="lb-eyebrow">Exam-Ready Interface</p>
            <h2 className="lb-title">Built Like the Real Computer-Delivered Exam</h2>
            <p className="lb-lead" style={{ fontSize: '0.96rem', marginBottom: 22 }}>
              Practice with a resizable split-screen passage and question workspace, live countdown timer,
              text highlighting, review flags, and instant one-click flashcard saving.
            </p>
            <Link to="/test/reading/academic-urban-microclimates" className="lb-btn">
              Launch Reading Simulator <ArrowRight size={17} />
            </Link>
          </div>

          <div
            style={{
              background: '#fff',
              borderRadius: 20,
              border: '1px solid var(--lb-line)',
              padding: 20,
              boxShadow: 'var(--lb-shadow-sm)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 12, borderBottom: '1px solid var(--lb-line)', fontSize: '0.82rem', fontWeight: 700 }}>
              <span style={{ color: 'var(--lb-ink)' }}>Academic Reading · Part 1</span>
              <span style={{ color: 'var(--lb-red)', background: 'var(--lb-red-wash)', padding: '3px 10px', borderRadius: 999 }}>
                59:42 Remaining
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginTop: 14, fontSize: '0.8rem' }}>
              <div style={{ background: 'var(--lb-surface)', padding: 12, borderRadius: 12 }}>
                <strong style={{ display: 'block', marginBottom: 6, color: 'var(--lb-ink)' }}>Passage Excerpt</strong>
                <span style={{ color: 'var(--lb-muted)' }}>
                  Elevated plantings create <mark className="lb-passage-highlight">shaded microclimates</mark> along glass facades, intercepting direct sunlight...
                </span>
              </div>
              <div style={{ display: 'grid', gap: 8 }}>
                <div style={{ border: '1px solid var(--lb-line)', padding: 10, borderRadius: 10 }}>
                  <strong style={{ color: 'var(--lb-ink)' }}>Q2.</strong> Plants block sunlight before warming rooms.
                  <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                    <span style={{ padding: '2px 8px', borderRadius: 6, background: 'var(--lb-blue-wash)', color: 'var(--lb-blue-accent)', fontWeight: 700 }}>TRUE</span>
                    <span style={{ padding: '2px 8px', borderRadius: 6, background: 'var(--lb-surface)', color: 'var(--lb-muted)' }}>FALSE</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Learner Stories */}
        <section className="lb-section">
          <div className="lb-head">
            <div>
              <p className="lb-eyebrow">Study Outcomes</p>
              <h2 className="lb-title">What Learners Focus On</h2>
            </div>
            <Link to="/progress" className="lb-head-link">
              View Your Analytics <ArrowRight size={15} />
            </Link>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18 }}>
            {[
              {
                name: 'Rina Sato',
                score: 'Band 7.5 Overall',
                quote:
                  'Having the split-screen reading layout alongside instant answer explanations made pacing for 40 questions much calmer on test day.',
              },
              {
                name: 'Tariq Mansoor',
                score: 'Band 8.0 Listening',
                quote:
                  'The Dictation & Shadowing drills plus raw-to-band calculator helped me push Listening from 27/40 up to 35/40.',
              },
            ].map((item) => (
              <figure
                key={item.name}
                style={{
                  margin: 0,
                  padding: 28,
                  borderRadius: 24,
                  background: 'var(--lb-surface)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                <div style={{ display: 'flex', gap: 4, color: '#f59e0b' }}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} size={15} fill="#f59e0b" />
                  ))}
                </div>
                <blockquote style={{ margin: 0, fontSize: '0.94rem', color: '#1e293b' }}>
                  “{item.quote}”
                </blockquote>
                <figcaption style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, color: 'var(--lb-ink)', fontSize: '0.9rem' }}>
                  <span>{item.name}</span>
                  <span style={{ color: 'var(--lb-red)', fontSize: '0.8rem' }}>{item.score}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Free Level Test */}
        <section className="lb-section lb-panel" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 40, alignItems: 'center' }}>
          <div>
            <p className="lb-eyebrow">Free Level Check</p>
            <h2 className="lb-title">Not Sure of Your IELTS Level?</h2>
            <p className="lb-lead" style={{ fontSize: '0.95rem', marginBottom: 24 }}>
              Take a focused 10-minute diagnostic check to estimate your current IELTS band and CEFR proficiency
              before starting full-length mocks.
            </p>
            <Link to="/test/reading/reading-level-check" className="lb-btn">
              Find My IELTS Level <ArrowRight size={17} />
            </Link>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
            <Link to="/test/reading/reading-level-check" className="lb-mini-card lb-theme-blue" style={{ background: '#fff', borderColor: 'var(--lb-line)' }}>
              <span className="lb-icon-badge"><BookOpen size={20} /></span>
              <div>
                <strong>Reading Level Test</strong>
                <span>6 questions · 10 min</span>
              </div>
            </Link>
            <Link to="/test/listening/listening-level-check" className="lb-mini-card lb-theme-purple" style={{ background: '#fff', borderColor: 'var(--lb-line)' }}>
              <span className="lb-icon-badge"><Headphones size={20} /></span>
              <div>
                <strong>Listening Level Test</strong>
                <span>5 questions · audio</span>
              </div>
            </Link>
            <Link to="/test/writing/writing-task2-ai" className="lb-mini-card lb-theme-orange" style={{ background: '#fff', borderColor: 'var(--lb-line)' }}>
              <span className="lb-icon-badge"><PenTool size={20} /></span>
              <div>
                <strong>Writing Quick Check</strong>
                <span>Rubric diagnostics</span>
              </div>
            </Link>
            <Link to="/test/speaking/speaking-urban-life" className="lb-mini-card lb-theme-green" style={{ background: '#fff', borderColor: 'var(--lb-line)' }}>
              <span className="lb-icon-badge"><Mic size={20} /></span>
              <div>
                <strong>Speaking Cue Check</strong>
                <span>3 parts · timer</span>
              </div>
            </Link>
          </div>
        </section>

        {/* IELTS Practice Tests Bank */}
        <section className="lb-section">
          <div className="lb-head">
            <div>
              <p className="lb-eyebrow">IELTS Test Bank</p>
              <h2 className="lb-title">IELTS Practice Tests</h2>
              <p className="lb-lead" style={{ fontSize: '0.96rem', maxWidth: 680 }}>
                Exam-style preparation across Academic and General Training modules with instant band scoring and
                step-by-step explanations.
              </p>
            </div>
            <Link to="/ielts" className="lb-head-link">
              See all IELTS tests <ArrowRight size={15} />
            </Link>
          </div>

          <div className="lb-skills-grid">
            <Link to="/ielts/reading" className="lb-skill-card lb-theme-blue">
              <span className="lb-icon-badge"><BookOpen size={22} /></span>
              <h3 className="lb-card-title">IELTS Reading Tests</h3>
              <p className="lb-card-text">
                Full Academic and General Training passages with highlighting, skimming pacer, and instant answer keys.
              </p>
              <span className="lb-card-more">Practice now <ArrowRight size={15} /></span>
            </Link>

            <Link to="/ielts/listening" className="lb-skill-card lb-theme-purple">
              <span className="lb-icon-badge"><Headphones size={22} /></span>
              <h3 className="lb-card-title">IELTS Listening Tests</h3>
              <p className="lb-card-text">
                Built-in multi-speaker audio playback, speed controls, revealable transcripts, and raw-to-band conversion.
              </p>
              <span className="lb-card-more">Practice now <ArrowRight size={15} /></span>
            </Link>

            <Link to="/ielts/writing" className="lb-skill-card lb-theme-orange">
              <span className="lb-icon-badge"><PenTool size={22} /></span>
              <h3 className="lb-card-title">IELTS Writing Tests</h3>
              <p className="lb-card-text">
                Timed Task 1 charts, General letters, and Task 2 essays with instant rubric feedback and Band 9 models.
              </p>
              <span className="lb-card-more">Practice now <ArrowRight size={15} /></span>
            </Link>

            <Link to="/ielts/speaking" className="lb-skill-card lb-theme-green">
              <span className="lb-icon-badge"><Mic size={22} /></span>
              <h3 className="lb-card-title">IELTS Speaking Tests</h3>
              <p className="lb-card-text">
                Part 1, 2, and 3 simulator with 1-minute prep timer, browser voice recording, and sample phrases.
              </p>
              <span className="lb-card-more">Practice now <ArrowRight size={15} /></span>
            </Link>
          </div>

          <div className="lb-mini-grid">
            <Link to="/daily-challenge" className="lb-mini-card">
              <Zap size={18} color="var(--lb-red)" style={{ marginTop: 3, flexShrink: 0 }} />
              <div>
                <strong>Daily Quick Drills</strong>
                <span>5-question sprint across skills</span>
              </div>
            </Link>
            <Link to="/calculators/overall" className="lb-mini-card">
              <Calculator size={18} color="var(--lb-red)" style={{ marginTop: 3, flexShrink: 0 }} />
              <div>
                <strong>Band Score Calculators</strong>
                <span>Official .25 / .75 rounding</span>
              </div>
            </Link>
            <Link to="/flashcards" className="lb-mini-card">
              <Layers size={18} color="var(--lb-red)" style={{ marginTop: 3, flexShrink: 0 }} />
              <div>
                <strong>Vocabulary Flashcards</strong>
                <span>Curated + custom saved decks</span>
              </div>
            </Link>
            <Link to="/progress" className="lb-mini-card">
              <TrendingUp size={18} color="var(--lb-red)" style={{ marginTop: 3, flexShrink: 0 }} />
              <div>
                <strong>Mistake Breakdown</strong>
                <span>Track weak question types</span>
              </div>
            </Link>
          </div>
        </section>

        {/* Progress Analytics Preview */}
        <section className="lb-section">
          <div className="lb-head">
            <div>
              <p className="lb-eyebrow">Progress Analytics</p>
              <h2 className="lb-title">Track Your Band Score Over Time</h2>
              <p className="lb-lead" style={{ fontSize: '0.96rem', maxWidth: 680 }}>
                Every practice attempt you complete is saved locally so you can watch your band trajectory and target
                the exact question types holding your score back.
              </p>
            </div>
            <Link to="/progress" className="lb-head-link">
              Open Dashboard <ArrowRight size={15} />
            </Link>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 20 }}>
            <div className="lb-panel" style={{ padding: 24 }}>
              <div style={{ background: '#fff', borderRadius: 18, padding: 20, border: '1px solid var(--lb-line)', marginBottom: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--lb-muted)' }}>
                    Latest Recorded Band
                  </span>
                  <span style={{ fontSize: '0.74rem', fontWeight: 700, padding: '4px 10px', borderRadius: 999, background: '#fff1e6', color: '#9a3412' }}>
                    Target {targetBand}
                  </span>
                </div>
                <div style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--lb-ink)', marginBottom: 12 }}>
                  {latestBand ? `Band ${latestBand}` : '—'}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                  {[
                    { label: 'Reading', val: latestBySkill('reading'), cls: 'lb-theme-blue' },
                    { label: 'Listening', val: latestBySkill('listening'), cls: 'lb-theme-purple' },
                    { label: 'Writing', val: latestBySkill('writing'), cls: 'lb-theme-orange' },
                    { label: 'Speaking', val: latestBySkill('speaking'), cls: 'lb-theme-green' },
                  ].map((s) => (
                    <div key={s.label} className={s.cls} style={{ background: 'var(--lb-wash)', padding: '8px 4px', borderRadius: 10, textAlign: 'center', fontSize: '0.72rem' }}>
                      <strong style={{ display: 'block', fontSize: '0.95rem', color: 'var(--lb-accent)' }}>{s.val}</strong>
                      {s.label}
                    </div>
                  ))}
                </div>
              </div>
              <h3 className="lb-card-title">See Your Band Score Over Time</h3>
              <p className="lb-card-text" style={{ marginBottom: 0 }}>
                Review every completed skill score, compare against your target band, and revisit answered tests anytime.
              </p>
            </div>

            <div className="lb-panel" style={{ padding: 24 }}>
              <div style={{ background: '#fff', borderRadius: 18, padding: 20, border: '1px solid var(--lb-line)', marginBottom: 18 }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--lb-muted)' }}>
                  Accuracy by Question Type
                </span>
                <div style={{ display: 'grid', gap: 12, marginTop: 14 }}>
                  {[
                    { label: 'True / False / Not Given', pct: 70, color: '#f59e0b' },
                    { label: 'Summary & Note Completion', pct: 82, color: '#22c55e' },
                    { label: 'Matching Headings / Features', pct: 58, color: '#ef4444' },
                  ].map((row) => (
                    <div key={row.label} style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--lb-ink)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span>{row.label}</span>
                        <span>{row.pct}%</span>
                      </div>
                      <div style={{ height: 7, borderRadius: 999, background: '#eef1f5', overflow: 'hidden' }}>
                        <div style={{ width: `${row.pct}%`, height: '100%', background: row.color, borderRadius: 999 }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <h3 className="lb-card-title">Review Mistakes by Question Type</h3>
              <p className="lb-card-text" style={{ marginBottom: 0 }}>
                Pinpoint whether you drop marks on TFNG, Gap-Fill, or Multiple Choice before sitting the exam.
              </p>
            </div>
          </div>

          <ul
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 24,
              listStyle: 'none',
              padding: 0,
              margin: '36px 0 0',
            }}
          >
            {[
              { icon: CheckCircle2, title: 'Instant Band Scoring', desc: 'Official conversion tables for Listening & Reading.' },
              { icon: ShieldCheck, title: 'Private Local History', desc: 'All essays, recordings, and flashcards stay in your browser.' },
              { icon: Layers, title: 'Highlight to Flashcard', desc: 'Select any phrase on a passage and save it to a deck.' },
              { icon: ClipboardCheck, title: 'Writing Rubric Analyzer', desc: 'Instant word count, cohesion, and vocabulary audit.' },
              { icon: Volume2, title: 'Built-in Spoken Audio', desc: 'Listening & Dictation clips play directly via Web Speech.' },
              { icon: Award, title: 'CEFR Level Mapping', desc: 'Understand how your IELTS score maps from B1 to C2.' },
            ].map((perk) => (
              <li key={perk.title} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', fontSize: '0.86rem', color: '#475569' }}>
                <span style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--lb-red-tint)', color: 'var(--lb-red-accent)', display: 'inline-grid', placeItems: 'center', flexShrink: 0 }}>
                  <perk.icon size={18} />
                </span>
                <div>
                  <strong style={{ display: 'block', color: 'var(--lb-ink)', fontSize: '0.92rem' }}>{perk.title}</strong>
                  {perk.desc}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Daily Challenge Dark Banner */}
        <section className="lb-section lb-daily">
          <div>
            <p className="lb-eyebrow">Daily Challenge</p>
            <h2 className="lb-title">Daily IELTS Challenge &amp; Leaderboard</h2>
            <p className="lb-lead" style={{ marginBottom: 26 }}>
              Test your speed and accuracy with a timed 5-question daily sprint covering academic collocations,
              grammar traps, and True/False/Not Given logic.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <Link to="/daily-challenge" className="lb-btn">
                Take Today’s Challenge <ArrowRight size={16} />
              </Link>
              <Link
                to="/progress"
                className="lb-btn lb-btn-light"
                style={{ background: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.3)', color: '#fff' }}
              >
                View My Scores
              </Link>
            </div>
          </div>

          <div className="lb-podium" aria-hidden="true">
            <div className="lb-podium-step lb-podium-2">2</div>
            <div className="lb-podium-step lb-podium-1">
              <Trophy size={22} color="#ffd166" style={{ marginBottom: 8 }} />
              1
            </div>
            <div className="lb-podium-step lb-podium-3">3</div>
          </div>
        </section>

        {/* Tools Panel */}
        <section className="lb-section lb-panel">
          <div className="lb-head">
            <div>
              <p className="lb-eyebrow">Toolkit</p>
              <h2 className="lb-title">English &amp; IELTS Learning Tools</h2>
              <p className="lb-lead" style={{ fontSize: '0.96rem' }}>
                Everything you need to calculate scores, check writing, and strengthen academic vocabulary.
              </p>
            </div>
            <Link to="/tools" className="lb-head-link">
              See all tools <ArrowRight size={15} />
            </Link>
          </div>

          <p style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--lb-muted)', margin: '0 0 12px' }}>
            IELTS Band Score Calculators
          </p>
          <div className="lb-tools-grid-5" style={{ marginBottom: 28 }}>
            {TOOL_CATALOG.filter((t) => t.group === 'Band Score Calculators').map((tool) => (
              <Link key={tool.id} to={tool.route} className={`lb-tool-card lb-theme-${tool.theme}`}>
                <span className="lb-icon-badge"><Calculator size={20} /></span>
                <h3 className="lb-tool-title">{tool.title}</h3>
              </Link>
            ))}
          </div>

          <p style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--lb-muted)', margin: '0 0 12px' }}>
            Writing, Speaking &amp; English Practice Tools
          </p>
          <div className="lb-tools-grid-3">
            {TOOL_CATALOG.filter((t) => t.group !== 'Band Score Calculators').map((tool) => (
              <Link key={tool.id} to={tool.route} className={`lb-tool-card lb-theme-${tool.theme}`}>
                <span className="lb-icon-badge">
                  {tool.id === 'flashcards' ? (
                    <Layers size={20} />
                  ) : tool.id === 'dictation-shadowing' ? (
                    <Volume2 size={20} />
                  ) : tool.id === 'speaking-studio' ? (
                    <Mic size={20} />
                  ) : (
                    <Sparkles size={20} />
                  )}
                </span>
                <h3 className="lb-tool-title">{tool.title}</h3>
              </Link>
            ))}
          </div>
        </section>

        {/* Beyond the Test */}
        <section className="lb-section">
          <div className="lb-head">
            <div>
              <p className="lb-eyebrow">Skill Builders</p>
              <h2 className="lb-title">Learn English Beyond the Test</h2>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 16 }}>
            {[
              {
                to: '/tools/dictation',
                icon: Volume2,
                theme: 'purple',
                title: 'Dictation & Shadowing',
                text: 'Listen to natural academic sentences at adjustable speed and verify your spelling word-for-word.',
              },
              {
                to: '/tools/paraphrase-lab',
                icon: Repeat,
                theme: 'blue',
                title: 'Academic Paraphrase Lab',
                text: 'Transform everyday phrases into concise Band 8+ Task 2 openings and topic sentences.',
              },
              {
                to: '/tools/grammar-improver',
                icon: FileText,
                theme: 'orange',
                title: 'Grammar & Clarity Check',
                text: 'Spot repetition, long run-on sentences, and passive phrasing before you submit your essay.',
              },
              {
                to: '/flashcards',
                icon: Compass,
                theme: 'green',
                title: 'Active Recall Flashcards',
                text: 'Flip curated AWL decks or highlight words directly inside any reading passage to build your own deck.',
              },
              {
                to: '/daily-challenge',
                icon: Gamepad2,
                theme: 'red',
                title: 'Daily Sprint Challenge',
                text: 'Five quick questions daily on collocations, grammar precision, and TFNG logic.',
              },
              {
                to: '/progress',
                icon: Calendar,
                theme: 'blue',
                title: 'Target Band Tracker',
                text: 'Monitor your score history across attempts and identify weak question categories.',
              },
            ].map((card) => (
              <Link
                key={card.title}
                to={card.to}
                className={`lb-mini-card lb-theme-${card.theme}`}
                style={{ padding: 22, borderRadius: 20 }}
              >
                <span className="lb-icon-badge"><card.icon size={20} /></span>
                <div>
                  <strong>{card.title}</strong>
                  <span>{card.text}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="lb-final">
          <h2 className="lb-title">Start Your IELTS Practice Today</h2>
          <p className="lb-lead" style={{ color: '#fff', maxWidth: 600, margin: '0 auto 28px' }}>
            Jump straight into a timed computer-based test, check your band score, or build your personal vocabulary
            decks.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 12 }}>
            <Link to="/ielts" className="lb-btn lb-btn-light" style={{ background: '#fff', color: 'var(--lb-red-dark)', borderColor: '#fff' }}>
              Start a Free IELTS Test
            </Link>
            <Link
              to="/calculators/overall"
              className="lb-btn lb-btn-light"
              style={{ background: 'transparent', color: '#fff', borderColor: 'rgba(255,255,255,0.7)' }}
            >
              Calculate Band Score
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
};
