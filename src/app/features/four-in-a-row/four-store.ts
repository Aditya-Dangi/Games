import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subscription, timer } from 'rxjs';
import { PlayMode, PlayerId, otherPlayer } from '../../core/models/player.model';
import { Celebration } from '../../core/services/celebration';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { openedAgainstAi } from '../../core/util/util';
import { FourLevel, chooseColumn } from './four-ai';
import { COLS, Disc, ROWS, dropRow, winningLine } from './four.model';

const AI_PLAYER: PlayerId = 2;
const AI_DELAY_MS = 750;

@Injectable()
export class FourStore implements OnDestroy {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly scorekeeper = inject(Scorekeeper);
  private aiSub?: Subscription;
  /** Going first is an advantage, so it alternates between rounds. */
  private starter: PlayerId = 1;

  readonly mode = signal<PlayMode>(openedAgainstAi() ? 'ai' : 'friend');
  readonly level = signal<FourLevel>('medium');
  readonly board = signal<readonly Disc[]>(emptyBoard());
  readonly turn = signal<PlayerId>(1);
  readonly winner = signal<PlayerId | null>(null);
  readonly winLine = signal<readonly number[] | null>(null);
  readonly wins = signal<Record<PlayerId, number>>({ 1: 0, 2: 0 });
  readonly hint = signal<number | null>(null);

  readonly full = computed(() => this.board().every(Boolean));
  readonly over = computed(() => this.winner() !== null || this.full());
  readonly aiToMove = computed(
    () => this.mode() === 'ai' && !this.over() && this.turn() === AI_PLAYER,
  );

  ngOnDestroy(): void {
    this.aiSub?.unsubscribe();
  }

  drop(col: number): void {
    if (!this.aiToMove()) this.place(col);
  }

  setMode(mode: PlayMode): void {
    this.mode.set(mode);
    this.resetScore();
  }

  setLevel(level: FourLevel): void {
    this.level.set(level);
    this.resetScore();
  }

  nextRound(): void {
    this.starter = otherPlayer(this.starter);
    this.startRound();
  }

  resetScore(): void {
    this.wins.set({ 1: 0, 2: 0 });
    this.starter = 1;
    this.startRound();
  }

  showHint(): void {
    if (!this.over() && !this.aiToMove()) {
      this.hint.set(chooseColumn(this.board(), this.turn(), 'hard'));
    }
  }

  private startRound(): void {
    this.aiSub?.unsubscribe();
    this.board.set(emptyBoard());
    this.turn.set(this.starter);
    this.winner.set(null);
    this.winLine.set(null);
    this.hint.set(null);
    this.letAiMove();
  }

  private place(col: number): void {
    const row = dropRow(this.board(), col);
    if (this.over() || row < 0) return;

    const player = this.turn();
    const cell = row * COLS + col;
    this.board.update((board) => board.map((disc, index) => (index === cell ? player : disc)));
    this.hint.set(null);

    const line = winningLine(this.board(), cell);
    if (line) {
      this.winner.set(player);
      this.winLine.set(line);
      this.finish();
    } else if (this.full()) {
      this.finish();
    } else {
      this.sound.play(player === 1 ? 'place' : 'reply');
      this.turn.set(otherPlayer(player));
      this.letAiMove();
    }
  }

  private letAiMove(): void {
    if (!this.aiToMove()) return;
    this.aiSub?.unsubscribe();
    this.aiSub = timer(AI_DELAY_MS).subscribe(() =>
      this.place(chooseColumn(this.board(), AI_PLAYER, this.level())),
    );
  }

  private finish(): void {
    const winner = this.winner();
    if (!winner) {
      this.sound.play('bad');
      this.record(null);
      return;
    }
    this.wins.update((wins) => ({ ...wins, [winner]: wins[winner] + 1 }));
    const againstAi = this.mode() === 'ai';
    const aiWon = againstAi && winner === AI_PLAYER;
    this.sound.play(aiWon ? 'lose' : 'win');
    if (!aiWon) this.celebration.fire();
    this.record(winner);
  }

  private record(winner: PlayerId | null): void {
    const mode = this.mode();
    this.scorekeeper.duel('four-in-a-row', {
      mode,
      winner,
      note: mode === 'ai' ? `${this.level()} AI` : '',
    });
  }
}

function emptyBoard(): Disc[] {
  return Array<Disc>(ROWS * COLS).fill(0);
}
