import { carriedAt } from "../../../core/bodies/spec/body.ts";
import { segmentResource, LEG_RESOURCE, TRUNK_RESOURCE } from "../../framework/action.ts";
import { supportHeight } from "../../../control/support-reference.ts";

import { Vector3 } from "../../../core/math/vector.ts";
import type { Body, BodyView } from "../../../control/body.ts";
import { bodyEffectors, copyFreedoms, type Freedom } from "../../../control/effectors.ts";
import { intoFrameToRef, pointAtToRef, reachWork, solveReach, type ReachWork } from "../../../control/kinematics.ts";
import type { EffectorGoal, MusclePush } from "../../../control/motor.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import { atan2, cos, hypot, sin } from "../../../core/math/real.ts";
import { channelName } from "../../../core/bodies/muscle/driver.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { ReadJoint } from "../../../core/bodies/read-body.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import type {
  ActionClaim, ActionEnding, ActionRequest, Executor, LifecycleUpdate, Readiness, Resource, Strikable, TargetRef,
  TargetResolver,
} from "../../framework/action.ts";
import type { LegsGoal } from "../../framework/skill.ts";
import { outOfWindow } from "../../intent/action-window.ts";
import type { ContactTarget } from "../../../core/bodies/contact-identity.ts";
import { bodiesClear, clearAhead, quietToStrike, strikeWindow, trunksClear } from "./strike-window.ts";
import type { BodySense } from "../../../core/bodies/senses.ts";
import { sensedActionTarget } from "../../framework/action-aim.ts";
import { stepShare, timedPushes, validPush, type TimedPush } from "./timed-push.ts";
import { handConfiguration, closesToStrike } from "../../reach/hand.ts";
import { keepsWalk, steerChannels, steerFeatures, legsAsks, steerPushes, type SteerChannels, type SteerLayout } from "./steer.ts";
import type { StrikingFace } from "./carried-face.ts";
import { act, ask, learnerOf, start, stop, type Learner } from "../../../core/math/learning/learner.ts";
import { legOf } from "../../locomotion/shared/leg.ts";

import { fistOn } from "../../../core/bodies/human/endpoints.ts";
import { carriedFrame } from "../../../core/bodies/build/rigid.ts";
import { faceAligner } from "./face-aligner.ts";
import { type Side, otherSide, SIDES } from "../../../core/bodies/bilateral.ts";
import { moveAim, PREPARE_LIMIT, strikingHand } from "./striking-hand.ts";

/** The turn about up that brings `hand`'s shoulder forward: a turn of a positive angle about up carries a body's right (+x) back (-z). */
const turnSense = (hand: Side): 1 | -1 => hand === "right" ? -1 : 1;

/**
 * **A straight drive's settings.** It is admitted with the body moving no faster than `pace`
 * m/s, facing the target, with it `reach` of the arm's straight length (shoulder to striking point)
 * from the striking shoulder, no more than `band` m further across the ground and no nearer than
 * `CROWDED` (with `closer`, that many m nearer while the two bodies stand clear), or where the two bodies, going on as they do, bring
 * it within that in `meets` s, no more than `facing`
 * rad off the way to it where given, and no more than `aside` m (`band` where unset) to either side of the line it faces
 * (with `squared`, of the line the striking shoulder faces along as the drive carries it, so a
 * target is struck from in front of that shoulder rather than across the body),
 * the target no more than `reach` of the arm above or below the shoulder, nor more than `above` m
 * above it where given, and with `poised` its balance already quiet (`quietToStrike`), so that it never
 * waits to settle while a foe closes (`driveReadiness`: the mind brings the body there), and stands for `settle` s with
 * both feet bearing (no foot swinging in a step), its striking point set on the
 * line from the shoulder to the target `chamber` m from the shoulder (none at 0). Then the hips
 * turn its striking shoulder forward by `hips` rad (the balance's heading, `Claim.steer`), the
 * chest by `turn` rad and the trunk leans `lean` rad (with `rise`, the chest is held risen `rise` rad
 * from upright, its flexion's goal the other way: a blow at a target above the shoulder, the chest
 * not let fold forward under it), and `lead` s later the arm is driven at its
 * contact pose: straight at a point `through` m past the target along the line from the shoulder,
 * the elbow `elbow` s after the rest of the arm, so the upper arm lifts the hand to the line
 * before the forearm opens along it. Each channel is pushed flat out until it is within `brake`
 * rad of its goal, then held there by the posture. The drive ends `follow` s after the hand begins
 * to touch something, or `longest` s after it began; the arm comes back to the guard over
 * `recover` s. With `halts`, it stops a walk at once from its
 * start (`LegsGoal.halt`, `BalanceGoal.halt`): a step not yet lifted is not taken. With `timed`, a
 * channel the striking hand's schedule names is not pushed toward its goal: each of its pushes
 * (`TimedPush`) drives the channel flat out over its own window of the drive. A channel it does
 * not name is pushed toward its goal as above, and the posture beneath is the one above. With `fire`,
 * the arm's drive begins as soon as the fist comes within `fire` of the arm's length of
 * the target, if that is before `lead`: the arm opens at the same distance whatever the range.
 * With `steered`, every decision interval of its layout it reads itself (`steerFeatures`, into its
 * state's `features`) and adds its state's `steer` to the pushes of its trunk and arm
 * (`steerPushes`) and asks the balance with it (`legsAsks`): a turn added to the legs' heading
 * (`LegsGoal.heading`) and a shift of its centre from the support's middle (`LegsGoal.centre`),
 * and keeps a walk under way or halts it in place of `halts` (`keepsWalk`), as its layout lays
 * the steer out (`StraightDriveOptions.layout`); the steer is its trainer's to set, and none
 * at the drive's start. With `deeper`, its window sends a walk under way `deeper` m
 * past its spot toward the target while its blow is live (`Window.through`), so the body travels
 * into the blow. With `inside`, its window keeps the two trunks clear and lets the hands meet
 * (`trunksClear`), so it may be thrown from inside the guards; else every segment of either body
 * (`bodiesClear`). With `guarded`, its throw holds the other hand too (where its throw does:
 * `ThrowMaker`) and holds that hand where the guard covers with it (`Throw.effectors`) through
 * the blow, so neither the trunk's turn nor its lean takes it from the face; else the guard has it.
 * With `tip`, a throw that leaves the legs asks them, from its start to its return's end, to carry its
 * pelvis `tip` rad forward of upright by the hips and its centre `over` m ahead of the soles' middle
 * toward the target (`Throw.carried`).
 */
export interface StraightDrive {
  readonly pace: number;
  readonly reach: number;
  readonly band: number;
  readonly aside?: number;
  readonly closer?: number;
  readonly meets?: number;
  readonly facing?: number;
  readonly squared?: boolean;
  readonly poised?: boolean;
  readonly above?: number;
  readonly settle: number;
  readonly through: number;
  readonly hips: number;
  readonly turn: number;
  readonly lean: number;
  readonly rise?: number;
  readonly chamber: number;
  readonly lead: number;
  readonly elbow: number;
  readonly brake: number;
  readonly follow: number;
  readonly longest: number;
  readonly recover: number;
  readonly halts?: boolean;
  readonly fire?: number;
  readonly deeper?: number;
  readonly inside?: boolean;
  readonly steered?: boolean;
  readonly guarded?: boolean;
  readonly braced?: boolean;
  readonly tip?: number;
  readonly over?: number;
  /** The moving stroke's timing and speeds, where its record sets them (`MOVING_THROW`'s `Stroke`); no other throw reads them. */
  readonly nearer?: number;
  readonly turning?: number;
  readonly turned?: number;
  readonly speed?: number;
  readonly ahead?: number;
  readonly armSpeed?: number;
  readonly trunkSpeed?: number;
  readonly spent?: number;
  readonly timed?: { readonly left: readonly TimedPush[]; readonly right: readonly TimedPush[] };
}

