import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Celebration } from '../../core/services/celebration';

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  turn: number;
  spin: number;
  color: string;
}

const COLORS = ['#ff7d5c', '#6cc9f5', '#a8d94e', '#f3c34d', '#f2789a', '#8ea6ff', '#f0f3ee'];
const PIECES_PER_SIDE = 70;
const GRAVITY = 1500;

@Component({
  selector: 'app-confetti',
  template: '<canvas #canvas aria-hidden="true"></canvas>',
  styles: `
    canvas {
      position: fixed;
      inset: 0;
      z-index: 90;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
  `,
})
export class Confetti {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private pieces: Piece[] = [];
  private frame = 0;
  private last = 0;

  constructor() {
    const destroyRef = inject(DestroyRef);
    const celebration = inject(Celebration);
    afterNextRender(() => {
      celebration.fired.pipe(takeUntilDestroyed(destroyRef)).subscribe(() => this.burst());
    });
    destroyRef.onDestroy(() => cancelAnimationFrame(this.frame));
  }

  /** Two cannons, one in each bottom corner. */
  private burst(): void {
    const canvas = this.canvas().nativeElement;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const reach = Math.min(canvas.width, 1400);

    for (const side of [0, 1]) {
      for (let i = 0; i < PIECES_PER_SIDE; i++) {
        const inward = side === 0 ? 1 : -1;
        this.pieces.push({
          x: side * canvas.width,
          y: canvas.height,
          vx: inward * (0.15 + Math.random() * 0.75) * reach,
          vy: -(0.75 + Math.random() * 0.75) * Math.min(canvas.height, 1000) * 1.3,
          size: 6 + Math.random() * 8,
          turn: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 14,
          color: COLORS[i % COLORS.length],
        });
      }
    }

    cancelAnimationFrame(this.frame);
    this.last = performance.now();
    this.frame = requestAnimationFrame((now) => this.draw(now));
  }

  private draw(now: number): void {
    const canvas = this.canvas().nativeElement;
    const context = canvas.getContext('2d');
    if (!context) return;

    const dt = Math.min((now - this.last) / 1000, 0.04);
    this.last = now;
    context.clearRect(0, 0, canvas.width, canvas.height);

    for (const piece of this.pieces) {
      piece.vy += GRAVITY * dt;
      piece.vx *= 1 - 0.9 * dt;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.turn += piece.spin * dt;

      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.turn);
      // Narrowing with the turn reads as paper tumbling.
      context.scale(1, Math.cos(piece.turn * 1.7));
      context.fillStyle = piece.color;
      context.fillRect(-piece.size / 2, -piece.size / 3, piece.size, piece.size * 0.66);
      context.restore();
    }

    this.pieces = this.pieces.filter((piece) => piece.y < canvas.height + 40);
    if (this.pieces.length) this.frame = requestAnimationFrame((next) => this.draw(next));
  }
}
