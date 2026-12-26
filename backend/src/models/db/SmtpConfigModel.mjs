import mongoose from 'mongoose';

const smtpConfigSchema = new mongoose.Schema(
  {
    configKey: { type: String, default: 'default', unique: true, index: true },
    host: { type: String, default: '' },
    port: { type: Number, default: 587 },
    secure: { type: Boolean, default: false },
    user: { type: String, default: '' },
    pass: { type: String, default: '', select: false },
    fromEmail: { type: String, default: 'noreply@lexiband.local' },
    fromName: { type: String, default: 'LexiBand IELTS Platform' },
    updatedBy: { type: String, default: '' },
  },
  { timestamps: true, collection: 'smtpconfigs' },
);

export const SmtpConfigModel =
  mongoose.models.SmtpConfig || mongoose.model('SmtpConfig', smtpConfigSchema);
