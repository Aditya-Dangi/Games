import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subscription, timer } from 'rxjs';
import { PlayMode, PlayerId } from '../../core/models/player.model';
import { Celebration } from '../../core/services/celebration';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { openedAgainstAi } from '../../core/util/util';
import { TttLevel, chooseMove, scoreMoves } from './ttt-ai';
import { TttCell, TttMark, checkWinner, isDraw } from './ttt.model';

type Status = 'playing' | 'won' | 'draw';
export type MoveOutlook = 'win' | 'draw' | 'loss';

const AI_MARK: TttMark = 'O';
const AI_DELAY_MS = 620;

export function playerOf(mark: TttMark): PlayerId {
  return mark === 'X' ? 1 : 2;
}

@Injectable()
export class TttStore implements OnDestroy {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly scorekeeper = inject(Scorekeeper);
  private aiSub?: Subscription;
  /** Whoever starts has the advantage, so it alternates between rounds. */
  private starter: TttMark = 'X';

  readonly mode = signal<PlayMode>(openedAgainstAi() ? 'ai' : 'friend');
  readonly level = signal<TttLevel>('unbeatable');
  readonly board = signal<TttCell[]>(emptyBoard());
  readonly turn = signal<TttMark>('X');
  readonly status = signal<Status>('playing');
  readonly winner = signal<TttMark | null>(null);
  readonly winLine = signal<number[] | null>(null);
  readonly wins = signal<Record<PlayerId, number>>({ 1: 0, 2: 0 });
  readonly draws = signal(0);
  readonly showOutlook = signal(false);

  readonly aiToMove = computed(
    () => this.mode() === 'ai' && this.status() === 'playing' && this.turn() === AI_MARK,
  );

  /** For each cell, how the game ends if the current player goes there. */
  readonly outlook = computed<(MoveOutlook | null)[]>(() => {
    const result: (MoveOutlook | null)[] = Array(9).fill(null);
    if (!this.showOutlook() || this.status() !== 'playing') return result;
    for (const { index, score } of scoreMoves(this.board(), this.turn())) {
      result[index] = score > 0 ? 'win' : score < 0 ? 'loss' : 'draw';
    }
    return result;
  });

  ngOnDestroy(): void {
    this.aiSub?.unsubscribe();
  }

  move(index: number): void {
    if (this.aiToMove()) return;
    this.place(index);
  }

  setMode(mode: PlayMode): void {
    this.mode.set(mode);
    this.resetScore();
  }

  setLevel(level: TttLevel): void {
    this.level.set(level);
    this.resetScore();
  }

  nextRound(): void {
    this.starter = this.starter === 'X' ? 'O' : 'X';
    this.startRound();
  }

  resetScore(): void {
    this.wins.set({ 1: 0, 2: 0 });
    this.draws.set(0);
    this.starter = 'X';
    this.startRound();
  }

  private startRound(): void {
    this.aiSub?.unsubscribe();
    this.board.set(emptyBoard());
    this.turn.set(this.starter);
    this.status.set('playing');
    this.winner.set(null);
    this.winLine.set(null);
    this.letAiMove();
  }

  private place(index: number): void {
    if (this.status() !== 'playing' || this.board()[index]) return;

    const mark = this.turn();
    const board = [...this.board()];
    board[index] = mark;
    this.board.set(board);

    const { winner, line } = checkWinner(board);
    if (winner) {
      this.winner.set(winner);
      this.winLine.set(line);
      this.finish('won');
    } else if (isDraw(board)) {
      this.finish('draw');
    } else {
      this.sound.play(mark === 'X' ? 'place' : 'reply');
      this.turn.set(mark === 'X' ? 'O' : 'X');
      this.letAiMove();
    }
  }

  private letAiMove(): void {
    if (!this.aiToMove()) return;
    this.aiSub?.unsubscribe();
    this.aiSub = timer(AI_DELAY_MS).subscribe(() =>
      this.place(chooseMove(this.board(), AI_MARK, this.level())),
    );
  }

  private finish(status: Status): void {
    this.status.set(status);
    const winner = this.winner();
    const againstAi = this.mode() === 'ai';

    if (!winner) {
      this.draws.update((draws) => draws + 1);
      this.sound.play('bad');
      this.record(null);
      return;
    }

    const player = playerOf(winner);
    this.wins.update((wins) => ({ ...wins, [player]: wins[player] + 1 }));

    const aiWon = againstAi && winner === AI_MARK;
    this.sound.play(aiWon ? 'lose' : 'win');
    if (!aiWon) this.celebration.fire();
    this.record(player);
  }

  private record(winner: PlayerId | null): void {
    const mode = this.mode();
    this.scorekeeper.duel('tic-tac-toe', {
      mode,
      winner,
      note: mode === 'ai' ? `${this.level()} AI` : '',
    });
  }
}

function emptyBoard(): TttCell[] {
  return Array<TttCell>(9).fill(null);
}
