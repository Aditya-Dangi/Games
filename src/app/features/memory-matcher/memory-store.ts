import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subscription, interval, timer } from 'rxjs';
import {
  AI_SEAT,
  SIDES,
  TableMode,
  leadingSide,
  nextSeat,
  sideOf,
} from '../../core/models/player.model';
import { Celebration } from '../../core/services/celebration';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { openedAgainstAi, shuffle } from '../../core/util/util';
import { BotMemory, MemoryBot } from './memory-bot';
import { MEMORY_PAIRS, MEMORY_SYMBOLS, MemoryCard, MemoryDifficulty } from './memory-matcher.model';

const AI_FIRST_CARD_MS = 750;
const AI_SECOND_CARD_MS = 800;
const SHOW_MISS_MS = 950;

@Injectable()
export class MemoryStore implements OnDestroy {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly scorekeeper = inject(Scorekeeper);
  private timerSub?: Subscription;
  private flipBackSub?: Subscription;
  private aiSub?: Subscription;
  private bot = new MemoryBot('good');
  private deals = 0;

  readonly mode = signal<TableMode>(openedAgainstAi() ? 'ai' : 'friend');
  readonly botMemory = signal<BotMemory>('good');
  readonly difficulty = signal<MemoryDifficulty>('easy');
  readonly cards = signal<MemoryCard[]>([]);
  readonly flippedIds = signal<number[]>([]);
  readonly moves = signal(0);
  readonly elapsedSeconds = signal(0);
  /** Whose turn it is, by seat. */
  readonly currentPlayer = signal(0);
  /** Pairs found by each side. */
  readonly scores = signal<readonly number[]>([]);
  /** Cards the AI could place right now. */
  readonly botRemembers = signal<ReadonlySet<number>>(new Set());

  /** Two cards that don't match are still face up. */
  readonly busy = computed(() => this.flippedIds().length === 2);
  readonly aiToMove = computed(
    () => this.mode() === 'ai' && this.currentPlayer() === AI_SEAT && !this.isWon(),
  );
  readonly totalPairs = computed(() => MEMORY_PAIRS[this.difficulty()]);
  readonly matchedPairs = computed(() => this.cards().filter((card) => card.matched).length / 2);
  readonly isWon = computed(() => this.matchedPairs() === this.totalPairs());
  /** Index of the winning side. */
  readonly winner = computed(() => (this.isWon() ? leadingSide(this.scores()) : null));

  constructor() {
    this.newGame();
  }

  ngOnDestroy(): void {
    this.timerSub?.unsubscribe();
    this.flipBackSub?.unsubscribe();
    this.aiSub?.unsubscribe();
  }

  setMode(mode: TableMode): void {
    this.mode.set(mode);
    this.newGame();
  }

  setBotMemory(memory: BotMemory): void {
    this.botMemory.set(memory);
    this.newGame();
  }

  newGame(difficulty: MemoryDifficulty = this.difficulty()): void {
    this.flipBackSub?.unsubscribe();
    this.aiSub?.unsubscribe();
    this.difficulty.set(difficulty);

    const symbols = shuffle(MEMORY_SYMBOLS).slice(0, MEMORY_PAIRS[difficulty]);
    // Ids are new for every deal, so the cards are dealt afresh instead of turned back over.
    const firstId = ++this.deals * 100;
    this.cards.set(
      shuffle(
        [...symbols, ...symbols].map((symbol, index) => ({
          id: firstId + index,
          symbol,
          flipped: false,
          matched: false,
        })),
      ),
    );
    this.bot = new MemoryBot(this.botMemory());
    this.botRemembers.set(new Set());
    this.flippedIds.set([]);
    this.moves.set(0);
    this.elapsedSeconds.set(0);
    this.currentPlayer.set(0);
    this.scores.set(SIDES[this.mode()].map(() => 0));

    this.timerSub?.unsubscribe();
    this.timerSub = interval(1000).subscribe(() => this.elapsedSeconds.update((s) => s + 1));
  }

  flipCard(id: number): void {
    if (!this.aiToMove()) this.turn(id);
  }

  private turn(id: number): void {
    const card = this.cards().find((candidate) => candidate.id === id);
    if (this.busy() || !card || card.flipped || card.matched) return;

    this.change([id], { flipped: true });
    this.sound.play('flip');
    this.bot.watch(card);
    this.botRemembers.set(this.bot.rememberedIds());

    const firstId = this.flippedIds().at(0);
    this.flippedIds.update((ids) => [...ids, id]);
    if (firstId === undefined) return;

    this.moves.update((moves) => moves + 1);
    const first = this.cards().find((candidate) => candidate.id === firstId)!;
    if (first.symbol === card.symbol) this.score(firstId, id);
    else this.flipBackSub = timer(SHOW_MISS_MS).subscribe(() => this.passTurn(firstId, id));
  }

  private score(firstId: number, secondId: number): void {
    const side = sideOf(this.mode(), this.currentPlayer());
    this.change([firstId, secondId], { matched: true });
    this.bot.forget(firstId);
    this.bot.forget(secondId);
    this.botRemembers.set(this.bot.rememberedIds());
    this.flippedIds.set([]);
    this.scores.update((scores) => scores.map((score, i) => (i === side ? score + 1 : score)));

    if (this.isWon()) {
      this.finish();
      return;
    }
    this.sound.play('good');
    this.letAiMove();
  }

  private passTurn(firstId: number, secondId: number): void {
    this.change([firstId, secondId], { flipped: false });
    this.flippedIds.set([]);
    this.currentPlayer.update((seat) => nextSeat(this.mode(), seat));
    this.letAiMove();
  }

  private letAiMove(): void {
    if (!this.aiToMove()) return;
    this.aiSub?.unsubscribe();
    this.aiSub = timer(AI_FIRST_CARD_MS).subscribe(() => {
      const firstId = this.bot.choose(this.hiddenIds(), null);
      this.turn(firstId);
      this.aiSub = timer(AI_SECOND_CARD_MS).subscribe(() => {
        const first = this.cards().find((card) => card.id === firstId)!;
        this.turn(this.bot.choose(this.hiddenIds(), first));
      });
    });
  }

  private finish(): void {
    this.timerSub?.unsubscribe();
    const winner = this.winner();
    const againstAi = this.mode() === 'ai';
    const aiWon = againstAi && winner === AI_SEAT;

    this.sound.play(aiWon ? 'lose' : 'win');
    if (!aiWon && winner !== 'tie') this.celebration.fire();
    this.scorekeeper.seated('memory-matcher', {
      mode: this.mode(),
      winner: winner === 'tie' ? null : winner,
      scores: this.scores(),
      note: `${this.totalPairs() * 2} cards in ${this.moves()} turns`,
    });
  }

  private hiddenIds(): number[] {
    return this.cards()
      .filter((card) => !card.flipped && !card.matched)
      .map((card) => card.id);
  }

  private change(ids: readonly number[], changes: Partial<MemoryCard>): void {
    this.cards.update((cards) =>
      cards.map((card) => (ids.includes(card.id) ? { ...card, ...changes } : card)),
    );
  }
}