/** The settings every straight drive names; the rest are its options. */
const REQUIRED = [
  "pace", "reach", "band", "settle", "through", "hips", "turn", "lean", "chamber", "lead", "elbow", "brake", "follow", "longest", "recover",
] as const;

/** Every setting a straight drive may name (`StraightDrive`). */
export const STRAIGHT_DRIVE_KEYS: readonly (keyof StraightDrive)[] = Object.freeze([
  ...REQUIRED, "aside", "closer", "meets", "facing", "squared", "poised", "above", "rise", "halts", "fire", "deeper", "inside", "steered",
  "guarded", "tip", "over", "nearer", "turning", "turned", "speed", "ahead", "armSpeed", "trunkSpeed", "braced", "spent", "timed",
]);

/**
 * Whether `settings`, some of a straight drive's, are each valid: finite and not negative but the
 * chamber, the pace, reach, band and drive's length positive, each option of its kind.
 */
export function validStraightDrivePart(settings: Partial<StraightDrive>): boolean {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return false;
  const flag = (value: unknown) => value === undefined || typeof value === "boolean";
  return REQUIRED.every((key) => settings[key] === undefined || Number.isFinite(settings[key]) && (settings[key] >= 0 || key === "chamber"))
    && (["pace", "reach", "band", "longest"] as const).every((key) => settings[key] === undefined || settings[key] > 0)
    && flag(settings.halts) && flag(settings.squared) && flag(settings.poised) && flag(settings.steered) && flag(settings.inside)
    && flag(settings.guarded)
    && flag(settings.braced)
    && (settings.fire === undefined || Number.isFinite(settings.fire) && settings.fire >= 0)
    && (settings.deeper === undefined || Number.isFinite(settings.deeper) && settings.deeper >= 0)
    && (["nearer", "turning", "turned", "spent", "closer", "meets", "facing", "tip", "over"] as const)
      .every((key) => settings[key] === undefined || Number.isFinite(settings[key]) && settings[key] >= 0)
    && (["speed", "ahead", "armSpeed", "trunkSpeed"] as const)
      .every((key) => settings[key] === undefined || Number.isFinite(settings[key]) && settings[key] > 0)
    && (settings.aside === undefined || Number.isFinite(settings.aside) && settings.aside > 0)
    && (settings.above === undefined || Number.isFinite(settings.above))
    && (settings.rise === undefined || Number.isFinite(settings.rise))
    && (settings.timed === undefined
      || HANDS.every((hand) => Array.isArray(settings.timed![hand]) && settings.timed![hand].every(validPush)));
}

/** Whether `settings` are a straight drive's: each it names valid (`validStraightDrivePart`), and every one it must name named. */
export function validStraightDrive(settings: Partial<StraightDrive>): settings is StraightDrive {
  return validStraightDrivePart(settings) && REQUIRED.every((key) => settings[key] !== undefined);
}

/** Why a body of `spec` cannot take `settings`' schedule, or null: a channel it pushes that the body lacks. */
export function timedChannelFault(spec: BodySpec, settings: Pick<StraightDrive, "timed">): string | null {
  const channels = new Set(spec.joints.flatMap((joint) => joint.dofs.map((dof) => `${joint.name} ${dof.positive}`)));
  const missing = settings.timed
    ? HANDS.flatMap((hand) => settings.timed![hand].map((push) => push.channel)).filter((channel) => !channels.has(channel))
    : [];
  return missing.length ? `has no ${missing.join(", ")} to push` : null;
}

/**
 * Whether a body of `spec` can throw a straight drive: a hand effector each side that makes a fist
 * (`fistOn`), below a chest, and a thoracic joint that turns it.
 */
export function straightDriveFits(spec: BodySpec): boolean {
  const hand = (side: Side) =>
    spec.effectors?.some((e) => e.segment === `hand.${side}` && e.base === "upperTrunk" && fistOn(spec, side) === e.segment) ?? false;
  return hand("left") && hand("right") && spec.joints.some((j) => j.name === "thoracic");
}

/** How far behind the striking point a face's second point is set along its facing, m: the lever the arm's solve turns the item by. */
const FACE_LEVER = 0.3;

/** What a hand's straight drive moves: the arm's chain from the root, its free freedoms, the trunk's, and the shoulder. */
interface Limb {
  readonly chain: readonly ReadJoint[];
  /** The arm's freedoms (`solveReach`), each drawn toward the contact pose's preferred angle. */
  readonly free: Freedom[];
  readonly work: ReachWork;
  /** The striking point, body frame, reference pose, and its name. */
  readonly point: Vec3;
  readonly aim: string;
  /**
   * With a face, a point of the hand `FACE_LEVER` m behind the striking point against its facing,
   * body frame, reference pose; null for a fist.
   */
  readonly behind: Vec3 | null;
  /** The chain's joints before the arm's, and the shoulder's centre on the last of their segments. */
  readonly trunk: number;
  readonly shoulder: Vec3;
  /** The shoulder to the striking point with the elbow straight and the wrist on line, m. */
  readonly arm: number;
  /** The chain's joints before the arm's, their channels and their rows of `angles`. */
  readonly trunkChain: readonly ReadJoint[];
  readonly trunkNames: readonly (readonly string[])[];
  readonly trunkAngles: number[][];
  /**
   * The trunk's goals at contact, by channel: the chest's turn and the lean, each the way that
   * brings this shoulder forward, and the chest's rise (`StraightDrive.rise`) the other way.
   */
  readonly goals: readonly TrunkGoal[];
  /** The trunk's turning channels, the chest's and then the waist's, each of those it has; and the elbow's. */
  readonly turns: readonly TrunkTurn[];
  readonly elbow: ReadonlySet<string>;
  /** The angles the solve works in, by chain joint. */
  readonly angles: number[][];
}

/** A trunk freedom's goal at contact: its channel, where it is among the chain's angles (`joint`, `k`), and its angle, rad. */
interface TrunkGoal {
  readonly channel: string;
  readonly joint: number;
  readonly k: number;
  readonly angle: number;
}

/** Where a straight drive is: standing at its stand-off, driven, or coming back. */
type Phase = "settle" | "swing" | "return";

const HANDS: readonly Side[] = SIDES;

const facingWork = new Vector3();
/**
 * The way `foe`'s body faces, world, into `out` (made where null): its upper trunk's forward, the
 * segment's local -z (a standing body's faces its heading), a unit vector; null where no body is
 * seen or it has no upper trunk.
 */
function faceOf(foe: BodySense | null, out: [number, number, number] | null): [number, number, number] | null {
  const trunk = foe?.segments.get("upperTrunk");
  if (!trunk) return null;
  facingWork.set(0, 0, -1).applyRotationQuaternionToRef(trunk.rotation, facingWork);
  const into = out ?? [0, 0, 0];
  into[0] = facingWork.x;
  into[1] = facingWork.y;
  into[2] = facingWork.z;
  return into;
}

