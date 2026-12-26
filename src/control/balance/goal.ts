import type { BearingEnd } from "../../core/bodies/spec/body.ts";
import type { Vec3 } from "../../core/quantity.ts";
import type { Colliders } from "../../core/bodies/obstacle.ts";
import type { StepTuning } from "./tuning.ts";
import { Vector3 } from "../../core/math/vector.ts";
import type { LegsState, SoleState } from "../legs-state.ts";
import type { Whose } from "./state.ts";

/** **A captured bearing sole**: its place, world, m, and its rotation since the reference pose. */
interface SoleAnchor {
  readonly position: Vec3;
  readonly rotation: readonly [number, number, number, number];
}

/**
 * **What balance is asked for**, whatever its kind: which feet bear the body, where its centre of
 * mass goes, and which way its pelvis faces. A foot is named by its end (`BearingEnd`,
 * `FootState.name`): a human's `foot.left`.
 */
interface GoalOf {
  /** The ends bearing weight, of the balance's feet; the other leg is left to the posture. */
  readonly feet: readonly BearingEnd[];
  /** The centre of mass's place over the ground, world (x, z), m; null for the middle of the balance feet. */
  readonly centre: readonly [number, number] | null;
  /** The centre of mass's height over the balance feet's soles, m. */
  readonly height: number;
  /** The pelvis's heading, rad about the world's up: 0 faces it as in the reference pose. */
  readonly heading: number;
  /**
   * What lies about the feet, world: each step balance takes keeps its foot off it (`footfall`). None where nothing does, or
   * the balance does not (`BalanceTuning.footfalls`).
   */
  readonly lying?: readonly Colliders[];
}

/**
 * **A posed goal**: a supported root pitch, rad, and response time, s: the bearing feet stay
 * planted, no step is taken, and a walk or swing with it is refused. The body still reports a fall
 * from it: a posed body is asked no lower than its fall bar under its standing height
 * (`uprightness`, `down`).
 */
export interface PosedGoal extends GoalOf {
  readonly pose: {
    readonly pitch: number;
    readonly seconds: number;
    /** Captured bearing soles, world position and rotation since reference; errors are corrected through muscles. */
    readonly anchors?: Readonly<Partial<Record<BearingEnd, SoleAnchor>>>;
  };
  readonly swing?: null;
  readonly walk?: null;
  readonly step?: StepTuning;
  readonly halt?: boolean;
}

/** **A stepping goal**: balance stands, steps of itself or takes the swing asked. */
export interface SteppingGoal extends GoalOf {
  readonly pose?: undefined;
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
   * that asks the goal; the balance's own (`BalanceTuning.step`, `BALANCE_STEP`) where it names none.
   */
  readonly step?: StepTuning;
  /**
   * Stop at once: the walk's pace is nought from this step, not slowed at the step tuning's acceleration,
   * and a step of the balance's own walk not yet lifted is not taken; it steps only to catch the
   * body (`ownStep`).
   */
  readonly halt?: boolean;
}

/** **What balance is asked for**, by kind: posed (`PosedGoal`) or stepping (`SteppingGoal`). */
export type BalanceGoal = PosedGoal | SteppingGoal;

/**
 * **A step's swing**, whatever its kind: the foot lifted and carried to where its sole's middle
 * lands, over the ground, on a minimum-jerk path lifted by `lift` at its middle, its turn carried
 * from the one it left the ground with to flat and facing the heading as it lands. A goal equal to
 * the last keeps its path; a new one starts from where the foot is.
 */
interface SwingOf {
  readonly foot: BearingEnd;
  /** The sole's middle's landing place, world (x, z), m. */
  readonly to: readonly [number, number];
  /** The swing's time, s. */
  readonly seconds: number;
  /** How high the sole's middle is lifted at the swing's middle, m. */
  readonly lift: number;
  /** The swing as it was asked or planned, where what lies there moved its landing or its lift (`footfall`); none where nothing did. */
  readonly planned?: SwingGoal;
}

/**
 * **A placed step**: a skill's, or the step that ends a walk. `shift`: whether the weight is first
 * shifted onto the other foot (the default): the foot leaves the ground once the body's capture
 * point is over the other sole.
 */
interface PlacedSwing extends SwingOf {
  readonly shift?: boolean;
  readonly capture?: undefined;
  readonly wanted?: undefined;
  readonly transfer?: undefined;
  readonly handover?: undefined;
  readonly lean?: undefined;
  readonly early?: undefined;
}

/**
 * **A step to catch a fall**: it lifts at once, and ends as soon as its sole meets the ground from
 * `LANDS_FROM` of its time. Either way a foot that has not met the ground by its time goes on down
 * past its place's height (`LATE_DESCENT`) until it meets it, or for `LATE_MOST` of its time again.
 */
interface CatchSwing extends SwingOf {
  readonly shift: false;
  readonly early: true;
  readonly capture?: undefined;
  readonly wanted?: undefined;
  readonly transfer?: undefined;
  readonly handover?: undefined;
  readonly lean?: undefined;
}

/** What a walk's step carries besides its swing (`WalkSwing`, `TransferSwing`). */
interface Walked {
  /**
   * Where the capture point is brought by the time the foot lands, world (x, z), m: the pivot the
   * body falls about in the bearing sole is chosen for it.
   */
  readonly capture: readonly [number, number];
  /**
   * Where the step would land had the leg reached the whole of it, world (x, z), m: its landing
   * before `reachableStep` drew it in; `to` where the leg reaches it.
   */
  readonly wanted: readonly [number, number];
  /**
   * How the leg leans from the vertical as the foot lands, rad, ahead and out along the landing's
   * facing (`landingLean`): the foot lands from there on its heel stepping ahead, else as flat as its
   * ankle's range lets it (`landingTurnToRef`).
   */
  readonly lean: readonly [number, number];
  /**
   * A walk's step ends on its time once its sole has met the ground from `LANDS_FROM` of it, so its
   * steps keep their time: a sole that met it rests there at its time, most often with no weight on it yet.
   */
  readonly early?: undefined;
}

