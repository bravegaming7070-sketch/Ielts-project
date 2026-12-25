import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Layers,
  Plus,
  RotateCw,
  Search,
  Shuffle,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useApp } from '../../controllers/AppController';
import type { FlashcardDeck } from '../../models/ielts.types';

export const FlashcardsPage: React.FC = () => {
  const { decks, removeCardFromDeck, openFlashcardModalWithTerm } = useApp();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [activeDeckId, setActiveDeckId] = useState<string | null>(searchParams.get('deck'));
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knownIds, setKnownIds] = useState<Record<string, boolean>>({});
  const [shuffledOrder, setShuffledOrder] = useState<number[] | null>(null);
  const [cardError, setCardError] = useState<string | null>(null);

  useEffect(() => {
    const paramDeck = searchParams.get('deck');
    if (paramDeck) setActiveDeckId(paramDeck);
  }, [searchParams]);

  const categories = ['All', 'Your Saved Sets', 'IELTS Core Vocabulary', 'Topic Vocabulary', 'Band 8+ Collocations'];

  const filteredDecks = useMemo(
    () =>
      decks.filter(
        (d) =>
          (category === 'All' || d.category === category) &&
          (!search.trim() ||
            d.title.toLowerCase().includes(search.trim().toLowerCase()) ||
            d.description.toLowerCase().includes(search.trim().toLowerCase())),
      ),
    [decks, category, search],
  );

  const activeDeck: FlashcardDeck | undefined = decks.find((d) => d.id === activeDeckId);

  const orderedCards = useMemo(() => {
    if (!activeDeck) return [];
    if (!shuffledOrder || shuffledOrder.length !== activeDeck.cards.length) return activeDeck.cards;
    return shuffledOrder.map((idx) => activeDeck.cards[idx]).filter(Boolean);
  }, [activeDeck, shuffledOrder]);

  const currentCard = orderedCards[cardIndex];

  const speakWord = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };

  const startDeck = (deckId: string) => {
    setActiveDeckId(deckId);
    setCardIndex(0);
    setFlipped(false);
    setShuffledOrder(null);
  };

  const handleShuffle = () => {
    if (!activeDeck) return;
    const idxs = activeDeck.cards.map((_, i) => i);
    for (let i = idxs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [idxs[i], idxs[j]] = [idxs[j], idxs[i]];
    }
    setShuffledOrder(idxs);
    setCardIndex(0);
    setFlipped(false);
  };

  if (activeDeck) {
    const masteredCount = activeDeck.cards.filter((c) => knownIds[c.id]).length;
    return (
      <main className="lb-page">
        <div className="lb-container" style={{ maxWidth: 820 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
            <button type="button" className="lb-icon-btn" onClick={() => setActiveDeckId(null)}>
              <ArrowLeft size={15} /> All Flashcard Decks
            </button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="lb-icon-btn" onClick={handleShuffle}>
                <Shuffle size={14} /> Shuffle
              </button>
              <button
                type="button"
                className="lb-btn"
                style={{ padding: '7px 14px', fontSize: '0.84rem' }}
                onClick={() => openFlashcardModalWithTerm('')}
              >
                <Plus size={14} /> Add Card
              </button>
            </div>
          </div>

          <h1 className="lb-title" style={{ marginBottom: 6 }}>{activeDeck.title}</h1>
          <p style={{ color: 'var(--lb-muted)', marginBottom: 22 }}>
            Card {orderedCards.length > 0 ? cardIndex + 1 : 0} of {orderedCards.length} · Mastered {masteredCount}/{activeDeck.cards.length}
          </p>

          {currentCard ? (
            <>
              <div
                onClick={() => setFlipped((f) => !f)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    setFlipped((f) => !f);
                  }
                }}
                style={{
                  minHeight: 280,
                  borderRadius: 28,
                  padding: 36,
                  border: '1.5px solid var(--lb-line)',
                  background: flipped ? 'var(--lb-blue-wash)' : '#fff',
                  boxShadow: 'var(--lb-shadow)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center',
                  textAlign: 'center',
                  cursor: 'pointer',
                  position: 'relative',
                }}
              >
                <span style={{ position: 'absolute', top: 18, left: 22, fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--lb-muted)' }}>
                  {flipped ? 'Definition & Example' : 'Term (Click to Flip)'}
                </span>
                <button
                  type="button"
                  className="lb-icon-btn"
                  style={{ position: 'absolute', top: 14, right: 16 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    speakWord(flipped ? currentCard.definition : currentCard.term);
                  }}
                >
                  <Volume2 size={14} /> Hear
                </button>

                {!flipped ? (
                  <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--lb-ink)' }}>
                    {currentCard.term}
                  </div>
                ) : (
                  <div style={{ maxWidth: 560 }}>
                    <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--lb-ink)', marginBottom: 12 }}>
                      {currentCard.definition}
                    </div>
                    {currentCard.example && (
                      <p style={{ margin: 0, fontStyle: 'italic', color: 'var(--lb-text)' }}>
                        “{currentCard.example}”
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginTop: 20 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="lb-icon-btn"
                    disabled={cardIndex === 0}
                    onClick={() => {
                      setCardIndex((i) => Math.max(0, i - 1));
                      setFlipped(false);
                    }}
                  >
                    <ArrowLeft size={15} /> Previous
                  </button>
                  <button
                    type="button"
                    className="lb-icon-btn"
                    onClick={() => setFlipped((f) => !f)}
                  >
                    <RotateCw size={15} /> Flip
                  </button>
                  <button
                    type="button"
                    className="lb-icon-btn"
                    disabled={cardIndex >= orderedCards.length - 1}
                    onClick={() => {
                      setCardIndex((i) => Math.min(orderedCards.length - 1, i + 1));
                      setFlipped(false);
                    }}
                  >
                    Next <ArrowRight size={15} />
                  </button>
                </div>

                <button
                  type="button"
                  className={`lb-btn ${knownIds[currentCard.id] ? 'lb-btn-dark' : ''}`}
                  style={{ padding: '9px 18px', fontSize: '0.86rem' }}
                  onClick={() => {
                    setKnownIds((k) => ({ ...k, [currentCard.id]: !k[currentCard.id] }));
                    if (cardIndex < orderedCards.length - 1) {
                      setCardIndex((i) => i + 1);
                      setFlipped(false);
                    }
                  }}
                >
                  <Check size={15} /> {knownIds[currentCard.id] ? 'Mastered' : 'Mark Mastered'}
                </button>
              </div>
            </>
          ) : (
            <p style={{ color: 'var(--lb-muted)' }}>This deck has no cards yet.</p>
          )}

          {/* Deck Card List */}
          <div style={{ marginTop: 36 }}>
            <h3 style={{ color: 'var(--lb-ink)' }}>Cards in This Set ({orderedCards.length})</h3>
            {cardError && (
              <p style={{ margin: '0 0 10px', color: 'var(--lb-red)', fontSize: '0.84rem', fontWeight: 600 }}>
                {cardError}
              </p>
            )}
            <div style={{ display: 'grid', gap: 10 }}>
              {orderedCards.map((c, idx) => (
                <div
                  key={c.id}
                  style={{
                    padding: '12px 16px',
                    borderRadius: 14,
                    border: '1px solid var(--lb-line)',
                    background: '#fff',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <div
                    style={{ cursor: 'pointer', flex: 1 }}
                    onClick={() => {
                      setCardIndex(idx);
                      setFlipped(false);
                    }}
                  >
                    <strong style={{ color: 'var(--lb-ink)' }}>{c.term}</strong>
                    <div style={{ fontSize: '0.86rem', color: 'var(--lb-muted)' }}>{c.definition}</div>
                  </div>
                  {activeDeck.isUserCreated && (
                    <button
                      type="button"
                      className="lb-icon-btn"
                      onClick={async () => {
                        setCardError(null);
                        const res = await removeCardFromDeck(activeDeck.id, c.id);
                        if (!res.ok) {
                          setCardError(res.error || 'Could not remove card.');
                          return;
                        }
                        if (cardIndex >= orderedCards.length - 1 && cardIndex > 0) {
                          setCardIndex((i) => Math.max(0, i - 1));
                        }
                      }}
                      aria-label={`Remove ${c.term}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="lb-page">
      <div className="lb-container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginBottom: 28 }}>
          <div>
            <p className="lb-eyebrow">Active Recall</p>
            <h1 className="lb-title">IELTS Vocabulary Flashcards</h1>
            <p className="lb-lead" style={{ maxWidth: 680 }}>
              Review curated Academic Word List decks or select text anywhere in a reading passage to create your own
              custom flashcard sets.
            </p>
          </div>
          <button
            type="button"
            className="lb-btn"
            onClick={() => openFlashcardModalWithTerm('', true)}
          >
            <Plus size={16} /> Create Custom Set
          </button>
        </div>

        {/* Search & Filter */}
        <div className="lb-panel" style={{ padding: 18, borderRadius: 20, marginBottom: 28, display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                style={{
                  padding: '7px 14px',
                  borderRadius: 999,
                  border: category === cat ? '1px solid var(--lb-red)' : '1px solid var(--lb-line)',
                  background: category === cat ? 'var(--lb-red)' : '#fff',
                  color: category === cat ? '#fff' : 'var(--lb-ink)',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                {cat}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff', border: '1px solid #cbd5e1', borderRadius: 10, padding: '6px 12px' }}>
            <Search size={15} color="#64748b" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search flashcard sets..."
              style={{ border: 0, outline: 0, fontSize: '0.88rem' }}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18 }}>
          {filteredDecks.map((deck) => (
            <article
              key={deck.id}
              style={{
                padding: 24,
                borderRadius: 22,
                border: '1px solid var(--lb-line)',
                background: '#fff',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 800, padding: '4px 10px', borderRadius: 999, background: 'var(--lb-blue-wash)', color: 'var(--lb-blue-accent)' }}>
                  {deck.category}
                </span>
                <span style={{ fontSize: '0.82rem', color: 'var(--lb-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Layers size={14} /> {deck.cards.length} cards
                </span>
              </div>
              <h2 style={{ margin: 0, fontSize: '1.08rem', color: 'var(--lb-ink)' }}>{deck.title}</h2>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--lb-muted)', flexGrow: 1 }}>{deck.description}</p>
              <div>
                <button type="button" className="lb-btn" style={{ padding: '9px 18px', fontSize: '0.84rem' }} onClick={() => startDeck(deck.id)}>
                  Learn Deck <ArrowRight size={15} />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
};
