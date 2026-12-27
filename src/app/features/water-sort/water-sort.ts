import { Component, ElementRef, OnDestroy, inject, signal, viewChildren } from '@angular/core';
import { Subscription, concat, delay, of } from 'rxjs';
import { Sound } from '../../core/services/sound';
import { prefersReducedMotion } from '../../core/util/util';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { GameResult } from '../../shared/game-result/game-result';
import { DEPTH, Pour, Tube } from './water-solver';
import { WaterSortStore } from './water-sort-store';

const COLOURS: readonly { name: string; value: string }[] = [
  { name: 'coral', value: '#ff6f52' },
  { name: 'sky', value: '#58c1f7' },
  { name: 'gold', value: '#f7c843' },
  { name: 'green', value: '#46b96a' },
  { name: 'violet', value: '#8f7bf2' },
  { name: 'pink', value: '#f78db4' },
  { name: 'cream', value: '#f3ead2' },
  { name: 'teal', value: '#1f8f95' },
  { name: 'brown', value: '#a66a42' },
  { name: 'navy', value: '#3b56b8' },
];

interface Tilt extends Pour {
  /** How far the tube travels to reach the other one. */
  x: number;
  y: number;
  side: 1 | -1;
}

const TRAVEL_MS = 300;
const POUR_MS = 380;

@Component({
  selector: 'app-water-sort',
  imports: [GamePageHeader, GameResult],
  providers: [WaterSortStore],
  templateUrl: './water-sort.html',
  styleUrl: './water-sort.scss',
})
export class WaterSort implements OnDestroy {
  protected readonly store = inject(WaterSortStore);
  private readonly sound = inject(Sound);
  private readonly tubeElements = viewChildren<ElementRef<HTMLElement>>('tube');
  private pourSub?: Subscription;

  protected readonly colours = COLOURS;
  protected readonly selected = signal<number | null>(null);
  protected readonly refused = signal<number | null>(null);
  protected readonly tilt = signal<Tilt | null>(null);

  ngOnDestroy(): void {
    this.pourSub?.unsubscribe();
  }

  protected isComplete(tube: Tube): boolean {
    return tube.length === DEPTH && tube.every((colour) => colour === tube[0]);
  }

  protected label(tube: Tube, index: number): string {
    const contents = [...tube].reverse().map((colour) => COLOURS[colour].name);
    return `Tube ${index + 1}, ${contents.length ? `from the top: ${contents.join(', ')}` : 'empty'}`;
  }

  protected choose(index: number): void {
    if (this.tilt() || this.store.done()) return;
    this.refused.set(null);
    const from = this.selected();
    if (from === null) {
      if (!this.store.tubes()[index].length) return;
      this.selected.set(index);
      this.sound.play('tap');
      return;
    }

    this.selected.set(null);
    if (from === index) return;
    const move = { from, to: index };
    if (this.store.canPour(move)) {
      this.animate(move);
    } else {
      this.refused.set(from);
      this.sound.play('bad');
    }
  }

  protected reset(action: () => void): void {
    if (this.tilt()) return;
    this.selected.set(null);
    action();
  }

  /** Carries the tube over, tips it, and lets the levels change while it pours. */
  private animate(move: Pour): void {
    if (prefersReducedMotion()) return this.store.makePour(move);

    const box = (index: number) => this.tubeElements()[index].nativeElement;
    const from = box(move.from);
    const to = box(move.to);
    const side = from.offsetLeft <= to.offsetLeft ? 1 : -1;
    this.tilt.set({
      ...move,
      side,
      x: to.offsetLeft - from.offsetLeft - side * from.offsetWidth * 0.95,
      y: to.offsetTop - from.offsetTop - from.offsetHeight * 0.52,
    });
    this.pourSub = concat(
      of(() => {
        this.store.makePour(move);
        this.sound.play('pop');
      }).pipe(delay(TRAVEL_MS)),
      of(() => this.tilt.set(null)).pipe(delay(POUR_MS)),
    ).subscribe((step) => step());
  }
}
