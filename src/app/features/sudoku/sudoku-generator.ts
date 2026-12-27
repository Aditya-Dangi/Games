import { shuffle } from '../../core/util/util';

const SIZE = 9;
const BOX = 3;
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

function isSafe(grid: number[][], row: number, col: number, value: number): boolean {
  for (let i = 0; i < SIZE; i++) {
    if (grid[row][i] === value || grid[i][col] === value) return false;
  }
  const boxRow = row - (row % BOX);
  const boxCol = col - (col % BOX);
  for (let r = 0; r < BOX; r++) {
    for (let c = 0; c < BOX; c++) {
      if (grid[boxRow + r][boxCol + c] === value) return false;
    }
  }
  return true;
}

function fillGrid(grid: number[][]): boolean {
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      if (grid[row][col] !== 0) continue;
      for (const digit of shuffle(DIGITS)) {
        if (isSafe(grid, row, col, digit)) {
          grid[row][col] = digit;
          if (fillGrid(grid)) return true;
          grid[row][col] = 0;
        }
      }
      return false;
    }
  }
  return true;
}

export function generateSolvedGrid(): number[][] {
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
  fillGrid(grid);
  return grid;
}

/**
 * Whether the grid can be finished in exactly one way. Always fills the cell
 * with the fewest options next, which keeps the search tiny.
 */
function hasOneSolution(puzzle: number[][]): boolean {
  const grid = puzzle.map((row) => [...row]);
  let solutions = 0;

  const search = (): void => {
    let bestRow = -1;
    let bestCol = -1;
    let bestOptions: number[] | null = null;

    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        if (grid[row][col] !== 0) continue;
        const options = DIGITS.filter((digit) => isSafe(grid, row, col, digit));
        if (bestOptions && options.length >= bestOptions.length) continue;
        [bestRow, bestCol, bestOptions] = [row, col, options];
        if (options.length <= 1) break;
      }
      if (bestOptions && bestOptions.length <= 1) break;
    }

    if (!bestOptions) {
      solutions++;
      return;
    }
    for (const digit of bestOptions) {
      grid[bestRow][bestCol] = digit;
      search();
      grid[bestRow][bestCol] = 0;
      if (solutions > 1) return;
    }
  };

  search();
  return solutions === 1;
}

/**
 * Empties cells until only `clues` are left, skipping any whose removal would
 * allow a second solution. A few more clues may stay than asked for.
 */
export function carvePuzzle(solution: number[][], clues: number): number[][] {
  const puzzle = solution.map((row) => [...row]);
  const cells = shuffle(Array.from({ length: SIZE * SIZE }, (_, index) => index));

  let toRemove = SIZE * SIZE - clues;
  for (const cell of cells) {
    if (toRemove <= 0) break;
    const row = Math.floor(cell / SIZE);
    const col = cell % SIZE;
    const digit = puzzle[row][col];
    puzzle[row][col] = 0;
    if (hasOneSolution(puzzle)) toRemove--;
    else puzzle[row][col] = digit;
  }
  return puzzle;
}
