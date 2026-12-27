import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subscription, animationFrames, map, takeWhile, timer } from 'rxjs';
import {
  AI_SEAT,
  SIDES,
  TableMode,
  nextSeat,
  seatCount,
  sideOf,
} from '../../core/models/player.model';
import { Celebration } from '../../core/services/celebration';
import { Players } from '../../core/services/players';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { openedAgainstAi, prefersReducedMotion } from '../../core/util/util';
import {
  AI_PAUSE_MS,
  BOARD_SIZE,
  DICE_ROLL_MS,
  LADDERS,
  LANDING_PAUSE_MS,
  Point,
  RUNG_DURATION_MS,
  SLIDE_DURATION_MS,
  SNAKES,
  STEP_DURATION_MS,
  TURN_GAP_MS,
  ladderPoint,
  rungCount,
  snakePoint,
} from './snake-ladder.model';
import { winChances } from './snake-odds';

type Phase = 'ready' | 'rolling' | 'moving' | 'finished';

/** A token on its way along a ladder or a snake. */
interface Glide extends Point {
  seat: number;
  kind: 'climb' | 'slide';
}

@Injectable()
export class SnakeLadderStore implements OnDestroy {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly scorekeeper = inject(Scorekeeper);
  private readonly players = inject(Players);
  /** The dice keep counting from game to game. */
  private rollsBefore = 0;
  /** A turn is one step after another, so a single subscription covers all of it. */
  private stepSub?: Subscription;

  readonly mode = signal<TableMode>(openedAgainstAi() ? 'ai' : 'friend');
  /** The square each seat is on. */
  readonly positions = signal<readonly number[]>([]);
  /** Whose turn it is, by seat. */
  readonly currentPlayer = signal(0);
  readonly phase = signal<Phase>('ready');
  readonly dice = signal({ value: 6, rolls: 0 });
  readonly glide = signal<Glide | null>(null);
  /** Goes up with every square moved, which restarts the hop animation. */
  readonly hops = signal(0);
  readonly message = signal('');

  /** Index of the winning side. A team wins as soon as either partner gets there. */
  readonly winner = computed(() =>
    this.phase() === 'finished' ? sideOf(this.mode(), this.currentPlayer()) : null,
  );
  /** How far each side has come. For a team, that is whoever is further ahead. */
  readonly scores = computed(() =>
    SIDES[this.mode()].map((side) => Math.max(...side.map((seat) => this.positions()[seat]))),
  );
  readonly aiToMove = computed(() => this.mode() === 'ai' && this.currentPlayer() === AI_SEAT);
  readonly canRoll = computed(() => this.phase() === 'ready' && !this.aiToMove());

  /** Each side's exact chance of winning, updated between turns. */
  readonly odds = signal<readonly number[]>([]);

  constructor() {
    this.restart();
  }

  ngOnDestroy(): void {
    this.stepSub?.unsubscribe();
  }

  setMode(mode: TableMode): void {
    this.mode.set(mode);
    this.restart();
  }

  restart(): void {
    this.stepSub?.unsubscribe();
    this.rollsBefore = this.dice().rolls;
    this.positions.set(Array<number>(seatCount(this.mode())).fill(1));
    this.glide.set(null);
    this.currentPlayer.set(0);
    this.phase.set('ready');
    this.message.set('Roll the dice to get going.');
    this.updateOdds();
  }

  roll(): void {
    if (this.canRoll()) this.startRoll();
  }

  private startRoll(): void {
    const value = 1 + Math.floor(Math.random() * 6);
    this.phase.set('rolling');
    this.dice.update(({ rolls }) => ({ value, rolls: rolls + 1 }));
    this.sound.play('roll');
    this.after(DICE_ROLL_MS, () => this.move(value));
  }

  private move(steps: number): void {
    const player = this.currentPlayer();
    const target = this.positions()[player] + steps;
    if (target > BOARD_SIZE) {
      const needed = BOARD_SIZE - this.positions()[player];
      this.message.set(`${this.name(player)} rolled ${steps} but needs ${needed} or less.`);
      this.sound.play('bad');
      this.endTurn();
      return;
    }
    this.phase.set('moving');
    this.message.set(`${this.name(player)} rolled ${steps}.`);
    this.hopTo(player, target);
  }

