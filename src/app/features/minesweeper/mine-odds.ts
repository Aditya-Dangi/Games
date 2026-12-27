export interface MineView {
  rows: number;
  cols: number;
  mines: number;
  /** The number on each open cell, or null while it is covered. */
  numbers: readonly (number | null)[];
}

interface Rule {
  cells: number[];
  mines: number;
}

/** For one separate stretch of the edge: how many layouts use each number of mines. */
interface Tally {
  cells: number[];
  ways: number[];
  /** For each cell, how many of those layouts have a mine there. */
  mined: number[][];
}

const LAYOUT_LIMIT = 400_000;

export function around(cell: number, rows: number, cols: number): number[] {
  const row = Math.floor(cell / cols);
  const col = cell % cols;
  const result: number[] = [];
  for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r++) {
    for (let c = Math.max(0, col - 1); c <= Math.min(cols - 1, col + 1); c++) {
      if (r !== row || c !== col) result.push(r * cols + c);
    }
  }
  return result;
}

function rulesFrom({ rows, cols, numbers }: MineView): Rule[] {
  return numbers.flatMap((mines, cell) => {
    if (!mines) return [];
    const cells = around(cell, rows, cols).filter((other) => numbers[other] === null);
    return cells.length ? [{ cells, mines }] : [];
  });
}

/** Rules that share no cells can be counted on their own, which is far quicker. */
function separate(rules: readonly Rule[]): Rule[][] {
  const groups: { rules: Rule[]; cells: Set<number> }[] = [];
  for (const rule of rules) {
    const touching = groups.filter((group) => rule.cells.some((cell) => group.cells.has(cell)));
    const merged = {
      rules: [...touching.flatMap((group) => group.rules), rule],
      cells: new Set([...touching.flatMap((group) => [...group.cells]), ...rule.cells]),
    };
    for (const group of touching) groups.splice(groups.indexOf(group), 1);
    groups.push(merged);
  }
  return groups.map((group) => group.rules);
}

/** Tries every layout of mines that agrees with the numbers. Null if there are too many. */
function countLayouts(rules: readonly Rule[]): Tally | null {
  const cells = [...new Set(rules.flatMap((rule) => rule.cells))];
  const rulesOf = cells.map((cell) =>
    rules.flatMap((rule, index) => (rule.cells.includes(cell) ? [index] : [])),
  );
  const minesLeft = rules.map((rule) => rule.mines);
  const cellsLeft = rules.map((rule) => rule.cells.length);
  const ways = Array<number>(cells.length + 1).fill(0);
  const mined = cells.map(() => Array<number>(cells.length + 1).fill(0));
  const layout: number[] = [];
  let tried = 0;

  const place = (index: number): boolean => {
    if (++tried > LAYOUT_LIMIT) return false;
    if (index === cells.length) {
      ways[layout.length]++;
      for (const cell of layout) mined[cell][layout.length]++;
      return true;
    }
    for (const mine of [0, 1]) {
      let fits = true;
      for (const rule of rulesOf[index]) {
        minesLeft[rule] -= mine;
        cellsLeft[rule]--;
        if (minesLeft[rule] < 0 || minesLeft[rule] > cellsLeft[rule]) fits = false;
      }
      if (mine) layout.push(index);
      const finished = !fits || place(index + 1);
      if (mine) layout.pop();
      for (const rule of rulesOf[index]) {
        minesLeft[rule] += mine;
        cellsLeft[rule]++;
      }
      if (!finished) return false;
    }
    return true;
  };
  return place(0) ? { cells, ways, mined } : null;
}

/** Combines two counts by number of mines. */
function combine(a: readonly number[], b: readonly number[]): number[] {
  const result = Array<number>(a.length + b.length - 1).fill(0);
  a.forEach((x, i) => {
    if (x) b.forEach((y, j) => (result[i + j] += x * y));
  });
  return result;
}

/** Ways to put `mines` mines into `cells` cells. */
function choose(cells: number, mines: number): number {
  if (mines < 0 || mines > cells) return 0;
  let result = 1;
  for (let i = 0; i < Math.min(mines, cells - mines); i++)
    result = (result * (cells - i)) / (i + 1);
  return result;
}

/**
 * The exact chance of a mine under every covered cell, or null when the edge is
 * too tangled to count. Every layout that fits the numbers is equally likely.
 */
export function mineOdds(view: MineView): (number | null)[] | null {
  const tallies: Tally[] = [];
  for (const rules of separate(rulesFrom(view))) {
    const tally = countLayouts(rules);
    if (!tally) return null;
    tallies.push(tally);
  }

  const edge = new Set(tallies.flatMap((tally) => tally.cells));
  const inland = view.numbers.flatMap((number, cell) =>
    number === null && !edge.has(cell) ? [cell] : [],
  );
  const total = (ways: readonly number[], cells = inland.length, mines = view.mines) =>
    ways.reduce((sum, count, used) => sum + (count ? count * choose(cells, mines - used) : 0), 0);

  const everything = tallies.reduce((ways, tally) => combine(ways, tally.ways), [1]);
  const all = total(everything);
  if (!all) return null;

  const odds = view.numbers.map((): number | null => null);
  tallies.forEach((tally, index) => {
    const others = tallies.reduce(
      (ways, other, i) => (i === index ? ways : combine(ways, other.ways)),
      [1],
    );
    tally.cells.forEach((cell, i) => (odds[cell] = total(combine(others, tally.mined[i])) / all));
  });
  if (inland.length) {
    const share = total(everything, inland.length - 1, view.mines - 1) / all;
    for (const cell of inland) odds[cell] = share;
  }
  return odds;
}
