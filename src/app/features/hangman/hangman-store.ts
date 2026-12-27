import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subscription, timer } from 'rxjs';
import {
  AI_SEAT,
  SIDES,
  TableMode,
  leadingSide,
  nextSeat,
  sideOf,
} from '../../core/models/player.model';
import { Celebration } from '../../core/services/celebration';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { openedAgainstAi, pickRandom } from '../../core/util/util';
import { HANGMAN_WORD_LIST } from './hangman-word-list.data';
import { HangmanLetter } from './hangman.model';
import { HangmanLevel, LetterAdvice, adviseLetter, chooseLetter } from './letter-advisor';

export const MAX_WRONG_GUESSES = 6;
const AI_DELAY_MS = 1100;

@Injectable()
export class HangmanStore implements OnDestroy {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly scorekeeper = inject(Scorekeeper);
  private aiSub?: Subscription;

  readonly mode = signal<TableMode>(openedAgainstAi() ? 'ai' : 'friend');
  readonly level = signal<HangmanLevel>('casual');
  readonly word = signal('');
  readonly hint = signal('');
  readonly guessedLetters = signal<ReadonlySet<string>>(new Set());
  readonly wrongGuessCount = signal(0);
  /** Whose turn it is, by seat. */
  readonly currentPlayer = signal(0);
  /** Letters found by each side. */
  readonly scores = signal<readonly number[]>([]);
  /** Shown on request, and only until the next guess. */
  readonly advice = signal<LetterAdvice | null>(null);

  readonly letters = computed<HangmanLetter[]>(() => {
    const guessed = this.guessedLetters();
    return [...this.word()].map((char) => ({ char, revealed: guessed.has(char) }));
  });
  readonly hits = computed<ReadonlySet<string>>(
    () => new Set([...this.guessedLetters()].filter((letter) => this.word().includes(letter))),
  );

  readonly isVictory = computed(() => this.letters().every((letter) => letter.revealed));
  readonly isDefeat = computed(() => this.wrongGuessCount() >= MAX_WRONG_GUESSES);
  readonly isGameOver = computed(() => this.isVictory() || this.isDefeat());
  readonly aiToMove = computed(
    () => this.mode() === 'ai' && this.currentPlayer() === AI_SEAT && !this.isGameOver(),
  );
  /** Index of the winning side, once the word is solved. */
  readonly winner = computed(() => (this.isVictory() ? leadingSide(this.scores()) : null));

  constructor() {
    this.newGame();
  }

  ngOnDestroy(): void {
    this.aiSub?.unsubscribe();
  }

  setMode(mode: TableMode): void {
    this.mode.set(mode);
    this.newGame();
  }

  setLevel(level: HangmanLevel): void {
    this.level.set(level);
    this.newGame();
  }

  newGame(): void {
    this.aiSub?.unsubscribe();
    const entry = pickRandom(HANGMAN_WORD_LIST.filter(({ word }) => word !== this.word()));
    this.word.set(entry.word);
    this.hint.set(entry.hint);
    this.guessedLetters.set(new Set());
    this.wrongGuessCount.set(0);
    this.currentPlayer.set(0);
    this.scores.set(SIDES[this.mode()].map(() => 0));
    this.advice.set(null);
  }

  guessLetter(letter: string): void {
    if (!this.aiToMove()) this.guess(letter);
  }

  askAdvice(): void {
    if (this.isGameOver() || this.aiToMove()) return;
    this.advice.set(adviseLetter(this.letters(), this.guessedLetters()));
    this.sound.play('flip');
  }

  private guess(letter: string): void {
    if (this.isGameOver() || this.guessedLetters().has(letter)) return;

    this.advice.set(null);
    this.guessedLetters.update((guessed) => new Set(guessed).add(letter));
    const side = sideOf(this.mode(), this.currentPlayer());
    const hit = this.word().includes(letter);
    if (hit) {
      this.scores.update((scores) => scores.map((score, i) => (i === side ? score + 1 : score)));
    } else {
      this.wrongGuessCount.update((count) => count + 1);
      this.currentPlayer.update((seat) => nextSeat(this.mode(), seat));
    }

    if (this.isGameOver()) {
      this.finish();
      return;
    }
    this.sound.play(hit ? 'good' : 'bad');
    this.letAiGuess();
  }

  private letAiGuess(): void {
    if (!this.aiToMove()) return;
    this.aiSub?.unsubscribe();
    this.aiSub = timer(AI_DELAY_MS).subscribe(() =>
      this.guess(chooseLetter(this.letters(), this.guessedLetters(), this.level())),
    );
  }

  private finish(): void {
    const winner = this.winner();
    const againstAi = this.mode() === 'ai';
    const lost = this.isDefeat() || (againstAi && winner === AI_SEAT);

    this.sound.play(lost ? 'lose' : 'win');
    if (!lost) this.celebration.fire();
    this.scorekeeper.seated('hangman', {
      mode: this.mode(),
      // A hanged man means nobody solved it.
      winner: winner === 'tie' ? null : winner,
      scores: this.scores(),
      note: `${this.isDefeat() ? 'nobody got' : 'the word was'} ${this.word().toLowerCase()}`,
    });
  }
}
