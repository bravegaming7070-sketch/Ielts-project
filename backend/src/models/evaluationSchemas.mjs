import { SERVER_CONFIG } from '../config/envConfig.mjs';
import { getModuleGenerationParams, getSystemPromptForModule } from './ieltsPromptsModel.mjs';

export function roundToHalfBand(score) {
  const n = Number(score);
  if (!Number.isFinite(n)) return 0;
  const clamped = Math.max(0, Math.min(9, n));
  return Math.round(clamped * 2 + 1e-9) / 2;
}

export const WRITING_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    overallBand: { type: 'number', description: 'Official IELTS overall band (0.0 to 9.0 in 0.5 increments)' },
    criteria: {
      type: 'object',
      properties: {
        taskScore: { type: 'number' },
        taskReason: { type: 'string' },
        coherenceScore: { type: 'number' },
        coherenceReason: { type: 'string' },
        lexicalScore: { type: 'number' },
        lexicalReason: { type: 'string' },
        grammarScore: { type: 'number' },
        grammarReason: { type: 'string' },
      },
      required: [
        'taskScore',
        'taskReason',
        'coherenceScore',
        'coherenceReason',
        'lexicalScore',
        'lexicalReason',
        'grammarScore',
        'grammarReason',
      ],
    },
    vocabularyComplexity: {
      type: 'string',
      description: 'CEFR level & lexical complexity assessment, e.g. C1 (Upper-Advanced Academic)',
    },
    grammarMistakes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          original: { type: 'string' },
          correction: { type: 'string' },
          explanation: { type: 'string' },
        },
        required: ['original', 'correction', 'explanation'],
      },
    },
    vocabularyRepetitions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          word: { type: 'string' },
          count: { type: 'number' },
          alternatives: { type: 'array', items: { type: 'string' } },
        },
        required: ['word', 'count', 'alternatives'],
      },
    },
    examinerSummary: { type: 'string' },
    strengths: { type: 'array', items: { type: 'string' } },
    improvements: { type: 'array', items: { type: 'string' } },
    improvedDraft: {
      type: 'string',
      description: 'Rewritten/enhanced essay version improving naturalness or elevating to Band 8.5+',
    },
    nextPracticeFocus: { type: 'string' },
  },
  required: [
    'overallBand',
    'criteria',
    'vocabularyComplexity',
    'grammarMistakes',
    'vocabularyRepetitions',
    'examinerSummary',
    'strengths',
    'improvements',
    'improvedDraft',
    'nextPracticeFocus',
  ],
};

export const OBJECTIVE_DIAGNOSTIC_SCHEMA = {
  type: 'object',
  properties: {
    examinerOverview: { type: 'string', description: 'Senior teacher overall diagnosis of this attempt' },
    estimatedSkillCeiling: { type: 'string', description: 'Short diagnostic profile' },
    strengthPatterns: { type: 'array', items: { type: 'string' } },
    trapPatterns: { type: 'array', items: { type: 'string' } },
    questionFeedback: {
      type: 'array',
      description: 'Detailed examiner tutoring notes for missed, blank, or borderline answers',
      items: {
        type: 'object',
        properties: {
          questionId: { type: 'number' },
          userAnswer: { type: 'string' },
          correctAnswer: { type: 'string' },
          errorCategory: { type: 'string' },
          teacherNote: { type: 'string' },
        },
        required: ['questionId', 'userAnswer', 'correctAnswer', 'errorCategory', 'teacherNote'],
      },
    },
    studyPlanSteps: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'examinerOverview',
    'estimatedSkillCeiling',
    'strengthPatterns',
    'trapPatterns',
    'questionFeedback',
    'studyPlanSteps',
  ],
};

