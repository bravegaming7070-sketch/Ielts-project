import { isDatabaseConnected } from '../config/database.mjs';
import { SERVER_CONFIG } from '../config/envConfig.mjs';
import { PracticeTestModel } from '../models/db/PracticeTestModel.mjs';
import { loadDefaultSeedBank } from '../seed/seedDatabase.mjs';
import { extractModuleFromPdf } from '../services/geminiEvaluatorService.mjs';
import { requireAdmin } from '../utils/authHelpers.mjs';
import { readJsonBody, sendJson } from '../utils/httpHelpers.mjs';
import { consumeRateLimit, isValidSlug } from '../utils/securityHelpers.mjs';

const VALID_SKILLS = new Set(['reading', 'listening', 'writing', 'speaking']);

function normalizeItemForSave(skill, rawItem, existingId) {
  if (!rawItem || typeof rawItem !== 'object') {
    throw new Error('Invalid test payload.');
  }
  const title = String(rawItem.title || '').trim();
  if (!title) {
    throw new Error('Test title is required.');
  }

  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 36);
  const id = existingId || String(rawItem.id || `${skill}-${slug}-${Date.now()}`).trim();

  if (skill === 'reading' && (!Array.isArray(rawItem.parts) || rawItem.parts.length === 0)) {
    throw new Error('Reading test requires at least one passage part.');
  }
  if (skill === 'listening' && (!Array.isArray(rawItem.parts) || rawItem.parts.length === 0)) {
    throw new Error('Listening test requires at least one audio/transcript part.');
  }
  if (skill === 'writing' && !String(rawItem.prompt || '').trim()) {
    throw new Error('Writing task requires prompt instructions.');
  }
  if (skill === 'speaking' && !String(rawItem.topic || '').trim()) {
    throw new Error('Speaking mock requires a topic.');
  }

  return { ...rawItem, id, title };
}

export async function handleGetTests(_req, res, origin) {
  try {
    if (!isDatabaseConnected()) {
      const bank = loadDefaultSeedBank();
      sendJson(
        res,
        200,
        {
          source: 'seed-fallback',
          readingTests: bank.readingTests,
          listeningTests: bank.listeningTests,
          writingPrompts: bank.writingPrompts,
          speakingTests: bank.speakingTests,
        },
        origin,
      );
      return;
    }

    const docs = await PracticeTestModel.find({}).sort({ createdAt: -1 }).lean();

    const readingTests = [];
    const listeningTests = [];
    const writingPrompts = [];
    const speakingTests = [];

    for (const doc of docs) {
      const item = { ...doc.payload, id: doc.testId, isCustom: Boolean(doc.isCustom) };
      if (doc.skill === 'reading') readingTests.push(item);
      else if (doc.skill === 'listening') listeningTests.push(item);
      else if (doc.skill === 'writing') writingPrompts.push(item);
      else if (doc.skill === 'speaking') speakingTests.push(item);
    }

    sendJson(
      res,
      200,
      {
        source: 'server',
        readingTests,
        listeningTests,
        writingPrompts,
        speakingTests,
      },
      origin,
    );
  } catch (err) {
    sendJson(
      res,
      500,
      { status: 'error', message: err instanceof Error ? err.message : 'Failed to load tests.' },
      origin,
    );
  }
}

export async function handleCreateTest(req, res, origin) {
  const admin = await requireAdmin(req, res, origin);
  if (!admin) return;

  try {
    if (!isDatabaseConnected()) {
      sendJson(res, 503, { status: 'error', message: 'Storage service is unavailable.' }, origin);
      return;
    }

    const body = await readJsonBody(req, SERVER_CONFIG.server.maxPayloadBytes);
    const skill = String(body.skill || '').trim().toLowerCase();
    if (!VALID_SKILLS.has(skill)) {
      sendJson(res, 400, { status: 'error', message: 'Skill must be reading, listening, writing, or speaking.' }, origin);
      return;
    }

    const item = normalizeItemForSave(skill, body.item);
    const existing = await PracticeTestModel.findOne({ testId: item.id }).lean();
    const finalId = existing ? `${item.id}-${Date.now()}` : item.id;
    const finalItem = { ...item, id: finalId, isCustom: true };

    await PracticeTestModel.create({
      testId: finalId,
      skill,
      title: finalItem.title,
      category: finalItem.category || finalItem.topic || undefined,
      taskType: finalItem.taskType || undefined,
      isCustom: true,
      payload: finalItem,
    });

    sendJson(res, 201, { status: 'ok', skill, item: finalItem }, origin);
  } catch (err) {
    sendJson(
      res,
      400,
      { status: 'error', message: err instanceof Error ? err.message : 'Failed to create test item.' },
      origin,
    );
  }
}

