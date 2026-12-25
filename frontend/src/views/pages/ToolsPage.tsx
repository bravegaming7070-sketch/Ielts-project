import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Loader2, Play, Sparkles, Volume2 } from 'lucide-react';
import { DICTATION_EXERCISES, TOOL_CATALOG } from '../../models/toolsCatalogModel';
import { useApp } from '../../controllers/AppController';
import type { AiEvaluationEnvelope, WritingToolAiResult } from '../../models/ielts.types';
import { evaluateWithAi } from '../../controllers/evaluationApiClient';
import { evaluateWritingResponse } from '../../models/bandScoringModel';

const INFORMAL_TO_ACADEMIC: Array<{ informal: RegExp; formal: string; tip: string }> = [
  { informal: /\ba lot of\b/i, formal: 'a substantial number of / considerable', tip: 'Replace "a lot of" with "considerable" or "a substantial amount of".' },
  { informal: /\bvery good\b/i, formal: 'highly effective / advantageous', tip: 'Replace "very good" with "highly effective" or "beneficial".' },
  { informal: /\bbig problem\b/i, formal: 'pressing challenge', tip: 'Replace "big problem" with "pressing challenge" or "significant issue".' },
  { informal: /\bthings\b/i, formal: 'factors / elements', tip: 'Specify "factors" or "aspects" instead of vague "things".' },
  { informal: /\bget better\b/i, formal: 'improve markedly', tip: 'Use "improve markedly" instead of "get better".' },
];

const PARAPHRASE_DRILLS = [
  {
    prompt: 'Nowadays, many people choose to work from home instead of commuting to an office.',
    model: 'In recent years, a growing proportion of the workforce has opted for remote employment rather than daily office commutes.',
    keyWords: ['growing proportion', 'opted for', 'remote employment', 'rather than'],
  },
  {
    prompt: 'Governments should spend more money on public trains and buses to cut pollution.',
    model: 'Public authorities ought to allocate greater funding toward mass transit infrastructure in order to curb urban emissions.',
    keyWords: ['allocate greater funding', 'mass transit', 'curb urban emissions'],
  },
];

