import { pickRandom, shuffle } from '../../core/util/util';

export const SIZE = 8;
export const CELLS = SIZE * SIZE;

export interface QueensPuzzle {
  /** The colour region each cell belongs to, 0 to 7. */
  regions: readonly number[];
  /** The column of the queen in each row. */
  solution: readonly number[];
}

export const REGION_COLOURS: readonly { name: string; value: string }[] = [
  { name: 'violet', value: '#b79cf2' },
  { name: 'orange', value: '#ffb46b' },
  { name: 'blue', value: '#86bdf7' },
  { name: 'green', value: '#9bd38a' },
  { name: 'grey', value: '#cfd5cd' },
  { name: 'red', value: '#ff8a73' },
  { name: 'yellow', value: '#efe07c' },
  { name: 'pink', value: '#f0a3c6' },
];

export function rowOf(cell: number): number {
  return Math.floor(cell / SIZE);
}

export function colOf(cell: number): number {
  return cell % SIZE;
}

function neighbours(cell: number): number[] {
  const result: number[] = [];
  if (rowOf(cell) > 0) result.push(cell - SIZE);
  if (rowOf(cell) < SIZE - 1) result.push(cell + SIZE);
  if (colOf(cell) > 0) result.push(cell - 1);
  if (colOf(cell) < SIZE - 1) result.push(cell + 1);
  return result;
}

/** Whether queens on both cells would break a rule. */
export function clash(a: number, b: number, regions: readonly number[]): boolean {
  if (a === b) return false;
  const rows = Math.abs(rowOf(a) - rowOf(b));
  const cols = Math.abs(colOf(a) - colOf(b));
  return rows === 0 || cols === 0 || (rows === 1 && cols === 1) || regions[a] === regions[b];
}

/** Queens in every row, no shared columns, none touching. Colours do not matter yet. */
function randomQueens(): number[] {
  for (;;) {
    const columns = shuffle(Array.from({ length: SIZE }, (_, col) => col));
    if (columns.every((col, row) => !row || Math.abs(col - columns[row - 1]) > 1)) return columns;
  }
}

/** Grows one colour outward from each queen until the board is full. */
function growRegions(solution: readonly number[]): number[] {
  const regions = Array<number>(CELLS).fill(-1);
  solution.forEach((col, row) => (regions[row * SIZE + col] = row));
  // Uneven growth gives small regions, and those are where the logic starts.
  const appetite = solution.map(() => 0.15 + Math.random());
  let left = CELLS - SIZE;
  while (left) {
    const region = Math.floor(Math.random() * SIZE);
    if (Math.random() > appetite[region]) continue;
    const edge = regions.flatMap((owner, cell) =>
      owner === region ? neighbours(cell).filter((next) => regions[next] < 0) : [],
    );
    if (!edge.length) {
      appetite[region] = 0;
      if (appetite.every((value) => !value)) appetite.fill(1);
      continue;
    }
    regions[pickRandom(edge)] = region;
    left--;
  }
  return regions;
}

/** A solution other than the known one, or null if there is none. */
function otherSolution(regions: readonly number[], known: readonly number[]): number[] | null {
  const columns: number[] = [];
  const search = (row: number, usedCols: number, usedRegions: number): boolean => {
    if (row === SIZE) return columns.some((col, i) => col !== known[i]);
    for (let col = 0; col < SIZE; col++) {
      const region = regions[row * SIZE + col];
      if (usedCols & (1 << col) || usedRegions & (1 << region)) continue;
      if (row && Math.abs(col - columns[row - 1]) === 1) continue;
      columns.push(col);
      if (search(row + 1, usedCols | (1 << col), usedRegions | (1 << region))) return true;
      columns.pop();
    }
    return false;
  };
  return search(0, 0, 0) ? columns : null;
}

function staysConnected(regions: readonly number[], without: number): boolean {
  const cells = regions.flatMap((region, cell) =>
    region === regions[without] && cell !== without ? [cell] : [],
  );
  const reached = new Set([cells[0]]);
  for (const cell of reached) {
    for (const next of neighbours(cell)) {
      if (next !== without && regions[next] === regions[without]) reached.add(next);
    }
  }
  return reached.size === cells.length;
}

/** Hands a cell the wrong solution relies on to a neighbouring colour, which breaks that solution. */
function repair(regions: number[], solution: readonly number[], wrong: readonly number[]): boolean {
  for (const row of shuffle(wrong.map((_, index) => index))) {
    if (wrong[row] === solution[row]) continue;
    const cell = row * SIZE + wrong[row];
    const takers = neighbours(cell).filter((next) => regions[next] !== regions[cell]);
    if (!takers.length || !staysConnected(regions, cell)) continue;
    regions[cell] = regions[pickRandom(takers)];
    return true;
  }
  return false;
}

/** A puzzle with exactly one solution. */
export function createPuzzle(): QueensPuzzle {
  for (;;) {
    const solution = randomQueens();
    const regions = growRegions(solution);
    for (let attempt = 0; attempt < 60; attempt++) {
      const wrong = otherSolution(regions, solution);
      if (!wrong) return { regions, solution };
      if (!repair(regions, solution, wrong)) break;
    }
  }
}
