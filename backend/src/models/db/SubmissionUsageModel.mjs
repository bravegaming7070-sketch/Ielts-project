import mongoose from 'mongoose';

const SubmissionUsageSchema = new mongoose.Schema(
  {
    learnerEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    skill: {
      type: String,
      enum: ['reading', 'listening', 'writing', 'speaking'],
      required: true,
    },
    testId: {
      type: String,
      required: true,
      trim: true,
    },
    submissionsUsed: {
      type: Number,
      default: 0,
      min: 0,
    },
    claimedAttemptIds: {
      type: [String],
      default: [],
    },
    lastSubmittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

SubmissionUsageSchema.index({ learnerEmail: 1, skill: 1, testId: 1 }, { unique: true });

export const SubmissionUsageModel =
  mongoose.models.SubmissionUsage || mongoose.model('SubmissionUsage', SubmissionUsageSchema);
