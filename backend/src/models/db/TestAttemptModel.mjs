import mongoose from 'mongoose';

const testAttemptSchema = new mongoose.Schema(
  {
    attemptId: { type: String, required: true, unique: true, index: true },
    learnerEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    skill: {
      type: String,
      enum: ['reading', 'listening', 'writing', 'speaking'],
      required: true,
      index: true,
    },
    testId: { type: String, required: true },
    title: { type: String, required: true },
    rawScore: { type: Number },
    totalQuestions: { type: Number },
    bandScore: { type: Number, required: true },
    categoryBreakdown: { type: mongoose.Schema.Types.Mixed },
    aiEvaluation: { type: mongoose.Schema.Types.Mixed },
    completedAt: { type: String, required: true },
  },
  { timestamps: true },
);

export const TestAttemptModel =
  mongoose.models.TestAttempt || mongoose.model('TestAttempt', testAttemptSchema);
