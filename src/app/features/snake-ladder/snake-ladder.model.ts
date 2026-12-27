export const BOARD_SIZE = 100;
export const BOARD_COLUMNS = 10;

export const LADDERS: Record<number, number> = {
  4: 14,
  9: 31,
  21: 42,
  28: 84,
  51: 67,
  72: 91,
  80: 99,
};

export const SNAKES: Record<number, number> = {
  17: 7,
  54: 34,
  62: 19,
  64: 60,
  87: 24,
  93: 73,
  95: 75,
  98: 79,
};

export interface CellGridPosition {
  row: number;
  col: number;
}

export function cellPosition(cellNumber: number): CellGridPosition {
  const rowFromBottom = Math.floor((cellNumber - 1) / BOARD_COLUMNS);
  const positionInRow = (cellNumber - 1) % BOARD_COLUMNS;
  const leftToRight = rowFromBottom % 2 === 0;
  const col = leftToRight ? positionInRow + 1 : BOARD_COLUMNS - positionInRow;
  const row = BOARD_COLUMNS - rowFromBottom;
  return { row, col };
}

/** Where a square leads once a ladder or a snake has done its work. */
export function destination(square: number): number {
  return LADDERS[square] ?? SNAKES[square] ?? square;
}

/** In percent of the board, from its top left corner. */
export interface Point {
  x: number;
  y: number;
}

export function cellCentre(cellNumber: number): Point {
  const { row, col } = cellPosition(cellNumber);
  return {
    x: ((col - 0.5) / BOARD_COLUMNS) * 100,
    y: ((row - 0.5) / BOARD_COLUMNS) * 100,
  };
}

const RUNG_GAP = 4;
const SNAKE_WAVE_LENGTH = 24;
const SNAKE_WAVE_HEIGHT = 2.7;

export function rungCount(from: number, to: number): number {
  const a = cellCentre(from);
  const b = cellCentre(to);
  return Math.round(Math.hypot(b.x - a.x, b.y - a.y) / RUNG_GAP);
}

export function ladderPoint(from: number, to: number, progress: number): Point {
  const a = cellCentre(from);
  const b = cellCentre(to);
  return { x: a.x + (b.x - a.x) * progress, y: a.y + (b.y - a.y) * progress };
}

/**
 * A point along a snake, from its head (0) to its tail (1). The drawing and the
 * sliding token both use it, so a token follows the body exactly.
 */
export function snakePoint(head: number, tail: number, progress: number): Point {
  const a = cellCentre(head);
  const b = cellCentre(tail);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  const waves = Math.max(1, Math.round(length / SNAKE_WAVE_LENGTH));
  const sway = SNAKE_WAVE_HEIGHT * Math.sin(progress * waves * 2 * Math.PI);
  return {
    x: a.x + dx * progress - (dy / length) * sway,
    y: a.y + dy * progress + (dx / length) * sway,
  };
}

/** The dice tumbles for this long, which matches `app-dice`. */
export const DICE_ROLL_MS = 850;
export const STEP_DURATION_MS = 260;
export const LANDING_PAUSE_MS = 260;
export const RUNG_DURATION_MS = 110;
export const SLIDE_DURATION_MS = 1100;
export const TURN_GAP_MS = 450;
export const AI_PAUSE_MS = 600;
