import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Celebration } from '../../core/services/celebration';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { Stats } from '../../core/services/stats';
import { Theme } from '../../core/services/theme';
import { GameLoop, prepareCanvas } from '../../core/util/game-loop';
import { isKeyTaken } from '../../core/util/util';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { GameResult } from '../../shared/game-result/game-result';
import {
  COLOURS,
  COLS,
  Kind,
  Piece,
  ROWS,
  Well,
  bestLanding,
  dropped,
  fits,
  fullRows,
  locked,
  newBag,
  newPiece,
  shapeOf,
  squaresOf,
  turned,
  withoutRows,
} from './blocks-engine';

type Status = 'ready' | 'running' | 'paused' | 'over';

const CELL = 30;
const WIDTH = COLS * CELL;
const HEIGHT = ROWS * CELL;
const LINE_POINTS = [0, 100, 300, 500, 800];
const LINES_PER_LEVEL = 10;
/** Time to slide a piece once it has touched down. */
const LOCK_SECONDS = 0.45;
const CLEAR_SECONDS = 0.28;
const PILOT_SECONDS = 0.055;

@Component({
  selector: 'app-falling-blocks',
  imports: [GamePageHeader, GameResult, NgTemplateOutlet],
  templateUrl: './falling-blocks.html',
  styleUrl: './falling-blocks.scss',
  host: { '(document:keydown)': 'onKey($event)', '(document:visibilitychange)': 'onHide()' },
})
export class FallingBlocks {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly stats = inject(Stats);
  private readonly scorekeeper = inject(Scorekeeper);
  private readonly theme = inject(Theme);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private context!: CanvasRenderingContext2D;
  private readonly loop = new GameLoop((seconds) => this.step(seconds));

  private well: Well = emptyWell();
  private piece: Piece | null = null;
  private queue: Kind[] = [];
  private canHold = true;
  private fall = 0;
  private grounded = 0;
  private clearing: { rows: readonly number[]; age: number } | null = null;
  private target: Piece | null = null;
  private pilotWait = 0;
  private time = 0;
  private assisted = false;

  protected readonly status = signal<Status>('ready');
  protected readonly score = signal(0);
  protected readonly lines = signal(0);
  protected readonly held = signal<Kind | null>(null);
  protected readonly upcoming = signal<readonly Kind[]>([]);
  protected readonly showSpot = signal(false);
  protected readonly autopilot = signal(false);
  protected readonly beatBest = signal(false);
  protected readonly level = computed(() => 1 + Math.floor(this.lines() / LINES_PER_LEVEL));
  protected readonly best = computed(() => this.stats.for('falling-blocks').best);
  protected readonly shapeOf = shapeOf;
  protected readonly resultDetail = computed(() => {
    if (this.assisted) return `${this.lines()} lines. The AI helped, so this one doesn’t count.`;
    return (
      `${this.lines()} lines. ` +
      (this.beatBest() ? 'Your best score so far.' : `Your best is ${this.best()}.`)
    );
  });

  constructor() {
    afterNextRender(() => {
      this.context = prepareCanvas(this.canvas().nativeElement, WIDTH, HEIGHT);
      this.loop.start();
    });
    inject(DestroyRef).onDestroy(() => this.loop.stop());
  }

  protected previewColour(kind: Kind): string {
    return COLOURS[kind];
  }

  protected start(): void {
    this.well = emptyWell();
    this.queue = [...newBag(), ...newBag()];
    this.clearing = null;
    this.assisted = this.autopilot();
    this.score.set(0);
    this.lines.set(0);
    this.held.set(null);
    this.beatBest.set(false);
    this.canHold = true;
    this.status.set('running');
    this.nextPiece();
  }

  protected togglePause(): void {
    if (this.status() === 'running') this.status.set('paused');
    else if (this.status() === 'paused') this.status.set('running');
  }

  protected onHide(): void {
    if (document.hidden && this.status() === 'running') this.togglePause();
  }

  protected toggleAutopilot(): void {
    this.autopilot.update((on) => !on);
    if (!this.autopilot()) return;
    this.assisted = true;
    this.target = null;
    if (this.status() === 'paused') this.togglePause();
    else if (this.status() !== 'running') this.start();
  }

