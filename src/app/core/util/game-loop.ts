/** Calls a function once per frame with the seconds since the last one. Pauses with the tab. */
export class GameLoop {
  private frame = 0;
  private last = 0;

  constructor(private readonly step: (seconds: number) => void) {}

  start(): void {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private readonly tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    // A long gap means the tab was hidden; the game should not leap ahead.
    const seconds = Math.min(Math.max(now - this.last, 0) / 1000, 0.05);
    this.last = now;
    this.step(seconds);
  };
}

/** Sizes a canvas for sharp screens and returns a context that draws in the game's own units. */
export function prepareCanvas(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
): CanvasRenderingContext2D {
  const scale = Math.min(window.devicePixelRatio || 1, 2) * 1.25;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d')!;
  context.setTransform(scale, 0, 0, scale, 0, 0);
  return context;
}