/**
 * Where `foe`'s forearms are, world, into `out` (made where null): the left's centre, then the
 * right's; null where no body is seen or it has not both.
 */
function guardOf(foe: BodySense | null, out: number[] | null): number[] | null {
  const left = foe?.segments.get("forearm.left");
  const right = foe?.segments.get("forearm.right");
  if (!left || !right) return null;
  const into = out ?? [0, 0, 0, 0, 0, 0];
  into[0] = left.centre.x;
  into[1] = left.centre.y;
  into[2] = left.centre.z;
  into[3] = right.centre.x;
  into[4] = right.centre.y;
  into[5] = right.centre.z;
  return into;
}

/** What a straight drive's skill gives it beyond its settings (`straightDriveExecutor`). */
export interface StraightDriveOptions {
  /** What the skill is called in its errors and reasons. */
  readonly label: string;
  /** How its steer reads and pushes (`SteerLayout`): its network's inputs and outputs. */
  readonly layout: SteerLayout;
  /**
   * The hands that strike with a carried face (`StrikingFace`), gripped; a hand it names none for is
   * refused. Absent, each hand strikes with its fist.
   */
  readonly faces?: Partial<Record<Side, StrikingFace>>;
  /** Its steer from what it reads, where a network steers it. */
  readonly policy?: (features: readonly number[]) => number[];
  /** How it throws its commit, and what it does with the legs (`Throw`): the drive's own (`DRIVE_THROW`) or its skill's. */
  readonly throws: ThrowMaker;
}

/**
 * **How a straight drive's executor throws** (`StraightDriveOptions.throws`), made for one
 * executor: what it holds as a hand strikes, whether the body is quiet enough to begin its commit,
 * what a touch is its touch, its posture and pushes each step of its commit, when that is over, the
 * channels it leaves alone, and the legs goal it gives. Its window, its preparation and its return
 * are the drive's (`straightDriveExecutor`), which is its one caller and calls it in this order:
 * `quiet` each step it prepares, and `begin` once as its commit begins; `touches`, `waits` and then
 * `ending` each step of its commit; and `drive` (in its commit), `effectors` and `legs` each time it
 * commands.
 */
export interface Throw {
  /** Its memory (`src/core/state.ts`): what it keeps through one commit. */
  readonly state: object;
  /** What it holds as each hand strikes: the hand, the trunk, and the legs where it stands on them. */
  readonly holds: Readonly<Record<Side, readonly Resource[]>>;
  /** The channels it asks nothing of as each hand strikes, of its posture and its pushes. */
  readonly leaves: Readonly<Record<Side, ReadonlySet<string>>>;
  /** Whether `view`'s body is quiet enough to begin its commit, once its `settle` s have passed. */
  quiet(view: BodyView): boolean;
  /** Its commit begun: what it keeps through one commit set anew. */
  begin(): void;
  /** Whether a touch of the striking hand on `met` is its touch: what its commit's `touched` counts from. */
  touches(met: ContactTarget | undefined): boolean;
  /** Whether its commit still holds the arm it is to throw: its stage is `wait`, and `swing` once thrown. */
  waits(): boolean;
  /** How its commit has ended, `since` s in and touched `touched` s ago (null before); null while it goes on. */
  ending(since: number, touched: number | null): ActionEnding | null;
  /** Its posture as `hand` throws, `since` s into its commit and touched `touched` s ago (null before), its pushes added to `pushes`. */
  drive(view: BodyView, hand: Side, since: number, touched: number | null, pushes: MusclePush[]): Pose;
  /**
   * The goals it gives the other hands it holds as `hand` strikes (`ActionClaim.effectors`), by
   * segment, in every phase: each such hand held at its goal, its arm's posture none of the
   * throw's. Null where it gives none: those hands at the throw's posture.
   */
  effectors(view: BodyView, hand: Side): Readonly<Record<string, EffectorGoal>> | null;
  /**
   * Its legs goal as `hand` strikes in `phase`, its body `lower` m below its support's height, the
   * legs heading `heading`; null where it leaves the legs to whatever walks them.
   */
  legs(view: BodyView, hand: Side, phase: "prepare" | "commit" | "release", lower: number, heading: number): LegsGoal | null;
  /**
   * Where it leaves the legs, how it asks them to carry its body toward `face`, rad, in every phase
   * (`ActionClaim.carried`); null, as they do.
   */
  carried(view: BodyView, face: number): ActionClaim["carried"] | null;
}

/** **A throw made for one executor** (`Throw`), of its body, its guard, its technique (`StraightTechnique`) and its settings. */
export type ThrowMaker = (made: {
  readonly body: Body;
  readonly guard: Pose;
  readonly technique: StraightTechnique;
  readonly settings: StraightDrive;
}) => Throw;

/** What a reach finds (`StraightTechnique`'s `reach`): what a throw of a skill's own solves its arm by. */
export interface StrokeReach {
  /**
   * The shoulder to the target, m; how far along that line the striking point stands, m; the arm straight, shoulder to striking point, m.
   */
  readonly apart: number;
  readonly along: number;
  readonly arm: number;
  /**
   * The trunk's contact goals: the chest's turn and the lean that bring the shoulder forward, and
   * the chest's rise where it has one (`StraightDrive.turn`, `lean`, `rise`).
   */
  readonly trunk: readonly Goal[];
  /** The trunk's turning channels, the chest's and then the waist's, of those it has; and the elbow's, among the arm's. */
  readonly turns: readonly TrunkTurn[];
  readonly elbow: ReadonlySet<string>;
  /** The arm's angles the reach asks. */
  readonly pose: readonly Goal[];
}

/** A turning channel of the trunk's and how far it goes each way, rad. */
export interface TrunkTurn {
  readonly channel: string;
  readonly min: number;
  readonly max: number;
}

/** A channel and the angle it is driven to, rad. */
export interface Goal {
  readonly channel: string;
  readonly angle: number
}

/**
 * What `hand`'s straight drive moves on the body `built` (`Limb`): its arm's chain and freedoms,
 * its striking point (the `face`'s where it strikes with one, else the hand's own), and the
 * trunk's goals at contact that `settings` name (`turn`, `lean`, `rise`). A hand that has no such
 * point, and a face on a hand that holds nothing, are defects.
 */
