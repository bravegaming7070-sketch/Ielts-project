import type { FlashcardDeck } from './ielts.types';

export const INITIAL_FLASHCARD_DECKS: FlashcardDeck[] = [
  {
    id: 'awl-core',
    title: 'IELTS Academic Word List — High-Frequency Verbs',
    category: 'IELTS Core Vocabulary',
    description: 'Essential academic verbs used across Reading passages and Writing Task 2 arguments.',
    cards: [
      {
        id: 'c1',
        term: 'mitigate',
        definition: 'To make something harmful, unpleasant, or severe less intense or serious.',
        example: 'Urban tree canopies help mitigate the urban heat island effect.',
      },
      {
        id: 'c2',
        term: 'exacerbate',
        definition: 'To make an existing problem, bad situation, or negative feeling worse.',
        example: 'Unplanned concrete sprawl can exacerbate summer flooding.',
      },
      {
        id: 'c3',
        term: 'substantiate',
        definition: 'To provide evidence or facts that prove a claim is true.',
        example: 'Researchers substantiated the theory using acoustic sensors.',
      },
      {
        id: 'c4',
        term: 'corroborate',
        definition: 'To confirm or support a statement, theory, or finding with independent evidence.',
        example: 'Later field trials corroborated the team’s initial lab results.',
      },
      {
        id: 'c5',
        term: 'proliferate',
        definition: 'To increase rapidly in number or multiply widely.',
        example: 'Community repair hubs have proliferated across European cities since 2009.',
      },
    ],
  },
  {
    id: 'band8-collocations',
    title: 'Band 8+ Task 2 Collocations & Discourse Markers',
    category: 'Band 8+ Collocations',
    description: 'Natural multi-word expressions that boost Lexical Resource and Coherence.',
    cards: [
      {
        id: 'b1',
        term: 'a compelling argument',
        definition: 'A strong, persuasive reason supported by clear logic or evidence.',
        example: 'There is a compelling argument for combining vocational training with critical inquiry.',
      },
      {
        id: 'b2',
        term: 'shortsighted policy',
        definition: 'A decision focused only on immediate gains while ignoring long-term harm.',
        example: 'Cutting arts funding entirely would be a shortsighted policy.',
      },
      {
        id: 'b3',
        term: 'disproportionate impact',
        definition: 'An effect that is much larger or heavier on one group than on others.',
        example: 'Indoor smoke has a disproportionate impact on rural households.',
      },
      {
        id: 'b4',
        term: 'long-term viability',
        definition: 'Ability of a system or project to keep working successfully over time.',
        example: 'Equipment maintenance costs threaten the long-term viability of some designs.',
      },
    ],
  },
  {
    id: 'topic-environment',
    title: 'Environment, Energy & Urbanization',
    category: 'Topic Vocabulary',
    description: 'High-value domain vocabulary for Reading, Listening, and Essay topics.',
    cards: [
      {
        id: 'e1',
        term: 'transpiration',
        definition: 'The process by which moisture evaporates from plant leaves into the air.',
        example: 'Leaf transpiration gently cools the air around upper balconies.',
      },
      {
        id: 'e2',
        term: 'atmospheric pressure',
        definition: 'Normal ambient air pressure without high mechanical compression.',
        example: 'Newer membrane units operate safely at atmospheric pressure.',
      },
      {
        id: 'e3',
        term: 'landfill diversion',
        definition: 'Keeping usable or recyclable materials out of waste dumps.',
        example: 'Repair cafes promote landfill diversion alongside neighborhood connection.',
      },
      {
        id: 'e4',
        term: 'microclimate',
        definition: 'The localized climate of a small area, such as a shaded street or courtyard.',
        example: 'Vertical greenery establishes cooler microclimates on glass facades.',
      },
    ],
  },
];
