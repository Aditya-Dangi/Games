import { Injectable, computed, inject, signal } from '@angular/core';
import { Celebration } from '../../core/services/celebration';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { Stats } from '../../core/services/stats';
import { bestPlacement, dealShapes } from './block-fit-ai';
import {
  Board,
  Placement,
  SIZE,
  Shape,
  cellsFor,
  emptyBoard,
  fitsAnywhere,
  placeShape,
} from './block-fit.model';

export interface ClearedCell {
  id: number;
  row: number;
  col: number;
  colour: string;
}

@Injectable()
export class BlockFitStore {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly stats = inject(Stats);
  private readonly scorekeeper = inject(Scorekeeper);
  private nextId = 0;

  readonly board = signal<Board>(emptyBoard());
  readonly tray = signal<readonly (Shape | null)[]>(dealShapes(emptyBoard()));
  /** Goes up with every deal, so new pieces animate in. */
  readonly deal = signal(0);
  readonly score = signal(0);
  /** Placements in a row that cleared something. */
  readonly combo = signal(0);
  readonly over = signal(false);
  readonly beatBest = signal(false);
  readonly cleared = signal<readonly ClearedCell[]>([]);
  readonly lastGain = signal<{ id: number; points: number; text: string } | null>(null);
  readonly hint = signal<Placement | null>(null);

  readonly best = computed(() => this.stats.for('block-fit').best);
  readonly stuck = computed(() =>
    this.tray().map((shape) => !!shape && !fitsAnywhere(this.board(), shape)),
  );

  /** Returns whether the piece fitted there. */
  place({ piece, row, col }: Placement): boolean {
    const shape = this.tray()[piece];
    if (!shape || this.over()) return false;
    const cells = cellsFor(this.board(), shape, row, col);
    if (!cells) return false;

    const before = [...this.board()];
    for (const cell of cells) before[cell] = shape.colour;
    const after = placeShape(this.board(), shape, cells);

    this.hint.set(null);
    this.board.set(after.board);
    this.tray.update((tray) => tray.map((other, index) => (index === piece ? null : other)));
    this.scorePlacement(shape, after.lines);
    this.cleared.set(
      [...after.cleared].map((cell) => ({
        id: this.nextId++,
        row: Math.floor(cell / SIZE),
        col: cell % SIZE,
        colour: before[cell]!,
      })),
    );

    if (this.tray().every((other) => !other)) {
      this.tray.set(dealShapes(this.board()));
      this.deal.update((deal) => deal + 1);
    }
    if (!this.tray().some((other) => other && fitsAnywhere(this.board(), other))) this.finish();
    return true;
  }

  showHint(): void {
    this.hint.set(bestPlacement(this.board(), this.tray()));
  }

  restart(): void {
    this.board.set(emptyBoard());
    this.tray.set(dealShapes(emptyBoard()));
    this.deal.update((deal) => deal + 1);
    this.score.set(0);
    this.combo.set(0);
    this.over.set(false);
    this.cleared.set([]);
    this.lastGain.set(null);
    this.hint.set(null);
  }

  private scorePlacement(shape: Shape, lines: number): void {
    this.combo.update((combo) => (lines ? combo + 1 : 0));
    const combo = this.combo();
    const points = shape.cells.length + lines * lines * 10 * Math.max(1, combo);
    this.score.update((score) => score + points);
    this.sound.play(lines > 1 ? 'climb' : lines ? 'good' : 'place');
    if (!lines) return;
    const praise = combo > 1 ? `Combo ×${combo}` : lines > 1 ? `${lines} at once` : '';
    this.lastGain.set({ id: this.nextId++, points, text: praise });
  }

  private finish(): void {
    this.over.set(true);
    this.beatBest.set(this.score() > this.best());
    this.scorekeeper.solo('block-fit', `${this.score().toLocaleString()} points`, this.score());
    this.sound.play(this.beatBest() ? 'win' : 'lose');
    if (this.beatBest()) this.celebration.fire();
  }
}
