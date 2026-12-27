import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
} from '@angular/core';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

/** A row of choices where exactly one is on, with a thumb that slides to it. */
@Component({
  selector: 'app-segmented',
  templateUrl: './segmented.html',
  styleUrl: './segmented.scss',
})
export class Segmented<T extends string> {
  readonly label = input.required<string>();
  readonly options = input.required<readonly SegmentOption<T>[]>();
  readonly value = input.required<T>();
  readonly picked = output<T>();

  protected readonly position = computed(() =>
    this.options().findIndex((option) => option.value === this.value()),
  );

  constructor() {
    const row: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // On a phone the row can be wider than the screen, so keep the choice in the middle.
    afterRenderEffect(() => {
      const chosen = row.querySelectorAll('button')[this.position()];
      if (!chosen || row.scrollWidth <= row.clientWidth) return;
      const { left, width } = chosen.getBoundingClientRect();
      const offset = left + width / 2 - row.getBoundingClientRect().left - row.clientWidth / 2;
      row.scrollBy({ left: offset, behavior: 'smooth' });
    });
  }
}
