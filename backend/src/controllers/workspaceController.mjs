import { isDatabaseConnected } from '../config/database.mjs';
import { FlashcardDeckModel } from '../models/db/FlashcardDeckModel.mjs';
import { LearnerProfileModel } from '../models/db/LearnerProfileModel.mjs';
import { SubmissionUsageModel } from '../models/db/SubmissionUsageModel.mjs';
import { TestAttemptModel } from '../models/db/TestAttemptModel.mjs';
import { loadDefaultSeedBank } from '../seed/seedDatabase.mjs';
import { claimSubmissionSlot } from '../services/submissionQuotaService.mjs';
import {
  requireAuth,
  resolveAuthSession,
  toPublicLearner,
} from '../utils/authHelpers.mjs';
import { readJsonBody, sendJson } from '../utils/httpHelpers.mjs';
import { isValidSlug, stripCrlf } from '../utils/securityHelpers.mjs';

const VALID_SKILLS = new Set(['reading', 'listening', 'writing', 'speaking']);

function serializeDeck(doc) {
  return {
    id: doc.deckId,
    title: doc.title,
    category: doc.category,
    description: doc.description,
    isUserCreated: Boolean(doc.isUserCreated),
    cards: doc.cards || [],
  };
}

export async function handleGetWorkspace(req, res, origin) {
  if (!isDatabaseConnected()) {
    const bank = loadDefaultSeedBank();
    return sendJson(
      res,
      200,
      {
        source: 'fallback',
        learner: null,
        attempts: [],
        decks: bank.flashcardDecks || [],
      },
      origin,
    );
  }

  const resolved = await resolveAuthSession(req, res);

  if (!resolved) {
    const defaultDecks = await FlashcardDeckModel.find({ learnerEmail: 'default' })
      .sort({ createdAt: 1 })
      .lean();
    return sendJson(
      res,
      200,
      {
        source: 'server',
        learner: null,
        attempts: [],
        decks: defaultDecks.map(serializeDeck),
      },
      origin,
    );
  }

  const email = resolved.user.email;
  const [attempts, decks, usageDocs] = await Promise.all([
    TestAttemptModel.find({ learnerEmail: email })
      .sort({ completedAt: -1 })
      .limit(100)
      .lean(),
    FlashcardDeckModel.find({
      learnerEmail: { $in: ['default', email] },
    })
      .sort({ isUserCreated: -1, createdAt: -1 })
      .lean(),
    SubmissionUsageModel.find({ learnerEmail: email }).lean(),
  ]);

  return sendJson(
    res,
    200,
    {
      source: 'server',
      learner: toPublicLearner(resolved.user),
      attempts: attempts.map((a) => ({
        id: a.attemptId,
        skill: a.skill,
        testId: a.testId,
        title: a.title,
        rawScore: a.rawScore,
        totalQuestions: a.totalQuestions,
        bandScore: a.bandScore,
        completedAt: a.completedAt,
        categoryBreakdown: a.categoryBreakdown,
        aiEvaluation: a.aiEvaluation,
      })),
      decks: decks.map(serializeDeck),
      usedTests: usageDocs.map((u) => ({
        skill: u.skill,
        testId: u.testId,
        submissionsUsed: u.submissionsUsed,
      })),
    },
    origin,
  );
}

export async function handleUpsertLearner(req, res, origin) {
  if (!isDatabaseConnected()) {
    return sendJson(res, 503, { status: 'error', message: 'Account storage is unavailable.' }, origin);
  }

  const resolved = await requireAuth(req, res, origin);
  if (!resolved) return;

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(
      res,
      err?.statusCode === 413 ? 413 : 400,
      { status: 'error', message: 'Invalid learner profile payload.' },
      origin,
    );
  }

  const updates = {};
  if (typeof body.name === 'string') {
    const cleanName = stripCrlf(body.name, 80);
    if (cleanName.length >= 2) updates.name = cleanName;
  }
  if (body.targetBand !== undefined) {
    const parsedBand = Number(body.targetBand);
    if (!Number.isFinite(parsedBand) || parsedBand < 4 || parsedBand > 9) {
      return sendJson(res, 400, { status: 'error', message: 'Target band must be between 4.0 and 9.0.' }, origin);
    }
    updates.targetBand = Math.round(parsedBand * 2) / 2;
  }

  const updated = await LearnerProfileModel.findOneAndUpdate(
    { email: resolved.user.email },
    { $set: updates },
    { returnDocument: 'after' },
  );

  return sendJson(
    res,
    200,
    {
      status: 'ok',
      learner: toPublicLearner(updated || resolved.user),
    },
    origin,
  );
}

