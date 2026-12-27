import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subscription, interval } from 'rxjs';
import { Celebration } from '../../core/services/celebration';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { formatTime } from '../../core/util/util';
import { QueensAdvice, advise } from './queens-coach';
import { CELLS, SIZE, clash, createPuzzle } from './queens.model';

export type Mark = 'queen' | 'cross' | null;

@Injectable()
export class QueensStore implements OnDestroy {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly scorekeeper = inject(Scorekeeper);
  private clock?: Subscription;
  private history: (readonly Mark[])[] = [];

  readonly puzzle = signal(createPuzzle());
  readonly marks = signal<readonly Mark[]>(blank());
  readonly seconds = signal(0);
  readonly solved = signal(false);
  readonly hints = signal(0);
  readonly advice = signal<QueensAdvice | null>(null);
  readonly canUndo = signal(false);

  readonly queens = computed(() => cellsWith(this.marks(), 'queen'));
  readonly clashing = computed(() => {
    const queens = this.queens();
    const regions = this.puzzle().regions;
    return new Set(queens.filter((cell) => queens.some((other) => clash(cell, other, regions))));
  });

  constructor() {
    this.startClock();
  }

  ngOnDestroy(): void {
    this.clock?.unsubscribe();
  }

  newPuzzle(): void {
    this.puzzle.set(createPuzzle());
    this.clear();
  }

  clear(): void {
    this.history = [];
    this.canUndo.set(false);
    this.marks.set(blank());
    this.seconds.set(0);
    this.solved.set(false);
    this.hints.set(0);
    this.advice.set(null);
    this.startClock();
  }

  /** Empty, then a cross, then a queen, then empty again. */
  cycle(cell: number): void {
    const mark = this.marks()[cell];
    this.setMarks([cell], mark === null ? 'cross' : mark === 'cross' ? 'queen' : null);
  }

  placeQueen(cell: number): void {
    this.setMarks([cell], this.marks()[cell] === 'queen' ? null : 'queen');
  }

  /** Crosses out empty squares as the pointer is dragged over them. */
  crossOut(cell: number): void {
    if (this.marks()[cell] === null) this.setMarks([cell], 'cross');
  }

  undo(): void {
    const last = this.history.pop();
    if (!last || this.solved()) return;
    this.marks.set(last);
    this.advice.set(null);
    this.canUndo.set(this.history.length > 0);
  }

  askCoach(): void {
    if (this.solved()) return;
    this.hints.update((hints) => hints + 1);
    this.advice.set(advise(this.puzzle(), this.queens(), cellsWith(this.marks(), 'cross')));
  }

  followAdvice(): void {
    const advice = this.advice();
    if (!advice) return;
    this.setMarks(advice.cells, advice.kind === 'mistake' ? null : advice.kind);
  }

  private setMarks(cells: readonly number[], mark: Mark): void {
    if (this.solved()) return;
    this.history.push(this.marks());
    this.canUndo.set(true);
    this.advice.set(null);
    this.marks.update((marks) => marks.map((old, cell) => (cells.includes(cell) ? mark : old)));

    if (mark !== 'queen') this.sound.play('tap');
    else this.sound.play(this.clashing().size ? 'bad' : 'place');
    if (this.queens().length === SIZE && !this.clashing().size) this.finish();
  }

  private startClock(): void {
    this.clock?.unsubscribe();
    this.clock = interval(1000).subscribe(() => this.seconds.update((seconds) => seconds + 1));
  }

  private finish(): void {
    this.clock?.unsubscribe();
    this.solved.set(true);
    this.scorekeeper.solo('queens', `Solved in ${formatTime(this.seconds())}`);
    this.sound.play('win');
    this.celebration.fire();
  }
}

function blank(): Mark[] {
  return Array<Mark>(CELLS).fill(null);
}

function cellsWith(marks: readonly Mark[], wanted: Mark): number[] {
  return marks.flatMap((mark, cell) => (mark === wanted ? [cell] : []));
}
