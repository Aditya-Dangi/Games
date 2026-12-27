import { Component, input } from '@angular/core';

/** The drawing: one more part of the man for every miss. */
@Component({
  selector: 'app-gallows',
  templateUrl: './gallows.html',
  styleUrl: './gallows.scss',
})
export class Gallows {
  readonly misses = input.required<number>();
  readonly outcome = input.required<'playing' | 'saved' | 'hanged'>();
}
