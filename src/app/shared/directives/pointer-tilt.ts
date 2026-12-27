import { DestroyRef, Directive, ElementRef, inject, input } from '@angular/core';
import { prefersReducedMotion } from '../../core/util/util';

/**
 * Leans an element toward the pointer. It writes `--tilt-x` and `--tilt-y`
 * (-1 to 1 across the element) and leaves the look to the stylesheet. The
 * listeners bypass Angular, so moving the mouse never triggers change detection.
 */
@Directive({ selector: '[appPointerTilt]' })
export class PointerTilt {
  /** Follow the pointer over the whole window instead of just this element. */
  readonly wholePage = input(false);

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!canHover || prefersReducedMotion()) return;

    let frame = 0;
    const set = (x: number, y: number) => {
      element.style.setProperty('--tilt-x', x.toFixed(3));
      element.style.setProperty('--tilt-y', y.toFixed(3));
    };
    const onMove = (event: PointerEvent) => {
      const { clientX, clientY } = event;
      const inside = event.target instanceof Node && element.contains(event.target);
      if (!inside && !this.wholePage()) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = this.wholePage()
          ? new DOMRect(0, 0, window.innerWidth, window.innerHeight)
          : element.getBoundingClientRect();
        set(((clientX - box.left) / box.width) * 2 - 1, ((clientY - box.top) / box.height) * 2 - 1);
      });
    };
    const onLeave = () => {
      cancelAnimationFrame(frame);
      set(0, 0);
    };

    document.addEventListener('pointermove', onMove, { passive: true });
    element.addEventListener('pointerleave', onLeave);
    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerleave', onLeave);
    });
  }
}
