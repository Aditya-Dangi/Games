import { DIRECTIONS, Direction, STEPS } from '../../core/util/direction';

export const GRID = 20;

/** The cell one step away, or -1 past the edge. */
export function neighbour(cell: number, direction: Direction): number {
  const [down, across] = STEPS[direction];
  const row = Math.floor(cell / GRID) + down;
  const col = (cell % GRID) + across;
  return row < 0 || col < 0 || row >= GRID || col >= GRID ? -1 : row * GRID + col;
}

/** Shortest way from one cell to another as directions, or null if it is walled off. */
function route(from: number, to: number, blocked: ReadonlySet<number>): Direction[] | null {
  const cameBy = new Map<number, { cell: number; direction: Direction } | null>([[from, null]]);
  const queue = [from];
  for (const cell of queue) {
    if (cell === to) {
      const steps: Direction[] = [];
      for (let step = cameBy.get(cell); step; step = cameBy.get(step.cell))
        steps.unshift(step.direction);
      return steps;
    }
    for (const direction of DIRECTIONS) {
      const next = neighbour(cell, direction);
      if (next < 0 || blocked.has(next) || cameBy.has(next)) continue;
      cameBy.set(next, { cell, direction });
      queue.push(next);
    }
  }
  return null;
}

/** The tail's own cell counts as free, because it moves out of the way. */
function routeToTail(body: readonly number[]): Direction[] | null {
  return route(body[0], body.at(-1)!, new Set(body.slice(1, -1)));
}

function follow(body: readonly number[], steps: readonly Direction[], grows: boolean): number[] {
  const next = [...body];
  steps.forEach((direction, index) => {
    next.unshift(neighbour(next[0], direction));
    if (!grows || index < steps.length - 1) next.pop();
  });
  return next;
}

/**
 * Goes for the food only if the snake could still reach its own tail afterwards.
 * As long as it can reach its tail it always has a way out. Otherwise it follows
 * the tail the long way round until the food is safe. On a nearly full board that can
 * go in circles, so once `restless` it takes any turn that keeps the tail in reach,
 * and with the last few squares left it simply eats.
 */
export function pilot(body: readonly number[], food: number, restless = false): Direction | null {
  const toFood = route(body[0], food, new Set(body.slice(0, -1)));
  const lastBites = restless && body.length >= GRID * GRID - 8;
  if (toFood?.length && (lastBites || routeToTail(follow(body, toFood, true)))) return toFood[0];

  let best: Direction | null = null;
  let longest = -1;
  for (const direction of DIRECTIONS) {
    const next = neighbour(body[0], direction);
    if (next < 0 || body.slice(0, -1).includes(next)) continue;
    const way = routeToTail(follow(body, [direction], next === food));
    const length = !way ? 0 : restless ? 1 + Math.random() : way.length + 1;
    if (length > longest) {
      best = direction;
      longest = length;
    }
  }
  return best;
}
