import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Subscription, timer } from 'rxjs';
import { Celebration } from '../../../core/services/celebration';
import { Sound } from '../../../core/services/sound';
import { prefersReducedMotion } from '../../../core/util/util';
import { PointerTilt } from '../../../shared/directives/pointer-tilt';
import { chooseMove } from '../../tic-tac-toe/ttt-ai';
import { TttCell, TttMark, checkWinner, isDraw } from '../../tic-tac-toe/ttt.model';

const DEMO_MOVE_MS = 1000;
const DEMO_REST_MS = 2600;
const AI_MOVE_MS = 650;

/** A solid Tic-Tac-Toe board. It plays itself until someone clicks a tile, then plays them. */
@Component({
  selector: 'app-hero-board',
  imports: [PointerTilt],
  templateUrl: './hero-board.html',
  styleUrl: './hero-board.scss',
})
export class HeroBoard {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private nextSub?: Subscription;

  protected readonly cells = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  /** Each piece is a stack of flat slices, which together look solid. */
  protected readonly slices = [0, 1, 2, 3, 4, 5, 6, 7];
  protected readonly board = signal<TttCell[]>(emptyBoard());
  protected readonly turn = signal<TttMark>('X');
  protected readonly demo = signal(true);

  protected readonly outcome = computed(() => checkWinner(this.board()));
  protected readonly isOver = computed(() => !!this.outcome().winner || isDraw(this.board()));
  private readonly isEmpty = computed(() => this.board().every((cell) => !cell));

  protected readonly caption = computed(() => {
    if (this.demo()) return 'Tap to take over. It plays back.';
    if (this.outcome().winner)
      return this.outcome().winner === 'X'
        ? 'You win! Tap to clear the board.'
        : 'The AI wins. Tap to clear the board.';
    if (this.isOver()) return 'A draw. Tap to clear the board.';
    if (this.isEmpty()) return 'New game. Pick your first tile.';
    return this.turn() === 'X' ? 'Your move.' : 'The AI is thinking…';
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.nextSub?.unsubscribe());
    if (!prefersReducedMotion()) this.playDemo();
  }

  protected tap(index: number): void {
    if (this.demo()) {
      this.nextSub?.unsubscribe();
      this.demo.set(false);
      if (!this.isEmpty()) return this.startOver();
    }
    if (this.isOver()) return this.startOver();
    if (this.turn() !== 'X' || this.board()[index]) return;

    this.place(index);
    this.sound.play('place');
    if (this.isOver()) {
      this.finish();
      return;
    }
    this.after(AI_MOVE_MS, () => {
      this.place(chooseMove(this.board(), 'O', 'tricky'));
      this.sound.play('reply');
      if (this.isOver()) this.finish();
    });
  }

  protected label(index: number): string {
    return `Tile ${index + 1}, ${this.board()[index] ?? 'empty'}`;
  }

  private playDemo(): void {
    this.after(this.isOver() ? DEMO_REST_MS : DEMO_MOVE_MS, () => {
      if (this.isOver()) this.clear();
      else this.place(chooseMove(this.board(), this.turn(), 'tricky'));
      this.playDemo();
    });
  }

  private place(index: number): void {
    const mark = this.turn();
    this.board.update((board) => board.map((cell, i) => (i === index ? mark : cell)));
    this.turn.set(mark === 'X' ? 'O' : 'X');
  }

  private finish(): void {
    const winner = this.outcome().winner;
    if (winner === 'X') this.celebration.fire();
    this.sound.play(winner === 'X' ? 'win' : winner === 'O' ? 'lose' : 'bad');
  }

  /** Only clears the board. The next tap is the first move, so no tap ever does both. */
  private startOver(): void {
    this.clear();
    this.sound.play('flip');
  }

  private clear(): void {
    this.board.set(emptyBoard());
    this.turn.set('X');
  }

  private after(ms: number, next: () => void): void {
    this.nextSub?.unsubscribe();
    this.nextSub = timer(ms).subscribe(next);
  }
}

function emptyBoard(): TttCell[] {
  return Array<TttCell>(9).fill(null);
}
