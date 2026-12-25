export function roundToHalfBand(score: number): number {
  const clamped = Math.max(0, Math.min(9, score));
  return Math.round(clamped * 2) / 2;
}

export function calculateOverallBand(
  listening: number,
  reading: number,
  writing: number,
  speaking: number,
): { unrounded: number; rounded: number; cefr: string } {
  const unrounded = (listening + reading + writing + speaking) / 4;
  const rounded = roundToHalfBand(unrounded);
  return {
    unrounded: Math.round(unrounded * 1000) / 1000,
    rounded,
    cefr: bandToCefr(rounded),
  };
}

export function bandToCefr(band: number): string {
  if (band >= 8.5) return 'C2 (Mastery)';
  if (band >= 7.0) return 'C1 (Operational Proficiency)';
  if (band >= 5.5) return 'B2 (Upper Intermediate)';
  if (band >= 4.0) return 'B1 (Intermediate)';
  return 'A2 / Foundation';
}

export const LISTENING_SCALE: Array<{ min: number; max: number; band: number }> = [
  { min: 39, max: 40, band: 9.0 },
  { min: 37, max: 38, band: 8.5 },
  { min: 35, max: 36, band: 8.0 },
  { min: 32, max: 34, band: 7.5 },
  { min: 30, max: 31, band: 7.0 },
  { min: 26, max: 29, band: 6.5 },
  { min: 23, max: 25, band: 6.0 },
  { min: 18, max: 22, band: 5.5 },
  { min: 16, max: 17, band: 5.0 },
  { min: 13, max: 15, band: 4.5 },
  { min: 11, max: 12, band: 4.0 },
  { min: 9, max: 10, band: 3.5 },
  { min: 7, max: 8, band: 3.0 },
  { min: 5, max: 6, band: 2.5 },
  { min: 3, max: 4, band: 2.0 },
  { min: 0, max: 2, band: 1.0 },
];

export const READING_ACADEMIC_SCALE: Array<{ min: number; max: number; band: number }> = [
  { min: 39, max: 40, band: 9.0 },
  { min: 37, max: 38, band: 8.5 },
  { min: 35, max: 36, band: 8.0 },
  { min: 33, max: 34, band: 7.5 },
  { min: 30, max: 32, band: 7.0 },
  { min: 27, max: 29, band: 6.5 },
  { min: 23, max: 26, band: 6.0 },
  { min: 19, max: 22, band: 5.5 },
  { min: 15, max: 18, band: 5.0 },
  { min: 13, max: 14, band: 4.5 },
  { min: 10, max: 12, band: 4.0 },
  { min: 8, max: 9, band: 3.5 },
  { min: 6, max: 7, band: 3.0 },
  { min: 4, max: 5, band: 2.5 },
  { min: 0, max: 3, band: 1.5 },
];

export const READING_GENERAL_SCALE: Array<{ min: number; max: number; band: number }> = [
  { min: 40, max: 40, band: 9.0 },
  { min: 39, max: 39, band: 8.5 },
  { min: 37, max: 38, band: 8.0 },
  { min: 36, max: 36, band: 7.5 },
  { min: 34, max: 35, band: 7.0 },
  { min: 32, max: 33, band: 6.5 },
  { min: 30, max: 31, band: 6.0 },
  { min: 27, max: 29, band: 5.5 },
  { min: 23, max: 26, band: 5.0 },
  { min: 19, max: 22, band: 4.5 },
  { min: 15, max: 18, band: 4.0 },
  { min: 12, max: 14, band: 3.5 },
  { min: 9, max: 11, band: 3.0 },
  { min: 6, max: 8, band: 2.5 },
  { min: 0, max: 5, band: 1.5 },
];

export function convertRawScoreToBand(
  rawScore: number,
  mode: 'listening' | 'reading-academic' | 'reading-general',
): number {
  const clamped = Math.max(0, Math.min(40, Math.round(rawScore)));
  const scale =
    mode === 'listening'
      ? LISTENING_SCALE
      : mode === 'reading-academic'
        ? READING_ACADEMIC_SCALE
        : READING_GENERAL_SCALE;
  const match = scale.find((row) => clamped >= row.min && clamped <= row.max);
  return match ? match.band : 1.0;
}

export function scalePartialScoreToBand(
  correct: number,
  total: number,
  mode: 'listening' | 'reading-academic' | 'reading-general',
): number {
  if (total <= 0) return 0;
  const normalized40 = Math.round((correct / total) * 40);
  return convertRawScoreToBand(normalized40, mode);
}

const COHESIVE_DEVICES = [
  'however',
  'furthermore',
  'moreover',
  'consequently',
  'nevertheless',
  'on the other hand',
  'in addition',
  'for instance',
  'for example',
  'as a result',
  'in conclusion',
  'therefore',
  'although',
  'whereas',
  'despite',
];

const ACADEMIC_VOCAB = [
  'significant',
  'substantial',
  'mitigate',
  'exacerbate',
  'fundamental',
  'consequence',
  'infrastructure',
  'productivity',
  'sustainable',
  'perspective',
  'demonstrate',
  'evident',
  'predominantly',
  'allocate',
  'implement',
  'crucial',
  'phenomenon',
  'disparity',
  'compelling',
  'beneficial',
];

export interface WritingEvaluationResult {
  overallBand: number;
  taskResponse: number;
  coherence: number;
  lexical: number;
  grammar: number;
  wordCount: number;
  paragraphCount: number;
  uniqueWordRatio: number;
  cohesiveMatches: string[];
  academicMatches: string[];
  strengths: string[];
  improvements: string[];
}

