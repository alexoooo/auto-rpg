/**
 * The balance's records: what it is made with (`Balance`), what it remembers from one step to the
 * next (`BalanceState`: the step under way, the pace, the planned centre and each foot's memory),
 * what one command works out for the solve of its own step (`BalanceWork`), and the values its
 * functions work in (`BalanceScratch`).
 */
import type { FootReading, BalanceReading, PosedGoal, SwingGoal } from "./goal.ts";
import { Quaternion, Vector3 } from "../../core/math/vector.ts";
import type { AssistReading } from "../../core/bodies/assist.ts";
import type { Limb, LimbTask } from "../bearing.ts";
import type { WholeBodyAsk } from "../solve.ts";
import { makeSwingShiftWork, type SwingShift, type SwingShiftWork } from "../swing-leg.ts";
import { makeSwingBow, type SwingBow } from "../swing-path.ts";
import { resolveBalance, type StepTuning, type ResolvedBalance, type BalanceTuning } from "./tuning.ts";
import { footStatesOf, restWidth, soleRefusal, type FootMemory, type FootState } from "../support.ts";
import { massOf, partsOn, type Parts } from "../../core/bodies/read-motion.ts";
import type { BearingEnd } from "../../core/bodies/spec/body.ts";
import type { ReadBody, ReadContact, ReadSegment } from "../../core/bodies/read-body.ts";
import type { Side } from "../../core/bodies/bilateral.ts";

/**
 * **Whose step is under way**: one a goal asked (`BalanceGoal.swing`), or one of the balance's own:
 * a walk's (`walkStep`, `transferStep`), the one that ends a walk (`settleStep`), a recovery's
 * (`recoveryStep`), or the catch of a weight shift or an asked step pushed (`catchStep`, `RecoveryTuning.asked`), which runs to its landing
 * before any step the goal asks.
 */
export type Whose = "asked" | "walk" | "settle" | "recovery" | "catch";

/**
 * **Standing**: no step under way. `swing` is the last step taken, or dropped, and `whose` it
 * was: the same step asked again is not taken again (`sameSwing`), and the pelvis holds the
 * facing a recovery began with until a step of the walk's follows (`StepState.facing`).
 */
export interface Standing {
  readonly phase: "stand";
  whose: Whose | null;
  readonly swing: SwingGoal | null;
}

/**
 * **Shifting the weight** off the foot that steps, onto the other (`SwingGoal.shift`), or a walk's
 * double support before the lift (`SwingGoal.transfer`).
 */
export interface Shifting {
  readonly phase: "shift";
  whose: Whose;
  readonly swing: SwingGoal;
  /**
   * Whether the pivot the plan falls about has been chosen in the phase under way (`planAcross`):
   * within the horizon of the phase's end it is held.
   */
  pivoted: boolean;
  /** How long the shift has run, s. */
  held: number;
  /** How far the capture point was from what the bearing sole holds at the shift's last command, m; Infinity before its first. */
  off: number;
}

/** **Swinging** the foot to its landing: lifted at the first command of the phase (`swingFoot`). */
export interface Swinging {
  readonly phase: "swing";
  whose: Whose;
  /** The step, re-aimed under way where it is the balance's own (`ownStep`, `aimRecovery`). */
  swing: SwingGoal;
  pivoted: boolean;
  /** Whether the foot has left the ground; its swing's time since then, s. */
  lifted: boolean;
  time: number;
  /** Whether its sole has met the ground from `LANDS_FROM` of its time: the step has landed (`SwingGoal.early`). */
  met: boolean;
  /**
   * Whether it is in flight: the bearer's push has ended and its sole has left the ground too, the
   * foot swinging on to its landing, so no sole bears (`bearerOf`, `flightAims`).
   */
  flown: boolean;
  /**
   * Whether its bearer's sole has borne since it began: it flies only once it has. A landing sole that
   * rebounds off the ground as the step begins has not taken off, and is not folded as one that has.
   */
  bore: boolean;
  /**
   * Whether its launch (`WalkSwing.launch`) has taken off: the plan rising reached the ceiling its
   * bearing leg reaches (`advancePlan`), the leg as long as it lifts the body, and the body flies on.
   */
  launched: boolean;
  /** How long the body's last flight lasted as the foot lifted, s (`PlanState.flew`): kept to its landing (`StepTuning.sinks`). */
  flew: number;
  /** The held sole's middle's aimed height, m, brought down from where it was as it was held (`StepTuning.sinks`); none, before. */
  aim: number | null;
}

