import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../controllers/AppController';
import { AiDiagnosticPanel } from '../components/AiDiagnosticPanel';
import { ExamSessionTopBar } from '../components/ExamSessionTopBar';
import { TestCommentsSection } from '../components/TestCommentsSection';
import type { AiEvaluationEnvelope, ObjectiveAiDiagnostic } from '../../models/ielts.types';
import { evaluateWithAi, type QueueProgressUpdate } from '../../controllers/evaluationApiClient';
import {
  formatOptionLabel,
  getOptionValue,
  isAnswerCorrect,
  scalePartialScoreToBand,
} from '../../models/bandScoringModel';

export const ListeningTestPage: React.FC = () => {
  const { testId } = useParams<{ testId: string }>();
  const {
    recordAttempt,
    listeningTests,
    isAuthenticated,
    isAdmin,
    openModuleEditor,
    openAuthModal,
    openLimitReachedNotice,
  } = useApp();
  const test = listeningTests.find((t) => t.id === testId) ?? listeningTests[0];

  const [partIdx, setPartIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [isPracticeRetake, setIsPracticeRetake] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiQueueState, setAiQueueState] = useState<QueueProgressUpdate | null>(null);
  const [aiResult, setAiResult] = useState<AiEvaluationEnvelope<ObjectiveAiDiagnostic> | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentLineIdx, setCurrentLineIdx] = useState(-1);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const playingRef = useRef(false);
  const currentPart = test.parts[partIdx] ?? test.parts[0];
  const allQuestions = useMemo(
    () => test.parts.flatMap((p) => p.groups.flatMap((g) => g.items)),
    [test],
  );

  const stopSpeech = () => {
    playingRef.current = false;
    setPlaying(false);
    setCurrentLineIdx(-1);
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  useEffect(() => {
    setPartIdx(0);
    setAnswers({});
    setSubmitted(false);
    setIsPracticeRetake(false);
    setAiLoading(false);
    setAiResult(null);
    setSaveError(null);
    setElapsedSeconds(0);
    stopSpeech();
  }, [test.id]);

  useEffect(() => {
    const iv = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(iv);
  }, []);

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  const speakFromLine = (startIndex: number) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    playingRef.current = true;
    setPlaying(true);

    const lines = currentPart.transcript;
    const playNext = (idx: number) => {
      if (!playingRef.current || idx >= lines.length) {
        playingRef.current = false;
        setPlaying(false);
        setCurrentLineIdx(-1);
        return;
      }
      setCurrentLineIdx(idx);
      const line = lines[idx];
      const utter = new SpeechSynthesisUtterance(line.text);
      utter.rate = 1.0;
      utter.pitch = line.speaker === 'Student' ? 1.12 : 0.96;
      utter.onend = () => {
        if (playingRef.current) playNext(idx + 1);
      };
      utter.onerror = () => {
        playingRef.current = false;
        setPlaying(false);
      };
      window.speechSynthesis.speak(utter);
    };

    playNext(startIndex);
  };

  const correctCount = useMemo(
    () => allQuestions.filter((q) => isAnswerCorrect(q, answers[q.id])).length,
    [allQuestions, answers],
  );
  const bandScore = scalePartialScoreToBand(correctCount, allQuestions.length, 'listening');

  const handleSubmit = async () => {
    if (isPracticeRetake) {
      stopSpeech();
      setSaveError(null);
      setSubmitted(true);
      return;
    }

    if (!isAuthenticated) {
      openAuthModal(
        'register',
        'Please create an account to submit your Listening test, receive AI Examiner evaluation, and save your score.',
      );
      return;
    }

    stopSpeech();
    const saved = await recordAttempt({
      skill: 'listening',
      testId: test.id,
      title: test.title,
      rawScore: correctCount,
      totalQuestions: allQuestions.length,
      bandScore,
    });

    if (!saved.ok) {
      if (saved.limitReached) {
        openLimitReachedNotice(saved.message);
      } else {
        setSaveError(saved.message || 'Could not save your Listening attempt right now. Please try again.');
      }
      return;
    }

    setSaveError(null);
    setSubmitted(true);
    setAiLoading(true);
    setAiQueueState(null);
    void evaluateWithAi<ObjectiveAiDiagnostic>(
      'listening',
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
        contextBlocks: test.parts.map((p) => ({
          title: p.title,
          text: p.transcript.map((line) => `${line.speaker}: ${line.text}`).join('\n'),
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

  return (
    <>
      <ExamSessionTopBar
        sticky
        title={test.title}
        exitTo="/ielts/listening"
        secondsRemaining={elapsedSeconds}
        isUrgent={false}
        isTestActive={!submitted}
        onBeforeExit={stopSpeech}
        rightActions={
          <>
            {test.parts.map((p, idx) => (
              <button
                key={p.partNumber}
                type="button"
                onClick={() => {
                  stopSpeech();
                  setPartIdx(idx);
                }}
                className={`lb-btn ${idx === partIdx ? '' : 'lb-btn-light'}`}
                style={{ padding: '7px 14px', fontSize: '0.84rem' }}
              >
                Part {p.partNumber}
              </button>
            ))}
            {isAdmin && (
              <>
                <button
                  type="button"
                  className="lb-icon-btn"
                  onClick={() => openModuleEditor('listening', 'edit', test)}
                >
                  <Pencil size={14} /> Edit
                </button>
                <button
                  type="button"
                  className="lb-btn"
                  style={{ padding: '7px 12px', fontSize: '0.8rem' }}
                  onClick={() => openModuleEditor('listening', 'create')}
                >
                  <Plus size={14} /> Add Listening
                </button>
              </>
            )}
          </>
        }
      />

      <main className="lb-page" style={{ paddingTop: 28 }}>
        <div className="lb-container" style={{ maxWidth: 960 }}>
          <h1 className="lb-title" style={{ marginBottom: 8 }}>{test.title}</h1>
        <p style={{ color: 'var(--lb-muted)', margin: '0 0 22px' }}>{currentPart.context}</p>

        {/* Built-in Spoken Audio Bar */}
        <div
          className="lb-panel lb-theme-purple"
          style={{
            padding: 20,
            borderRadius: 20,
            marginBottom: 24,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              className="lb-btn"
              style={{ padding: '10px 18px' }}
              onClick={() => {
                if (playing) stopSpeech();
                else speakFromLine(currentLineIdx >= 0 ? currentLineIdx : 0);
              }}
            >
              {playing ? <Pause size={16} /> : <Play size={16} />}
              <span>{playing ? 'Stop Audio' : `Play Part ${currentPart.partNumber} Audio`}</span>
            </button>

            <div style={{ fontSize: '0.86rem', color: 'var(--lb-ink)', fontWeight: 700 }}>
              <Volume2 size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {currentLineIdx >= 0
                ? `Speaking line ${currentLineIdx + 1} / ${currentPart.transcript.length} (${currentPart.transcript[currentLineIdx]?.speaker})`
                : `${currentPart.transcript.length} spoken segments ready`}
            </div>
          </div>

          {currentPart.audioUrl && (
            <div style={{ width: '100%', paddingTop: 6 }}>
              <audio controls src={currentPart.audioUrl} style={{ width: '100%' }} />
            </div>
          )}
        </div>

        {saveError && (
          <div
            role="alert"
            style={{
              marginBottom: 14,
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
          <>
            <div
              style={{
                marginBottom: 14,
                padding: 20,
                borderRadius: 18,
                background: 'var(--lb-purple-wash)',
                border: '1px solid var(--lb-purple-tint)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--lb-purple-accent)' }}>
                  Listening Result
                </div>
                <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--lb-ink)' }}>
                  {correctCount} / {allQuestions.length} Correct · Band {bandScore.toFixed(1)}
                </div>
                {isPracticeRetake && (
                  <div style={{ fontSize: '0.82rem', color: 'var(--lb-muted)' }}>
                    Practice retake — not saved or counted toward quota.
                  </div>
                )}
              </div>
              <button
                type="button"
                className="lb-btn lb-btn-light"
                onClick={() => {
                  setAnswers({});
                  setSubmitted(false);
                  setIsPracticeRetake(true);
                  setAiResult(null);
                  setSaveError(null);
                  setElapsedSeconds(0);
                }}
              >
                <RotateCcw size={15} /> Practice Again (not saved)
              </button>
            </div>
            <AiDiagnosticPanel
              loading={aiLoading}
              queueState={aiQueueState}
              result={aiResult}
              accentBg="var(--lb-purple-wash)"
              accentText="var(--lb-purple-accent)"
            />
          </>
        )}

        {/* Questions */}
        <div style={{ display: 'grid', gap: 20 }}>
          {currentPart.groups.map((group) => (
            <div key={group.id} style={{ background: '#fff', border: '1px solid var(--lb-line)', borderRadius: 20, padding: 24 }}>
              <h3 style={{ margin: '0 0 6px', color: 'var(--lb-ink)' }}>{group.title}</h3>
              <p style={{ margin: '0 0 18px', color: 'var(--lb-muted)', fontSize: '0.9rem' }}>{group.instructions}</p>

              <div style={{ display: 'grid', gap: 16 }}>
                {group.items.map((item) => {
                  const userVal = answers[item.id] ?? '';
                  const correct = submitted && isAnswerCorrect(item, userVal);
                  return (
                    <div key={item.id} style={{ padding: 14, borderRadius: 12, border: '1px solid var(--lb-line)' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', marginBottom: 10 }}>
                        <span className="lb-q-num-badge">{item.id}</span>
                        <span style={{ fontWeight: 600, color: 'var(--lb-ink)' }}>{item.prompt}</span>
                      </div>

                      {item.options ? (
                        <div style={{ display: 'grid', gap: 8 }}>
                          {item.options.map((opt, idx) => {
                            const letter = String.fromCharCode(65 + idx);
                            const optValue = getOptionValue(item, opt, idx);
                            const selected = userVal === optValue;
                            const isKey = isAnswerCorrect(item, optValue);
                            let cls = 'lb-q-option';
                            if (submitted) {
                              if (isKey) cls += ' correct';
                              else if (selected) cls += ' incorrect';
                            } else if (selected) cls += ' selected';
                            return (
                              <label key={opt} className={cls}>
                                <input
                                  type="radio"
                                  name={`lq-${item.id}`}
                                  disabled={submitted}
                                  checked={selected}
                                  onChange={() => setAnswers((p) => ({ ...p, [item.id]: optValue }))}
                                  style={{ display: 'none' }}
                                />
                                <span className="lb-letter-pill">{letter}</span>
                                <span>{formatOptionLabel(item.kind, opt)}</span>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <input
                          type="text"
                          disabled={submitted}
                          value={userVal}
                          onChange={(e) => setAnswers((p) => ({ ...p, [item.id]: e.target.value }))}
                          placeholder="Type answer..."
                          style={{ width: '100%', maxWidth: 300, padding: '8px 12px', borderRadius: 9, border: '1.5px solid #cbd5e1' }}
                        />
                      )}

                      {submitted && (
                        <div style={{ marginTop: 10, padding: '10px 12px', borderRadius: 10, background: correct ? 'var(--lb-green-wash)' : 'var(--lb-red-wash)', fontSize: '0.86rem', display: 'flex', gap: 8 }}>
                          {correct ? <CheckCircle2 size={16} color="var(--lb-green-accent)" /> : <XCircle size={16} color="var(--lb-red-accent)" />}
                          <div>
                            <strong>Answer: {Array.isArray(item.answer) ? item.answer.join(' / ') : item.answer}</strong>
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
        </div>

        {!submitted && (
          <div style={{ marginTop: 24, display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="lb-btn" onClick={() => void handleSubmit()}>
              Submit Listening Answers
            </button>
          </div>
        )}

        <TestCommentsSection skill="listening" testId={test.id} />
        </div>
      </main>
    </>
  );
};
