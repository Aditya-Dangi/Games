import { pickRandom } from '../../core/util/util';
import { RPS_MOVES, RpsMove, counterTo, resolveRound } from './rps.model';

export interface RpsRound {
  player: RpsMove;
  ai: RpsMove;
}

export type Odds = Record<RpsMove, number>;

export interface Prediction {
  /** How likely the player is to throw each move. Adds up to 1. */
  odds: Odds;
  expected: RpsMove;
  /** What the AI throws because of it. */
  reply: RpsMove;
  /** The habit behind the guess, in words, or empty while it has nothing to go on. */
  habit: string;
}

/** One habit to watch for: what does the player throw in this situation? */
interface Pattern {
  habit: string;
  /** Describes the current situation, or null when there is too little history. */
  situation: (rounds: readonly RpsRound[]) => string | null;
}

const last = (rounds: readonly RpsRound[], back = 1) => rounds[rounds.length - back];

const PATTERNS: readonly Pattern[] = [
  {
    habit: 'the throw you favour overall',
    situation: () => 'always',
  },
  {
    habit: 'what you tend to throw next after that move',
    situation: (rounds) => (rounds.length ? last(rounds).player : null),
  },
  {
    habit: 'your last two throws in a row',
    situation: (rounds) =>
      rounds.length > 1 ? last(rounds, 2).player + last(rounds).player : null,
  },
  {
    habit: 'your last three throws in a row',
    situation: (rounds) =>
      rounds.length > 2
        ? last(rounds, 3).player + last(rounds, 2).player + last(rounds).player
        : null,
  },
  {
    habit: 'how you react to winning or losing',
    situation: (rounds) =>
      rounds.length
        ? last(rounds).player + resolveRound(last(rounds).player, last(rounds).ai)
        : null,
  },
  {
    habit: 'how you answer the AI’s last throw',
    situation: (rounds) => (rounds.length ? last(rounds).ai : null),
  },
];

/** How fast a pattern's track record follows its latest results. */
const LEARNING_RATE = 0.18;
/** How strongly a good track record counts over a poor one. */
const TRUST = 7;
/** Old rounds fade, so the AI notices when someone changes tactics. */
const MEMORY = 0.93;
/** Below this the guess is not worth acting on. */
const WORTH_ACTING_ON = 0.38;

interface LearnedPattern {
  pattern: Pattern;
  seen: Map<string, Odds>;
  /** Recent share of correct guesses. Chance is one in three. */
  hitRate: number;
}

const noThrows = (): Odds => ({ Stone: 0, Paper: 0, Scissors: 0 });

/**
 * Learns one player's habits as they play. Six simple patterns each make a
 * guess, and the ones that have been right lately get the bigger say.
 */
export class RpsPredictor {
  private readonly rounds: RpsRound[] = [];
  private readonly learned: readonly LearnedPattern[] = PATTERNS.map((pattern) => ({
    pattern,
    seen: new Map<string, Odds>(),
    hitRate: 1 / 3,
  }));

  /** Decides before the player picks, from past rounds only. */
  predict(): Prediction {
    const odds: Odds = { Stone: 0.3, Paper: 0.3, Scissors: 0.3 };
    const support = this.learned.flatMap((entry) => {
      const counts = this.countsFor(entry);
      if (!counts) return [];
      const total = RPS_MOVES.reduce((sum, move) => sum + counts[move], 0);
      // A pattern seen once says little; one seen often says a lot.
      const weight = Math.exp(TRUST * (entry.hitRate - 1 / 3)) * (total / (total + 1.5));
      return [{ entry, counts, total, weight }];
    });

    for (const { counts, total, weight } of support) {
      for (const move of RPS_MOVES) odds[move] += (weight * counts[move]) / total;
    }
    const sum = RPS_MOVES.reduce((all, move) => all + odds[move], 0);
    for (const move of RPS_MOVES) odds[move] /= sum;

    const expected = RPS_MOVES.reduce((best, move) => (odds[move] > odds[best] ? move : best));
    if (odds[expected] < WORTH_ACTING_ON) {
      return { odds, expected, reply: pickRandom(RPS_MOVES), habit: '' };
    }

    const say = (item: (typeof support)[number]) =>
      (item.weight * item.counts[expected]) / item.total;
    const leader = support.reduce((best, item) => (say(item) > say(best) ? item : best));
    return { odds, expected, reply: counterTo(expected), habit: leader.entry.pattern.habit };
  }

  learn(round: RpsRound): void {
    for (const entry of this.learned) {
      const situation = entry.pattern.situation(this.rounds);
      if (situation === null) continue;

      const counts = entry.seen.get(situation);
      if (counts) {
        const guess = RPS_MOVES.reduce((best, move) => (counts[move] > counts[best] ? move : best));
        const hit = guess === round.player ? 1 : 0;
        entry.hitRate += (hit - entry.hitRate) * LEARNING_RATE;
      }

      const updated = counts ?? noThrows();
      for (const move of RPS_MOVES) updated[move] *= MEMORY;
      updated[round.player] += 1;
      entry.seen.set(situation, updated);
    }
    this.rounds.push(round);
  }

  private countsFor(entry: LearnedPattern): Odds | undefined {
    const situation = entry.pattern.situation(this.rounds);
    return situation === null ? undefined : entry.seen.get(situation);
  }
}
