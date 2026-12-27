import { Component, computed, inject } from '@angular/core';
import { PLAY_MODES, seatUp } from '../../core/models/player.model';
import { Players } from '../../core/services/players';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { PlayerBar } from '../../shared/player-bar/player-bar';
import { SegmentOption, Segmented } from '../../shared/segmented/segmented';
import { TttLevel } from './ttt-ai';
import { TttStore, playerOf } from './ttt-store';

@Component({
  selector: 'app-tic-tac-toe',
  imports: [GamePageHeader, PlayerBar, Segmented],
  providers: [TttStore],
  templateUrl: './tic-tac-toe.html',
  styleUrl: './tic-tac-toe.scss',
})
export class TicTacToe {
  protected readonly store = inject(TttStore);
  private readonly players = inject(Players);
  protected readonly cells = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  protected readonly modes = PLAY_MODES;
  protected readonly levels: readonly SegmentOption<TttLevel>[] = [
    { value: 'easy', label: 'Easy' },
    { value: 'tricky', label: 'Tricky' },
    { value: 'unbeatable', label: 'Unbeatable' },
  ];

  protected readonly active = computed(() => {
    if (this.store.status() !== 'playing') return null;
    const mark = this.store.turn();
    const placed = this.store.board().filter((cell) => cell === mark).length;
    return seatUp(this.store.mode(), playerOf(mark), placed);
  });

  protected readonly verdict = computed(() => {
    const winner = this.store.winner();
    if (winner) return this.players.winText(playerOf(winner), this.store.mode());
    return this.store.status() === 'draw' ? 'A draw' : '';
  });

  /** The winning line, drawn a little past the centres of its end cells, in a 300×300 box. */
  protected readonly strike = computed(() => {
    const line = this.store.winLine();
    if (!line) return '';
    const centre = (cell: number) => [(cell % 3) * 100 + 50, Math.floor(cell / 3) * 100 + 50];
    const [x1, y1] = centre(line[0]);
    const [x2, y2] = centre(line[2]);
    const reach = 0.16;
    const dx = (x2 - x1) * reach;
    const dy = (y2 - y1) * reach;
    return `M${x1 - dx} ${y1 - dy}L${x2 + dx} ${y2 + dy}`;
  });

  protected cellLabel(index: number): string {
    const outlook = this.store.outlook()[index];
    return `Cell ${index + 1}, ${this.store.board()[index] ?? 'empty'}${outlook ? `, leads to a ${outlook}` : ''}`;
  }
}
