function buildReadingExtractSpec() {
  return {
    systemInstruction: `You are an expert IELTS Academic & General Training curriculum editor and data extractor.
Carefully read the attached PDF document and extract its IELTS Reading passage(s) and questions into the requested JSON schema.
RULES:
- Preserve paragraph breaks cleanly inside paragraphs[].
- Assign sequential question IDs (1, 2, 3...) across all parts.
- Map question types cleanly to:
  * "tfng" for TRUE/FALSE/NOT GIVEN or YES/NO/NOT GIVEN (include exact 3 options)
  * "mcq" for Multiple Choice (include options like "A) ...", "B) ...", "C) ...")
  * "gap" for Summary / Note / Table / Sentence Completion (options empty [])
  * "matching" for Matching Headings / Features / People (include options array)
- Keep "explanation" concise (1 short sentence under 15 words) and avoid redundant whitespace so full multi-passage PDFs fit cleanly inside JSON output.
- If the PDF contains an answer key section, use those exact answers. If no answer key is included in the PDF, carefully deduce the exact evidence-based IELTS answers.`,
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        category: { type: 'string', description: 'Academic | General Training | Diagnostic' },
        difficulty: { type: 'string', description: 'Standard | Challenging | Quick Check' },
        durationMinutes: { type: 'number' },
        description: { type: 'string' },
        parts: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              partNumber: { type: 'number' },
              title: { type: 'string' },
              passageTitle: { type: 'string' },
              paragraphs: { type: 'array', items: { type: 'string' } },
              instructions: { type: 'string' },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'number' },
                    kind: { type: 'string', description: 'tfng | mcq | gap | matching' },
                    prompt: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' } },
                    answer: { type: 'string', description: 'Correct answer; separate alternatives with |' },
                    explanation: { type: 'string' },
                    categoryTag: { type: 'string' },
                  },
                  required: ['id', 'kind', 'prompt', 'answer', 'explanation', 'categoryTag'],
                },
              },
            },
            required: ['partNumber', 'title', 'passageTitle', 'paragraphs', 'instructions', 'questions'],
          },
        },
      },
      required: ['title', 'category', 'difficulty', 'durationMinutes', 'description', 'parts'],
    },
    normalize: (data) => {
      const cat = ['Academic', 'General Training', 'Diagnostic'].includes(data.category)
        ? data.category
        : 'Academic';
      const diff = ['Standard', 'Challenging', 'Quick Check'].includes(data.difficulty)
        ? data.difficulty
        : 'Standard';
      let qCounter = 1;
      const parts = (Array.isArray(data.parts) ? data.parts : []).map((p, idx) => {
        const items = (Array.isArray(p.questions) ? p.questions : []).map((q) => {
          const kind = ['tfng', 'mcq', 'gap', 'matching'].includes(q.kind) ? q.kind : 'gap';
          const ansParts = String(q.answer || '')
            .split('|')
            .map((a) => a.trim())
            .filter(Boolean);
          return {
            id: qCounter++,
            kind,
            prompt: String(q.prompt || '').trim(),
            ...(Array.isArray(q.options) && q.options.length > 0 ? { options: q.options } : {}),
            answer: ansParts.length > 1 ? ansParts : ansParts[0] || '',
            explanation: String(q.explanation || 'Refer to passage evidence.'),
            categoryTag: String(q.categoryTag || kind.toUpperCase()),
          };
        });
        return {
          partNumber: idx + 1,
          title: String(p.title || `Part ${idx + 1}`),
          subtitle: `Questions ${items[0]?.id ?? 1}–${items[items.length - 1]?.id ?? items.length}`,
          passageTitle: String(p.passageTitle || `Passage ${idx + 1}`),
          paragraphs: Array.isArray(p.paragraphs) ? p.paragraphs.filter(Boolean) : [],
          groups: [
            {
              id: `pdf-r-g${idx + 1}-${Date.now()}`,
              title: `Questions ${items[0]?.id ?? 1}–${items[items.length - 1]?.id ?? items.length}`,
              instructions: String(p.instructions || 'Answer the questions based on the passage.'),
              kind: items[0]?.kind || 'tfng',
              items,
            },
          ],
        };
      });

      return {
        id: '',
        title: String(data.title || 'Extracted Reading Test'),
        category: cat,
        durationMinutes: Number(data.durationMinutes) || 60,
        difficulty: diff,
        description: String(data.description || 'Extracted from PDF document.'),
        parts,
      };
    },
  };
}

