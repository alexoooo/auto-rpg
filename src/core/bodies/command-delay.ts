import { Vector3 } from "../math/vector.ts";

/** **What a mind sends its body on one step**: its muscles' command, its assist's ask and its configuration requests. */
export interface CommandSlot {
  /** Each channel's activation (`MuscleDriver.activation`). */
  readonly activation: Float64Array;
  /** Each channel's speed asked (`MuscleDriver.velocity`). */
  readonly velocity: Float64Array;
  /** The force asked of the assist (`Assist.ask`). */
  readonly force: Vector3;
  /** The moment asked of the assist. */
  readonly moment: Vector3;
  /** The configuration requests, two numbers each: the entry of the body's configurations model, then the configuration's place in it. */
  readonly requests: number[];
}

/**
 * **A body's command ring**: `delay` + 1 slots, so that what a mind sends on a step is applied
 * `delay` steps later (`World.delay`). One ring holds all a step sends, so its three parts keep
 * the same step whatever the delay.
 *
 * Each step at `full`, each part is written in the slot `written` gives and read from the slot
 * `applied` gives: the assist's ask and the configuration requests as the command is settled
 * (`commandPipeline`), then the muscles' as the driver sends it (`driveMuscles`). The driver then
 * advances the ring, once. A body's first `delay` steps at `full`, from its start or back from
 * another level (`reset`), apply none: nothing was sent that long ago. With no delay the slot
 * written is the one applied.
 */
export class CommandRing {
  /** The steps a command waits. */
  readonly delay: number;
  /** The channels a slot's muscle command has. */
  readonly channels: number;
  /** Its memory (`src/core/state.ts`): the commands sent since the body was last its mind's, and its slots. */
  readonly state: { sent: number; readonly slots: readonly CommandSlot[] };

  constructor(delay: number, channels: number) {
    if (!(Number.isInteger(delay) && delay >= 0)) throw new Error(`a command's delay is a whole number of steps, not ${String(delay)}`);
    this.delay = delay;
    this.channels = channels;
    const slots = Array.from({ length: delay + 1 }, (): CommandSlot => ({
      activation: new Float64Array(channels),
      velocity: new Float64Array(channels),
      force: new Vector3(),
      moment: new Vector3(),
      requests: [],
    }));
    this.state = { sent: 0, slots };
  }

  /** The slot this step's command is written in. */
  written(): CommandSlot {
    const { sent, slots } = this.state;
    return slots[sent % slots.length]!;
  }

  /** The slot whose command is applied this step, once this step's is written. Null where none was sent that long ago. */
  applied(): CommandSlot | null {
    const { sent, slots } = this.state;
    if (sent < this.delay) return null;
    return slots[(sent - this.delay) % slots.length]!;
  }

  /** The step's command is written and read: the next step writes the next slot. */
  advance(): void {
    this.state.sent += 1;
  }

  /** Nothing sent is applied: the body is its mind's again from the next command. */
  reset(): void {
    this.state.sent = 0;
    for (const slot of this.state.slots) {
      slot.activation.fill(0);
      slot.velocity.fill(0);
      slot.force.setAll(0);
      slot.moment.setAll(0);
      slot.requests.length = 0;
    }
  }
}

/**
 * **The steps a body's ring keeps what its mind sends**, at a world's delay of `delay` steps: none
 * at none; one fewer than the delay otherwise, since there what a mind sends on a step is written
 * once its body has taken that step's command, and so goes with the next step's.
 */
export const keptSteps = (delay: number): number => delay > 0 ? delay - 1 : 0;
