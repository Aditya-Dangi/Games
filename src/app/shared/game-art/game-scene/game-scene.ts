import { Component, input } from '@angular/core';
import { GameId } from '../../../core/models/game.model';

const INK = 'fill-ink';
const PAPER = 'fill-paper';
const RED = 'fill-red';

/** The second half of the posters. It draws inside the SVG that GameArt provides. */
@Component({
  selector: 'svg:g[appGameScene]',
  templateUrl: './game-scene.html',
  styleUrl: './game-scene.scss',
})
export class GameScene {
  readonly id = input.required<GameId>();

  /** Block Fit: a 5×5 board with one row waiting to be finished. */
  protected readonly blockCells = Array.from({ length: 25 }, (_, index) => {
    const row = Math.floor(index / 5);
    const col = index % 5;
    const fill =
      row === 4 && col < 3
        ? INK
        : row === 3 && col < 2
          ? PAPER
          : row === 2 && col === 0
            ? PAPER
            : 'fill-shade';
    return { x: col * 48, y: row * 48, fill, clears: row === 4 && col < 3 };
  });

  protected readonly numberTiles = [
    { x: 74, y: 24, value: 2, fill: PAPER, text: 'digit' },
    { x: 196, y: 24, value: 0, fill: INK, text: 'digit on-ink' },
    { x: 74, y: 146, value: 4, fill: INK, text: 'digit on-ink' },
    { x: 196, y: 146, value: 8, fill: RED, text: 'digit' },
  ];

  protected readonly queenCells = Array.from({ length: 16 }, (_, index) => ({
    x: (index % 4) * 60,
    y: Math.floor(index / 4) * 60,
    fill: [0, 1, 4, 10, 11, 14, 15].includes(index)
      ? 'fill-tint'
      : [2, 3, 6, 7].includes(index)
        ? 'fill-shade'
        : 'fill-paper',
  }));
  protected readonly crowns = [
    { x: 60, y: 0 },
    { x: 180, y: 60 },
    { x: 0, y: 120 },
    { x: 120, y: 180 },
  ];

  protected readonly tubes = [
    { x: 134, layers: [INK, INK, RED] },
    { x: 212, layers: [PAPER, RED, PAPER] },
    { x: 290, layers: [INK, INK, INK] },
  ];

  protected readonly words = Array.from({ length: 12 }, (_, index) => ({
    x: (index % 3) * 104,
    y: Math.floor(index / 3) * 58,
    picked: [1, 3, 8, 10].indexOf(index),
  }));

  protected readonly chessCells = Array.from({ length: 12 }, (_, index) => ({
    x: (index % 6) * 58,
    y: Math.floor(index / 6) * 58,
    fill: (index + Math.floor(index / 6)) % 2 ? 'fill-ink' : 'fill-paper',
  }));

  protected readonly fourHoles = Array.from({ length: 20 }, (_, index) => ({
    x: 38 + (index % 5) * 52,
    y: 38 + Math.floor(index / 5) * 52,
  }));
  protected readonly fourDiscs = [
    { col: 1, row: 3, fill: RED },
    { col: 2, row: 3, fill: PAPER },
    { col: 2, row: 2, fill: RED },
    { col: 3, row: 3, fill: PAPER },
    { col: 3, row: 2, fill: PAPER },
    { col: 3, row: 1, fill: RED },
    { col: 4, row: 3, fill: RED },
    { col: 4, row: 2, fill: PAPER },
    { col: 4, row: 1, fill: PAPER },
    { col: 4, row: 0, fill: RED },
  ];

  protected readonly stack = [
    [0, 5, INK],
    [1, 5, INK],
    [2, 5, INK],
    [4, 5, PAPER],
    [5, 5, PAPER],
    [0, 4, INK],
    [1, 4, PAPER],
    [5, 4, PAPER],
    [0, 3, PAPER],
    [5, 3, RED],
  ] as const;

  protected readonly mineCells = [
    ['1', '1', '2', ''],
    ['', '', '3', ''],
    ['', '1', '2', '1'],
  ].flatMap((line, row) =>
    line.map((text, col) => ({
      x: col * 72,
      y: row * 72,
      text,
      covered: (row === 0 && col === 3) || (row === 1 && col === 3),
      flag: row === 0 && col === 3,
      mine: row === 1 && col === 3,
    })),
  );
}