/** **A step to take**, and whose it is. */
export interface Taken {
  readonly whose: Whose;
  readonly swing: SwingGoal;
}

/** **The step under way**, by its phase: standing, shifting the weight or swinging the foot. */
export type StepUnderway = Standing | Shifting | Swinging;

/** The step under way's swing where it is the balance's own (`BalanceReading.own`), or null. */
export const ownOf = (underway: StepUnderway): SwingGoal | null =>
  underway.phase !== "stand" && underway.whose !== "asked" ? underway.swing : null;

/** Whether the balance is recovering: its step under way, or the last it took, a recovery's or a catch's. */
export const recovering = (underway: StepUnderway): boolean => underway.whose === "recovery" || underway.whose === "catch";

/**
 * **The step piece's memory**: the step under way, the walk's stride, the facing a recovery holds,
 * and where and how the foot under way left the ground.
 */
export interface StepState {
  underway: StepUnderway;
  /** The foot of the last step of a walk, while it steps on without standing between: from its lift, or its plan with no weight shifted. */
  stride: Side | null;
  /**
   * The walk the balance's step under way is for, if it is a walk's: the pace it was planned at
   * (`reachablePace`), which `pace` goes on from.
   */
  striding: readonly [number, number] | null;
  /**
   * Whether a stride that pushes (`StepTuning.push`) runs: entered from its walk once the body goes past
   * the walk's fastest steady steps (`fastestPace`) and the walk asked does too; each step a flying one
   * (`flyingStep`) until the body has come back under them.
   */
  running: boolean;
  /**
   * The way the pelvis faced as the recovery under way began (`recovering`), rad, as a heading is
   * counted; null with none. The pelvis holds it, and the recovery's steps land facing it.
   */
  facing: number | null;
  /**
   * A flying step's (`WalkSwing.flies`) trailing foot's swing in flight, begun as it took off, before its own step is planned
   * at the other foot's landing: its stride and its time in the air the step under way's. Its step goes on from it
   * (`WalkSwing.aloft`). Null with none.
   */
  aloft: Swinging | null;
  /** The swing leg's reaction on the plan, as the last command of a swing found it (`swingShiftToRef`). */
  readonly shift: SwingShift;
  /**
   * How far a walk's capture point has landed past where its step's plan had it as the foot
   * landed, m, along the walk: a running mean over the last
   * `BalanceTuning.landings` landings, for a step on a quicker beat (`quickerStep`) and on the
   * walk's apart; zero from a stand or a catch. The plan of a step under way takes it.
   */
  readonly landed: { quick: number; beat: number };
  /** Whether the step under way, or last, is a walk's on a quicker beat (`quickerStep`). */
  quick: boolean;
}

/**
 * **The carry piece's memory**: the centre of mass's planned place (x, height over the soles, z) and
 * velocity, since the balance began, and what the ground missed of the force the last command asked
 * of it, N, less what the assist gave (the last solve's shortfall and help): the plan goes on from
 * what the body could get. With it the crouch the walk holds and the feet the last command bore on.
 */
export interface PlanState {
  on: boolean;
  readonly at: Vector3;
  readonly velocity: Vector3;
  readonly missed: Vector3;
  /** The body's rise, m/s, as a flying step's stance last read it leaving its sole (`carryPlan`): its take-off as the rise peaks. */
  rose: number;
  /**
   * A flying stance's spring's rest length, m (`springOf`): the line's from the bearing sole to the plan as its first stance
   * bore, no longer than `RUN_SPRING.length` of the goal's height; null from the plan's start until then.
   */
  rest: number | null;
  /** How long the body has been in the air this flight, s (`Swinging.flown`), and how long its last flight lasted; none, before. */
  aloft: number;
  flew: number;
  /** How far from the centre a flying swing holds its sole to land (`swingFoot`), m: `RUN_SPRING.length` of the goal's height. */
  reach: number;
  /** The force a flying stance's spring asks of its bearing sole (`springOf`), N, world, and that sole's middle; off for any other. */
  readonly push: { on: boolean; readonly force: Vector3; readonly at: Vector3 };
  /**
   * A stand a stride's step brought the body to, or a step from a stand so held (`planAcross`, `STAND_HELD`): whether such a
   * step is under way, and once it stands, whether it holds the place it came to rest at (x, z, world), and for how long it
   * has stood there, s.
   */
  readonly stood: { stepped: boolean; held: boolean; time: number; x: number; z: number };
  /**
   * How far below the goal's height the walk holds the plan, m, so that its legs reach the steps its pace takes (`paceToward`); 0 standing.
   */
  crouch: number;
  /** The feet the last command had bear the body, by name; null if it asked for no balance. */
  bearing: readonly BearingEnd[] | null;
}

