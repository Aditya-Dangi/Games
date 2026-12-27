import { CellGroup, CellPosition, GROUPS, SudokuCell, arePeers, cellKey } from './sudoku.model';

export interface SudokuHint extends CellPosition {
  value: number;
  title: string;
  explanation: string;
  /** Cells that show why, to light up on the board. */
  related: ReadonlySet<string>;
}

type Board = readonly (readonly SudokuCell[])[];

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
/** Boxes are the easiest to check by eye, so the coach looks there first. */
const SCAN_ORDER: readonly CellGroup[] = [...GROUPS].sort(
  (a, b) => Number(b.kind === 'box') - Number(a.kind === 'box'),
);

function candidates(board: Board, cell: CellPosition): number[] {
  if (board[cell.row][cell.col].value !== null) return [];
  const taken = new Set<number | null>();
  board.forEach((cells, row) =>
    cells.forEach(({ value }, col) => {
      if (arePeers(cell, { row, col })) taken.add(value);
    }),
  );
  return DIGITS.filter((digit) => !taken.has(digit));
}

function keysWhere(
  board: Board,
  test: (cell: SudokuCell, at: CellPosition) => boolean,
): Set<string> {
  const keys = new Set<string>();
  board.forEach((cells, row) =>
    cells.forEach((cell, col) => {
      if (test(cell, { row, col })) keys.add(cellKey(row, col));
    }),
  );
  return keys;
}

/** A wrong digit makes every later deduction wrong, so it comes before any hint. */
function findMistake(board: Board, solution: readonly number[][]): SudokuHint | null {
  for (const [row, cells] of board.entries()) {
    for (const [col, { value }] of cells.entries()) {
      if (value === null || value === solution[row][col]) continue;
      return {
        row,
        col,
        value: solution[row][col],
        title: `The ${value} here is wrong`,
        explanation: `Nothing may clash yet, but a ${value} in this square leaves no way to finish the puzzle.`,
        related: new Set(),
      };
    }
  }
  return null;
}

/** A digit with only one possible place left in a box, row or column. */
function findOnlyPlace(board: Board): SudokuHint | null {
  for (const group of SCAN_ORDER) {
    for (const digit of DIGITS) {
      const places = group.cells.filter((cell) => candidates(board, cell).includes(digit));
      if (places.length !== 1) continue;
      const [{ row, col }] = places;
      // The same digits elsewhere are what rules out the rest of the group.
      const blockers = keysWhere(
        board,
        (cell, at) =>
          cell.value === digit &&
          group.cells.some(
            (spot) => board[spot.row][spot.col].value === null && arePeers(spot, at),
          ),
      );
      return {
        row,
        col,
        value: digit,
        title: `One place left for ${digit}`,
        explanation: `Every other empty square in this ${group.kind} already sees a ${digit}, so it has to go here.`,
        related: blockers,
      };
    }
  }
  return null;
}

/** A square where every other digit is already used around it. */
function findOnlyDigit(board: Board): SudokuHint | null {
  for (const [row, cells] of board.entries()) {
    for (const col of cells.keys()) {
      const options = candidates(board, { row, col });
      if (options.length !== 1) continue;
      return {
        row,
        col,
        value: options[0],
        title: `Only ${options[0]} fits here`,
        explanation: `The other eight digits already appear in this square’s row, column or box.`,
        related: keysWhere(board, (cell, at) => cell.value !== null && arePeers(at, { row, col })),
      };
    }
  }
  return null;
}

/** When neither simple rule applies: the square with the fewest options. */
function findTightestSquare(board: Board, solution: readonly number[][]): SudokuHint | null {
  let best: { row: number; col: number; options: number[] } | null = null;
  for (const [row, cells] of board.entries()) {
    for (const col of cells.keys()) {
      const options = candidates(board, { row, col });
      if (options.length && (!best || options.length < best.options.length)) {
        best = { row, col, options };
      }
    }
  }
  if (!best) return null;

  const { row, col, options } = best;
  const value = solution[row][col];
  return {
    row,
    col,
    value,
    title: `Down to ${options.join(' or ')}`,
    explanation: `No single rule settles a square right now. This one has the fewest options; following each of them through leaves only ${value}.`,
    related: new Set(),
  };
}

/** The most useful next step on this board, or null once it is solved. */
export function coach(board: Board, solution: readonly number[][]): SudokuHint | null {
  return (
    findMistake(board, solution) ??
    findOnlyPlace(board) ??
    findOnlyDigit(board) ??
    findTightestSquare(board, solution)
  );
}
