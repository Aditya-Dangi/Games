import { Component, ElementRef, computed, inject, input } from '@angular/core';
import { prefersReducedMotion } from '../../core/util/util';

/**
 * Display text whose letters turn over like cubes as the pointer passes. The
 * letters are hidden from screen readers; the caller labels the heading.
 */
@Component({
  selector: 'app-kinetic-text',
  templateUrl: './kinetic-text.html',
  styleUrl: './kinetic-text.scss',
  host: { 'aria-hidden': 'true' },
})
export class KineticText {
  readonly text = input.required<string>();

  protected readonly words = computed(() => {
    let order = 0;
    return this.text()
      .split(' ')
      .map((word) => [...word].map((letter) => ({ letter, order: order++ })));
  });

  constructor() {
    if (prefersReducedMotion() || !window.matchMedia('(hover: hover)').matches) return;

    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // A turn that has started always finishes, wherever the pointer goes.
    host.addEventListener('pointerover', (event) => {
      const letter = event.target instanceof Element ? event.target.closest('.letter') : null;
      letter?.firstElementChild?.classList.add('turning');
    });
    host.addEventListener('animationend', (event) => {
      if (event.target instanceof Element) event.target.classList.remove('turning');
    });
  }
}
