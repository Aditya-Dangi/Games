import { pickRandom } from '../../core/util/util';
import {
  Board,
  Placement,
  SHAPES,
  SIZE,
  Shape,
  cellsFor,
  fitsAnywhere,
  placeShape,
} from './block-fit.model';

/** How many of the best spots are followed up at each step. */
const BEAM = 6;
const DEAL_ATTEMPTS = 25;

/** Lower is tidier: counts every border between a filled and an empty square. */
function raggedness(board: Board): number {
  let edges = 0;
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const filled = !!board[row * SIZE + col];
      const right = col < SIZE - 1 ? !!board[row * SIZE + col + 1] : true;
      const below = row < SIZE - 1 ? !!board[(row + 1) * SIZE + col] : true;
      if (filled !== right) edges++;
      if (filled !== below) edges++;
    }
  }
  return edges;
}

interface Option extends Placement {
  board: Board;
  value: number;
}

function optionsFor(board: Board, pieces: readonly (Shape | null)[]): Option[] {
  const options: Option[] = [];
  pieces.forEach((shape, piece) => {
    if (!shape) return;
    for (let row = 0; row <= SIZE - shape.rows; row++) {
      for (let col = 0; col <= SIZE - shape.cols; col++) {
        const cells = cellsFor(board, shape, row, col);
        if (!cells) continue;
        const after = placeShape(board, shape, cells);
        const filled = after.board.filter(Boolean).length;
        const value = after.lines * after.lines * 9 - raggedness(after.board) - filled * 0.6;
        options.push({ piece, row, col, board: after.board, value });
      }
    }
  });
  return options.sort((a, b) => b.value - a.value);
}

/** Best reachable value once every piece is down. Pieces left over cost dearly. */
function outlook(board: Board, pieces: readonly (Shape | null)[]): number {
  const left = pieces.filter(Boolean).length;
  if (!left) return 0;
  const options = optionsFor(board, pieces).slice(0, BEAM);
  if (!options.length) return -1000 * left;
  return Math.max(
    ...options.map((option) => option.value + outlook(option.board, without(pieces, option.piece))),
  );
}

function without(pieces: readonly (Shape | null)[], index: number): (Shape | null)[] {
  return pieces.map((piece, i) => (i === index ? null : piece));
}

/** The piece and place that leave the best board after all the pieces in hand are used. */
export function bestPlacement(board: Board, pieces: readonly (Shape | null)[]): Placement | null {
  let best: Option | null = null;
  let bestTotal = -Infinity;
  for (const option of optionsFor(board, pieces).slice(0, BEAM * 2)) {
    const total = option.value + outlook(option.board, without(pieces, option.piece));
    if (total > bestTotal) {
      best = option;
      bestTotal = total;
    }
  }
  return best && { piece: best.piece, row: best.row, col: best.col };
}

/** Three random shapes that can all still go down, whenever it can find such a set. */
export function dealShapes(board: Board): Shape[] {
  let deal: Shape[] = [];
  for (let attempt = 0; attempt < DEAL_ATTEMPTS; attempt++) {
    deal = [pickRandom(SHAPES), pickRandom(SHAPES), pickRandom(SHAPES)];
    if (outlook(board, deal) > -900) return deal;
  }
  return deal.some((shape) => fitsAnywhere(board, shape)) ? deal : [SHAPES[0], ...deal.slice(1)];
}
