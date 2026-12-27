import { Component, input } from '@angular/core';
import { RpsMove } from '../rps.model';

@Component({
  selector: 'app-throw-icon',
  template: `
    <svg viewBox="0 0 100 100" aria-hidden="true">
      @switch (move()) {
        @case ('Stone') {
          <path
            class="ink"
            d="M13 66C8 46 20 23 42 18c23-5 42 10 45 32 3 23-12 36-37 37-20 0-33-5-37-21Z"
          />
          <path class="light" d="M29 45c4-8 10-12 18-13" />
        }
        @case ('Paper') {
          <path class="paper" d="M20 10h42l19 19v61H20Z" />
          <path class="ink" d="M62 10v19h19Z" />
          <path class="rule" d="M32 46h36M32 59h36M32 72h22" />
        }
        @case ('Scissors') {
          <path class="paper" d="M44 62 70 10l7 5-22 52Z" />
          <path class="paper" d="M56 62 30 10l-7 5 22 52Z" />
          <circle class="ring" cx="36" cy="77" r="12" />
          <circle class="ring" cx="64" cy="77" r="12" />
          <circle class="ink" cx="50" cy="60" r="4" />
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
    }
    .ink {
      fill: var(--color-ink);
    }
    .paper {
      fill: #fbfcf8;
    }
    .light,
    .rule,
    .ring {
      fill: none;
      stroke: #fbfcf8;
      stroke-width: 5;
      stroke-linecap: round;
    }
    .rule {
      stroke: var(--color-ink);
      stroke-width: 4;
    }
    .ring {
      stroke: var(--color-ink);
      stroke-width: 7;
    }
  `,
})
export class ThrowIcon {
  readonly move = input.required<RpsMove>();
}