  private hopTo(player: number, target: number): void {
    if (this.positions()[player] === target) {
      this.after(LANDING_PAUSE_MS, () => this.land(player, target));
      return;
    }
    this.place(player, this.positions()[player] + 1);
    this.hops.update((hops) => hops + 1);
    this.sound.play('hop');
    this.after(STEP_DURATION_MS, () => this.hopTo(player, target));
  }

  private land(player: number, square: number): void {
    const top = LADDERS[square];
    const tail = SNAKES[square];
    if (top) {
      this.message.set(`A ladder! ${this.name(player)} climbed to ${top}.`);
      this.sound.play('climb');
      const rungs = rungCount(square, top);
      this.follow(player, 'climb', top, rungs * RUNG_DURATION_MS, (progress) =>
        ladderPoint(square, top, rungByRung(progress, rungs)),
      );
    } else if (tail) {
      this.message.set(`A snake! ${this.name(player)} slid to ${tail}.`);
      this.sound.play('slide');
      this.follow(player, 'slide', tail, SLIDE_DURATION_MS, (progress) =>
        snakePoint(square, tail, smooth(progress)),
      );
    } else {
      this.settle(player);
    }
  }

  /** Moves the token along a path, frame by frame, and leaves it on `square`. */
  private follow(
    player: number,
    kind: Glide['kind'],
    square: number,
    duration: number,
    path: (progress: number) => Point,
  ): void {
    const length = prefersReducedMotion() ? 1 : duration;
    this.stepSub = animationFrames()
      .pipe(
        map(({ elapsed }) => Math.min(elapsed / length, 1)),
        takeWhile((progress) => progress < 1, true),
      )
      .subscribe((progress) => {
        if (progress < 1) {
          this.glide.set({ seat: player, kind, ...path(progress) });
          return;
        }
        this.place(player, square);
        this.glide.set(null);
        this.settle(player);
      });
  }

  private settle(player: number): void {
    if (this.positions()[player] < BOARD_SIZE) {
      this.endTurn();
      return;
    }
    const againstAi = this.mode() === 'ai';
    const aiWon = againstAi && player === AI_SEAT;
    const winner = sideOf(this.mode(), player);
    this.phase.set('finished');
    this.odds.set(SIDES[this.mode()].map((_, side) => (side === winner ? 1 : 0)));
    this.message.set(`${this.players.sideWinText(winner, this.mode())}!`);
    this.sound.play(aiWon ? 'lose' : 'win');
    if (!aiWon) this.celebration.fire();
    this.scorekeeper.seated('snake-ladder', {
      mode: this.mode(),
      winner,
      scores: this.scores(),
      note: `${this.dice().rolls - this.rollsBefore} rolls`,
    });
  }

  private endTurn(): void {
    this.phase.set('moving');
    this.after(TURN_GAP_MS, () => {
      this.currentPlayer.update((seat) => nextSeat(this.mode(), seat));
      this.phase.set('ready');
      this.updateOdds();
      if (this.aiToMove()) this.after(AI_PAUSE_MS, () => this.startRoll());
    });
  }

  private updateOdds(): void {
    const mover = this.currentPlayer();
    const positions = this.positions();
    const chances = winChances([...positions.slice(mover), ...positions.slice(0, mover)]);
    const chanceOf = (seat: number) =>
      chances[(seat - mover + positions.length) % positions.length];
    this.odds.set(
      SIDES[this.mode()].map((side) => side.reduce((sum, seat) => sum + chanceOf(seat), 0)),
    );
  }

  private place(player: number, square: number): void {
    this.positions.update((positions) =>
      positions.map((old, seat) => (seat === player ? square : old)),
    );
  }

  private after(ms: number, next: () => void): void {
    this.stepSub?.unsubscribe();
    this.stepSub = timer(ms).subscribe(next);
  }

  private name(player: number): string {
    return this.players.seats(this.mode())[player];
  }
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Pauses on every rung instead of floating up. */
function rungByRung(progress: number, rungs: number): number {
  const climbed = progress * rungs;
  const rung = Math.floor(climbed);
  return (rung + smooth(climbed - rung)) / rungs;
}
