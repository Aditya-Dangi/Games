import { pickRandom } from '../../core/util/util';
import { MemoryCard } from './memory-matcher.model';

export type BotMemory = 'hazy' | 'good' | 'perfect';

/** The chance that a card, once shown, sticks. */
const RECALL: Record<BotMemory, number> = { hazy: 0.4, good: 0.75, perfect: 1 };

/** Plays only from the cards that have been face up. It never looks at a hidden one. */
export class MemoryBot {
  /** Symbol name by card id. */
  private readonly remembered = new Map<number, string>();

  constructor(private readonly memory: BotMemory) {}

  watch({ id, symbol }: MemoryCard): void {
    if (Math.random() < RECALL[this.memory]) this.remembered.set(id, symbol.name);
  }

  forget(id: number): void {
    this.remembered.delete(id);
  }

  rememberedIds(): ReadonlySet<number> {
    return new Set(this.remembered.keys());
  }

  /** Picks a card to turn, given the ids still face down and the card already turned, if any. */
  choose(hidden: readonly number[], turned: MemoryCard | null): number {
    const known = hidden.filter((id) => this.remembered.has(id));
    const unknown = hidden.filter((id) => !this.remembered.has(id));

    const sure = turned
      ? known.find((id) => this.remembered.get(id) === turned.symbol.name)
      : known.find((id) =>
          known.some(
            (other) => other !== id && this.remembered.get(other) === this.remembered.get(id),
          ),
        );
    // With no pair in mind, a card it hasn't seen teaches it something new.
    return sure ?? pickRandom(unknown.length ? unknown : hidden);
  }
}
