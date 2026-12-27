import { Injectable, inject } from '@angular/core';
import { GameId } from '../models/game.model';
import { MatchKind, MatchSide } from '../models/match.model';
import { PlayMode, PlayerId, SIDES, TableMode } from '../models/player.model';
import { History, newMatchId } from './history';
import { Players } from './players';
import { Stats } from './stats';

interface TwoPlayerResult {
  mode: PlayMode;
  /** Null for a draw. */
  winner: PlayerId | null;
  /** Who won the newest round, where one entry covers many. Only the totals need it. */
  round?: PlayerId | null;
  scores?: Record<PlayerId, number>;
  note?: string;
}

interface SeatedResult {
  mode: TableMode;
  /** Index of the winning side, or null for a draw. */
  winner: number | null;
  round?: number | null;
  /** One for each side. */
  scores?: readonly number[];
  note?: string;
}

const KINDS: Record<TableMode, MatchKind> = {
  friend: 'duel',
  teams: 'teams',
  three: 'free',
  four: 'free',
  ai: 'ai',
};

interface TableResult {
  kind: MatchKind;
  sides: readonly MatchSide[];
  winner: number | null;
  round?: number | null;
  note?: string;
}

/** Where every game reports its result. Keeps both the totals and the history. */
@Injectable({ providedIn: 'root' })
export class Scorekeeper {
  private readonly stats = inject(Stats);
  private readonly history = inject(History);
  private readonly players = inject(Players);

  /** `score` counts toward the best, so leave it out when the AI helped. */
  solo(game: GameId, note: string, score = 0): void {
    this.stats.record(game, { score });
    this.history.add({
      id: newMatchId(),
      game,
      kind: 'solo',
      at: Date.now(),
      sides: [],
      winner: null,
      note,
    });
  }

  /** A game with two sides. Passing the same `id` again updates that entry, for games played in many quick rounds. */
  duel(
    game: GameId,
    { mode, winner, round = winner, scores, note }: TwoPlayerResult,
    id?: string,
  ): void {
    this.seated(
      game,
      {
        mode,
        winner: winner && winner - 1,
        round: round && round - 1,
        scores: scores && [scores[1], scores[2]],
        note,
      },
      id,
    );
  }

  /** A game anyone can join, with people in the usual seats. */
  seated(
    game: GameId,
    { mode, winner, round = winner, scores, note }: SeatedResult,
    id?: string,
  ): void {
    const names = this.players.seats(mode);
    const sides = SIDES[mode].map((side, index) => ({
      players: side.map((seat) => names[seat]),
      score: scores?.[index],
    }));
    this.table(game, { kind: KINDS[mode], sides, winner, round, note }, id);
  }

  /** Any number of sides. Against the AI, the person is the first side. */
  table(
    game: GameId,
    { kind, sides, winner, round = winner, note = '' }: TableResult,
    id = newMatchId(),
  ): void {
    const outcome = round === null ? 'draw' : round === 0 ? 'win' : 'loss';
    this.stats.record(game, kind === 'ai' ? { outcome } : {});
    this.history.add({
      id,
      game,
      kind,
      at: Date.now(),
      sides,
      winner,
      note: note.charAt(0).toUpperCase() + note.slice(1),
    });
  }
}
