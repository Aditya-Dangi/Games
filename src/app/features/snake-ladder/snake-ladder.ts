import { Component, computed, inject } from '@angular/core';
import { TABLE_MODES, sideOf } from '../../core/models/player.model';
import { Players } from '../../core/services/players';
import { Dice } from '../../shared/dice/dice';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { GameResult } from '../../shared/game-result/game-result';
import { PlayerBar } from '../../shared/player-bar/player-bar';
import { Segmented } from '../../shared/segmented/segmented';
import { SnakeLadderStore } from './snake-ladder-store';
import {
  BOARD_SIZE,
  LADDERS,
  Point,
  SNAKES,
  cellCentre,
  cellPosition,
  ladderPoint,
  rungCount,
  snakePoint,
} from './snake-ladder.model';

const SNAKE_COLOURS = ['#6b2a55', '#1f5c49', '#27408b', '#9b3a1f'];
const RAIL_SPREAD = 1.7;

function side(from: Point, to: Point, distance: number): Point {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  return {
    x: (-(to.y - from.y) / length) * distance,
    y: ((to.x - from.x) / length) * distance,
  };
}

function toPath(points: readonly Point[]): string {
  return 'M' + points.map(({ x, y }) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L');
}

function drawLadder(from: number, to: number) {
  const start = cellCentre(from);
  const end = cellCentre(to);
  const { x, y } = side(start, end, RAIL_SPREAD);
  const rungs = rungCount(from, to);
  const crosswise = Array.from({ length: rungs }, (_, index) => {
    const at = ladderPoint(from, to, (index + 0.5) / rungs);
    return toPath([
      { x: at.x - x, y: at.y - y },
      { x: at.x + x, y: at.y + y },
    ]);
  }).join('');
  const rails =
    toPath([
      { x: start.x - x, y: start.y - y },
      { x: end.x - x, y: end.y - y },
    ]) +
    toPath([
      { x: start.x + x, y: start.y + y },
      { x: end.x + x, y: end.y + y },
    ]);
  return { from, rails, rungs: crosswise };
}

/** An outline that is thick behind the head and runs out to a point at the tail. */
function drawSnake(head: number, tail: number, index: number) {
  const samples = 56;
  const spine = Array.from({ length: samples + 1 }, (_, i) => snakePoint(head, tail, i / samples));
  const edge = (direction: number) =>
    spine.map((point, i) => {
      const before = spine[Math.max(i - 1, 0)];
      const after = spine[Math.min(i + 1, samples)];
      const width = 1.55 * Math.pow(1 - i / samples, 0.55) * direction;
      const offset = side(before, after, width);
      return { x: point.x + offset.x, y: point.y + offset.y };
    });
  const [first, second] = spine;
  return {
    head,
    colour: SNAKE_COLOURS[index % SNAKE_COLOURS.length],
    body: toPath([...edge(1), ...edge(-1).reverse()]) + 'Z',
    spine: toPath(spine.slice(3, samples - 12)),
    x: first.x,
    y: first.y,
    angle: (Math.atan2(first.y - second.y, first.x - second.x) * 180) / Math.PI,
  };
}

@Component({
  selector: 'app-snake-ladder',
  imports: [Dice, GamePageHeader, GameResult, PlayerBar, Segmented],
  providers: [SnakeLadderStore],
  templateUrl: './snake-ladder.html',
  styleUrl: './snake-ladder.scss',
})
export class SnakeLadder {
  protected readonly store = inject(SnakeLadderStore);
  private readonly people = inject(Players);
  protected readonly modes = TABLE_MODES;

  protected readonly cells = Array.from({ length: BOARD_SIZE }, (_, index) => {
    const number = index + 1;
    const { row, col } = cellPosition(number);
    return { number, row, col, dark: (row + col) % 2 === 0 };
  });
  protected readonly ladders = Object.entries(LADDERS).map(([from, to]) =>
    drawLadder(Number(from), to),
  );
  protected readonly snakes = Object.entries(SNAKES).map(([head, tail], index) =>
    drawSnake(Number(head), tail, index),
  );

  protected readonly names = computed(() => this.people.seats(this.store.mode()));
  protected readonly active = computed(() =>
    this.store.phase() === 'finished' ? null : this.store.currentPlayer(),
  );
  protected readonly verdict = computed(() => {
    const winner = this.store.winner();
    return winner === null ? '' : this.people.sideWinText(winner, this.store.mode());
  });

  /** Each side's chance in whole percents that add up to 100. */
  protected readonly odds = computed(() => {
    const names = this.people.sides(this.store.mode());
    const chances = this.store.odds();
    const percents = chances.map((chance) => Math.round(chance * 100));
    const spare = 100 - percents.reduce((sum, percent) => sum + percent, 0);
    // The biggest number hides a rounding difference best.
    percents[chances.indexOf(Math.max(...chances))] += spare;
    return percents.map((percent, side) => ({ name: names[side], percent }));
  });
  protected readonly oddsLabel = computed(() =>
    this.odds()
      .map(({ name, percent }) => `${name} ${percent} percent`)
      .join(', '),
  );

  /** The rolls worth hoping for, or dreading, on the next throw. */
  protected readonly outlook = computed(() => {
    const square = this.store.positions()[this.store.currentPlayer()];
    return [1, 2, 3, 4, 5, 6].flatMap((roll) => {
      const target = square + roll;
      if (target === BOARD_SIZE) return [{ roll, good: true, text: 'wins the game' }];
      if (LADDERS[target]) return [{ roll, good: true, text: `climbs to ${LADDERS[target]}` }];
      if (SNAKES[target]) return [{ roll, good: false, text: `slides to ${SNAKES[target]}` }];
      return [];
    });
  });

  protected readonly rollLabel = computed(() => {
    if (this.store.phase() === 'rolling') return 'Rolling…';
    if (this.store.phase() === 'moving') return 'Moving…';
    if (this.store.aiToMove()) return 'The AI is rolling…';
    return this.store.mode() === 'ai'
      ? 'Roll the dice'
      : `Roll for ${this.names()[this.store.currentPlayer()]}`;
  });

  /** Partners share a colour; the shape tells them apart. */
  protected colour(player: number): string {
    return `var(--p${sideOf(this.store.mode(), player) + 1})`;
  }

  protected tokenPoint(player: number): Point {
    const glide = this.store.glide();
    return glide?.seat === player ? glide : cellCentre(this.store.positions()[player]);
  }

  /** Alternates between two identical animations, which is what makes each one start afresh. */
  protected hopClass(player: number): string {
    if (this.store.phase() !== 'moving' || this.store.currentPlayer() !== player) return '';
    const glide = this.store.glide();
    return glide ? glide.kind : this.store.hops() % 2 ? 'hop-odd' : 'hop-even';
  }
}