function buildListeningExtractSpec() {
  return {
    systemInstruction: `You are an expert IELTS Listening editor and structured data extractor.
Read the attached PDF document and extract IELTS Listening script(s) and questions cleanly.
RULES:
- Split audio scripts into structured dialogue lines { speaker, text } in transcript[].
- Map question types cleanly to "gap" | "mcq" | "tfng" | "matching".
- Keep "explanation" concise (under 15 words) so full 4-part transcripts and questions fit cleanly inside JSON output.
- Use any answer keys present in the PDF, or derive accurate evidence-based answers from the transcript lines.`,
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        category: { type: 'string', description: 'Academic & General | Diagnostic' },
        durationMinutes: { type: 'number' },
        description: { type: 'string' },
        parts: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              partNumber: { type: 'number' },
              title: { type: 'string' },
              context: { type: 'string' },
              transcript: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    speaker: { type: 'string' },
                    text: { type: 'string' },
                  },
                  required: ['speaker', 'text'],
                },
              },
              instructions: { type: 'string' },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'number' },
                    kind: { type: 'string' },
                    prompt: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' } },
                    answer: { type: 'string' },
                    explanation: { type: 'string' },
                    categoryTag: { type: 'string' },
                  },
                  required: ['id', 'kind', 'prompt', 'answer', 'explanation', 'categoryTag'],
                },
              },
            },
            required: ['partNumber', 'title', 'context', 'transcript', 'instructions', 'questions'],
          },
        },
      },
      required: ['title', 'category', 'durationMinutes', 'description', 'parts'],
    },
    normalize: (data) => {
      const cat = data.category === 'Diagnostic' ? 'Diagnostic' : 'Academic & General';
      let qCounter = 1;
      const parts = (Array.isArray(data.parts) ? data.parts : []).map((p, idx) => {
        const items = (Array.isArray(p.questions) ? p.questions : []).map((q) => {
          const kind = ['tfng', 'mcq', 'gap', 'matching'].includes(q.kind) ? q.kind : 'gap';
          const ansParts = String(q.answer || '')
            .split('|')
            .map((a) => a.trim())
            .filter(Boolean);
          return {
            id: qCounter++,
            kind,
            prompt: String(q.prompt || '').trim(),
            ...(Array.isArray(q.options) && q.options.length > 0 ? { options: q.options } : {}),
            answer: ansParts.length > 1 ? ansParts : ansParts[0] || '',
            explanation: String(q.explanation || 'Refer to audio transcript.'),
            categoryTag: String(q.categoryTag || 'Note Completion'),
          };
        });
        return {
          partNumber: idx + 1,
          title: String(p.title || `Part ${idx + 1}`),
          context: String(p.context || 'Listening extract from PDF.'),
          transcript: Array.isArray(p.transcript) && p.transcript.length > 0
            ? p.transcript
            : [{ speaker: 'Speaker', text: '' }],
          groups: [
            {
              id: `pdf-l-g${idx + 1}-${Date.now()}`,
              title: `Questions ${items[0]?.id ?? 1}–${items[items.length - 1]?.id ?? items.length}`,
              instructions: String(p.instructions || 'Listen and answer.'),
              kind: items[0]?.kind || 'gap',
              items,
            },
          ],
        };
      });

      return {
        id: '',
        title: String(data.title || 'Extracted Listening Test'),
        category: cat,
        durationMinutes: Number(data.durationMinutes) || 30,
        description: String(data.description || 'Extracted from PDF document.'),
        parts,
      };
    },
  };
}