export function evaluateWritingResponse(text: string, minWords: number): WritingEvaluationResult {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0) : [];
  const paragraphCount = paragraphs.length;

  const lower = trimmed.toLowerCase();
  const normalizedWords = words.map((w) => w.toLowerCase().replace(/[^a-z']/g, '')).filter(Boolean);
  const uniqueWords = new Set(normalizedWords);
  const uniqueWordRatio = normalizedWords.length > 0 ? uniqueWords.size / normalizedWords.length : 0;

  const cohesiveMatches = COHESIVE_DEVICES.filter((d) => lower.includes(d));
  const academicMatches = ACADEMIC_VOCAB.filter((v) => lower.includes(v));
  const sentenceCount = trimmed ? trimmed.split(/[.!?]+/).filter((s) => s.trim().length > 2).length : 0;
  const avgSentenceLength = sentenceCount > 0 ? wordCount / sentenceCount : 0;

  // Heuristic band calculation (clearly presented as instant local rubric estimate)
  let taskResponse = 5.0;
  if (wordCount >= minWords) taskResponse += 1.5;
  else if (wordCount >= minWords * 0.7) taskResponse += 0.5;
  else if (wordCount < 50) taskResponse = 3.5;
  if (paragraphCount >= 3) taskResponse += 0.5;
  if (paragraphCount >= 4) taskResponse += 0.5;

  let coherence = 5.0 + Math.min(2.0, cohesiveMatches.length * 0.45);
  if (paragraphCount >= 3) coherence += 0.5;
  if (paragraphCount <= 1 && wordCount > 80) coherence -= 1.0;

  let lexical = 5.0 + Math.min(1.5, academicMatches.length * 0.35);
  if (uniqueWordRatio > 0.52 && wordCount > 80) lexical += 0.5;
  if (uniqueWordRatio > 0.6 && wordCount > 120) lexical += 0.5;

  let grammar = 5.0;
  if (avgSentenceLength >= 13 && avgSentenceLength <= 25) grammar += 1.5;
  else if (avgSentenceLength >= 9) grammar += 0.5;
  if (/[,;:]/.test(trimmed)) grammar += 0.5;
  if (/\b(which|although|whereas|because|while|whose)\b/i.test(trimmed)) grammar += 0.5;

  const clampBand = (n: number) => roundToHalfBand(Math.max(3.5, Math.min(8.5, n)));
  const tr = clampBand(taskResponse);
  const co = clampBand(coherence);
  const lx = clampBand(lexical);
  const gr = clampBand(grammar);
  const overallBand = roundToHalfBand((tr + co + lx + gr) / 4);

  const strengths: string[] = [];
  const improvements: string[] = [];

  if (wordCount >= minWords) {
    strengths.push(`Meets the recommended ${minWords}-word minimum (${wordCount} words).`);
  } else {
    improvements.push(`Add ${minWords - wordCount} more words to reach the ${minWords}-word target without losing focus.`);
  }

  if (paragraphCount >= 4) {
    strengths.push(`Clear multi-paragraph structure (${paragraphCount} paragraphs).`);
  } else {
    improvements.push('Organize ideas into 4 clear paragraphs (Introduction, Body 1, Body 2, Conclusion).');
  }

  if (cohesiveMatches.length >= 3) {
    strengths.push(`Uses natural cohesive transitions (${cohesiveMatches.slice(0, 4).join(', ')}).`);
  } else {
    improvements.push('Use varied linking phrases (e.g., "Furthermore", "Conversely", "Consequently") between ideas.');
  }

  if (academicMatches.length >= 3) {
    strengths.push(`Good academic vocabulary range (${academicMatches.slice(0, 4).join(', ')}).`);
  } else {
    improvements.push('Upgrade repeated general words with precise academic collocations and synonyms.');
  }

  if (avgSentenceLength < 11 && wordCount > 40) {
    improvements.push('Combine short simple sentences using relative clauses ("which", "whereas") to lift Grammatical Range.');
  } else if (avgSentenceLength > 28) {
    improvements.push('Break overly long sentences (>28 words avg) to preserve clarity.');
  }

  return {
    overallBand,
    taskResponse: tr,
    coherence: co,
    lexical: lx,
    grammar: gr,
    wordCount,
    paragraphCount,
    uniqueWordRatio: Math.round(uniqueWordRatio * 100),
    cohesiveMatches,
    academicMatches,
    strengths,
    improvements,
  };
}

export function isAnswerCorrect(
  item: { answer: string | string[] },
  userRaw: string | undefined,
): boolean {
  if (!userRaw) return false;
  const normalized = userRaw.trim().toLowerCase();
  if (!normalized) return false;
  const expected = Array.isArray(item.answer) ? item.answer : [item.answer];
  return expected.some((ans) => ans.trim().toLowerCase() === normalized);
}

export function getOptionValue(
  item: { kind: string; answer: string | string[] },
  opt: string,
  idx: number,
): string {
  if (item.kind === 'tfng') return opt;
  const expected = Array.isArray(item.answer) ? item.answer : [item.answer];
  const usesLetterKeys = expected.length > 0 && expected.every((a) => /^[A-Z]$/i.test(a.trim()));
  return usesLetterKeys ? String.fromCharCode(65 + idx) : opt;
}

export function formatOptionLabel(kind: string, opt: string): string {
  return kind === 'tfng' ? opt : opt.replace(/^[A-Z]\)\s*/, '');
}
