import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subscription, interval } from 'rxjs';
import { Celebration } from '../../core/services/celebration';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { formatTime, shuffle } from '../../core/util/util';
import { around, mineOdds } from './mine-odds';

export type MineLevel = 'small' | 'medium' | 'large';
type Status = 'ready' | 'playing' | 'won' | 'lost';

export const FIELDS: Record<MineLevel, { rows: number; cols: number; mines: number }> = {
  small: { rows: 9, cols: 9, mines: 10 },
  medium: { rows: 12, cols: 12, mines: 22 },
  large: { rows: 16, cols: 16, mines: 44 },
};

@Injectable()
export class MinesweeperStore implements OnDestroy {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly scorekeeper = inject(Scorekeeper);
  private clock?: Subscription;

  readonly level = signal<MineLevel>('small');
  readonly field = computed(() => FIELDS[this.level()]);
  /** Empty until the first cell is opened, so that one is always safe. */
  readonly mines = signal<ReadonlySet<number>>(new Set());
  readonly open = signal<ReadonlySet<number>>(new Set());
  readonly flags = signal<ReadonlySet<number>>(new Set());
  readonly status = signal<Status>('ready');
  readonly seconds = signal(0);
  readonly hit = signal<number | null>(null);
  /** The cell opened last; the rest of the opening ripples out from it. */
  readonly origin = signal(0);
  readonly showOdds = signal(false);

  readonly over = computed(() => this.status() === 'won' || this.status() === 'lost');
  readonly minesLeft = computed(() => this.field().mines - this.flags().size);

  private readonly counts = computed(() => {
    const { rows, cols } = this.field();
    const mines = this.mines();
    return Array.from(
      { length: rows * cols },
      (_, cell) => around(cell, rows, cols).filter((other) => mines.has(other)).length,
    );
  });
  readonly numbers = computed(() => {
    const open = this.open();
    return this.counts().map((count, cell) => (open.has(cell) ? count : null));
  });

  /** The chance of a mine under each covered cell, while the player wants to see it. */
  readonly odds = computed(() =>
    this.showOdds() && !this.over() ? mineOdds({ ...this.field(), numbers: this.numbers() }) : null,
  );

  ngOnDestroy(): void {
    this.clock?.unsubscribe();
  }

  setLevel(level: MineLevel): void {
    this.level.set(level);
    this.restart();
  }

  restart(): void {
    this.clock?.unsubscribe();
    this.mines.set(new Set());
    this.open.set(new Set());
    this.flags.set(new Set());
    this.status.set('ready');
    this.seconds.set(0);
    this.hit.set(null);
  }

  toggleFlag(cell: number): void {
    if (this.over() || this.open().has(cell)) return;
    this.flags.update((flags) => {
      const next = new Set(flags);
      if (!next.delete(cell)) next.add(cell);
      return next;
    });
    this.sound.play('flip');
  }

  dig(cell: number): void {
    if (this.over() || this.flags().has(cell)) return;
    if (this.status() === 'ready') this.lay(cell);
    if (this.open().has(cell)) this.digAround(cell);
    else this.reveal([cell], cell);
  }

  digSafest(): void {
    if (this.over()) return;
    const odds = mineOdds({ ...this.field(), numbers: this.numbers() });
    const covered = this.numbers().flatMap((number, cell) => (number === null ? [cell] : []));
    if (!odds || !covered.length) return;
    const safest = covered.reduce((best, cell) => (odds[cell]! < odds[best]! ? cell : best));
    // It trusts its sums over a flag that says otherwise.
    if (this.flags().has(safest)) this.toggleFlag(safest);
    this.dig(safest);
  }

  /** Opens the rest around a number once it has all its flags. */
  private digAround(cell: number): void {
    const { rows, cols } = this.field();
    const near = around(cell, rows, cols);
    if (near.filter((other) => this.flags().has(other)).length !== this.counts()[cell]) return;
    const covered = near.filter((other) => !this.flags().has(other) && !this.open().has(other));
    if (covered.length) this.reveal(covered, cell);
  }

  private reveal(cells: readonly number[], origin: number): void {
    const mine = cells.find((cell) => this.mines().has(cell));
    if (mine !== undefined) return this.lose(mine);

    const { rows, cols } = this.field();
    const open = new Set(this.open());
    const queue = [...cells];
    for (const cell of queue) {
      if (open.has(cell) || this.flags().has(cell)) continue;
      open.add(cell);
      if (!this.counts()[cell]) queue.push(...around(cell, rows, cols));
    }
    this.origin.set(origin);
    this.open.set(open);
    this.sound.play(open.size - cells.length > 5 ? 'good' : 'tap');
    if (open.size === rows * cols - this.mines().size) this.win();
  }

  /** Places the mines anywhere but around the first cell. */
  private lay(first: number): void {
    const { rows, cols, mines } = this.field();
    const clear = new Set([first, ...around(first, rows, cols)]);
    const spots = Array.from({ length: rows * cols }, (_, cell) => cell).filter(
      (cell) => !clear.has(cell),
    );
    this.mines.set(new Set(shuffle(spots).slice(0, mines)));
    this.status.set('playing');
    this.clock = interval(1000).subscribe(() => this.seconds.update((seconds) => seconds + 1));
  }

  private win(): void {
    this.end('won');
    this.flags.set(this.mines());
    this.sound.play('win');
    this.celebration.fire();
  }

  private lose(mine: number): void {
    this.end('lost');
    this.hit.set(mine);
    this.sound.play('lose');
  }

  private end(status: Status): void {
    this.clock?.unsubscribe();
    this.status.set(status);
    const time = formatTime(this.seconds());
    this.scorekeeper.solo(
      'minesweeper',
      status === 'won' ? `Cleared in ${time}` : `Hit a mine after ${time}`,
    );
  }
}
