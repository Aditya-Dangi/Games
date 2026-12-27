import { Component, computed, inject, signal } from '@angular/core';
import { formatTime } from '../../core/util/util';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { SegmentOption, Segmented } from '../../shared/segmented/segmented';
import { MineLevel, MinesweeperStore } from './minesweeper-store';

@Component({
  selector: 'app-minesweeper',
  imports: [GamePageHeader, Segmented],
  providers: [MinesweeperStore],
  templateUrl: './minesweeper.html',
  styleUrl: './minesweeper.scss',
})
export class Minesweeper {
  protected readonly store = inject(MinesweeperStore);
  protected readonly levels: readonly SegmentOption<MineLevel>[] = [
    { value: 'small', label: 'Small' },
    { value: 'medium', label: 'Medium' },
    { value: 'large', label: 'Large' },
  ];
  protected readonly tools: readonly SegmentOption<'dig' | 'flag'>[] = [
    { value: 'dig', label: 'Open' },
    { value: 'flag', label: 'Flag' },
  ];
  protected readonly tool = signal<'dig' | 'flag'>('dig');
  protected readonly time = computed(() => formatTime(this.store.seconds()));
  protected readonly cells = computed(() => {
    const { rows, cols } = this.store.field();
    return Array.from({ length: rows * cols }, (_, index) => index);
  });
  protected readonly verdict = computed(() => {
    if (this.store.status() === 'won') return `Cleared in ${this.time()}`;
    return this.store.status() === 'lost' ? 'Boom' : '';
  });

  /** How far a cell is from where the player dug, for the ripple. */
  protected distance(cell: number): number {
    const { cols } = this.store.field();
    const origin = this.store.origin();
    return Math.hypot(
      Math.floor(cell / cols) - Math.floor(origin / cols),
      (cell % cols) - (origin % cols),
    );
  }

  protected use(cell: number): void {
    if (this.tool() === 'flag' && !this.store.open().has(cell)) this.store.toggleFlag(cell);
    else this.store.dig(cell);
  }

  protected percent(odds: number): string {
    if (odds < 1e-9) return '0';
    if (odds > 1 - 1e-9) return '100';
    // Rounding must never make a risk look like a certainty.
    return String(Math.min(99, Math.max(1, Math.round(odds * 100))));
  }

  protected label(cell: number): string {
    const { cols } = this.store.field();
    const place = `Row ${Math.floor(cell / cols) + 1}, column ${(cell % cols) + 1}`;
    const number = this.store.numbers()[cell];
    if (number !== null) return `${place}, ${number || 'clear'}`;
    const odds = this.store.odds()?.[cell];
    const risk = odds === null || odds === undefined ? '' : `, ${this.percent(odds)} percent risk`;
    return `${place}, ${this.store.flags().has(cell) ? 'flagged' : 'covered'}${risk}`;
  }
}
