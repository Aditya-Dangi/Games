import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subscription, timer } from 'rxjs';
import { PlayMode, PlayerId, seatUp } from '../../core/models/player.model';
import { Celebration } from '../../core/services/celebration';
import { newMatchId } from '../../core/services/history';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { openedAgainstAi } from '../../core/util/util';
import { Prediction, RpsPredictor, RpsRound } from './rps-predictor';
import { RPS_MOVES, RpsMove, RpsResult, resolveRound } from './rps.model';

type Phase = 'picking' | 'shaking' | 'revealed';

const SHAKE_MS = 1050;
const MEMORY_KEY = 'g4f.rps-habits';
const ROUNDS_REMEMBERED = 200;

@Injectable()
export class RpsStore implements OnDestroy {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly scorekeeper = inject(Scorekeeper);
  private shakeSub?: Subscription;
  private seriesId = newMatchId();
  private rounds: RpsRound[] = loadRounds();
  private predictor = trainedOn(this.rounds);

  readonly mode = signal<PlayMode>(openedAgainstAi() ? 'ai' : 'friend');
  readonly phase = signal<Phase>('picking');
  readonly picks = signal<Record<PlayerId, RpsMove | null>>({ 1: null, 2: null });
  readonly result = signal<RpsResult | null>(null);
  readonly wins = signal<Record<PlayerId, number>>({ 1: 0, 2: 0 });
  readonly ties = signal(0);

  /** Made at the start of each round, before the player picks. */
  readonly prediction = signal<Prediction>(this.predictor.predict());
  readonly roundsLearned = signal(this.rounds.length);
  /** Of the AI's guesses in this session, how many were right. */
  readonly guesses = signal({ made: 0, right: 0 });

  /** Partners take every other round, so this is who throws for each side. */
  readonly throwers = computed(() => {
    const finished = this.wins()[1] + this.wins()[2] + this.ties();
    const round = this.phase() === 'revealed' ? finished - 1 : finished;
    return [seatUp(this.mode(), 1, round), seatUp(this.mode(), 2, round)];
  });

  readonly winner = computed<PlayerId | null>(() => {
    const result = this.result();
    return result === 'Win' ? 1 : result === 'Lose' ? 2 : null;
  });

  ngOnDestroy(): void {
    this.shakeSub?.unsubscribe();
  }

  setMode(mode: PlayMode): void {
    this.mode.set(mode);
    this.resetScore();
  }

  pick(player: PlayerId, move: RpsMove): void {
    if (this.phase() !== 'picking' || this.picks()[player]) return;
    if (this.mode() === 'ai' && player === 2) return;

    this.picks.update((picks) => ({ ...picks, [player]: move }));
    if (this.mode() === 'ai') {
      this.picks.update((picks) => ({ ...picks, 2: this.prediction().reply }));
    }

    const { 1: first, 2: second } = this.picks();
    if (!first || !second) {
      this.sound.play('tap');
      return;
    }
    this.phase.set('shaking');
    this.sound.play('roll');
    this.shakeSub = timer(SHAKE_MS).subscribe(() => this.reveal(first, second));
  }

  nextRound(): void {
    this.shakeSub?.unsubscribe();
    this.phase.set('picking');
    this.picks.set({ 1: null, 2: null });
    this.result.set(null);
    this.prediction.set(this.predictor.predict());
  }

  resetScore(): void {
    this.wins.set({ 1: 0, 2: 0 });
    this.ties.set(0);
    this.guesses.set({ made: 0, right: 0 });
    this.seriesId = newMatchId();
    this.nextRound();
  }

  forgetHabits(): void {
    localStorage.removeItem(MEMORY_KEY);
    this.rounds = [];
    this.predictor = new RpsPredictor();
    this.roundsLearned.set(0);
    this.resetScore();
  }

  private reveal(first: RpsMove, second: RpsMove): void {
    this.result.set(resolveRound(first, second));
    this.phase.set('revealed');

    const winner = this.winner();
    if (winner) this.wins.update((wins) => ({ ...wins, [winner]: wins[winner] + 1 }));
    else this.ties.update((ties) => ties + 1);
    this.recordSeries();

    if (this.mode() !== 'ai') {
      this.sound.play(winner ? 'good' : 'bad');
      return;
    }

    this.sound.play(winner === 1 ? 'good' : 'bad');
    // Every round would be too much; every fifth win is a milestone.
    if (winner === 1 && this.wins()[1] % 5 === 0) this.celebration.fire();

    // Without a habit to go on there was no real guess to count.
    if (this.prediction().habit) {
      const right = this.prediction().expected === first ? 1 : 0;
      this.guesses.update((all) => ({ made: all.made + 1, right: all.right + right }));
    }
    this.remember({ player: first, ai: second });
  }

  /** Rounds are over in seconds, so the history gets one entry for the whole series. */
  private recordSeries(): void {
    const scores = this.wins();
    const rounds = scores[1] + scores[2] + this.ties();
    this.scorekeeper.duel(
      'stone-paper-scissors',
      {
        mode: this.mode(),
        winner: scores[1] === scores[2] ? null : scores[1] > scores[2] ? 1 : 2,
        round: this.winner(),
        scores,
        note: rounds === 1 ? '1 round' : `${rounds} rounds`,
      },
      this.seriesId,
    );
  }

  private remember(round: RpsRound): void {
    this.predictor.learn(round);
    this.rounds = [...this.rounds, round].slice(-ROUNDS_REMEMBERED);
    this.roundsLearned.set(this.rounds.length);
    localStorage.setItem(
      MEMORY_KEY,
      this.rounds.map(({ player, ai }) => toLetter(player) + toLetter(ai)).join(''),
    );
  }
}

function trainedOn(rounds: readonly RpsRound[]): RpsPredictor {
  const predictor = new RpsPredictor();
  rounds.forEach((round) => predictor.learn(round));
  return predictor;
}

/** Saved as two letters per round: "SP" is stone against paper, "C" is scissors. */
function loadRounds(): RpsRound[] {
  const saved = localStorage.getItem(MEMORY_KEY) ?? '';
  const read = (letter: string) => RPS_MOVES.find((move) => toLetter(move) === letter);
  return (saved.match(/[SPC]{2}/g) ?? []).flatMap((pair) => {
    const player = read(pair[0]);
    const ai = read(pair[1]);
    return player && ai ? [{ player, ai }] : [];
  });
}

/** Stone and scissors share a first letter. */
function toLetter(move: RpsMove): string {
  return move === 'Scissors' ? 'C' : move[0];
}
