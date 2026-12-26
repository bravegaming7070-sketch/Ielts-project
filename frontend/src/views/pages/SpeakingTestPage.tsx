import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Loader2, Mail, Mic, Pencil, Plus, Sparkles, Square, Volume2 } from 'lucide-react';
import { useApp } from '../../controllers/AppController';
import { emailEvaluationReportApi } from '../../controllers/workspaceApiClient';
import { ExamSessionTopBar } from '../components/ExamSessionTopBar';
import { TestCommentsSection } from '../components/TestCommentsSection';
import type { AiEvaluationEnvelope, SpeakingAiEvaluation } from '../../models/ielts.types';
import { evaluateWithAi, type QueueProgressUpdate } from '../../controllers/evaluationApiClient';

export const SpeakingTestPage: React.FC = () => {
  const { testId } = useParams<{ testId: string }>();
  const {
    recordAttempt,
    speakingTests,
    isAuthenticated,
    isAdmin,
    openModuleEditor,
    openAuthModal,
    openLimitReachedNotice,
  } = useApp();
  const test = speakingTests.find((s) => s.id === testId) ?? speakingTests[0];

  const [part, setPart] = useState<1 | 2 | 3>(1);
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [selfBand, setSelfBand] = useState(7.0);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastAttemptId, setLastAttemptId] = useState<string | null>(null);
  const [emailSending, setEmailSending] = useState(false);
  const [emailReportMsg, setEmailReportMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [transcriptNote, setTranscriptNote] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiQueueState, setAiQueueState] = useState<QueueProgressUpdate | null>(null);
  const [aiEnvelope, setAiEnvelope] = useState<AiEvaluationEnvelope<SpeakingAiEvaluation> | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const isTestCompleted = savedNotice || aiEnvelope?.status === 'ok';

  useEffect(() => {
    setPart(1);
    setSavedNotice(false);
    setSaveError(null);
    setLastAttemptId(null);
    setEmailSending(false);
    setEmailReportMsg(null);
    setAiEnvelope(null);
    setElapsedSeconds(0);
  }, [test.id]);

  useEffect(() => {
    const iv = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(iv);
  }, []);

  const stopAllMedia = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
      setRecording(false);
    }
  };

  const speakText = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };

  const toggleRecording = async () => {
    setMicError(null);
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Audio recording is unavailable in this browser context. Use the model playback and notes below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setMicError('Microphone permission was declined or no microphone was detected.');
    }
  };

  return (
    <>
      <ExamSessionTopBar
        sticky
        title={test.title}
        exitTo="/ielts/speaking"
        secondsRemaining={elapsedSeconds}
        isUrgent={false}
        isTestActive={!isTestCompleted}
        onBeforeExit={stopAllMedia}
        rightActions={
          <>
            {([1, 2, 3] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPart(p)}
                className={`lb-btn ${part === p ? '' : 'lb-btn-light'}`}
                style={{ padding: '7px 14px', fontSize: '0.84rem' }}
              >
                Part {p}
              </button>
            ))}
            {isAdmin && (
              <>
                <button
                  type="button"
                  className="lb-icon-btn"
                  onClick={() => openModuleEditor('speaking', 'edit', test)}
                >
                  <Pencil size={14} /> Edit
                </button>
                <button
                  type="button"
                  className="lb-btn"
                  style={{ padding: '7px 12px', fontSize: '0.8rem' }}
                  onClick={() => openModuleEditor('speaking', 'create')}
                >
                  <Plus size={14} /> Add Speaking
                </button>
              </>
            )}
          </>
        }
      />

      <main className="lb-page" style={{ paddingTop: 28 }}>
        <div className="lb-container" style={{ maxWidth: 920 }}>
          <h1 className="lb-title">{test.title}</h1>
        <p style={{ color: 'var(--lb-muted)', marginBottom: 24 }}>Topic: {test.topic}</p>

        {/* Recorder Card */}
        <div className="lb-panel lb-theme-green" style={{ padding: 22, marginBottom: 24, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button type="button" className="lb-btn" onClick={toggleRecording}>
              {recording ? <Square size={15} /> : <Mic size={16} />}
              <span>{recording ? 'Stop Recording' : 'Record Your Answer'}</span>
            </button>
            {audioUrl && <audio controls src={audioUrl} style={{ height: 36 }} />}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 700 }}>
              Self-Rating Band: {selfBand.toFixed(1)}
              <input
                type="range"
                min={4.5}
                max={9.0}
                step={0.5}
                value={selfBand}
                onChange={(e) => setSelfBand(parseFloat(e.target.value))}
                style={{ marginLeft: 8, verticalAlign: 'middle' }}
              />
            </label>
            <button
              type="button"
              className="lb-icon-btn"
              onClick={async () => {
                if (!isAuthenticated) {
                  openAuthModal(
                    'register',
                    'Please create an account to submit your Speaking test and save your band score.',
                  );
                  return;
                }
                const saved = await recordAttempt({
                  skill: 'speaking',
                  testId: test.id,
                  title: test.title,
                  bandScore: selfBand,
                });
                if (!saved.ok) {
                  if (saved.limitReached) {
                    openLimitReachedNotice(saved.message);
                  } else {
                    setSaveError(saved.message || 'Could not save your Speaking score right now.');
                  }
                  return;
                }
                setSaveError(null);
                setSavedNotice(true);
              }}
            >
              Save Score
            </button>
          </div>
        </div>

        {/* Transcript / Notes for Experienced IELTS Speaking Examiner */}
        <div style={{ background: '#fff', border: '1px solid var(--lb-line)', borderRadius: 20, padding: 20, marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 8 }}>
            <strong style={{ color: 'var(--lb-ink)' }}>Spoken Response Transcript or Practice Notes (Part {part})</strong>
            <button
              type="button"
              className="lb-btn"
              style={{ padding: '8px 16px', fontSize: '0.84rem' }}
              disabled={aiLoading || !transcriptNote.trim()}
              onClick={async () => {
                if (!isAuthenticated) {
                  openAuthModal(
                    'register',
                    'Please create an account to submit your Speaking response for AI Examiner evaluation.',
                  );
                  return;
                }
                const submissionId = `att-${Date.now()}`;
                setAiLoading(true);
                setAiQueueState(null);
                const questions =
                  part === 1
                    ? test.part1Questions
                    : part === 2
                      ? [test.part2CueCard.topic, ...test.part2CueCard.bullets]
                      : test.part3Questions;
                const env = await evaluateWithAi<SpeakingAiEvaluation>(
                  'speaking',
                  {
                    testId: test.id,
                    topic: test.topic,
                    part,
                    questions,
                    responseText: transcriptNote,
                    noteOnAudio: audioUrl ? 'Candidate recorded browser audio clip alongside transcript.' : 'Text transcript evaluation.',
                  },
                  'evaluate',
                  { attemptId: submissionId, testId: test.id, onQueueUpdate: setAiQueueState },
                );
                setAiLoading(false);
                setAiQueueState(null);
                if (env.code === 'SUBMISSION_LIMIT_REACHED') {
                  openLimitReachedNotice(env.message);
                  return;
                }
                setAiEnvelope(env);
                if (env.status === 'ok' && env.evaluation) {
                  setSelfBand(env.evaluation.overallBand);
                  const saved = await recordAttempt({
                    id: submissionId,
                    skill: 'speaking',
                    testId: test.id,
                    title: `${test.title} (Part ${part})`,
                    bandScore: env.evaluation.overallBand,
                  });
                  if (!saved.ok) {
                    if (saved.limitReached) {
                      openLimitReachedNotice(saved.message);
                    } else {
                      setSaveError(saved.message || 'Could not save your Speaking attempt right now.');
                    }
                    return;
                  }
                  setSaveError(null);
                  setLastAttemptId(saved.id);
                  setSavedNotice(true);
                }
              }}
            >
              {aiLoading ? <Loader2 size={15} className="lb-spin" /> : <Sparkles size={15} />}
              <span>
                {aiLoading
                  ? aiQueueState?.status === 'queued'
                    ? `Queued (#${aiQueueState.queuePosition ?? 1})...`
                    : aiQueueState?.status === 'processing'
                      ? 'Worker Evaluating...'
                      : 'Examiner Evaluating...'
                  : 'Evaluate Speaking with AI Examiner'}
              </span>
            </button>
          </div>
          <textarea
            rows={4}
            value={transcriptNote}
            onChange={(e) => setTranscriptNote(e.target.value)}
            placeholder="Type or paste what you spoke for Part 1, 2, or 3 to get official Fluency, Lexical, Grammar & Band 8+ phrase upgrades..."
            style={{ width: '100%', padding: 12, borderRadius: 12, border: '1.5px solid #cbd5e1', lineHeight: 1.55 }}
          />

          {aiEnvelope && aiEnvelope.status !== 'ok' && (
            <p style={{ margin: '10px 0 0', padding: '10px 12px', borderRadius: 10, background: 'var(--lb-orange-wash)', fontSize: '0.84rem' }}>
              {aiEnvelope.message}
            </p>
          )}

          {aiEnvelope?.status === 'ok' && aiEnvelope.evaluation && (
            <div style={{ marginTop: 14, display: 'grid', gap: 12, fontSize: '0.87rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <strong style={{ fontSize: '1.25rem', color: 'var(--lb-green-accent)' }}>
                  AI Examiner Speaking Band: {aiEnvelope.evaluation.overallBand.toFixed(1)}
                </strong>
                {savedNotice && lastAttemptId && (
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
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
                {[
                  { label: 'Fluency & Coherence', val: aiEnvelope.evaluation.criteria.fluencyScore },
                  { label: 'Lexical Resource', val: aiEnvelope.evaluation.criteria.lexicalScore },
                  { label: 'Grammar Range', val: aiEnvelope.evaluation.criteria.grammarScore },
                  { label: 'Pronunciation', val: aiEnvelope.evaluation.criteria.pronunciationScore },
                ].map((c) => (
                  <div key={c.label} style={{ background: 'var(--lb-green-wash)', padding: 10, borderRadius: 10, textAlign: 'center' }}>
                    <strong style={{ display: 'block', color: 'var(--lb-green-accent)' }}>{c.val.toFixed(1)}</strong>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>{c.label}</span>
                  </div>
                ))}
              </div>
              <p style={{ margin: 0 }}>{aiEnvelope.evaluation.examinerSummary}</p>
              {aiEnvelope.evaluation.upgradedPhrases.length > 0 && (
                <div style={{ display: 'grid', gap: 6 }}>
                  <strong>Band 8+ Speaking Phrase Upgrades:</strong>
                  {aiEnvelope.evaluation.upgradedPhrases.map((u, i) => (
                    <div key={i} style={{ padding: 8, borderRadius: 8, background: 'var(--lb-surface)' }}>
                      “{u.original}” → <strong style={{ color: 'var(--lb-green-accent)' }}>“{u.band8Upgrade}”</strong> ({u.whyItHelps})
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {micError && (
          <p style={{ padding: 12, borderRadius: 12, background: 'var(--lb-orange-wash)', color: 'var(--lb-orange-accent)', fontSize: '0.88rem' }}>
            {micError}
          </p>
        )}
        {saveError && (
          <p role="alert" style={{ padding: 12, borderRadius: 12, background: 'var(--lb-red-wash)', color: 'var(--lb-red-accent)', fontSize: '0.88rem', fontWeight: 600 }}>
            {saveError}
          </p>
        )}
        {savedNotice && (
          <p style={{ padding: 12, borderRadius: 12, background: 'var(--lb-green-wash)', color: 'var(--lb-green-accent)', fontSize: '0.88rem', display: 'flex', gap: 8, alignItems: 'center' }}>
            <CheckCircle2 size={16} /> Speaking score ({selfBand.toFixed(1)}) saved to your Progress Dashboard.
          </p>
        )}

        {part === 1 && (
          <div style={{ background: '#fff', border: '1px solid var(--lb-line)', borderRadius: 22, padding: 24 }}>
            <h2 style={{ margin: '0 0 14px', color: 'var(--lb-ink)' }}>Part 1 — Introduction &amp; Interview (4–5 mins)</h2>
            <div style={{ display: 'grid', gap: 12 }}>
              {test.part1Questions.map((q, i) => (
                <div key={q} style={{ padding: 14, borderRadius: 12, background: 'var(--lb-surface)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <span><strong>Q{i + 1}.</strong> {q}</span>
                  <button type="button" className="lb-icon-btn" onClick={() => speakText(q)}>
                    <Volume2 size={14} /> Hear
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {part === 2 && (
          <div style={{ display: 'grid', gap: 20 }}>
            <div style={{ background: '#fff', border: '1.5px solid var(--lb-ink)', borderRadius: 22, padding: 26 }}>
              <h2 style={{ margin: '0 0 14px', color: 'var(--lb-ink)' }}>Part 2 — Cue Card</h2>
              <p style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--lb-ink)' }}>{test.part2CueCard.topic}</p>
              <p style={{ margin: '6px 0', color: 'var(--lb-muted)', fontSize: '0.9rem' }}>You should say:</p>
              <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>
                {test.part2CueCard.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {part === 3 && (
          <div style={{ background: '#fff', border: '1px solid var(--lb-line)', borderRadius: 22, padding: 24 }}>
            <h2 style={{ margin: '0 0 14px', color: 'var(--lb-ink)' }}>Part 3 — Two-Way Discussion (4–5 mins)</h2>
            <div style={{ display: 'grid', gap: 12 }}>
              {test.part3Questions.map((q, i) => (
                <div key={q} style={{ padding: 14, borderRadius: 12, background: 'var(--lb-surface)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <span><strong>Q{i + 1}.</strong> {q}</span>
                  <button type="button" className="lb-icon-btn" onClick={() => speakText(q)}>
                    <Volume2 size={14} /> Hear
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <TestCommentsSection skill="speaking" testId={test.id} />
        </div>
      </main>
    </>
  );
};
