import { Component, computed, inject, input } from '@angular/core';
import { SIDES, TableMode } from '../../core/models/player.model';
import { Players } from '../../core/services/players';
import { PlayerName } from '../player-name/player-name';

/** Every side's names and score, with the one whose turn it is lit up. */
@Component({
  selector: 'app-player-bar',
  imports: [PlayerName],
  templateUrl: './player-bar.html',
  styleUrl: './player-bar.scss',
  host: { '[class.many]': 'sides().length > 2', '[style.--sides]': 'sides().length' },
})
export class PlayerBar {
  private readonly players = inject(Players);

  readonly mode = input.required<TableMode>();
  /** One for each side. */
  readonly scores = input.required<readonly number[]>();
  /** What the scores count, for screen readers: "wins", "pairs". */
  readonly unit = input.required<string>();
  /** The seat whose turn it is. Nobody is active once a game is over. */
  readonly active = input.required<number | null>();
  readonly thinking = input(false);
  /** The seats playing this round, where both sides play at once and being active means having won. */
  readonly together = input<readonly number[] | null>(null);

  protected readonly sides = computed(() => SIDES[this.mode()]);
  protected readonly names = computed(() => this.players.seats(this.mode()));

  protected isActive(side: readonly number[]): boolean {
    return side.some((seat) => seat === this.active());
  }

  /** The partner who is sitting this turn out. */
  protected isResting(side: readonly number[], seat: number): boolean {
    const playing = this.together() ?? [this.active()];
    return !playing.includes(seat) && side.some((partner) => playing.includes(partner));
  }

  protected status(side: readonly number[]): string {
    const seat = this.active();
    if (seat === null || !side.includes(seat) || this.together()) return '';
    if (this.thinking()) return 'Thinking';
    const name = this.names()[seat];
    if (name === 'You') return 'Your turn';
    return side.length > 1 ? `${name}’s turn` : 'Their turn';
  }
}
