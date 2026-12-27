import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subscription, timer } from 'rxjs';
import { MatchKind } from '../../core/models/match.model';
import { Celebration } from '../../core/services/celebration';
import { Players } from '../../core/services/players';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { openedAgainstAi } from '../../core/util/util';
import { Tokens, captures, chooseToken } from './ludo-ai';
import { HOME, SEATS, TOKENS, YARD, advance } from './ludo.model';

export type LudoTable = 'one-ai' | 'three-ai' | 'two' | 'teams' | 'four';
type Phase = 'roll' | 'rolling' | 'choose' | 'moving' | 'over';

const TABLES: Record<LudoTable, { seats: readonly number[]; people: number; kind: MatchKind }> = {
  // Two players sit opposite each other.
  'one-ai': { seats: [0, 2], people: 1, kind: 'ai' },
  'three-ai': { seats: [0, 1, 2, 3], people: 1, kind: 'ai' },
  two: { seats: [0, 2], people: 2, kind: 'duel' },
  // Partners sit opposite too, so the teams take turns.
  teams: { seats: [0, 1, 2, 3], people: 4, kind: 'teams' },
  four: { seats: [0, 1, 2, 3], people: 4, kind: 'free' },
};

const ROLL_MS = 950;
const STEP_MS = 150;
const PAUSE_MS = 750;
const AI_ROLL_MS = 550;

@Injectable()
export class LudoStore implements OnDestroy {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly scorekeeper = inject(Scorekeeper);
  private readonly players = inject(Players);
  private pending?: Subscription;
  private sixes = 0;

  readonly table = signal<LudoTable>(openedAgainstAi() ? 'three-ai' : 'one-ai');
  readonly tokens = signal<Tokens>(inYard());
  readonly turn = signal(0);
  readonly phase = signal<Phase>('roll');
  readonly dice = signal({ value: 6, rolls: 0 });
  readonly message = signal('');
  /** Index of the winning side. */
  readonly winner = signal<number | null>(null);

  readonly seats = computed(() => TABLES[this.table()].seats);
  readonly names = computed(() =>
    SEATS.map((seat, index) => {
      if (this.isAi(index)) return `${seat.name} AI`;
      return TABLES[this.table()].people === 1
        ? 'You'
        : (this.players.all()[this.seats().indexOf(index)] ?? '');
    }),
  );
  /** The seats that win together. */
  readonly sides = computed(() =>
    this.table() === 'teams'
      ? [
          [0, 2],
          [1, 3],
        ]
      : this.seats().map((seat) => [seat]),
  );
  /** Whose tokens the roll moves. In teams, a player who is done helps their partner. */
  readonly mover = computed(() => {
    const seat = this.turn();
    return this.table() === 'teams' && this.homeCount(seat) === TOKENS ? partnerOf(seat) : seat;
  });
  readonly movable = computed(() => {
    const { value } = this.dice();
    return this.tokens()[this.mover()].flatMap((progress, token) =>
      advance(progress, value) === null ? [] : [token],
    );
  });
  readonly canRoll = computed(() => this.phase() === 'roll' && !this.isAi(this.turn()));
  readonly choosing = computed(() => this.phase() === 'choose' && !this.isAi(this.turn()));

  constructor() {
    this.beginTurn(0);
  }

  ngOnDestroy(): void {
    this.pending?.unsubscribe();
  }

  setTable(table: LudoTable): void {
    this.table.set(table);
    this.restart();
  }

  restart(): void {
    this.pending?.unsubscribe();
    this.tokens.set(inYard());
    this.winner.set(null);
    this.beginTurn(0);
  }

  roll(): void {
    if (this.canRoll()) this.throwDice();
  }

  choose(token: number): void {
    if (this.choosing() && this.movable().includes(token)) this.moveToken(token);
  }

  homeCount(seat: number): number {
    return this.tokens()[seat].filter((progress) => progress === HOME).length;
  }

  isAi(seat: number): boolean {
    const { seats, people } = TABLES[this.table()];
    return seats.indexOf(seat) >= people;
  }

  private beginTurn(seat: number): void {
    this.sixes = 0;
    this.turn.set(seat);
    const name = this.names()[seat];
    const helping = this.mover() === seat ? '' : ` for ${this.names()[this.mover()]}`;
    this.message.set(
      this.isAi(seat) ? '' : name === 'You' ? 'Your roll.' : `${name} to roll${helping}.`,
    );
    this.waitForRoll();
  }

  private waitForRoll(): void {
    this.phase.set('roll');
    if (this.isAi(this.turn())) this.after(AI_ROLL_MS, () => this.throwDice());
  }

