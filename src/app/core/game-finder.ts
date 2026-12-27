import { GAMES } from './data/games.data';
import { CATEGORY_LABELS, Game } from './models/game.model';

export interface GameMatch {
  game: Game;
  score: number;
  /** Why this game was suggested, e.g. "Short · For two". */
  reasons: string[];
}

interface Intent {
  words: readonly string[];
  reason: string;
  weight: number;
  fits: (game: Game) => boolean;
}

/** Everyday words, and what they say about the game someone wants. */
const INTENTS: readonly Intent[] = [
  {
    words: ['quick', 'short', 'fast', 'break', 'hurry'],
    reason: 'Short',
    weight: 3,
    fits: (game) => game.minutes[1] <= 3,
  },
  {
    words: ['long', 'deep', 'slow', 'evening'],
    reason: 'Takes a while',
    weight: 3,
    fits: (game) => game.minutes[1] >= 10,
  },
  {
    words: [
      'friend',
      'friends',
      'two',
      'together',
      'brother',
      'sister',
      'partner',
      'multiplayer',
      'us',
      'someone',
    ],
    reason: 'For two',
    weight: 4,
    fits: (game) => game.players > 1,
  },
  {
    words: ['family', 'group', 'party', 'four', 'everyone'],
    reason: 'For up to four',
    weight: 4,
    fits: (game) => game.players === 4,
  },
  {
    words: ['popular', 'trending', 'viral', 'new', 'latest', 'modern'],
    reason: 'Popular now',
    weight: 4,
    fits: (game) => game.popular === true,
  },
  {
    words: ['alone', 'solo', 'single', 'myself', 'one'],
    reason: 'Works alone',
    weight: 3,
    fits: (game) => game.players === 1 || game.vsAi,
  },
  {
    words: ['ai', 'computer', 'bot', 'robot', 'machine'],
    reason: 'Has an AI opponent',
    weight: 4,
    fits: (game) => game.vsAi,
  },
  {
    words: ['think', 'thinking', 'brain', 'smart', 'logic', 'puzzle', 'clever'],
    reason: 'Makes you think',
    weight: 3,
    fits: (game) => game.category === 'logic' || game.category === 'strategy',
  },
  {
    words: ['easy', 'chill', 'relax', 'relaxing', 'relaxed', 'simple', 'casual', 'kids', 'calm'],
    reason: 'Easy going',
    weight: 3,
    fits: (game) => game.difficulty === 1,
  },
  {
    words: ['hard', 'difficult', 'challenge', 'challenging', 'tough'],
    reason: 'A challenge',
    weight: 3,
    fits: (game) => game.difficulty === 3,
  },
];

/** Ways of writing how many are playing, as words the rest of the finder knows. */
const HEADCOUNTS: readonly [RegExp, string][] = [
  [/\b2\s*(?:v|vs)\s*2\b/g, ' 2v2 everyone '],
  [/\b1\s*(?:v|vs)\s*1\b/g, ' two '],
  [/\b4\s*(?=players?\b|people\b|friends\b)/g, ' everyone 2v2 '],
  [/\b3\s*(?=players?\b|people\b|friends\b)/g, ' everyone '],
  [/\b2\s*(?=players?\b|people\b|friends\b)/g, ' two '],
  [/\b1\s*(?=players?\b)/g, ' single '],
];

/** Words that say nothing about which game is wanted. */
const FILLER = new Set(
  'a an the i me my we want wanna need to play find some something game games with for and or in of on it is can min mins minute minutes player players people'.split(
    ' ',
  ),
);

function scoreGame(game: Game, words: readonly string[], minutes: number | null): GameMatch {
  const reasons: string[] = [];
  let score = 0;

  for (const intent of INTENTS) {
    if (!words.some((word) => intent.words.includes(word)) || !intent.fits(game)) continue;
    score += intent.weight;
    reasons.push(intent.reason);
  }

  if (minutes !== null && game.minutes[0] <= minutes) {
    // The closer a game comes to filling the time, the better it fits.
    score += game.minutes[1] <= minutes ? 3 : 1;
    if (game.minutes[1] <= minutes) reasons.push(`Fits in ${minutes} min`);
  }

  const title = game.title.toLowerCase();
  const about = [...game.keywords, CATEGORY_LABELS[game.category].toLowerCase()];
  for (const word of words) {
    if (title.split(/[^a-z0-9]+/).some((part) => part.startsWith(word))) score += 6;
    else if (word.length > 1 && about.some((keyword) => keyword.startsWith(word))) score += 4;
  }

  return { game, score, reasons };
}

/**
 * Finds games from a plain sentence such as "something quick with a friend".
 * It runs on this list of words, not a language model, so it answers instantly.
 * An empty query returns every game.
 */
export function findGames(query: string): GameMatch[] {
  const text = HEADCOUNTS.reduce((all, [way, word]) => all.replace(way, word), query.toLowerCase());
  // Amounts of time are read on their own, so only names such as "2048" keep their digits.
  const words = (text.match(/[a-z0-9]+/g) ?? []).filter(
    (word) => !FILLER.has(word) && !/^\d{1,2}(m|mins?|minutes?)?$/.test(word),
  );
  const time = text.match(/(\d+)\s*(?:m\b|min)/);
  const minutes = time ? Number(time[1]) : null;
  const matches = GAMES.map((game) => scoreGame(game, words, minutes));

  if (!text.trim()) return matches;
  return matches.filter((match) => match.score > 0).sort((a, b) => b.score - a.score);
}
