import { Component, inject } from '@angular/core';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { LIVES, WordGroupsStore } from './word-groups-store';

@Component({
  selector: 'app-word-groups',
  imports: [GamePageHeader],
  providers: [WordGroupsStore],
  templateUrl: './word-groups.html',
  styleUrl: './word-groups.scss',
})
export class WordGroups {
  protected readonly store = inject(WordGroupsStore);
  protected readonly lives = Array.from({ length: LIVES }, (_, index) => index);
}
