import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Covers the board it sits in once a game is over. The parent must be positioned. */
@Component({
  selector: 'app-game-result',
  imports: [RouterLink],
  templateUrl: './game-result.html',
  styleUrl: './game-result.scss',
  host: { role: 'status' },
})
export class GameResult {
  readonly heading = input.required<string>();
  readonly detail = input('');
  readonly action = input('Play again');
  readonly again = output<void>();
}
