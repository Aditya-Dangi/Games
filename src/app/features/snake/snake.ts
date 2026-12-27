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
import { Direction, directionOf } from '../../core/util/direction';
import { GameLoop, prepareCanvas } from '../../core/util/game-loop';
import { isKeyTaken } from '../../core/util/util';
import { Swipe } from '../../shared/directives/swipe';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { GameResult } from '../../shared/game-result/game-result';
import { SegmentOption, Segmented } from '../../shared/segmented/segmented';
import { GRID, neighbour, pilot } from './snake-pilot';

type Speed = 'slow' | 'normal' | 'fast';
type Status = 'ready' | 'running' | 'paused' | 'over';

interface Crumb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

const CELL = 24;
const SIDE = GRID * CELL;
const TICK_SECONDS: Record<Speed, number> = { slow: 0.17, normal: 0.12, fast: 0.08 };
const PILOT_SECONDS = 0.05;
const OPPOSITE: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};
const START = [10 * GRID + 6, 10 * GRID + 5, 10 * GRID + 4];

const COLOURS = { shade: 'rgba(0, 0, 0, 0.24)', ink: '#0b0e0d', food: '#ff6f52', leaf: '#4fae62' };

@Component({
  selector: 'app-snake',
  imports: [GamePageHeader, GameResult, Segmented, Swipe],
  templateUrl: './snake.html',
  styleUrl: './snake.scss',
  host: { '(document:keydown)': 'onKey($event)', '(document:visibilitychange)': 'pause()' },
})
export class Snake {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly stats = inject(Stats);
  private readonly scorekeeper = inject(Scorekeeper);
  private readonly theme = inject(Theme);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private context!: CanvasRenderingContext2D;
  private readonly loop = new GameLoop((seconds) => this.step(seconds));

  /** Cells from head to tail. */
  private body: number[] = [...START];
  /** Where the tail was a tick ago, so it can slide out of there. */
  private lastTail = START.at(-1)! - 1;
  private heading: Direction = 'right';
  private turns: Direction[] = [];
  private food = 10 * GRID + 14;
  private sinceTick = 0;
  private sinceMeal = 0;
  private time = 0;
  private crumbs: Crumb[] = [];
  /** A run the AI steered does not count as the visitor's best. */
  private assisted = false;

  protected readonly speeds: readonly SegmentOption<Speed>[] = [
    { value: 'slow', label: 'Slow' },
    { value: 'normal', label: 'Normal' },
    { value: 'fast', label: 'Fast' },
  ];
  protected readonly speed = signal<Speed>('normal');
  protected readonly status = signal<Status>('ready');
  protected readonly eaten = signal(0);
  protected readonly autopilot = signal(false);
  protected readonly beatBest = signal(false);
  protected readonly best = computed(() => this.stats.for('snake').best);
  protected readonly resultDetail = computed(() => {
    if (this.assisted) return 'The AI was steering, so this one doesn’t count.';
    return this.beatBest() ? 'Your longest yet.' : `Your best is ${this.best()}.`;
  });

  constructor() {
    afterNextRender(() => {
      this.context = prepareCanvas(this.canvas().nativeElement, SIDE, SIDE);
      this.loop.start();
    });
    inject(DestroyRef).onDestroy(() => this.loop.stop());
  }

  protected start(): void {
    this.body = [...START];
    this.lastTail = START.at(-1)! - 1;
    this.heading = 'right';
    this.turns = [];
    this.crumbs = [];
    this.sinceTick = 0;
    this.sinceMeal = 0;
    this.assisted = this.autopilot();
    this.eaten.set(0);
    this.beatBest.set(false);
    this.placeFood();
    this.status.set('running');
  }

  protected pause(): void {
    if (this.status() === 'running' && document.hidden) this.status.set('paused');
  }

  protected togglePause(): void {
    if (this.status() === 'running') this.status.set('paused');
    else if (this.status() === 'paused') this.status.set('running');
  }

  protected toggleAutopilot(): void {
    this.autopilot.update((on) => !on);
    if (!this.autopilot()) return;
    this.assisted = true;
    if (this.status() === 'paused') this.togglePause();
    else if (this.status() !== 'running') this.start();
  }

  protected onKey(event: KeyboardEvent): void {
    if (isKeyTaken(event)) return;
    if (event.key === 'p' || event.key === 'P') return this.togglePause();
    const direction = directionOf(event);
    if (!direction) return;
    event.preventDefault();
    this.steer(direction);
  }

  protected steer(direction: Direction): void {
    if (this.autopilot()) return;
    if (this.status() === 'ready') this.start();
    if (this.status() !== 'running') return;
    // Two turns can wait, so a quick corner is never lost.
    const last = this.turns.at(-1) ?? this.heading;
    if (this.turns.length < 2 && direction !== last && direction !== OPPOSITE[last])
      this.turns.push(direction);
  }

  private step(seconds: number): void {
    this.time += seconds;
    if (this.status() === 'running') {
      const tick = this.autopilot() ? PILOT_SECONDS : TICK_SECONDS[this.speed()];
      this.sinceTick += seconds;
      if (this.sinceTick >= tick) {
        this.sinceTick %= tick;
        this.advance();
      }
      this.paint(seconds, this.status() === 'running' ? this.sinceTick / tick : 1);
    } else {
      this.paint(seconds, 1);
    }
  }

