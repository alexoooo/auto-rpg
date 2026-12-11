/**
 * **The decisions a Mind has made that its body has not yet carried out**, oldest first. A
 * decision waits the command's delay (`World.delay`) in steps: it is carried out on the step
 * that many decisions have been queued behind it.
 */
export class DecisionQueue<D> {
  /** Its memory: what was decided and is not yet carried out, oldest first. A null keeps the command the body already has. */
  readonly state: { pending: (D | null)[] };
  private readonly delay: number;

  constructor(delay: number) {
    this.delay = delay;
    this.state = { pending: [] };
  }

  /** Queues what was decided this step. */
  push(decision: D | null): void {
    this.state.pending.push(decision);
  }

  /** Takes the decision now due off the queue. Null where none has waited its delay yet, or the one due keeps the command. */
  takeDue(): D | null {
    const { pending } = this.state;
    if (pending.length < this.delay) return null;
    return pending.shift() ?? null;
  }

  /** Drops every decision queued and not yet carried out. */
  clear(): void {
    this.state.pending.length = 0;
  }
}
