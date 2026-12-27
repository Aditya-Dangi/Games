import { DIRECTIONS, Direction } from '../../core/util/direction';

/** Sixteen cells holding powers of two: 0 is empty, 1 is a 2, 11 is a 2048. */
export type Grid = readonly number[];

/** The four lines of a move, each listed from the edge the tiles slide to. */
export const LINES: Record<Direction, readonly (readonly number[])[]> = {
  left: [0, 1, 2, 3].map((row) => [0, 1, 2, 3].map((col) => row * 4 + col)),
  right: [0, 1, 2, 3].map((row) => [3, 2, 1, 0].map((col) => row * 4 + col)),
  up: [0, 1, 2, 3].map((col) => [0, 1, 2, 3].map((row) => row * 4 + col)),
  down: [0, 1, 2, 3].map((col) => [3, 2, 1, 0].map((row) => row * 4 + col)),
};

/** Far below any live position, so the AI never prefers to lose. */
const LOST = -5_000_000;
/** With many empty cells, only this many are tried for the next tile. */
const MOST_SPAWNS = 6;

/** The grid after a move, or null if nothing would move. */
export function slide(grid: Grid, direction: Direction): number[] | null {
  const next = [...grid];
  let changed = false;
  for (const line of LINES[direction]) {
    const tiles = line.map((cell) => grid[cell]).filter(Boolean);
    const packed: number[] = [];
    for (let i = 0; i < tiles.length; i++) {
      if (tiles[i] === tiles[i + 1]) {
        packed.push(tiles[i] + 1);
        i++;
      } else {
        packed.push(tiles[i]);
      }
    }
    line.forEach((cell, i) => {
      next[cell] = packed[i] ?? 0;
      changed ||= next[cell] !== grid[cell];
    });
  }
  return changed ? next : null;
}

const lineValues = new Map<number, number>();

/** Rewards empty cells, possible merges, and lines that run in order. */
function lineValue(a: number, b: number, c: number, d: number): number {
  const key = (a << 15) | (b << 10) | (c << 5) | d;
  const cached = lineValues.get(key);
  if (cached !== undefined) return cached;

  const line = [a, b, c, d];
  let empty = 0;
  let merges = 0;
  let weight = 0;
  let falling = 0;
  let rising = 0;
  line.forEach((tile, i) => {
    weight += tile ** 3.5;
    if (!tile) empty++;
    if (!i) return;
    const before = line[i - 1];
    if (tile && tile === before) merges++;
    if (before > tile) falling += before ** 4 - tile ** 4;
    else rising += tile ** 4 - before ** 4;
  });
  const value = 270 * empty + 700 * merges - 47 * Math.min(falling, rising) - 11 * weight;
  lineValues.set(key, value);
  return value;
}

function evaluate(grid: Grid): number {
  let value = 0;
  for (let i = 0; i < 4; i++) {
    value += lineValue(grid[i * 4], grid[i * 4 + 1], grid[i * 4 + 2], grid[i * 4 + 3]);
    value += lineValue(grid[i], grid[i + 4], grid[i + 8], grid[i + 12]);
  }
  return value;
}

/** Average outcome over the tiles that could appear next. */
function afterSpawn(grid: number[], depth: number): number {
  if (depth === 0) return evaluate(grid);
  let empty = grid.flatMap((tile, cell) => (tile ? [] : [cell]));
  if (empty.length > MOST_SPAWNS) {
    const stride = empty.length / MOST_SPAWNS;
    empty = Array.from({ length: MOST_SPAWNS }, (_, i) => empty[Math.floor(i * stride)]);
  }

  let total = 0;
  for (const cell of empty) {
    grid[cell] = 1;
    total += 0.9 * bestValue(grid, depth);
    grid[cell] = 2;
    total += 0.1 * bestValue(grid, depth);
    grid[cell] = 0;
  }
  return total / empty.length;
}

function bestValue(grid: Grid, depth: number): number {
  let best = LOST;
  for (const direction of DIRECTIONS) {
    const next = slide(grid, direction);
    if (next) best = Math.max(best, afterSpawn(next, depth - 1));
  }
  return best;
}

/** Expectimax: the move with the best average outcome a few turns from now. */
export function bestDirection(grid: Grid): Direction | null {
  const depth = grid.filter((tile) => !tile).length > 6 ? 1 : 2;
  let best: Direction | null = null;
  let bestScore = -Infinity;
  for (const direction of DIRECTIONS) {
    const next = slide(grid, direction);
    if (!next) continue;
    const score = afterSpawn(next, depth);
    if (score > bestScore) {
      best = direction;
      bestScore = score;
    }
  }
  return best;
}
