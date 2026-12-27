import { Injectable, signal } from '@angular/core';
import { PlayMode, PlayerId, SIDES, TableMode, seatCount } from '../models/player.model';

export const MOST_LETTERS = 14;

const STORAGE_KEY = 'g4f.players';
const DEFAULTS: readonly string[] = ['Player 1', 'Player 2', 'Player 3', 'Player 4'];
/** What the games call the person and the computer when there is only one person. */
const RESERVED = /^(you|ai|.* ai)$/i;

/** The names of the people sharing this device, by seat. */
@Injectable({ providedIn: 'root' })
export class Players {
  readonly all = signal<readonly string[]>(load());

  /** Everyone at the table, in seat order. */
  seats(mode: TableMode): readonly string[] {
    return mode === 'ai' ? ['You', 'AI'] : this.all().slice(0, seatCount(mode));
  }

  /** What each side is called: "Asha", or "Asha & Cara" for a team. */
  sides(mode: TableMode): readonly string[] {
    const names = this.seats(mode);
    return SIDES[mode].map((side) => side.map((seat) => names[seat]).join(' & '));
  }

  /** The same, for games with two sides. */
  names(mode: PlayMode): Record<PlayerId, string> {
    const [first, second] = this.sides(mode);
    return { 1: first, 2: second };
  }

  /** "You win" and "Asha & Cara win" but "Asha wins" and "AI wins". */
  sideWinText(side: number, mode: TableMode): string {
    const name = this.sides(mode)[side];
    return `${name} ${name === 'You' || SIDES[mode][side].length > 1 ? 'win' : 'wins'}`;
  }

  winText(player: PlayerId, mode: PlayMode): string {
    return this.sideWinText(player - 1, mode);
  }

  /** Changes a name, or says why it can't. An empty name brings the default back. */
  rename(seat: number, wanted: string): string | null {
    const name = tidy(wanted) || DEFAULTS[seat];
    if (RESERVED.test(name)) return 'Pick another name';
    const taken = this.all().some(
      (other, index) => index !== seat && other.toLowerCase() === name.toLowerCase(),
    );
    if (taken) return 'Already taken';

    this.all.update((names) => names.map((old, index) => (index === seat ? name : old)));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.all()));
    return null;
  }
}

function tidy(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, MOST_LETTERS).trim();
}

function load(): readonly string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(saved)) return DEFAULTS;
    return DEFAULTS.map(
      (name, seat) => (typeof saved[seat] === 'string' && tidy(saved[seat])) || name,
    );
  } catch {
    return DEFAULTS;
  }
}
