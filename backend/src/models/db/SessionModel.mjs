import mongoose from 'mongoose';

const SessionSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    learnerEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordFingerprint: { type: String, required: true },
    accessTokenHash: { type: String, required: true, index: true },
    refreshTokenHash: { type: String, required: true, index: true },
    previousRefreshTokenHash: { type: String, default: '' },
    previousRefreshGraceUntil: { type: Date, default: null },
    accessExpiresAt: { type: Date, required: true },
    refreshExpiresAt: { type: Date, required: true },
    lastRotatedAt: { type: Date, required: true, default: Date.now },
    rotationCount: { type: Number, default: 0 },
    userAgent: { type: String, default: '' },
    ip: { type: String, default: '' },
    revoked: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

SessionSchema.index({ learnerEmail: 1, revoked: 1 });
SessionSchema.index({ refreshExpiresAt: 1 }, { expireAfterSeconds: 0 });

export const SessionModel =
  mongoose.models.Session || mongoose.model('Session', SessionSchema);
