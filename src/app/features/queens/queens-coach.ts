import { CELLS, QueensPuzzle, REGION_COLOURS, SIZE, clash, colOf, rowOf } from './queens.model';

export interface QueensAdvice {
  /** What to do with the cells. */
  kind: 'queen' | 'cross' | 'mistake';
  cells: readonly number[];
  reason: string;
}

interface Unit {
  name: string;
  cells: readonly number[];
}

function unitsOf(regions: readonly number[]): Unit[] {
  const all = Array.from({ length: CELLS }, (_, cell) => cell);
  const each = Array.from({ length: SIZE }, (_, index) => index);
  return [
    ...each.map((index) => ({
      name: `the ${REGION_COLOURS[index].name} region`,
      cells: all.filter((cell) => regions[cell] === index),
    })),
    ...each.map((index) => ({
      name: `row ${index + 1}`,
      cells: all.filter((cell) => rowOf(cell) === index),
    })),
    ...each.map((index) => ({
      name: `column ${index + 1}`,
      cells: all.filter((cell) => colOf(cell) === index),
    })),
  ];
}

/** Finds the next step a careful player could take, and puts the reason into words. */
export function advise(
  { regions, solution }: QueensPuzzle,
  queens: readonly number[],
  crosses: readonly number[],
): QueensAdvice | null {
  const isRight = (cell: number) => solution[rowOf(cell)] === colOf(cell);

  const wrongQueen = queens.find((cell) => !isRight(cell));
  if (wrongQueen !== undefined) {
    return {
      kind: 'mistake',
      cells: [wrongQueen],
      reason: 'This queen can’t stay here. The puzzle has no solution with it.',
    };
  }
  const wrongCross = crosses.find(isRight);
  if (wrongCross !== undefined) {
    return {
      kind: 'mistake',
      cells: [wrongCross],
      reason: 'This square is crossed out, but it shouldn’t be.',
    };
  }

  const crossed = new Set(crosses);
  const open = new Set(
    Array.from({ length: CELLS }, (_, cell) => cell).filter(
      (cell) =>
        !queens.includes(cell) &&
        !crossed.has(cell) &&
        !queens.some((queen) => clash(queen, cell, regions)),
    ),
  );
  const waiting = unitsOf(regions)
    .filter((unit) => !unit.cells.some((cell) => queens.includes(cell)))
    .map((unit) => ({ ...unit, cells: unit.cells.filter((cell) => open.has(cell)) }));
  if (!waiting.length) return null;

  const single = waiting.find((unit) => unit.cells.length === 1);
  if (single) {
    return {
      kind: 'queen',
      cells: single.cells,
      reason: `This is the only square left in ${single.name}, so the queen goes here.`,
    };
  }

  // Squares that attack everything a region, row or column has left can never hold a queen.
  let best: QueensAdvice | null = null;
  for (const unit of [...waiting].sort((a, b) => a.cells.length - b.cells.length)) {
    const blockers = [...open].filter(
      (cell) =>
        !unit.cells.includes(cell) && unit.cells.every((other) => clash(cell, other, regions)),
    );
    if (blockers.length && (!best || blockers.length > best.cells.length)) {
      best = {
        kind: 'cross',
        cells: blockers,
        reason: `A queen on ${blockers.length === 1 ? 'this square' : 'any of these squares'} would leave ${unit.name} with nowhere to go. Cross ${blockers.length === 1 ? 'it' : 'them'} out.`,
      };
    }
  }
  if (best) return best;

  const smallest = [...waiting].sort((a, b) => a.cells.length - b.cells.length)[0];
  return {
    kind: 'queen',
    cells: smallest.cells.filter(isRight),
    reason: `This one takes trial and error. Try the other squares in ${smallest.name} and each one runs into trouble, so it’s here.`,
  };
}
