import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { connectDatabase, isDatabaseConnected } from '../config/database.mjs';
import { FlashcardDeckModel } from '../models/db/FlashcardDeckModel.mjs';
import { PracticeTestModel } from '../models/db/PracticeTestModel.mjs';
import { TestAttemptModel } from '../models/db/TestAttemptModel.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const seedJsonPath = path.join(__dirname, 'defaultBank.json');

let cachedSeedData = null;
export function loadDefaultSeedBank() {
  if (!cachedSeedData) {
    cachedSeedData = JSON.parse(fs.readFileSync(seedJsonPath, 'utf8'));
  }
  return cachedSeedData;
}

export async function ensureDatabaseSeeded() {
  if (!isDatabaseConnected()) return { seeded: false, reason: 'db_disconnected' };

  const bank = loadDefaultSeedBank();
  const testDocs = [
    ...bank.readingTests.map((t) => ({ skill: 'reading', item: t })),
    ...bank.listeningTests.map((t) => ({ skill: 'listening', item: t })),
    ...bank.writingPrompts.map((t) => ({ skill: 'writing', item: t })),
    ...bank.speakingTests.map((t) => ({ skill: 'speaking', item: t })),
  ];

  await PracticeTestModel.bulkWrite(
    testDocs.map(({ skill, item }) => ({
      updateOne: {
        filter: { testId: item.id },
        update: {
          $setOnInsert: {
            testId: item.id,
            skill,
            title: item.title,
            category: item.category || item.topic || undefined,
            taskType: item.taskType || undefined,
            isCustom: false,
            payload: item,
          },
        },
        upsert: true,
      },
    })),
  );

  await FlashcardDeckModel.bulkWrite(
    bank.flashcardDecks.map((deck) => ({
      updateOne: {
        filter: { deckId: deck.id },
        update: {
          $setOnInsert: {
            deckId: deck.id,
            learnerEmail: 'default',
            title: deck.title,
            category: deck.category,
            description: deck.description || '',
            isUserCreated: Boolean(deck.isUserCreated),
            cards: deck.cards || [],
          },
        },
        upsert: true,
      },
    })),
  );

  // Remove legacy sample/guest attempts so new accounts start with an empty IELTS history
  await TestAttemptModel.deleteMany({
    $or: [{ attemptId: { $in: ['seed-1', 'seed-2'] } }, { learnerEmail: 'guest@lexiband.local' }],
  });

  return {
    seeded: true,
    testsCount: await PracticeTestModel.countDocuments(),
    decksCount: await FlashcardDeckModel.countDocuments(),
    attemptsCount: await TestAttemptModel.countDocuments(),
  };
}

// Allow standalone `node backend/src/seed/seedDatabase.mjs` execution
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const connected = await connectDatabase();
  if (!connected) {
    console.error('[LexiBand Seed] Could not connect to MongoDB.');
    process.exit(1);
  }
  const summary = await ensureDatabaseSeeded();
  console.log('[LexiBand Seed] Complete:', JSON.stringify(summary));
  process.exit(0);
}
