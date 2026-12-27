import { GAMES } from '../../core/data/games.data';
import { Match, MatchSide } from '../../core/models/match.model';

export interface Standing {
  name: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  /** Part of all their games that they won, 0 to 1. */
  rate: number;
}

export interface Rivalry {
  key: string;
  /** Only when the rivalry is about one game. */
  title: string;
  left: string;
  right: string;
  leftWins: number;
  rightWins: number;
  draws: number;
}

export interface Day {
  key: string;
  label: string;
  matches: Match[];
}

const DAY_MS = 86_400_000;

export function sideName({ players }: MatchSide): string {
  return players.join(' & ');
}

/** Everyone who played another person, most wins first. Team mates share the result. */
export function standings(matches: readonly Match[]): Standing[] {
  const table = new Map<string, Standing>();
  for (const { kind, sides, winner } of matches) {
    if (kind === 'solo' || kind === 'ai') continue;
    sides.forEach((side, index) => {
      for (const name of side.players) {
        const row = table.get(name) ?? { name, played: 0, won: 0, drawn: 0, lost: 0, rate: 0 };
        row.played++;
        if (winner === null) row.drawn++;
        else if (winner === index) row.won++;
        else row.lost++;
        row.rate = row.won / row.played;
        table.set(name, row);
      }
    });
  }
  return [...table.values()].sort(
    (a, b) => b.won - a.won || b.rate - a.rate || a.name.localeCompare(b.name),
  );
}

/** The same two people, or the same two teams, over all their games together. */
export function headToHead(matches: readonly Match[]): Rivalry[] {
  return tally(
    matches.filter(({ kind }) => kind === 'duel' || kind === 'teams'),
    ({ sides }) => {
      // In name order, so it makes no difference who sat where.
      const teams = sides.map((side) => sideName({ players: [...side.players].sort() }));
      const flipped = teams[0].localeCompare(teams[1]) > 0;
      const [left, right] = flipped ? [teams[1], teams[0]] : teams;
      return { key: `${left}|${right}`, title: '', left, right, leftSide: flipped ? 1 : 0 };
    },
  );
}

/** How the person is doing against the AI, game by game. */
export function againstAi(matches: readonly Match[]): Rivalry[] {
  return tally(
    matches.filter(({ kind }) => kind === 'ai'),
    ({ game }) => ({ key: game, title: gameTitle(game), left: 'You', right: 'AI', leftSide: 0 }),
  );
}

type Pairing = Pick<Rivalry, 'key' | 'title' | 'left' | 'right'> & { leftSide: number };

function tally(matches: readonly Match[], pair: (match: Match) => Pairing): Rivalry[] {
  const table = new Map<string, Rivalry>();
  for (const match of matches) {
    const { leftSide, ...names } = pair(match);
    const row = table.get(names.key) ?? { ...names, leftWins: 0, rightWins: 0, draws: 0 };
    if (match.winner === null) row.draws++;
    else if (match.winner === leftSide) row.leftWins++;
    else row.rightWins++;
    table.set(names.key, row);
  }
  const games = (row: Rivalry) => row.leftWins + row.rightWins + row.draws;
  return [...table.values()].sort((a, b) => games(b) - games(a));
}

export function byDay(matches: readonly Match[], now = new Date()): Day[] {
  const today = startOfDay(now);
  const days = new Map<string, Day>();
  for (const match of matches) {
    const start = startOfDay(new Date(match.at));
    const ago = Math.round((today - start) / DAY_MS);
    const key = String(start);
    const day = days.get(key) ?? {
      key,
      label: ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : longDate(start),
      matches: [],
    };
    day.matches.push(match);
    days.set(key, day);
  }
  return [...days.values()];
}

export function gameTitle(id: Match['game']): string {
  return GAMES.find((game) => game.id === id)!.title;
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function longDate(at: number): string {
  return new Date(at).toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
