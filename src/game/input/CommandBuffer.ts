/**
 * Input buffering, League-style: if the player issues a command while they
 * can't act (attack windup, cast lock), it is held and executed the moment
 * they can, as long as it hasn't gone stale. The latest command wins, matching
 * how a newer click replaces an older one.
 *
 * Time is measured in simulation ticks so behaviour is deterministic.
 */
export class CommandBuffer<C> {
  private pending: { cmd: C; tick: number } | null = null;

  constructor(private readonly windowTicks: number) {}

  push(cmd: C, tick: number): void {
    this.pending = { cmd, tick };
  }

  /** Returns the buffered command if the actor can act now; drops it once expired. */
  take(tick: number, canAct: boolean): C | null {
    if (!this.pending) return null;
    if (tick - this.pending.tick > this.windowTicks) {
      this.pending = null;
      return null;
    }
    if (!canAct) return null;
    const { cmd } = this.pending;
    this.pending = null;
    return cmd;
  }

  peek(): C | null {
    return this.pending?.cmd ?? null;
  }

  clear(): void {
    this.pending = null;
  }
}