function limbOf(built: Body["built"], hand: Side, settings: StraightDrive, face: StrikingFace | undefined): Limb {
  const spec = built.spec;
  const effector = bodyEffectors(built).find((e) => e.segment.spec.name === `hand.${hand}`)!;
  const chain = effector.chain;
  const trunk = effector.free[0]!.joint;
  const aim = face?.point ?? effector.model.point;
  const point = effector.points.get(aim);
  if (!point) throw new Error(`${spec.model}'s ${hand} hand has no point ${aim} to strike with`);
  const carried = face ? carriedAt(spec, `hand.${hand}`) : undefined;
  if (face && !carried) throw new Error(`${spec.model}'s ${hand} hand holds nothing to strike with`);
  // The face's facing in the body frame, reference pose, and the point behind the striking point against it.
  let behind: Vec3 | null = null;
  if (carried && face) {
    const frame = carriedFrame(carried);
    const f = face.facing;
    const way = [0, 1, 2].map((k) => frame.x[k]! * f[0] + frame.y[k]! * f[1] + frame.z[k]! * f[2]);
    const length = hypot(way[0]!, way[1]!, way[2]!);
    behind = [point[0] - way[0]! / length * FACE_LEVER, point[1] - way[1]! / length * FACE_LEVER, point[2] - way[2]! / length * FACE_LEVER];
  }
  const angles = chain.map((joint) => joint.dofs.map(() => 0));
  const shoulder = chain[trunk]!.spec.centre.value;
  const trunkChain = chain.slice(0, trunk);
  // The trunk's rows of `angles`: the same rows, so a write to either is read through both.
  const trunkAngles = angles.slice(0, trunk);
  const at = new Vector3();
  const before = new Vector3();
  /** The trunk's freedom of `joint` whose channel `pattern` matches, by its chain joint and its place there; null where it has none. */
  const freedomOf = (joint: string, pattern: RegExp): { readonly j: number; readonly k: number } | null => {
    const j = chain.findIndex((c) => c.spec.name === joint);
    if (j < 0 || j >= trunk) return null;
    const k = chain[j]!.dofs.findIndex((_, i) => pattern.test(channelName(chain[j]!, i)));
    return k < 0 ? null : { j, k };
  };
  // Each trunk freedom named, signed by which way of it carries the shoulder forward (+z) from the reference pose.
  const goals: TrunkGoal[] = [];
  const goal = (joint: string, pattern: RegExp, amount: number): void => {
    const found = freedomOf(joint, pattern);
    if (!found) return;
    const { j, k } = found;
    const dof = chain[j]!.dofs[k]!.spec;
    pointAtToRef(trunkChain, trunkAngles, shoulder, before);
    angles[j]![k] = 0.1;
    pointAtToRef(trunkChain, trunkAngles, shoulder, at);
    angles[j]![k] = 0;
    const angle = (at.z > before.z ? 1 : -1) * amount;
    goals.push({ channel: channelName(chain[j]!, k), joint: j, k, angle: Math.max(dof.min.value, Math.min(dof.max.value, angle)) });
  };
  goal("thoracic", /rotation/, settings.turn);
  goal("lumbar", /^lumbar flexion$/, settings.lean);
  if (settings.rise !== undefined) goal("thoracic", /^thoracic flexion$/, -settings.rise);
  const turns = ["thoracic", "lumbar"].flatMap((joint) => {
    const found = freedomOf(joint, /rotation/);
    if (!found) return [];
    const { min, max } = chain[found.j]!.dofs[found.k]!.spec;
    return [{ channel: channelName(chain[found.j]!, found.k), min: min.value, max: max.value }];
  });
  const elbow: ReadonlySet<string> = new Set(effector.free.filter((f) => /^elbow/.test(f.name)).map((f) => f.name));
  // The arm's length is read with the elbow at its least and every other freedom of the arm at the reference pose.
  for (const f of effector.free) if (elbow.has(f.name)) angles[f.joint]![f.k] = f.min;
  pointAtToRef(chain, angles, point, at);
  for (const f of effector.free) angles[f.joint]![f.k] = 0;
  const arm = hypot(at.x - shoulder[0], at.y - shoulder[1], at.z - shoulder[2]);
  const trunkNames = trunkChain.map((joint) => joint.dofs.map((_, k) => channelName(joint, k)));
  return { chain, free: copyFreedoms(effector.free), work: reachWork(effector.free.length), point, aim, behind, trunk, shoulder, arm,
    goals, turns, elbow, angles, trunkChain, trunkNames, trunkAngles };
}

/** **What a straight drive remembers from step to step** (`StraightTechnique.state`). */
interface DriveMotion {
  hand: Side | null;
  phase: Phase | null;
  /**
   * What it last saw of its target as it aimed: the way the target's body faces, world, null
   * where none was seen (`faceOf`); and where its forearms are (`guardOf`). A commit that no
   * longer aims steers on by what it last saw.
   */
  seen: { facing: [number, number, number] | null; guard: number[] | null };
  /**
   * Where it aims, world, the last target asked, and how fast that moved over the last step, m/s
   * (`aimAt`); the way it faces as the drive began.
   */
  target: [number, number, number];
  aimed: [number, number, number];
  face: number;
  /**
   * Seconds stood at the stand-off on both feet; when the drive began, when its hand began to
   * touch, whether it touched last step, and when it came back.
   */
  stood: number;
  began: number;
  touched: number | null;
  touching: boolean;
  ended: number;
  now: number;
  headY: number;
  /** The last solve's shoulder to target, m, and how far along that line the striking point stood (`solve`). */
  apart: number;
  along: number;
  /** When the arm's drive began, s into the drive that began at `firedFor`, where `fire` began it before `lead`. */
  fired: number | null;
  firedFor: number;
  /** The control step's length, s, as the last update had it: what a push covers of it. */
  step: number;
  /**
   * With `steered`: its learner (`Learner`), running through the drive: what the drive last read
   * of itself (`steerFeatures`) every `layout.interval` s, and the steer it adds (`steerPushes`).
   */
  learner: Learner;
  still: number;
  thrown: { left: number; right: number };
  /**
   * Each shoulder at contact from the head as the last step left it, across, up and forward, m:
   * the shoulder from the pelvis with the trunk at its contact goals and the hips turned, the
   * pelvis upright over the centre of mass and facing the legs' heading (its own where the read
   * is given none), as it stands at contact; so neither where the pelvis points nor how far it
   * trails the centre of mass as the body walks moves it.
   */
  shoulders: { left: [number, number, number]; right: [number, number, number] };
}

/**
 * **A straight drive's technique**: a hand's blow thrown with the arm lined up behind its striking
 * point, so that it meets its target with the arm's mass behind it rather than an elbow giving way.
 * It is what a throw (`Throw`) drives, reaches and steers by. Admitted with the target `reach`
 * from the head, facing it (`driveReadiness`), it stands there `settle` s with both feet bearing,
 * its striking point on the line (its chamber): balance shifting its weight for a step still
 * bears on both, and so counts while the body moves no faster than a shift's pace
 * (`quietToStrike`), since waiting for the step to land costs it blows. Then it turns the hips
 * and the chest and leans the trunk to bring the striking shoulder forward, and drives the arm,
 * `lead` s behind, at its contact pose, solved each step for where the target is (`solveReach`):
 * the striking point on the line from the shoulder, `through` m past the target, with the elbow
 * straight and the wrist on the line where the reach leaves them free. Each channel is pushed flat out toward its goal
 * and held once near it (`StraightDrive.brake`). After the drive it brings the arm back to the
 * guard and stands. An attack given up before the drive is dropped; a drive begun is thrown to its
 * end. It has the legs from its stand to its return, and the hand is closed throughout.
 */
export class StraightTechnique {
  /** Its memory (`DriveMotion`). */
  readonly state: DriveMotion;
  /** The turn about up that brings each hand's shoulder forward (`turnSense`). */
  readonly sense: Readonly<Record<Side, 1 | -1>>;
  /** Each hand's steer as the layout lays it out on this body (`steerChannels`). */
  readonly steeredChannels: Readonly<Record<Side, SteerChannels>>;
  private readonly body: Body;
  private readonly guard: Pose;
  private readonly settings: StraightDrive;
  /** Its steer from what it reads, where a network steers it (`StraightDriveOptions.policy`). */
  private readonly policy: StraightDriveOptions["policy"];
  /** What each hand's drive moves (`Limb`). The angles in it are work: each solve writes them before it reads them. */
  private readonly limbs: Readonly<Record<Side, Limb>>;
  /** The channels each hand's schedule names, which are pushed only on it. */
  private readonly scheduled: Readonly<Record<Side, ReadonlySet<string>>>;
  /**
   * The target in the body frame, as the last solve left it. It is one step's own reading: a steer
   * reads it in the step its solve wrote it, so dropping it changes no result.
   */
  private readonly target = new Vector3();
  // Work vectors. Each is written before it is read within one call.
  private readonly shoulder = new Vector3();
  private readonly head = new Vector3();
  private readonly apart = new Vector3();
  private readonly struckAt = new Vector3();
  private readonly forward = new Vector3();

