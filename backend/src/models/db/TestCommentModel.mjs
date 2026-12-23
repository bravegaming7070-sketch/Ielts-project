import mongoose from 'mongoose';

const TestCommentSchema = new mongoose.Schema(
  {
    commentId: { type: String, required: true, unique: true, index: true },
    skill: {
      type: String,
      enum: ['reading', 'listening', 'writing', 'speaking'],
      required: true,
      index: true,
    },
    testId: { type: String, required: true, index: true },
    authorEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    authorName: { type: String, required: true, trim: true },
    content: { type: String, required: true, trim: true },
  },
  { timestamps: true },
);

TestCommentSchema.index({ skill: 1, testId: 1, createdAt: -1 });

export const TestCommentModel =
  mongoose.models.TestComment || mongoose.model('TestComment', TestCommentSchema);
