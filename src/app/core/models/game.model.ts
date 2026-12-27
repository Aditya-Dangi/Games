export type GameCategory = 'word' | 'reflex' | 'strategy' | 'logic' | 'memory' | 'board';

export type GameId =
  | 'hangman'
  | 'bubble-game'
  | 'stone-paper-scissors'
  | 'sudoku'
  | 'memory-matcher'
  | 'snake-ladder'
  | 'tic-tac-toe'
  | 'block-fit'
  | 'fruit-merge'
  | '2048'
  | 'queens'
  | 'water-sort'
  | 'word-groups'
  | 'chess'
  | 'ludo'
  | 'four-in-a-row'
  | 'snake'
  | 'falling-blocks'
  | 'minesweeper'
  | 'sky-hop';

export interface Game {
  id: GameId;
  title: string;
  tagline: string;
  /** One line shown under the title on the game's own page. */
  rules: string;
  /** What the AI does in this game, where there is one. */
  ai?: string;
  route: string;
  category: GameCategory;
  accentVar: string;
  difficulty: 1 | 2 | 3;
  /** Shortest and longest usual game, in minutes. */
  minutes: readonly [number, number];
  /** The most who can play. */
  players: 1 | 2 | 4;
  /** One of the games everybody is playing these days. */
  popular?: boolean;
  /** Whether the AI can take the second seat. */
  vsAi: boolean;
  /** Extra words the game finder should recognise. */
  keywords: readonly string[];
}

export const CATEGORY_LABELS: Record<GameCategory, string> = {
  word: 'Word',
  reflex: 'Reflex',
  strategy: 'Strategy',
  logic: 'Logic',
  memory: 'Memory',
  board: 'Board',
};

export function playTimeLabel(game: Game): string {
  const [shortest, longest] = game.minutes;
  return shortest === longest ? `${shortest} min` : `${shortest}–${longest} min`;
}

export function playersLabel(game: Game): string {
  if (game.players === 1) return 'Solo';
  const people = game.players === 2 ? '2 players' : `2–${game.players} players`;
  return game.vsAi ? `${people} or AI` : people;
}
