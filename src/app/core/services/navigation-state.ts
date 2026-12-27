import { Injectable, signal } from '@angular/core';
import { GameId } from '../models/game.model';

@Injectable({ providedIn: 'root' })
export class NavigationState {
  /** The game whose poster should morph between the home page and its own page. */
  readonly poster = signal<GameId | null>(null);

  readonly finderOpen = signal(false);
  /** Stays true once the finder has been used, so its code is only loaded on demand. */
  readonly finderNeeded = signal(false);

  openFinder(): void {
    this.finderNeeded.set(true);
    this.finderOpen.set(true);
  }
}
