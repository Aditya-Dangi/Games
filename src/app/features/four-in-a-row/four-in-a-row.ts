import { Component, computed, inject, signal } from '@angular/core';
import { PLAY_MODES, seatUp } from '../../core/models/player.model';
import { Players } from '../../core/services/players';
import { isKeyTaken } from '../../core/util/util';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { PlayerBar } from '../../shared/player-bar/player-bar';
import { SegmentOption, Segmented } from '../../shared/segmented/segmented';
import { FourLevel } from './four-ai';
import { FourStore } from './four-store';
import { COLS, ROWS, dropRow } from './four.model';

@Component({
  selector: 'app-four-in-a-row',
  imports: [GamePageHeader, PlayerBar, Segmented],
  providers: [FourStore],
  templateUrl: './four-in-a-row.html',
  styleUrl: './four-in-a-row.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class FourInARow {
  protected readonly store = inject(FourStore);
  private readonly players = inject(Players);
  protected readonly modes = PLAY_MODES;
  protected readonly levels: readonly SegmentOption<FourLevel>[] = [
    { value: 'easy', label: 'Easy' },
    { value: 'medium', label: 'Medium' },
    { value: 'hard', label: 'Hard' },
  ];
  protected readonly columns = Array.from({ length: COLS }, (_, col) => col);
  protected readonly cells = Array.from({ length: ROWS * COLS }, (_, index) => ({
    index,
    row: Math.floor(index / COLS),
    col: index % COLS,
  }));

  protected readonly aimed = signal<number | null>(null);
  protected readonly active = computed(() => {
    if (this.store.over()) return null;
    const player = this.store.turn();
    const dropped = this.store.board().filter((disc) => disc === player).length;
    return seatUp(this.store.mode(), player, dropped);
  });
  protected readonly verdict = computed(() => {
    const winner = this.store.winner();
    if (winner) return this.players.winText(winner, this.store.mode());
    return this.store.over() ? 'A draw' : '';
  });

  /** Where the next disc would land in the column being pointed at. */
  protected readonly landing = computed(() => {
    const col = this.aimed();
    if (col === null || this.store.over() || this.store.aiToMove()) return null;
    const row = dropRow(this.store.board(), col);
    return row < 0 ? null : row * COLS + col;
  });

  protected isFull(col: number): boolean {
    return dropRow(this.store.board(), col) < 0;
  }

  /** Keys 1 to 7 drop into that column. */
  protected onKey(event: KeyboardEvent): void {
    const col = Number(event.key) - 1;
    if (isKeyTaken(event) || event.key.length !== 1 || !(col >= 0 && col < COLS)) return;
    this.store.drop(col);
  }
}
