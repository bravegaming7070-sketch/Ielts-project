export type SkillType = 'reading' | 'listening' | 'writing' | 'speaking';

export type QuestionKind = 'tfng' | 'mcq' | 'gap' | 'matching';

export interface QuestionItem {
  id: number;
  kind: QuestionKind;
  prompt: string;
  options?: string[];
  answer: string | string[];
  explanation: string;
  categoryTag: string;
}

export interface QuestionGroup {
  id: string;
  title: string;
  instructions: string;
  kind: QuestionKind;
  items: QuestionItem[];
}

export interface ReadingPart {
  partNumber: number;
  title: string;
  subtitle: string;
  passageTitle: string;
  paragraphs: string[];
  groups: QuestionGroup[];
}

export interface ReadingTest {
  id: string;
  title: string;
  category: 'Academic' | 'General Training' | 'Diagnostic';
  durationMinutes: number;
  difficulty: 'Standard' | 'Challenging' | 'Quick Check';
  description: string;
  isCustom?: boolean;
  parts: ReadingPart[];
}

export interface ListeningTranscriptLine {
  speaker: string;
  text: string;
}

export interface ListeningPart {
  partNumber: number;
  title: string;
  context: string;
  audioUrl?: string;
  transcript: ListeningTranscriptLine[];
  groups: QuestionGroup[];
}

export interface ListeningTest {
  id: string;
  title: string;
  category: 'Academic & General' | 'Diagnostic';
  durationMinutes: number;
  description: string;
  isCustom?: boolean;
  parts: ListeningPart[];
}

export interface WritingChartDatum {
  label: string;
  seriesA: number;
  seriesB?: number;
}

export interface WritingPrompt {
  id: string;
  title: string;
  taskType: 'Academic Task 1' | 'General Task 1' | 'Task 2 Essay';
  durationMinutes: number;
  minWords: number;
  prompt: string;
  chartTitle?: string;
  chartSeriesLabels?: [string, string?];
  chartData?: WritingChartDatum[];
  modelAnswer: string;
  keyTakeaways: string[];
  isCustom?: boolean;
}

export interface SpeakingTest {
  id: string;
  title: string;
  topic: string;
  part1Questions: string[];
  part2CueCard: {
    topic: string;
    bullets: string[];
  };
  part3Questions: string[];
  modelPart2Answer: string;
  band9Phrases: string[];
}

export interface FlashcardItem {
  id: string;
  term: string;
  definition: string;
  example?: string;
}

export interface FlashcardDeck {
  id: string;
  title: string;
  category: 'Your Saved Sets' | 'IELTS Core Vocabulary' | 'Topic Vocabulary' | 'Band 8+ Collocations';
  description: string;
  isUserCreated?: boolean;
  cards: FlashcardItem[];
}

export interface TestAttemptRecord {
  id: string;
  skill: SkillType;
  testId: string;
  title: string;
  rawScore?: number;
  totalQuestions?: number;
  bandScore: number;
  completedAt: string;
  categoryBreakdown?: Record<string, { correct: number; total: number }>;
  aiEvaluation?: unknown;
}

export interface LearnerProfile {
  name: string;
  email: string;
  canManage?: boolean;
  targetBand: number;
  isPro: boolean;
}

export interface SmtpPublicConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  hasPassword: boolean;
  fromEmail: string;
  fromName: string;
  source?: string;
}

export interface AiGrammarMistake {
  original: string;
  correction: string;
  explanation: string;
}

export interface AiVocabularyRepetition {
  word: string;
  count: number;
  alternatives: string[];
}

export interface WritingAiEvaluation {
  overallBand: number;
  criteria: {
    taskScore: number;
    taskReason: string;
    coherenceScore: number;
    coherenceReason: string;
    lexicalScore: number;
    lexicalReason: string;
    grammarScore: number;
    grammarReason: string;
  };
  vocabularyComplexity: string;
  grammarMistakes: AiGrammarMistake[];
  vocabularyRepetitions: AiVocabularyRepetition[];
  examinerSummary: string;
  strengths: string[];
  improvements: string[];
  improvedDraft: string;
  nextPracticeFocus: string;
}

export interface ObjectiveAiQuestionFeedback {
  questionId: number;
  userAnswer: string;
  correctAnswer: string;
  errorCategory: string;
  teacherNote: string;
}

export interface ObjectiveAiDiagnostic {
  examinerOverview: string;
  estimatedSkillCeiling: string;
  strengthPatterns: string[];
  trapPatterns: string[];
  questionFeedback: ObjectiveAiQuestionFeedback[];
  studyPlanSteps: string[];
}

export interface SpeakingAiEvaluation {
  overallBand: number;
  criteria: {
    fluencyScore: number;
    fluencyReason: string;
    lexicalScore: number;
    lexicalReason: string;
    grammarScore: number;
    grammarReason: string;
    pronunciationScore: number;
    pronunciationReason: string;
  };
  examinerSummary: string;
  strengths: string[];
  improvements: string[];
  upgradedPhrases: Array<{
    original: string;
    band8Upgrade: string;
    whyItHelps: string;
  }>;
  nextPracticeFocus: string;
}

export interface WritingToolAiResult {
  summary: string;
  revisedText: string;
  findings: Array<{
    original: string;
    improved: string;
    rule: string;
  }>;
  tips: string[];
}

export interface AiEvaluationEnvelope<T> {
  status: 'ok' | 'unconfigured' | 'error';
  code?: string;
  aiConfigured?: boolean;
  message?: string;
  evaluation?: T;
}

export interface AiHealthStatus {
  status: string;
  aiConfigured: boolean;
  ieltsStandards: {
    bandPrecision: number;
    strictExaminerMode: boolean;
    fewShotCalibrationEnabled: boolean;
  };
}