  /** A technique on `body` that returns to `guard`, with `settings`, as its skill names it. A body that does not fit is a defect. */
  constructor(body: Body, guard: Pose, settings: StraightDrive, { label, layout, faces, policy }: StraightDriveOptions) {
    const spec = body.built.spec;
    if (!straightDriveFits(spec)) throw new Error(`${spec.model} cannot throw the ${label}`);
    this.body = body;
    this.guard = guard;
    this.settings = settings;
    this.policy = policy;
    this.sense = { left: turnSense("left"), right: turnSense("right") };
    this.limbs = { left: limbOf(body.built, "left", settings, faces?.left), right: limbOf(body.built, "right", settings, faces?.right) };
    const leg = legOf(spec);
    this.steeredChannels = { left: steerChannels("left", leg, layout), right: steerChannels("right", leg, layout) };
    this.scheduled = {
      left: new Set((settings.timed?.left ?? []).map((p) => p.channel)),
      right: new Set((settings.timed?.right ?? []).map((p) => p.channel)),
    };
    // Its learner waits on a trainer only where it steers (`StraightDrive.steered`) with no network of its own.
    const trained = settings.steered !== true || policy !== undefined;
    this.state = {
      hand: null, phase: null,
      seen: { facing: null, guard: null },
      target: [0, 0, 0], aimed: [0, 0, 0], face: 0,
      stood: 0, began: 0, touched: null, touching: false, ended: 0, now: 0, headY: 0,
      apart: 0, along: 0,
      fired: null, firedFor: -1,
      step: 0,
      learner: learnerOf(layout.inputs.length, layout.interval, { running: false, trained }),
      still: 0, thrown: { left: 0, right: 0 },
      shoulders: { left: [0, 0, 0], right: [0, 0, 0] },
    };
  }

  /**
   * How far across the ground the head stands from a target `up` m above it, facing it, for the
   * target to be `reach` of the arm from the `hand`'s shoulder as the drive carries it forward.
   */
  standOff(hand: Side, up: number): number {
    const [across, high, ahead] = this.state.shoulders[hand];
    const length = this.settings.reach * this.limbs[hand].arm;
    const rise = up - high;
    const ground = Math.sqrt(Math.max(0, length * length - rise * rise));
    return Math.max(0, ahead + Math.sqrt(Math.max(0, ground * ground - across * across)));
  }

  /**
   * Whether a target `up` m above the head is in the height band of `hand`'s arm: no more than
   * `reach` of the arm above or below the shoulder, nor more than `above` m above it where set.
   */
  heightFits(hand: Side, up: number): boolean {
    const settings = this.settings;
    const over = up - this.state.shoulders[hand][1];
    return Math.abs(over) <= settings.reach * this.limbs[hand].arm && (settings.above === undefined || over <= settings.above);
  }

  /** The motion is over: it has no hand and no phase, and its learner asks nothing more. */
  end(): void {
    const state = this.state;
    state.hand = null;
    state.phase = null;
    state.touched = null;
    state.stood = 0;
    state.still = 0;
    stop(state.learner);
  }

  /** The motion enters `phase`: its learner runs through a steered swing alone. */
  enter(phase: Phase): void {
    this.state.phase = phase;
    if (this.settings.steered === true && phase === "swing") start(this.state.learner);
    else stop(this.state.learner);
  }

  /** Aims at `at`, world, and reads how fast the target moved over the `dt` s since it last aimed (`moveAim`). */
  aimAt(at: readonly number[], dt: number): void {
    moveAim(this.state.target, this.state.aimed, at, dt);
  }

  /**
   * Reads where each shoulder stands at contact from the head (`DriveMotion.shoulders`), and the
   * head's height, with the legs heading `heading` (the way the root faces where none is given).
   * It runs every step, with a drive under way or not.
   */
  read(view: BodyView, heading?: number): void {
    const state = this.state;
    const head = this.head;
    const shoulder = this.shoulder;
    const hips = this.settings.hips;
    // The head from the centre of mass, across and forward of the way the legs head, and up from the pelvis.
    const r = view.root;
    const centre = view.legs.centre;
    const h = heading ?? this.facingOf(r);
    const c = cos(h);
    const sn = sin(h);
    const dx = view.head.x - centre.x;
    const dz = view.head.z - centre.z;
    head.set(dx * c - dz * sn, view.head.y - r.position.y, dx * sn + dz * c);
    state.headY = view.head.y;
    for (const side of HANDS) {
      const limb = this.limbs[side];
      const { trunkChain, trunkNames, trunkAngles } = limb;
      for (let j = 0; j < trunkChain.length; j++) {
        const names = trunkNames[j]!;
        const row = trunkAngles[j]!;
        for (let k = 0; k < names.length; k++) row[k] = view.angles[names[k]!] ?? 0;
      }
      for (const g of limb.goals) trunkAngles[g.joint]![g.k] = g.angle;
      pointAtToRef(trunkChain, trunkAngles, limb.shoulder, shoulder);
      // The hips' turn swings the shoulder forward about up through the root.
      const toward = shoulder.x < 0 ? -1 : 1;
      const x = shoulder.x * cos(hips) - toward * shoulder.z * sin(hips);
      const z = toward * shoulder.x * sin(hips) + shoulder.z * cos(hips);
      const into = state.shoulders[side];
      into[0] = x - head.x;
      into[1] = shoulder.y - head.y;
      into[2] = z - head.z;
    }
  }

  /** The guard with `hand`'s arm set on the line to the target, `chamber` m from the shoulder. Null with no chamber: the guard itself. */
  chamber(view: BodyView, hand: Side): Pose | null {
    const settings = this.settings;
    if (settings.chamber === 0) return null;
    const limb = this.limbs[hand];
    const posture: Record<string, number> = { ...this.guard };
    this.solve(view, hand, { trunk: "standing", out: () => settings.chamber, elbow: this.guard[`elbow.${hand} flexion`] ?? null });
    for (const f of limb.free) posture[f.name] = limb.angles[f.joint]![f.k]!;
    return posture;
  }

