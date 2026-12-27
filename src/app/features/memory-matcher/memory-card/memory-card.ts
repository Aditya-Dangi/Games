import { Component, computed, input, output } from '@angular/core';
import { MemoryCard as MemoryCardModel } from '../memory-matcher.model';

@Component({
  selector: 'app-memory-card',
  imports: [],
  templateUrl: './memory-card.html',
  styleUrl: './memory-card.scss',
})
export class MemoryCardComponent {
  readonly card = input.required<MemoryCardModel>();
  /** Counted from 1, for the label. */
  readonly place = input.required<number>();
  /** The AI knows what is on this one. */
  readonly remembered = input(false);
  readonly cardClick = output<void>();

  protected readonly faceUp = computed(() => this.card().flipped || this.card().matched);
  protected readonly label = computed(() => {
    const { symbol, matched } = this.card();
    const face = matched ? `${symbol.name}, matched` : this.faceUp() ? symbol.name : 'face down';
    return `Card ${this.place()}, ${face}${this.remembered() ? ', the AI remembers it' : ''}`;
  });
}
