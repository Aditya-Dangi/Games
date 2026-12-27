import { Component, computed, inject } from '@angular/core';
import { isKeyTaken } from '../../core/util/util';
import { Dice } from '../../shared/dice/dice';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { GameResult } from '../../shared/game-result/game-result';
import { PlayerName } from '../../shared/player-name/player-name';
import { SegmentOption, Segmented } from '../../shared/segmented/segmented';
import { LudoStore, LudoTable } from './ludo-store';
import { HOME_LANES, SEATS, STARS, STARTS, TRACK, YARDS, pointOf } from './ludo.model';

const BOARD_SQUARES = 15;

@Component({
  selector: 'app-ludo',
  imports: [Dice, GamePageHeader, GameResult, PlayerName, Segmented],
  providers: [LudoStore],
  templateUrl: './ludo.html',
  styleUrl: './ludo.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class Ludo {
  protected readonly store = inject(LudoStore);
  protected readonly tables: readonly SegmentOption<LudoTable>[] = [
    { value: 'one-ai', label: '1 AI' },
    { value: 'three-ai', label: '3 AIs' },
    { value: 'two', label: '2 players' },
    { value: 'teams', label: '2 v 2' },
    { value: 'four', label: '4 players' },
  ];
  protected readonly info = SEATS;
  protected readonly yards = YARDS;
  protected readonly yardSpots = [
    [1, 1],
    [1, 3],
    [3, 1],
    [3, 3],
  ];

  protected readonly squares = [
    ...TRACK.map(([row, col], index) => {
      const owner = STARTS.indexOf(index);
      return {
        row,
        col,
        fill: owner < 0 ? '#f6f8f3' : SEATS[owner].colour,
        star: STARS.includes(index),
      };
    }),
    ...HOME_LANES.flatMap((lane, seat) =>
      lane.map(([row, col]) => ({ row, col, fill: SEATS[seat].colour, star: false })),
    ),
  ];
  /** The four triangles in the middle, in seat order. */
  protected readonly homes = [
    'M6 6 7.5 7.5 6 9Z',
    'M6 6h3L7.5 7.5Z',
    'M9 6v3L7.5 7.5Z',
    'M6 9h3L7.5 7.5Z',
  ];

  protected readonly pieces = computed(() => {
    const tokens = this.store.tokens();
    const crowd = new Map<string, number>();
    const places = this.store.seats().flatMap((seat) =>
      tokens[seat].map((progress, token) => {
        const [row, col] = pointOf(seat, token, progress);
        const key = `${row},${col}`;
        const order = crowd.get(key) ?? 0;
        crowd.set(key, order + 1);
        return { seat, token, row, col, key, order, id: seat * 4 + token };
      }),
    );
    // Tokens that share a square spread out so each can be seen and picked.
    return places.map((place) => {
      const sharing = crowd.get(place.key)!;
      const angle = (place.order / sharing) * Math.PI * 2;
      const spread = sharing > 1 ? 0.24 : 0;
      return {
        ...place,
        x: ((place.col + Math.cos(angle) * spread) / BOARD_SQUARES) * 100,
        y: ((place.row + Math.sin(angle) * spread) / BOARD_SQUARES) * 100,
        crowded: sharing > 1,
      };
    });
  });

  protected readonly verdict = computed(() => {
    const winner = this.store.winner();
    if (winner === null) return '';
    const names = this.store.sides()[winner].map((seat) => this.store.names()[seat]);
    if (names.length > 1) return `${names.join(' & ')} win`;
    return names[0] === 'You' ? 'You win' : `${names[0]} wins`;
  });

  protected canPick(seat: number, token: number): boolean {
    return (
      this.store.choosing() && seat === this.store.mover() && this.store.movable().includes(token)
    );
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.key !== ' ' || event.target instanceof HTMLButtonElement || isKeyTaken(event)) return;
    event.preventDefault();
    this.store.roll();
  }
}
