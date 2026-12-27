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
  PLANE,
  SKY,
  TOWER_WIDTH,
  Tower,
  autopilotHops,
  fly,
  hop,
  takeOff,
  windSpeed,
} from './sky-flight';

type Status = 'ready' | 'flying' | 'falling' | 'over';

/** The sky is the theme's own colour; everything else is laid over it. */
const COLOURS = {
  sun: 'rgba(255, 255, 255, 0.45)',
  hills: 'rgba(120, 56, 20, 0.2)',
  marks: 'rgba(255, 255, 255, 0.5)',
  plane: '#fdfefb',
  fold: '#cdd3d6',
};
/** The same clouds every time, spread over a strip that repeats. */
const CLOUDS = [
  [40, 90, 34],
  [210, 150, 24],
  [380, 70, 40],
  [560, 190, 28],
] as const;
const CLOUD_STRIP = 700;

@Component({
  selector: 'app-sky-hop',
  imports: [GamePageHeader, GameResult],
  templateUrl: './sky-hop.html',
  styleUrl: './sky-hop.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class SkyHop {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly stats = inject(Stats);
  private readonly scorekeeper = inject(Scorekeeper);
  private readonly theme = inject(Theme);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private context!: CanvasRenderingContext2D;
  private readonly loop = new GameLoop((seconds) => this.step(seconds));

  private flight = takeOff();
  private distance = 0;
  private time = 0;
  private trail: { x: number; y: number }[] = [];
  /** A flight the AI had a hand in does not count as the visitor's best. */
  private assisted = false;

  protected readonly status = signal<Status>('ready');
  protected readonly score = signal(0);
  protected readonly autopilot = signal(false);
  protected readonly beatBest = signal(false);
  protected readonly best = computed(() => this.stats.for('sky-hop').best);
  protected readonly resultDetail = computed(() => {
    if (this.assisted) return 'That was the autopilot. Now you.';
    return this.beatBest() ? 'Your best flight so far.' : `Your best is ${this.best()}.`;
  });

  constructor() {
    afterNextRender(() => {
      this.context = prepareCanvas(this.canvas().nativeElement, SKY.width, SKY.height);
      this.loop.start();
    });
    inject(DestroyRef).onDestroy(() => this.loop.stop());
  }

  protected start(): void {
    this.flight = takeOff();
    this.trail = [];
    this.assisted = this.autopilot();
    this.score.set(0);
    this.beatBest.set(false);
    this.status.set('flying');
    hop(this.flight);
  }

  protected tap(): void {
    if (this.status() === 'ready') this.start();
    else if (this.status() === 'flying' && !this.autopilot()) this.jump();
  }

  protected toggleAutopilot(): void {
    this.autopilot.update((on) => !on);
    if (!this.autopilot()) return;
    this.assisted = true;
    if (this.status() !== 'flying') this.start();
  }

  protected onKey(event: KeyboardEvent): void {
    const wanted =
      event.key === 'ArrowUp' ||
      (event.key === ' ' && !(event.target instanceof HTMLButtonElement));
    if (!wanted || isKeyTaken(event)) return;
    event.preventDefault();
    if (!event.repeat) this.tap();
  }

  private jump(): void {
    hop(this.flight);
    this.sound.play('hop');
  }

  private step(seconds: number): void {
    this.time += seconds;
    switch (this.status()) {
      case 'ready':
        this.distance += windSpeed(0) * seconds;
        this.flight.y = SKY.height * 0.42 + Math.sin(this.time * 3) * 9;
        break;
      case 'flying':
        this.keepFlying(seconds);
        break;
      case 'falling':
        this.flight.speed += 1700 * seconds;
        this.flight.y += this.flight.speed * seconds;
        if (this.flight.y > SKY.height - SKY.ground - PLANE.radius) {
          this.flight.y = SKY.height - SKY.ground - PLANE.radius;
          this.status.set('over');
        }
        break;
    }
    this.paint();
  }

  private keepFlying(seconds: number): void {
    if (this.autopilot() && autopilotHops(this.flight)) this.jump();
    this.distance += windSpeed(this.flight.score) * seconds;
    if (fly(this.flight, seconds)) {
      this.score.set(this.flight.score);
      this.sound.play('good');
    }
    this.trail = [{ x: PLANE.x - 14, y: this.flight.y }, ...this.trail]
      .slice(0, 34)
      .map((point) => ({ ...point, x: point.x - windSpeed(this.flight.score) * seconds }));
    if (this.flight.crashed) this.finish();
  }

  private finish(): void {
    this.status.set('falling');
    this.beatBest.set(!this.assisted && this.score() > this.best());
    const result = `${this.score()} ${this.score() === 1 ? 'tower' : 'towers'} passed`;
    if (this.assisted) this.scorekeeper.solo('sky-hop', `${result}, with the AI’s help`);
    else this.scorekeeper.solo('sky-hop', result, this.score());
    this.sound.play(this.beatBest() ? 'win' : 'lose');
    if (this.beatBest()) this.celebration.fire();
  }

  private paint(): void {
    const context = this.context;
    context.fillStyle = this.theme.colour('--accent-sky');
    context.fillRect(0, 0, SKY.width, SKY.height);
    context.fillStyle = COLOURS.sun;
    context.beginPath();
    context.arc(330, 170, 74, 0, Math.PI * 2);
    context.fill();

    this.paintClouds();
    this.paintHills(0.18, 150, 46);
    this.paintHills(0.38, 92, 34);
    if (this.status() !== 'ready') for (const tower of this.flight.towers) this.paintTower(tower);

    context.fillStyle = this.theme.colour('--color-ink');
    context.fillRect(0, SKY.height - SKY.ground, SKY.width, SKY.ground);
    context.fillStyle = COLOURS.marks;
    for (let x = -(this.distance % 44); x < SKY.width; x += 44)
      context.fillRect(x, SKY.height - SKY.ground + 14, 22, 5);
    this.paintPlane();
  }

  private paintClouds(): void {
    const context = this.context;
    context.fillStyle = 'rgba(255, 255, 255, 0.75)';
    for (const [start, y, size] of CLOUDS) {
      const x = ((((start - this.distance * 0.1) % CLOUD_STRIP) + CLOUD_STRIP) % CLOUD_STRIP) - 80;
      context.beginPath();
      context.arc(x, y, size * 0.6, 0, Math.PI * 2);
      context.arc(x + size * 0.8, y - size * 0.3, size * 0.8, 0, Math.PI * 2);
      context.arc(x + size * 1.7, y, size * 0.6, 0, Math.PI * 2);
      context.rect(x, y, size * 1.7, size * 0.6);
      context.fill();
    }
  }

  private paintHills(parallax: number, height: number, swell: number): void {
    const context = this.context;
    const offset = this.distance * parallax;
    context.fillStyle = COLOURS.hills;
    context.beginPath();
    context.moveTo(0, SKY.height);
    for (let x = 0; x <= SKY.width + 10; x += 10) {
      const y = Math.sin((x + offset) / 70) * swell + Math.sin((x + offset) / 31) * swell * 0.35;
      context.lineTo(x, SKY.height - height + y);
    }
    context.lineTo(SKY.width, SKY.height);
    context.fill();
  }

  private paintTower({ x, gapY, gap, id }: Tower): void {
    const context = this.context;
    const top = gapY - gap / 2;
    const bottom = gapY + gap / 2;
    context.fillStyle = this.theme.colour('--color-ink');
    context.beginPath();
    context.roundRect(x, -20, TOWER_WIDTH, top + 20, [0, 0, 8, 8]);
    context.roundRect(x, bottom, TOWER_WIDTH, SKY.height - bottom, [8, 8, 0, 0]);
    context.fill();

    context.fillStyle = this.theme.colour('--accent-sky');
    for (let row = 0; row < 24; row++) {
      for (let col = 0; col < 3; col++) {
        // A fixed scatter of lit windows, different for each tower.
        if ((id * 7 + row * 5 + col * 3) % 4 === 0) continue;
        const wx = x + 11 + col * 17;
        const up = top - 24 - row * 22;
        const down = bottom + 14 + row * 22;
        if (up > -12) context.fillRect(wx, up, 10, 11);
        if (down < SKY.height - SKY.ground - 8) context.fillRect(wx, down, 10, 11);
      }
    }
  }

  private paintPlane(): void {
    const context = this.context;
    this.trail.forEach(({ x, y }, index) => {
      if (index % 4) return;
      context.globalAlpha = 0.8 * (1 - index / this.trail.length);
      context.fillStyle = COLOURS.plane;
      context.beginPath();
      context.arc(x, y, 3.2, 0, Math.PI * 2);
      context.fill();
    });
    context.globalAlpha = 1;

    context.save();
    context.translate(PLANE.x, this.flight.y);
    context.rotate(Math.min(Math.max(this.flight.speed / 620, -0.5), 1.2));
    context.lineJoin = 'round';
    context.strokeStyle = this.theme.colour('--color-ink');
    context.lineWidth = 3;
    for (const [colour, points] of [
      [
        COLOURS.fold,
        [
          [24, -2],
          [-20, 3],
          [-12, 14],
        ],
      ],
      [
        COLOURS.plane,
        [
          [24, -2],
          [-22, -15],
          [-10, 3],
        ],
      ],
    ] as const) {
      context.fillStyle = colour;
      context.beginPath();
      points.forEach(([x, y], index) => (index ? context.lineTo(x, y) : context.moveTo(x, y)));
      context.closePath();
      context.stroke();
      context.fill();
    }
    context.restore();
  }
}
