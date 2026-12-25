import React, { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { useApp } from '../../controllers/AppController';
import { DAILY_CHALLENGE_QUESTIONS } from '../../models/toolsCatalogModel';
import { convertRawScoreToBand } from '../../models/bandScoringModel';

export const DailyChallengePage: React.FC = () => {
  const { recordAttempt, learner, isAuthenticated, openLimitReachedNotice } = useApp();
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saveNote, setSaveNote] = useState<string>('');
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (submitted) return;
    const iv = window.setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => window.clearInterval(iv);
  }, [submitted]);

  const correctCount = DAILY_CHALLENGE_QUESTIONS.filter(
    (q) => selected[q.id] === q.answerIndex,
  ).length;

  const handleSubmit = async () => {
    setSubmitted(true);
    const band = convertRawScoreToBand(
      Math.round((correctCount / DAILY_CHALLENGE_QUESTIONS.length) * 40),
      'reading-academic',
    );
    if (!isAuthenticated) {
      setSaveNote('Sign in to save your daily challenge history to your Progress Dashboard.');
      return;
    }
    const dayKey = new Date().toISOString().slice(0, 10);
    const saved = await recordAttempt({
      skill: 'reading',
      testId: `daily-challenge-${dayKey}`,
      title: `Daily IELTS Sprint Challenge (${dayKey})`,
      rawScore: correctCount,
      totalQuestions: DAILY_CHALLENGE_QUESTIONS.length,
      bandScore: band,
    });
    if (saved.limitReached) {
      setSaveNote('Today’s challenge was already recorded — this run is practice only.');
      openLimitReachedNotice(saved.message);
    } else if (saved.ok) {
      setSaveNote('Attempt saved to your Progress Dashboard.');
    } else {
      setSaveNote('Could not save this attempt right now.');
    }
  };

  return (
    <main className="lb-page">
      <div className="lb-container" style={{ maxWidth: 880 }}>
        <div className="lb-daily" style={{ padding: 36, marginBottom: 28 }}>
          <div>
            <p className="lb-eyebrow">Timed Daily Sprint</p>
            <h1 className="lb-title" style={{ marginBottom: 8 }}>Today’s IELTS Challenge</h1>
            <p className="lb-lead" style={{ fontSize: '0.95rem' }}>
              5 high-yield questions testing Academic Collocations, Grammar precision, and TFNG logic.
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', color: '#fca5a5', fontWeight: 800 }}>
              Elapsed Time
            </div>
            <div style={{ fontSize: '2.2rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
              {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}
            </div>
          </div>
        </div>

        {submitted && (
          <div className="lb-panel" style={{ padding: 24, marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <span style={{ width: 48, height: 48, borderRadius: 14, background: 'var(--lb-red)', color: '#fff', display: 'grid', placeItems: 'center' }}>
                <Trophy size={24} />
              </span>
              <div>
                <strong style={{ fontSize: '1.3rem', color: 'var(--lb-ink)' }}>
                  {learner?.name ?? 'You'} scored {correctCount} / {DAILY_CHALLENGE_QUESTIONS.length} in {elapsed}s
                </strong>
                <div style={{ fontSize: '0.88rem', color: 'var(--lb-muted)' }}>
                  {saveNote || 'Attempt completed.'}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="lb-btn lb-btn-light"
              onClick={() => {
                setSelected({});
                setSubmitted(false);
                setSaveNote('');
                setElapsed(0);
              }}
            >
              <RotateCcw size={15} /> Try Again
            </button>
          </div>
        )}

        <div style={{ display: 'grid', gap: 18 }}>
          {DAILY_CHALLENGE_QUESTIONS.map((q) => {
            const pick = selected[q.id];
            const ok = submitted && pick === q.answerIndex;
            return (
              <div key={q.id} style={{ background: '#fff', border: '1px solid var(--lb-line)', borderRadius: 20, padding: 22 }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--lb-red)' }}>
                  {q.skill}
                </span>
                <p style={{ fontWeight: 700, color: 'var(--lb-ink)', margin: '6px 0 14px' }}>
                  {q.id}. {q.prompt}
                </p>
                <div style={{ display: 'grid', gap: 8 }}>
                  {q.options.map((opt, idx) => {
                    let cls = 'lb-q-option';
                    if (submitted) {
                      if (idx === q.answerIndex) cls += ' correct';
                      else if (pick === idx) cls += ' incorrect';
                    } else if (pick === idx) {
                      cls += ' selected';
                    }
                    return (
                      <label key={opt} className={cls}>
                        <input
                          type="radio"
                          name={`dc-${q.id}`}
                          disabled={submitted}
                          checked={pick === idx}
                          onChange={() => setSelected((p) => ({ ...p, [q.id]: idx }))}
                          style={{ display: 'none' }}
                        />
                        <span className="lb-letter-pill">{String.fromCharCode(65 + idx)}</span>
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
                {submitted && (
                  <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: ok ? 'var(--lb-green-wash)' : 'var(--lb-red-wash)', fontSize: '0.86rem', display: 'flex', gap: 8 }}>
                    {ok ? <CheckCircle2 size={16} color="var(--lb-green-accent)" /> : <XCircle size={16} color="var(--lb-red-accent)" />}
                    <span>{q.explanation}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {!submitted && (
          <div style={{ marginTop: 22, display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="lb-btn" onClick={() => void handleSubmit()}>
              Submit Daily Challenge
            </button>
          </div>
        )}
      </div>
    </main>
  );
};
