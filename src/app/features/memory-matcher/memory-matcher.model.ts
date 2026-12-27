export type MemoryDifficulty = 'easy' | 'medium' | 'hard';

export interface MemorySymbol {
  name: string;
  /** Drawn in a 24×24 box. */
  path: string;
  colour: string;
}

export interface MemoryCard {
  id: number;
  symbol: MemorySymbol;
  flipped: boolean;
  matched: boolean;
}

export const MEMORY_SYMBOLS: readonly MemorySymbol[] = [
  {
    name: 'Star',
    colour: '#c98a00',
    path: 'M12 2l2.9 6.6 7.1.7-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.3l7.1-.7Z',
  },
  {
    name: 'Heart',
    colour: '#d6336c',
    path: 'M12 21C5 15.5 2 12 2 8a5 5 0 0 1 10-1.5A5 5 0 0 1 22 8c0 4-3 7.5-10 13Z',
  },
  {
    name: 'Drop',
    colour: '#1c7ed6',
    path: 'M12 2c4 5 7 8.5 7 12.5a7 7 0 0 1-14 0C5 10.5 8 7 12 2Z',
  },
  { name: 'Bolt', colour: '#e8590c', path: 'M13.5 2 4 13.5h6.5L9 22l10-12.5h-6.5Z' },
  {
    name: 'Ring',
    colour: '#0b0e0d',
    path: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 5a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z',
  },
  {
    name: 'Flower',
    colour: '#7048e8',
    path: 'M12 2a5 5 0 0 1 5 5 5 5 0 0 1 0 10 5 5 0 0 1-10 0A5 5 0 0 1 7 7a5 5 0 0 1 5-5Z',
  },
  { name: 'Moon', colour: '#3b5bdb', path: 'M20 14.5A9 9 0 1 1 10 3a7.5 7.5 0 0 0 10 11.5Z' },
  { name: 'Hexagon', colour: '#0c8599', path: 'M12 2l8.7 5v10L12 22l-8.7-5V7Z' },
  { name: 'Plus', colour: '#2b8a3e', path: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z' },
  { name: 'Triangle', colour: '#a61e4d', path: 'M12 3l10 18H2Z' },
  { name: 'Diamond', colour: '#5c940d', path: 'M12 2l9 10-9 10-9-10Z' },
  { name: 'Arch', colour: '#862e9c', path: 'M3 21V12a9 9 0 0 1 18 0v9h-6v-9a3 3 0 0 0-6 0v9Z' },
];

export const MEMORY_PAIRS: Record<MemoryDifficulty, number> = {
  easy: 6,
  medium: 8,
  hard: 12,
};

export const MEMORY_COLUMNS: Record<MemoryDifficulty, number> = {
  easy: 4,
  medium: 4,
  hard: 6,
};
