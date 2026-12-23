import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Calculator } from 'lucide-react';
import {
  LISTENING_SCALE,
  READING_ACADEMIC_SCALE,
  READING_GENERAL_SCALE,
  calculateOverallBand,
  convertRawScoreToBand,
  roundToHalfBand,
} from '../../models/bandScoringModel';

type CalcTab = 'overall' | 'listening' | 'reading' | 'writing' | 'speaking';

export const CalculatorsPage: React.FC = () => {
  const { type } = useParams<{ type?: string }>();
  const activeTab: CalcTab =
    type === 'listening' || type === 'reading' || type === 'writing' || type === 'speaking'
      ? type
      : 'overall';

  const [listeningBand, setListeningBand] = useState(7.0);
  const [readingBand, setReadingBand] = useState(6.5);
  const [writingBand, setWritingBand] = useState(6.5);
  const [speakingBand, setSpeakingBand] = useState(7.0);

  const [listeningRaw, setListeningRaw] = useState(30);
  const [readingRaw, setReadingRaw] = useState(30);
  const [readingMode, setReadingMode] = useState<'reading-academic' | 'reading-general'>('reading-academic');

  const [wTask, setWTask] = useState(7.0);
  const [wCoherence, setWCoherence] = useState(6.5);
  const [wLexical, setWLexical] = useState(7.0);
  const [wGrammar, setWGrammar] = useState(6.5);

  const [sFluency, setSFluency] = useState(7.0);
  const [sLexical, setSLexical] = useState(7.0);
  const [sGrammar, setSGrammar] = useState(6.5);
  const [sPronunciation, setSPronunciation] = useState(7.0);

  const overallResult = calculateOverallBand(listeningBand, readingBand, writingBand, speakingBand);
  const listeningConverted = convertRawScoreToBand(listeningRaw, 'listening');
  const readingConverted = convertRawScoreToBand(readingRaw, readingMode);

  const writingAvg = (wTask + wCoherence + wLexical + wGrammar) / 4;
  const writingRounded = roundToHalfBand(writingAvg);

  const speakingAvg = (sFluency + sLexical + sGrammar + sPronunciation) / 4;
  const speakingRounded = roundToHalfBand(speakingAvg);

  const tabs: Array<{ id: CalcTab; label: string }> = [
    { id: 'overall', label: 'Overall Band' },
    { id: 'listening', label: 'Listening' },
    { id: 'reading', label: 'Reading' },
    { id: 'writing', label: 'Writing' },
    { id: 'speaking', label: 'Speaking' },
  ];

  const activeScale =
    activeTab === 'listening'
      ? LISTENING_SCALE
      : readingMode === 'reading-academic'
        ? READING_ACADEMIC_SCALE
        : READING_GENERAL_SCALE;

  return (
    <main className="lb-page">
      <div className="lb-container" style={{ maxWidth: 940 }}>
        <div style={{ marginBottom: 28 }}>
          <p className="lb-eyebrow">Official Scoring Logic</p>
          <h1 className="lb-title">IELTS Band Score Calculators</h1>
          <p className="lb-lead">
            Exact IELTS rounding rules (.25 rounds up to .5; .75 rounds up to the next whole band) and official
            40-question raw score conversion tables.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 26 }}>
          {tabs.map((tab) => (
            <Link
              key={tab.id}
              to={`/calculators/${tab.id}`}
              style={{
                padding: '9px 18px',
                borderRadius: 999,
                textDecoration: 'none',
                fontWeight: 700,
                fontSize: '0.88rem',
                border: activeTab === tab.id ? '1px solid var(--lb-red)' : '1px solid var(--lb-line)',
                background: activeTab === tab.id ? 'var(--lb-red)' : '#fff',
                color: activeTab === tab.id ? '#fff' : 'var(--lb-ink)',
              }}
            >
              {tab.label}
            </Link>
          ))}
        </div>

        {activeTab === 'overall' && (
          <div className="lb-panel" style={{ padding: 32 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 28, alignItems: 'center' }}>
              <div style={{ display: 'grid', gap: 16 }}>
                {[
                  { label: 'Listening Score', value: listeningBand, set: setListeningBand },
                  { label: 'Reading Score', value: readingBand, set: setReadingBand },
                  { label: 'Writing Score', value: writingBand, set: setWritingBand },
                  { label: 'Speaking Score', value: speakingBand, set: setSpeakingBand },
                ].map((item) => (
                  <label key={item.label} style={{ display: 'grid', gap: 6, fontWeight: 700, fontSize: '0.9rem', color: 'var(--lb-ink)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>{item.label}</span>
                      <span style={{ color: 'var(--lb-red)' }}>{item.value.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={9}
                      step={0.5}
                      value={item.value}
                      onChange={(e) => item.set(parseFloat(e.target.value))}
                    />
                  </label>
                ))}
              </div>

              <div style={{ background: '#fff', borderRadius: 22, padding: 28, border: '1px solid var(--lb-line)', textAlign: 'center' }}>
                <Calculator size={28} color="var(--lb-red)" style={{ marginBottom: 8 }} />
                <div style={{ fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--lb-muted)' }}>
                  Overall IELTS Band Score
                </div>
                <div style={{ fontSize: '3.4rem', fontWeight: 800, color: 'var(--lb-ink)', lineHeight: 1.1, margin: '8px 0' }}>
                  {overallResult.rounded.toFixed(1)}
                </div>
                <div style={{ fontSize: '0.88rem', color: 'var(--lb-muted)', marginBottom: 12 }}>
                  ({listeningBand} + {readingBand} + {writingBand} + {speakingBand}) / 4 ={' '}
                  <strong>{overallResult.unrounded}</strong>
                </div>
                <span style={{ display: 'inline-block', padding: '5px 14px', borderRadius: 999, background: 'var(--lb-blue-wash)', color: 'var(--lb-blue-accent)', fontWeight: 700, fontSize: '0.82rem' }}>
                  CEFR Level: {overallResult.cefr}
                </span>
              </div>
            </div>
          </div>
        )}

        {(activeTab === 'listening' || activeTab === 'reading') && (
          <div style={{ display: 'grid', gap: 24 }}>
            <div className="lb-panel" style={{ padding: 32 }}>
              {activeTab === 'reading' && (
                <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
                  <button
                    type="button"
                    onClick={() => setReadingMode('reading-academic')}
                    className={`lb-btn ${readingMode === 'reading-academic' ? '' : 'lb-btn-light'}`}
                    style={{ padding: '8px 16px', fontSize: '0.84rem' }}
                  >
                    Academic Reading
                  </button>
                  <button
                    type="button"
                    onClick={() => setReadingMode('reading-general')}
                    className={`lb-btn ${readingMode === 'reading-general' ? '' : 'lb-btn-light'}`}
                    style={{ padding: '8px 16px', fontSize: '0.84rem' }}
                  >
                    General Training Reading
                  </button>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 28, alignItems: 'center' }}>
                <div style={{ display: 'grid', gap: 14 }}>
                  <label style={{ fontWeight: 700, color: 'var(--lb-ink)' }}>
                    Number of Correct Answers (0–40):{' '}
                    <span style={{ color: 'var(--lb-red)', fontSize: '1.15rem' }}>
                      {activeTab === 'listening' ? listeningRaw : readingRaw}
                    </span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    step={1}
                    value={activeTab === 'listening' ? listeningRaw : readingRaw}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (activeTab === 'listening') setListeningRaw(val);
                      else setReadingRaw(val);
                    }}
                  />
                  <input
                    type="number"
                    min={0}
                    max={40}
                    value={activeTab === 'listening' ? listeningRaw : readingRaw}
                    onChange={(e) => {
                      const val = Math.max(0, Math.min(40, Number(e.target.value) || 0));
                      if (activeTab === 'listening') setListeningRaw(val);
                      else setReadingRaw(val);
                    }}
                    style={{ width: 120, padding: '8px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                  />
                </div>

                <div style={{ background: '#fff', borderRadius: 22, padding: 26, border: '1px solid var(--lb-line)', textAlign: 'center' }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--lb-muted)' }}>
                    {activeTab === 'listening'
                      ? 'IELTS Listening Band'
                      : readingMode === 'reading-academic'
                        ? 'Academic Reading Band'
                        : 'General Reading Band'}
                  </div>
                  <div style={{ fontSize: '3.2rem', fontWeight: 800, color: 'var(--lb-ink)', margin: '6px 0' }}>
                    {(activeTab === 'listening' ? listeningConverted : readingConverted).toFixed(1)}
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--lb-muted)' }}>
                    Raw Score: {activeTab === 'listening' ? listeningRaw : readingRaw} / 40
                  </div>
                </div>
              </div>
            </div>

            <div style={{ background: '#fff', border: '1px solid var(--lb-line)', borderRadius: 20, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                <thead>
                  <tr style={{ background: 'var(--lb-surface)', textAlign: 'left' }}>
                    <th style={{ padding: '12px 18px' }}>Correct Answers (Raw Score)</th>
                    <th style={{ padding: '12px 18px' }}>IELTS Band Score</th>
                  </tr>
                </thead>
                <tbody>
                  {activeScale.map((row) => {
                    const currentRaw = activeTab === 'listening' ? listeningRaw : readingRaw;
                    const active = currentRaw >= row.min && currentRaw <= row.max;
                    return (
                      <tr
                        key={`${row.min}-${row.max}`}
                        style={{
                          borderTop: '1px solid var(--lb-line)',
                          background: active ? 'var(--lb-red-wash)' : '#fff',
                          fontWeight: active ? 800 : 400,
                        }}
                      >
                        <td style={{ padding: '10px 18px' }}>
                          {row.min === row.max ? row.min : `${row.min}–${row.max}`}
                        </td>
                        <td style={{ padding: '10px 18px', color: active ? 'var(--lb-red)' : 'inherit' }}>
                          {row.band.toFixed(1)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(activeTab === 'writing' || activeTab === 'speaking') && (
          <div className="lb-panel" style={{ padding: 32 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 28, alignItems: 'center' }}>
              <div style={{ display: 'grid', gap: 16 }}>
                {(activeTab === 'writing'
                  ? [
                      { label: 'Task Achievement / Response', value: wTask, set: setWTask },
                      { label: 'Coherence & Cohesion', value: wCoherence, set: setWCoherence },
                      { label: 'Lexical Resource', value: wLexical, set: setWLexical },
                      { label: 'Grammatical Range & Accuracy', value: wGrammar, set: setWGrammar },
                    ]
                  : [
                      { label: 'Fluency & Coherence', value: sFluency, set: setSFluency },
                      { label: 'Lexical Resource', value: sLexical, set: setSLexical },
                      { label: 'Grammatical Range & Accuracy', value: sGrammar, set: setSGrammar },
                      { label: 'Pronunciation', value: sPronunciation, set: setSPronunciation },
                    ]
                ).map((item) => (
                  <label key={item.label} style={{ display: 'grid', gap: 6, fontWeight: 700, fontSize: '0.9rem', color: 'var(--lb-ink)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>{item.label}</span>
                      <span style={{ color: 'var(--lb-red)' }}>{item.value.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={9}
                      step={0.5}
                      value={item.value}
                      onChange={(e) => item.set(parseFloat(e.target.value))}
                    />
                  </label>
                ))}
              </div>

              <div style={{ background: '#fff', borderRadius: 22, padding: 28, border: '1px solid var(--lb-line)', textAlign: 'center' }}>
                <div style={{ fontSize: '0.76rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--lb-muted)' }}>
                  {activeTab === 'writing' ? 'IELTS Writing Band' : 'IELTS Speaking Band'}
                </div>
                <div style={{ fontSize: '3.4rem', fontWeight: 800, color: 'var(--lb-ink)', margin: '8px 0' }}>
                  {(activeTab === 'writing' ? writingRounded : speakingRounded).toFixed(1)}
                </div>
                <div style={{ fontSize: '0.88rem', color: 'var(--lb-muted)' }}>
                  4-Criterion Average: {(activeTab === 'writing' ? writingAvg : speakingAvg).toFixed(2)}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
