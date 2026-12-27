import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GAMES } from '../../core/data/games.data';
import { GameId } from '../../core/models/game.model';
import { NavigationState } from '../../core/services/navigation-state';
import { GameArt } from '../game-art/game-art';

/** The coloured band at the top of a game. Its picture is the poster from the home page. */
@Component({
  selector: 'app-game-page-header',
  imports: [RouterLink, GameArt],
  templateUrl: './game-page-header.html',
  styleUrl: './game-page-header.scss',
})
export class GamePageHeader {
  private readonly navigation = inject(NavigationState);

  readonly gameId = input.required<GameId>();

  protected readonly game = computed(() => GAMES.find((game) => game.id === this.gameId())!);

  /** So the picture finds its way back to the right poster. */
  protected rememberPoster(): void {
    this.navigation.poster.set(this.gameId());
  }
}
