export interface ToolCatalogEntry {
  id: string;
  title: string;
  group: 'Writing & Speaking' | 'Band Score Calculators' | 'English & Study Tools';
  route: string;
  description: string;
  theme: 'blue' | 'purple' | 'orange' | 'green' | 'red';
}

export const TOOL_CATALOG: ToolCatalogEntry[] = [
  {
    id: 'writing-evaluator',
    title: 'Writing Task 1 & 2 Evaluator',
    group: 'Writing & Speaking',
    route: '/tools/writing-evaluator',
    description: 'Paste your essay or report for instant word count, cohesion, vocabulary, and band estimate feedback.',
    theme: 'orange',
  },
  {
    id: 'speaking-studio',
    title: 'Speaking Mock & Cue Card Lab',
    group: 'Writing & Speaking',
    route: '/test/speaking/speaking-urban-life',
    description: 'Timed Part 1, Part 2 (1-min prep + 2-min speak), and Part 3 prompts with browser audio recording.',
    theme: 'green',
  },
  {
    id: 'grammar-improver',
    title: 'Grammar & Academic Text Improver',
    group: 'English & Study Tools',
    route: '/tools/grammar-improver',
    description: 'Analyze clarity, passive voice, repetition, and upgrade casual phrasing into Band 8+ academic prose.',
    theme: 'purple',
  },
  {
    id: 'paraphrase-lab',
    title: 'Academic Paraphrase Lab',
    group: 'English & Study Tools',
    route: '/tools/paraphrase-lab',
    description: 'Practice rewriting Task 2 openings and Reading stems with verified academic synonyms.',
    theme: 'blue',
  },
  {
    id: 'dictation-shadowing',
    title: 'Dictation & Shadowing Studio',
    group: 'English & Study Tools',
    route: '/tools/dictation',
    description: 'Listen to spoken sentences at adjustable speed, type what you hear, and check exact word diff.',
    theme: 'red',
  },
  {
    id: 'calc-overall',
    title: 'Overall Band Score Calculator',
    group: 'Band Score Calculators',
    route: '/calculators/overall',
    description: 'Official 4-skill average calculator with .25/.75 rounding and CEFR level mapping.',
    theme: 'red',
  },
  {
    id: 'calc-listening',
    title: 'Listening Band Calculator',
    group: 'Band Score Calculators',
    route: '/calculators/listening',
    description: 'Convert raw Listening scores (0–40) into official IELTS band scores.',
    theme: 'purple',
  },
  {
    id: 'calc-reading',
    title: 'Reading Band Calculator',
    group: 'Band Score Calculators',
    route: '/calculators/reading',
    description: 'Convert Academic or General Training Reading scores (0–40) into band scores.',
    theme: 'blue',
  },
  {
    id: 'calc-writing',
    title: 'Writing Band Calculator',
    group: 'Band Score Calculators',
    route: '/calculators/writing',
    description: 'Compute Task Achievement, Coherence, Lexical Resource, and Grammar averages.',
    theme: 'orange',
  },
  {
    id: 'calc-speaking',
    title: 'Speaking Band Calculator',
    group: 'Band Score Calculators',
    route: '/calculators/speaking',
    description: 'Compute Fluency, Vocabulary, Grammar, and Pronunciation band scores.',
    theme: 'green',
  },
  {
    id: 'flashcards',
    title: 'Flashcards Studio',
    group: 'English & Study Tools',
    route: '/flashcards',
    description: 'Flip-card active recall decks plus instant highlight-to-flashcard saving on any reading page.',
    theme: 'blue',
  },
];

export interface DictationExercise {
  id: string;
  level: string;
  title: string;
  text: string;
}

export const DICTATION_EXERCISES: DictationExercise[] = [
  {
    id: 'dict-1',
    level: 'Band 6.5',
    title: 'Urban Transit Investment',
    text: 'Expanding reliable metro networks significantly reduces congestion across inner-city corridors.',
  },
  {
    id: 'dict-2',
    level: 'Band 7.5',
    title: 'Renewable Grid Storage',
    text: 'Although solar output fluctuates seasonally, grid-scale battery storage stabilizes evening electricity supply.',
  },
  {
    id: 'dict-3',
    level: 'Band 8.0',
    title: 'Academic Evidence Criteria',
    text: 'Researchers corroborated those laboratory findings using longitudinal measurements collected over three consecutive summers.',
  },
];

export interface DailyChallengeQuestion {
  id: number;
  skill: 'Vocabulary' | 'Grammar' | 'Reading Logic' | 'Academic Collocation';
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export const DAILY_CHALLENGE_QUESTIONS: DailyChallengeQuestion[] = [
  {
    id: 1,
    skill: 'Academic Collocation',
    prompt: 'Choose the most natural academic verb to complete: "Green roofs help ______ the urban heat island effect."',
    options: ['mitigate', 'decline', 'shorten', 'cure'],
    answerIndex: 0,
    explanation: '"Mitigate" collocates directly with problems, risks, or environmental effects.',
  },
  {
    id: 2,
    skill: 'Grammar',
    prompt: 'Select the grammatically accurate sentence for Writing Task 2:',
    options: [
      'Despite of high costs, many cities invest in rail.',
      'Although the costs are high, many cities invest in rail.',
      'Whereas the high costs, many cities invest in rail.',
      'In spite the high costs, many cities invest in rail.',
    ],
    answerIndex: 1,
    explanation: '"Although" introduces a full clause (subject + verb); "Despite" takes a noun phrase without "of".',
  },
  {
    id: 3,
    skill: 'Reading Logic',
    prompt:
      'Passage says: "Preliminary trials showed modest gains, yet long-term results remain inconclusive." Statement: "Long-term trials proved the method works."',
    options: ['TRUE', 'FALSE', 'NOT GIVEN'],
    answerIndex: 1,
    explanation: 'The statement directly contradicts "remain inconclusive", so the answer is FALSE.',
  },
  {
    id: 4,
    skill: 'Vocabulary',
    prompt: 'Which word is closest in meaning to "worsen an existing problem"?',
    options: ['substantiate', 'exacerbate', 'alleviate', 'consolidate'],
    answerIndex: 1,
    explanation: '"Exacerbate" means to make an existing problem or negative situation worse.',
  },
  {
    id: 5,
    skill: 'Grammar',
    prompt: 'Which IELTS overall score rounds to Band 7.0? (Average of 4 skills)',
    options: ['6.625', '6.75', '6.25', '6.375'],
    answerIndex: 1,
    explanation: 'Under official IELTS rounding rules, .75 rounds up to the next whole band (6.75 -> 7.0).',
  },
];
