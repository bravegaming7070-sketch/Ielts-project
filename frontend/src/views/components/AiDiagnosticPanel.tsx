import React from 'react';
import { AlertCircle, CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import type { AiEvaluationEnvelope, ObjectiveAiDiagnostic } from '../../models/ielts.types';
import type { QueueProgressUpdate } from '../../controllers/evaluationApiClient';

interface AiDiagnosticPanelProps {
  loading: boolean;
  queueState?: QueueProgressUpdate | null;
  result: AiEvaluationEnvelope<ObjectiveAiDiagnostic> | null;
  accentBg: string;
  accentText: string;
}

export const AiDiagnosticPanel: React.FC<AiDiagnosticPanelProps> = ({
  loading,
  queueState,
  result,
  accentBg,
  accentText,
}) => {
  if (!loading && !result) return null;

  return (
    <div
      style={{
        marginTop: 14,
        marginBottom: 20,
        padding: 18,
        borderRadius: 16,
        background: '#fff',
        border: '1px solid var(--lb-line)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <Sparkles size={16} color={accentText} />
        <strong style={{ fontSize: '0.92rem', color: 'var(--lb-ink)' }}>
          Experienced IELTS Examiner — Answer &amp; Trap Analysis
        </strong>
      </div>

      {loading && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--lb-muted)', fontSize: '0.88rem' }}>
          <Loader2 size={16} className="lb-spin" />
          {queueState?.status === 'queued'
            ? `Queued for Examiner review (Queue position #${queueState.queuePosition ?? 1})...`
            : queueState?.status === 'processing'
              ? 'AI Worker is reviewing your answers against IELTS band criteria...'
              : 'Reviewing your answers against IELTS band criteria and question traps...'}
        </div>
      )}

      {!loading && result?.status === 'unconfigured' && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 10,
            background: 'var(--lb-orange-wash)',
            color: 'var(--lb-ink)',
            fontSize: '0.84rem',
            display: 'flex',
            gap: 8,
            alignItems: 'flex-start',
          }}
        >
          <AlertCircle size={16} color="var(--lb-orange-accent)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Automated Examiner Notice:</strong> {result.message}
          </div>
        </div>
      )}

      {!loading && result?.status === 'error' && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 10,
            background: 'var(--lb-surface)',
            color: 'var(--lb-muted)',
            fontSize: '0.84rem',
          }}
        >
          {result.message}
        </div>
      )}

      {!loading && result?.status === 'ok' && result.evaluation && (
        <div style={{ display: 'grid', gap: 12, fontSize: '0.87rem' }}>
          <div style={{ padding: '10px 12px', borderRadius: 10, background: accentBg }}>
            <strong style={{ display: 'block', color: accentText, fontSize: '0.78rem', marginBottom: 4 }}>
              Profile: {result.evaluation.estimatedSkillCeiling}
            </strong>
            <p style={{ margin: 0, color: 'var(--lb-ink)' }}>{result.evaluation.examinerOverview}</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            {result.evaluation.strengthPatterns.length > 0 && (
              <div>
                <strong style={{ fontSize: '0.82rem', color: 'var(--lb-green-accent)' }}>Strengths Observed</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  {result.evaluation.strengthPatterns.map((s) => (
                    <li key={s} style={{ marginBottom: 3 }}>{s}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.evaluation.trapPatterns.length > 0 && (
              <div>
                <strong style={{ fontSize: '0.82rem', color: 'var(--lb-red)' }}>Distractor &amp; Rule Traps</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  {result.evaluation.trapPatterns.map((t) => (
                    <li key={t} style={{ marginBottom: 3 }}>{t}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {result.evaluation.questionFeedback.length > 0 && (
            <div>
              <strong style={{ fontSize: '0.82rem', color: 'var(--lb-ink)' }}>Targeted Question Coaching</strong>
              <div style={{ display: 'grid', gap: 8, marginTop: 6 }}>
                {result.evaluation.questionFeedback.map((qf) => (
                  <div
                    key={qf.questionId}
                    style={{ padding: 10, borderRadius: 10, background: 'var(--lb-surface)', border: '1px solid var(--lb-line)' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                      <strong>
                        Q{qf.questionId} · {qf.errorCategory}
                      </strong>
                      <span style={{ fontSize: '0.78rem', color: 'var(--lb-muted)' }}>
                        Yours: “{qf.userAnswer || 'blank'}” → Key: “{qf.correctAnswer}”
                      </span>
                    </div>
                    <p style={{ margin: 0, color: 'var(--lb-text)' }}>{qf.teacherNote}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.evaluation.studyPlanSteps.length > 0 && (
            <div style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--lb-green-wash)' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'var(--lb-green-accent)' }}>
                <CheckCircle2 size={14} /> Recommended Next Study Steps
              </strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                {result.evaluation.studyPlanSteps.map((step) => (
                  <li key={step} style={{ marginBottom: 3 }}>{step}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
