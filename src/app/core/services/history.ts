import { Injectable, signal } from '@angular/core';
import { GAMES } from '../data/games.data';
import { MATCH_KINDS, Match, MatchSide } from '../models/match.model';

const STORAGE_KEY = 'g4f.history';
const MOST_KEPT = 1000;

/** Every finished game, newest first, kept in this browser only. */
@Injectable({ providedIn: 'root' })
export class History {
  readonly matches = signal<readonly Match[]>(load());

  constructor() {
    // Another tab may be playing too.
    window.addEventListener('storage', ({ key }) => {
      if (key === STORAGE_KEY || key === null) this.matches.set(load());
    });
  }

  /** Adds a match, or replaces the one with the same id. */
  add(match: Match): void {
    this.save([match, ...load().filter(({ id }) => id !== match.id)].slice(0, MOST_KEPT));
  }

  remove(id: string): void {
    this.save(load().filter((match) => match.id !== id));
  }

  clear(): void {
    this.save([]);
  }

  private save(matches: readonly Match[]): void {
    this.matches.set(matches);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(matches));
    } catch {
      // Storage is full or switched off. The list still works until the page closes.
    }
  }
}

export function newMatchId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function load(): Match[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter(isMatch) : [];
  } catch {
    return [];
  }
}

function isMatch(value: unknown): value is Match {
  const match = value as Partial<Match> | null;
  return (
    typeof match === 'object' &&
    match !== null &&
    typeof match.id === 'string' &&
    typeof match.at === 'number' &&
    typeof match.note === 'string' &&
    GAMES.some(({ id }) => id === match.game) &&
    Object.hasOwn(MATCH_KINDS, match.kind ?? '') &&
    Array.isArray(match.sides) &&
    match.sides.every(isSide) &&
    (match.winner === null || match.sides[match.winner as number] !== undefined)
  );
}

function isSide(value: unknown): value is MatchSide {
  const side = value as Partial<MatchSide> | null;
  return Array.isArray(side?.players) && side.players.every((name) => typeof name === 'string');
}
