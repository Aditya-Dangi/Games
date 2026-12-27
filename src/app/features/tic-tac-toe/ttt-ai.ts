import { pickRandom } from '../../core/util/util';
import { TttCell, TttMark, checkWinner } from './ttt.model';

export type TttLevel = 'easy' | 'tricky' | 'unbeatable';

export interface MoveScore {
  index: number;
  /** Positive if the move wins, zero if it draws, negative if it loses, with perfect play after it. */
  score: number;
}

/** How often each level plays the best move instead of any move. */
const BEST_MOVE_CHANCE: Record<TttLevel, number> = { easy: 0.35, tricky: 0.8, unbeatable: 1 };

/** Positions already worked out. There are only a few thousand. */
const known = new Map<string, number>();

function opponent(mark: TttMark): TttMark {
  return mark === 'X' ? 'O' : 'X';
}

function emptyCells(board: readonly TttCell[]): number[] {
  return board.flatMap((cell, index) => (cell ? [] : [index]));
}

/** Minimax: how the position ends for the side to move, if both sides play perfectly. */
function solve(board: TttCell[], toMove: TttMark): number {
  const key = toMove + board.map((cell) => cell ?? '-').join('');
  const cached = known.get(key);
  if (cached !== undefined) return cached;

  const empty = emptyCells(board);
  let result = 0;
  if (checkWinner(board).winner) {
    // The other side has just won. More empty cells means it lost sooner, which is worse.
    result = -(1 + empty.length);
  } else if (empty.length) {
    result = Math.max(...scoreMoves(board, toMove).map((move) => move.score));
  }
  known.set(key, result);
  return result;
}

export function scoreMoves(board: readonly TttCell[], mark: TttMark): MoveScore[] {
  return emptyCells(board).map((index) => {
    const next = [...board];
    next[index] = mark;
    return { index, score: -solve(next, opponent(mark)) };
  });
}

/** The cell to play. The board must have an empty one. */
export function chooseMove(board: readonly TttCell[], mark: TttMark, level: TttLevel): number {
  const moves = scoreMoves(board, mark);
  if (Math.random() >= BEST_MOVE_CHANCE[level]) return pickRandom(moves).index;

  const best = Math.max(...moves.map((move) => move.score));
  return pickRandom(moves.filter((move) => move.score === best)).index;
}
