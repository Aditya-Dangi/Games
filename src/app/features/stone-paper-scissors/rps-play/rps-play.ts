import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Subscription, timer } from 'rxjs';
import { PLAY_MODES, PlayerId } from '../../../core/models/player.model';
import { Players } from '../../../core/services/players';
import { isKeyTaken } from '../../../core/util/util';
import { GamePageHeader } from '../../../shared/game-page-header/game-page-header';
import { PlayerBar } from '../../../shared/player-bar/player-bar';
import { Segmented } from '../../../shared/segmented/segmented';
import { HandCamera } from '../hand-camera/hand-camera';
import { RpsStore } from '../rps-store';
import { RPS_MOVES, RpsMove } from '../rps.model';
import { ThrowIcon } from '../throw-icon/throw-icon';

/** Separate keys, so two people at one keyboard can pick without showing it on screen. */
const KEYS: Record<PlayerId, readonly string[]> = { 1: ['a', 's', 'd'], 2: ['j', 'k', 'l'] };
/** With the camera on nobody should have to reach for the mouse between rounds. */
const NEXT_ROUND_MS = 2400;

@Component({
  selector: 'app-rps-play',
  imports: [GamePageHeader, PlayerBar, Segmented, HandCamera, ThrowIcon],
  providers: [RpsStore],
  templateUrl: './rps-play.html',
  styleUrl: './rps-play.scss',
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class RpsPlay {
  protected readonly store = inject(RpsStore);
  private readonly people = inject(Players);
  protected readonly moves = RPS_MOVES;
  protected readonly modes = PLAY_MODES;
  protected readonly players: readonly PlayerId[] = [1, 2];
  protected readonly keys = KEYS;
  protected readonly cameraOn = signal(false);
  private nextRoundSub?: Subscription;

  protected readonly names = computed(() => this.people.names(this.store.mode()));

  /** The seat to light up after a round. */
  protected readonly roundWinner = computed(() => {
    const winner = this.store.winner();
    return winner && this.store.throwers()[winner - 1];
  });

  protected readonly headline = computed(() => {
    switch (this.store.phase()) {
      case 'shaking':
        return 'Stone, paper, scissors…';
      case 'revealed': {
        const winner = this.store.winner();
        return winner ? this.people.winText(winner, this.store.mode()) : 'A tie';
      }
      default:
        return this.store.mode() === 'ai' ? 'The AI has picked. Your turn.' : 'Pick in secret';
    }
  });

  protected readonly guessText = computed(() => {
    const { expected, habit } = this.store.prediction();
    if (!habit) return 'It had no clear read on you, so it threw at random.';
    const right = expected === this.store.picks()[1];
    return `It expected ${expected.toLowerCase()} and was ${right ? 'right' : 'wrong'}. The clue was ${habit}.`;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.nextRoundSub?.unsubscribe());
  }

  protected pickText(player: PlayerId): string {
    const mode = this.store.mode();
    const isIn = this.store.picks()[player] || (player === 2 && mode === 'ai');
    const text = isIn ? 'Locked in' : 'Choosing';
    if (mode !== 'teams') return text;
    return `${this.people.seats(mode)[this.store.throwers()[player - 1]]}: ${text.toLowerCase()}`;
  }

  protected percent(move: RpsMove): number {
    return Math.round(this.store.prediction().odds[move] * 100);
  }

  protected onHandThrown(move: RpsMove): void {
    this.store.pick(1, move);
    this.nextRoundSub?.unsubscribe();
    // The shake takes about a second, then the result stays up for the rest.
    this.nextRoundSub = timer(1050 + NEXT_ROUND_MS).subscribe(() => {
      if (this.cameraOn() && this.store.phase() === 'revealed') this.store.nextRound();
    });
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.repeat || isKeyTaken(event)) return;
    const key = event.key.toLowerCase();
    for (const player of this.players) {
      const index = KEYS[player].indexOf(key);
      if (index >= 0) this.store.pick(player, RPS_MOVES[index]);
    }
  }
}
