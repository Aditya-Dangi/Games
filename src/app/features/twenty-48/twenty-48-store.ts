import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subscription, interval } from 'rxjs';
import { Celebration } from '../../core/services/celebration';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { Stats } from '../../core/services/stats';
import { DIRECTIONS, Direction } from '../../core/util/direction';
import { pickRandom } from '../../core/util/util';
import { LINES, bestDirection, slide } from './twenty-48-ai';

export interface Tile {
  id: number;
  /** The power of two it shows. */
  power: number;
  cell: number;
  /** Made by the last move. */
  fresh?: 'spawned' | 'merged';
  /** Slides into a merge, then goes away on the next move. */
  absorbed?: boolean;
}

interface Snapshot {
  tiles: readonly Tile[];
  score: number;
}

const GOAL = 11;
const UNDO_STEPS = 12;
const AUTOPLAY_MS = 170;

@Injectable()
export class Twenty48Store implements OnDestroy {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly stats = inject(Stats);
  private readonly scorekeeper = inject(Scorekeeper);
  private autoSub?: Subscription;
  private history: Snapshot[] = [];
  private nextId = 0;
  /** A game the AI helped to play does not count as the visitor's best. */
  private assisted = false;
  private reachedGoal = false;

  readonly tiles = signal<readonly Tile[]>([]);
  readonly score = signal(0);
  readonly over = signal(false);
  readonly beatBest = signal(false);
  readonly autoplay = signal(false);
  readonly hint = signal<Direction | null>(null);
  readonly undosLeft = signal(0);

  readonly best = computed(() => this.stats.for('2048').best);
  readonly highest = computed(() => 2 ** Math.max(1, ...this.tiles().map((tile) => tile.power)));
  private readonly grid = computed(() => {
    const grid = Array<number>(16).fill(0);
    for (const tile of this.tiles()) if (!tile.absorbed) grid[tile.cell] = tile.power;
    return grid;
  });

  constructor() {
    this.restart();
  }

  ngOnDestroy(): void {
    this.autoSub?.unsubscribe();
  }

  restart(): void {
    this.stopAutoplay();
    this.history = [];
    this.undosLeft.set(0);
    this.assisted = false;
    this.reachedGoal = false;
    this.score.set(0);
    this.over.set(false);
    this.hint.set(null);
    this.tiles.set([]);
    this.spawn();
    this.spawn();
  }

  move(direction: Direction): void {
    if (this.over() || !slide(this.grid(), direction)) return;
    this.hint.set(null);
    this.history = [
      ...this.history.slice(1 - UNDO_STEPS),
      { tiles: this.tiles(), score: this.score() },
    ];
    this.undosLeft.set(this.history.length);

    const byCell = new Map(
      this.tiles()
        .filter((tile) => !tile.absorbed)
        .map((tile) => [tile.cell, tile]),
    );
    const next: Tile[] = [];
    let gained = 0;
    for (const line of LINES[direction]) {
      const row = line.flatMap((cell) => byCell.get(cell) ?? []);
      let place = 0;
      for (let i = 0; i < row.length; i++, place++) {
        const cell = line[place];
        const { id, power } = row[i];
        const partner = row[i + 1];
        if (partner?.power !== power) {
          next.push({ id, power, cell });
          continue;
        }
        next.push({ id, power, cell, absorbed: true });
        next.push({ id: partner.id, power, cell, absorbed: true });
        next.push({ id: this.nextId++, power: power + 1, cell, fresh: 'merged' });
        gained += 2 ** (power + 1);
        i++;
      }
    }

    this.tiles.set(next);
    this.score.update((score) => score + gained);
    this.sound.play(gained ? 'pop' : 'hop');
    this.spawn();
    this.checkProgress();
  }

  undo(): void {
    const last = this.history.pop();
    if (!last) return;
    this.stopAutoplay();
    this.tiles.set(
      last.tiles.filter((tile) => !tile.absorbed).map((tile) => ({ ...tile, fresh: undefined })),
    );
    this.score.set(last.score);
    this.over.set(false);
    this.hint.set(null);
    this.undosLeft.set(this.history.length);
  }

  showHint(): void {
    this.hint.set(bestDirection(this.grid()));
  }

  toggleAutoplay(): void {
    if (this.autoplay()) return this.stopAutoplay();
    if (this.over()) return;
    this.assisted = true;
    this.autoplay.set(true);
    this.autoSub = interval(AUTOPLAY_MS).subscribe(() => {
      const direction = bestDirection(this.grid());
      if (direction) this.move(direction);
    });
  }

  private stopAutoplay(): void {
    this.autoSub?.unsubscribe();
    this.autoplay.set(false);
  }

  private spawn(): void {
    const empty = this.grid().flatMap((power, cell) => (power ? [] : [cell]));
    if (!empty.length) return;
    this.tiles.update((tiles) => [
      ...tiles,
      {
        id: this.nextId++,
        power: Math.random() < 0.9 ? 1 : 2,
        cell: pickRandom(empty),
        fresh: 'spawned',
      },
    ]);
  }

  private checkProgress(): void {
    if (!this.reachedGoal && this.grid().includes(GOAL)) {
      this.reachedGoal = true;
      this.sound.play('win');
      this.celebration.fire();
    }
    if (DIRECTIONS.some((direction) => slide(this.grid(), direction))) return;

    this.stopAutoplay();
    this.over.set(true);
    this.beatBest.set(!this.assisted && this.score() > this.best());
    const result = `${this.score().toLocaleString()} points`;
    if (this.assisted) this.scorekeeper.solo('2048', `${result}, with the AI’s help`);
    else this.scorekeeper.solo('2048', result, this.score());
    this.sound.play(this.beatBest() ? 'win' : 'lose');
  }
}
