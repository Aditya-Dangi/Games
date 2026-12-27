import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs';
import { findGames } from '../../core/game-finder';
import { Game, playTimeLabel, playersLabel } from '../../core/models/game.model';
import { NavigationState } from '../../core/services/navigation-state';
import { pickRandom } from '../../core/util/util';
import { GameArt } from '../game-art/game-art';

/** Describe what you feel like playing and get the games that fit. */
@Component({
  selector: 'app-command-palette',
  imports: [GameArt],
  templateUrl: './command-palette.html',
  styleUrl: './command-palette.scss',
})
export class CommandPalette {
  private readonly router = inject(Router);
  private readonly navigation = inject(NavigationState);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly query = signal('');
  protected readonly selected = signal(0);
  protected readonly matches = computed(() => findGames(this.query()));
  protected readonly examples = [
    'something quick with a friend',
    'a hard puzzle, 20 min',
    'use my webcam',
    'play against a bot',
  ];

  protected readonly timeLabel = playTimeLabel;
  protected readonly playersLabel = playersLabel;

  constructor() {
    // The Back button changes the page underneath, so the finder should not stay over it.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationStart && this.navigation.finderOpen()),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.close());

    // A native dialog brings its own focus trap, backdrop and Escape key.
    afterRenderEffect(() => {
      const dialog = this.dialog().nativeElement;
      const open = this.navigation.finderOpen();
      if (open && !dialog.open) dialog.showModal();
      if (!open && dialog.open) dialog.close();
    });
  }

  protected reasonText(reasons: readonly string[]): string {
    const text = reasons.join(', ').toLowerCase();
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  protected search(query: string): void {
    this.query.set(query);
    this.selected.set(0);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const count = this.matches().length;
    if (event.key === 'Enter') {
      const match = this.matches()[this.selected()];
      if (match) this.open(match.game);
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && count) {
      const step = event.key === 'ArrowDown' ? 1 : count - 1;
      this.selected.update((index) => (index + step) % count);
    } else {
      return;
    }
    event.preventDefault();
  }

  protected open(game: Game): void {
    this.close();
    this.navigation.poster.set(game.id);
    void this.router.navigateByUrl(game.route);
  }

  protected surprise(): void {
    const others = findGames('')
      .map((match) => match.game)
      .filter((game) => game.route !== this.router.url);
    this.open(pickRandom(others));
  }

  protected close(): void {
    this.navigation.finderOpen.set(false);
    this.search('');
  }

  /** A click on the dialog element itself is a click on its backdrop. */
  protected onDialogClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }
}