function sanitizeCategoryBreakdown(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const entries = Object.entries(raw).slice(0, 30);
  const cleaned = {};
  for (const [k, v] of entries) {
    const key = stripCrlf(k, 80);
    if (!key || !v || typeof v !== 'object' || Array.isArray(v)) continue;
    const total = Math.max(0, Math.min(200, Math.round(Number(v.total))));
    const correct = Math.max(0, Math.min(total, Math.round(Number(v.correct))));
    if (!Number.isFinite(total) || !Number.isFinite(correct)) continue;
    cleaned[key] = { correct, total };
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

export async function handleSaveAttempt(req, res, origin) {
  if (!isDatabaseConnected()) {
    return sendJson(res, 503, { status: 'error', message: 'Attempt storage is unavailable.' }, origin);
  }

  const resolved = await requireAuth(req, res, origin);
  if (!resolved) return;

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(
      res,
      err?.statusCode === 413 ? 413 : 400,
      { status: 'error', message: 'Invalid attempt payload.' },
      origin,
    );
  }

  const skill = typeof body.skill === 'string' ? body.skill.trim().toLowerCase() : '';
  const bandScore = Number(body.bandScore);
  const title = stripCrlf(body.title, 200);
  const testId = isValidSlug(body.testId, 120) ? body.testId : '';

  if (!VALID_SKILLS.has(skill) || !testId || !Number.isFinite(bandScore) || bandScore < 0 || bandScore > 9 || !title) {
    return sendJson(
      res,
      400,
      { status: 'error', message: 'Invalid test attempt fields (skill, testId, title, or bandScore).' },
      origin,
    );
  }

  const attemptId = isValidSlug(body.id, 100) ? body.id : `att-${Date.now()}`;
  const quota = await claimSubmissionSlot({
    learnerEmail: resolved.user.email,
    skill,
    testId,
    attemptId,
  });

  if (!quota.allowed) {
    return sendJson(
      res,
      quota.code === 'SERVICE_UNAVAILABLE' ? 503 : 403,
      {
        status: 'error',
        code: quota.code || 'SUBMISSION_LIMIT_REACHED',
        limit: quota.limit,
        used: quota.used,
        message: quota.message || 'Submission limit reached for this test.',
      },
      origin,
    );
  }

  const existingAttempt = await TestAttemptModel.findOne({ attemptId }).select('learnerEmail aiEvaluation').lean();
  if (existingAttempt && existingAttempt.learnerEmail !== resolved.user.email) {
    return sendJson(
      res,
      409,
      { status: 'error', message: 'Attempt identifier is already assigned to another account.' },
      origin,
    );
  }

  const rawScore = Number.isFinite(Number(body.rawScore)) ? Number(body.rawScore) : undefined;
  const totalQuestions = Number.isFinite(Number(body.totalQuestions)) ? Number(body.totalQuestions) : undefined;
  const completedAt =
    typeof body.completedAt === 'string' && body.completedAt.length <= 40
      ? body.completedAt
      : new Date().toISOString();
  const categoryBreakdown = sanitizeCategoryBreakdown(body.categoryBreakdown);
  const keepServerBand =
    (skill === 'writing' || skill === 'speaking') && Boolean(existingAttempt?.aiEvaluation);

  try {
    await TestAttemptModel.findOneAndUpdate(
      { attemptId, learnerEmail: resolved.user.email },
      {
        $set: {
          attemptId,
          learnerEmail: resolved.user.email,
          skill,
          testId,
          title,
          ...(rawScore !== undefined ? { rawScore } : {}),
          ...(totalQuestions !== undefined ? { totalQuestions } : {}),
          ...(!keepServerBand ? { bandScore: Math.round(bandScore * 2) / 2 } : {}),
          completedAt,
          ...(categoryBreakdown ? { categoryBreakdown } : {}),
        },
      },
      { upsert: true, returnDocument: 'after' },
    );
  } catch (err) {
    if (err?.code === 11000) {
      return sendJson(
        res,
        409,
        { status: 'error', message: 'Attempt identifier conflict. Please try again.' },
        origin,
      );
    }
    throw err;
  }

  return sendJson(res, 201, { status: 'ok', attemptId }, origin);
}

export async function handleAddFlashcard(req, res, origin) {
  if (!isDatabaseConnected()) {
    return sendJson(res, 503, { status: 'error', message: 'Flashcard storage is unavailable.' }, origin);
  }

  const resolved = await requireAuth(req, res, origin);
  if (!resolved) return;

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(
      res,
      err?.statusCode === 413 ? 413 : 400,
      { status: 'error', message: 'Invalid flashcard payload.' },
      origin,
    );
  }

  const { deckId, deckTitle, isNew, card } = body;
  const cleanTerm = stripCrlf(card?.term, 140);
  const cleanDef = typeof card?.definition === 'string' ? card.definition.trim().slice(0, 800) : '';
  if (!cleanTerm || !cleanDef) {
    return sendJson(res, 400, { status: 'error', message: 'Flashcard term and definition are required.' }, origin);
  }

  const cleanCard = {
    id: isValidSlug(card?.id, 100) ? card.id : `card-${Date.now()}`,
    term: cleanTerm,
    definition: cleanDef,
    example: typeof card?.example === 'string' ? card.example.trim().slice(0, 500) : undefined,
  };

  if (isNew) {
    const newDeckId = isValidSlug(deckId, 100) ? deckId : `deck-${Date.now()}`;
    await FlashcardDeckModel.create({
      deckId: newDeckId,
      title: stripCrlf(deckTitle, 120) || 'My Study Set',
      category: 'Your Saved Sets',
      description: 'Custom flashcard set saved from study sessions.',
      isUserCreated: true,
      learnerEmail: resolved.user.email,
      cards: [cleanCard],
    });
    return sendJson(res, 201, { status: 'ok', deckId: newDeckId }, origin);
  }

  if (!isValidSlug(deckId, 100)) {
    return sendJson(res, 400, { status: 'error', message: 'Invalid deck identifier.' }, origin);
  }

  const deck = await FlashcardDeckModel.findOne({ deckId });
  if (!deck) {
    return sendJson(res, 404, { status: 'error', message: 'Deck not found.' }, origin);
  }

  if (deck.learnerEmail !== resolved.user.email) {
    return sendJson(
      res,
      403,
      { status: 'error', message: 'You can only modify your own custom flashcard decks.' },
      origin,
    );
  }

  await FlashcardDeckModel.updateOne(
    { deckId, learnerEmail: resolved.user.email },
    { $push: { cards: { $each: [cleanCard], $position: 0 } } },
  );

  return sendJson(res, 200, { status: 'ok', deckId }, origin);
}

export async function handleDeleteFlashcard(req, res, origin, deckId, cardId) {
  if (!isDatabaseConnected()) {
    return sendJson(res, 503, { status: 'error', message: 'Flashcard storage is unavailable.' }, origin);
  }

  const resolved = await requireAuth(req, res, origin);
  if (!resolved) return;

  if (!isValidSlug(deckId, 100) || !isValidSlug(cardId, 100)) {
    return sendJson(res, 400, { status: 'error', message: 'Invalid deck or card identifier.' }, origin);
  }

  const deck = await FlashcardDeckModel.findOne({ deckId });
  if (!deck) {
    return sendJson(res, 404, { status: 'error', message: 'Deck not found.' }, origin);
  }

  if (deck.learnerEmail !== resolved.user.email) {
    return sendJson(
      res,
      403,
      { status: 'error', message: 'You can only delete cards from your own custom flashcard decks.' },
      origin,
    );
  }

  await FlashcardDeckModel.updateOne(
    { deckId, learnerEmail: resolved.user.email },
    { $pull: { cards: { id: cardId } } },
  );

  return sendJson(res, 200, { status: 'ok' }, origin);
}
