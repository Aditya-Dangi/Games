import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { GameResult } from '../../shared/game-result/game-result';
import { BlockFitStore } from './block-fit-store';
import { Placement, SIZE, cellsFor } from './block-fit.model';

interface Drag {
  piece: number;
  /** Where the top left of the piece is on screen. */
  x: number;
  y: number;
  /** From the pointer to the top left of the piece. */
  offsetX: number;
  offsetY: number;
  cell: number;
  moved: boolean;
}

/** Shorter than this and it was a tap, which picks the piece up instead. */
const DRAG_THRESHOLD = 6;
/** Keeps the piece visible above a finger. */
const FINGER_LIFT = 64;

@Component({
  selector: 'app-block-fit',
  imports: [GamePageHeader, GameResult],
  providers: [BlockFitStore],
  templateUrl: './block-fit.html',
  styleUrl: './block-fit.scss',
})
export class BlockFit {
  protected readonly store = inject(BlockFitStore);
  private readonly grid = viewChild.required<ElementRef<HTMLElement>>('grid');

  protected readonly cells = Array.from({ length: SIZE * SIZE }, (_, index) => index);
  protected readonly drag = signal<Drag | null>(null);
  protected readonly selected = signal<number | null>(null);
  protected readonly hovered = signal<number | null>(null);

  /** Where the piece in hand would land. */
  private readonly target = computed<Placement | null>(() => {
    const drag = this.drag();
    if (drag?.moved) {
      const board = this.grid().nativeElement.getBoundingClientRect();
      return {
        piece: drag.piece,
        row: Math.round((drag.y - board.top) / drag.cell),
        col: Math.round((drag.x - board.left) / drag.cell),
      };
    }
    const piece = this.selected();
    const cell = this.hovered();
    if (piece === null || cell === null) return null;
    return { piece, row: Math.floor(cell / SIZE), col: cell % SIZE };
  });

  protected readonly ghost = computed(() => new Set(this.cover(this.target())));
  protected readonly hintCells = computed(() => new Set(this.cover(this.store.hint())));
  protected readonly ghostColour = computed(() => {
    const target = this.target();
    return target ? this.store.tray()[target.piece]?.colour : null;
  });
  protected readonly resultDetail = computed(() =>
    this.store.beatBest() ? 'Your best score so far.' : `Your best is ${this.store.best()}.`,
  );

  protected pickUp(event: PointerEvent, piece: number, element: HTMLElement): void {
    const shape = this.store.tray()[piece];
    if (!shape || event.button !== 0) return;
    element.setPointerCapture(event.pointerId);

    const cell = this.grid().nativeElement.getBoundingClientRect().width / SIZE;
    const box = element.getBoundingClientRect();
    const lift = event.pointerType === 'mouse' ? 0 : FINGER_LIFT;
    // Hold the full-size piece at the same relative point it was grabbed by.
    const offsetX = ((event.clientX - box.left) / box.width) * shape.cols * cell;
    const offsetY = ((event.clientY - box.top) / box.height) * shape.rows * cell + lift;
    this.drag.set({
      piece,
      x: event.clientX - offsetX,
      y: event.clientY - offsetY,
      offsetX,
      offsetY,
      cell,
      moved: false,
    });
  }

  protected dragTo(event: PointerEvent): void {
    this.drag.update((drag) => {
      if (!drag) return null;
      const x = event.clientX - drag.offsetX;
      const y = event.clientY - drag.offsetY;
      const moved = drag.moved || Math.hypot(x - drag.x, y - drag.y) > DRAG_THRESHOLD;
      return moved ? { ...drag, x, y, moved } : drag;
    });
  }

  protected drop(): void {
    const drag = this.drag();
    const target = this.target();
    this.drag.set(null);
    if (!drag?.moved || !target) return;
    this.selected.set(null);
    this.store.place(target);
  }

  protected toggle(piece: number): void {
    this.selected.update((selected) => (selected === piece ? null : piece));
  }

  protected placeAt(cell: number): void {
    const piece = this.selected();
    if (piece === null) return;
    if (this.store.place({ piece, row: Math.floor(cell / SIZE), col: cell % SIZE })) {
      this.selected.set(null);
    }
  }

  private cover(placement: Placement | null): number[] {
    const shape = placement && this.store.tray()[placement.piece];
    if (!shape) return [];
    return cellsFor(this.store.board(), shape, placement.row, placement.col) ?? [];
  }
}
