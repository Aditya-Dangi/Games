import { Component, computed, input } from '@angular/core';

/** How far the cube turns, in degrees, to bring each number to the front. */
const TURN: Record<number, readonly [number, number]> = {
  1: [0, 0],
  2: [0, -90],
  3: [-90, 0],
  4: [90, 0],
  5: [0, 90],
  6: [0, 180],
};

/** Which of the nine places on a face carry a dot. */
const FACES: readonly { value: number; dots: readonly number[] }[] = [
  { value: 1, dots: [4] },
  { value: 2, dots: [0, 8] },
  { value: 3, dots: [0, 4, 8] },
  { value: 4, dots: [0, 2, 6, 8] },
  { value: 5, dots: [0, 2, 4, 6, 8] },
  { value: 6, dots: [0, 2, 3, 5, 6, 8] },
];

/** A real cube that tumbles to the number it is given. */
@Component({
  selector: 'app-dice',
  templateUrl: './dice.html',
  styleUrl: './dice.scss',
  host: { 'aria-hidden': 'true' },
})
export class Dice {
  readonly value = input.required<number>();
  /** Goes up by one per roll, so rolling the same number twice still tumbles. */
  readonly rolls = input.required<number>();

  protected readonly faces = FACES;
  protected readonly places = [0, 1, 2, 3, 4, 5, 6, 7, 8];

  protected readonly turn = computed(() => {
    const [x, y] = TURN[this.value()];
    const spins = this.rolls() * 720;
    return `rotateX(${x + spins}deg) rotateY(${y + spins}deg)`;
  });
}