export const ToolsPage: React.FC = () => {
  const { toolId } = useParams<{ toolId?: string }>();
  const { isAuthenticated, openAuthModal } = useApp();

  // Writing evaluator state
  const [essayInput, setEssayInput] = useState(
    'Rapid urbanization has placed considerable pressure on municipal transit networks. Furthermore, reliance on private vehicles exacerbates congestion and air quality challenges.\n\nTo mitigate these consequences, city planners should invest in reliable metro lines and protected cycle lanes. Consequently, commuters gain faster alternatives while emissions decline substantially.',
  );
  const [minTarget, setMinTarget] = useState(250);
  const evalResult = evaluateWritingResponse(essayInput, minTarget);
  const [aiEssayLoading, setAiEssayLoading] = useState(false);
  const [aiEssayEnv, setAiEssayEnv] = useState<AiEvaluationEnvelope<WritingToolAiResult> | null>(null);
  const [aiToolLoading, setAiToolLoading] = useState(false);
  const [aiToolEnv, setAiToolEnv] = useState<AiEvaluationEnvelope<WritingToolAiResult> | null>(null);

  // Grammar & Clarity state
  const [grammarText, setGrammarText] = useState(
    'A lot of cities face a big problem with traffic. Public buses can get better if councils fix things quickly and make transit very good for commuters.',
  );
  const grammarFindings = INFORMAL_TO_ACADEMIC.filter((rule) => rule.informal.test(grammarText));

  // Paraphrase lab state
  const [paraphraseIdx, setParaphraseIdx] = useState(0);
  const [paraphraseDraft, setParaphraseDraft] = useState('');
  const [showParaphraseModel, setShowParaphraseModel] = useState(false);

  // Dictation state
  const [dictIdx, setDictIdx] = useState(0);
  const [dictInput, setDictInput] = useState('');
  const [dictRate, setDictRate] = useState(1.0);
  const [dictChecked, setDictChecked] = useState(false);

  const activeDict = DICTATION_EXERCISES[dictIdx] ?? DICTATION_EXERCISES[0];

  const speak = (text: string, speed = 1.0) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = speed;
    window.speechSynthesis.speak(u);
  };

  if (!toolId) {
    return (
      <main className="lb-page">
        <div className="lb-container">
          <p className="lb-eyebrow">Complete Toolkit</p>
          <h1 className="lb-title">English &amp; IELTS Learning Tools</h1>
          <p className="lb-lead" style={{ maxWidth: 680, marginBottom: 32 }}>
            Interactive writing rubric diagnostics, academic phrasing upgrades, dictation drills, flashcards, and
            official band score calculators.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 18 }}>
            {TOOL_CATALOG.map((tool) => (
              <Link
                key={tool.id}
                to={tool.route}
                className={`lb-skill-card lb-theme-${tool.theme}`}
              >
                <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--lb-accent)', marginBottom: 8 }}>
                  {tool.group}
                </span>
                <h2 className="lb-card-title">{tool.title}</h2>
                <p className="lb-card-text">{tool.description}</p>
                <span className="lb-card-more">Open Tool <ArrowRight size={15} /></span>
              </Link>
            ))}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="lb-page">
      <div className="lb-container" style={{ maxWidth: 940 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 24 }}>
          {[
            { id: 'writing-evaluator', label: 'Writing Evaluator' },
            { id: 'grammar-improver', label: 'Grammar & Clarity' },
            { id: 'paraphrase-lab', label: 'Paraphrase Lab' },
            { id: 'dictation', label: 'Dictation & Shadowing' },
          ].map((t) => (
            <Link
              key={t.id}
              to={`/tools/${t.id}`}
              style={{
                padding: '8px 16px',
                borderRadius: 999,
                textDecoration: 'none',
                fontWeight: 700,
                fontSize: '0.86rem',
                border: toolId === t.id ? '1px solid var(--lb-red)' : '1px solid var(--lb-line)',
                background: toolId === t.id ? 'var(--lb-red)' : '#fff',
                color: toolId === t.id ? '#fff' : 'var(--lb-ink)',
              }}
            >
              {t.label}
            </Link>
          ))}
        </div>

        {toolId === 'writing-evaluator' && (
          <div style={{ display: 'grid', gap: 20 }}>
            <div>
              <p className="lb-eyebrow">Writing Diagnostics</p>
              <h1 className="lb-title">IELTS Writing Task 1 &amp; 2 Evaluator</h1>
            </div>
            <div className="lb-panel" style={{ padding: 24 }}>
              <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
                <button type="button" className={`lb-btn ${minTarget === 150 ? '' : 'lb-btn-light'}`} style={{ padding: '7px 14px', fontSize: '0.82rem' }} onClick={() => setMinTarget(150)}>
                  Task 1 (150+ words)
                </button>
                <button type="button" className={`lb-btn ${minTarget === 250 ? '' : 'lb-btn-light'}`} style={{ padding: '7px 14px', fontSize: '0.82rem' }} onClick={() => setMinTarget(250)}>
                  Task 2 (250+ words)
                </button>
              </div>
              <textarea
                rows={10}
                value={essayInput}
                onChange={(e) => setEssayInput(e.target.value)}
                style={{ width: '100%', padding: 14, borderRadius: 14, border: '1px solid #cbd5e1', background: '#fff' }}
              />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginTop: 18 }}>
                <div style={{ background: '#fff', padding: 14, borderRadius: 14 }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--lb-muted)' }}>Estimated Band</span>
                  <strong style={{ display: 'block', fontSize: '1.6rem', color: 'var(--lb-red)' }}>{evalResult.overallBand.toFixed(1)}</strong>
                </div>
                <div style={{ background: '#fff', padding: 14, borderRadius: 14 }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--lb-muted)' }}>Word Count</span>
                  <strong style={{ display: 'block', fontSize: '1.6rem', color: 'var(--lb-ink)' }}>{evalResult.wordCount}</strong>
                </div>
                <div style={{ background: '#fff', padding: 14, borderRadius: 14 }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--lb-muted)' }}>Cohesive Links</span>
                  <strong style={{ display: 'block', fontSize: '1.6rem', color: 'var(--lb-ink)' }}>{evalResult.cohesiveMatches.length}</strong>
                </div>
                <div style={{ background: '#fff', padding: 14, borderRadius: 14 }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--lb-muted)' }}>Lexical Variety</span>
                  <strong style={{ display: 'block', fontSize: '1.6rem', color: 'var(--lb-ink)' }}>{evalResult.uniqueWordRatio}%</strong>
                </div>
              </div>
              {evalResult.improvements.length > 0 && (
                <ul style={{ margin: '16px 0 0', paddingLeft: 20, fontSize: '0.9rem' }}>
                  {evalResult.improvements.map((imp) => (
                    <li key={imp} style={{ marginBottom: 4 }}>{imp}</li>
                  ))}
                </ul>
              )}

              <div style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button
                  type="button"
                  className="lb-btn"
                  disabled={aiEssayLoading || !essayInput.trim()}
                  onClick={async () => {
                    if (!isAuthenticated) {
                      openAuthModal('register', 'Please create an account to use the AI Writing Examiner.');
                      return;
                    }
                    setAiEssayLoading(true);
                    const env = await evaluateWithAi<WritingToolAiResult>(
                      'writing_tool',
                      {
                        referencePrompt:
                          minTarget === 150
                            ? 'IELTS Writing Task 1 (150+ words) diagnostic review'
                            : 'IELTS Writing Task 2 Essay (250+ words) diagnostic review',
                        text: essayInput,
                      },
                      'writing_evaluator',
                    );
                    setAiEssayEnv(env);
                    setAiEssayLoading(false);
                  }}
                >
                  {aiEssayLoading ? <Loader2 size={15} className="lb-spin" /> : <Sparkles size={15} />}
                  <span>{aiEssayLoading ? 'Examiner Analyzing...' : 'Run AI Examiner Deep Check'}</span>
                </button>
              </div>

              {aiEssayEnv && aiEssayEnv.status !== 'ok' && (
                <p style={{ margin: '12px 0 0', padding: '10px 12px', borderRadius: 10, background: 'var(--lb-orange-wash)', fontSize: '0.84rem' }}>
                  {aiEssayEnv.message}
                </p>
              )}

              {aiEssayEnv?.status === 'ok' && aiEssayEnv.evaluation && (
                <div style={{ marginTop: 14, padding: 16, borderRadius: 14, background: '#fff', border: '1px solid var(--lb-line)', fontSize: '0.88rem', display: 'grid', gap: 10 }}>
                  <strong>{aiEssayEnv.evaluation.summary}</strong>
                  {aiEssayEnv.evaluation.findings.length > 0 && (
                    <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }}>
                      {aiEssayEnv.evaluation.findings.map((f, i) => (
                        <li key={i}>
                          “{f.original}” → <strong>“{f.improved}”</strong> ({f.rule})
                        </li>
                      ))}
                    </ul>
                  )}
                  {aiEssayEnv.evaluation.revisedText && (
                    <div style={{ padding: 10, borderRadius: 10, background: 'var(--lb-green-wash)' }}>
                      <strong style={{ display: 'block', marginBottom: 4, color: 'var(--lb-green-accent)' }}>Upgraded Version:</strong>
                      <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{aiEssayEnv.evaluation.revisedText}</p>
                    </div>
                  )}
                  {aiEssayEnv.evaluation.tips.length > 0 && (
                    <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--lb-muted)' }}>
                      {aiEssayEnv.evaluation.tips.map((tip) => (
                        <li key={tip}>{tip}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {toolId === 'grammar-improver' && (
          <div style={{ display: 'grid', gap: 20 }}>
            <div>
              <p className="lb-eyebrow">Academic Register</p>
              <h1 className="lb-title">Grammar &amp; Academic Text Improver</h1>
            </div>
            <div className="lb-panel" style={{ padding: 24 }}>
              <textarea
                rows={7}
                value={grammarText}
                onChange={(e) => setGrammarText(e.target.value)}
                style={{ width: '100%', padding: 14, borderRadius: 14, border: '1px solid #cbd5e1', background: '#fff' }}
              />
              <div style={{ marginTop: 18, display: 'grid', gap: 10 }}>
                <strong style={{ color: 'var(--lb-ink)' }}>
                  Detected Informal Phrasing ({grammarFindings.length})
                </strong>
                {grammarFindings.length === 0 ? (
                  <p style={{ color: 'var(--lb-green-accent)', display: 'flex', gap: 8, alignItems: 'center', margin: 0 }}>
                    <CheckCircle2 size={16} /> Clean academic tone detected—no common informal phrases found.
                  </p>
                ) : (
                  grammarFindings.map((f) => (
                    <div key={f.tip} style={{ padding: 12, borderRadius: 12, background: '#fff', border: '1px solid var(--lb-line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ fontWeight: 700, color: 'var(--lb-ink)', fontSize: '0.9rem' }}>{f.tip}</div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--lb-muted)' }}>Suggested: {f.formal}</div>
                      </div>
                      <button
                        type="button"
                        className="lb-icon-btn"
                        onClick={() =>
                          setGrammarText((txt) =>
                            txt.replace(new RegExp(f.informal.source, 'gi'), f.formal.split('/')[0].trim()),
                          )
                        }
                      >
                        <Sparkles size={14} /> Apply Upgrade
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div style={{ marginTop: 16 }}>
                <button
                  type="button"
                  className="lb-btn"
                  disabled={aiToolLoading || !grammarText.trim()}
                  onClick={async () => {
                    if (!isAuthenticated) {
                      openAuthModal('register', 'Please create an account to access the AI Grammar & Register Polish.');
                      return;
                    }
                    setAiToolLoading(true);
                    const res = await evaluateWithAi<WritingToolAiResult>('writing_tool', { text: grammarText }, 'grammar_improver');
                    setAiToolEnv(res);
                    setAiToolLoading(false);
                  }}
                >
                  {aiToolLoading ? <Loader2 size={15} className="lb-spin" /> : <Sparkles size={15} />}
                  <span>{aiToolLoading ? 'Polishing...' : 'AI IELTS Grammar & Register Polish'}</span>
                </button>
              </div>
              {aiToolEnv && aiToolEnv.status !== 'ok' && (
                <p style={{ margin: '10px 0 0', padding: '10px 12px', borderRadius: 10, background: 'var(--lb-orange-wash)', fontSize: '0.84rem' }}>
                  {aiToolEnv.message}
                </p>
              )}
              {aiToolEnv?.status === 'ok' && aiToolEnv.evaluation && (
                <div style={{ marginTop: 14, padding: 14, borderRadius: 14, background: '#fff', border: '1px solid var(--lb-line)', fontSize: '0.87rem', display: 'grid', gap: 8 }}>
                  <strong>{aiToolEnv.evaluation.summary}</strong>
                  <div style={{ padding: 10, borderRadius: 10, background: 'var(--lb-green-wash)' }}>
                    <strong>Academic Revision:</strong> {aiToolEnv.evaluation.revisedText}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {toolId === 'paraphrase-lab' && (
          <div style={{ display: 'grid', gap: 20 }}>
            <div>
              <p className="lb-eyebrow">Task 2 Opening Drills</p>
              <h1 className="lb-title">Academic Paraphrase Lab</h1>
            </div>
            <div className="lb-panel" style={{ padding: 26 }}>
              <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                {PARAPHRASE_DRILLS.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={`lb-btn ${paraphraseIdx === idx ? '' : 'lb-btn-light'}`}
                    style={{ padding: '7px 14px', fontSize: '0.82rem' }}
                    onClick={() => {
                      setParaphraseIdx(idx);
                      setParaphraseDraft('');
                      setShowParaphraseModel(false);
                    }}
                  >
                    Prompt {idx + 1}
                  </button>
                ))}
              </div>
              <div style={{ padding: 16, background: '#fff', borderRadius: 14, marginBottom: 16 }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--lb-muted)', textTransform: 'uppercase' }}>Original Task Prompt</span>
                <p style={{ margin: '6px 0 0', fontWeight: 700, color: 'var(--lb-ink)' }}>
                  {PARAPHRASE_DRILLS[paraphraseIdx].prompt}
                </p>
              </div>
              <textarea
                rows={4}
                value={paraphraseDraft}
                onChange={(e) => setParaphraseDraft(e.target.value)}
                placeholder="Write your paraphrased version without copying key phrases..."
                style={{ width: '100%', padding: 14, borderRadius: 14, border: '1px solid #cbd5e1', background: '#fff', marginBottom: 12 }}
              />
              <button type="button" className="lb-btn" onClick={() => setShowParaphraseModel((v) => !v)}>
                {showParaphraseModel ? 'Hide Band 8+ Sample' : 'Compare with Band 8+ Paraphrase'}
              </button>
              {showParaphraseModel && (
                <div style={{ marginTop: 16, padding: 16, background: '#fff', borderRadius: 14, border: '1px solid var(--lb-blue-tint)' }}>
                  <strong style={{ display: 'block', color: 'var(--lb-blue-accent)', marginBottom: 6 }}>Band 8+ Model Paraphrase</strong>
                  <p style={{ margin: '0 0 10px' }}>{PARAPHRASE_DRILLS[paraphraseIdx].model}</p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {PARAPHRASE_DRILLS[paraphraseIdx].keyWords.map((k) => (
                      <span key={k} style={{ fontSize: '0.78rem', fontWeight: 700, padding: '4px 10px', borderRadius: 999, background: 'var(--lb-blue-wash)', color: 'var(--lb-blue-accent)' }}>
                        {k}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {toolId === 'dictation' && (
          <div style={{ display: 'grid', gap: 20 }}>
            <div>
              <p className="lb-eyebrow">Listening Precision</p>
              <h1 className="lb-title">Dictation &amp; Shadowing Studio</h1>
            </div>
            <div className="lb-panel" style={{ padding: 26 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
                {DICTATION_EXERCISES.map((ex, i) => (
                  <button
                    key={ex.id}
                    type="button"
                    className={`lb-btn ${dictIdx === i ? '' : 'lb-btn-light'}`}
                    style={{ padding: '7px 14px', fontSize: '0.82rem' }}
                    onClick={() => {
                      setDictIdx(i);
                      setDictInput('');
                      setDictChecked(false);
                    }}
                  >
                    {ex.title} ({ex.level})
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 16 }}>
                <button type="button" className="lb-btn" onClick={() => speak(activeDict.text, dictRate)}>
                  <Play size={15} /> Play Spoken Clip
                </button>
                <Volume2 size={16} color="var(--lb-muted)" />
                {[0.85, 1.0, 1.15].map((r) => (
                  <button
                    key={r}
                    type="button"
                    className="lb-icon-btn"
                    style={dictRate === r ? { background: 'var(--lb-ink)', color: '#fff' } : undefined}
                    onClick={() => setDictRate(r)}
                  >
                    {r}x
                  </button>
                ))}
              </div>

              <textarea
                rows={4}
                value={dictInput}
                onChange={(e) => setDictInput(e.target.value)}
                placeholder="Type exactly what you hear..."
                style={{ width: '100%', padding: 14, borderRadius: 14, border: '1px solid #cbd5e1', background: '#fff', marginBottom: 12 }}
              />
              <button type="button" className="lb-btn" onClick={() => setDictChecked(true)}>
                Check Accuracy
              </button>

              {dictChecked && (() => {
                const expectedWords = activeDict.text.replace(/[.,!?]/g, '').toLowerCase().split(/\s+/);
                const actualWords = dictInput.replace(/[.,!?]/g, '').toLowerCase().trim().split(/\s+/).filter(Boolean);
                const matches = expectedWords.filter((w, idx) => actualWords[idx] === w).length;
                const pct = Math.round((matches / expectedWords.length) * 100);
                return (
                  <div style={{ marginTop: 16, padding: 16, borderRadius: 14, background: '#fff', border: '1px solid var(--lb-line)' }}>
                    <strong style={{ color: 'var(--lb-ink)' }}>Word Accuracy: {pct}% ({matches}/{expectedWords.length})</strong>
                    <p style={{ margin: '8px 0 0', color: 'var(--lb-text)' }}>
                      <strong>Target Sentence:</strong> {activeDict.text}
                    </p>
                  </div>
                );
              })()}
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
