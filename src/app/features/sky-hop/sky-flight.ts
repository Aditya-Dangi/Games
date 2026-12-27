export const SKY = { width: 460, height: 560, ground: 34 };
export const PLANE = { x: 118, radius: 14 };
export const TOWER_WIDTH = 66;

const GRAVITY = 1450;
const HOP_SPEED = -425;
const TOWER_SPACING = 246;
const START_SPEED = 165;
const TOP_SPEED = 250;
const WIDEST_GAP = 178;
const NARROWEST_GAP = 134;
/** How far ahead the autopilot looks, and how finely. */
const LOOKAHEAD_SECONDS = 0.6;
const LOOKAHEAD_STEP = 1 / 60;

export interface Tower {
  id: number;
  x: number;
  /** Middle and size of the way through. */
  gapY: number;
  gap: number;
  passed: boolean;
}

export interface Flight {
  y: number;
  speed: number;
  towers: Tower[];
  score: number;
  crashed: boolean;
}

function difficulty(score: number): number {
  return Math.min(1, score / 40);
}

export function windSpeed(score: number): number {
  return START_SPEED + (TOP_SPEED - START_SPEED) * difficulty(score);
}

export function takeOff(): Flight {
  const flight: Flight = { y: SKY.height * 0.42, speed: 0, towers: [], score: 0, crashed: false };
  addTowers(flight);
  return flight;
}

export function hop(flight: Flight): void {
  flight.speed = HOP_SPEED;
}

function addTowers(flight: Flight): void {
  for (let last = flight.towers.at(-1); !last || last.x < SKY.width; last = flight.towers.at(-1)) {
    const gap = WIDEST_GAP - (WIDEST_GAP - NARROWEST_GAP) * difficulty(flight.score);
    const margin = gap / 2 + 46;
    const lowest = SKY.height - SKY.ground - margin;
    const fresh = margin + Math.random() * (lowest - margin);
    // Never further than a plane can climb or fall between two towers.
    const gapY = last
      ? Math.min(Math.max(fresh, last.gapY - 170), last.gapY + 170)
      : SKY.height * 0.42;
    flight.towers.push({
      id: (last?.id ?? 0) + 1,
      x: last ? last.x + TOWER_SPACING : SKY.width + 120,
      gapY,
      gap,
      passed: false,
    });
  }
}

function hitsTower(y: number, tower: Tower): boolean {
  const { x, radius } = PLANE;
  if (x + radius < tower.x || x - radius > tower.x + TOWER_WIDTH) return false;
  // The nearest point of either tower to the plane.
  const nearX = Math.min(Math.max(x, tower.x), tower.x + TOWER_WIDTH);
  const top = tower.gapY - tower.gap / 2;
  const bottom = tower.gapY + tower.gap / 2;
  return (
    Math.hypot(x - nearX, Math.max(0, y - top)) < radius ||
    Math.hypot(x - nearX, Math.max(0, bottom - y)) < radius
  );
}

/** Moves the flight on and returns how many towers were passed. */
export function fly(flight: Flight, seconds: number): number {
  flight.speed += GRAVITY * seconds;
  flight.y += flight.speed * seconds;
  if (flight.y < PLANE.radius) {
    flight.y = PLANE.radius;
    flight.speed = Math.max(0, flight.speed);
  }

  const distance = windSpeed(flight.score) * seconds;
  let passed = 0;
  for (const tower of flight.towers) {
    tower.x -= distance;
    if (hitsTower(flight.y, tower)) flight.crashed = true;
    if (!tower.passed && tower.x + TOWER_WIDTH < PLANE.x - PLANE.radius) {
      tower.passed = true;
      passed++;
    }
  }
  flight.score += passed;
  if (flight.y > SKY.height - SKY.ground - PLANE.radius) flight.crashed = true;
  flight.towers = flight.towers.filter((tower) => tower.x > -TOWER_WIDTH);
  addTowers(flight);
  return passed;
}

/** Hop when below the lower part of the next gap. */
function wantsHop({ y, speed, towers }: Flight): boolean {
  const next = towers.find((tower) => !tower.passed);
  return speed > -120 && y > (next?.gapY ?? SKY.height / 2) + 26;
}

/** Plays the next moments through in its head. */
function survives(flight: Flight, hopNow: boolean): boolean {
  const copy: Flight = { ...flight, towers: flight.towers.map((tower) => ({ ...tower })) };
  if (hopNow) hop(copy);
  for (let time = 0; time < LOOKAHEAD_SECONDS && !copy.crashed; time += LOOKAHEAD_STEP) {
    if (time && wantsHop(copy)) hop(copy);
    fly(copy, LOOKAHEAD_STEP);
  }
  return !copy.crashed;
}

/** Follows its instinct unless that ends in a crash and the opposite does not. */
export function autopilotHops(flight: Flight): boolean {
  const instinct = wantsHop(flight);
  return survives(flight, instinct) || !survives(flight, !instinct) ? instinct : !instinct;
}
