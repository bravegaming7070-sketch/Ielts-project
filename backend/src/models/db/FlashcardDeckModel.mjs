import mongoose from 'mongoose';

const flashcardItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    term: { type: String, required: true },
    definition: { type: String, required: true },
    example: { type: String },
  },
  { _id: false },
);

const flashcardDeckSchema = new mongoose.Schema(
  {
    deckId: { type: String, required: true, unique: true, index: true },
    learnerEmail: { type: String, lowercase: true, trim: true, default: 'default', index: true },
    title: { type: String, required: true },
    category: { type: String, required: true },
    description: { type: String, default: '' },
    isUserCreated: { type: Boolean, default: false },
    cards: { type: [flashcardItemSchema], default: [] },
  },
  { timestamps: true },
);

export const FlashcardDeckModel =
  mongoose.models.FlashcardDeck || mongoose.model('FlashcardDeck', flashcardDeckSchema);
