import {
  BISHOP,
  ChessMove,
  KING,
  KNIGHT,
  PAWN,
  Position,
  QUEEN,
  ROOK,
  applyMove,
  inCheck,
  roughMoves,
} from './chess-rules';

export interface Verdict {
  move: ChessMove | null;
  /** In pawns, positive when White is ahead. */
  score: number;
}

/** What the page sends to the worker. The id comes back with the answer. */
export interface ThinkRequest {
  id: number;
  position: Position;
  depth: number;
  milliseconds: number;
}

const VALUE = [0, 100, 320, 330, 500, 900, 0];
const MATE = 100_000;
/** Positions between looks at the clock. */
const CLOCK_CHECK = 2048;

class OutOfTime extends Error {}

/** How much each kind of piece likes each square, from White's side. */
const SQUARE_VALUE = Array.from({ length: 7 }, (_, kind) =>
  Array.from({ length: 64 }, (_, square) => {
    const row = square >> 3;
    const col = square & 7;
    const fromCentre = Math.abs(row - 3.5) + Math.abs(col - 3.5);
    const advance = 6 - row;
    switch (kind) {
      case PAWN:
        return (
          advance * advance * 2 +
          (col === 3 || col === 4 ? advance * 7 : 0) -
          (row === 6 && (col === 3 || col === 4) ? 18 : 0)
        );
      case KNIGHT:
        return 24 - fromCentre * 10;
      case BISHOP:
        return 14 - fromCentre * 4 - (row === 7 ? 8 : 0);
      case ROOK:
        return (row === 1 ? 18 : 0) + (row === 7 && (col === 3 || col === 4) ? 8 : 0);
      case QUEEN:
        return 6 - fromCentre * 2;
      default:
        return 0;
    }
  }),
);

/** Shelter behind the pawns while the big pieces are on; walk to the middle once they are gone. */
function kingValue(square: number, endgame: boolean): number {
  const row = square >> 3;
  const col = square & 7;
  if (endgame) return 24 - (Math.abs(row - 3.5) + Math.abs(col - 3.5)) * 8;
  return (row === 7 ? 20 : -26 * (7 - row)) + (col < 3 || col > 5 ? 22 : 0);
}

/** From the side to move. */
function evaluate({ board, turn }: Position): number {
  let score = 0;
  let heavy = 0;
  let kings: [number, number] = [0, 0];
  for (let square = 0; square < 64; square++) {
    const piece = board[square];
    if (!piece) continue;
    const kind = piece > 0 ? piece : -piece;
    // Black's squares are White's, seen upside down.
    const seen = piece > 0 ? square : square ^ 56;
    if (kind === KING) {
      if (piece > 0) kings = [seen, kings[1]];
      else kings = [kings[0], seen];
      continue;
    }
    if (kind !== PAWN) heavy += VALUE[kind];
    const value = VALUE[kind] + SQUARE_VALUE[kind][seen];
    score += piece > 0 ? value : -value;
  }
  const endgame = heavy < 2700;
  score += kingValue(kings[0], endgame) - kingValue(kings[1], endgame);
  return score * turn;
}

/** Iterative deepening with alpha-beta pruning, then captures until things settle. */
export function think(position: Position, maxDepth: number, milliseconds: number): Verdict {
  const deadline = performance.now() + milliseconds;
  let visited = 0;
  let best: ChessMove | null = null;
  let bestScore = 0;

  const checkClock = () => {
    if (++visited % CLOCK_CHECK === 0 && best && performance.now() > deadline)
      throw new OutOfTime();
  };

  const inOrder = (from: Position, moves: ChessMove[], first: ChessMove | null): ChessMove[] => {
    const rank = (move: ChessMove) => {
      if (
        first &&
        move.from === first.from &&
        move.to === first.to &&
        move.promotion === first.promotion
      )
        return 1e6;
      const taken = Math.abs(from.board[move.to]);
      return (
        (taken ? VALUE[taken] * 10 - VALUE[Math.abs(from.board[move.from])] + 1000 : 0) +
        (move.promotion ? VALUE[move.promotion] : 0)
      );
    };
    return moves
      .map((move) => ({ move, rank: rank(move) }))
      .sort((a, b) => b.rank - a.rank)
      .map((entry) => entry.move);
  };

  const settle = (node: Position, alpha: number, beta: number): number => {
    checkClock();
    const still = evaluate(node);
    if (still >= beta) return still;
    alpha = Math.max(alpha, still);
    for (const move of inOrder(node, roughMoves(node, true), null)) {
      const next = applyMove(node, move);
      if (inCheck(next, node.turn)) continue;
      const score = -settle(next, -beta, -alpha);
      if (score >= beta) return score;
      alpha = Math.max(alpha, score);
    }
    return alpha;
  };

  const search = (
    node: Position,
    depth: number,
    alpha: number,
    beta: number,
    ply: number,
  ): number => {
    checkClock();
    if (node.quiet >= 100) return 0;
    const check = inCheck(node, node.turn);
    // Never stop thinking in the middle of a check.
    if (check) depth++;
    if (depth <= 0) return settle(node, alpha, beta);

    let moved = false;
    for (const move of inOrder(node, roughMoves(node), ply === 0 ? best : null)) {
      const next = applyMove(node, move);
      if (inCheck(next, node.turn)) continue;
      moved = true;
      const score = -search(next, depth - 1, -beta, -alpha, ply + 1);
      if (score > alpha) {
        alpha = score;
        if (ply === 0) {
          best = move;
          bestScore = score;
        }
      }
      if (alpha >= beta) return alpha;
    }
    if (moved) return alpha;
    return check ? -MATE + ply : 0;
  };

  try {
    for (let depth = 1; depth <= maxDepth; depth++) {
      search(position, depth, -Infinity, Infinity, 0);
      if (!best || Math.abs(bestScore) > MATE - 100 || performance.now() > deadline) break;
    }
  } catch (error) {
    if (!(error instanceof OutOfTime)) throw error;
  }
  return { move: best, score: (bestScore * position.turn) / 100 };
}
