export type Direction = 'up' | 'down' | 'left' | 'right';

const KEYS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
};

export const STEPS: Record<Direction, readonly [row: number, col: number]> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};

export const DIRECTIONS: readonly Direction[] = ['up', 'right', 'down', 'left'];

/** The direction an arrow or WASD key stands for. */
export function directionOf(event: KeyboardEvent): Direction | null {
  return KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key] ?? null;
}
