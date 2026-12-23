import React, { useEffect, useRef, useState } from 'react';
import { FileUp, Loader2, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { useApp, type AnyModuleItem } from '../../controllers/AppController';
import { extractModuleFromPdfApi } from '../../controllers/workspaceApiClient';
import type {
  ListeningTest,
  ListeningTranscriptLine,
  QuestionItem,
  QuestionKind,
  ReadingTest,
  SkillType,
  SpeakingTest,
  WritingChartDatum,
  WritingPrompt,
} from '../../models/ielts.types';

interface QuestionDraft {
  id: number;
  kind: QuestionKind;
  prompt: string;
  optionsText: string;
  answer: string;
  explanation: string;
  categoryTag: string;
}

interface PartDraft {
  partNumber: number;
  title: string;
  subtitleOrContext: string;
  paragraphsText: string;
  audioUrl: string;
  transcript: ListeningTranscriptLine[];
  instructions: string;
  questions: QuestionDraft[];
}

function toQuestionDraft(q: QuestionItem): QuestionDraft {
  return {
    id: q.id,
    kind: q.kind,
    prompt: q.prompt,
    optionsText: q.options ? q.options.join('\n') : '',
    answer: Array.isArray(q.answer) ? q.answer.join(' | ') : q.answer,
    explanation: q.explanation || '',
    categoryTag: q.categoryTag || 'General',
  };
}

function toQuestionItem(draft: QuestionDraft, fallbackId: number): QuestionItem {
  const options = draft.optionsText
    .split('\n')
    .map((o) => o.trim())
    .filter(Boolean);
  const ansParts = draft.answer
    .split('|')
    .map((a) => a.trim())
    .filter(Boolean);

  return {
    id: draft.id || fallbackId,
    kind: draft.kind,
    prompt: draft.prompt.trim(),
    ...(options.length > 0 ? { options } : {}),
    answer: ansParts.length > 1 ? ansParts : ansParts[0] || '',
    explanation: draft.explanation.trim() || 'Refer to the passage/audio evidence.',
    categoryTag:
      draft.categoryTag.trim() ||
      (draft.kind === 'tfng'
        ? 'True / False / Not Given'
        : draft.kind === 'mcq'
          ? 'Multiple Choice'
          : draft.kind === 'matching'
            ? 'Matching Features'
            : 'Note Completion'),
  };
}

function makeDefaultQuestion(num: number): QuestionDraft {
  return {
    id: num,
    kind: 'tfng',
    prompt: '',
    optionsText: 'TRUE\nFALSE\nNOT GIVEN',
    answer: 'TRUE',
    explanation: '',
    categoryTag: 'True / False / Not Given',
  };
}

function makeDefaultPart(partNumber: number): PartDraft {
  return {
    partNumber,
    title: `Part ${partNumber}`,
    subtitleOrContext: partNumber === 1 ? 'Questions 1–4' : '',
    paragraphsText: '',
    audioUrl: '',
    transcript: [{ speaker: 'Speaker 1', text: '' }],
    instructions: 'Answer the questions carefully based on Part ' + partNumber + '.',
    questions: [makeDefaultQuestion(1)],
  };
}

const QuestionBuilderSection: React.FC<{
  questions: QuestionDraft[];
  onChange: (next: QuestionDraft[]) => void;
}> = ({ questions, onChange }) => {
  const updateQ = (idx: number, patch: Partial<QuestionDraft>) => {
    onChange(questions.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ fontSize: '0.84rem', color: 'var(--lb-ink)' }}>
          Questions ({questions.length})
        </strong>
        <button
          type="button"
          className="lb-icon-btn"
          onClick={() => onChange([...questions, makeDefaultQuestion(questions.length + 1)])}
        >
          <Plus size={13} /> Add Question
        </button>
      </div>

      {questions.map((q, idx) => (
        <div
          key={idx}
          style={{
            padding: 12,
            borderRadius: 12,
            border: '1px solid var(--lb-line)',
            background: '#fff',
            display: 'grid',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '0.82rem' }}>Q#{idx + 1}</strong>
            <select
              value={q.kind}
              onChange={(e) => {
                const k = e.target.value as QuestionKind;
                updateQ(idx, {
                  kind: k,
                  optionsText: k === 'tfng' ? 'TRUE\nFALSE\nNOT GIVEN' : k === 'gap' ? '' : q.optionsText,
                });
              }}
              style={{ padding: '5px 8px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '0.8rem' }}
            >
              <option value="tfng">True / False / Not Given</option>
              <option value="mcq">Multiple Choice</option>
              <option value="gap">Gap / Note Completion</option>
              <option value="matching">Matching Features</option>
            </select>
            <input
              type="text"
              value={q.answer}
              onChange={(e) => updateQ(idx, { answer: e.target.value })}
              placeholder="Answer (use | for alternatives)"
              style={{ flex: 1, minWidth: 150, padding: '6px 9px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '0.82rem' }}
            />
            {questions.length > 1 && (
              <button
                type="button"
                className="lb-icon-btn"
                onClick={() => onChange(questions.filter((_, i) => i !== idx))}
                aria-label="Remove question"
              >
                <Trash2 size={13} color="var(--lb-red)" />
              </button>
            )}
          </div>

          <input
            type="text"
            value={q.prompt}
            onChange={(e) => updateQ(idx, { prompt: e.target.value })}
            placeholder="Question prompt text..."
            style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '0.84rem' }}
          />

          {q.kind !== 'gap' && (
            <textarea
              rows={2}
              value={q.optionsText}
              onChange={(e) => updateQ(idx, { optionsText: e.target.value })}
              placeholder="Options (one per line, e.g. A) First choice)"
              style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '0.8rem' }}
            />
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8 }}>
            <input
              type="text"
              value={q.categoryTag}
              onChange={(e) => updateQ(idx, { categoryTag: e.target.value })}
              placeholder="Category tag"
              style={{ padding: '6px 9px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '0.8rem' }}
            />
            <input
              type="text"
              value={q.explanation}
              onChange={(e) => updateQ(idx, { explanation: e.target.value })}
              placeholder="Evidence explanation shown after submission"
              style={{ padding: '6px 9px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: '0.8rem' }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};

export const AdminModuleModal: React.FC = () => {
  const {
    isAdmin,
    authToken,
    moduleEditor,
    closeModuleEditor,
    createModuleItem,
    updateModuleItem,
  } = useApp();

  const [skill, setSkill] = useState<SkillType>('reading');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(20);

  // Reading & Listening shared metadata
  const [readingCategory, setReadingCategory] = useState<'Academic' | 'General Training' | 'Diagnostic'>('Academic');
  const [readingDifficulty, setReadingDifficulty] = useState<'Standard' | 'Challenging' | 'Quick Check'>('Standard');
  const [listeningCategory, setListeningCategory] = useState<'Academic & General' | 'Diagnostic'>('Academic & General');
  const [parts, setParts] = useState<PartDraft[]>([makeDefaultPart(1)]);

  // Writing metadata
  const [writingTaskType, setWritingTaskType] = useState<'Academic Task 1' | 'General Task 1' | 'Task 2 Essay'>('Task 2 Essay');
  const [minWords, setMinWords] = useState(250);
  const [writingPrompt, setWritingPrompt] = useState('');
  const [chartTitle, setChartTitle] = useState('');
  const [seriesALabel, setSeriesALabel] = useState('2020 (%)');
  const [seriesBLabel, setSeriesBLabel] = useState('2025 (%)');
  const [chartData, setChartData] = useState<WritingChartDatum[]>([]);
  const [modelAnswer, setModelAnswer] = useState('');
  const [takeawaysText, setTakeawaysText] = useState('');

  // Speaking metadata
  const [speakingTopic, setSpeakingTopic] = useState('');
  const [part1Text, setPart1Text] = useState('');
  const [cueTopic, setCueTopic] = useState('');
  const [cueBulletsText, setCueBulletsText] = useState('');
  const [part3Text, setPart3Text] = useState('');
  const [band9PhrasesText, setBand9PhrasesText] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pdfHint, setPdfHint] = useState('');
  const [pdfExtracting, setPdfExtracting] = useState(false);
  const [pdfBanner, setPdfBanner] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const applyItemToForm = (targetSkill: SkillType, item: AnyModuleItem) => {
    setTitle(item.title || '');
    if (targetSkill === 'reading') {
      const r = item as ReadingTest;
      setReadingCategory(r.category || 'Academic');
      setReadingDifficulty(r.difficulty || 'Standard');
      setDurationMinutes(r.durationMinutes || 60);
      setDescription(r.description || '');
      const mappedParts = (r.parts || []).map((p) => ({
        partNumber: p.partNumber,
        title: p.title,
        subtitleOrContext: p.passageTitle,
        paragraphsText: (p.paragraphs || []).join('\n\n'),
        audioUrl: '',
        transcript: [],
        instructions: p.groups?.[0]?.instructions || 'Answer all questions below.',
        questions: (p.groups || []).flatMap((g) => (g.items || []).map(toQuestionDraft)),
      }));
      setParts(mappedParts.length > 0 ? mappedParts : [makeDefaultPart(1)]);
    } else if (targetSkill === 'listening') {
      const l = item as ListeningTest;
      setListeningCategory(l.category || 'Academic & General');
      setDurationMinutes(l.durationMinutes || 30);
      setDescription(l.description || '');
      const mappedParts = (l.parts || []).map((p) => ({
        partNumber: p.partNumber,
        title: p.title,
        subtitleOrContext: p.context,
        paragraphsText: '',
        audioUrl: p.audioUrl || '',
        transcript: p.transcript?.length > 0 ? p.transcript : [{ speaker: 'Speaker 1', text: '' }],
        instructions: p.groups?.[0]?.instructions || 'Answer the questions while listening.',
        questions: (p.groups || []).flatMap((g) => (g.items || []).map(toQuestionDraft)),
      }));
      setParts(mappedParts.length > 0 ? mappedParts : [makeDefaultPart(1)]);
    } else if (targetSkill === 'writing') {
      const w = item as WritingPrompt;
      setWritingTaskType(w.taskType || 'Task 2 Essay');
      setDurationMinutes(w.durationMinutes || 40);
      setMinWords(w.minWords || 250);
      setWritingPrompt(w.prompt || '');
      setChartTitle(w.chartTitle || '');
      setSeriesALabel(w.chartSeriesLabels?.[0] || 'Series A (%)');
      setSeriesBLabel(w.chartSeriesLabels?.[1] || '');
      setChartData(w.chartData || []);
      setModelAnswer(w.modelAnswer || '');
      setTakeawaysText((w.keyTakeaways || []).join('\n'));
    } else if (targetSkill === 'speaking') {
      const s = item as SpeakingTest;
      setSpeakingTopic(s.topic || '');
      setPart1Text((s.part1Questions || []).join('\n'));
      setCueTopic(s.part2CueCard?.topic || '');
      setCueBulletsText((s.part2CueCard?.bullets || []).join('\n'));
      setPart3Text((s.part3Questions || []).join('\n'));
      setModelAnswer(s.modelPart2Answer || '');
      setBand9PhrasesText((s.band9Phrases || []).join('\n'));
    }
  };

  useEffect(() => {
    if (!moduleEditor.open) return;
    setErrorMsg(null);
    setPdfBanner(null);
    setPdfHint('');
    setSkill(moduleEditor.skill);

    const item = moduleEditor.item;
    if (moduleEditor.mode === 'edit' && item) {
      applyItemToForm(moduleEditor.skill, item);
      return;
    }

    // Reset blank defaults for Create mode
    setTitle('');
    setDescription('');
    setDurationMinutes(moduleEditor.skill === 'reading' ? 60 : moduleEditor.skill === 'listening' ? 30 : 40);
    setReadingCategory('Academic');
    setReadingDifficulty('Standard');
    setListeningCategory('Academic & General');
    setParts([makeDefaultPart(1)]);
    setWritingTaskType('Task 2 Essay');
    setMinWords(250);
    setWritingPrompt('');
    setChartTitle('');
    setSeriesALabel('2020 (%)');
    setSeriesBLabel('2025 (%)');
    setChartData([]);
    setModelAnswer('');
    setTakeawaysText('');
    setSpeakingTopic('');
    setPart1Text('');
    setCueTopic('');
    setCueBulletsText('');
    setPart3Text('');
    setBand9PhrasesText('');
  }, [moduleEditor]);

  const handlePdfSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !authToken) return;

    setPdfExtracting(true);
    setPdfBanner(null);
    setErrorMsg(null);

    const res = await extractModuleFromPdfApi(authToken, skill, file, pdfHint.trim());
    setPdfExtracting(false);

    if (res.status === 'ok' && res.extracted) {
      applyItemToForm(skill, res.extracted as AnyModuleItem);
      setPdfBanner({
        kind: 'ok',
        text: res.warning
          ? res.warning
          : `Extracted ${skill} fields from "${file.name}". Review or tweak below, then save.`,
      });
    } else {
      setPdfBanner({
        kind: 'error',
        text: res.message || 'Unable to extract IELTS content from this PDF.',
      });
    }
  };

  if (!moduleEditor.open || !isAdmin) return null;

  const updatePart = (idx: number, patch: Partial<PartDraft>) => {
    setParts((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);

    let payload: ReadingTest | ListeningTest | WritingPrompt | SpeakingTest;
    let nextQNum = 1;

    if (skill === 'reading') {
      const builtParts = parts.map((p, idx) => {
        const items = p.questions
          .filter((q) => q.prompt.trim())
          .map((q) => toQuestionItem(q, nextQNum++));
        return {
          partNumber: idx + 1,
          title: p.title.trim() || `Part ${idx + 1}`,
          subtitle: `Questions ${items[0]?.id ?? 1}–${items[items.length - 1]?.id ?? items.length}`,
          passageTitle: p.subtitleOrContext.trim() || `Passage ${idx + 1}`,
          paragraphs: p.paragraphsText
            .split(/\n\s*\n/)
            .map((para) => para.trim())
            .filter(Boolean),
          groups: [
            {
              id: `group-${idx + 1}-${Date.now()}`,
              title: `Questions ${items[0]?.id ?? 1}–${items[items.length - 1]?.id ?? items.length}`,
              instructions: p.instructions.trim() || 'Answer the questions below.',
              kind: items[0]?.kind || 'tfng',
              items,
            },
          ],
        };
      });

      if (builtParts.some((bp) => bp.paragraphs.length === 0 || bp.groups[0].items.length === 0)) {
        setSaving(false);
        setErrorMsg('Each Reading part needs at least one passage paragraph and one question.');
        return;
      }

      payload = {
        id: moduleEditor.mode === 'edit' && moduleEditor.item ? moduleEditor.item.id : '',
        title: title.trim(),
        category: readingCategory,
        durationMinutes,
        difficulty: readingDifficulty,
        description: description.trim() || 'Custom Reading practice module added by Admin.',
        parts: builtParts,
      };
    } else if (skill === 'listening') {
      const builtParts = parts.map((p, idx) => {
        const items = p.questions
          .filter((q) => q.prompt.trim())
          .map((q) => toQuestionItem(q, nextQNum++));
        return {
          partNumber: idx + 1,
          title: p.title.trim() || `Part ${idx + 1}`,
          context: p.subtitleOrContext.trim() || 'Listening segment.',
          ...(p.audioUrl.trim() ? { audioUrl: p.audioUrl.trim() } : {}),
          transcript: p.transcript.filter((line) => line.text.trim()),
          groups: [
            {
              id: `l-group-${idx + 1}-${Date.now()}`,
              title: `Questions ${items[0]?.id ?? 1}–${items[items.length - 1]?.id ?? items.length}`,
              instructions: p.instructions.trim() || 'Listen and answer.',
              kind: items[0]?.kind || 'gap',
              items,
            },
          ],
        };
      });

      if (builtParts.some((bp) => (bp.transcript.length === 0 && !bp.audioUrl) || bp.groups[0].items.length === 0)) {
        setSaving(false);
        setErrorMsg('Each Listening part needs an Audio URL or at least one transcript line, plus one question.');
        return;
      }

      payload = {
        id: moduleEditor.mode === 'edit' && moduleEditor.item ? moduleEditor.item.id : '',
        title: title.trim(),
        category: listeningCategory,
        durationMinutes,
        description: description.trim() || 'Listening practice module added by Admin.',
        parts: builtParts,
      };
    } else if (skill === 'writing') {
      payload = {
        id: moduleEditor.mode === 'edit' && moduleEditor.item ? moduleEditor.item.id : '',
        title: title.trim(),
        taskType: writingTaskType,
        durationMinutes,
        minWords,
        prompt: writingPrompt.trim(),
        ...(chartTitle.trim() && chartData.length > 0
          ? {
              chartTitle: chartTitle.trim(),
              chartSeriesLabels: seriesBLabel.trim()
                ? [seriesALabel.trim() || 'Series A', seriesBLabel.trim()]
                : [seriesALabel.trim() || 'Series A'],
              chartData,
            }
          : {}),
        modelAnswer: modelAnswer.trim(),
        keyTakeaways: takeawaysText
          .split('\n')
          .map((t) => t.trim())
          .filter(Boolean),
      };
    } else {
      payload = {
        id: moduleEditor.mode === 'edit' && moduleEditor.item ? moduleEditor.item.id : '',
        title: title.trim(),
        topic: speakingTopic.trim(),
        part1Questions: part1Text.split('\n').map((s) => s.trim()).filter(Boolean),
        part2CueCard: {
          topic: cueTopic.trim(),
          bullets: cueBulletsText.split('\n').map((s) => s.trim()).filter(Boolean),
        },
        part3Questions: part3Text.split('\n').map((s) => s.trim()).filter(Boolean),
        modelPart2Answer: modelAnswer.trim(),
        band9Phrases: band9PhrasesText.split('\n').map((s) => s.trim()).filter(Boolean),
      };
    }

    const res =
      moduleEditor.mode === 'edit' && moduleEditor.item
        ? await updateModuleItem(skill, moduleEditor.item.id, payload)
        : await createModuleItem(skill, payload);

    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Unable to save module.');
      return;
    }
    closeModuleEditor();
  };

  return (
    <div className="lb-modal-backdrop" onClick={closeModuleEditor}>
      <div
        className="lb-modal"
        style={{ maxWidth: 780, maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="lb-modal-close" onClick={closeModuleEditor} aria-label="Close">
          <X size={18} />
        </button>

        <p className="lb-eyebrow">Admin Content Studio</p>
        <h3 style={{ margin: '0 0 12px', color: 'var(--lb-ink)' }}>
          {moduleEditor.mode === 'edit' ? `Edit ${skill.toUpperCase()} Module` : 'Add New IELTS Module to Database'}
        </h3>

        {moduleEditor.mode === 'create' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            {(['reading', 'listening', 'writing', 'speaking'] as SkillType[]).map((s) => (
              <button
                key={s}
                type="button"
                className={`lb-btn ${skill === s ? '' : 'lb-btn-light'}`}
                style={{ padding: '7px 14px', fontSize: '0.82rem', textTransform: 'capitalize' }}
                onClick={() => {
                  setSkill(s);
                  setDurationMinutes(s === 'reading' ? 60 : s === 'listening' ? 30 : 40);
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* AI PDF Auto-Fill Box */}
        <div
          style={{
            padding: 14,
            borderRadius: 14,
            background: 'var(--lb-blue-wash)',
            border: '1px solid var(--lb-blue-tint)',
            marginBottom: 16,
            display: 'grid',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.88rem', color: 'var(--lb-ink)' }}>
                <Sparkles size={15} color="var(--lb-blue-accent)" /> Upload PDF &amp; Auto-Fill Fields with AI
              </strong>
              <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--lb-muted)' }}>
                Pick an IELTS {skill} PDF (max 8 MB) — AI extracts passages, scripts, questions, and answers straight into the fields below.
              </p>
            </div>
            <div>
              <input
                ref={pdfInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handlePdfSelect}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                className="lb-btn"
                style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                disabled={pdfExtracting}
                onClick={() => pdfInputRef.current?.click()}
              >
                {pdfExtracting ? <Loader2 size={14} className="lb-spin" /> : <FileUp size={14} />}
                <span>{pdfExtracting ? 'Extracting with AI...' : 'Upload PDF'}</span>
              </button>
            </div>
          </div>

          <input
            type="text"
            value={pdfHint}
            onChange={(e) => setPdfHint(e.target.value)}
            placeholder="Optional extraction note (e.g. Extract Passage 2 only, or Academic Task 1 chart)"
            style={{ padding: '7px 10px', borderRadius: 9, border: '1px solid #cbd5e1', background: '#fff', fontSize: '0.8rem' }}
          />

          {pdfBanner && (
            <div
              style={{
                padding: '8px 11px',
                borderRadius: 9,
                fontSize: '0.81rem',
                background: pdfBanner.kind === 'ok' ? 'var(--lb-green-wash)' : 'var(--lb-red-wash)',
                color: pdfBanner.kind === 'ok' ? 'var(--lb-green-accent)' : 'var(--lb-red-accent)',
              }}
            >
              {pdfBanner.text}
            </div>
          )}
        </div>

        <form onSubmit={handleSave} style={{ display: 'grid', gap: 14 }}>
          <label style={{ display: 'grid', gap: 5, fontSize: '0.84rem', fontWeight: 700 }}>
            Title
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`Enter ${skill} title...`}
              style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
            />
          </label>

          {(skill === 'reading' || skill === 'listening') && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
                <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                  Category
                  {skill === 'reading' ? (
                    <select
                      value={readingCategory}
                      onChange={(e) => setReadingCategory(e.target.value as 'Academic' | 'General Training' | 'Diagnostic')}
                      style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                    >
                      <option value="Academic">Academic</option>
                      <option value="General Training">General Training</option>
                      <option value="Diagnostic">Diagnostic</option>
                    </select>
                  ) : (
                    <select
                      value={listeningCategory}
                      onChange={(e) => setListeningCategory(e.target.value as 'Academic & General' | 'Diagnostic')}
                      style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                    >
                      <option value="Academic & General">Academic &amp; General</option>
                      <option value="Diagnostic">Diagnostic</option>
                    </select>
                  )}
                </label>

                {skill === 'reading' && (
                  <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                    Difficulty
                    <select
                      value={readingDifficulty}
                      onChange={(e) => setReadingDifficulty(e.target.value as 'Standard' | 'Challenging' | 'Quick Check')}
                      style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                    >
                      <option value="Standard">Standard</option>
                      <option value="Challenging">Challenging</option>
                      <option value="Quick Check">Quick Check</option>
                    </select>
                  </label>
                )}

                <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                  Duration (mins)
                  <input
                    type="number"
                    min={5}
                    max={90}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value) || 30)}
                    style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                  />
                </label>
              </div>

              <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                Summary Description
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short card overview..."
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.88rem', color: 'var(--lb-ink)' }}>
                  {skill === 'reading' ? `Reading Passages (${parts.length})` : `Listening Parts (${parts.length})`}
                </strong>
                <button
                  type="button"
                  className="lb-icon-btn"
                  onClick={() => setParts((prev) => [...prev, makeDefaultPart(prev.length + 1)])}
                >
                  <Plus size={14} /> Add Part
                </button>
              </div>

              {parts.map((part, pIdx) => (
                <div
                  key={pIdx}
                  style={{
                    padding: 14,
                    borderRadius: 14,
                    background: 'var(--lb-surface)',
                    border: '1px solid var(--lb-line)',
                    display: 'grid',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input
                      type="text"
                      value={part.title}
                      onChange={(e) => updatePart(pIdx, { title: e.target.value })}
                      placeholder={`Part ${pIdx + 1}`}
                      style={{ width: 130, padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                    <input
                      type="text"
                      value={part.subtitleOrContext}
                      onChange={(e) => updatePart(pIdx, { subtitleOrContext: e.target.value })}
                      placeholder={skill === 'reading' ? 'Passage Title' : 'Audio Context Summary'}
                      style={{ flex: 1, padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                    {parts.length > 1 && (
                      <button
                        type="button"
                        className="lb-icon-btn"
                        onClick={() => setParts((prev) => prev.filter((_, i) => i !== pIdx))}
                      >
                        <Trash2 size={14} color="var(--lb-red)" />
                      </button>
                    )}
                  </div>

                  {skill === 'reading' ? (
                    <textarea
                      rows={4}
                      value={part.paragraphsText}
                      onChange={(e) => updatePart(pIdx, { paragraphsText: e.target.value })}
                      placeholder="Paste reading passage paragraphs here (separate paragraphs with an empty blank line)..."
                      style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  ) : (
                    <>
                      <input
                        type="url"
                        value={part.audioUrl}
                        onChange={(e) => updatePart(pIdx, { audioUrl: e.target.value })}
                        placeholder="Optional Audio MP3/WAV URL (leave empty to use browser speech synthesis from script below)"
                        style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontSize: '0.82rem' }}
                      />
                      <div style={{ display: 'grid', gap: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>Transcript Lines</span>
                          <button
                            type="button"
                            className="lb-icon-btn"
                            onClick={() =>
                              updatePart(pIdx, {
                                transcript: [...part.transcript, { speaker: 'Speaker', text: '' }],
                              })
                            }
                          >
                            <Plus size={12} /> Add Line
                          </button>
                        </div>
                        {part.transcript.map((line, lIdx) => (
                          <div key={lIdx} style={{ display: 'flex', gap: 6 }}>
                            <input
                              type="text"
                              value={line.speaker}
                              onChange={(e) => {
                                const nextLines = part.transcript.map((ln, i) =>
                                  i === lIdx ? { ...ln, speaker: e.target.value } : ln,
                                );
                                updatePart(pIdx, { transcript: nextLines });
                              }}
                              placeholder="Speaker"
                              style={{ width: 110, padding: '6px 8px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontSize: '0.8rem' }}
                            />
                            <input
                              type="text"
                              value={line.text}
                              onChange={(e) => {
                                const nextLines = part.transcript.map((ln, i) =>
                                  i === lIdx ? { ...ln, text: e.target.value } : ln,
                                );
                                updatePart(pIdx, { transcript: nextLines });
                              }}
                              placeholder="Spoken line text..."
                              style={{ flex: 1, padding: '6px 8px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontSize: '0.8rem' }}
                            />
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  <input
                    type="text"
                    value={part.instructions}
                    onChange={(e) => updatePart(pIdx, { instructions: e.target.value })}
                    placeholder="Question Group Instructions (e.g. Write ONE WORD ONLY)"
                    style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontSize: '0.82rem' }}
                  />

                  <QuestionBuilderSection
                    questions={part.questions}
                    onChange={(nextQs) => updatePart(pIdx, { questions: nextQs })}
                  />
                </div>
              ))}
            </>
          )}

          {skill === 'writing' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
                <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                  Task Type
                  <select
                    value={writingTaskType}
                    onChange={(e) => {
                      const next = e.target.value as 'Academic Task 1' | 'General Task 1' | 'Task 2 Essay';
                      setWritingTaskType(next);
                      setMinWords(next.includes('Task 1') ? 150 : 250);
                      setDurationMinutes(next.includes('Task 1') ? 20 : 40);
                    }}
                    style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                  >
                    <option value="Academic Task 1">Academic Task 1</option>
                    <option value="General Task 1">General Task 1</option>
                    <option value="Task 2 Essay">Task 2 Essay</option>
                  </select>
                </label>

                <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                  Min Words
                  <input
                    type="number"
                    value={minWords}
                    onChange={(e) => setMinWords(Number(e.target.value) || 250)}
                    style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                  />
                </label>

                <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                  Duration (mins)
                  <input
                    type="number"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value) || 40)}
                    style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                  />
                </label>
              </div>

              <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                Task Prompt Question
                <textarea
                  rows={3}
                  required
                  value={writingPrompt}
                  onChange={(e) => setWritingPrompt(e.target.value)}
                  placeholder="Enter exact IELTS Writing prompt question..."
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>

              {writingTaskType === 'Academic Task 1' && (
                <div style={{ padding: 12, borderRadius: 12, background: 'var(--lb-surface)', display: 'grid', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.82rem' }}>Chart Data (Optional Bar Chart)</strong>
                    <button
                      type="button"
                      className="lb-icon-btn"
                      onClick={() => setChartData([...chartData, { label: `Category ${chartData.length + 1}`, seriesA: 25, seriesB: 45 }])}
                    >
                      <Plus size={12} /> Add Bar Row
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 8 }}>
                    <input
                      type="text"
                      value={chartTitle}
                      onChange={(e) => setChartTitle(e.target.value)}
                      placeholder="Chart title"
                      style={{ padding: '7px 9px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontSize: '0.8rem' }}
                    />
                    <input
                      type="text"
                      value={seriesALabel}
                      onChange={(e) => setSeriesALabel(e.target.value)}
                      placeholder="Series A label"
                      style={{ padding: '7px 9px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontSize: '0.8rem' }}
                    />
                    <input
                      type="text"
                      value={seriesBLabel}
                      onChange={(e) => setSeriesBLabel(e.target.value)}
                      placeholder="Series B label"
                      style={{ padding: '7px 9px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontSize: '0.8rem' }}
                    />
                  </div>
                  {chartData.map((row, rIdx) => (
                    <div key={rIdx} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <input
                        type="text"
                        value={row.label}
                        onChange={(e) =>
                          setChartData(chartData.map((d, i) => (i === rIdx ? { ...d, label: e.target.value } : d)))
                        }
                        placeholder="Label"
                        style={{ flex: 2, padding: '6px 8px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontSize: '0.8rem' }}
                      />
                      <input
                        type="number"
                        value={row.seriesA}
                        onChange={(e) =>
                          setChartData(chartData.map((d, i) => (i === rIdx ? { ...d, seriesA: Number(e.target.value) } : d)))
                        }
                        style={{ flex: 1, padding: '6px 8px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontSize: '0.8rem' }}
                      />
                      <input
                        type="number"
                        value={row.seriesB ?? 0}
                        onChange={(e) =>
                          setChartData(chartData.map((d, i) => (i === rIdx ? { ...d, seriesB: Number(e.target.value) } : d)))
                        }
                        style={{ flex: 1, padding: '6px 8px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontSize: '0.8rem' }}
                      />
                    </div>
                  ))}
                </div>
              )}

              <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                Band 9 Model Answer
                <textarea
                  rows={4}
                  value={modelAnswer}
                  onChange={(e) => setModelAnswer(e.target.value)}
                  placeholder="Optional reference Band 9 essay..."
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>

              <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                Key Takeaways (one per line)
                <textarea
                  rows={2}
                  value={takeawaysText}
                  onChange={(e) => setTakeawaysText(e.target.value)}
                  placeholder="Include a clear Overview paragraph..."
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>
            </>
          )}

          {skill === 'speaking' && (
            <>
              <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                Speaking Topic
                <input
                  type="text"
                  required
                  value={speakingTopic}
                  onChange={(e) => setSpeakingTopic(e.target.value)}
                  placeholder="e.g. Environment & Architecture"
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>

              <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                Part 1 Interview Questions (one per line)
                <textarea
                  rows={3}
                  value={part1Text}
                  onChange={(e) => setPart1Text(e.target.value)}
                  placeholder="Do you prefer living in a house or apartment?"
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>

              <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                Part 2 Cue Card Prompt
                <input
                  type="text"
                  required
                  value={cueTopic}
                  onChange={(e) => setCueTopic(e.target.value)}
                  placeholder="Describe an inspiring public building in your city."
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>

              <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                Part 2 Cue Card Bullets (one per line)
                <textarea
                  rows={3}
                  value={cueBulletsText}
                  onChange={(e) => setCueBulletsText(e.target.value)}
                  placeholder={'where it is located\nhow it is designed\nwhy you find it inspiring'}
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>

              <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                Part 3 Discussion Questions (one per line)
                <textarea
                  rows={3}
                  value={part3Text}
                  onChange={(e) => setPart3Text(e.target.value)}
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>

              <label style={{ display: 'grid', gap: 5, fontSize: '0.82rem', fontWeight: 700 }}>
                Band 9 Part 2 Sample Response &amp; Key Phrases
                <textarea
                  rows={3}
                  value={modelAnswer}
                  onChange={(e) => setModelAnswer(e.target.value)}
                  placeholder="Optional Band 9 model answer..."
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', marginBottom: 6 }}
                />
                <textarea
                  rows={2}
                  value={band9PhrasesText}
                  onChange={(e) => setBand9PhrasesText(e.target.value)}
                  placeholder="Band 9 collocations (one per line)"
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              </label>
            </>
          )}

          {errorMsg && (
            <p
              style={{
                margin: 0,
                padding: '9px 12px',
                borderRadius: 10,
                background: 'var(--lb-red-wash)',
                color: 'var(--lb-red-accent)',
                fontSize: '0.84rem',
              }}
            >
              {errorMsg}
            </p>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
            <button type="button" className="lb-btn lb-btn-light" onClick={closeModuleEditor}>
              Cancel
            </button>
            <button type="submit" className="lb-btn" disabled={saving}>
              {saving
                ? 'Saving...'
                : moduleEditor.mode === 'edit'
                  ? 'Save Changes'
                  : `Add ${skill.charAt(0).toUpperCase() + skill.slice(1)} Item`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
