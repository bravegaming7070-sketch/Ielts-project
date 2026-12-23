import path from 'node:path';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { connectDatabase, isDatabaseConnected } from '../config/database.mjs';
import { SERVER_CONFIG } from '../config/envConfig.mjs';
import { LearnerProfileModel } from '../models/db/LearnerProfileModel.mjs';
import { hashPassword } from '../utils/authHelpers.mjs';

export async function seedAdminUser() {
  if (!isDatabaseConnected()) {
    throw new Error('MongoDB is not connected.');
  }

  const email = SERVER_CONFIG.adminSeed.email;
  const password = SERVER_CONFIG.adminSeed.password;
  if (!email || !password) {
    throw new Error('ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD must be set in .env');
  }

  const passwordHash = hashPassword(password);
  const adminDoc = await LearnerProfileModel.findOneAndUpdate(
    { email },
    {
      $set: {
        email,
        name: 'Platform Admin',
        role: 'admin',
        passwordHash,
        targetBand: 9.0,
        isPro: true,
      },
    },
    { upsert: true, returnDocument: 'after' },
  ).lean();

  return {
    email: adminDoc.email,
    name: adminDoc.name,
    role: adminDoc.role,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')) || (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)) {
  const ok = await connectDatabase();
  if (!ok) {
    console.error('[LexiBand Admin Seed] Could not connect to MongoDB.');
    process.exit(1);
  }
  try {
    const result = await seedAdminUser();
    console.log(`[LexiBand Admin Seed] Seeded admin account: ${result.email} (role=${result.role})`);
  } finally {
    await mongoose.disconnect();
  }
}
