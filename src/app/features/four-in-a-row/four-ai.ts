import { pickRandom } from '../../core/util/util';
import { COLS, Disc, FourBoard, LINES, dropRow, winningLine } from './four.model';

export type FourLevel = 'easy' | 'medium' | 'hard';

const DEPTH: Record<FourLevel, number> = { easy: 2, medium: 4, hard: 8 };
/** How often each level plays without thinking. */
const CARELESS: Record<FourLevel, number> = { easy: 0.3, medium: 0.05, hard: 0 };
const WIN = 100_000;
/** The middle columns take part in more lines, so looking at them first saves time. */
const ORDER = [3, 2, 4, 1, 5, 0, 6];
const LINE_VALUE = [0, 1, 6, 32];

function other(disc: 1 | 2): 1 | 2 {
  return disc === 1 ? 2 : 1;
}

/** Counts lines that only one side can still fill. */
function evaluate(board: readonly Disc[], me: 1 | 2): number {
  let score = 0;
  for (const line of LINES) {
    let mine = 0;
    let theirs = 0;
    for (const cell of line) {
      if (board[cell] === me) mine++;
      else if (board[cell]) theirs++;
    }
    if (!theirs) score += LINE_VALUE[mine];
    else if (!mine) score -= LINE_VALUE[theirs];
  }
  return score;
}

/** Negamax with alpha-beta pruning. The board is changed and put back. */
function search(board: Disc[], me: 1 | 2, depth: number, alpha: number, beta: number): number {
  if (depth === 0) return evaluate(board, me);
  let moved = false;
  for (const col of ORDER) {
    const row = dropRow(board, col);
    if (row < 0) continue;
    moved = true;
    const cell = row * COLS + col;
    board[cell] = me;
    // A quicker win scores higher.
    const score = winningLine(board, cell)
      ? WIN + depth
      : -search(board, other(me), depth - 1, -beta, -alpha);
    board[cell] = 0;
    if (score >= beta) return score;
    alpha = Math.max(alpha, score);
  }
  return moved ? alpha : 0;
}

/** The column to play. The board must not be full. */
export function chooseColumn(position: FourBoard, me: 1 | 2, level: FourLevel): number {
  const board = [...position];
  const open = ORDER.filter((col) => dropRow(board, col) >= 0);
  if (Math.random() < CARELESS[level]) return pickRandom(open);

  let best = open[0];
  let bestScore = -Infinity;
  for (const col of open) {
    const cell = dropRow(board, col) * COLS + col;
    board[cell] = me;
    const score = winningLine(board, cell)
      ? WIN * 2
      : -search(board, other(me), DEPTH[level] - 1, -Infinity, -bestScore);
    board[cell] = 0;
    if (score > bestScore) {
      best = col;
      bestScore = score;
    }
  }
  return best;
}
