import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { prefersReducedMotion } from '../util/util';

/** Lets any game ask for confetti; the canvas in the app shell draws it. */
@Injectable({ providedIn: 'root' })
export class Celebration {
  private readonly requests = new Subject<void>();
  readonly fired = this.requests.asObservable();

  fire(): void {
    if (!prefersReducedMotion()) this.requests.next();
  }
}
