export const ROWS = 6;
export const COLS = 7;

/** 0 is empty; 1 and 2 are the players. */
export type Disc = 0 | 1 | 2;
export type FourBoard = readonly Disc[];

/** Every run of four cells on the board. */
export const LINES: readonly (readonly number[])[] = Array.from(
  { length: ROWS * COLS },
  (_, cell) => {
    const row = Math.floor(cell / COLS);
    const col = cell % COLS;
    return [
      [0, 1],
      [1, 0],
      [1, 1],
      [1, -1],
    ]
      .filter(([down, across]) => {
        const endCol = col + across * 3;
        return row + down * 3 < ROWS && endCol >= 0 && endCol < COLS;
      })
      .map(([down, across]) => [0, 1, 2, 3].map((step) => cell + step * (down * COLS + across)));
  },
).flat();

const LINES_THROUGH = Array.from({ length: ROWS * COLS }, (_, cell) =>
  LINES.filter((line) => line.includes(cell)),
);

/** The row a disc lands on, or -1 if the column is full. */
export function dropRow(board: FourBoard, col: number): number {
  for (let row = ROWS - 1; row >= 0; row--) if (!board[row * COLS + col]) return row;
  return -1;
}

/** The four in a row that the disc on this cell completes, if any. */
export function winningLine(board: FourBoard, cell: number): readonly number[] | null {
  const disc = board[cell];
  return LINES_THROUGH[cell].find((line) => line.every((other) => board[other] === disc)) ?? null;
}