/**
 * **What balance remembers**: everything a step writes that a later step, or a reader between
 * steps, reads. It is plain data -- numbers, strings, plain objects, arrays, typed arrays, vectors
 * and turns, and no segment, joint, body or function -- so the whole of balance's memory is this
 * one record: its four pieces' (the step under way, the walk's pace, the planned centre, each
 * foot's), the reading and what the assist was last asked.
 */
export interface BalanceState {
  readonly step: StepState;
  /** The walk's pace, world (x, z), m/s: toward the goal's at the step tuning's acceleration, toward none standing. */
  readonly pace: [number, number];
  readonly plan: PlanState;
  /** Each foot's memory, in the feet's order: `feet[k]` is `Balance.feet[k].memory`. */
  readonly feet: readonly FootMemory[];
  /** What the last reading and command found and asked (`BalanceControl.reading`); its ends' `middle`s are the feet's. */
  readonly reading: { -readonly [K in Exclude<keyof BalanceReading, "ends">]: BalanceReading[K] }
    & { readonly ends: Readonly<Record<BearingEnd, { -readonly [K in keyof FootReading]: FootReading[K] }>> };
  /** What the assist was asked at the last command: the soles' shortfall, within its ceiling; the plan's next `missed` is less it. */
  readonly helped: { readonly force: Vector3; readonly moment: Vector3 };
}

/**
 * **What one command works out** for the whole-body solve of its own step, and no later step reads:
 * the step's length, the pose and step pattern asked, the channels driven, the aims and each leg's task.
 */
export interface BalanceWork {
  /** The length of the step the command was given, s: its aims' gains are exact over it (`damping`). */
  dt: number;
  /** The supported root pose requested this step; null uses the walking planner. */
  pose: PosedGoal["pose"] | null;
  /** The step pattern of the goal commanded (`BalanceGoal.step`), or the balance's own. */
  stepTuning: StepTuning;
  /** The goal's height this command (`BalanceGoal.height`), m, raised at a flying stride's pace (`StepTuning.heightAtPace`); 0, none. */
  height: number;
  /** Each channel the command drove, 1, or 0. */
  owned: Uint8Array;
  /**
   * The torque balance's aims for this step (`command`): the root's angular acceleration and the
   * centre of mass's, and each leg's foot's, its sole's middle's and its spin's; then (`solveBody`) the
   * root's acceleration.
   */
  readonly aim: { on: boolean; readonly spin: Vector3; readonly centre: Vector3; readonly root: Float64Array };
  /**
   * Each foot's leg's task, in the feet's order (`LimbTask`): whether the balance drives the leg, and
   * whether it bears; its sole's point's asked acceleration and its spin's (`command`).
   */
  readonly tasks: readonly LimbTask[];
}

/** **What balance's functions work in**: each value is written by a call before that call reads it. */
interface BalanceScratch {
  readonly path: Vector3;
  readonly along: Vector3;
  readonly sole: Vector3;
  readonly v: Vector3;
  readonly target: Quaternion;
  readonly pelvisSpin: Vector3;
  readonly turn: Vector3;
  readonly p: Vector3;
  readonly hipAt: Vector3;
  readonly ankleAt: Vector3;
  readonly kneeAt: Vector3;
  readonly shank: Quaternion;
  readonly footTurn: Quaternion;
  readonly level: Quaternion;
  readonly whole: Quaternion;
  readonly wholeAxis: Vector3;
  /**
   * A swing foot's turn held within its ankle's range from the shank as it is, its turn relative to
   * the shank, body frame, and an inverse's work (`ankleTurnToRef`).
   */
  readonly ankleHeld: Quaternion;
  readonly ankleRelative: Quaternion;
  readonly ankleInverse: Quaternion;
  /** A swing's way at a time: its share of the way, and its rates per second and per second squared (`swingWayToRef`). */
  readonly progress: Vector3;
  /**
   * A launched foot's edge's axis, the way its heel lies from the edge and along the foot, its spin,
   * and its launch's way (`launchFoot`).
   */
  readonly launch: {
    readonly edge: Vector3;
    readonly heel: Vector3;
    readonly along: Vector3;
    readonly spin: Vector3;
    readonly progress: Vector3;
  };
  /** The body's velocity with what its angular momentum brings it (`carriedVelocity`). */
  readonly carried: Vector3;
  /** That velocity past the walk asked (`pastWalk`). */
  readonly pastWalk: Vector3;
  /** What the swing's reaction works in (`swingShiftToRef`). */
  readonly shiftWork: SwingShiftWork;
  /** The turn a swing asks of its foot now (`swingFoot`). */
  readonly swingTurn: Quaternion;
  /** The swing's path's bow clear of the bearing sole (`swingBowToRef`), and the path's acceleration (`swingPathToRef`). */
  readonly bow: SwingBow;
  readonly accel: Vector3;
}

