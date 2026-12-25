import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Flag,
  Maximize2,
  Minimize2,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../controllers/AppController';
import { AiDiagnosticPanel } from '../components/AiDiagnosticPanel';
import { ExamSessionTopBar } from '../components/ExamSessionTopBar';
import { TestCommentsSection } from '../components/TestCommentsSection';
import type { AiEvaluationEnvelope, ObjectiveAiDiagnostic } from '../../models/ielts.types';
import { evaluateWithAi, type QueueProgressUpdate } from '../../controllers/evaluationApiClient';
import {
  bandToCefr,
  formatOptionLabel,
  getOptionValue,
  isAnswerCorrect,
  scalePartialScoreToBand,
} from '../../models/bandScoringModel';

export const ReadingTestPage: React.FC = () => {
  const { testId } = useParams<{ testId: string }>();
  const [searchParams] = useSearchParams();
  const singlePartParam = Number(searchParams.get('part') || '0');
  const {
    recordAttempt,
    readingTests,
    isAuthenticated,
    isAdmin,
    openModuleEditor,
    openAuthModal,
    openLimitReachedNotice,
  } = useApp();

  const test = readingTests.find((t) => t.id === testId) ?? readingTests[0];
  const activeParts = useMemo(
    () =>
      singlePartParam > 0
        ? test.parts.filter((p) => p.partNumber === singlePartParam)
        : test.parts,
    [test, singlePartParam],
  );

  const [activePartIdx, setActivePartIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [flagged, setFlagged] = useState<Record<number, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [isPracticeRetake, setIsPracticeRetake] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [focusMode, setFocusMode] = useState(false);
  const [fontSize, setFontSize] = useState(16);
  const [splitPct, setSplitPct] = useState(50);
  const [activeQuestionId, setActiveQuestionId] = useState<number>(
    activeParts[0]?.groups[0]?.items[0]?.id ?? 1,
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [aiQueueState, setAiQueueState] = useState<QueueProgressUpdate | null>(null);
  const [aiResult, setAiResult] = useState<AiEvaluationEnvelope<ObjectiveAiDiagnostic> | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const leftPaneRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const currentPart = activeParts[activePartIdx] ?? activeParts[0];

  const allQuestions = useMemo(
    () => activeParts.flatMap((p) => p.groups.flatMap((g) => g.items)),
    [activeParts],
  );

  useEffect(() => {
    setActivePartIdx(0);
    setAnswers({});
    setFlagged({});
    setSubmitted(false);
    setIsPracticeRetake(false);
    setAiLoading(false);
    setAiResult(null);
    setSaveError(null);
    setElapsedSeconds(0);
    setActiveQuestionId(activeParts[0]?.groups[0]?.items[0]?.id ?? 1);
  }, [test.id, singlePartParam, activeParts]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!draggingRef.current || !splitContainerRef.current) return;
      const rect = splitContainerRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.max(28, Math.min(72, pct)));
    };
    const onUp = () => {
      draggingRef.current = false;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const correctCount = useMemo(
    () => allQuestions.filter((q) => isAnswerCorrect(q, answers[q.id])).length,
    [allQuestions, answers],
  );

  const scaleMode = test.category === 'General Training' ? 'reading-general' : 'reading-academic';
  const bandScore = scalePartialScoreToBand(correctCount, allQuestions.length, scaleMode);

  const handleSubmit = async () => {
    if (isPracticeRetake) {
      setSaveError(null);
      setSubmitted(true);
      return;
    }

    if (!isAuthenticated) {
      openAuthModal(
        'register',
        'Please create an account to submit your Reading test, receive AI Examiner evaluation, and save your progress.',
      );
      return;
    }

    const breakdown: Record<string, { correct: number; total: number }> = {};
    for (const q of allQuestions) {
      if (!breakdown[q.categoryTag]) breakdown[q.categoryTag] = { correct: 0, total: 0 };
      breakdown[q.categoryTag].total += 1;
      if (isAnswerCorrect(q, answers[q.id])) breakdown[q.categoryTag].correct += 1;
    }

    const saved = await recordAttempt({
      skill: 'reading',
      testId: test.id,
      title: singlePartParam > 0 ? `${test.title} (Part ${singlePartParam})` : test.title,
      rawScore: correctCount,
      totalQuestions: allQuestions.length,
      bandScore,
      categoryBreakdown: breakdown,
    });

    if (!saved.ok) {
      if (saved.limitReached) {
        openLimitReachedNotice(saved.message);
      } else {
        setSaveError(saved.message || 'Could not save your Reading attempt right now. Please try again.');
      }
      return;
    }

    setSaveError(null);
    setSubmitted(true);
    setAiLoading(true);
    setAiQueueState(null);
    void evaluateWithAi<ObjectiveAiDiagnostic>(
      'reading',
      {
        testId: test.id,
        testTitle: test.title,
        category: test.category,
        correctCount,
        totalQuestions: allQuestions.length,
        bandScore,
        items: allQuestions.map((q) => ({
          id: q.id,
          kind: q.kind,
          categoryTag: q.categoryTag,
          prompt: q.prompt,
          userAnswer: answers[q.id] ?? '',
          correctAnswer: Array.isArray(q.answer) ? q.answer.join(' / ') : q.answer,
          isCorrect: isAnswerCorrect(q, answers[q.id]),
        })),
        contextBlocks: activeParts.map((p) => ({
          title: `${p.title}: ${p.passageTitle}`,
          text: p.paragraphs.join('\n\n'),
        })),
      },
      'evaluate',
      { attemptId: saved.id, testId: test.id, onQueueUpdate: setAiQueueState },
    ).then((res) => {
      setAiResult(res);
      setAiLoading(false);
      setAiQueueState(null);
      if (res.code === 'SUBMISSION_LIMIT_REACHED') {
        openLimitReachedNotice(res.message);
      }
    });
  };

  const handleExportSummary = () => {
    const lines = [
      `LexiBand Reading Summary — ${test.title}`,
      `Score: ${correctCount} / ${allQuestions.length} (Estimated Band ${bandScore.toFixed(1)})`,
      '',
      ...allQuestions.map((q) => {
        const expected = Array.isArray(q.answer) ? q.answer.join(' / ') : q.answer;
        return `Q${q.id}: Your Answer="${answers[q.id] ?? ''}" | Key="${expected}"`;
      }),
    ].join('\n');
    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${test.id}-results.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const jumpToQuestion = (qId: number) => {
    setActiveQuestionId(qId);
    const targetPartIdx = activeParts.findIndex((p) =>
      p.groups.some((g) => g.items.some((i) => i.id === qId)),
    );
    if (targetPartIdx !== -1 && targetPartIdx !== activePartIdx) {
      setActivePartIdx(targetPartIdx);
    }
    window.setTimeout(() => {
      document.getElementById(`question-${qId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  return (
    <div className={`lb-exam-shell ${focusMode ? 'is-focus' : ''}`}>
      {/* Centered Timer Top Bar with Active Exit Alert */}
      <ExamSessionTopBar
        title={test.title}
        exitTo="/ielts/reading"
        secondsRemaining={elapsedSeconds}
        isUrgent={false}
        isTestActive={!submitted}
        rightActions={
          <>
            {submitted && (
              <button type="button" className="lb-icon-btn" onClick={handleExportSummary}>
                <Download size={15} /> Export
              </button>
            )}
            <button type="button" className="lb-icon-btn" onClick={() => setFocusMode(!focusMode)}>
              {focusMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              <span>{focusMode ? 'Exit Focus' : 'Focus'}</span>
            </button>
            {isAdmin && (
              <>
                <button
                  type="button"
                  className="lb-icon-btn"
                  onClick={() => openModuleEditor('reading', 'edit', test)}
                  title="Edit this Reading test"
                >
                  <Pencil size={14} /> Edit
                </button>
                <button
                  type="button"
                  className="lb-btn"
                  style={{ padding: '7px 12px', fontSize: '0.8rem' }}
                  onClick={() => openModuleEditor('reading', 'create')}
                >
                  <Plus size={14} /> Add Reading
                </button>
              </>
            )}
          </>
        }
      />

      {/* Subbar */}
      <div className="lb-exam-subbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {activeParts.map((part, idx) => (
            <button
              key={part.partNumber}
              type="button"
              onClick={() => setActivePartIdx(idx)}
              style={{
                padding: '6px 14px',
                borderRadius: 8,
                border: idx === activePartIdx ? '1px solid var(--lb-ink)' : '1px solid #cbd5e1',
                background: idx === activePartIdx ? 'var(--lb-ink)' : '#fff',
                color: idx === activePartIdx ? '#fff' : 'var(--lb-ink)',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              {part.title} ({part.subtitle})
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', border: '1px solid #cbd5e1', borderRadius: 8, overflow: 'hidden', background: '#fff' }}>
            <button
              type="button"
              aria-label="Decrease font size"
              onClick={() => setFontSize((f) => Math.max(13, f - 1))}
              style={{ border: 0, background: 'none', padding: '5px 8px', cursor: 'pointer' }}
            >
              <Minus size={14} />
            </button>
            <span style={{ padding: '5px 8px', fontSize: '0.8rem', fontWeight: 700 }}>{fontSize}px</span>
            <button
              type="button"
              aria-label="Increase font size"
              onClick={() => setFontSize((f) => Math.min(22, f + 1))}
              style={{ border: 0, background: 'none', padding: '5px 8px', cursor: 'pointer' }}
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Split Pane */}
      <div
        ref={splitContainerRef}
        className="lb-exam-split"
        style={{ ['--split-left' as string]: `${splitPct}%` }}
      >
        {/* Left Passage Pane */}
        <div ref={leftPaneRef} className="lb-exam-pane" style={{ fontSize }}>
          <p style={{ fontStyle: 'italic', color: 'var(--lb-muted)', marginTop: 0 }}>
            Read the text below and answer {currentPart.subtitle}.
          </p>
          <h2 style={{ margin: '0 0 16px', color: 'var(--lb-ink)', fontSize: '1.3em' }}>
            {currentPart.passageTitle}
          </h2>
          {currentPart.paragraphs.map((para, i) => (
            <p key={i} style={{ marginBottom: 16, lineHeight: 1.72, color: '#1e293b' }}>
              {para}
            </p>
          ))}
        </div>

        {/* Draggable Divider */}
        <div
          className="lb-exam-divider"
          onMouseDown={() => {
            draggingRef.current = true;
          }}
          role="separator"
          aria-orientation="vertical"
          title="Drag to resize panes"
        >
          <div className="lb-exam-divider-knob">↔</div>
        </div>

        {/* Right Questions Pane */}
        <div className="lb-exam-pane" style={{ fontSize: Math.max(14, fontSize - 1) }}>
          {saveError && (
            <div
              role="alert"
              style={{
                marginBottom: 16,
                padding: '10px 14px',
                borderRadius: 12,
                background: 'var(--lb-red-wash)',
                color: 'var(--lb-red-accent)',
                fontSize: '0.86rem',
                fontWeight: 600,
              }}
            >
              {saveError}
            </div>
          )}
          {submitted && (
            <div
              style={{
                marginBottom: 22,
                padding: 18,
                borderRadius: 16,
                background: 'var(--lb-blue-wash)',
                border: '1px solid var(--lb-blue-tint)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontSize: '0.76rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--lb-blue-accent)' }}>
                    Instant Reading Score
                  </div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--lb-ink)' }}>
                    {correctCount} / {allQuestions.length} Correct · Band {bandScore.toFixed(1)}
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--lb-text)' }}>
                    Estimated CEFR: {bandToCefr(bandScore)}
                    {isPracticeRetake && ' · Practice retake (not saved or counted toward quota)'}
                  </div>
                </div>
                <button
                  type="button"
                  className="lb-btn lb-btn-light"
                  style={{ padding: '8px 16px', fontSize: '0.84rem' }}
                  onClick={() => {
                    setAnswers({});
                    setSubmitted(false);
                    setIsPracticeRetake(true);
                    setAiResult(null);
                    setSaveError(null);
                    setElapsedSeconds(0);
                  }}
                >
                  <RotateCcw size={14} /> Practice Again (not saved)
                </button>
              </div>
              <AiDiagnosticPanel
                loading={aiLoading}
                queueState={aiQueueState}
                result={aiResult}
                accentBg="var(--lb-blue-wash)"
                accentText="var(--lb-blue-accent)"
              />
            </div>
          )}

          {currentPart.groups.map((group) => (
            <div key={group.id} style={{ marginBottom: 28 }}>
              <h3 style={{ margin: '0 0 6px', color: 'var(--lb-ink)' }}>{group.title}</h3>
              <p style={{ margin: '0 0 16px', color: 'var(--lb-muted)', fontSize: '0.9em' }}>
                {group.instructions}
              </p>

              <div style={{ display: 'grid', gap: 16 }}>
                {group.items.map((item) => {
                  const userVal = answers[item.id] ?? '';
                  const correct = submitted && isAnswerCorrect(item, userVal);
                  return (
                    <div
                      id={`question-${item.id}`}
                      key={item.id}
                      style={{
                        padding: 16,
                        borderRadius: 14,
                        border:
                          activeQuestionId === item.id
                            ? '1.5px solid var(--lb-ink)'
                            : '1px solid var(--lb-line)',
                        background: '#fff',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start' }}>
                          <span className="lb-q-num-badge">{item.id}</span>
                          <span style={{ fontWeight: 600, color: 'var(--lb-ink)' }}>{item.prompt}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setFlagged((f) => ({ ...f, [item.id]: !f[item.id] }))}
                          title="Flag for review"
                          style={{
                            border: 0,
                            background: 'none',
                            cursor: 'pointer',
                            color: flagged[item.id] ? '#d97706' : '#94a3b8',
                          }}
                        >
                          <Flag size={15} fill={flagged[item.id] ? '#f59e0b' : 'none'} />
                        </button>
                      </div>

                      {item.options ? (
                        <div style={{ display: 'grid', gap: 8 }}>
                          {item.options.map((opt, idx) => {
                            const optValue = getOptionValue(item, opt, idx);
                            const isSelected = userVal === optValue;
                            const isOptAnswer = isAnswerCorrect(item, optValue);
                            let cls = 'lb-q-option';
                            if (submitted) {
                              if (isOptAnswer) cls += ' correct';
                              else if (isSelected && !isOptAnswer) cls += ' incorrect';
                            } else if (isSelected) {
                              cls += ' selected';
                            }

                            return (
                              <label key={opt} className={cls}>
                                <input
                                  type="radio"
                                  name={`q-${item.id}`}
                                  disabled={submitted}
                                  checked={isSelected}
                                  onChange={() => {
                                    setActiveQuestionId(item.id);
                                    setAnswers((prev) => ({ ...prev, [item.id]: optValue }));
                                  }}
                                  style={{ display: 'none' }}
                                />
                                <span className="lb-letter-pill">{String.fromCharCode(65 + idx)}</span>
                                <span style={{ fontSize: '0.92em' }}>
                                  {formatOptionLabel(item.kind, opt)}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <input
                          type="text"
                          disabled={submitted}
                          value={userVal}
                          onFocus={() => setActiveQuestionId(item.id)}
                          onChange={(e) =>
                            setAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          placeholder="Type your answer..."
                          style={{
                            width: '100%',
                            maxWidth: 320,
                            padding: '8px 12px',
                            borderRadius: 9,
                            border: submitted
                              ? correct
                                ? '1.5px solid var(--lb-green-accent)'
                                : '1.5px solid var(--lb-red-accent)'
                              : '1.5px solid #cbd5e1',
                          }}
                        />
                      )}

                      {submitted && (
                        <div
                          style={{
                            marginTop: 10,
                            padding: '10px 12px',
                            borderRadius: 10,
                            background: correct ? 'var(--lb-green-wash)' : 'var(--lb-red-wash)',
                            fontSize: '0.84em',
                            display: 'flex',
                            gap: 8,
                            alignItems: 'flex-start',
                          }}
                        >
                          {correct ? (
                            <CheckCircle2 size={16} color="var(--lb-green-accent)" style={{ flexShrink: 0, marginTop: 2 }} />
                          ) : (
                            <XCircle size={16} color="var(--lb-red-accent)" style={{ flexShrink: 0, marginTop: 2 }} />
                          )}
                          <div>
                            <strong>
                              Answer: {Array.isArray(item.answer) ? item.answer.join(' / ') : item.answer}
                            </strong>
                            <div>{item.explanation}</div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          <TestCommentsSection skill="reading" testId={test.id} />
        </div>
      </div>

      {/* Bottom Question Palette */}
      <div className="lb-exam-footer">
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          {allQuestions.map((q) => {
            const isAnswered = Boolean(answers[q.id]?.trim());
            const isFlagged = Boolean(flagged[q.id]);
            const isActive = activeQuestionId === q.id;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => jumpToQuestion(q.id)}
                className={`lb-palette-btn ${isAnswered ? 'answered' : ''} ${isFlagged ? 'flagged' : ''} ${isActive ? 'active' : ''}`}
              >
                {q.id}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="lb-icon-btn"
            disabled={activePartIdx === 0}
            onClick={() => setActivePartIdx((i) => Math.max(0, i - 1))}
          >
            <ArrowLeft size={14} /> Prev Part
          </button>
          <button
            type="button"
            className="lb-icon-btn"
            disabled={activePartIdx >= activeParts.length - 1}
            onClick={() => setActivePartIdx((i) => Math.min(activeParts.length - 1, i + 1))}
          >
            Next Part <ArrowRight size={14} />
          </button>
          {!submitted && (
            <button
              type="button"
              className="lb-btn"
              style={{ padding: '8px 18px', fontSize: '0.86rem' }}
              onClick={() => void handleSubmit()}
            >
              Submit Answers
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
