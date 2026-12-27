import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GAMES } from '../../core/data/games.data';

@Component({
  selector: 'app-site-footer',
  imports: [RouterLink],
  templateUrl: './site-footer.html',
  styleUrl: './site-footer.scss',
})
export class SiteFooter {
  protected readonly games = GAMES;
}
