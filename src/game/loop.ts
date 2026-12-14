/**
 * Fixed-timestep accumulator. Pure, so it can be unit tested.
 * Simulation ticks at a fixed rate; `alpha` says how far rendering is between
 * the previous and the current tick.
 */
export class FixedStepLoop {
  private accumulator = 0;

  constructor(
    readonly stepMs: number,
    private readonly maxSteps: number,
  ) {}

  advance(frameMs: number): { steps: number; alpha: number } {
    this.accumulator += Math.max(0, frameMs);
    // Epsilon guards against float drift landing just short of a tick boundary.
    let steps = Math.floor(this.accumulator / this.stepMs + 1e-9);
    if (steps > this.maxSteps) {
      // Too far behind (tab was hidden, long GC): drop the backlog.
      steps = this.maxSteps;
      this.accumulator %= this.stepMs;
    } else {
      this.accumulator -= steps * this.stepMs;
    }
    this.accumulator = Math.max(0, this.accumulator);
    return { steps, alpha: this.accumulator / this.stepMs };
  }
}

export interface LoopCallbacks {
  /** Once per frame before any ticks: sample input and queue commands. */
  beforeTicks(nowMs: number): void;
  tick(): void;
  render(alpha: number, frameDtSec: number, nowMs: number): void;
}

/** Drives a FixedStepLoop from requestAnimationFrame. Returns a stop function. */
export function runLoop(loop: FixedStepLoop, cb: LoopCallbacks): () => void {
  let running = true;
  let last = performance.now();
  let raf = 0;

  const frame = (now: number): void => {
    if (!running) return;
    const dtMs = Math.min(now - last, 250);
    last = now;
    cb.beforeTicks(now);
    const { steps, alpha } = loop.advance(dtMs);
    for (let i = 0; i < steps; i++) cb.tick();
    cb.render(alpha, dtMs / 1000, now);
    raf = requestAnimationFrame(frame);
  };

  raf = requestAnimationFrame(frame);
  return () => {
    running = false;
    cancelAnimationFrame(raf);
  };
}
