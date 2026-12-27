export type Seat = 0 | 1 | 2 | 3;

export interface SeatInfo {
  name: string;
  colour: string;
  /** The shape on its tokens, so colour is never the only difference. */
  sign: string;
}

export type Point = readonly [row: number, col: number];

export const SEATS: readonly SeatInfo[] = [
  { name: 'Red', colour: '#ff6f52', sign: 'M12 5l7 13H5Z' },
  { name: 'Green', colour: '#5cc26f', sign: 'M6 6h12v12H6Z' },
  { name: 'Yellow', colour: '#f7c843', sign: 'M12 4l8 8-8 8-8-8Z' },
  { name: 'Blue', colour: '#5aaef5', sign: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z' },
];

/** Progress along the route: in the yard, on the shared track, in the home lane, then home. */
export const YARD = -1;
export const LAST_ON_TRACK = 50;
export const HOME = 56;
export const TOKENS = 4;

/** From one point to another in a straight line, both included. */
function stretch([row, col]: Point, [toRow, toCol]: Point): Point[] {
  const length = Math.max(Math.abs(toRow - row), Math.abs(toCol - col));
  return Array.from(
    { length: length + 1 },
    (_, step) =>
      [row + Math.sign(toRow - row) * step, col + Math.sign(toCol - col) * step] as const,
  );
}

/** The 52 shared squares, clockwise from Red's start. */
export const TRACK: readonly Point[] = [
  ...stretch([6, 1], [6, 5]),
  ...stretch([5, 6], [0, 6]),
  [0, 7],
  ...stretch([0, 8], [5, 8]),
  ...stretch([6, 9], [6, 14]),
  [7, 14],
  ...stretch([8, 14], [8, 9]),
  ...stretch([9, 8], [14, 8]),
  [14, 7],
  ...stretch([14, 6], [9, 6]),
  ...stretch([8, 5], [8, 0]),
  [7, 0],
  [6, 0],
];

export const STARTS: readonly number[] = [0, 13, 26, 39];
/** Nobody can be sent back from a start square or a star. */
export const STARS: readonly number[] = [8, 21, 34, 47];
const SAFE = new Set([...STARTS, ...STARS]);

export const HOME_LANES: readonly (readonly Point[])[] = [
  stretch([7, 1], [7, 5]),
  stretch([1, 7], [5, 7]),
  stretch([7, 13], [7, 9]),
  stretch([13, 7], [9, 7]),
];
const HOME_POINTS: readonly Point[] = [
  [7, 6.1],
  [6.1, 7],
  [7, 7.9],
  [7.9, 7],
];

/** Top left corner of each yard. */
export const YARDS: readonly Point[] = [
  [0, 0],
  [0, 9],
  [9, 9],
  [9, 0],
];
const YARD_SPOTS: readonly Point[] = [
  [1.5, 1.5],
  [1.5, 3.5],
  [3.5, 1.5],
  [3.5, 3.5],
];

/** The shared square a token is on, or null if nobody else can reach it. */
export function trackSquare(seat: number, progress: number): number | null {
  return progress >= 0 && progress <= LAST_ON_TRACK
    ? (STARTS[seat] + progress) % TRACK.length
    : null;
}

export function isSafe(square: number): boolean {
  return SAFE.has(square);
}

export function pointOf(seat: number, token: number, progress: number): Point {
  if (progress === YARD) {
    const [row, col] = YARD_SPOTS[token];
    return [YARDS[seat][0] + row, YARDS[seat][1] + col];
  }
  if (progress === HOME) return HOME_POINTS[seat];
  const square = trackSquare(seat, progress);
  return square === null ? HOME_LANES[seat][progress - LAST_ON_TRACK - 1] : TRACK[square];
}

/** Where a roll takes a token, or null if it cannot use it. */
export function advance(progress: number, roll: number): number | null {
  if (progress === YARD) return roll === 6 ? 0 : null;
  return progress + roll <= HOME ? progress + roll : null;
}
