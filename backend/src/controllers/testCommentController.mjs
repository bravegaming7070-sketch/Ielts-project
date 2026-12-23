import crypto from 'node:crypto';
import { isDatabaseConnected } from '../config/database.mjs';
import { TestCommentModel } from '../models/db/TestCommentModel.mjs';
import { requireAuth, resolveAuthSession } from '../utils/authHelpers.mjs';
import { readJsonBody, sendJson } from '../utils/httpHelpers.mjs';
import { consumeRateLimit, isValidSlug, stripCrlf } from '../utils/securityHelpers.mjs';

const VALID_SKILLS = new Set(['reading', 'listening', 'writing', 'speaking']);

function serializePublicComment(doc, currentUser) {
  return {
    id: doc.commentId,
    skill: doc.skill,
    testId: doc.testId,
    authorName: doc.authorName,
    content: doc.content,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt || ''),
    canDelete: Boolean(
      currentUser &&
        (currentUser.email === doc.authorEmail || currentUser.role === 'admin'),
    ),
  };
}

function sanitizeCommentContent(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\0/g, '')
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, 1500);
}

export async function handleGetTestComments(req, res, origin, skillParam, testId) {
  const skill = String(skillParam || '').trim().toLowerCase();
  if (!VALID_SKILLS.has(skill) || !isValidSlug(testId, 120)) {
    return sendJson(res, 400, { status: 'error', message: 'Invalid module or test identifier.' }, origin);
  }

  if (!isDatabaseConnected()) {
    return sendJson(res, 200, { status: 'ok', comments: [] }, origin);
  }

  try {
    const resolved = await resolveAuthSession(req, res);
    const docs = await TestCommentModel.find({ skill, testId })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return sendJson(
      res,
      200,
      {
        status: 'ok',
        comments: docs.map((d) => serializePublicComment(d, resolved?.user || null)),
      },
      origin,
    );
  } catch {
    return sendJson(res, 500, { status: 'error', message: 'Failed to load comments.' }, origin);
  }
}

export async function handleCreateTestComment(req, res, origin, skillParam, testId) {
  const rl = consumeRateLimit(req, 'comments:create', 20, 5 * 60 * 1000);
  if (!rl.allowed) {
    return sendJson(
      res,
      429,
      { status: 'error', message: 'You are posting comments too quickly. Please wait a moment.' },
      origin,
      { 'Retry-After': String(rl.retryAfterSec) },
    );
  }

  const resolved = await requireAuth(req, res, origin);
  if (!resolved) return;

  if (!isDatabaseConnected()) {
    return sendJson(res, 503, { status: 'error', message: 'Comment storage is unavailable.' }, origin);
  }

  const skill = String(skillParam || '').trim().toLowerCase();
  if (!VALID_SKILLS.has(skill) || !isValidSlug(testId, 120)) {
    return sendJson(res, 400, { status: 'error', message: 'Invalid module or test identifier.' }, origin);
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(
      res,
      err?.statusCode === 413 ? 413 : 400,
      { status: 'error', message: 'Invalid comment request payload.' },
      origin,
    );
  }

  const content = sanitizeCommentContent(body.content);
  if (content.length < 2) {
    return sendJson(res, 400, { status: 'error', message: 'Comment must be at least 2 characters long.' }, origin);
  }

  try {
    const commentId = `cmt_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
    const authorName = stripCrlf(resolved.user.name, 80) || 'Learner';
    const created = await TestCommentModel.create({
      commentId,
      skill,
      testId,
      authorEmail: resolved.user.email,
      authorName,
      content,
    });

    return sendJson(
      res,
      201,
      {
        status: 'ok',
        comment: serializePublicComment(created, resolved.user),
      },
      origin,
    );
  } catch {
    return sendJson(res, 500, { status: 'error', message: 'Unable to save comment.' }, origin);
  }
}

export async function handleDeleteTestComment(req, res, origin, skillParam, testId, commentId) {
  const resolved = await requireAuth(req, res, origin);
  if (!resolved) return;

  if (!isDatabaseConnected()) {
    return sendJson(res, 503, { status: 'error', message: 'Comment storage is unavailable.' }, origin);
  }

  const skill = String(skillParam || '').trim().toLowerCase();
  if (!VALID_SKILLS.has(skill) || !isValidSlug(testId, 120) || !isValidSlug(commentId, 100)) {
    return sendJson(res, 400, { status: 'error', message: 'Invalid comment identifier.' }, origin);
  }

  try {
    const existing = await TestCommentModel.findOne({ commentId, skill, testId }).lean();
    if (!existing) {
      return sendJson(res, 404, { status: 'error', message: 'Comment not found.' }, origin);
    }

    const canDelete =
      existing.authorEmail === resolved.user.email || resolved.user.role === 'admin';
    if (!canDelete) {
      return sendJson(res, 403, { status: 'error', message: 'You can only delete your own comments.' }, origin);
    }

    await TestCommentModel.deleteOne({ commentId, skill, testId });
    return sendJson(res, 200, { status: 'ok', commentId }, origin);
  } catch {
    return sendJson(res, 500, { status: 'error', message: 'Failed to delete comment.' }, origin);
  }
}
