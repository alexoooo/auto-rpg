import type { BearingEnd } from "../core/bodies/spec/body.ts";
import type { Vector3 } from "../core/math/vector.ts";
import type { StepPhase, SwingGoal } from "./balance/goal.ts";

/** **A sole as the legs publish it** (`LegsState.ends`). */
export interface SoleState {
  /** Its sole's middle, world. */
  readonly middle: Vector3;
  /**
   * Whether the ground bore it in the last step: a contact with a fixed collider that pushed, its
   * normal within `LANDED_NORMAL` of up, as a swing that lands on contact reads it.
   */
  readonly touching: boolean;
}

/**
 * **What the legs publish of how the body stands and steps** (`BodyView.legs`): all any skill, mind
 * or measure reads of them. Balance's own reading (`BalanceReading`) is this and more, private to
 * balance, its walk and the tools that measure it; a body on paws publishes the same, its step a
 * stand it makes up.
 */
export interface LegsState {
  /** The centre of mass and its velocity, world. */
  readonly centre: Vector3;
  readonly velocity: Vector3;
  /** The way the pelvis faces, rad about up, as a heading is counted: 0 as in the reference pose, growing to the right. */
  readonly facing: number;
  /** The middle of the bearing feet's soles, world; with no balance, of both feet. */
  readonly support: Vector3;
  /** Each foot it stands on, by its end's name (`BearingEnd`). */
  readonly ends: Readonly<Record<BearingEnd, SoleState>>;
  /** Where the legs are in a step: standing (no step, or its foot landed), shifting the weight before one, or swinging its foot. */
  readonly phase: StepPhase;
  /**
   * The step the legs are taking of themselves -- to walk, or to catch a push -- while it is under way:
   * its foot, where and when it lands; else null.
   */
  readonly own: SwingGoal | null;
  /**
   * The pace the legs walk at, world (x, z), m/s: toward the walk asked at the gait's acceleration,
   * and no faster than the legs can step that way.
   */
  readonly pace: readonly [number, number];
}