function buildWritingExtractSpec() {
  return {
    systemInstruction: `You are an expert IELTS Writing examiner and content extractor.
Read the attached PDF document and extract the IELTS Writing task prompt, task type ("Academic Task 1", "General Task 1", or "Task 2 Essay"), numeric chart/table values if present, model answer (if included in the PDF, otherwise draft a concise high-scoring Band 8.5 reference answer), and key grading takeaways.`,
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        taskType: { type: 'string', description: 'Academic Task 1 | General Task 1 | Task 2 Essay' },
        durationMinutes: { type: 'number' },
        minWords: { type: 'number' },
        prompt: { type: 'string' },
        chartTitle: { type: 'string' },
        chartSeriesLabels: { type: 'array', items: { type: 'string' } },
        chartData: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              seriesA: { type: 'number' },
              seriesB: { type: 'number' },
            },
            required: ['label', 'seriesA'],
          },
        },
        modelAnswer: { type: 'string' },
        keyTakeaways: { type: 'array', items: { type: 'string' } },
      },
      required: ['title', 'taskType', 'durationMinutes', 'minWords', 'prompt', 'modelAnswer', 'keyTakeaways'],
    },
    normalize: (data) => {
      const taskType = ['Academic Task 1', 'General Task 1', 'Task 2 Essay'].includes(data.taskType)
        ? data.taskType
        : 'Task 2 Essay';
      const defaultMin = taskType.includes('Task 1') ? 150 : 250;
      return {
        id: '',
        title: String(data.title || `Extracted ${taskType}`),
        taskType,
        durationMinutes: Number(data.durationMinutes) || (taskType.includes('Task 1') ? 20 : 40),
        minWords: Number(data.minWords) || defaultMin,
        prompt: String(data.prompt || ''),
        ...(data.chartTitle ? { chartTitle: String(data.chartTitle) } : {}),
        ...(Array.isArray(data.chartSeriesLabels) && data.chartSeriesLabels.length > 0
          ? {
              chartSeriesLabels: data.chartSeriesLabels[1]
                ? [data.chartSeriesLabels[0], data.chartSeriesLabels[1]]
                : [data.chartSeriesLabels[0]],
            }
          : {}),
        ...(Array.isArray(data.chartData) && data.chartData.length > 0 ? { chartData: data.chartData } : {}),
        modelAnswer: String(data.modelAnswer || ''),
        keyTakeaways: Array.isArray(data.keyTakeaways) ? data.keyTakeaways.filter(Boolean) : [],
      };
    },
  };
}

function buildSpeakingExtractSpec() {
  return {
    systemInstruction: `You are an expert IELTS Speaking examiner and content extractor.
Read the attached PDF document and extract the Speaking mock test: topic, Part 1 interview questions, Part 2 cue card (topic + bullet points), Part 3 follow-up questions, sample Part 2 answer (if provided or generate a Band 8.5 sample), and useful Band 9 phrases/collocations.`,
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        topic: { type: 'string' },
        part1Questions: { type: 'array', items: { type: 'string' } },
        part2CueCard: {
          type: 'object',
          properties: {
            topic: { type: 'string' },
            bullets: { type: 'array', items: { type: 'string' } },
          },
          required: ['topic', 'bullets'],
        },
        part3Questions: { type: 'array', items: { type: 'string' } },
        modelPart2Answer: { type: 'string' },
        band9Phrases: { type: 'array', items: { type: 'string' } },
      },
      required: ['title', 'topic', 'part1Questions', 'part2CueCard', 'part3Questions', 'modelPart2Answer', 'band9Phrases'],
    },
    normalize: (data) => ({
      id: '',
      title: String(data.title || 'Extracted Speaking Mock'),
      topic: String(data.topic || 'General Topic'),
      part1Questions: Array.isArray(data.part1Questions) ? data.part1Questions.filter(Boolean) : [],
      part2CueCard: {
        topic: String(data.part2CueCard?.topic || ''),
        bullets: Array.isArray(data.part2CueCard?.bullets) ? data.part2CueCard.bullets.filter(Boolean) : [],
      },
      part3Questions: Array.isArray(data.part3Questions) ? data.part3Questions.filter(Boolean) : [],
      modelPart2Answer: String(data.modelPart2Answer || ''),
      band9Phrases: Array.isArray(data.band9Phrases) ? data.band9Phrases.filter(Boolean) : [],
    }),
  };
}

export function buildPdfExtractRequest(skill, pdfBase64, fileName = 'upload.pdf', hint = '') {
  const spec =
    skill === 'reading'
      ? buildReadingExtractSpec()
      : skill === 'listening'
        ? buildListeningExtractSpec()
        : skill === 'writing'
          ? buildWritingExtractSpec()
          : skill === 'speaking'
            ? buildSpeakingExtractSpec()
            : null;

  if (!spec) {
    throw new Error(`Unsupported skill for PDF extraction: "${skill}"`);
  }

  const userPrompt = [
    `Source PDF filename: "${fileName}"`,
    `Target IELTS Module: ${skill.toUpperCase()}`,
    hint ? `Admin extraction instructions: ${hint}` : 'Extract all relevant IELTS material for this module accurately.',
  ].join('\n');

  return {
    systemInstruction: spec.systemInstruction,
    generationConfig: {
      temperature: 0.1,
      top_p: 0.9,
      max_output_tokens: 16384,
    },
    schema: spec.schema,
    input: [
      {
        type: 'document',
        mime_type: 'application/pdf',
        data: pdfBase64,
      },
      {
        type: 'text',
        text: userPrompt,
      },
    ],
    postProcess: spec.normalize,
  };
}
