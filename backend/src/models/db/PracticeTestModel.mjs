import mongoose from 'mongoose';

const practiceTestSchema = new mongoose.Schema(
  {
    testId: { type: String, required: true, unique: true, index: true },
    skill: {
      type: String,
      enum: ['reading', 'listening', 'writing', 'speaking'],
      required: true,
      index: true,
    },
    title: { type: String, required: true },
    category: { type: String },
    taskType: { type: String },
    isCustom: { type: Boolean, default: false, index: true },
    payload: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
);

export const PracticeTestModel =
  mongoose.models.PracticeTest || mongoose.model('PracticeTest', practiceTestSchema);