  private advance(): void {
    if (this.autopilot())
      this.heading = pilot(this.body, this.food, this.sinceMeal > GRID * GRID) ?? this.heading;
    else this.heading = this.turns.shift() ?? this.heading;

    const next = neighbour(this.body[0], this.heading);
    const eats = next === this.food;
    // The tail moves on in the same tick, so its cell is free unless the snake grows.
    if (next < 0 || (eats ? this.body : this.body.slice(0, -1)).includes(next))
      return this.finish();

    this.lastTail = this.body.at(-1)!;
    this.body.unshift(next);
    if (!eats) {
      this.sinceMeal++;
      this.body.pop();
      return;
    }
    this.sinceMeal = 0;
    this.eaten.update((eaten) => eaten + 1);
    this.sound.play('pop');
    this.scatter(next);
    if (this.body.length === GRID * GRID) return this.finish();
    this.placeFood();
  }

  private placeFood(): void {
    const taken = new Set(this.body);
    const free = Array.from({ length: GRID * GRID }, (_, cell) => cell).filter(
      (cell) => !taken.has(cell),
    );
    this.food = free[Math.floor(Math.random() * free.length)];
  }

  private finish(): void {
    this.status.set('over');
    this.beatBest.set(!this.assisted && this.eaten() > this.best());
    const result = `${this.eaten().toLocaleString()} eaten`;
    if (this.assisted) this.scorekeeper.solo('snake', `${result}, with the AI’s help`);
    else this.scorekeeper.solo('snake', result, this.eaten());
    this.sound.play(this.beatBest() ? 'win' : 'lose');
    if (this.beatBest()) this.celebration.fire();
  }

  private scatter(cell: number): void {
    const { x, y } = centre(cell);
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const speed = 60 + Math.random() * 130;
      this.crumbs.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1 });
    }
  }

  private paint(seconds: number, progress: number): void {
    const context = this.context;
    context.clearRect(0, 0, SIDE, SIDE);
    context.fillStyle = this.theme.tint(0.035);
    for (let cell = 0; cell < GRID * GRID; cell++) {
      const row = Math.floor(cell / GRID);
      const col = cell % GRID;
      if ((row + col) % 2) context.fillRect(col * CELL, row * CELL, CELL, CELL);
    }

    this.paintFood();
    this.paintSnake(progress);

    context.fillStyle = COLOURS.food;
    for (const crumb of this.crumbs) {
      crumb.x += crumb.vx * seconds;
      crumb.y += crumb.vy * seconds;
      crumb.life -= seconds * 2.4;
      if (crumb.life > 0)
        context.fillRect(crumb.x - 3, crumb.y - 3, 6 * crumb.life, 6 * crumb.life);
    }
    this.crumbs = this.crumbs.filter((crumb) => crumb.life > 0);
  }

  private paintFood(): void {
    const context = this.context;
    const { x, y } = centre(this.food);
    const radius = CELL * (0.4 + Math.sin(this.time * 5) * 0.035);
    context.fillStyle = COLOURS.food;
    context.beginPath();
    context.arc(x, y + 1, radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = COLOURS.leaf;
    context.beginPath();
    context.ellipse(x + 4, y - radius, 6, 3, -0.6, 0, Math.PI * 2);
    context.fill();
  }

  private paintSnake(progress: number): void {
    const context = this.context;
    const skin = this.theme.colour('--accent-worm');
    const cells = this.body.map(centre);
    const head = between(cells[1], cells[0], progress);
    const tail = between(centre(this.lastTail), cells.at(-1)!, progress);
    const points = [head, ...cells.slice(1), tail];

    context.lineJoin = 'round';
    context.lineCap = 'round';
    for (const [colour, width, drop] of [
      [skin, CELL * 0.8, 2.5],
      [COLOURS.shade, CELL * 0.8, 2.5],
      [skin, CELL * 0.72, 0],
    ] as const) {
      context.strokeStyle = colour;
      context.lineWidth = width;
      context.beginPath();
      points.forEach(({ x, y }, index) =>
        index ? context.lineTo(x, y + drop) : context.moveTo(x, y + drop),
      );
      context.stroke();
    }

    context.fillStyle = COLOURS.shade;
    points.slice(2, -1).forEach(({ x, y }, index) => {
      if (index % 2) return;
      context.beginPath();
      context.arc(x, y, CELL * 0.13, 0, Math.PI * 2);
      context.fill();
    });
    this.paintHead(head);
  }

  private paintHead({ x, y }: { x: number; y: number }): void {
    const context = this.context;
    const angle = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[this.heading];
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    // The tongue flicks out now and then.
    if (Math.sin(this.time * 3) > 0.75) {
      context.strokeStyle = COLOURS.food;
      context.lineWidth = 2.5;
      context.beginPath();
      context.moveTo(CELL * 0.4, 0);
      context.lineTo(CELL * 0.75, 0);
      context.stroke();
    }
    context.fillStyle = this.theme.colour('--accent-worm');
    context.beginPath();
    context.arc(0, 0, CELL * 0.48, 0, Math.PI * 2);
    context.fill();
    for (const side of [-1, 1]) {
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(CELL * 0.12, side * CELL * 0.23, CELL * 0.17, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = COLOURS.ink;
      context.beginPath();
      context.arc(CELL * 0.18, side * CELL * 0.23, CELL * 0.085, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }
}

function centre(cell: number): { x: number; y: number } {
  return { x: ((cell % GRID) + 0.5) * CELL, y: (Math.floor(cell / GRID) + 0.5) * CELL };
}

function between(
  from: { x: number; y: number },
  to: { x: number; y: number },
  progress: number,
): { x: number; y: number } {
  return { x: from.x + (to.x - from.x) * progress, y: from.y + (to.y - from.y) * progress };
}