  /**
   * The posture of `hand`'s drive `since` s old, its pushes added to `pushes`: the trunk's goals
   * from its start; from `lead` (or as `fire` begins it) the arm's contact pose, the striking
   * point `through` m past the target on the line from the shoulder, the elbow straight and the
   * wrist on the line, the elbow from `elbow` s later; and its steer where it is `steered`.
   */
  drive(view: BodyView, hand: Side, since: number, pushes: MusclePush[]): Pose {
    const state = this.state;
    const settings = this.settings;
    const limb = this.limbs[hand];
    const scheduled = this.scheduled[hand];
    const posture: Record<string, number> = { ...(this.chamber(view, hand) ?? this.guard) };
    const step = state.step;
    this.solve(view, hand, { trunk: "turned", out: (apart) => apart + settings.through, elbow: null });
    /** The share of this control step, from `since` for `step` s, that falls from `from` on; with no step, whether `since` does. */
    const shareFrom = (from: number): number => stepShare(since, step, from, Infinity);
    /** `channel` is asked `goal`. The posture holds it there. From further than the brake, a push at `part` of full level drives it. */
    const push = (channel: string, goal: number, part: number): void => {
      const error = goal - (view.angles[channel] ?? 0);
      if (!scheduled.has(channel) && Math.abs(error) > settings.brake) pushes.push({ channel, sense: error > 0 ? 1 : -1, level: part });
      posture[channel] = goal;
    };
    if (settings.timed) timedPushes(settings.timed[hand], since, step, pushes);
    for (const g of limb.goals) push(g.channel, g.angle, 1);
    if (state.firedFor !== state.began) {
      state.firedFor = state.began;
      state.fired = null;
    }
    if (settings.fire !== undefined && state.fired === null && since < settings.lead) {
      const fist = view.pointMotion[fistOn(this.body.built.spec, hand)!]!.knuckles!.position;
      const dx = state.target[0] - fist.x;
      const dy = state.target[1] - fist.y;
      const dz = state.target[2] - fist.z;
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) <= settings.fire * limb.arm) state.fired = since;
    }
    const armFrom = state.fired ?? settings.lead;
    if (shareFrom(armFrom) > 0) {
      for (const f of limb.free) {
        const part = shareFrom(limb.elbow.has(f.name) ? armFrom + settings.elbow : armFrom);
        if (part > 0) push(f.name, limb.angles[f.joint]![f.k]!, part);
      }
    }
    if (settings.steered) this.steer(view, hand, since, pushes);
    return posture;
  }

  /**
   * The learned steer of `hand`'s drive `since` s old added to `pushes` (`steerPushes`): every
   * decision interval it reads the drive (`steerFeatures`), the target where the last solve left
   * it in the body frame. A throw of a skill's own (`Throw`) may be steered alike, after it.
   */
  steer(view: BodyView, hand: Side, since: number, pushes: MusclePush[]): void {
    const state = this.state;
    const limb = this.limbs[hand];
    const learner = state.learner;
    const outputs = act(learner, this.policy);
    if (ask(learner, state.step)) {
      // The shoulder where the trunk stands, against the target the solve left in the body frame.
      const { chain, angles, trunk } = limb;
      const apart = this.apart;
      const target = this.target;
      for (let j = 0; j < trunk; j++) chain[j]!.dofs.forEach((_, k) => { angles[j]![k] = view.angles[channelName(chain[j]!, k)] ?? 0; });
      pointAtToRef(limb.trunkChain, angles, limb.shoulder, apart);
      steerFeatures({ body: this.body, view, hand, channels: this.steeredChannels[hand], since,
        fromShoulder: apart.set(target.x - apart.x, target.y - apart.y, target.z - apart.z),
        target: state.target, aimed: state.aimed, touching: (view.effectors[`hand.${hand}`]?.feedback?.impulse ?? 0) > 0, arm: limb.arm,
        strike: limb.behind ? this.struck(view, hand, limb) : null, facing: state.seen.facing, guard: state.seen.guard }, learner.inputs);
    }
    steerPushes(pushes, this.steeredChannels[hand], outputs);
  }

  /**
   * The pose of `hand`'s arm that puts its striking point `out(apart, along)` m from the shoulder
   * on the line to the target (`apart` m from it, the striking point now `along` m along it), the
   * elbow drawn straight and the wrist onto the line, with the `trunk` as it stands or at its
   * contact goals where `turned` (`StrokeReach`).
   */
  reach(view: BodyView, hand: Side, { out, trunk }: {
    readonly out: (apart: number, along: number) => number; readonly trunk: TrunkAt;
  }): StrokeReach {
    const limb = this.limbs[hand];
    this.solve(view, hand, { trunk, out, elbow: null });
    const goals = limb.goals.map((g) => ({ channel: g.channel, angle: g.angle }));
    const pose = limb.free.map((f) => ({ channel: f.name, angle: limb.angles[f.joint]![f.k]! }));
    return { apart: this.state.apart, along: this.state.along, arm: limb.arm, trunk: goals, turns: limb.turns, elbow: limb.elbow, pose };
  }

  /**
   * The angles of `hand`'s arm that put its striking point `out` m from the shoulder on the line
   * to the target, into the limb's `angles`: the `trunk` as it stands, or at its contact goals
   * where `turned`; the elbow drawn toward `elbow`, a fist's wrist toward the line, the shoulder
   * and a carried face's wrist toward where they are, a carried face's arm from its guard.
   */
  private solve(view: BodyView, hand: Side, { trunk, out, elbow }: {
    readonly trunk: TrunkAt; readonly out: (apart: number, along: number) => number; readonly elbow: number | null;
  }): void {
    const limb = this.limbs[hand];
    const { chain, angles, free, goals } = limb;
    const state = this.state;
    const target = this.target;
    const shoulder = this.shoulder;
    chain.forEach((joint, j) => joint.dofs.forEach((_, k) => { angles[j]![k] = view.angles[channelName(joint, k)] ?? 0; }));
    if (trunk === "turned") for (const g of goals) angles[g.joint]![g.k] = g.angle;
    // A carried face's arm is solved from the guard, wherever a chamber drew it: one contact pose, not the one nearest a drawn-back arm.
    if (limb.behind) for (const f of free) angles[f.joint]![f.k] = this.guard[f.name] ?? angles[f.joint]![f.k]!;
    intoFrameToRef(view.root, state.target, target);
    pointAtToRef(limb.trunkChain, limb.trunkAngles, limb.shoulder, shoulder);
    const dx = target.x - shoulder.x;
    const dy = target.y - shoulder.y;
    const dz = target.z - shoulder.z;
    const apart = hypot(dx, dy, dz) || 1;
    // How far along the line from the shoulder the striking point is as the body stands, m.
    const p = view.effectors[`hand.${hand}`]?.points[limb.aim];
    const along = p ? ((p.x - shoulder.x) * dx + (p.y - shoulder.y) * dy + (p.z - shoulder.z) * dz) / apart : 0;
    state.apart = apart;
    state.along = along;
    const reach = out(apart, along) / apart;
    for (const f of free) {
      f.preferred = limb.elbow.has(f.name) ? elbow ?? f.min : /^wrist/.test(f.name) && !limb.behind ? 0 : angles[f.joint]![f.k]!;
    }
    const tx = shoulder.x + dx * reach;
    const ty = shoulder.y + dy * reach;
    const tz = shoulder.z + dz * reach;
    const back = FACE_LEVER / apart;
    solveReach(chain, angles, free, limb.behind
      ? [{ point: limb.point, target: [tx, ty, tz] }, { point: limb.behind, target: [tx - dx * back, ty - dy * back, tz - dz * back] }]
      : [{ point: limb.point, target: [tx, ty, tz] }], undefined, limb.work);
  }

  /** Where a carried face's striking point is, world, as `view` has it. */
  private struck(view: BodyView, hand: Side, limb: Limb): Vector3 {
    const point = view.effectors[`hand.${hand}`]!.points[limb.aim]!;
    return point.applyRotationQuaternionToRef(view.root.rotation, this.struckAt).addInPlace(view.root.position);
  }

  /** The way `frame`'s forward (+z, the reference pose's) faces about up, rad, as a heading is counted. */
  private facingOf(frame: BodyView["root"]): number {
    this.forward.set(0, 0, 1).applyRotationQuaternionToRef(frame.rotation, this.forward);
    return atan2(this.forward.x, this.forward.z);
  }
}

