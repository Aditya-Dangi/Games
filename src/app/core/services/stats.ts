import { Injectable, computed, signal } from '@angular/core';
import { GAMES } from '../data/games.data';
import { GameId } from '../models/game.model';

export interface GameStats {
  plays: number;
  /** Against the AI only. */
  wins: number;
  losses: number;
  best: number;
}

export interface FinishedGame {
  outcome?: 'win' | 'loss' | 'draw';
  score?: number;
}

type AllStats = Partial<Record<GameId, GameStats>>;

const STORAGE_KEY = 'g4f.stats';
const EMPTY: GameStats = { plays: 0, wins: 0, losses: 0, best: 0 };

/** What this visitor has played, kept in their own browser. */
@Injectable({ providedIn: 'root' })
export class Stats {
  private readonly all = signal<AllStats>(load());

  private readonly list = computed(() => GAMES.map((game) => this.for(game.id)));

  readonly totalPlays = computed(() => this.list().reduce((sum, stats) => sum + stats.plays, 0));
  readonly aiWins = computed(() => this.list().reduce((sum, stats) => sum + stats.wins, 0));
  readonly aiLosses = computed(() => this.list().reduce((sum, stats) => sum + stats.losses, 0));
  readonly gamesTried = computed(() => this.list().filter((stats) => stats.plays > 0).length);

  for(id: GameId): GameStats {
    return this.all()[id] ?? EMPTY;
  }

  record(id: GameId, { outcome, score = 0 }: FinishedGame = {}): void {
    const before = this.for(id);
    this.all.update((all) => ({
      ...all,
      [id]: {
        plays: before.plays + 1,
        wins: before.wins + (outcome === 'win' ? 1 : 0),
        losses: before.losses + (outcome === 'loss' ? 1 : 0),
        best: Math.max(before.best, score),
      },
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.all()));
  }
}

function load(): AllStats {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    if (typeof saved !== 'object' || saved === null) return {};

    const entries = new Map(Object.entries(saved));
    const result: AllStats = {};
    for (const { id } of GAMES) {
      const stats = entries.get(id) as Partial<GameStats> | undefined;
      if (typeof stats?.plays !== 'number') continue;
      result[id] = {
        plays: stats.plays,
        wins: Number(stats.wins) || 0,
        losses: Number(stats.losses) || 0,
        best: Number(stats.best) || 0,
      };
    }
    return result;
  } catch {
    return {};
  }
}