export const SPEAKING_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    overallBand: { type: 'number' },
    criteria: {
      type: 'object',
      properties: {
        fluencyScore: { type: 'number' },
        fluencyReason: { type: 'string' },
        lexicalScore: { type: 'number' },
        lexicalReason: { type: 'string' },
        grammarScore: { type: 'number' },
        grammarReason: { type: 'string' },
        pronunciationScore: { type: 'number' },
        pronunciationReason: { type: 'string' },
      },
      required: [
        'fluencyScore',
        'fluencyReason',
        'lexicalScore',
        'lexicalReason',
        'grammarScore',
        'grammarReason',
        'pronunciationScore',
        'pronunciationReason',
      ],
    },
    examinerSummary: { type: 'string' },
    strengths: { type: 'array', items: { type: 'string' } },
    improvements: { type: 'array', items: { type: 'string' } },
    upgradedPhrases: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          original: { type: 'string' },
          band8Upgrade: { type: 'string' },
          whyItHelps: { type: 'string' },
        },
        required: ['original', 'band8Upgrade', 'whyItHelps'],
      },
    },
    nextPracticeFocus: { type: 'string' },
  },
  required: [
    'overallBand',
    'criteria',
    'examinerSummary',
    'strengths',
    'improvements',
    'upgradedPhrases',
    'nextPracticeFocus',
  ],
};

export const WRITING_TOOL_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    revisedText: { type: 'string' },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          original: { type: 'string' },
          improved: { type: 'string' },
          rule: { type: 'string' },
        },
        required: ['original', 'improved', 'rule'],
      },
    },
    tips: { type: 'array', items: { type: 'string' } },
  },
  required: ['summary', 'revisedText', 'findings', 'tips'],
};

