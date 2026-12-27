/** White is positive and black negative. Squares run from a8 (0) to h1 (63). */
export type Side = 1 | -1;

export const PAWN = 1;
export const KNIGHT = 2;
export const BISHOP = 3;
export const ROOK = 4;
export const QUEEN = 5;
export const KING = 6;

export interface Position {
  board: Int8Array;
  turn: Side;
  /** Rights still held: 1 and 2 are White's king and queen side, 4 and 8 Black's. */
  castling: number;
  /** The square a pawn just skipped, or -1. */
  enPassant: number;
  /** Half-moves since the last capture or pawn move. */
  quiet: number;
}

export interface ChessMove {
  from: number;
  to: number;
  promotion?: number;
}

export type Ending = 'checkmate' | 'stalemate' | 'repetition' | 'fifty-move' | 'too-few-pieces';

const BACK_RANK = [ROOK, KNIGHT, BISHOP, QUEEN, KING, BISHOP, KNIGHT, ROOK];
const STRAIGHT = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;
const DIAGONAL = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
] as const;
const ALL_WAYS = [...STRAIGHT, ...DIAGONAL];
const KNIGHT_JUMPS = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
] as const;

type Step = readonly [number, number];

/** The squares a step in each direction reaches, worked out once. */
function rays(steps: readonly Step[], far: boolean): readonly (readonly (readonly number[])[])[] {
  return Array.from({ length: 64 }, (_, square) =>
    steps
      .map(([down, across]) => {
        const ray: number[] = [];
        let row = (square >> 3) + down;
        let col = (square & 7) + across;
        while (row >= 0 && row < 8 && col >= 0 && col < 8) {
          ray.push(row * 8 + col);
          if (!far) break;
          row += down;
          col += across;
        }
        return ray;
      })
      .filter((ray) => ray.length),
  );
}

const KNIGHT_RAYS = rays(KNIGHT_JUMPS, false);
const KING_RAYS = rays(ALL_WAYS, false);
const STRAIGHT_RAYS = rays(STRAIGHT, true);
const DIAGONAL_RAYS = rays(DIAGONAL, true);
const QUEEN_RAYS = rays(ALL_WAYS, true);
const PIECE_RAYS = [[], [], KNIGHT_RAYS, DIAGONAL_RAYS, STRAIGHT_RAYS, QUEEN_RAYS, KING_RAYS];

export function startPosition(): Position {
  const board = new Int8Array(64);
  BACK_RANK.forEach((piece, col) => {
    board[col] = -piece;
    board[8 + col] = -PAWN;
    board[48 + col] = PAWN;
    board[56 + col] = piece;
  });
  return { board, turn: 1, castling: 15, enPassant: -1, quiet: 0 };
}

export function isAttacked(board: Int8Array, square: number, by: Side): boolean {
  for (const [target] of KNIGHT_RAYS[square]) if (board[target] === by * KNIGHT) return true;
  for (const [target] of KING_RAYS[square]) if (board[target] === by * KING) return true;
  for (const [sliders, slider] of [
    [STRAIGHT_RAYS, ROOK],
    [DIAGONAL_RAYS, BISHOP],
  ] as const) {
    for (const ray of sliders[square]) {
      for (const target of ray) {
        const piece = board[target];
        if (!piece) continue;
        if (piece === by * slider || piece === by * QUEEN) return true;
        break;
      }
    }
  }
  // White pawns capture upward, so they attack from the row below.
  const row = (square >> 3) + by;
  const col = square & 7;
  if (row < 0 || row > 7) return false;
  return (
    (col > 0 && board[row * 8 + col - 1] === by * PAWN) ||
    (col < 7 && board[row * 8 + col + 1] === by * PAWN)
  );
}

export function kingSquare(board: Int8Array, side: Side): number {
  return board.indexOf(side * KING);
}

export function inCheck({ board }: Position, side: Side): boolean {
  return isAttacked(board, kingSquare(board, side), -side as Side);
}

