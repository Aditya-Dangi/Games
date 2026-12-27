import { Component, computed, inject, signal } from '@angular/core';
import { TABLE_MODES } from '../../core/models/player.model';
import { Players } from '../../core/services/players';
import { formatTime } from '../../core/util/util';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { GameResult } from '../../shared/game-result/game-result';
import { PlayerBar } from '../../shared/player-bar/player-bar';
import { SegmentOption, Segmented } from '../../shared/segmented/segmented';
import { BotMemory } from './memory-bot';
import { MemoryCardComponent } from './memory-card/memory-card';
import { MEMORY_COLUMNS, MemoryDifficulty } from './memory-matcher.model';
import { MemoryStore } from './memory-store';

@Component({
  selector: 'app-memory-matcher',
  imports: [GamePageHeader, GameResult, MemoryCardComponent, PlayerBar, Segmented],
  providers: [MemoryStore],
  templateUrl: './memory-matcher.html',
  styleUrl: './memory-matcher.scss',
})
export class MemoryMatcher {
  protected readonly store = inject(MemoryStore);
  private readonly players = inject(Players);
  protected readonly formatTime = formatTime;
  protected readonly modes = TABLE_MODES;
  protected readonly difficulties: readonly SegmentOption<MemoryDifficulty>[] = [
    { value: 'easy', label: '12 cards' },
    { value: 'medium', label: '16 cards' },
    { value: 'hard', label: '24 cards' },
  ];
  protected readonly memories: readonly SegmentOption<BotMemory>[] = [
    { value: 'hazy', label: 'Hazy' },
    { value: 'good', label: 'Good' },
    { value: 'perfect', label: 'Perfect' },
  ];
  protected readonly showMemory = signal(false);

  protected readonly columns = computed(() => MEMORY_COLUMNS[this.store.difficulty()]);
  protected readonly active = computed(() =>
    this.store.isWon() ? null : this.store.currentPlayer(),
  );

  protected readonly verdict = computed(() => {
    const winner = this.store.winner();
    if (winner === null) return '';
    return winner === 'tie' ? 'A tie' : this.players.sideWinText(winner, this.store.mode());
  });
  protected readonly resultDetail = computed(() => {
    const pairs = [...this.store.scores()].sort((a, b) => b - a);
    // "6 pairs to 4, 1 and 1"
    const others = pairs
      .slice(1)
      .join(', ')
      .replace(/, (\d+)$/, ' and $1');
    return `${pairs[0]} pairs to ${others}, in ${this.store.moves()} turns.`;
  });

  protected isRemembered(id: number): boolean {
    return this.store.mode() === 'ai' && this.showMemory() && this.store.botRemembers().has(id);
  }
}
