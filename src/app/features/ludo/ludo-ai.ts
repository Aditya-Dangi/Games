import { HOME, LAST_ON_TRACK, TRACK, YARD, advance, isSafe, trackSquare } from './ludo.model';

/** Progress of every token, by seat. */
export type Tokens = readonly (readonly number[])[];

/** How many rival tokens could land on this square with one roll. */
function danger(tokens: Tokens, seat: number, square: number): number {
  if (isSafe(square)) return 0;
  let threats = 0;
  tokens.forEach((progresses, rival) => {
    if (rival === seat) return;
    for (const progress of progresses) {
      const from = trackSquare(rival, progress);
      if (from === null) continue;
      const gap = (square - from + TRACK.length) % TRACK.length;
      if (gap >= 1 && gap <= 6 && progress + gap <= LAST_ON_TRACK) threats++;
    }
  });
  return threats;
}

/** How far a token has to fall if it is caught, weighed by how likely that is. */
function exposure(tokens: Tokens, seat: number, progress: number): number {
  const square = trackSquare(seat, progress);
  return square === null ? 0 : danger(tokens, seat, square) * (8 + progress * 0.7);
}

/** `partner` is a seat that is never caught. */
export function captures(
  tokens: Tokens,
  seat: number,
  progress: number,
  partner = seat,
): { seat: number; token: number }[] {
  const square = trackSquare(seat, progress);
  if (square === null || isSafe(square)) return [];
  return tokens.flatMap((progresses, rival) =>
    rival === seat || rival === partner
      ? []
      : progresses.flatMap((other, token) =>
          trackSquare(rival, other) === square ? [{ seat: rival, token }] : [],
        ),
  );
}

/** Picks the token to move: catch, get home, get out, get safe, and leave danger behind. */
export function chooseToken(
  tokens: Tokens,
  seat: number,
  roll: number,
  movable: readonly number[],
): number {
  const worth = (token: number): number => {
    const from = tokens[seat][token];
    const to = advance(from, roll)!;
    const caught = captures(tokens, seat, to);
    const square = trackSquare(seat, to);

    let value = to * 0.15;
    for (const victim of caught) value += 40 + tokens[victim.seat][victim.token] * 0.8;
    if (to === HOME) value += 34;
    if (from === YARD) value += 30;
    if (from <= LAST_ON_TRACK && to > LAST_ON_TRACK) value += 22;
    if (square !== null && isSafe(square)) value += 12;
    return value + exposure(tokens, seat, from) - exposure(tokens, seat, to);
  };
  return movable.reduce((best, token) => (worth(token) > worth(best) ? token : best));
}
