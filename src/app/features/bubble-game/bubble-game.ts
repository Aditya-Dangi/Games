import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { GameResult } from '../../shared/game-result/game-result';
import { BubbleGameStore } from './bubble-game-store';
import { Bubble, GAME_DURATION_SECONDS, Pop } from './bubble-game.model';

@Component({
  selector: 'app-bubble-game',
  imports: [GamePageHeader, GameResult],
  providers: [BubbleGameStore],
  templateUrl: './bubble-game.html',
  styleUrl: './bubble-game.scss',
})
export class BubbleGame {
  protected readonly store = inject(BubbleGameStore);
  private readonly field = viewChild.required<ElementRef<HTMLElement>>('field');
  private nextPop = 0;

  protected readonly pops = signal<readonly Pop[]>([]);
  protected readonly missedId = signal<number | null>(null);
  protected readonly droplets = [0, 1, 2, 3, 4, 5, 6, 7];

  protected readonly timeShare = computed(() => this.store.timeLeft() / GAME_DURATION_SECONDS);
  protected readonly averageFind = computed(() => {
    const average = this.store.averageFind();
    return average === null ? '–' : `${(average / 1000).toFixed(1)}s`;
  });
  protected readonly resultDetail = computed(() =>
    this.store.beatBest() ? 'Your best score so far.' : `Your best is ${this.store.best()}.`,
  );

  protected onBubble(bubble: Bubble, element: HTMLElement): void {
    if (!this.store.isRunning()) return;
    const box = element.getBoundingClientRect();
    const field = this.field().nativeElement.getBoundingClientRect();
    const points = this.store.pop(bubble);
    this.missedId.set(points ? null : bubble.id);
    if (!points) return;

    this.pops.update((pops) => [
      ...pops,
      {
        id: this.nextPop++,
        x: box.left + box.width / 2 - field.left,
        y: box.top + box.height / 2 - field.top,
        points,
      },
    ]);
  }

  protected clearPop(id: number): void {
    this.pops.update((pops) => pops.filter((pop) => pop.id !== id));
  }
}
