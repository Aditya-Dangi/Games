export type BubbleGameStatus = 'idle' | 'running' | 'finished';

export interface Bubble {
  id: number;
  digit: number;
  /** Small random differences, so the field doesn't look like a grid. */
  size: number;
  shiftX: number;
  shiftY: number;
}

/** What is left on screen for a moment where a bubble was popped. */
export interface Pop {
  id: number;
  x: number;
  y: number;
  points: number;
}

export const GAME_DURATION_SECONDS = 60;
const POINTS_PER_HIT = 10;
const POINTS_PER_STREAK_STEP = 2;
const LONGEST_COUNTED_STREAK = 10;

export function pointsFor(streak: number): number {
  return POINTS_PER_HIT + Math.min(streak, LONGEST_COUNTED_STREAK) * POINTS_PER_STREAK_STEP;
}
