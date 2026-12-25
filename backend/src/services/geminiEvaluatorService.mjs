import { GoogleGenAI } from '@google/genai';
import { SERVER_CONFIG } from '../config/envConfig.mjs';
import { buildEvaluationRequestModel } from '../models/evaluationSchemas.mjs';
import { buildPdfExtractRequest } from '../models/pdfExtractSchemas.mjs';

let cachedClient = null;
function getGeminiClient() {
  if (!SERVER_CONFIG.aiConfigured) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: SERVER_CONFIG.geminiApiKey });
  }
  return cachedClient;
}

function extractJsonText(interaction) {
  if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  if (Array.isArray(interaction?.steps)) {
    for (let i = interaction.steps.length - 1; i >= 0; i -= 1) {
      const contents = interaction.steps[i]?.content;
      if (Array.isArray(contents)) {
        const textBlock = contents.find((c) => c?.type === 'text' && typeof c?.text === 'string');
        if (textBlock?.text) return textBlock.text.trim();
      }
    }
  }
  return '';
}

async function callGeminiModel(ai, modelName, prepared, perAttemptTimeoutMs = 22000, abortSignal) {
  const generationConfig = { ...prepared.generationConfig };
  if (modelName.includes('flash-lite')) {
    delete generationConfig.thinking_level;
  }
  return ai.interactions.create(
    {
      model: modelName,
      system_instruction: prepared.systemInstruction,
      input: prepared.input,
      generation_config: generationConfig,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: prepared.schema,
      },
      store: SERVER_CONFIG.generation.storeInteractions,
    },
    {
      timeout: perAttemptTimeoutMs,
      maxRetries: 1,
      ...(abortSignal ? { signal: abortSignal } : {}),
    },
  );
}

function isRetryableQuotaOrModelError(err) {
  const status = err?.status ?? err?.statusCode;
  const msg = String(err?.message || err || '').toLowerCase();
  return (
    status === 429 ||
    status === 503 ||
    status === 404 ||
    status === 408 ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('overloaded') ||
    msg.includes('not found') ||
    msg.includes('timed out') ||
    msg.includes('timeout')
  );
}

function sanitizeControlCharsInJsonStrings(text) {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        out += ch;
        escaped = true;
        continue;
      }
      if (ch === '"') {
        out += ch;
        inString = false;
        continue;
      }
      if (ch === '\n') {
        out += '\\n';
        continue;
      }
      if (ch === '\r') {
        out += '\\r';
        continue;
      }
      if (ch === '\t') {
        out += '\\t';
        continue;
      }
      if (ch.charCodeAt(0) < 0x20) {
        continue;
      }
      out += ch;
    } else {
      if (ch === '"') inString = true;
      out += ch;
    }
  }
  return out;
}

function repairTruncatedJson(text) {
  const sanitized = sanitizeControlCharsInJsonStrings(text).trim();
  try {
    return { parsed: JSON.parse(sanitized), wasRepaired: false };
  } catch {
    // Walk state to track open string and bracket stack, then gracefully close truncated tail
  }

  let inString = false;
  let escaped = false;
  const stack = [];
  let lastStringClosedAt = -1;

  for (let i = 0; i < sanitized.length; i += 1) {
    const ch = sanitized[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
        lastStringClosedAt = i;
      }
    } else if (ch === '"') {
      inString = true;
    } else if (ch === '{' || ch === '[') {
      stack.push(ch);
    } else if (ch === '}' || ch === ']') {
      stack.pop();
    }
  }

  let candidate = sanitized;
  if (escaped) candidate = candidate.slice(0, -1);
  if (inString) candidate += '"';

  // Trim dangling key without value (e.g. `, "explanation":` or `"prompt"` inside object) or trailing comma
  candidate = candidate
    .replace(/,\s*"[^"]*"\s*:\s*$/s, '')
    .replace(/,\s*"[^"]*"\s*$/s, '')
    .replace(/:\s*$/s, ': null')
    .replace(/,\s*$/s, '');

  // Recompute remaining unclosed braces/brackets after cleanup
  const cleanStack = [];
  inString = false;
  escaped = false;
  for (let i = 0; i < candidate.length; i += 1) {
    const ch = candidate[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') {
      inString = true;
    } else if (ch === '{' || ch === '[') {
      cleanStack.push(ch);
    } else if (ch === '}' || ch === ']') {
      cleanStack.pop();
    }
  }

  while (cleanStack.length > 0) {
    const open = cleanStack.pop();
    candidate += open === '{' ? '}' : ']';
  }

  try {
    return { parsed: JSON.parse(candidate), wasRepaired: true };
  } catch (finalErr) {
    // Fallback: cut back cleanly to the last complete closed string/value before corruption
    if (lastStringClosedAt > 0) {
      const sliced = sanitized.slice(0, lastStringClosedAt + 1).replace(/,\s*"[^"]*"\s*$/s, '').replace(/,\s*$/s, '');
      const retryStack = [];
      let sIn = false;
      let sEsc = false;
      for (let i = 0; i < sliced.length; i += 1) {
        const ch = sliced[i];
        if (sIn) {
          if (sEsc) sEsc = false;
          else if (ch === '\\') sEsc = true;
          else if (ch === '"') sIn = false;
        } else if (ch === '"') sIn = true;
        else if (ch === '{' || ch === '[') retryStack.push(ch);
        else if (ch === '}' || ch === ']') retryStack.pop();
      }
      let closed = sliced;
      if (closed.match(/,\s*"[^"]*"$/s)) closed = closed.replace(/,\s*"[^"]*"$/s, '');
      while (retryStack.length > 0) {
        const open = retryStack.pop();
        closed += open === '{' ? '}' : ']';
      }
      try {
        return { parsed: JSON.parse(closed), wasRepaired: true };
      } catch {
        // Fall through to descriptive error
      }
    }
    throw new Error(
      `AI returned incomplete JSON (${finalErr instanceof Error ? finalErr.message : 'parse error'}). If this PDF has multiple passages, try extracting one passage at a time using the note field (e.g. "Extract Passage 1 only").`,
    );
  }
}

