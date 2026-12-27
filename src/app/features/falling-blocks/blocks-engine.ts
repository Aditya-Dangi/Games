import { shuffle } from '../../core/util/util';

export const COLS = 10;
export const ROWS = 20;

export type Kind = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
/** Row by row from the top. Each filled square remembers its piece. */
export type Well = readonly (Kind | null)[];

export interface Piece {
  kind: Kind;
  turn: number;
  row: number;
  col: number;
}

export const COLOURS: Record<Kind, string> = {
  I: '#6cc9f5',
  O: '#f3c34d',
  T: '#b79bff',
  S: '#8fd66b',
  Z: '#ff6f6f',
  J: '#5d8dff',
  L: '#ff9d47',
};

const PICTURES: Record<Kind, readonly string[]> = {
  I: ['....', '####', '....', '....'],
  O: ['##', '##'],
  T: ['.#.', '###', '...'],
  S: ['.##', '##.', '...'],
  Z: ['##.', '.##', '...'],
  J: ['#..', '###', '...'],
  L: ['..#', '###', '...'],
};

export type Offset = readonly [row: number, col: number];

/** The squares of every piece in each of its four turns. */
const SQUARES = Object.fromEntries(
  Object.entries(PICTURES).map(([kind, picture]) => {
    const size = picture.length;
    let squares = picture.flatMap((line, row) =>
      [...line].flatMap((mark, col) => (mark === '#' ? [[row, col] as Offset] : [])),
    );
    const turns: Offset[][] = [];
    for (let turn = 0; turn < 4; turn++) {
      turns.push(squares);
      squares = squares.map(([row, col]) => [col, size - 1 - row] as Offset);
    }
    return [kind, turns];
  }),
) as Record<Kind, Offset[][]>;

/** Where a turned piece may shift to if it does not fit where it is. */
const KICKS: readonly Offset[] = [
  [0, 0],
  [0, -1],
  [0, 1],
  [-1, 0],
  [-1, -1],
  [-1, 1],
  [0, -2],
  [0, 2],
];

export function squaresOf({ kind, turn, row, col }: Piece): Offset[] {
  return SQUARES[kind][turn].map(([r, c]) => [row + r, col + c]);
}

export function shapeOf(kind: Kind): readonly Offset[] {
  return SQUARES[kind][0];
}

export function fits(well: Well, piece: Piece): boolean {
  return squaresOf(piece).every(
    ([row, col]) => col >= 0 && col < COLS && row < ROWS && (row < 0 || !well[row * COLS + col]),
  );
}

export function newPiece(kind: Kind): Piece {
  return { kind, turn: 0, row: kind === 'I' ? -1 : 0, col: kind === 'O' ? 4 : 3 };
}

export function turned(well: Well, piece: Piece): Piece | null {
  for (const [row, col] of KICKS) {
    const next = {
      ...piece,
      turn: (piece.turn + 1) % 4,
      row: piece.row + row,
      col: piece.col + col,
    };
    if (fits(well, next)) return next;
  }
  return null;
}

/** The piece where it would land if dropped now. */
export function dropped(well: Well, piece: Piece): Piece {
  let landed = piece;
  for (;;) {
    const next = { ...landed, row: landed.row + 1 };
    if (!fits(well, next)) return landed;
    landed = next;
  }
}

export function locked(well: Well, piece: Piece): (Kind | null)[] {
  const next = [...well];
  for (const [row, col] of squaresOf(piece)) if (row >= 0) next[row * COLS + col] = piece.kind;
  return next;
}

export function fullRows(well: Well): number[] {
  return Array.from({ length: ROWS }, (_, row) => row).filter((row) =>
    well.slice(row * COLS, (row + 1) * COLS).every(Boolean),
  );
}

export function withoutRows(well: Well, rows: readonly number[]): (Kind | null)[] {
  const kept = well.filter((_, index) => !rows.includes(Math.floor(index / COLS)));
  return [...Array<null>(rows.length * COLS).fill(null), ...kept];
}

/** All seven pieces in a random order, so none stays away for long. */
export function newBag(): Kind[] {
  return shuffle(Object.keys(PICTURES) as Kind[]);
}

/** Judges a finished well: low, flat, and with nothing buried. */
function judge(well: Well, cleared: number): number {
  let height = 0;
  let holes = 0;
  let bumps = 0;
  let before = -1;
  for (let col = 0; col < COLS; col++) {
    let top = 0;
    for (let row = 0; row < ROWS; row++) {
      const filled = !!well[row * COLS + col];
      if (filled && !top) top = ROWS - row;
      if (!filled && top) holes++;
    }
    height += top;
    if (before >= 0) bumps += Math.abs(top - before);
    before = top;
  }
  return cleared * 0.76 - height * 0.51 - holes * 0.75 - bumps * 0.18;
}

function landings(well: Well, kind: Kind): { piece: Piece; well: Well; score: number }[] {
  const results: { piece: Piece; well: Well; score: number }[] = [];
  const turns = kind === 'O' ? 1 : 4;
  for (let turn = 0; turn < turns; turn++) {
    for (let col = -2; col < COLS; col++) {
      const start = { ...newPiece(kind), turn, col };
      if (!fits(well, start)) continue;
      const piece = dropped(well, start);
      const filled = locked(well, piece);
      const rows = fullRows(filled);
      const after = rows.length ? withoutRows(filled, rows) : filled;
      results.push({ piece, well: after, score: judge(after, rows.length) });
    }
  }
  return results;
}

/** The landing spot that leaves the best well once the next piece is down as well. */
export function bestLanding(well: Well, kind: Kind, next: Kind): Piece | null {
  let best: Piece | null = null;
  let bestScore = -Infinity;
  for (const option of landings(well, kind)) {
    const score =
      Math.max(-1000, ...landings(option.well, next).map((follow) => follow.score)) +
      option.score * 0.2;
    if (score > bestScore) {
      best = option.piece;
      bestScore = score;
    }
  }
  return best;
}
