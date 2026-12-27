import { Component, computed, input } from '@angular/core';

/** One of the twelve pieces: positive for White, negative for Black. */
@Component({
  selector: 'app-chess-piece',
  template: `
    <svg viewBox="0 0 45 45" [class.black]="code() < 0" aria-hidden="true">
      @switch (kind()) {
        @case (1) {
          <circle cx="22.5" cy="14.5" r="5.6" />
          <path d="M15 33c0-7 4.500-9 5.200-13.500h4.600C25.500 24 30 26 30 33Z" />
        }
        @case (2) {
          <path
            d="M14 33c0-8 6.500-9.500 7-15-3 .5-5 4-8.200 4-2.800 0-4-2.800-2.800-5l5.600-7.300C17.500 7 19.500 6 22 6l1.500-3 3 3.800C32 9.500 34 15.500 34 23c0 4-1 7-1 10Z"
          />
          <circle cx="19.500" cy="12.500" r="1.400" class="detail" />
        }
        @case (3) {
          <circle cx="22.500" cy="6.200" r="2.600" />
          <path
            d="M22.500 8.500c5.500 4 8.500 8.500 8.500 13.500 0 4.500-2.500 8-5 11h-7c-2.500-3-5-6.500-5-11 0-5 3-9.500 8.500-13.500Z"
          />
          <path d="M22.500 16.500v8M18.500 20.500h8" class="line" />
        }
        @case (4) {
          <path d="M11.500 8.500h5v4h3.700v-4h4.600v4h3.700v-4h5V18l-4 3v12h-14V21l-4-3Z" />
        }
        @case (5) {
          <path d="M8 14.500 14.500 22l3-12.500 5 11.500 5-11.500 3 12.500L37 14.500 32 33H13Z" />
          <circle cx="8" cy="12.500" r="2.500" />
          <circle cx="17.500" cy="7.800" r="2.500" />
          <circle cx="27.500" cy="7.800" r="2.500" />
          <circle cx="37" cy="12.500" r="2.500" />
        }
        @case (6) {
          <path d="M20.700 3h3.600v3.800H28v3.500h-3.700v5h-3.600v-5H17V6.800h3.700Z" />
          <path
            d="M22.500 18.500c4-5.500 14-4 14 3.500 0 5-4 7.500-5 11h-18c-1-3.500-5-6-5-11 0-7.500 10-9 14-3.500Z"
          />
          <path d="M22.500 19v13" class="line" />
        }
      }
      <path d="M11 34.500h23l1.500 5.500h-26Z" />
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
      fill: #fdfefb;
      stroke: #131a18;
      stroke-width: 1.7;
      stroke-linejoin: round;
    }
    .detail {
      fill: #131a18;
    }
    .line {
      fill: none;
      stroke-linecap: round;
    }
    .black {
      fill: #18211e;
      stroke: #dfe5df;
      stroke-width: 1.2;
    }
    .black .detail {
      fill: #dfe5df;
    }
  `,
})
export class ChessPiece {
  readonly code = input.required<number>();
  protected readonly kind = computed(() => Math.abs(this.code()));
}
