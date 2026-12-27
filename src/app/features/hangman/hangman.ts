import { Component, computed, inject } from '@angular/core';
import { TABLE_MODES } from '../../core/models/player.model';
import { Players } from '../../core/services/players';
import { isKeyTaken } from '../../core/util/util';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { PlayerBar } from '../../shared/player-bar/player-bar';
import { SegmentOption, Segmented } from '../../shared/segmented/segmented';
import { Gallows } from './gallows/gallows';
import { HangmanKeyboard } from './hangman-keyboard/hangman-keyboard';
import { HangmanStore, MAX_WRONG_GUESSES } from './hangman-store';
import { HangmanLevel } from './letter-advisor';

@Component({
  selector: 'app-hangman',
  imports: [Gallows, GamePageHeader, HangmanKeyboard, PlayerBar, Segmented],
  providers: [HangmanStore],
  templateUrl: './hangman.html',
  styleUrl: './hangman.scss',
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class Hangman {
  protected readonly store = inject(HangmanStore);
  private readonly players = inject(Players);
  protected readonly modes = TABLE_MODES;
  protected readonly levels: readonly SegmentOption<HangmanLevel>[] = [
    { value: 'casual', label: 'Casual' },
    { value: 'sharp', label: 'Sharp' },
  ];

  protected readonly active = computed(() =>
    this.store.isGameOver() ? null : this.store.currentPlayer(),
  );
  protected readonly missesLeft = computed(() => MAX_WRONG_GUESSES - this.store.wrongGuessCount());
  protected readonly outcome = computed(() =>
    this.store.isVictory() ? 'saved' : this.store.isDefeat() ? 'hanged' : 'playing',
  );

  protected readonly verdict = computed(() => {
    const winner = this.store.winner();
    if (winner === null) return 'Nobody got it';
    return winner === 'tie'
      ? 'Saved, and it’s a tie'
      : this.players.sideWinText(winner, this.store.mode());
  });

  protected readonly adviceText = computed(() => {
    const advice = this.store.advice();
    if (!advice) return '';
    const { letter, fitting, containing } = advice;
    const upper = letter.toUpperCase();
    if (fitting === 1) return `Only one word in the list still fits, and it has ${upper} in it.`;
    if (fitting === containing)
      return `${fitting} words still fit and every one of them has ${upper} in it.`;
    return `${fitting} words still fit, and ${containing} of them have ${upper} in them.`;
  });

  protected onKeydown(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    if (/^[a-z]$/.test(key) && !isKeyTaken(event)) this.store.guessLetter(key);
  }
}
