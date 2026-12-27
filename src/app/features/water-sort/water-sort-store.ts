import { Injectable, computed, inject, signal } from '@angular/core';
import { Celebration } from '../../core/services/celebration';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { Stats } from '../../core/services/stats';
import { Pour, Tube, createPuzzle, isSorted, pour, pourAmount, solve } from './water-solver';

const FEWEST_COLOURS = 4;
const MOST_COLOURS = 10;

@Injectable()
export class WaterSortStore {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly stats = inject(Stats);
  private readonly scorekeeper = inject(Scorekeeper);
  private start: readonly Tube[] = [];
  private history: (readonly Tube[])[] = [];
  /** The rest of the solution being shown, while the player keeps to it. */
  private plan: Pour[] = [];

  /** The furthest level finished so far decides where to carry on. */
  readonly level = signal(this.stats.for('water-sort').best + 1);
  readonly tubes = signal<readonly Tube[]>([]);
  readonly pours = signal(0);
  readonly done = signal(false);
  readonly extraUsed = signal(false);
  readonly hint = signal<Pour | null>(null);
  readonly advice = signal('');
  readonly canUndo = computed(() => this.pours() > 0 && !this.done());

  constructor() {
    this.loadLevel();
  }

  nextLevel(): void {
    this.level.update((level) => level + 1);
    this.loadLevel();
  }

  restart(): void {
    this.reset(this.start);
  }

  canPour(move: Pour): boolean {
    return !this.done() && pourAmount(this.tubes(), move) > 0;
  }

  makePour(move: Pour): void {
    if (!this.canPour(move)) return;
    const planned = this.plan[0];
    this.plan = planned?.from === move.from && planned.to === move.to ? this.plan.slice(1) : [];

    this.history.push(this.tubes());
    this.tubes.set(pour(this.tubes(), move));
    this.pours.update((pours) => pours + 1);
    this.clearHint();

    if (isSorted(this.tubes())) this.finish();
  }

  undo(): void {
    const last = this.history.pop();
    if (!last) return;
    this.plan = [];
    this.tubes.set(last);
    this.pours.update((pours) => pours - 1);
    this.clearHint();
    this.sound.play('tap');
  }

  addTube(): void {
    if (this.extraUsed() || this.done()) return;
    this.extraUsed.set(true);
    // Earlier arrangements get the tube too, so undo still lines up.
    this.history = this.history.map((tubes) => [...tubes, []]);
    this.tubes.update((tubes) => [...tubes, []]);
    this.plan = [];
    this.clearHint();
  }

  showHint(): void {
    if (this.done()) return;
    if (!this.plan.length) {
      const solution = solve(this.tubes());
      if (solution.kind !== 'solved') {
        this.advice.set(
          solution.kind === 'impossible'
            ? 'There is no way to finish from here. Undo a few pours, or add a tube.'
            : 'This one is too tangled to solve quickly. Undoing a few pours will help.',
        );
        return;
      }
      this.plan = solution.pours;
    }
    this.hint.set(this.plan[0]);
    this.advice.set(
      `Pour tube ${this.plan[0].from + 1} into tube ${this.plan[0].to + 1}. The way I see it, there are ${this.plan.length} pours to go.`,
    );
  }

  private loadLevel(): void {
    const colours = Math.min(FEWEST_COLOURS + Math.floor(this.level() / 2), MOST_COLOURS);
    this.start = createPuzzle(colours);
    this.reset(this.start);
  }

  private reset(tubes: readonly Tube[]): void {
    this.history = [];
    this.plan = [];
    this.tubes.set(tubes);
    this.pours.set(0);
    this.done.set(false);
    this.extraUsed.set(false);
    this.clearHint();
  }

  private clearHint(): void {
    this.hint.set(null);
    this.advice.set('');
  }

  private finish(): void {
    this.done.set(true);
    this.scorekeeper.solo(
      'water-sort',
      `Level ${this.level()} in ${this.pours()} pours`,
      this.level(),
    );
    this.sound.play('win');
    this.celebration.fire();
  }
}