export function parseStructuredJsonResponse(rawJson) {
  const cleaned = String(rawJson || '').replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const { parsed, wasRepaired } = repairTruncatedJson(cleaned);
  return { parsed, wasRepaired };
}

export async function runWithFreeTierFallback(prepared, perAttemptTimeoutMs, abortSignal) {
  const ai = getGeminiClient();
  let activeModel = SERVER_CONFIG.geminiModel;
  let fallbackUsed = false;
  let response;

  try {
    response = await callGeminiModel(ai, activeModel, prepared, perAttemptTimeoutMs, abortSignal);
  } catch (primaryErr) {
    if (abortSignal?.aborted) {
      throw primaryErr instanceof Error ? primaryErr : new Error('Evaluation request aborted.');
    }
    const canFallback =
      SERVER_CONFIG.geminiFallbackModel &&
      SERVER_CONFIG.geminiFallbackModel !== activeModel &&
      isRetryableQuotaOrModelError(primaryErr);

    if (!canFallback) {
      const msg = String(primaryErr?.message || primaryErr || '');
      if (isRetryableQuotaOrModelError(primaryErr)) {
        throw new Error('Gemini free-tier rate limit reached briefly. Wait ~15 seconds and try again.');
      }
      throw primaryErr instanceof Error ? primaryErr : new Error(msg);
    }

    activeModel = SERVER_CONFIG.geminiFallbackModel;
    fallbackUsed = true;
    try {
      response = await callGeminiModel(ai, activeModel, prepared, perAttemptTimeoutMs, abortSignal);
    } catch (fallbackErr) {
      if (isRetryableQuotaOrModelError(fallbackErr)) {
        throw new Error(
          'Gemini free-tier rate limit reached across primary and fallback models. Wait ~15 seconds and try again.',
        );
      }
      throw fallbackErr;
    }
  }

  const rawJson = extractJsonText(response);
  if (!rawJson) {
    throw new Error('Gemini returned an empty structured response.');
  }

  const { parsed, wasRepaired } = parseStructuredJsonResponse(rawJson);
  const truncatedByModel = response?.status === 'incomplete' || wasRepaired;
  return {
    activeModel,
    fallbackUsed,
    truncated: truncatedByModel,
    data: prepared.postProcess(parsed),
  };
}

export async function runIeltsEvaluation(body) {
  const prepared = buildEvaluationRequestModel(body);

  if (!SERVER_CONFIG.aiConfigured) {
    return {
      status: 'unconfigured',
      aiConfigured: false,
      provider: SERVER_CONFIG.aiProvider,
      model: SERVER_CONFIG.geminiModel,
      message:
        'GEMINI_API_KEY is not set in .env yet. Add your key in .env and restart the server to enable live Experienced IELTS Examiner evaluation.',
    };
  }

  const perAttemptTimeoutMs = Math.min(
    22000,
    Math.max(10000, Math.floor(SERVER_CONFIG.server.requestTimeoutMs * 0.5)),
  );
  const { activeModel, fallbackUsed, data } = await runWithFreeTierFallback(
    prepared,
    perAttemptTimeoutMs,
    body?.abortSignal,
  );

  return {
    status: 'ok',
    aiConfigured: true,
    provider: SERVER_CONFIG.aiProvider,
    model: activeModel,
    fallbackUsed,
    parametersUsed: prepared.generationConfig,
    evaluation: data,
  };
}

export async function extractModuleFromPdf({ skill, pdfBase64, fileName, hint }) {
  if (!SERVER_CONFIG.aiConfigured) {
    throw new Error('GEMINI_API_KEY must be configured in .env to extract PDF content with AI.');
  }
  const prepared = buildPdfExtractRequest(skill, pdfBase64, fileName, hint);
  const { activeModel, fallbackUsed, truncated, data } = await runWithFreeTierFallback(prepared, 55000);
  return {
    status: 'ok',
    skill,
    model: activeModel,
    fallbackUsed,
    truncated,
    ...(truncated
      ? {
          warning:
            'Large PDF reached output limit partway through — recovered completed sections below. For the rest, enter a note such as "Extract Passage 3 only".',
        }
      : {}),
    extracted: data,
  };
}
