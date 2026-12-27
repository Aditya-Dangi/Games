/** One of the two sides, in games that only have two. */
export type PlayerId = 1 | 2;
/** Ways to play a game with two sides. In `teams`, partners take every other turn. */
export type PlayMode = 'friend' | 'teams' | 'ai';
/** Ways to play a game that anyone can join in turn. */
export type TableMode = PlayMode | 'three' | 'four';

export const PLAY_MODES: readonly { value: PlayMode; label: string }[] = [
  { value: 'friend', label: '2 players' },
  { value: 'teams', label: '2 v 2' },
  { value: 'ai', label: 'Against AI' },
];

export const TABLE_MODES: readonly { value: TableMode; label: string }[] = [
  { value: 'friend', label: '2 players' },
  { value: 'teams', label: '2 v 2' },
  { value: 'three', label: '3 players' },
  { value: 'four', label: '4 players' },
  { value: 'ai', label: 'Against AI' },
];

/**
 * The seats that win together. Turns go round in seat order, so partners sit
 * opposite each other. Against the AI, it has seat 1.
 */
export const SIDES: Record<TableMode, readonly (readonly number[])[]> = {
  friend: [[0], [1]],
  ai: [[0], [1]],
  teams: [
    [0, 2],
    [1, 3],
  ],
  three: [[0], [1], [2]],
  four: [[0], [1], [2], [3]],
};

export const AI_SEAT = 1;

export function otherPlayer(player: PlayerId): PlayerId {
  return player === 1 ? 2 : 1;
}

export function seatCount(mode: TableMode): number {
  return SIDES[mode].flat().length;
}

export function nextSeat(mode: TableMode, seat: number): number {
  return (seat + 1) % seatCount(mode);
}

export function sideOf(mode: TableMode, seat: number): number {
  return SIDES[mode].findIndex((side) => side.includes(seat));
}

/** Who plays next for a side that has already had this many turns. */
export function seatUp(mode: PlayMode, player: PlayerId, turns: number): number {
  const side = SIDES[mode][player - 1];
  return side[turns % side.length];
}

/** The side with the highest score, unless it is shared. */
export function leadingSide(scores: readonly number[]): number | 'tie' {
  const best = Math.max(...scores);
  const first = scores.indexOf(best);
  return scores.lastIndexOf(best) === first ? first : 'tie';
}
