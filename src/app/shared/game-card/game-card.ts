import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Game, playTimeLabel, playersLabel } from '../../core/models/game.model';
import { NavigationState } from '../../core/services/navigation-state';
import { Stats } from '../../core/services/stats';
import { PointerTilt } from '../directives/pointer-tilt';
import { GameArt } from '../game-art/game-art';

@Component({
  selector: 'app-game-card',
  imports: [RouterLink, GameArt, PointerTilt],
  templateUrl: './game-card.html',
  styleUrl: './game-card.scss',
})
export class GameCard {
  private readonly stats = inject(Stats);
  protected readonly navigation = inject(NavigationState);

  readonly game = input.required<Game>();

  protected readonly time = computed(() => playTimeLabel(this.game()));
  protected readonly players = computed(() => playersLabel(this.game()));

  /** What this visitor has done here so far, if anything. */
  protected readonly history = computed(() => {
    const { plays, wins, losses, best } = this.stats.for(this.game().id);
    if (!plays) return '';
    if (best) return `Your best: ${best}`;
    if (wins + losses) return `You ${wins}, AI ${losses}`;
    return plays === 1 ? 'Played once' : `Played ${plays} times`;
  });
}