/** Where a straight drive's arm is solved with the trunk: as it stands, or turned to its contact goals. */
export type TrunkAt = "standing" | "turned";

/** Nothing left alone. */
const NONE: ReadonlySet<string> = new Set();

/**
 * **The drive's own throw** (`Throw`): it holds its hand, the trunk and the legs and stands on
 * them; begins once the balance is quiet (`quietToStrike`); drives its technique's drive (`drive`:
 * its schedule, its brake and its steer) until `follow` s after its first touch or `longest` s; and
 * asks the legs to stand at its height, halted where its settings or its steer say, the hips
 * turned and the weight shifted as its steer asks (`legsAsks`, `keepsWalk`).
 */
export const DRIVE_THROW: ThrowMaker = ({ technique, settings }) => {
  const motion = technique.state;
  return {
    state: {},
    holds: {
      left: [segmentResource("hand.left"), TRUNK_RESOURCE, LEG_RESOURCE],
      right: [segmentResource("hand.right"), TRUNK_RESOURCE, LEG_RESOURCE],
    },
    leaves: { left: NONE, right: NONE },
    quiet: quietToStrike,
    begin() {},
    touches: () => true,
    waits: () => false,
    drive: (view, hand, since, _touched, pushes) => technique.drive(view, hand, since, pushes),
    ending: (since, touched) => touched !== null && touched >= settings.follow || since >= settings.longest ? { kind: "completed" } : null,
    effectors: () => null,
    carried: () => null,
    legs(view, hand, phase, lower, heading) {
      const sense = technique.sense[hand];
      const shift: [number, number] = [0, 0];
      const turn = phase === "commit" ? legsAsks(technique.steeredChannels[hand], motion.learner.outputs, motion.face, sense, shift) : 0;
      // The hips turned from the legs' heading, and the weight moved from the middle of the soles the balance stands on.
      const steer = phase === "commit" ? sense * settings.hips + turn : 0;
      const support = view.legs.support;
      // A walk under way kept where the steer keeps it (`keepsWalk`), else stood, and halted where the steer or `halts` says.
      const keeps = phase === "commit" ? keepsWalk(technique.steeredChannels[hand], motion.learner.outputs) : null;
      return {
        ...(keeps ? {} : { walk: null }),
        face: motion.face,
        ...((keeps === null ? settings.halts : !keeps) ? { halt: true } : {}),
        height: supportHeight(view) - lower,
        ...(steer ? { heading: heading + steer } : {}),
        ...(shift[0] === 0 && shift[1] === 0 ? {} : { centre: [support.x + shift[0], support.z + shift[1]] as const }),
      };
    },
  };
};

/**
 * Whether `hand`'s straight drive at `at` (`technique`'s, with `settings`) can be thrown from where
 * the body stands, facing `heading`: blocked out of the arm's height band; else ready within its
 * window, its stand-off on the ground from the target, or the window to walk to; the window on the
 * body `on` names, where the target is on one, that body `foe` as it is sensed.
 */
function driveReadiness(
  view: BodyView,
  technique: StraightTechnique,
  settings: StraightDrive,
  hand: Side,
  at: Vec3,
  heading: number,
  clear: number,
  foe: BodySense | null,
  on: string | undefined,
): Readiness {
  const reach = technique.standOff(hand, at[1] - view.head.y);
  if (!technique.heightFits(hand, at[1] - view.head.y)) return { kind: "blocked", reason: "target is outside the arm's height band" };
  return strikeWindow(view, at, heading, {
    standOff: reach,
    band: settings.band,
    aside: settings.aside ?? settings.band,
    ...(settings.closer === undefined ? {} : { closer: settings.closer }),
    ...(settings.facing === undefined ? {} : { facing: settings.facing }),
    across: settings.squared ? technique.state.shoulders[hand][0] : 0,
    pace: settings.pace,
    poised: settings.poised === true,
    clear,
    ...(on === undefined ? {} : { on }),
    ...(settings.deeper ? { through: settings.deeper } : {}),
    ...(settings.meets && foe ? { comes: comesIn(settings.meets, view, foe) } : {}),
  });
}

/** How far `foe` goes over the ground from `view`'s body in `seconds`, each going on as it does, m. */
const comesIn = (seconds: number, view: BodyView, foe: BodySense): readonly [number, number] =>
  [(foe.velocity.x - view.legs.velocity.x) * seconds, (foe.velocity.z - view.legs.velocity.z) * seconds];

/**
 * **A straight drive's executor**, the straight punch's and the sword thrust's: an instance owns
 * settling, its committed drive and its bounded guard return. Its skill gives it what it is
 * called, its steer's layout and the network that steers it, the faces its hands strike with,
 * and how it throws (`StraightDriveOptions`, `Throw`). With a carried face, from its chamber
 * through its drive, the wrist turns the face onto the line from it to the target, facing first
 * (`faceAligner`), and the schedule's and the solve's pushes leave the wrist to it.
 */