export async function handleUpdateTest(req, res, origin, skillParam, testId) {
  const admin = await requireAdmin(req, res, origin);
  if (!admin) return;

  try {
    if (!isDatabaseConnected()) {
      sendJson(res, 503, { status: 'error', message: 'Storage service is unavailable.' }, origin);
      return;
    }

    const skill = String(skillParam || '').trim().toLowerCase();
    if (!VALID_SKILLS.has(skill) || !isValidSlug(testId, 120)) {
      sendJson(res, 400, { status: 'error', message: 'Invalid skill type or identifier.' }, origin);
      return;
    }

    const body = await readJsonBody(req, SERVER_CONFIG.server.maxPayloadBytes);
    const normalized = normalizeItemForSave(skill, body.item || body, testId);

    const updated = await PracticeTestModel.findOneAndUpdate(
      { testId, skill },
      {
        $set: {
          title: normalized.title,
          category: normalized.category || normalized.topic || undefined,
          taskType: normalized.taskType || undefined,
          payload: normalized,
        },
      },
      { returnDocument: 'after' },
    ).lean();

    if (!updated) {
      sendJson(res, 404, { status: 'error', message: 'Module item not found.' }, origin);
      return;
    }

    sendJson(
      res,
      200,
      { status: 'ok', skill, item: { ...updated.payload, id: updated.testId, isCustom: Boolean(updated.isCustom) } },
      origin,
    );
  } catch (err) {
    sendJson(
      res,
      400,
      { status: 'error', message: err instanceof Error ? err.message : 'Failed to update module item.' },
      origin,
    );
  }
}

export async function handleDeleteTest(req, res, origin, skillParam, testId) {
  const admin = await requireAdmin(req, res, origin);
  if (!admin) return;

  try {
    if (!isDatabaseConnected()) {
      sendJson(res, 503, { status: 'error', message: 'Storage service is unavailable.' }, origin);
      return;
    }

    const skill = String(skillParam || '').trim().toLowerCase();
    if (!VALID_SKILLS.has(skill) || !isValidSlug(testId, 120)) {
      sendJson(res, 400, { status: 'error', message: 'Invalid test skill or identifier.' }, origin);
      return;
    }

    const deleted = await PracticeTestModel.deleteOne({ testId, skill });
    if (deleted.deletedCount === 0) {
      sendJson(res, 404, { status: 'error', message: 'Item not found.' }, origin);
      return;
    }

    sendJson(res, 200, { status: 'ok', skill, testId }, origin);
  } catch {
    sendJson(res, 500, { status: 'error', message: 'Failed to delete item.' }, origin);
  }
}

const MAX_PDF_JSON_BYTES = 12 * 1024 * 1024;

export async function handleExtractPdf(req, res, origin) {
  const admin = await requireAdmin(req, res, origin);
  if (!admin) return;

  const rl = consumeRateLimit(req, 'admin:extract-pdf', 20, 5 * 60 * 1000);
  if (!rl.allowed) {
    return sendJson(
      res,
      429,
      { status: 'error', message: 'Too many PDF extraction requests. Please wait briefly.' },
      origin,
      { 'Retry-After': String(rl.retryAfterSec) },
    );
  }

  try {
    const body = await readJsonBody(req, MAX_PDF_JSON_BYTES);
    const skill = String(body.skill || 'reading').trim().toLowerCase();
    if (!VALID_SKILLS.has(skill)) {
      sendJson(res, 400, { status: 'error', message: 'Skill must be reading, listening, writing, or speaking.' }, origin);
      return;
    }

    const pdfBase64 = String(body.pdfBase64 || '').replace(/^data:application\/pdf;base64,/i, '').trim();
    if (!pdfBase64) {
      sendJson(res, 400, { status: 'error', message: 'Uploaded PDF data is required.' }, origin);
      return;
    }

    const result = await extractModuleFromPdf({
      skill,
      pdfBase64,
      fileName: String(body.fileName || 'uploaded.pdf').slice(0, 140),
      hint: String(body.hint || '').slice(0, 300),
    });

    const { model: _omitModel, ...safeResult } = result;
    sendJson(res, 200, safeResult, origin);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'PDF extraction failed.';
    const statusCode = /rate limit|quota/i.test(message) ? 429 : 400;
    sendJson(res, statusCode, { status: 'error', message }, origin);
  }
}