  private throwDice(): void {
    this.phase.set('rolling');
    this.dice.update(({ rolls }) => ({
      value: 1 + Math.floor(Math.random() * 6),
      rolls: rolls + 1,
    }));
    this.sound.play('roll');
    this.after(ROLL_MS, () => this.useRoll());
  }

  private useRoll(): void {
    const seat = this.mover();
    const { value } = this.dice();
    this.sixes = value === 6 ? this.sixes + 1 : 0;
    if (this.sixes === 3) return this.pass('Three sixes in a row. The turn is lost.');

    const movable = this.movable();
    if (!movable.length) {
      const stuckInYard = this.tokens()[seat].every(
        (progress) => progress === YARD || progress === HOME,
      );
      return this.pass(
        stuckInYard ? `${value}. It takes a six to get out.` : `${value}. No token can use it.`,
      );
    }

    this.phase.set('choose');
    this.message.set(`${this.names()[this.turn()]} rolled ${value}.`);
    const places = new Set(movable.map((token) => this.tokens()[seat][token]));
    if (this.isAi(seat)) {
      this.after(PAUSE_MS / 2, () =>
        this.moveToken(chooseToken(this.tokens(), seat, value, movable)),
      );
    } else if (places.size === 1) {
      // Only one real choice, so make it.
      this.after(PAUSE_MS / 3, () => this.moveToken(movable[0]));
    } else {
      this.message.set(`${this.names()[this.turn()]} rolled ${value}. Pick a token to move.`);
    }
  }

  private moveToken(token: number): void {
    const seat = this.mover();
    const target = advance(this.tokens()[seat][token], this.dice().value)!;
    this.phase.set('moving');

    const step = () => {
      const progress = this.tokens()[seat][token] + 1;
      this.setProgress(seat, token, progress);
      this.sound.play('hop');
      this.after(STEP_MS, () => (progress < target ? step() : this.land(seat, target)));
    };
    step();
  }

  private land(seat: number, progress: number): void {
    const partner = this.table() === 'teams' ? partnerOf(seat) : seat;
    const caught = captures(this.tokens(), seat, progress, partner);
    for (const victim of caught) this.setProgress(victim.seat, victim.token, YARD);

    const side = this.sides().findIndex((seats) => seats.includes(seat));
    if (this.sides()[side].every((member) => this.homeCount(member) === TOKENS))
      return this.finish(side);
    const again = this.dice().value === 6 || caught.length > 0 || progress === HOME;
    if (caught.length) this.sound.play('slide');
    else if (progress === HOME) this.sound.play('climb');
    if (!again) return this.after(PAUSE_MS / 3, () => this.beginTurn(this.nextSeat()));

    const reason = caught.length
      ? `Caught ${this.names()[caught[0].seat] === 'You' ? 'your' : `a ${SEATS[caught[0].seat].name.toLowerCase()}`} token!`
      : progress === HOME
        ? 'One more home!'
        : 'A six!';
    const name = this.names()[this.turn()];
    this.message.set(`${reason} ${name === 'You' ? 'You roll' : `${name} rolls`} again.`);
    this.waitForRoll();
  }

  private pass(message: string): void {
    this.message.set(message);
    this.phase.set('moving');
    this.after(PAUSE_MS, () => this.beginTurn(this.nextSeat()));
  }

  private nextSeat(): number {
    const seats = this.seats();
    return seats[(seats.indexOf(this.turn()) + 1) % seats.length];
  }

  private setProgress(seat: number, token: number, progress: number): void {
    this.tokens.update((tokens) =>
      tokens.map((row, index) =>
        index === seat ? row.map((old, i) => (i === token ? progress : old)) : row,
      ),
    );
  }

  private finish(side: number): void {
    this.phase.set('over');
    this.winner.set(side);
    this.message.set('');
    const aiWon = this.isAi(this.sides()[side][0]);
    this.sound.play(aiWon ? 'lose' : 'win');
    if (!aiWon) this.celebration.fire();
    this.scorekeeper.table('ludo', {
      kind: TABLES[this.table()].kind,
      sides: this.sides().map((seats) => ({
        players: seats.map((seat) => this.names()[seat]),
        score: seats.reduce((sum, seat) => sum + this.homeCount(seat), 0),
      })),
      winner: side,
      note: 'tokens home',
    });
  }

  private after(milliseconds: number, action: () => void): void {
    this.pending?.unsubscribe();
    this.pending = timer(milliseconds).subscribe(action);
  }
}

function partnerOf(seat: number): number {
  return (seat + 2) % SEATS.length;
}

function inYard(): number[][] {
  return SEATS.map(() => Array<number>(TOKENS).fill(YARD));
}