export function straightDriveExecutor(body: Body, guard: Pose, actions: readonly string[], settings: StraightDrive,
  resolve: TargetResolver, options: StraightDriveOptions): Executor {
  const { label, faces } = options;
  if (!validStraightDrive(settings)) throw new Error(`invalid ${label} settings`);
  const technique = new StraightTechnique(body, guard, settings, options);
  const motion = technique.state;
  const throws = options.throws({ body, guard, technique, settings });
  technique.read(body.view);
  const clear = (settings.inside ? trunksClear : bodiesClear)(body.built.spec);
  const alignerOf = (hand: Side) => faces?.[hand] ? faceAligner(body.built.spec, hand, faces[hand]!) : null;
  const aligners = { left: alignerOf("left"), right: alignerOf("right") };
  const aimed = new Vector3();
  const toward = new Float64Array(3);
  const sideOf = (effector: string): Side => strikingHand(effector, label);
  const state = {
    motion,
    throws: throws.state,
    live: null as null | {
      request: ActionRequest;
      hand: Side;
      phase: "prepare" | "commit" | "release";
      stage: "admitting" | "settle" | "wait" | "swing" | "return";
      time: number;
      quiet: number;
      lower: number;
      withdrawn: boolean;
      ending: ActionEnding;
    },
  };
  const release = (ending: ActionEnding) => {
    const live = state.live!;
    live.phase = "release";
    live.stage = "return";
    live.time = 0;
    live.ending = ending;
    technique.enter("return");
  };
  /** Whether `hand`'s drive at `at`, on `target`, can be thrown from where the body stands, facing `heading` (`driveReadiness`). */
  const readyAt = (view: BodyView, hand: Side, target: TargetRef, at: Vec3, heading: number): Readiness => {
    const foe = sensedActionTarget(view, target);
    return driveReadiness(
      view,
      technique,
      settings,
      hand,
      at,
      heading,
      clearAhead(view, at, heading, foe, clear),
      foe,
      target.kind === "body" ? target.body : undefined,
    );
  };
  /** How far `hand`'s drive, not begun, is from each place of `target`, facing `heading`: the way out of its window there. */
  const fromWindow = (view: BodyView, hand: Side, target: TargetRef, heading: number): Strikable => (at) => {
    const ready = readyAt(view, hand, target, at, heading);
    const { x, z } = view.legs.centre;
    return ready.kind === "ready" || ready.kind === "position" ? outOfWindow(ready.window!, x, z, heading) : null;
  };
  /** How far a place `hand`'s arm drives at the height of is from where the drive under way is aimed. */
  const fromAim = (view: BodyView, hand: Side): Strikable => (at) => technique.heightFits(hand, at[1] - view.head.y)
    ? hypot(at[0] - motion.target[0], at[1] - motion.target[1], at[2] - motion.target[2]) : null;
  const sparse = (posture: Pose, hand: Side): Pose => Object.fromEntries(Object.entries(posture)
    .filter(([channel]) => !channel.includes(`.${otherSide(hand)} `) && !throws.leaves[hand].has(channel)));
  return {
    state,
    needs(_action, effector) { return throws.holds[sideOf(effector)]; },
    readiness(view, action, effector, target, around) {
      if (!actions.includes(action)) return { kind: "blocked", reason: "unknown action" };
      if (effector !== "hand.left" && effector !== "hand.right") return { kind: "blocked", reason: "unsupported effector" };
      if (view.down) return { kind: "blocked", reason: "body is down" };
      if (faces && !faces[sideOf(effector)]) return { kind: "blocked", reason: "the hand holds nothing it strikes with" };
      if (state.live) return { kind: "waiting", reason: `${label} is striking or returning` };
      const hand = sideOf(effector);
      const at = resolve(view, target, action, effector, fromWindow(view, hand, target, around.heading));
      return at ? readyAt(view, hand, target, at, around.heading) : { kind: "blocked", reason: "target has no aim" };
    },
    resume() {
      state.live = null;
      technique.end();
    },
    interrupt(_view, id) { if (state.live?.request.id === id) {
      state.live = null;
      technique.end();
    } },
    start(view, request, around) {
      if (state.live) throw new Error(`${label} already owns an instance`);
      const hand = sideOf(request.effector);
      const at = resolve(view, request.target, request.action, request.effector,
        fromWindow(view, hand, request.target, around.heading));
      if (!at) throw new Error(`${label} target has no aim`);
      state.live = { request: { ...request }, hand, phase: "prepare", stage: "admitting", time: 0, quiet: 0, lower: around.lower,
        withdrawn: false, ending: { kind: "completed" } };
      motion.hand = hand;
      technique.enter("settle");
      technique.aimAt(at, 0);
      motion.face = atan2(at[0] - view.head.x, at[2] - view.head.z);
      motion.began = view.time;
      motion.now = view.time;
      motion.touched = null;
      motion.touching = false;
    },
    update(view, continued, around, dt) {
      technique.read(view, around.heading);
      motion.now = view.time;
      motion.step = dt;
      const live = state.live;
      if (!live) return [];
      if (view.down) {
        state.live = null;
        technique.end();
        return [{ id: live.request.id, ending: { kind: "interrupted", reason: "body is down" } }];
      }
      const request = continued.find(one => one.id === live.request.id);
      if (!request) live.withdrawn = true;
      // Its stroke's end is its exit: let go in its return, it hands the arm to the guard at once.
      if (live.phase === "release" && live.withdrawn) {
        state.live = null;
        technique.end();
        return [{ id: live.request.id, ending: live.ending }];
      }
      const source = request ?? live.request;
      const at = resolve(view, source.target, source.action, source.effector, fromAim(view, live.hand));
      if (live.phase === "prepare" && (live.withdrawn || !at)) {
        release(!at ? { kind: "lost", reason: "target is no longer sensed" } : { kind: "cancelled" });
      }
      if (at && !live.withdrawn && live.phase !== "release") {
        technique.aimAt(at, dt);
        const foe = sensedActionTarget(view, source.target);
        const seen = technique.state.seen;
        seen.facing = faceOf(foe, seen.facing);
        seen.guard = guardOf(foe, seen.guard);
      }
      live.time += dt;
      if (live.phase === "prepare") {
        live.stage = "settle";
        const quiet = throws.quiet(view);
        live.quiet = quiet ? live.quiet + dt : 0;
        if (live.time >= PREPARE_LIMIT) release({ kind: "stalled", reason: "settling deadline" });
        else if (quiet && live.quiet >= settings.settle) {
          live.phase = "commit";
          live.time = 0;
          technique.enter("swing");
          throws.begin();
          live.stage = throws.waits() ? "wait" : "swing";
          motion.began = view.time;
          motion.touched = null;
          motion.face = atan2(motion.target[0] - view.head.x, motion.target[2] - view.head.z);
          motion.touching = (view.effectors[live.request.effector]?.feedback?.impulse ?? 0) > 0;
        }
      } else if (live.phase === "commit") {
        const feedback = view.effectors[live.request.effector]?.feedback;
        const touching = (feedback?.impulse ?? 0) > 0 && throws.touches(feedback?.contact?.target);
        if (touching && !motion.touching && motion.touched === null) motion.touched = view.time;
        motion.touching = touching;
        live.stage = throws.waits() ? "wait" : "swing";
        const ending = throws.ending(live.time, motion.touched === null ? null : view.time - motion.touched);
        if (ending) release(ending);
      } else if (live.time >= settings.recover) {
        const ending = live.ending;
        state.live = null;
        technique.end();
        return [{ id: live.request.id, ending }];
      }
      const updates: LifecycleUpdate[] = [
        { id: live.request.id, phase: live.phase, stage: live.stage, holds: throws.holds[live.hand], aim: motion.target },
      ];
      return updates;
    },
    command(view, id, around) {
      const live = state.live;
      if (!live || live.request.id !== id) throw new Error(`${label} has no instance ${id}`);
      const pushes: MusclePush[] = [];
      const touched = motion.touched === null ? null : view.time - motion.touched;
      let posture = live.phase === "commit" ? throws.drive(view, live.hand, live.time, touched, pushes)
        : live.phase === "prepare" ? technique.chamber(view, live.hand) ?? guard : guard;
      const aligner = aligners[live.hand];
      const at = faces?.[live.hand] && view.effectors[`hand.${live.hand}`]?.points[faces[live.hand]!.point];
      if (aligner && at && live.phase !== "release") {
        // The face's way to the target, from where it stands, body frame.
        intoFrameToRef(view.root, motion.target, aimed);
        toward[0] = aimed.x - at.x;
        toward[1] = aimed.y - at.y;
        toward[2] = aimed.z - at.z;
        posture = { ...posture };
        for (let k = pushes.length - 1; k >= 0; k--) if (aligner.channels.includes(pushes[k]!.channel)) pushes.splice(k, 1);
        aligner.ask(view, toward, posture as Record<string, number>, pushes);
      }
      const hand = faces?.[live.hand] ? handConfiguration(body.built.spec, `hand.${live.hand}`, "grip")
        : closesToStrike(body.built.spec, live.hand) ? handConfiguration(body.built.spec, `hand.${live.hand}`, "fist") : null;
      const leaves = throws.leaves[live.hand];
      const effectors = throws.effectors(view, live.hand);
      for (let k = pushes.length - 1; k >= 0; k--) if (leaves.has(pushes[k]!.channel)) pushes.splice(k, 1);
      const arm = {
        posture: sparse(posture, live.hand),
        pushes,
        ...(effectors ? { effectors } : {}),
        ...(hand ? { configurations: { [`hand.${live.hand}`]: hand } } : {}),
      };
      const legs = throws.legs(view, live.hand, live.phase, live.lower, around.heading);
      if (legs) return { ...arm, legs };
      const carried = throws.carried(view, motion.face);
      return carried ? { ...arm, carried } : arm;
    },
  };
}