/**
 * **A walk's step** from a stand or under way: shifting the weight first or not (`shift`); one from
 * a stand that falls to start (`walkStep`, `StepTuning.fallsToStart`) has a `handover` and no double
 * support: its shift falls about both soles toward it, and the foot lifts on reaching it or once the
 * swing's time has gone.
 */
export interface WalkSwing extends SwingOf, Walked {
  readonly shift: boolean;
  /**
   * A stride's flying step (`flyingStep`): how far its bearing leg reaches behind its hip, m, along the
   * way it goes; it leaves the ground once the body has passed its sole by that (`Swinging.flown`).
   */
  readonly flies?: number;
  /** A flying step's foot's time in the air before its step began, s: its swing began as it took off (`StepState.aloft`). */
  readonly aloft?: number;
  /** A flying step's (`flies`) speed up as its bearing leg leaves the ground, m/s: half its flight's time of gravity. */
  readonly launch?: number;
  /** A flying step's (`flies`) time in the air before it lands, s: its bearing leg leaves this long before the step's time ends. */
  readonly flight?: number;
  readonly handover?: readonly [number, number];
  readonly transfer?: undefined;
}

/**
 * **A walk's step with a double support before the lift** (`transferStep`), `transfer` s: both soles
 * bear, and the foot lifts when it is over, not on the capture point; the plan brings its capture
 * point to `handover` by then.
 */
export interface TransferSwing extends SwingOf, Walked {
  readonly transfer: number;
  /**
   * Where launched (`StepTuning.launch`), the share of the double support and the swing together at
   * which the foot's way goes fastest: its progress begins as the double support does, the foot
   * turning up about its front edge until it lifts (`swingWayToRef`).
   */
  readonly peak?: number;
  readonly handover: readonly [number, number];
  readonly shift?: undefined;
}

/** **A step's swing**, by kind: placed, a catch, a walk's, or a walk's with a double support. */
export type SwingGoal = PlacedSwing | CatchSwing | WalkSwing | TransferSwing;

export interface BalanceReading extends LegsState {
  /**
   * The body's angular momentum about its centre of mass, world, kg m^2/s (`angularMomentumToRef`):
   * what a recovery reads its capture point with (`carriedVelocity`).
   */
  readonly momentum: Vector3;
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
  /** How many steps the balance has taken to catch a push, and to walk. */
  readonly recoveries: number;
  readonly strides: number;
  /** Whose the step under way is (`Whose`): a goal's, or which of balance's own; null, none. */
  readonly whose: Whose | null;
  /**
   * How far its capture point, at the velocity the trunk carries (`carriedVelocity`), lies outside
   * what the feet holding the body hold (`holding`) past the catch's margin and the assist's reach,
   * m, read each step: above 0, where nothing else is under way, a catch is due. Null, a balance with
   * no catch.
   */
  readonly unheld: number | null;
  /**
   * Whether, as it last planned a walk's step, a pace had a step its leg reaches (`reachablePace`):
   * while one does, a walk's step is taken however far its capture point is out, and only where none
   * does is the step a catch. Null, no walk's step planned yet.
   */
  readonly reached: boolean | null;
  /**
   * What the last command asked of the ground and the bearing soles could not give
   * (`shareGroundWrench`): a force, and a moment about the root's centre of mass, world, N and N m.
   * None with no balance, or no sole bearing. The root was asked for the motion that the wrench
   * the soles can give makes, with whatever of this the assist supplies (`Assist`).
   */
  readonly shortfall: { readonly force: Vector3; readonly moment: Vector3 };
  /**
   * Where the swing under way asks its sole's lowest corner to be now (`swingFoot`'s path), world,
   * m: the last it asked where no foot swings.
   */
  readonly swingPath: Vector3;
  /** The acceleration the swing under way asks of its sole (`swingFoot`'s task), world, m/s²: the last it asked where no foot swings. */
  readonly swingAsk: Vector3;
}

/** **Balance's foot as its reading finds it** (`BalanceReading.ends`). */
export interface FootReading extends SoleState {
  /**
   * The ground's wrench the last command's leg torques count on at its sole (`shareGroundWrench`):
   * a force at the place the sole bears (`at`: its middle, or its front edge's when rolled) and a
   * moment about it, world, m, N and N m; zero where the foot does not bear.
   */
  readonly asked: { readonly at: Vector3; readonly force: Vector3; readonly moment: Vector3 };
  /**
   * The ground's impulse up on the sole over the last physics step, N s: its contacts' along up, the force it bore times the
   * step's time. Where `touching` says whether the ground pushed at all, this says by how much: a sole rolling on an edge is
   * pushed in one step and not the next, a millimetre's motion, and bears nothing to speak of in either.
   */
  readonly load: number;
  /**
   * Where its last step was to land and where it was sent instead, world (x, z), if what lay there moved it (`footfall`);
   * none, or null, if it did not.
   */
  readonly moved?: { readonly from: readonly [number, number]; readonly to: readonly [number, number] } | null;
}

/**
 * Where balance is: standing (no step, or its foot landed), shifting its weight before a step, or
 * swinging the step's foot.
 */
export type StepPhase = "stand" | "shift" | "swing";
