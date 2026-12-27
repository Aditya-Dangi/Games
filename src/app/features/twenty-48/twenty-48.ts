import { Component, computed, inject } from '@angular/core';
import { Direction, directionOf } from '../../core/util/direction';
import { isKeyTaken } from '../../core/util/util';
import { Swipe } from '../../shared/directives/swipe';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { GameResult } from '../../shared/game-result/game-result';
import { Twenty48Store } from './twenty-48-store';

/** From pale sand through coral to deep violet as the numbers grow. */
const COLOURS = [
  '#f3e6cf',
  '#f1d6a8',
  '#f5b971',
  '#ff9d5c',
  '#ff7d5c',
  '#f2606b',
  '#f3c34d',
  '#a8d94e',
  '#3fc3a0',
  '#6cc9f5',
  '#a996ff',
];

const ARROWS: Record<Direction, string> = {
  up: '0deg',
  right: '90deg',
  down: '180deg',
  left: '270deg',
};

@Component({
  selector: 'app-twenty-48',
  imports: [GamePageHeader, GameResult, Swipe],
  providers: [Twenty48Store],
  templateUrl: './twenty-48.html',
  styleUrl: './twenty-48.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class Twenty48 {
  protected readonly store = inject(Twenty48Store);
  protected readonly cells = Array.from({ length: 16 }, (_, index) => index);

  protected readonly arrow = computed(() => {
    const hint = this.store.hint();
    return hint && ARROWS[hint];
  });
  protected readonly resultDetail = computed(
    () =>
      `${this.store.score()} points, and a ${this.store.highest()} tile.` +
      (this.store.beatBest() ? ' Your best so far.' : ''),
  );

  protected value(power: number): number {
    return 2 ** power;
  }

  protected colour(power: number): string {
    return COLOURS[Math.min(power, COLOURS.length) - 1];
  }

  protected onKey(event: KeyboardEvent): void {
    const direction = directionOf(event);
    if (!direction || isKeyTaken(event)) return;
    event.preventDefault();
    this.play(direction);
  }

  protected play(direction: Direction): void {
    if (!this.store.autoplay()) this.store.move(direction);
  }
}
