import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, Mail, Pencil, Plus, Sparkles } from 'lucide-react';
import { useApp } from '../../controllers/AppController';
import { emailEvaluationReportApi } from '../../controllers/workspaceApiClient';
import { ExamSessionTopBar } from '../components/ExamSessionTopBar';
import { TestCommentsSection } from '../components/TestCommentsSection';
import type { AiEvaluationEnvelope, WritingAiEvaluation } from '../../models/ielts.types';
import { evaluateWithAi, type QueueProgressUpdate } from '../../controllers/evaluationApiClient';
import { evaluateWritingResponse, type WritingEvaluationResult } from '../../models/bandScoringModel';

export const WritingTestPage: React.FC = () => {
  const { testId } = useParams<{ testId: string }>();
  const {
    recordAttempt,
    writingPrompts,
    isAuthenticated,
    isAdmin,
    openModuleEditor,
    openAuthModal,
    openLimitReachedNotice,
  } = useApp();
  const promptItem = writingPrompts.find((w) => w.id === testId) ?? writingPrompts[0];

  const [essay, setEssay] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [evaluation, setEvaluation] = useState<WritingEvaluationResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiQueueState, setAiQueueState] = useState<QueueProgressUpdate | null>(null);
  const [aiEnvelope, setAiEnvelope] = useState<AiEvaluationEnvelope<WritingAiEvaluation> | null>(null);
  const [savedToProgress, setSavedToProgress] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastAttemptId, setLastAttemptId] = useState<string | null>(null);
  const [emailSending, setEmailSending] = useState(false);
  const [emailReportMsg, setEmailReportMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setEssay('');
    setElapsedSeconds(0);
    setEvaluation(null);
    setAiLoading(false);
    setAiEnvelope(null);
    setSavedToProgress(false);
    setSaveError(null);
    setLastAttemptId(null);
    setEmailSending(false);
    setEmailReportMsg(null);
  }, [promptItem.id]);

  useEffect(() => {
    const iv = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(iv);
  }, []);

  const wordCount = essay.trim() ? essay.trim().split(/\s+/).filter(Boolean).length : 0;

  const handleEvaluate = async () => {
    if (!essay.trim()) return;
    if (!isAuthenticated) {
      openAuthModal(
        'register',
        'Please create an account to submit your Writing essay for Experienced IELTS Examiner grading and save your score.',
      );
      return;
    }

    const submissionId = `att-${Date.now()}`;
    setAiLoading(true);
    setAiQueueState(null);

    const chartSummary = promptItem.chartData
      ? `${promptItem.chartTitle ?? 'Chart'}: ${promptItem.chartData
          .map((d) =>
            d.seriesB !== undefined
              ? `${d.label} (${promptItem.chartSeriesLabels?.[0] ?? 'A'}: ${d.seriesA}%, ${promptItem.chartSeriesLabels?.[1] ?? 'B'}: ${d.seriesB}%)`
              : `${d.label}: ${d.seriesA}%`,
          )
          .join('; ')}`
      : undefined;

    const env = await evaluateWithAi<WritingAiEvaluation>(
      'writing',
      {
        testId: promptItem.id,
        taskType: promptItem.taskType,
        minWords: promptItem.minWords,
        prompt: promptItem.prompt,
        chartSummary,
        essay,
      },
      'evaluate',
      { attemptId: submissionId, testId: promptItem.id, onQueueUpdate: setAiQueueState },
    );

    setAiLoading(false);
    setAiQueueState(null);

    if (env.code === 'SUBMISSION_LIMIT_REACHED') {
      openLimitReachedNotice(env.message);
      return;
    }

    const localRes = evaluateWritingResponse(essay, promptItem.minWords);
    setEvaluation(localRes);
    setAiEnvelope(env);

    // Do not persist or consume the user's attempt when AI evaluation failed terminally
    if (env.status === 'error') {
      setSavedToProgress(false);
      setSaveError(null);
      return;
    }

    const finalBand = env.status === 'ok' && env.evaluation ? env.evaluation.overallBand : localRes.overallBand;
    const saved = await recordAttempt({
      id: submissionId,
      skill: 'writing',
      testId: promptItem.id,
      title: promptItem.title,
      bandScore: finalBand,
    });

    setSavedToProgress(saved.ok);
    if (saved.ok) {
      setLastAttemptId(saved.id);
      setSaveError(null);
    } else if (saved.limitReached) {
      openLimitReachedNotice(saved.message);
      setSaveError(null);
    } else {
      setSaveError(saved.message || 'Could not save your Writing attempt right now.');
    }
  };

  return (
    <>
      <ExamSessionTopBar
        sticky
        title={promptItem.title}
        exitTo="/ielts/writing"
        secondsRemaining={elapsedSeconds}
        isUrgent={false}
        isTestActive={!evaluation && !aiEnvelope}
        rightActions={
          isAdmin ? (
            <>
              <button
                type="button"
                className="lb-icon-btn"
                onClick={() => openModuleEditor('writing', 'edit', promptItem)}
              >
                <Pencil size={14} /> Edit
              </button>
              <button
                type="button"
                className="lb-btn"
                style={{ padding: '7px 12px', fontSize: '0.8rem' }}
                onClick={() => openModuleEditor('writing', 'create')}
              >
                <Plus size={14} /> Add Writing
              </button>
            </>
          ) : undefined
        }
      />

      <main className="lb-page" style={{ paddingTop: 28 }}>
        <div className="lb-container">

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 24, alignItems: 'start' }}>
          {/* Prompt & Chart Side */}
          <div style={{ background: '#fff', border: '1px solid var(--lb-line)', borderRadius: 22, padding: 24 }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 800, padding: '4px 10px', borderRadius: 999, background: 'var(--lb-orange-wash)', color: 'var(--lb-orange-accent)' }}>
              {promptItem.taskType} · {promptItem.minWords}+ words
            </span>
            <h1 style={{ fontSize: '1.35rem', color: 'var(--lb-ink)', margin: '12px 0' }}>{promptItem.title}</h1>
            <p style={{ color: 'var(--lb-text)', marginBottom: 20 }}>{promptItem.prompt}</p>

            {promptItem.chartData && promptItem.chartData.length > 0 && (() => {
              const data = promptItem.chartData;
              const rawMax = Math.max(1, ...data.flatMap((d) => [d.seriesA, d.seriesB ?? 0]));
              const maxVal = Math.max(100, Math.ceil(rawMax / 10) * 10);
              const chartTop = 24;
              const chartBottom = 165;
              const maxBarH = chartBottom - chartTop;
              const plotLeft = 20;
              const plotWidth = 385;
              const slot = plotWidth / data.length;
              return (
                <div style={{ background: 'var(--lb-surface)', borderRadius: 16, padding: 18, marginBottom: 20 }}>
                  <strong style={{ display: 'block', fontSize: '0.88rem', marginBottom: 12, color: 'var(--lb-ink)' }}>
                    {promptItem.chartTitle}
                  </strong>
                  <svg viewBox="0 0 420 210" style={{ width: '100%', height: 'auto' }}>
                    {data.map((d, idx) => {
                      const hasB = d.seriesB !== undefined;
                      const barW = hasB
                        ? Math.min(26, Math.max(8, (slot - 14) / 2))
                        : Math.min(34, Math.max(14, slot - 18));
                      const groupW = hasB ? barW * 2 + 4 : barW;
                      const cx = plotLeft + idx * slot + slot / 2;
                      const xA = cx - groupW / 2;
                      const h1 = Math.max(0, (d.seriesA / maxVal) * maxBarH);
                      const h2 = Math.max(0, ((d.seriesB ?? 0) / maxVal) * maxBarH);
                      return (
                        <g key={d.label}>
                          <rect x={xA} y={chartBottom - h1} width={barW} height={h1} rx={4} fill="#1d4ed8" />
                          <text x={xA + barW / 2} y={chartBottom - h1 - 6} textAnchor="middle" fontSize="10" fontWeight="bold" fill="#1e293b">
                            {d.seriesA}%
                          </text>
                          {hasB && (
                            <>
                              <rect x={xA + barW + 4} y={chartBottom - h2} width={barW} height={h2} rx={4} fill="#e00000" />
                              <text x={xA + barW + 4 + barW / 2} y={chartBottom - h2 - 6} textAnchor="middle" fontSize="10" fontWeight="bold" fill="#1e293b">
                                {d.seriesB}%
                              </text>
                            </>
                          )}
                          <text x={cx} y={185} textAnchor="middle" fontSize="10" fill="#475569">
                            {d.label}
                          </text>
                        </g>
                      );
                    })}
                    <line x1="20" y1={chartBottom} x2="405" y2={chartBottom} stroke="#cbd5e1" strokeWidth="1.5" />
                  </svg>
                  {promptItem.chartSeriesLabels && (
                    <div style={{ display: 'flex', gap: 16, fontSize: '0.78rem', fontWeight: 700, marginTop: 6 }}>
                      <span style={{ color: '#1d4ed8' }}>■ {promptItem.chartSeriesLabels[0]}</span>
                      {promptItem.chartSeriesLabels[1] && (
                        <span style={{ color: '#e00000' }}>■ {promptItem.chartSeriesLabels[1]}</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

          </div>

          {/* Editor & Rubric Feedback Side */}
          <div style={{ display: 'grid', gap: 18 }}>
            <div style={{ background: '#fff', border: '1px solid var(--lb-line)', borderRadius: 22, padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <strong style={{ color: 'var(--lb-ink)' }}>Your Response</strong>
                <span
                  style={{
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    color: wordCount >= promptItem.minWords ? 'var(--lb-green-accent)' : 'var(--lb-muted)',
                  }}
                >
                  {wordCount} / {promptItem.minWords}+ words
                </span>
              </div>
              <textarea
                rows={14}
                value={essay}
                onChange={(e) => setEssay(e.target.value)}
                placeholder="Write your response here. Organize into clear paragraphs separated by blank lines..."
                style={{
                  width: '100%',
                  padding: 14,
                  borderRadius: 14,
                  border: '1.5px solid #cbd5e1',
                  resize: 'vertical',
                  lineHeight: 1.65,
                }}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 14 }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--lb-muted)' }}>
                  Experienced IELTS Examiner rubric &amp; instant scoring
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    className="lb-btn"
                    disabled={aiLoading || !essay.trim()}
                    onClick={() => void handleEvaluate()}
                  >
                    {aiLoading ? <Loader2 size={16} className="lb-spin" /> : <Sparkles size={16} />}
                    <span>{aiLoading ? 'Analyzing Essay...' : 'Evaluate Essay'}</span>
                  </button>
                </div>
              </div>
            </div>

            {aiLoading && (
              <div style={{ background: '#fff', border: '1px solid var(--lb-line)', borderRadius: 22, padding: 20, display: 'flex', alignItems: 'center', gap: 10, color: 'var(--lb-ink)' }}>
                <Loader2 size={18} className="lb-spin" color="var(--lb-orange-accent)" />
                <span>
                  {aiQueueState?.status === 'queued'
                    ? `Submission queued (Queue position #${aiQueueState.queuePosition ?? 1}) — waiting for AI Examiner worker...`
                    : aiQueueState?.status === 'processing'
                      ? 'AI Worker is analyzing Task Response, Coherence, Lexical Resource & Grammar...'
                      : 'Experienced IELTS Examiner is analyzing Task Response, Coherence, Lexical Resource & Grammar...'}
                </span>
              </div>
            )}

            {!aiLoading && aiEnvelope?.status === 'ok' && aiEnvelope.evaluation ? (
              <div style={{ background: '#fff', border: '1px solid var(--lb-line)', borderRadius: 22, padding: 24, display: 'grid', gap: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <div style={{ fontSize: '0.74rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--lb-orange-accent)' }}>
                      Experienced IELTS Examiner Score
                    </div>
                    <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--lb-ink)' }}>
                      Overall Band {aiEnvelope.evaluation.overallBand.toFixed(1)}
                    </div>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--lb-muted)', textAlign: 'right' }}>
                    <div>Vocabulary: <strong>{aiEnvelope.evaluation.vocabularyComplexity}</strong></div>
                    <div>
                      {wordCount} words · {aiEnvelope.evaluation.grammarMistakes.length} grammar notes ·{' '}
                      {aiEnvelope.evaluation.vocabularyRepetitions.length} repeated terms
                    </div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10 }}>
                  {[
                    {
                      label: promptItem.taskType.includes('Task 1') ? 'Task Achievement' : 'Task Response',
                      val: aiEnvelope.evaluation.criteria.taskScore,
                      reason: aiEnvelope.evaluation.criteria.taskReason,
                    },
                    {
                      label: 'Coherence & Cohesion',
                      val: aiEnvelope.evaluation.criteria.coherenceScore,
                      reason: aiEnvelope.evaluation.criteria.coherenceReason,
                    },
                    {
                      label: 'Lexical Resource',
                      val: aiEnvelope.evaluation.criteria.lexicalScore,
                      reason: aiEnvelope.evaluation.criteria.lexicalReason,
                    },
                    {
                      label: 'Grammar Range & Acc.',
                      val: aiEnvelope.evaluation.criteria.grammarScore,
                      reason: aiEnvelope.evaluation.criteria.grammarReason,
                    },
                  ].map((c) => (
                    <div key={c.label} style={{ background: 'var(--lb-orange-wash)', padding: 12, borderRadius: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
                        <span style={{ fontSize: '0.73rem', fontWeight: 800, color: 'var(--lb-ink)' }}>{c.label}</span>
                        <strong style={{ color: 'var(--lb-orange-accent)', fontSize: '1.15rem' }}>{c.val.toFixed(1)}</strong>
                      </div>
                      <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--lb-text)', lineHeight: 1.4 }}>{c.reason}</p>
                    </div>
                  ))}
                </div>

                <div style={{ padding: 14, borderRadius: 14, background: 'var(--lb-surface)', fontSize: '0.88rem' }}>
                  <strong style={{ display: 'block', marginBottom: 4, color: 'var(--lb-ink)' }}>Examiner Analysis</strong>
                  <p style={{ margin: 0, color: 'var(--lb-text)' }}>{aiEnvelope.evaluation.examinerSummary}</p>
                </div>

                {aiEnvelope.evaluation.grammarMistakes.length > 0 && (
                  <div>
                    <strong style={{ fontSize: '0.86rem', color: 'var(--lb-red)' }}>
                      Grammar Mistakes &amp; Corrections ({aiEnvelope.evaluation.grammarMistakes.length})
                    </strong>
                    <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                      {aiEnvelope.evaluation.grammarMistakes.map((m, idx) => (
                        <div key={idx} style={{ padding: 10, borderRadius: 10, border: '1px solid var(--lb-line)', fontSize: '0.84rem' }}>
                          <div style={{ color: 'var(--lb-red-accent)' }}>✕ {m.original}</div>
                          <div style={{ color: 'var(--lb-green-accent)', fontWeight: 700 }}>✓ {m.correction}</div>
                          <div style={{ color: 'var(--lb-muted)', marginTop: 2 }}>{m.explanation}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {aiEnvelope.evaluation.vocabularyRepetitions.length > 0 && (
                  <div>
                    <strong style={{ fontSize: '0.86rem', color: 'var(--lb-ink)' }}>
                      Vocabulary Repetition ({aiEnvelope.evaluation.vocabularyRepetitions.length})
                    </strong>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                      {aiEnvelope.evaluation.vocabularyRepetitions.map((rep) => (
                        <div
                          key={rep.word}
                          style={{ padding: '8px 12px', borderRadius: 10, background: 'var(--lb-surface)', border: '1px solid var(--lb-line)', fontSize: '0.82rem' }}
                        >
                          <strong>“{rep.word}” ({rep.count}×)</strong> → {rep.alternatives.join(', ')}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                  {aiEnvelope.evaluation.strengths.length > 0 && (
                    <div>
                      <strong style={{ fontSize: '0.86rem', color: 'var(--lb-green-accent)' }}>Strengths</strong>
                      <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: '0.86rem' }}>
                        {aiEnvelope.evaluation.strengths.map((s) => (
                          <li key={s} style={{ marginBottom: 4 }}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {aiEnvelope.evaluation.improvements.length > 0 && (
                    <div>
                      <strong style={{ fontSize: '0.86rem', color: 'var(--lb-red)' }}>How to Raise Your Band</strong>
                      <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: '0.86rem' }}>
                        {aiEnvelope.evaluation.improvements.map((imp) => (
                          <li key={imp} style={{ marginBottom: 4 }}>{imp}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div style={{ fontSize: '0.82rem', color: 'var(--lb-muted)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span><strong>Next Focus:</strong> {aiEnvelope.evaluation.nextPracticeFocus}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    {savedToProgress && lastAttemptId && (
                      <button
                        type="button"
                        className="lb-icon-btn"
                        disabled={emailSending}
                        onClick={async () => {
                          setEmailSending(true);
                          setEmailReportMsg(null);
                          const res = await emailEvaluationReportApi(lastAttemptId);
                          setEmailSending(false);
                          setEmailReportMsg({
                            kind: res.status === 'queued' ? 'ok' : 'error',
                            text: res.message || (res.status === 'queued' ? 'Report email queued.' : 'Could not queue email.'),
                          });
                        }}
                      >
                        <Mail size={14} /> {emailSending ? 'Queuing...' : 'Email Band Report'}
                      </button>
                    )}
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      {savedToProgress ? (
                        <>
                          <CheckCircle2 size={14} color="var(--lb-green-accent)" /> Saved to Progress Dashboard.
                        </>
                      ) : (
                        <>
                          <AlertCircle size={14} color="var(--lb-orange-accent)" /> {saveError || 'Not saved to Progress Dashboard.'}
                        </>
                      )}
                    </span>
                  </div>
                </div>
                {emailReportMsg && (
                  <p
                    style={{
                      margin: 0,
                      padding: '8px 12px',
                      borderRadius: 10,
                      fontSize: '0.82rem',
                      background: emailReportMsg.kind === 'ok' ? 'var(--lb-green-wash)' : 'var(--lb-red-wash)',
                      color: emailReportMsg.kind === 'ok' ? 'var(--lb-green-accent)' : 'var(--lb-red-accent)',
                    }}
                  >
                    {emailReportMsg.text}
                  </p>
                )}
              </div>
            ) : (
              evaluation && (
                <div style={{ background: '#fff', border: '1px solid var(--lb-line)', borderRadius: 22, padding: 24 }}>
                  {aiEnvelope && aiEnvelope.status !== 'ok' && (
                    <div
                      style={{
                        marginBottom: 14,
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: 'var(--lb-orange-wash)',
                        fontSize: '0.84rem',
                        display: 'flex',
                        gap: 8,
                        alignItems: 'flex-start',
                      }}
                    >
                      <AlertCircle size={16} color="var(--lb-orange-accent)" style={{ flexShrink: 0, marginTop: 2 }} />
                      <div>{aiEnvelope.message}</div>
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                    <div>
                      <div style={{ fontSize: '0.74rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--lb-orange-accent)' }}>
                        Local Rubric Estimate
                      </div>
                      <div style={{ fontSize: '1.9rem', fontWeight: 800, color: 'var(--lb-ink)' }}>
                        Estimated Band {evaluation.overallBand.toFixed(1)}
                      </div>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--lb-muted)', textAlign: 'right' }}>
                      {evaluation.paragraphCount} paragraphs · {evaluation.uniqueWordRatio}% lexical variety
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 18 }}>
                    {[
                      { label: 'Task', val: evaluation.taskResponse },
                      { label: 'Coherence', val: evaluation.coherence },
                      { label: 'Lexical', val: evaluation.lexical },
                      { label: 'Grammar', val: evaluation.grammar },
                    ].map((c) => (
                      <div key={c.label} style={{ background: 'var(--lb-orange-wash)', padding: 10, borderRadius: 10, textAlign: 'center' }}>
                        <strong style={{ display: 'block', color: 'var(--lb-orange-accent)', fontSize: '1.1rem' }}>
                          {c.val.toFixed(1)}
                        </strong>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>{c.label}</span>
                      </div>
                    ))}
                  </div>

                  {evaluation.strengths.length > 0 && (
                    <div style={{ marginBottom: 12 }}>
                      <strong style={{ fontSize: '0.86rem', color: 'var(--lb-green-accent)' }}>Strengths</strong>
                      <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: '0.88rem' }}>
                        {evaluation.strengths.map((s) => (
                          <li key={s} style={{ marginBottom: 4 }}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {evaluation.improvements.length > 0 && (
                    <div>
                      <strong style={{ fontSize: '0.86rem', color: 'var(--lb-red)' }}>How to Raise Your Band</strong>
                      <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: '0.88rem' }}>
                        {evaluation.improvements.map((imp) => (
                          <li key={imp} style={{ marginBottom: 4 }}>{imp}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div style={{ marginTop: 12, fontSize: '0.8rem', color: 'var(--lb-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    {savedToProgress ? (
                      <>
                        <CheckCircle2 size={14} color="var(--lb-green-accent)" /> Saved to your Progress Dashboard.
                      </>
                    ) : saveError ? (
                      <>
                        <AlertCircle size={14} color="var(--lb-red-accent)" /> {saveError}
                      </>
                    ) : (
                      <>
                        <AlertCircle size={14} color="var(--lb-orange-accent)" /> Not saved — your submission slot was not used, so you can retry.
                      </>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        </div>

        <TestCommentsSection skill="writing" testId={promptItem.id} />
        </div>
      </main>
    </>
  );
};
