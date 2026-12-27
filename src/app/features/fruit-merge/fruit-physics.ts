/** Fruit from smallest to largest. The box measures are in the game's own units. */
export const FRUITS = [
  { name: 'cherry', radius: 15, colour: '#f0455a', shade: '#c92b45' },
  { name: 'strawberry', radius: 20, colour: '#ff6f61', shade: '#dc4a45' },
  { name: 'grape', radius: 27, colour: '#a783f0', shade: '#8460d0' },
  { name: 'clementine', radius: 33, colour: '#ffb03b', shade: '#e88f1d' },
  { name: 'tomato', radius: 41, colour: '#ff7d3f', shade: '#dd5c26' },
  { name: 'apple', radius: 49, colour: '#ef4f4f', shade: '#c93340' },
  { name: 'pear', radius: 58, colour: '#cfdc5a', shade: '#aabb3c' },
  { name: 'peach', radius: 68, colour: '#ffb9a0', shade: '#f4957f' },
  { name: 'pineapple', radius: 79, colour: '#ffd84f', shade: '#e8b52c' },
  { name: 'melon', radius: 91, colour: '#a5e07b', shade: '#7fc25a' },
  { name: 'watermelon', radius: 104, colour: '#4fb765', shade: '#2f8f4c' },
] as const;

export const BOX = { width: 380, height: 500, line: 84 };

const GRAVITY = 1500;
const SUBSTEPS = 6;
const TOP_SPEED = 850;
const GROW_SECONDS = 0.16;
/** Seconds above the line before the game is over, so bounces do no harm. */
const PATIENCE = 1.4;

export interface Fruit {
  id: number;
  level: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  /** Seconds since it appeared. */
  age: number;
  /** Seconds spent above the line. */
  aboveLine: number;
}

export interface Merge {
  x: number;
  y: number;
  level: number;
}

/** Newly joined fruit swells to full size, which pushes its neighbours aside gently. */
export function radiusOf(fruit: Fruit): number {
  return FRUITS[fruit.level].radius * Math.min(1, 0.7 + (0.3 * fruit.age) / GROW_SECONDS);
}

/** Round fruit under gravity, solved by moving overlapping fruit apart. */
export class FruitBox {
  fruits: Fruit[] = [];
  private nextId = 0;

  add(level: number, x: number, y: number): Fruit {
    const fruit: Fruit = {
      id: this.nextId++,
      level,
      x,
      y,
      vx: 0,
      vy: 0,
      angle: (Math.random() - 0.5) * 0.6,
      age: 0,
      aboveLine: 0,
    };
    this.fruits.push(fruit);
    return fruit;
  }

  /** Moves everything on and returns the fruit that joined. */
  step(seconds: number): Merge[] {
    const merges: Merge[] = [];
    const dt = seconds / SUBSTEPS;
    if (dt <= 0) return merges;
    for (let i = 0; i < SUBSTEPS; i++) this.substep(dt, merges);

    for (const fruit of this.fruits) {
      fruit.age += seconds;
      const above = fruit.y - radiusOf(fruit) < BOX.line && fruit.age > 0.8;
      fruit.aboveLine = above ? fruit.aboveLine + seconds : 0;
    }
    return merges;
  }

  get overflowing(): boolean {
    return this.fruits.some((fruit) => fruit.aboveLine > PATIENCE);
  }

  private substep(dt: number, merges: Merge[]): void {
    const before = this.fruits.map((fruit) => ({ fruit, x: fruit.x, y: fruit.y }));
    for (const fruit of this.fruits) {
      fruit.vy += GRAVITY * dt;
      fruit.x += fruit.vx * dt;
      fruit.y += fruit.vy * dt;
    }

    const gone = new Set<Fruit>();
    const born: Merge[] = [];
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < this.fruits.length; i++) {
        for (let j = i + 1; j < this.fruits.length; j++) {
          this.touch(this.fruits[i], this.fruits[j], gone, born);
        }
      }
      for (const fruit of this.fruits) this.keepInside(fruit);
    }

    for (const { fruit, x, y } of before) {
      const vx = (fruit.x - x) / dt;
      const vy = (fruit.y - y) / dt;
      const slowdown = Math.min(1, TOP_SPEED / (Math.hypot(vx, vy) || 1));
      fruit.vx = vx * slowdown * 0.999;
      fruit.vy = vy * slowdown;
      fruit.angle += (fruit.vx * dt) / radiusOf(fruit);
    }

    if (!gone.size) return;
    this.fruits = this.fruits.filter((fruit) => !gone.has(fruit));
    for (const merge of born) {
      merges.push(merge);
      if (merge.level < FRUITS.length) this.add(merge.level, merge.x, merge.y);
    }
  }

  private touch(a: Fruit, b: Fruit, gone: Set<Fruit>, born: Merge[]): void {
    if (gone.has(a) || gone.has(b)) return;
    const reach = radiusOf(a) + radiusOf(b);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (Math.abs(dx) > reach || Math.abs(dy) > reach) return;
    const distance = Math.hypot(dx, dy) || 0.001;
    if (distance >= reach) return;

    if (a.level === b.level) {
      gone.add(a).add(b);
      born.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, level: a.level + 1 });
      return;
    }

    const massA = radiusOf(a) ** 2;
    const massB = radiusOf(b) ** 2;
    const push = ((reach - distance) / distance) * 0.8;
    const shareA = massB / (massA + massB);
    a.x -= dx * push * shareA;
    a.y -= dy * push * shareA;
    b.x += dx * push * (1 - shareA);
    b.y += dy * push * (1 - shareA);
  }

  private keepInside(fruit: Fruit): void {
    const radius = radiusOf(fruit);
    fruit.x = Math.min(Math.max(fruit.x, radius), BOX.width - radius);
    if (fruit.y > BOX.height - radius) {
      fruit.y = BOX.height - radius;
      // The floor grips a little, so fruit rolls to a stop.
      fruit.vx *= 0.98;
    }
  }
}

/** Where a fruit of this size would come to rest if it fell straight down at x. */
function landingHeight(
  fruits: readonly Fruit[],
  x: number,
  radius: number,
): { y: number; on: Fruit | null } {
  let y = BOX.height - radius;
  let on: Fruit | null = null;
  for (const fruit of fruits) {
    const reach = radius + radiusOf(fruit);
    const dx = Math.abs(fruit.x - x);
    if (dx >= reach) continue;
    const top = fruit.y - Math.sqrt(reach * reach - dx * dx);
    if (top < y) {
      y = top;
      on = fruit;
    }
  }
  return { y, on };
}

/** The best place to let go: onto a match if one is in reach, else somewhere low beside a similar size. */
export function bestDrop(fruits: readonly Fruit[], level: number): { x: number; match: boolean } {
  const radius = FRUITS[level].radius;
  let best = { x: BOX.width / 2, match: false };
  let bestScore = -Infinity;
  for (let x = radius; x <= BOX.width - radius; x += 6) {
    const { y, on } = landingHeight(fruits, x, radius);
    const match = on?.level === level;
    const sizeGap = on ? Math.abs(on.level - level) : 3;
    const score = (match ? 10_000 - Math.abs(on!.x - x) * 4 : 0) + y - sizeGap * 24;
    if (score > bestScore) {
      best = { x, match };
      bestScore = score;
    }
  }
  return best;
}
