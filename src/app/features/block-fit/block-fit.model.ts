export const SIZE = 8;

export type Board = readonly (string | null)[];

export interface Shape {
  /** Row and column of each square, from the top left of the shape. */
  cells: readonly (readonly [row: number, col: number])[];
  rows: number;
  cols: number;
  colour: string;
}

export interface Placement {
  piece: number;
  row: number;
  col: number;
}

function shape(colour: string, picture: string): Shape {
  const rows = picture.split('/');
  return {
    colour,
    rows: rows.length,
    cols: rows[0].length,
    cells: rows.flatMap((line, row) =>
      [...line].flatMap((mark, col) => (mark === '#' ? [[row, col] as const] : [])),
    ),
  };
}

const CORAL = '#ff7d5c';
const SKY = '#6cc9f5';
const LIME = '#a8d94e';
const GOLD = '#f3c34d';
const ROSE = '#f2789a';
const VIOLET = '#a996ff';

export const SHAPES: readonly Shape[] = [
  shape(GOLD, '#'),
  shape(GOLD, '##'),
  shape(GOLD, '#/#'),
  shape(LIME, '###'),
  shape(LIME, '#/#/#'),
  shape(SKY, '####'),
  shape(SKY, '#/#/#/#'),
  shape(SKY, '#####'),
  shape(SKY, '#/#/#/#/#'),
  shape(CORAL, '##/##'),
  shape(CORAL, '###/###'),
  shape(CORAL, '##/##/##'),
  shape(CORAL, '###/###/###'),
  shape(ROSE, '#./##'),
  shape(ROSE, '.#/##'),
  shape(ROSE, '##/#.'),
  shape(ROSE, '##/.#'),
  shape(VIOLET, '#../###'),
  shape(VIOLET, '..#/###'),
  shape(VIOLET, '##/#./#.'),
  shape(VIOLET, '##/.#/.#'),
  shape(VIOLET, '#../#../###'),
  shape(VIOLET, '..#/..#/###'),
  shape(ROSE, '.#./###'),
  shape(ROSE, '###/.#.'),
  shape(LIME, '##./.##'),
  shape(LIME, '.##/##.'),
];

export function emptyBoard(): (string | null)[] {
  return Array<string | null>(SIZE * SIZE).fill(null);
}

/** The board cells a shape would cover, or null where it does not fit. */
export function cellsFor(board: Board, shape: Shape, row: number, col: number): number[] | null {
  if (row < 0 || col < 0 || row + shape.rows > SIZE || col + shape.cols > SIZE) return null;
  const cells = shape.cells.map(([r, c]) => (row + r) * SIZE + col + c);
  return cells.some((cell) => board[cell]) ? null : cells;
}

/** Cells in every full row and column. */
export function fullLines(board: Board): { lines: number; cells: Set<number> } {
  const cells = new Set<number>();
  let lines = 0;
  for (let i = 0; i < SIZE; i++) {
    const row = Array.from({ length: SIZE }, (_, j) => i * SIZE + j);
    const col = Array.from({ length: SIZE }, (_, j) => j * SIZE + i);
    for (const line of [row, col]) {
      if (!line.every((cell) => board[cell])) continue;
      lines++;
      line.forEach((cell) => cells.add(cell));
    }
  }
  return { lines, cells };
}

export function placeShape(
  board: Board,
  shape: Shape,
  cells: readonly number[],
): { board: (string | null)[]; lines: number; cleared: Set<number> } {
  const next = [...board];
  for (const cell of cells) next[cell] = shape.colour;
  const { lines, cells: cleared } = fullLines(next);
  for (const cell of cleared) next[cell] = null;
  return { board: next, lines, cleared };
}

export function fitsAnywhere(board: Board, shape: Shape): boolean {
  for (let row = 0; row <= SIZE - shape.rows; row++) {
    for (let col = 0; col <= SIZE - shape.cols; col++) {
      if (cellsFor(board, shape, row, col)) return true;
    }
  }
  return false;
}
