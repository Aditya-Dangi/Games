import { Component, input } from '@angular/core';
import { GameId } from '../../core/models/game.model';
import { GameScene } from './game-scene/game-scene';

/** The moving picture for each game: ink and paper shapes, made to sit on its accent colour. */
@Component({
  selector: 'app-game-art',
  imports: [GameScene],
  templateUrl: './game-art.html',
  styleUrl: './game-art.scss',
})
export class GameArt {
  readonly id = input.required<GameId>();

  protected readonly sudokuDigits = [5, 3, 8, 1, 9, 6, 7, 2, 4].map((digit, index) => ({
    digit,
    x: (index % 3) * 72,
    y: Math.floor(index / 3) * 72,
    late: [1, 4, 6].includes(index),
    order: [1, 4, 6].indexOf(index),
  }));

  protected readonly boardCells = Array.from({ length: 15 }, (_, index) => ({
    x: (index % 5) * 60,
    y: Math.floor(index / 5) * 60,
    dark: index % 2 === 0,
  }));

  protected readonly bubbles = [
    { x: 96, y: 96, r: 44, digit: 4, order: 0 },
    { x: 206, y: 64, r: 30, digit: 9, order: 1 },
    { x: 296, y: 118, r: 52, digit: 2, order: 2 },
    { x: 172, y: 176, r: 62, digit: 7, order: 3 },
    { x: 72, y: 214, r: 32, digit: 1, order: 4 },
    { x: 290, y: 232, r: 36, digit: 5, order: 5 },
  ];
}
