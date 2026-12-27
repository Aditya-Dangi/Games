import { Directive, input, output } from '@angular/core';
import { Direction } from '../../core/util/direction';

const SHORTEST_SWIPE = 22;

/** Turns a drag of the finger or mouse into a direction. */
@Directive({
  selector: '[appSwipe]',
  host: {
    '[style.touch-action]': '"none"',
    '(pointerdown)': 'begin($event)',
    '(pointermove)': 'move($event)',
    '(pointerup)': 'end()',
    '(pointercancel)': 'end()',
  },
})
export class Swipe {
  /** Lets one long drag steer several times. */
  readonly continuous = input(false);
  readonly swiped = output<Direction>();

  private from: { x: number; y: number } | null = null;

  protected begin(event: PointerEvent): void {
    this.from = { x: event.clientX, y: event.clientY };
  }

  protected move(event: PointerEvent): void {
    if (!this.from) return;
    const dx = event.clientX - this.from.x;
    const dy = event.clientY - this.from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SHORTEST_SWIPE) return;

    this.from = this.continuous() ? { x: event.clientX, y: event.clientY } : null;
    if (Math.abs(dx) > Math.abs(dy)) this.swiped.emit(dx > 0 ? 'right' : 'left');
    else this.swiped.emit(dy > 0 ? 'down' : 'up');
  }

  protected end(): void {
    this.from = null;
  }
}