/**
 * Whether a sole's contact with `other`, null for a fixed collider, may bear it: asked of the ground alone, a sole come down on a body
 * lying was still in the air to the balance, its swing pressing on down and the other foot not let lift.
 */
export type Bears = (other: ReadContact["other"]) => boolean;

/**
 * **Balance's body**, as its pieces are handed it: what the body and the tuning fix when it is made,
 * its assist and its working values (`scratch`). Its legs are the limbs of the whole-body solve
 * (`solve.ts`), which leaves what it finds in the records of balance's memory and work.
 */
export interface BalanceBody {
  readonly built: ReadBody;
  /** What gives the root what the soles miss, within its ceiling (`Assist`); null, nothing does. */
  readonly assist: AssistReading | null;
  readonly tuning: ResolvedBalance;
  /** What a sole stands on where it is pushed from below: anything but its own body. */
  readonly bears: Bears;
  /** The segment the legs hang from. */
  readonly pelvis: ReadSegment;
  /** The parts on the body now and their mass (`partsOn`): a cut part is no longer the balance's. */
  readonly parts: () => Parts;
  /** The feet, left then right. */
  readonly feet: readonly FootState[];
  /** The feet's names (`FootState.name`), in their order. */
  readonly names: readonly BearingEnd[];
  /** Each foot's leg as the solve takes it, in the feet's order: its task is the state's. */
  readonly limbs: readonly Limb[];
  /**
   * The asks as the whole-body solve takes them (`BalanceControl.ask`): the root's acceleration into
   * `state.aim.root`, and `state.helped` and the reading's shortfall.
   */
  readonly ask: WholeBodyAsk;
  /**
   * How far apart the soles' middles stand as the body was built, m: its own balance, which a walk's
   * end returns to (`settleStep`).
   */
  readonly rest: number;
  /**
   * The centre of mass's height over the hip joints' centres as the body was built, m: what a goal's height over the soles leaves the hips.
   */
  readonly rise: number;
  readonly scratch: BalanceScratch;
}

/** **Balance** whole: its body (`BalanceBody`), its memory (`state`) and its command's work (`work`). */
export interface Balance extends BalanceBody {
  readonly state: BalanceState;
  readonly work: BalanceWork;
}

/** What the reading records (`BalanceReading`), as balance writes it. */
export type ReadingRecord = BalanceState["reading"];

