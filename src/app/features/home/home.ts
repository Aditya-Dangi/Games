import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GAMES } from '../../core/data/games.data';
import { Game } from '../../core/models/game.model';
import { NavigationState } from '../../core/services/navigation-state';
import { Stats } from '../../core/services/stats';
import { prefersReducedMotion } from '../../core/util/util';
import { GameCard } from '../../shared/game-card/game-card';
import { KineticText } from '../../shared/kinetic-text/kinetic-text';
import { SegmentOption, Segmented } from '../../shared/segmented/segmented';
import { HeroBoard } from './hero-board/hero-board';

type Filter = 'all' | 'popular' | 'solo' | 'friend' | 'ai' | 'quick';

const FILTERS: Record<Filter, (game: Game) => boolean> = {
  all: () => true,
  popular: (game) => game.popular === true,
  solo: (game) => game.players === 1,
  friend: (game) => game.players > 1,
  ai: (game) => game.vsAi,
  quick: (game) => game.minutes[1] <= 5,
};

@Component({
  selector: 'app-home',
  imports: [GameCard, HeroBoard, KineticText, RouterLink, Segmented],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  protected readonly navigation = inject(NavigationState);
  protected readonly stats = inject(Stats);

  protected readonly games = GAMES;
  protected readonly smartGames = GAMES.filter((game) => game.ai);
  protected readonly filters: readonly SegmentOption<Filter>[] = [
    { value: 'all', label: 'All' },
    { value: 'popular', label: 'Popular now' },
    { value: 'solo', label: 'Solo' },
    { value: 'friend', label: 'Friends' },
    { value: 'ai', label: 'Vs AI' },
    { value: 'quick', label: 'Quick' },
  ];
  protected readonly filter = signal<Filter>('all');
  protected readonly shownGames = computed(() => GAMES.filter(FILTERS[this.filter()]));

  protected scrollTo(section: HTMLElement): void {
    section.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }
}
