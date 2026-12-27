import { shuffle } from '../../core/util/util';

/** Colours in a tube from the bottom up. */
export type Tube = readonly number[];

export interface Pour {
  from: number;
  to: number;
}

export const DEPTH = 4;
const SEARCH_LIMIT = 60_000;

export type Solution =
  { kind: 'solved'; pours: Pour[] } | { kind: 'impossible' } | { kind: 'unknown' };

export function isSorted(tubes: readonly Tube[]): boolean {
  return tubes.every(
    (tube) => !tube.length || (tube.length === DEPTH && tube.every((colour) => colour === tube[0])),
  );
}

/** How many layers of the top colour sit together. */
function topRun(tube: Tube): number {
  let run = 0;
  while (run < tube.length && tube[tube.length - 1 - run] === tube[tube.length - 1]) run++;
  return run;
}

/** How many layers would move, or 0 if the pour is not allowed. */
export function pourAmount(tubes: readonly Tube[], { from, to }: Pour): number {
  const source = tubes[from];
  const target = tubes[to];
  if (from === to || !source.length || target.length === DEPTH) return 0;
  if (target.length && target.at(-1) !== source.at(-1)) return 0;
  return Math.min(topRun(source), DEPTH - target.length);
}

export function pour(tubes: readonly Tube[], move: Pour): Tube[] {
  const amount = pourAmount(tubes, move);
  const next = [...tubes];
  next[move.from] = tubes[move.from].slice(0, tubes[move.from].length - amount);
  next[move.to] = [...tubes[move.to], ...tubes[move.from].slice(-amount)];
  return next;
}

/** Pours worth trying, most promising first. */
function usefulPours(tubes: readonly Tube[]): Pour[] {
  const pours: { pour: Pour; rank: number }[] = [];
  const firstEmpty = tubes.findIndex((tube) => !tube.length);
  tubes.forEach((source, from) => {
    if (!source.length) return;
    const run = topRun(source);
    const pure = run === source.length;
    if (pure && source.length === DEPTH) return;
    tubes.forEach((target, to) => {
      if (!pourAmount(tubes, { from, to })) return;
      if (!target.length) {
        // Empty tubes are all alike, and moving a tube that is already one colour gains nothing.
        if (to === firstEmpty && !pure) pours.push({ pour: { from, to }, rank: 2 });
        return;
      }
      // Splitting a run over two tubes only makes things worse.
      if (run > DEPTH - target.length) return;
      pours.push({ pour: { from, to }, rank: pure ? 0 : 1 });
    });
  });
  return pours.sort((a, b) => a.rank - b.rank).map((option) => option.pour);
}

/** Depth-first search that never looks at the same arrangement twice. */
export function solve(start: readonly Tube[]): Solution {
  const seen = new Set<string>();
  const pours: Pour[] = [];
  let gaveUp = false;

  const search = (tubes: readonly Tube[]): boolean => {
    if (isSorted(tubes)) return true;
    const key = tubes
      .map((tube) => tube.join())
      .sort()
      .join('|');
    if (seen.has(key)) return false;
    if (seen.size >= SEARCH_LIMIT) {
      gaveUp = true;
      return false;
    }
    seen.add(key);
    for (const move of usefulPours(tubes)) {
      pours.push(move);
      if (search(pour(tubes, move))) return true;
      pours.pop();
      if (gaveUp) return false;
    }
    return false;
  };

  if (search(start)) return { kind: 'solved', pours };
  return { kind: gaveUp ? 'unknown' : 'impossible' };
}

/** A mixed-up set of tubes the solver has already finished once. */
export function createPuzzle(colours: number): Tube[] {
  for (;;) {
    const layers = shuffle(
      Array.from({ length: colours * DEPTH }, (_, index) => Math.floor(index / DEPTH)),
    );
    const tubes: Tube[] = Array.from({ length: colours }, (_, i) =>
      layers.slice(i * DEPTH, (i + 1) * DEPTH),
    );
    tubes.push([], []);
    const alreadyDone = tubes.some((tube) => tube.length === DEPTH && topRun(tube) === DEPTH);
    if (!alreadyDone && solve(tubes).kind === 'solved') return tubes;
  }
}