export function makeBalance(built: ReadBody, tuning: BalanceTuning, assist: AssistReading | null): Balance {
  const refused = soleRefusal(built.spec);
  if (refused) throw new Error(`${built.spec.model}: the balance ${refused}`);
  const feet = footStatesOf(built);
  const segments = [...built.segments.values()];
  const total = massOf(segments);
  // The rigid bodies' masses and centres, what a carried item adds included, as the goal's height reads them (`standingHeight`).
  const rise = segments.reduce((sum, part) => sum + part.rigid.mass * part.rigid.centre[1], 0) / total
    - feet.reduce((sum, foot) => sum + foot.chain[0]!.spec.centre.value[1], 0) / feet.length;
  const pace: [number, number] = [0, 0];
  const resolved = resolveBalance(tuning);
  const work: BalanceWork = {
    dt: NaN,
    pose: null,
    stepTuning: resolved.step,
    height: 0,
    owned: new Uint8Array(0),
    aim: { on: false, spin: new Vector3(), centre: new Vector3(), root: new Float64Array(6) },
    tasks: feet.map((foot): LimbTask => ({ on: false, bearing: false, linear: new Vector3(), angular: new Vector3(),
      accel: new Float64Array(foot.chain.reduce((count, joint) => count + joint.dofs.length, 0)) })),
  };
  const state: BalanceState = {
    step: {
      underway: { phase: "stand", whose: null, swing: null },
      stride: null,
      striding: null,
      running: false,
      facing: null,
      aloft: null,
      shift: { now: [0, 0], capture: [0, 0], centre: [0, 0] },
      landed: { quick: 0, beat: 0 },
      quick: false,
    },
    pace,
    plan: {
      on: false, at: new Vector3(), velocity: new Vector3(), missed: new Vector3(), crouch: 0, bearing: null, rose: 0, rest: null,
      aloft: 0, flew: 0, reach: 0, push: { on: false, force: new Vector3(), at: new Vector3() },
      stood: { stepped: false, held: false, time: 0, x: 0, z: 0 },
    },
    reading: {
      centre: new Vector3(),
      velocity: new Vector3(),
      momentum: new Vector3(),
      support: new Vector3(),
      place: new Vector3(),
      plan: new Vector3(),
      planVelocity: new Vector3(),
      facing: 0,
      phase: "stand",
      own: null,
      whose: null,
      unheld: null,
      reached: null,
      recoveries: 0,
      strides: 0,
      pace,
      shortfall: { force: new Vector3(), moment: new Vector3() },
      swingPath: new Vector3(),
      swingAsk: new Vector3(),
      swingBow: 0,
      ends: Object.fromEntries(feet.map((foot) => {
        const asked = { at: new Vector3(), force: new Vector3(), moment: new Vector3() };
        return [foot.name, { middle: foot.middle, touching: false, asked, load: 0 }];
      })),
    },
    helped: { force: new Vector3(), moment: new Vector3() },
    feet: feet.map((foot) => foot.memory),
  };
  const limbs = feet.map((foot, f): Limb => ({
    segment: foot.segment, memory: foot.memory, get reach() { return foot.reach; }, task: work.tasks[f]!,
    stem: [], work: { at: new Vector3(), rows: null, ahead: [], toward: null, patch: null, share: 1 },
  }));
  const own = new Set<ReadContact["other"]>([...built.segments.values()].map(({ body }) => body));
  return {
    built, assist, tuning: resolved, bears: (other) => !own.has(other),
    pelvis: feet[0]!.chain[0]!.parent, parts: partsOn(built),
    feet, names: Object.freeze(feet.map((foot) => foot.name)), rest: restWidth(feet), rise, limbs,
    ask: { aim: work.aim, limbs, lever: 0, turn: 0, pitch: { on: false, axis: new Vector3(), centre: new Vector3(), moment: 0, weight: 0 },
      ankle: false, yaw: 1, root: work.aim.root, helped: state.helped, shortfall: state.reading.shortfall,
      asked: feet.map((foot) => state.reading.ends[foot.name]!.asked) },
    state,
    work,
    scratch: {
      path: new Vector3(),
      along: new Vector3(),
      sole: new Vector3(),
      v: new Vector3(),
      target: new Quaternion(),
      pelvisSpin: new Vector3(),
      turn: new Vector3(),
      p: new Vector3(),
      hipAt: new Vector3(),
      ankleAt: new Vector3(),
      kneeAt: new Vector3(),
      shank: new Quaternion(),
      footTurn: new Quaternion(),
      level: new Quaternion(),
      whole: new Quaternion(),
      wholeAxis: new Vector3(),
      ankleHeld: new Quaternion(),
      ankleRelative: new Quaternion(),
      ankleInverse: new Quaternion(),
      progress: new Vector3(),
      launch: { edge: new Vector3(), heel: new Vector3(), along: new Vector3(), spin: new Vector3(), progress: new Vector3() },
      carried: new Vector3(),
      pastWalk: new Vector3(),
      swingTurn: new Quaternion(),
      shiftWork: makeSwingShiftWork(),
      bow: makeSwingBow(),
      accel: new Vector3(),
    },
  };
}

/** Gravity's pull, m/s^2, read from the body's world at each call. */
export const gravityOf = (s: BalanceBody): number => -s.built.physics.gravity[1];