  protected onKey(event: KeyboardEvent): void {
    if (isKeyTaken(event)) return;
    const key = event.key.toLowerCase();
    if (key === 'p' && !event.repeat) return this.togglePause();
    if (this.status() !== 'running' || (key === ' ' && event.target instanceof HTMLButtonElement))
      return;

    const actions: Record<string, () => void> = {
      arrowleft: () => this.shift(-1),
      a: () => this.shift(-1),
      arrowright: () => this.shift(1),
      d: () => this.shift(1),
      arrowdown: () => this.softDrop(),
      s: () => this.softDrop(),
      arrowup: () => !event.repeat && this.turn(),
      w: () => !event.repeat && this.turn(),
      ' ': () => !event.repeat && this.hardDrop(),
      c: () => !event.repeat && this.hold(),
    };
    const action = actions[key];
    if (!action) return;
    event.preventDefault();
    if (!this.autopilot()) action();
  }

  protected shift(columns: number): void {
    this.tryMove((piece) => ({ ...piece, col: piece.col + columns }));
  }

  protected turn(): void {
    if (this.tryMove((piece) => turned(this.well, piece))) this.sound.play('flip');
  }

  protected softDrop(): void {
    if (this.tryMove((piece) => ({ ...piece, row: piece.row + 1 }))) {
      this.fall = 0;
      this.score.update((score) => score + 1);
    }
  }

  protected hardDrop(): void {
    if (!this.piece || !this.isPlaying()) return;
    const landed = dropped(this.well, this.piece);
    this.score.update((score) => score + (landed.row - this.piece!.row) * 2);
    this.piece = landed;
    this.lock();
  }

  /** Puts the piece aside, or swaps it for the one that is there. Once per piece. */
  protected hold(): void {
    if (!this.piece || !this.canHold || !this.isPlaying()) return;
    const other = this.held();
    this.held.set(this.piece.kind);
    this.sound.play('tap');
    if (other) this.bringIn(other);
    else this.nextPiece();
    this.canHold = false;
  }

  private isPlaying(): boolean {
    return this.status() === 'running' && !this.clearing;
  }

  private tryMove(change: (piece: Piece) => Piece | null): boolean {
    if (!this.piece || !this.isPlaying()) return false;
    const next = change(this.piece);
    if (!next || !fits(this.well, next)) return false;
    this.piece = next;
    this.grounded = 0;
    return true;
  }

  private nextPiece(): void {
    if (this.queue.length < 8) this.queue.push(...newBag());
    this.bringIn(this.queue.shift()!);
    this.upcoming.set(this.queue.slice(0, 3));
    this.canHold = true;
  }

  private bringIn(kind: Kind): void {
    this.piece = newPiece(kind);
    this.fall = 0;
    this.grounded = 0;
    this.target = null;
    if (!fits(this.well, this.piece)) this.finish();
  }

  private step(seconds: number): void {
    this.time += seconds;
    if (this.status() === 'running') {
      if (this.clearing) this.finishClearing(seconds);
      else if (this.piece) this.dropBy(seconds);
    }
    this.paint();
  }

  private dropBy(seconds: number): void {
    if (this.autopilot()) this.steer(seconds);
    if (!this.piece || !this.isPlaying()) return;

    if (!fits(this.well, { ...this.piece, row: this.piece.row + 1 })) {
      this.grounded += seconds;
      if (this.grounded > LOCK_SECONDS) this.lock();
      return;
    }
    const level = Math.min(this.level(), 15);
    const secondsPerRow = (0.8 - (level - 1) * 0.007) ** (level - 1);
    this.fall += seconds / secondsPerRow;
    while (this.fall >= 1 && fits(this.well, { ...this.piece, row: this.piece.row + 1 })) {
      this.piece = { ...this.piece, row: this.piece.row + 1 };
      this.fall--;
      this.grounded = 0;
    }
    this.fall = Math.min(this.fall, 1);
  }

  /** The AI plays with the same moves as everyone else, one at a time. */
  private steer(seconds: number): void {
    this.pilotWait -= seconds;
    if (this.pilotWait > 0 || !this.piece) return;
    this.pilotWait = PILOT_SECONDS;
    const target = this.findTarget();
    if (!target) return this.hardDrop();
    if (this.piece.turn !== target.turn) {
      const next = turned(this.well, this.piece);
      if (next) this.piece = next;
      else this.hardDrop();
    } else if (this.piece.col !== target.col) {
      const col = this.piece.col + Math.sign(target.col - this.piece.col);
      if (fits(this.well, { ...this.piece, col })) this.piece = { ...this.piece, col };
      else this.hardDrop();
    } else {
      this.hardDrop();
    }
  }

