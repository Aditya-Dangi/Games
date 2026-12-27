import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavigationState } from './core/services/navigation-state';
import { CommandPalette } from './shared/command-palette/command-palette';
import { Confetti } from './shared/confetti/confetti';
import { NavProgress } from './shared/nav-progress/nav-progress';
import { SiteFooter } from './shared/site-footer/site-footer';
import { SiteHeader } from './shared/site-header/site-header';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SiteHeader, SiteFooter, NavProgress, Confetti, CommandPalette],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class App {
  protected readonly navigation = inject(NavigationState);

  protected onKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.navigation.openFinder();
    }
  }
}
