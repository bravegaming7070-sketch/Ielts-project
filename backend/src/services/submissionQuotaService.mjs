import { isDatabaseConnected } from '../config/database.mjs';
import { SERVER_CONFIG } from '../config/envConfig.mjs';
import { SubmissionUsageModel } from '../models/db/SubmissionUsageModel.mjs';
import { TestAttemptModel } from '../models/db/TestAttemptModel.mjs';

const QUOTA_SKILLS = new Set(['reading', 'listening', 'writing', 'speaking']);

/**
 * Atomically checks and claims a user's free submission slot for a specific (skill, testId).
 * If the same attemptId already claimed the slot (e.g. attempt save + AI eval for 1 submission), allows cleanly.
 */
export async function claimSubmissionSlot({ learnerEmail, skill, testId, attemptId }) {
  const normalizedSkill = String(skill || '').trim().toLowerCase();
  const normalizedEmail = String(learnerEmail || '').trim().toLowerCase();
  const cleanTestId = String(testId || '').trim();
  const maxFree = SERVER_CONFIG.quota.freeSubmissionsPerTest;

  if (!QUOTA_SKILLS.has(normalizedSkill) || !cleanTestId || !normalizedEmail) {
    return { allowed: true, used: 0, limit: maxFree };
  }

  if (!isDatabaseConnected()) {
    return { allowed: false, code: 'SERVICE_UNAVAILABLE', used: 0, limit: maxFree };
  }

  const cleanAttemptId = String(attemptId || `sub-${Date.now()}`).trim().slice(0, 100);

  // Check historical TestAttempt records on first doc initialization so prior usage is respected
  const existingUsage = await SubmissionUsageModel.findOne({
    learnerEmail: normalizedEmail,
    skill: normalizedSkill,
    testId: cleanTestId,
  }).lean();

  if (!existingUsage) {
    const priorAttempts = await TestAttemptModel.countDocuments({
      learnerEmail: normalizedEmail,
      skill: normalizedSkill,
      testId: cleanTestId,
    });
    try {
      await SubmissionUsageModel.updateOne(
        { learnerEmail: normalizedEmail, skill: normalizedSkill, testId: cleanTestId },
        {
          $setOnInsert: {
            learnerEmail: normalizedEmail,
            skill: normalizedSkill,
            testId: cleanTestId,
            submissionsUsed: priorAttempts,
            claimedAttemptIds: [],
          },
        },
        { upsert: true },
      );
    } catch (err) {
      // Ignore concurrent insert race (E11000) and proceed to atomic check below
      if (err?.code !== 11000) throw err;
    }
  }

  // Case 1: Same submission (attemptId) already claimed its slot during this test submit
  const alreadyClaimed = await SubmissionUsageModel.findOne({
    learnerEmail: normalizedEmail,
    skill: normalizedSkill,
    testId: cleanTestId,
    claimedAttemptIds: cleanAttemptId,
  }).lean();

  if (alreadyClaimed) {
    return {
      allowed: true,
      reusedSlot: true,
      used: alreadyClaimed.submissionsUsed,
      limit: maxFree,
    };
  }

  // Case 2: Atomically claim 1 new free submission slot strictly when submissionsUsed < maxFree
  const claimed = await SubmissionUsageModel.findOneAndUpdate(
    {
      learnerEmail: normalizedEmail,
      skill: normalizedSkill,
      testId: cleanTestId,
      submissionsUsed: { $lt: maxFree },
    },
    {
      $inc: { submissionsUsed: 1 },
      $addToSet: { claimedAttemptIds: cleanAttemptId },
      $set: { lastSubmittedAt: new Date() },
    },
    { returnDocument: 'after' },
  ).lean();

  if (!claimed) {
    return {
      allowed: false,
      code: 'SUBMISSION_LIMIT_REACHED',
      used: maxFree,
      limit: maxFree,
      message: `Limit reached: every account receives ${maxFree} free submission per test, and you have already submitted this test.`,
    };
  }

  return {
    allowed: true,
    used: claimed.submissionsUsed,
    limit: maxFree,
  };
}

/**
 * Releases a previously claimed submission slot when evaluation fails terminally,
 * so transient outages or rate limits never consume a user's free attempt.
 */
export async function releaseSubmissionSlot({ learnerEmail, skill, testId, attemptId }) {
  const normalizedSkill = String(skill || '').trim().toLowerCase();
  const normalizedEmail = String(learnerEmail || '').trim().toLowerCase();
  const cleanTestId = String(testId || '').trim();
  const cleanAttemptId = String(attemptId || '').trim();

  if (!QUOTA_SKILLS.has(normalizedSkill) || !cleanTestId || !normalizedEmail || !cleanAttemptId) {
    return false;
  }
  if (!isDatabaseConnected()) return false;

  const updated = await SubmissionUsageModel.findOneAndUpdate(
    {
      learnerEmail: normalizedEmail,
      skill: normalizedSkill,
      testId: cleanTestId,
      claimedAttemptIds: cleanAttemptId,
      submissionsUsed: { $gt: 0 },
    },
    {
      $inc: { submissionsUsed: -1 },
      $pull: { claimedAttemptIds: cleanAttemptId },
    },
    { returnDocument: 'after' },
  ).lean();

  return Boolean(updated);
}