export function buildEvaluationRequestModel(body) {
  const { module, action = 'evaluate', payload = {} } = body;

  if (module === 'writing') {
    const taskType = payload.taskType || 'Task 2 Essay';
    const minWords = Number(payload.minWords) || (taskType.includes('Task 1') ? 150 : 250);
    const essay = String(payload.essay || '').trim();
    if (!essay) {
      throw new Error('Essay response text is required for evaluation.');
    }

    const chartNote = payload.chartSummary ? `\nVisual/Data Summary:\n${payload.chartSummary}` : '';
    const input = [
      `TASK TYPE: ${taskType}`,
      `MINIMUM WORD REQUIREMENT: ${minWords} words`,
      `CANDIDATE WORD COUNT: ${essay.split(/\s+/).filter(Boolean).length} words`,
      `PROMPT:\n${payload.prompt || 'General IELTS Writing Task'}`,
      chartNote,
      `CANDIDATE RESPONSE:\n${essay}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    return {
      systemInstruction: getSystemPromptForModule('writing', { taskType, action }),
      generationConfig: getModuleGenerationParams('writing', action),
      schema: WRITING_RESPONSE_SCHEMA,
      input,
      postProcess: (data) => {
        const c = data.criteria || {};
        const taskScore = roundToHalfBand(c.taskScore);
        const coherenceScore = roundToHalfBand(c.coherenceScore);
        const lexicalScore = roundToHalfBand(c.lexicalScore);
        const grammarScore = roundToHalfBand(c.grammarScore);
        const overallBand = roundToHalfBand((taskScore + coherenceScore + lexicalScore + grammarScore) / 4);
        return {
          ...data,
          overallBand,
          criteria: {
            ...c,
            taskScore,
            coherenceScore,
            lexicalScore,
            grammarScore,
          },
        };
      },
    };
  }

  if (module === 'reading' || module === 'listening') {
    const items = Array.isArray(payload.items) ? payload.items : [];
    if (items.length === 0) {
      throw new Error(`No question items provided for ${module} evaluation.`);
    }

    const missedOrBlank = items.filter((item) => !item.isCorrect);
    const focusItems = missedOrBlank.length > 0 ? missedOrBlank.slice(0, 20) : items.slice(0, 10);

    const contextBudget = SERVER_CONFIG.generation.freeTierMode ? 2800 : 4500;
    const passagesOrTranscript = Array.isArray(payload.contextBlocks)
      ? payload.contextBlocks
          .map((block) => `[${block.title}]\n${String(block.text || '').slice(0, contextBudget)}`)
          .join('\n\n')
      : '';

    const formattedItems = focusItems
      .map(
        (it) =>
          `Q${it.id} (${it.categoryTag || it.kind}): Prompt="${it.prompt}" | Candidate="${it.userAnswer || '(blank)'}" | Official Key="${it.correctAnswer}" | Correct=${Boolean(it.isCorrect)}`,
      )
      .join('\n');

    const input = [
      `TEST TITLE: ${payload.testTitle || `${module} Test`}`,
      `VARIANT / CATEGORY: ${payload.category || SERVER_CONFIG.ielts.defaultVariant}`,
      `OBJECTIVE SCORE: ${Number(payload.correctCount) || 0} / ${Number(payload.totalQuestions) || items.length} correct (Official Estimated Band: ${Number(payload.bandScore || 0).toFixed(1)})`,
      `ITEMS TO ANALYZE AS TEACHER (${missedOrBlank.length} missed/blank out of ${items.length}):\n${formattedItems}`,
      passagesOrTranscript ? `REFERENCE PASSAGE / TRANSCRIPT EXCERPTS:\n${passagesOrTranscript}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    return {
      systemInstruction: getSystemPromptForModule(module),
      generationConfig: getModuleGenerationParams(module, action),
      schema: OBJECTIVE_DIAGNOSTIC_SCHEMA,
      input,
      postProcess: (data) => data,
    };
  }

  if (module === 'speaking') {
    const responseText = String(payload.responseText || '').trim();
    if (!responseText) {
      throw new Error('Please enter or dictate your speaking response transcript/notes for AI examiner evaluation.');
    }

    const input = [
      `SPEAKING TEST TOPIC: ${payload.topic || 'General IELTS Speaking'}`,
      `PART FOCUS: Part ${payload.part || '1-3'}`,
      `PROMPT QUESTIONS:\n${Array.isArray(payload.questions) ? payload.questions.join('\n- ') : payload.cueCard || ''}`,
      `CANDIDATE SPOKEN TRANSCRIPT / NOTES:\n${responseText}`,
      payload.noteOnAudio ? `AUDIO NOTE: ${payload.noteOnAudio}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    return {
      systemInstruction: getSystemPromptForModule('speaking'),
      generationConfig: getModuleGenerationParams('speaking', action),
      schema: SPEAKING_RESPONSE_SCHEMA,
      input,
      postProcess: (data) => {
        const c = data.criteria || {};
        const fluencyScore = roundToHalfBand(c.fluencyScore);
        const lexicalScore = roundToHalfBand(c.lexicalScore);
        const grammarScore = roundToHalfBand(c.grammarScore);
        const pronunciationScore = roundToHalfBand(c.pronunciationScore);
        const overallBand = roundToHalfBand((fluencyScore + lexicalScore + grammarScore + pronunciationScore) / 4);
        return {
          ...data,
          overallBand,
          criteria: {
            ...c,
            fluencyScore,
            lexicalScore,
            grammarScore,
            pronunciationScore,
          },
        };
      },
    };
  }

  if (module === 'writing_tool') {
    const text = String(payload.text || '').trim();
    if (!text) throw new Error('Input text is required.');
    const input = [
      `TOOL MODE: ${action}`,
      payload.referencePrompt ? `SOURCE SENTENCE / PROMPT: ${payload.referencePrompt}` : '',
      `LEARNER TEXT:\n${text}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    return {
      systemInstruction: getSystemPromptForModule('writing_tool', { action }),
      generationConfig: getModuleGenerationParams('writing_tool', action),
      schema: WRITING_TOOL_SCHEMA,
      input,
      postProcess: (data) => data,
    };
  }

  throw new Error(`Unsupported IELTS evaluation module: "${module}"`);
}
