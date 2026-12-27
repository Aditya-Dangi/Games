import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GAMES } from '../../core/data/games.data';
import { GameId } from '../../core/models/game.model';
import { MATCH_KINDS, Match, MatchKind } from '../../core/models/match.model';
import { History } from '../../core/services/history';
import { Stats } from '../../core/services/stats';
import { GameArt } from '../../shared/game-art/game-art';
import { PlayerName } from '../../shared/player-name/player-name';
import { SegmentOption, Segmented } from '../../shared/segmented/segmented';
import { againstAi, byDay, gameTitle, headToHead, sideName, standings } from './score-tables';

type KindFilter = 'all' | MatchKind;

const PAGE = 25;

/** Everything played on this device: who leads, who beats whom, and every result. */
@Component({
  selector: 'app-scores',
  imports: [GameArt, PlayerName, RouterLink, Segmented],
  templateUrl: './scores.html',
  styleUrl: './scores.scss',
})
export class Scores {
  protected readonly history = inject(History);
  private readonly stats = inject(Stats);

  protected readonly kinds: readonly SegmentOption<KindFilter>[] = [
    { value: 'all', label: 'All' },
    ...(Object.keys(MATCH_KINDS) as MatchKind[]).map((value) => ({
      value,
      label: MATCH_KINDS[value],
    })),
  ];
  protected readonly kindNames = MATCH_KINDS;
  protected readonly seats = [0, 1, 2, 3];
  protected readonly inviting = GAMES.filter((game) => game.players > 1).slice(0, 4);

  protected readonly kind = signal<KindFilter>('all');
  protected readonly game = signal<GameId | ''>('');
  protected readonly confirming = signal(false);

  /** Only games that have been played are worth filtering by. */
  protected readonly playedGames = computed(() => {
    const played = new Set(this.history.matches().map((match) => match.game));
    return GAMES.filter((game) => played.has(game.id));
  });
  protected readonly shown = computed(() =>
    this.history
      .matches()
      .filter((match) => this.kind() === 'all' || match.kind === this.kind())
      .filter((match) => !this.game() || match.game === this.game()),
  );
  /** Back to the first page whenever the filters change. */
  protected readonly limit = linkedSignal({
    source: () => [this.kind(), this.game()],
    computation: () => PAGE,
  });
  protected readonly days = computed(() => byDay(this.shown().slice(0, this.limit())));

  protected readonly standings = computed(() => standings(this.shown()));
  protected readonly headToHead = computed(() => headToHead(this.shown()));
  protected readonly againstAi = computed(() => againstAi(this.shown()));
  protected readonly bests = computed(() => {
    if (this.kind() !== 'solo' && this.kind() !== 'all') return [];
    return GAMES.filter(
      (game) => game.players === 1 && (!this.game() || game.id === this.game()),
    ).flatMap((game) => {
      const { best } = this.stats.for(game.id);
      return best ? [{ game, best }] : [];
    });
  });

  protected readonly summary = computed(() => {
    const count = this.history.matches().length;
    const [first, second] = standings(this.history.matches());
    const games = `${count.toLocaleString()} ${count === 1 ? 'game' : 'games'} so far.`;
    if (!first?.won) return games;
    const wins = `${first.won} ${first.won === 1 ? 'win' : 'wins'}`;
    if (second?.won === first.won)
      return `${games} ${first.name} and ${second.name} are level on ${wins}.`;
    return `${games} ${first.name} leads with ${wins}.`;
  });

  protected readonly title = gameTitle;
  protected readonly sideName = sideName;

  protected filterByGame(value: string): void {
    this.game.set(GAMES.find((game) => game.id === value)?.id ?? '');
  }

  protected showMore(): void {
    this.limit.update((limit) => limit + PAGE);
  }

  protected accent(match: Match): string {
    return `var(${GAMES.find((game) => game.id === match.game)!.accentVar})`;
  }

  protected time(match: Match): string {
    return new Date(match.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }

  protected clear(): void {
    this.history.clear();
    this.confirming.set(false);
    this.kind.set('all');
    this.game.set('');
  }
}
