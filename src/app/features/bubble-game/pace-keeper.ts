/** Finds slower than this are too hard, faster than this too easy. */
const COMFORTABLE_MS = [1300, 2200] as const;
const FINDS_CONSIDERED = 4;
const STEP = 3;
const FEWEST = 15;
const START = 24;

/** Keeps the game just hard enough by watching how long each number takes to find. */
export class PaceKeeper {
  private readonly finds: number[] = [];
  private count: number;

  constructor(private readonly most: number) {
    this.count = Math.min(START, most);
  }

  get bubbles(): number {
    return this.count;
  }

  /** Average time per find over the whole game, or null before the first. */
  get average(): number | null {
    return this.finds.length ? mean(this.finds) : null;
  }

  add(milliseconds: number): void {
    this.finds.push(milliseconds);
    const recent = mean(this.finds.slice(-FINDS_CONSIDERED));
    const [fast, slow] = COMFORTABLE_MS;
    if (recent < fast) this.count = Math.min(this.count + STEP, this.most);
    if (recent > slow) this.count = Math.max(this.count - STEP, FEWEST);
  }
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