  private findTarget(): Piece | null {
    if (this.piece) this.target ??= bestLanding(this.well, this.piece.kind, this.queue[0]);
    return this.target;
  }

  private lock(): void {
    if (!this.piece) return;
    const outOfSight = squaresOf(this.piece).every(([row]) => row < 0);
    this.well = locked(this.well, this.piece);
    this.piece = null;
    if (outOfSight) return this.finish();

    const rows = fullRows(this.well);
    if (rows.length) {
      this.clearing = { rows, age: 0 };
      this.sound.play(rows.length === 4 ? 'climb' : 'good');
      return;
    }
    this.sound.play('place');
    this.nextPiece();
  }

  private finishClearing(seconds: number): void {
    const clearing = this.clearing!;
    clearing.age += seconds;
    if (clearing.age < CLEAR_SECONDS) return;
    this.well = withoutRows(this.well, clearing.rows);
    this.score.update((score) => score + LINE_POINTS[clearing.rows.length] * this.level());
    this.lines.update((lines) => lines + clearing.rows.length);
    this.clearing = null;
    this.nextPiece();
  }

  private finish(): void {
    this.status.set('over');
    this.beatBest.set(!this.assisted && this.score() > this.best());
    const result = `${this.score().toLocaleString()} points`;
    if (this.assisted) this.scorekeeper.solo('falling-blocks', `${result}, with the AI’s help`);
    else this.scorekeeper.solo('falling-blocks', result, this.score());
    this.sound.play(this.beatBest() ? 'win' : 'lose');
    if (this.beatBest()) this.celebration.fire();
  }

  private paint(): void {
    const context = this.context;
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.fillStyle = this.theme.tint(0.03);
    for (let col = 0; col < COLS; col += 2) context.fillRect(col * CELL, 0, CELL, HEIGHT);

    const clearing = this.clearing;
    this.well.forEach((kind, index) => {
      if (!kind) return;
      const row = Math.floor(index / COLS);
      const col = index % COLS;
      if (!clearing?.rows.includes(row)) return this.paintSquare(row, col, COLOURS[kind]);
      // Full rows flash white and shrink away from the middle.
      const progress = clearing.age / CLEAR_SECONDS;
      const size = Math.max(0, 1 - Math.max(0, progress * 1.8 - Math.abs(col - 4.5) / 6));
      context.fillStyle = this.theme.tint(0.9);
      context.fillRect(
        (col + (1 - size) / 2) * CELL,
        (row + (1 - size) / 2) * CELL,
        CELL * size,
        CELL * size,
      );
    });

    if (!this.piece) return;
    const colour = COLOURS[this.piece.kind];
    if (this.showSpot() && !this.autopilot()) this.paintSpot();
    context.globalAlpha = 0.22;
    for (const [row, col] of squaresOf(dropped(this.well, this.piece)))
      this.paintSquare(row, col, colour);
    context.globalAlpha = 1;
    for (const [row, col] of squaresOf(this.piece)) this.paintSquare(row, col, colour);
  }

  private paintSpot(): void {
    const target = this.findTarget();
    if (!target) return;
    this.assisted = true;
    const context = this.context;
    context.strokeStyle = this.theme.tint(0.65 + Math.sin(this.time * 6) * 0.3);
    context.lineWidth = 3;
    for (const [row, col] of squaresOf(target)) {
      context.strokeRect(col * CELL + 3, row * CELL + 3, CELL - 6, CELL - 6);
    }
  }

  private paintSquare(row: number, col: number, colour: string): void {
    const context = this.context;
    const x = col * CELL + 1;
    const y = row * CELL + 1;
    const size = CELL - 2;
    context.fillStyle = colour;
    context.beginPath();
    context.roundRect(x, y, size, size, 5);
    context.fill();
    context.fillStyle = 'rgba(255, 255, 255, 0.38)';
    context.fillRect(x + 4, y + 3, size - 8, 3);
    context.fillStyle = 'rgba(0, 0, 0, 0.2)';
    context.fillRect(x + 3, y + size - 5, size - 6, 4);
  }
}

function emptyWell(): (Kind | null)[] {
  return Array<Kind | null>(COLS * ROWS).fill(null);
}
