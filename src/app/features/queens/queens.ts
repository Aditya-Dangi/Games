import { Component, computed, inject } from '@angular/core';
import { formatTime } from '../../core/util/util';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { GameResult } from '../../shared/game-result/game-result';
import { QueensStore } from './queens-store';
import { REGION_COLOURS, SIZE, colOf, rowOf } from './queens.model';

@Component({
  selector: 'app-queens',
  imports: [GamePageHeader, GameResult],
  providers: [QueensStore],
  templateUrl: './queens.html',
  styleUrl: './queens.scss',
  host: { '(document:pointerup)': 'dragFrom = null' },
})
export class Queens {
  protected readonly store = inject(QueensStore);
  protected dragFrom: number | null = null;
  protected readonly size = SIZE;
  protected readonly time = computed(() => formatTime(this.store.seconds()));

  protected readonly cells = computed(() => {
    const { regions } = this.store.puzzle();
    return regions.map((region, index) => ({
      index,
      colour: REGION_COLOURS[region].value,
      name: `Row ${rowOf(index) + 1}, column ${colOf(index) + 1}, ${REGION_COLOURS[region].name}`,
      // A thick edge wherever the colour changes.
      top: rowOf(index) > 0 && regions[index - SIZE] !== region,
      left: colOf(index) > 0 && regions[index - 1] !== region,
    }));
  });

  protected onEnter(event: PointerEvent, cell: number): void {
    if (this.dragFrom === null || event.pointerType !== 'mouse' || this.dragFrom === cell) return;
    this.store.crossOut(this.dragFrom);
    this.store.crossOut(cell);
    this.dragFrom = cell;
  }
}
