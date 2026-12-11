import type { BearingEnd } from "../../core/bodies/spec/body.ts";
import type { Vec3 } from "../../core/quantity.ts";
import type { StepTuning } from "./tuning.ts";
import { Vector3 } from "../../core/math/vector.ts";

/** **A captured bearing sole**: its place, world, m, and its rotation since the reference pose. */
interface SoleAnchor {
  readonly position: Vec3;
  readonly rotation: readonly [number, number, number, number];
}

/**
 * **What balance is asked for**: which feet bear the body, where its centre of mass goes, and which
 * way its pelvis faces. A foot is named by its end (`BearingEnd`, `FootState.name`): a human's `foot.left`.
 */
export interface BalanceGoal {
  /** The ends bearing weight, of the balance's feet; the other leg is left to the posture. */
  readonly feet: readonly BearingEnd[];
  /** The centre of mass's place over the ground, world (x, z), m; null for the middle of the balance feet. */
  readonly centre: readonly [number, number] | null;
  /** The centre of mass's height over the balance feet's soles, m. */
  readonly height: number;
  /** The pelvis's heading, rad about the world's up: 0 faces it as in the reference pose. */
  readonly heading: number;
  /**
   * A supported root pitch, rad, and response time, s: the bearing feet stay planted, no step is
   * taken, and a walk or swing with it is refused. The body still reports a fall from it: a posed
   * body is asked no lower than its fall bar under its standing height (`uprightness`, `down`).
   */
  readonly pose?: {
    readonly pitch: number;
    readonly seconds: number;
    /** Captured bearing soles, world position and rotation since reference; errors are corrected through muscles. */
    readonly anchors?: Readonly<Partial<Record<BearingEnd, SoleAnchor>>>;
  };
  /** A foot not in `feet` carried to a landing place; none, and the other leg is left to the posture. */
  readonly swing?: SwingGoal | null;
  /**
   * A walk: the centre of mass's velocity across the ground, world (x, z), m/s. With both feet in
   * `feet` and no `swing`, the balance steps of itself, each foot in turn (`BALANCE_STEP`); walking
   * nowhere, it steps only to catch a push (`BALANCE_RECOVERY`).
   */
  readonly walk?: readonly [number, number] | null;
  /**
   * The step pattern of the balance's own steps, a walk's and those that catch the body: the gait's
   * that asks the goal; the balance's own (`BalanceTuning.gait`, `BALANCE_STEP`) where it names none.
   */
  readonly step?: StepTuning;
  /**
   * Stop at once: the walk's pace is nought from this step, not slowed at the gait's acceleration,
   * and a step of the balance's own walk not yet lifted is not taken; it steps only to catch the
   * body (`ownStep`).
   */
  readonly halt?: boolean;
}

/**
 * **A step's swing**: the foot lifted and carried to where its sole's middle lands, over the ground,
 * on a minimum-jerk path lifted by `lift` at its middle, its turn carried from the one it left the
 * ground with to flat and facing the heading as it lands. A goal equal to the last keeps its path;
 * a new one starts from where the foot is.
 */
export interface SwingGoal {
  readonly foot: BearingEnd;
  /** The sole's middle's landing place, world (x, z), m. */
  readonly to: readonly [number, number];
  /** The swing's time, s. */
  readonly seconds: number;
  /** How high the sole's middle is lifted at the swing's middle, m. */
  readonly lift: number;
  /**
   * Whether the weight is first shifted onto the other foot (the default): the foot leaves the
   * ground once the body's capture point is over the other sole. A step to catch a fall lifts at
   * once.
   */
  readonly shift?: boolean;
  /**
   * Where the capture point is brought by the time the foot lands, world (x, z), m: the pivot the
   * body falls about in the bearing sole is chosen for it. None, and the middle of the balance the
   * step lands in.
   */
  readonly capture?: readonly [number, number];
  /**
   * A walk's double support before the lift, s (`transferStep`): both soles bear, and the foot lifts
   * when it is over, not on the capture point; the plan brings its capture point to `handover` by then.
   * A step from a stand that falls to start (`walkStep`, `StepTuning.fallsToStart`) has a
   * `handover` and no double support: its shift falls about both soles toward it, and the foot
   * lifts on reaching it or once the swing's time has gone.
   */
  readonly transfer?: number;
  readonly handover?: readonly [number, number];
  /**
   * How the leg leans from the vertical as the foot lands, rad, ahead and out along the landing's
   * facing (`landingLean`): the foot lands from there on its heel stepping ahead, else as flat as its
   * ankle's range lets it (`landingTurnToRef`). None, flat.
   */
  readonly lean?: readonly [number, number];
  /**
   * Whether the swing ends as soon as its sole meets the ground from `LANDS_FROM` of its time, as a
   * catch's does; none, it ends on its time once its sole has met the ground from then, so a walk's
   * steps keep their time: a sole that met it rests there at its time, most often with no weight on
   * it yet, which the ground does not push. Either way a foot that has not met the ground by its
   * time goes on down past its place's height (`LATE_DESCENT`) until it meets it, or for
   * `LATE_MOST` of its time again.
   */
  readonly early?: boolean;
}

