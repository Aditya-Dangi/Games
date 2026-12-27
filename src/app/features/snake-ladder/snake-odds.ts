import { BOARD_SIZE, destination } from './snake-ladder.model';

/** Nearly every game is over long before this. What is left is too small to matter. */
const MAX_TURNS = 400;

/** The chance of reaching the last square on exactly the 1st, 2nd, 3rd… turn from here. */
function finishChances(start: number): number[] {
  const chances: number[] = [];
  let at: number[] = Array(BOARD_SIZE + 1).fill(0);
  at[start] = 1;

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const next: number[] = Array(BOARD_SIZE + 1).fill(0);
    for (let square = 1; square < BOARD_SIZE; square++) {
      if (!at[square]) continue;
      for (let roll = 1; roll <= 6; roll++) {
        const target = square + roll > BOARD_SIZE ? square : destination(square + roll);
        next[target] += at[square] / 6;
      }
    }
    chances.push(next[BOARD_SIZE]);
    next[BOARD_SIZE] = 0;
    at = next;
  }
  return chances;
}

/**
 * Everyone's exact chance of winning, given their squares in rolling order,
 * starting with whoever rolls next.
 */
export function winChances(squares: readonly number[]): number[] {
  const finishes = squares.map(finishChances);
  const stillPlaying = squares.map(() => 1);
  const chances = squares.map(() => 0);
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    squares.forEach((_, player) => {
      // Those who roll earlier have already had this turn; the rest have not.
      const nobodyElse = stillPlaying.reduce(
        (chance, left, other) => (other === player ? chance : chance * left),
        1,
      );
      chances[player] += finishes[player][turn] * nobodyElse;
      stillPlaying[player] -= finishes[player][turn];
    });
  }
  return chances;
}
