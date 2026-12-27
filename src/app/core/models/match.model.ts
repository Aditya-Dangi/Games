import { GameId } from './game.model';

export type MatchKind = 'duel' | 'teams' | 'free' | 'ai' | 'solo';

export const MATCH_KINDS: Record<MatchKind, string> = {
  duel: '1 v 1',
  teams: '2 v 2',
  free: 'Free for all',
  ai: 'Against AI',
  solo: 'Solo',
};

/** One player, or a team that wins and loses together. */
export interface MatchSide {
  players: readonly string[];
  score?: number;
}

/** A finished game, with the names people had at the time. */
export interface Match {
  id: string;
  game: GameId;
  kind: MatchKind;
  /** When it ended, in milliseconds. */
  at: number;
  /** Empty for solo games. */
  sides: readonly MatchSide[];
  /** Index of the winning side, or null for a draw. */
  winner: number | null;
  /** How it went, in a few words: "Hard AI", "Solved in 3:10". */
  note: string;
}