/** Moves that follow how the pieces move, but may leave the king in check. */
export function roughMoves(position: Position, capturesOnly = false): ChessMove[] {
  const { board, turn, enPassant } = position;
  const moves: ChessMove[] = [];

  for (let from = 0; from < 64; from++) {
    if (board[from] * turn <= 0) continue;
    const kind = Math.abs(board[from]);
    if (kind === PAWN) {
      pawnMoves(from);
      continue;
    }
    for (const ray of PIECE_RAYS[kind][from]) {
      for (const to of ray) {
        if (board[to] * turn > 0) break;
        if (board[to] || !capturesOnly) moves.push({ from, to });
        if (board[to]) break;
      }
    }
    if (kind === KING && !capturesOnly) castlingMoves(from);
  }
  return moves;

  function pawnMoves(from: number): void {
    const forward = -8 * turn;
    const row = from >> 3;
    const col = from & 7;
    const add = (to: number) => {
      const last = to < 8 || to > 55;
      if (!last) moves.push({ from, to });
      else
        for (const promotion of capturesOnly ? [QUEEN] : [QUEEN, KNIGHT, ROOK, BISHOP])
          moves.push({ from, to, promotion });
    };
    const ahead = from + forward;
    if (!board[ahead]) {
      if (!capturesOnly || ahead < 8 || ahead > 55) add(ahead);
      const home = turn === 1 ? 6 : 1;
      if (!capturesOnly && row === home && !board[ahead + forward]) add(ahead + forward);
    }
    for (const side of [-1, 1]) {
      if (col + side < 0 || col + side > 7) continue;
      const to = ahead + side;
      if (board[to] * turn < 0 || to === enPassant) add(to);
    }
  }

  function castlingMoves(from: number): void {
    const rights = turn === 1 ? position.castling & 3 : position.castling >> 2;
    if (!rights) return;
    const enemy = -turn as Side;
    if (isAttacked(board, from, enemy)) return;
    if (rights & 1 && !board[from + 1] && !board[from + 2] && !isAttacked(board, from + 1, enemy)) {
      moves.push({ from, to: from + 2 });
    }
    if (
      rights & 2 &&
      !board[from - 1] &&
      !board[from - 2] &&
      !board[from - 3] &&
      !isAttacked(board, from - 1, enemy)
    ) {
      moves.push({ from, to: from - 2 });
    }
  }
}

/** Rights lost when something moves from or to a corner or a king's square. */
const CASTLING_LOSS = new Map([
  [56, 2],
  [60, 3],
  [63, 1],
  [0, 8],
  [4, 12],
  [7, 4],
]);

export function applyMove(position: Position, { from, to, promotion }: ChessMove): Position {
  const board = position.board.slice();
  const { turn } = position;
  const piece = board[from];
  const kind = Math.abs(piece);
  const quiet = kind === PAWN || board[to] ? 0 : position.quiet + 1;

  board[to] = promotion ? promotion * turn : piece;
  board[from] = 0;
  if (kind === PAWN && to === position.enPassant) board[to + 8 * turn] = 0;
  if (kind === KING && Math.abs(to - from) === 2) {
    const [rookFrom, rookTo] = to > from ? [to + 1, to - 1] : [to - 2, to + 1];
    board[rookTo] = board[rookFrom];
    board[rookFrom] = 0;
  }

  return {
    board,
    turn: -turn as Side,
    castling: position.castling & ~(CASTLING_LOSS.get(from) ?? 0) & ~(CASTLING_LOSS.get(to) ?? 0),
    enPassant: kind === PAWN && Math.abs(to - from) === 16 ? (from + to) / 2 : -1,
    quiet,
  };
}

export function legalMoves(position: Position): ChessMove[] {
  return roughMoves(position).filter((move) => !inCheck(applyMove(position, move), position.turn));
}

/** The same key means the same position, for the threefold repetition rule. */
export function positionKey({ board, turn, castling, enPassant }: Position): string {
  return `${board.join()}|${turn}|${castling}|${enPassant}`;
}

function tooFewPieces(board: Int8Array): boolean {
  const minor: number[] = [];
  for (const piece of board) {
    const kind = Math.abs(piece);
    if (kind === PAWN || kind === ROOK || kind === QUEEN) return false;
    if (kind === KNIGHT || kind === BISHOP) minor.push(kind);
  }
  return minor.length < 2;
}

/** Why the game is over, or null if it is not. `seen` counts how often this position came up. */
export function endingOf(position: Position, seen: number): Ending | null {
  if (!legalMoves(position).length)
    return inCheck(position, position.turn) ? 'checkmate' : 'stalemate';
  if (tooFewPieces(position.board)) return 'too-few-pieces';
  if (position.quiet >= 100) return 'fifty-move';
  return seen >= 3 ? 'repetition' : null;
}

export function squareName(square: number): string {
  return 'abcdefgh'[square & 7] + (8 - (square >> 3));
}

/** Standard notation, such as "Nxf3+". */
export function notation(position: Position, move: ChessMove): string {
  const kind = Math.abs(position.board[move.from]);
  const after = applyMove(position, move);
  const check = inCheck(after, after.turn) ? (legalMoves(after).length ? '+' : '#') : '';
  if (kind === KING && Math.abs(move.to - move.from) === 2)
    return (move.to > move.from ? 'O-O' : 'O-O-O') + check;

  const captures =
    position.board[move.to] !== 0 || (kind === PAWN && move.to === position.enPassant);
  let text = '  NBRQK'[kind].trim();
  if (kind === PAWN) {
    if (captures) text += squareName(move.from)[0];
  } else {
    const twins = legalMoves(position).filter(
      (other) =>
        other.to === move.to &&
        other.from !== move.from &&
        position.board[other.from] === position.board[move.from],
    );
    if (twins.length) {
      const [file, rank] = squareName(move.from);
      const sameFile = twins.some((twin) => squareName(twin.from)[0] === file);
      const sameRank = twins.some((twin) => squareName(twin.from)[1] === rank);
      text += !sameFile ? file : !sameRank ? rank : file + rank;
    }
  }
  const promotion = move.promotion ? '=' + '  NBRQ'[move.promotion] : '';
  return text + (captures ? 'x' : '') + squareName(move.to) + promotion + check;
}
