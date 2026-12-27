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
import { paintFruit } from './fruit-painter';
import { BOX, FRUITS, FruitBox, bestDrop, radiusOf } from './fruit-physics';

interface Splash {
  x: number;
  y: number;
  radius: number;
  colour: string;
  age: number;
}

const DROP_Y = 40;
/** Only the five smallest are ever handed out. */
const HAND_OUT = 5;
const RELOAD_SECONDS = 0.5;
const KEY_STEP = 14;
const SPLASH_SECONDS = 0.45;

@Component({
  selector: 'app-fruit-merge',
  imports: [GamePageHeader, GameResult],
  templateUrl: './fruit-merge.html',
  styleUrl: './fruit-merge.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class FruitMerge {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly stats = inject(Stats);
  private readonly scorekeeper = inject(Scorekeeper);
  private readonly theme = inject(Theme);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly ladder = viewChild.required<ElementRef<HTMLCanvasElement>>('ladder');

  private context!: CanvasRenderingContext2D;
  private box = new FruitBox();
  private splashes: Splash[] = [];
  private aim = BOX.width / 2;
  private reload = 0;
  private readonly loop = new GameLoop((seconds) => this.step(seconds));

  protected readonly score = signal(0);
  protected readonly over = signal(false);
  protected readonly beatBest = signal(false);
  protected readonly guide = signal(false);
  protected readonly guideText = signal('');
  protected readonly current = signal(randomFruit());
  protected readonly next = signal(randomFruit());
  protected readonly largest = signal(0);
  protected readonly best = computed(() => this.stats.for('fruit-merge').best);
  protected readonly nextName = computed(() => FRUITS[this.next()].name);
  protected readonly largestName = computed(() => FRUITS[this.largest()].name);
  protected readonly resultDetail = computed(
    () =>
      `Your largest was a ${this.largestName()}. ` +
      (this.beatBest() ? 'Best score so far!' : `Your best is ${this.best()}.`),
  );

  constructor() {
    afterNextRender(() => {
      this.context = prepareCanvas(this.canvas().nativeElement, BOX.width, BOX.height);
      this.paintLadder();
      this.loop.start();
    });
    inject(DestroyRef).onDestroy(() => this.loop.stop());
  }

  protected restart(): void {
    this.box = new FruitBox();
    this.splashes = [];
    this.score.set(0);
    this.largest.set(0);
    this.over.set(false);
    this.current.set(randomFruit());
    this.next.set(randomFruit());
    this.loop.start();
  }

  protected aimAt(event: PointerEvent): void {
    const area = this.canvas().nativeElement.getBoundingClientRect();
    this.setAim(((event.clientX - area.left) / area.width) * BOX.width);
  }

  protected drop(): void {
    if (this.over() || this.reload > 0) return;
    // A hair to one side, so a stack never balances perfectly.
    this.box.add(this.current(), this.aim + (Math.random() - 0.5), DROP_Y);
    this.current.set(this.next());
    this.next.set(randomFruit());
    this.setAim(this.aim);
    this.reload = RELOAD_SECONDS;
    this.sound.play('hop');
  }

  protected onKey(event: KeyboardEvent): void {
    if (isKeyTaken(event)) return;
    if (event.key === 'ArrowLeft') this.setAim(this.aim - KEY_STEP);
    else if (event.key === 'ArrowRight') this.setAim(this.aim + KEY_STEP);
    else if (
      (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) ||
      event.key === 'ArrowDown'
    ) {
      if (!event.repeat) this.drop();
    } else return;
    event.preventDefault();
  }

  private setAim(x: number): void {
    const radius = FRUITS[this.current()].radius;
    this.aim = Math.min(Math.max(x, radius), BOX.width - radius);
  }

  private step(seconds: number): void {
    this.reload = Math.max(0, this.reload - seconds);
    for (const merge of this.box.step(seconds)) {
      // Each step up the ladder is worth more than the last.
      this.score.update((score) => score + (merge.level * (merge.level + 1)) / 2);
      const grown = Math.min(merge.level, FRUITS.length - 1);
      this.splashes.push({
        x: merge.x,
        y: merge.y,
        radius: FRUITS[grown].radius,
        colour: FRUITS[grown].colour,
        age: 0,
      });
      this.largest.update((largest) => Math.max(largest, grown));
      this.sound.play(merge.level > 5 ? 'climb' : 'pop');
      if (merge.level === FRUITS.length - 1) this.celebration.fire();
    }
    if (this.box.overflowing && !this.over()) this.finish();
    this.paint(seconds);
  }

  private finish(): void {
    this.loop.stop();
    this.over.set(true);
    this.beatBest.set(this.score() > this.best());
    this.scorekeeper.solo('fruit-merge', `${this.score().toLocaleString()} points`, this.score());
    this.sound.play(this.beatBest() ? 'win' : 'lose');
  }

  private paint(seconds: number): void {
    const context = this.context;
    context.clearRect(0, 0, BOX.width, BOX.height);

    context.strokeStyle = 'rgba(255, 125, 92, 0.75)';
    context.lineWidth = 2;
    context.setLineDash([8, 8]);
    context.beginPath();
    context.moveTo(0, BOX.line);
    context.lineTo(BOX.width, BOX.line);
    context.stroke();

    context.strokeStyle = this.theme.tint(0.22);
    context.beginPath();
    context.moveTo(this.aim, DROP_Y);
    context.lineTo(this.aim, BOX.height);
    context.stroke();
    context.setLineDash([]);

    if (this.guide()) this.paintGuide();
    for (const fruit of this.box.fruits) {
      paintFruit(context, fruit.level, { ...fruit, radius: radiusOf(fruit) });
    }
    if (this.reload < RELOAD_SECONDS * 0.6) {
      const grow = 1 - this.reload / (RELOAD_SECONDS * 0.6);
      const radius = FRUITS[this.current()].radius * grow;
      if (radius > 1) paintFruit(context, this.current(), { x: this.aim, y: DROP_Y, radius });
    }
    this.paintSplashes(seconds);
  }

  private paintGuide(): void {
    const { x, match } = bestDrop(this.box.fruits, this.current());
    this.guideText.set(
      match ? 'There is a match you can reach.' : 'No match in reach, so it picked a low spot.',
    );
    const context = this.context;
    const width = FRUITS[this.current()].radius * 2;
    context.fillStyle = match ? 'rgba(168, 217, 78, 0.2)' : 'rgba(255, 183, 163, 0.14)';
    context.fillRect(x - width / 2, 0, width, BOX.height);
  }

  private paintSplashes(seconds: number): void {
    const context = this.context;
    for (const splash of this.splashes) {
      splash.age += seconds;
      const progress = Math.min(1, splash.age / SPLASH_SECONDS);
      const reach = splash.radius * (1 + progress * 0.7);
      context.fillStyle = splash.colour;
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2 + splash.radius;
        context.beginPath();
        context.arc(
          splash.x + Math.cos(angle) * reach,
          splash.y + Math.sin(angle) * reach,
          splash.radius * 0.13 * (1 - progress),
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    }
    this.splashes = this.splashes.filter((splash) => splash.age < SPLASH_SECONDS);
  }

  /** Every fruit in order, so it is clear what makes what. */
  private paintLadder(): void {
    const context = prepareCanvas(this.ladder().nativeElement, 330, 104);
    FRUITS.forEach((_, level) => {
      const column = level % 6;
      const row = Math.floor(level / 6);
      paintFruit(context, level, {
        x: 28 + column * 55,
        y: 28 + row * 50,
        radius: 13 + level * 0.8,
      });
    });
  }
}

function randomFruit(): number {
  return Math.floor(Math.random() * HAND_OUT);
}
