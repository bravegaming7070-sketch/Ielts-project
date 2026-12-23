import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, TrendingUp } from 'lucide-react';
import { useApp } from '../../controllers/AppController';
import { bandToCefr, roundToHalfBand } from '../../models/bandScoringModel';

export const ProgressPage: React.FC = () => {
  const { attempts, learner, setAuthModalOpen } = useApp();

  const avgBand =
    attempts.length > 0
      ? roundToHalfBand(attempts.reduce((s, a) => s + a.bandScore, 0) / attempts.length)
      : 0;

  const aggregatedCategories: Record<string, { correct: number; total: number }> = {};
  for (const att of attempts) {
    if (!att.categoryBreakdown) continue;
    for (const [cat, stats] of Object.entries(att.categoryBreakdown)) {
      if (!aggregatedCategories[cat]) aggregatedCategories[cat] = { correct: 0, total: 0 };
      aggregatedCategories[cat].correct += stats.correct;
      aggregatedCategories[cat].total += stats.total;
    }
  }

  return (
    <main className="lb-page">
      <div className="lb-container" style={{ maxWidth: 960 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14, marginBottom: 28 }}>
          <div>
            <p className="lb-eyebrow">Analytics</p>
            <h1 className="lb-title">Your IELTS Progress &amp; History</h1>
            <p className="lb-lead">
              Scores and category breakdowns recorded from your local Reading, Listening, Writing, and Speaking
              sessions.
            </p>
          </div>
          <button type="button" className="lb-btn lb-btn-light" onClick={() => setAuthModalOpen(true)}>
            {learner ? `Target: Band ${learner.targetBand.toFixed(1)}` : 'Set Target Band'}
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, marginBottom: 28 }}>
          <div className="lb-panel" style={{ padding: 22 }}>
            <TrendingUp size={20} color="var(--lb-red)" />
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--lb-muted)', marginTop: 8 }}>Average Band</div>
            <div style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--lb-ink)' }}>
              {avgBand > 0 ? avgBand.toFixed(1) : '—'}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--lb-muted)' }}>
              {avgBand > 0 ? bandToCefr(avgBand) : 'Complete a test to calculate'}
            </div>
          </div>

          <div className="lb-panel" style={{ padding: 22 }}>
            <Award size={20} color="var(--lb-blue-accent)" />
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--lb-muted)', marginTop: 8 }}>Completed Tests</div>
            <div style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--lb-ink)' }}>{attempts.length}</div>
            <div style={{ fontSize: '0.82rem', color: 'var(--lb-muted)' }}>
              {learner ? 'Saved to your account history' : 'Sign in to sync across sessions'}
            </div>
          </div>
        </div>

        {/* Question Type Accuracy */}
        {Object.keys(aggregatedCategories).length > 0 && (
          <div style={{ background: '#fff', border: '1px solid var(--lb-line)', borderRadius: 22, padding: 24, marginBottom: 28 }}>
            <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem', color: 'var(--lb-ink)' }}>
              Accuracy by Question Type
            </h2>
            <div style={{ display: 'grid', gap: 14 }}>
              {Object.entries(aggregatedCategories).map(([cat, stats]) => {
                const pct = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
                const color = pct >= 75 ? '#22c55e' : pct >= 55 ? '#f59e0b' : '#ef4444';
                return (
                  <div key={cat}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', fontWeight: 700, marginBottom: 6 }}>
                      <span>{cat}</span>
                      <span>{stats.correct}/{stats.total} ({pct}%)</span>
                    </div>
                    <div style={{ height: 8, borderRadius: 999, background: '#eef1f5', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 999 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Attempt Log */}
        <div style={{ background: '#fff', border: '1px solid var(--lb-line)', borderRadius: 22, padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--lb-ink)' }}>Recent Attempts</h2>
            <Link to="/ielts" className="lb-head-link" style={{ padding: '7px 14px', fontSize: '0.82rem' }}>
              Take a Practice Test <ArrowRight size={14} />
            </Link>
          </div>
          {attempts.length === 0 ? (
            <div
              style={{
                padding: '28px 18px',
                borderRadius: 16,
                background: 'var(--lb-surface)',
                textAlign: 'center',
                color: 'var(--lb-muted)',
                fontSize: '0.92rem',
              }}
            >
              No practice tests completed yet. Finish a Reading, Listening, Writing, or Speaking session to record your IELTS history.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
            {attempts.map((a) => (
              <div
                key={a.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                  padding: '12px 16px',
                  borderRadius: 14,
                  background: 'var(--lb-surface)',
                }}
              >
                <div>
                  <strong style={{ color: 'var(--lb-ink)' }}>{a.title}</strong>
                  <div style={{ fontSize: '0.8rem', color: 'var(--lb-muted)', textTransform: 'capitalize' }}>
                    {a.skill} · {new Date(a.completedAt).toLocaleDateString()}
                    {a.rawScore !== undefined && a.totalQuestions !== undefined
                      ? ` · ${a.rawScore}/${a.totalQuestions} raw`
                      : ''}
                  </div>
                </div>
                <span style={{ padding: '5px 12px', borderRadius: 999, background: '#fff', border: '1px solid var(--lb-line)', fontWeight: 800, color: 'var(--lb-red)' }}>
                  Band {a.bandScore.toFixed(1)}
                </span>
              </div>
            ))}
          </div>
          )}
        </div>
      </div>
    </main>
  );
};
