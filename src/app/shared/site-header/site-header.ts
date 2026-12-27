import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NavigationState } from '../../core/services/navigation-state';
import { Sound } from '../../core/services/sound';
import { ThemeMenu } from '../theme-menu/theme-menu';

@Component({
  selector: 'app-site-header',
  imports: [RouterLink, ThemeMenu],
  templateUrl: './site-header.html',
  styleUrl: './site-header.scss',
})
export class SiteHeader {
  protected readonly navigation = inject(NavigationState);
  protected readonly sound = inject(Sound);
  protected readonly shortcut = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘K' : 'Ctrl K';
}
