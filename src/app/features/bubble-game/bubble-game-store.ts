import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subscription, interval } from 'rxjs';
import { Celebration } from '../../core/services/celebration';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { Stats } from '../../core/services/stats';
import { Bubble, BubbleGameStatus, GAME_DURATION_SECONDS, pointsFor } from './bubble-game.model';
import { PaceKeeper } from './pace-keeper';

/** As many as fit without scrolling. */
const MOST_BUBBLES = { phone: 35, desktop: 60 };
const PHONE_WIDTH = 640;

@Injectable()
export class BubbleGameStore implements OnDestroy {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly stats = inject(Stats);
  private readonly scorekeeper = inject(Scorekeeper);
  private timerSub?: Subscription;
  private pace = newPace();
  private shownAt = 0;
  private nextId = 0;

  readonly status = signal<BubbleGameStatus>('idle');
  readonly timeLeft = signal(GAME_DURATION_SECONDS);
  readonly score = signal(0);
  /** Right pops in a row. */
  readonly streak = signal(0);
  readonly targetNumber = signal(randomDigit());
  readonly bubbles = signal<readonly Bubble[]>([]);
  readonly averageFind = signal<number | null>(null);
  readonly beatBest = signal(false);

  readonly best = computed(() => this.stats.for('bubble-game').best);
  readonly isRunning = computed(() => this.status() === 'running');

  constructor() {
    this.fillField();
  }

  ngOnDestroy(): void {
    this.timerSub?.unsubscribe();
  }

  start(): void {
    this.timerSub?.unsubscribe();
    this.pace = newPace();
    this.averageFind.set(null);
    this.beatBest.set(false);
    this.score.set(0);
    this.streak.set(0);
    this.timeLeft.set(GAME_DURATION_SECONDS);
    this.status.set('running');
    this.nextTarget();

    this.timerSub = interval(1000).subscribe(() => {
      this.timeLeft.update((seconds) => seconds - 1);
      if (this.timeLeft() === 0) this.finish();
    });
  }

  /** Returns the points won, or 0 for the wrong bubble. */
  pop(bubble: Bubble): number {
    if (!this.isRunning()) return 0;
    if (bubble.digit !== this.targetNumber()) {
      this.streak.set(0);
      this.sound.play('bad');
      return 0;
    }

    const points = pointsFor(this.streak());
    this.score.update((score) => score + points);
    this.streak.update((streak) => streak + 1);
    this.pace.add(performance.now() - this.shownAt);
    this.averageFind.set(this.pace.average);
    this.sound.play('pop');
    this.nextTarget();
    return points;
  }

  private nextTarget(): void {
    // Never the same number twice, or nothing would seem to happen.
    this.targetNumber.update((previous) => (previous + 1 + Math.floor(Math.random() * 9)) % 10);
    this.fillField();
    this.shownAt = performance.now();
  }

  private fillField(): void {
    const digits = Array.from({ length: this.pace.bubbles }, randomDigit);
    // There is always at least one to find.
    if (!digits.includes(this.targetNumber())) {
      digits[Math.floor(Math.random() * digits.length)] = this.targetNumber();
    }
    this.bubbles.set(
      digits.map((digit) => ({
        id: this.nextId++,
        digit,
        size: 0.82 + Math.random() * 0.34,
        shiftX: Math.random() * 14 - 7,
        shiftY: Math.random() * 14 - 7,
      })),
    );
  }

  private finish(): void {
    this.timerSub?.unsubscribe();
    this.status.set('finished');
    this.beatBest.set(this.score() > this.best());
    this.scorekeeper.solo('bubble-game', `${this.score().toLocaleString()} points`, this.score());
    this.sound.play('win');
    if (this.beatBest()) this.celebration.fire();
  }
}

function newPace(): PaceKeeper {
  return new PaceKeeper(
    window.innerWidth < PHONE_WIDTH ? MOST_BUBBLES.phone : MOST_BUBBLES.desktop,
  );
}

function randomDigit(): number {
  return Math.floor(Math.random() * 10);
}