export interface BalanceReading {
  /** The centre of mass and its velocity, world. */
  readonly centre: Vector3;
  readonly velocity: Vector3;
  /**
   * The body's angular momentum about its centre of mass, world, kg m^2/s (`angularMomentumToRef`):
   * what a recovery reads its capture point with (`carriedVelocity`).
   */
  readonly momentum: Vector3;
  /** The middle of the balance feet's soles, world; with no balance, of both feet. */
  readonly support: Vector3;
  /** The way the pelvis faces, rad about up, as a heading is counted: 0 as in the reference pose, growing to the right. */
  readonly facing: number;
  /** Each of the balance's feet, by its end's name (`BearingEnd`). */
  readonly ends: Readonly<Record<BearingEnd, FootReading>>;
  /**
   * The place over the ground the balance holds the centre of mass toward, world (x, z; y unused):
   * the goal's, or the nearest the stance soles can hold (`withinSupport`).
   */
  readonly place: Vector3;
  /** The plan the centre of mass is held to: its place (x, height over the stance soles, z) and velocity, world. */
  readonly plan: Vector3;
  readonly planVelocity: Vector3;
  /** Where the balance is in a step. */
  readonly phase: StepPhase;
  /** The step the balance is taking of itself -- to walk, or to catch a push -- while it is under way; else null. */
  readonly own: SwingGoal | null;
  /** How many steps the balance has taken to catch a push, and to walk. */
  readonly recoveries: number;
  readonly strides: number;
  /**
   * The pace the balance walks at, world (x, z), m/s: toward the goal's walk at the gait's
   * acceleration, and no faster than its legs can step that way (`paceToward`). Short of the
   * walk asked, the legs cap it.
   */
  readonly pace: readonly [number, number];
  /**
   * What the last command asked of the ground and the bearing soles could not give
   * (`shareGroundWrench`): a force, and a moment about the root's centre of mass, world, N and N m.
   * None with no balance, or no sole bearing. The root was asked for the motion that the wrench
   * the soles can give makes, with whatever of this the assist supplies (`Assist`).
   */
  readonly shortfall: { readonly force: Vector3; readonly moment: Vector3 };
}

/** **Balance's foot as its reading finds it** (`BalanceReading.ends`). */
export interface FootReading {
  /** Its sole's middle, world. */
  readonly middle: Vector3;
  /**
   * Whether the ground bore it in the last step: a contact with a fixed collider that pushed, its
   * normal within `LANDED_NORMAL` of up, as a swing that lands on contact reads it.
   */
  readonly touching: boolean;
  /**
   * The ground's wrench the last command's leg torques count on at its sole (`shareGroundWrench`):
   * a force at the place the sole bears (`at`: its middle, or its front edge's when rolled) and a
   * moment about it, world, m, N and N m; zero where the foot does not bear.
   */
  readonly asked: { readonly at: Vector3; readonly force: Vector3; readonly moment: Vector3 };
}

/**
 * Where balance is: standing (no step, or its foot landed), shifting its weight before a step, or
 * swinging the step's foot.
 */
export type StepPhase = "stand" | "shift" | "swing";
