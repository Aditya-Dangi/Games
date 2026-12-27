export type SudokuDifficulty = 'easy' | 'medium' | 'hard';

export interface SudokuCell {
  value: number | null;
  given: boolean;
  /** Pencil marks. */
  notes: readonly number[];
}

export interface CellPosition {
  row: number;
  col: number;
}

export const SUDOKU_CLUES: Record<SudokuDifficulty, number> = {
  easy: 40,
  medium: 32,
  hard: 26,
};

const SPAN = [0, 1, 2, 3, 4, 5, 6, 7, 8];

export function cellKey(row: number, col: number): string {
  return `${row}-${col}`;
}

export interface CellGroup {
  kind: 'row' | 'column' | 'box';
  cells: readonly CellPosition[];
}

/** All 27 rows, columns and boxes, each of which must hold every digit once. */
export const GROUPS: readonly CellGroup[] = [
  ...SPAN.map((row): CellGroup => ({ kind: 'row', cells: SPAN.map((col) => ({ row, col })) })),
  ...SPAN.map((col): CellGroup => ({ kind: 'column', cells: SPAN.map((row) => ({ row, col })) })),
  ...SPAN.map((box): CellGroup => ({
    kind: 'box',
    cells: SPAN.map((i) => ({
      row: Math.floor(box / 3) * 3 + Math.floor(i / 3),
      col: (box % 3) * 3 + (i % 3),
    })),
  })),
];

/** Whether two cells may not hold the same digit. */
export function arePeers(a: CellPosition, b: CellPosition): boolean {
  const sameBox =
    Math.floor(a.row / 3) === Math.floor(b.row / 3) &&
    Math.floor(a.col / 3) === Math.floor(b.col / 3);
  return a.row === b.row || a.col === b.col || sameBox;
}
