import mongoose from 'mongoose';

const learnerProfileSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
    authProvider: { type: String, enum: ['local', 'google', 'local+google'], default: 'local' },
    firebaseUid: { type: String, trim: true, sparse: true, index: true },
    passwordHash: { type: String, select: false },
    resetTokenHash: { type: String, select: false },
    resetTokenExpiresAt: { type: Date, select: false },
    targetBand: { type: Number, default: 7.5, min: 4.0, max: 9.0 },
    isPro: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const LearnerProfileModel =
  mongoose.models.LearnerProfile || mongoose.model('LearnerProfile', learnerProfileSchema);
