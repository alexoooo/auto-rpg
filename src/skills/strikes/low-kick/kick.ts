import { segmentResource, LEG_RESOURCE, TRUNK_RESOURCE } from "../../framework/action.ts";
import { supportHeight } from "../../../control/support-reference.ts";
import { Quaternion, Vector3 } from "../../../core/math/vector.ts";
import type { Body, BodyView } from "../../../control/body.ts";
import { footStatesOf, readSupport, soleRefusal, withinSupport, type FootState } from "../../../control/support.ts";
import { intoFrameToRef, reachWork, solveReach } from "../../../control/kinematics.ts";
import { bodyEffectors, copyFreedoms } from "../../../control/effectors.ts";
import { channelName } from "../../../core/bodies/muscle/driver.ts";
import { betweenFeet, supportReadiness, plantedSupport } from "../shared/support-readiness.ts";
import { scalarPathToRef } from "../../../control/point-path.ts";
import type { FreedomPath } from "../../../control/motor.ts";
import { cos, exp, hypot, sin } from "../../../core/math/real.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import { segmentOf, type BearingEnd, type BodySpec } from "../../../core/bodies/spec/body.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import type { ActionAround, ActionEnding, Executor, TargetResolver } from "../../framework/action.ts";
import type { LegsGoal } from "../../framework/skill.ts";
import { pendulumRate } from "../../../control/balance/step.ts";
import { SIDES, type Side, otherSide } from "../../../core/bodies/bilateral.ts";
import { enter, strikeExecutor, type Stroke } from "../shared/strike-executor.ts";
import { legSwing } from "./leg-swing.ts";
import { weightRoom } from "../../locomotion/shared/navigation/clear-step.ts";

/**
 * **A kick's stages' settings** (`LOW_KICK_PATH`). Control data, not anatomy; seconds, metres,
 * radians and m/s. A kick runs in stages: transfer moves the centre over the standing foot, both
 * feet bearing, until the place it is going (`capture`) is over that foot and it is quiet. It then
 * stands on that foot alone, anchored where it stands, as its drive carries the leg at the target,
 * each freedom neither moves held where the drive found it; set-down is the balance's standing,
 * which steps the kicking foot down where it catches what the drive left moving, until the foot
 * bears; recentre is the balance's standing, stepping where it must, until both feet bear and are
 * quiet.
 */
const KICK_STAGES = Object.freeze({
  /** The deadlines to bring the centre over the standing foot, to set the kicking one down, and to stand quiet on both feet again. */
  transferLimit: 2, setLimit: 3, recenterLimit: 3,
  /**
   * How fast the trunk is brought over the standing foot and held there, s, and the most the centre may move at the transfer's end, m/s.
   */
  transferSeconds: .2, transferSlow: .12,
  /**
   * How much of the way to its capture point (the centre led by its velocity over the pendulum's
   * rate) the place the transfer waits to have over the standing sole lies: none, the centre
   * itself, the body standing still on the foot before it lifts the other; all of it, the capture
   * point, as the balance's own step lifts its foot (`SwingGoal.shift`), the centre still going
   * onto the standing foot as the kick begins.
   */
  capture: 0,
  /** The root's pitch held on the one foot through the drive, rad (the supported pose's). */
  lean: 0,
  /**
   * How far ahead of the standing sole's middle, along the kick's heading, the centre is held, m:
   * the contact pushes the body back about the standing foot, and a centre held ahead is carried
   * back over the foot rather than past its heel.
   */
  ahead: 0,
  /**
   * How far inside the standing sole's middle, toward the kicking foot's side, the centre is held, m: past the outer edge no step of
   * the kicking foot catches it but one across.
   */
  inside: .02,
  /**
   * Whether the kick waits for its standing foot to land before it begins (1), or may begin while the balance still swings
   * that foot (0): the weight cannot go onto a foot in the air.
   */
  landed: 0,
  /**
   * Whether the kick holds the trunk from its beginning to its end (1), or leaves it free for a punch to turn as the weight
   * goes onto one foot (0). A counterstroke (`counter`) holds it whatever this says.
   */
  trunk: 0,
  /**
   * Whether the recentre brings the weight to the middle between the feet at once (1), or leaves it where the set-down's step
   * brought it to rest until the balance's own stand eases it there (0, `STAND_HELD`): the kick cannot end before it is there.
   */
  middle: 0,
  /**
   * Whether the transfer brings the weight over the standing sole where it stands now (1), or where it stood as the transfer
   * began (0): a foot still landing then, or slid since by a body it is against, is not there.
   */
  follows: 0,
  /**
   * Whether the place it is brought over is where the standing foot stands, for as long as that foot bears nothing (1), or stays
   * where that foot first touched (0): a foot just stepped in bears nothing yet, and is moved on 5 to 18 cm before it does.
   */
  lands: 0,
  /**
   * Whether the step in (`GATHER`) is to the width of the body's own balance beside the kicking foot, which bears the weight as
   * the other swings (1), or to half of it beside where the centre was as the kick began (0), which leaves the feet wide still.
   */
  nears: 0,
  /** Whether the drive goes to where it is forecast to cross as it begins (1), or as the fold before it began (0). */
  reaims: 0,
  /**
   * Whether the kick is over only once he stands quiet with both soles flat (1), or as soon as both feet bear with his weight
   * between them (0), and what he does next takes him from there.
   */
  settled: 1,
  /**
   * How far the body may be, as the kicking foot would land back where it stood, from the line between there and the standing
   * foot, for the set-down to step it there, m; further, and at 0, the balance sets it down as it stands. The balance counts a foot
   * the drive left out ahead as one that holds, and presses it down there, on the body it kicked.
   */
  homes: 0,
  /**
   * How far from the line between both feet the centre, let go on as it goes, may come to rest for the kick to begin, m; at 0,
   * anywhere. Further out, the weight is seldom brought onto the one foot.
   */
  rests: 0,
  /** How long a stage's end holds before the next. */
  hold: .03,
  /** How far the pelvis is lowered on the standing leg. */
  lower: .03,
  /** How long the drive runs on after the foot touches. */
  follow: .08,
  /**
   * The window, each a share of the kicking leg's reach (hip to sole), so a body of any size kicks
   * alike: the target from `alongNear` to `alongFar` ahead of the body's centre and within `across`
   * either side of its line. The forecast checks for a crossing on the swing itself.
   */
  alongNear: .5178, alongFar: 1.1391, across: .2589, facing: .5, admitSpeed: .6,
});

/** Each swing has a timed chamber, extension and retraction. The lumbar counters the hip. */
export const LOW_KICK_PATH = Object.freeze({
  ...KICK_STAGES,
  chamberSeconds: .2, chamberLift: .2, chamberKnee: 2.1, extendSeconds: .12, through: .15, retractSeconds: .15, retractLift: .2,
  counter: .1, pathSeconds: .03,
});

type StageTuning = { readonly [K in keyof typeof KICK_STAGES]: number };
export type LowKickTuning = { readonly [K in keyof typeof LOW_KICK_PATH]: number };

/** Whether `tuning`'s stages are a kick's: each setting finite, its times and window positive where they must be. */
const validStages = (tuning: StageTuning): boolean => Object.values(tuning).every(Number.isFinite)
  && [
    tuning.transferLimit, tuning.setLimit, tuning.recenterLimit, tuning.transferSeconds, tuning.transferSlow, tuning.across, tuning.facing,
  ].every((v) => v > 0)
  && [tuning.hold, tuning.lower, tuning.follow, tuning.admitSpeed, tuning.capture, tuning.homes, tuning.rests].every((v) => v >= 0)
  && [
    tuning.landed, tuning.trunk, tuning.middle, tuning.follows, tuning.lands, tuning.nears, tuning.reaims, tuning.settled,
  ].every((v) => v === 0 || v === 1)
  && tuning.alongFar > tuning.alongNear;

/** Whether `tuning` is a low kick's: its stages' (`validStages`), its paths' times positive and its reach through not negative. */
export function validLowKickTuning(tuning: LowKickTuning): boolean {
  return validStages(tuning) && [tuning.chamberSeconds, tuning.extendSeconds, tuning.retractSeconds, tuning.pathSeconds].every((v) => v > 0)
    && tuning.through >= 0;
}

/** Whether each setting `tuning` names is one of `path`'s, and finite. */
const partOf = <T>(path: T) => (tuning: Partial<T>): boolean =>
  !!tuning && typeof tuning === "object" && !Array.isArray(tuning)
    && Object.entries(tuning).every(([key, value]) => key in (path as object) && Number.isFinite(value));

/** Whether `tuning` holds every one of `path`'s settings, each valid (`valid`). */
const wholeOf = <T>(path: T, valid: (tuning: T) => boolean) => (tuning: Partial<T>): boolean =>
  partOf(path)(tuning) && Object.keys(path as object).every((key) => Object.hasOwn(tuning, key)) && valid(tuning as T);

export const validLowKickPart = partOf<LowKickTuning>(LOW_KICK_PATH);
export const wholeLowKick = wholeOf<LowKickTuning>(LOW_KICK_PATH, validLowKickTuning);

/** The soles, hips and foot effectors a kick reads. */
export function kickRefusal(spec: BodySpec): string | null {
  const soles = soleRefusal(spec);
  if (soles) return soles;
  for (const side of SIDES) {
    const segment = spec.segments.find((one) => one.name === "foot." + side);
    if (!spec.joints.some((joint) => joint.name === "hip." + side) || !segment?.points?.sole
      || !spec.effectors?.some((effector) => effector.segment === segment.name)) {
      return "the kick needs bilateral named hips and foot effectors with sole points";
    }
  }
  return null;
}

/**
 * **The step a kick takes first where its weight stands far to the side of its standing foot**:
 * further than half the body's own balance, the standing foot steps in toward the weight. Its time,
 * s, its lift, m, and the most it is waited for to lift, s, before the kick goes on without it. A body can
 * bring its weight that far across onto one foot only by a lurch, which the balance catches with a
 * step of its own.
 */
const GATHER = Object.freeze({ seconds: .3, lift: .05, most: 1 });

/** The step that takes the kicking foot back to where it stood (`homes`): its time, s, and its lift, m. */
const HOMING = Object.freeze({ seconds: .3, lift: .1 });

/** How near a joint is to where a stage asked it as that stage is done, rad, and how many times its seconds a stage may take. */
const POSED = .15;
const LATE = 2;

/** The stages a kick stands on its one foot through. */
const ONE_FOOT: ReadonlySet<string> = new Set(["chamber", "extend", "retract"]);

/** Where a sole stands in the world, and the foot's turn, a quaternion. */
interface Footing {
  sole: Vec3;
  rotation: readonly [number, number, number, number];
}

/** A kick's stages, in the order it goes through them (`KICK_STAGES`). */
type KickStage = "gather" | "transfer" | "chamber" | "extend" | "retract" | "set" | "recenter";

/** What a kick keeps through one stroke. */
interface KickMotion {
  readonly foot: Side;
  /** How long its stage's end has held, s. */
  held: number;
  readonly heading: number;
  readonly height: number;
  bearing: Footing;
  posture: Pose;
  /** Whether `aim` is a predicted crossing. */
  readonly intercept: boolean;
  aim: Vec3;
  /** When in its drive the foot met the body it was thrown at, s; null before. */
  touched: number | null;
  /** When in its stage the kicking leg was first where the stage asked it, s; null before. */
  reached: number | null;
  /**
   * Where the standing foot steps in to first (`GATHER`), world x and z, m, and whether it has
   * lifted; null where the feet stand no wider than the body's own balance.
   */
  readonly gather: { readonly to: readonly [number, number]; lifted: boolean } | null;
  /** Where the kicking foot stood as it left the ground, world x and z, m, and whether its step back there has lifted; null with none. */
  home: { readonly to: readonly [number, number]; lifted: boolean } | null;
  /**
   * Each freedom's goal in its stage; where each path of its stage began,
   * angle and rate; the paths of the last step.
   */
  goals: Record<string, number>;
  from: Record<string, readonly [number, number]>;
  paths: Record<string, FreedomPath>;
}
type Kick = Stroke<KickMotion>;

/**
 * **The low kick**: a leg's stroke through any exposed surface, stage by stage (`KICK_STAGES`). It
 * is not let go before both feet are down: a foot in the air bears nothing.
 */
export function lowKickExecutor(
  body: Body,
  actions: readonly string[],
  path: LowKickTuning,
  resolve: TargetResolver,
): Executor {
  if (!validLowKickTuning(path)) throw new Error("invalid low kick executor settings");
  const tuning: StageTuning = path;
  const feet = footStatesOf(body.built);
  const support = supportReadiness(body.built);
  const middle = new Vector3();
  const nameOf = (side: Side): BearingEnd => feet.find((foot) => foot.side === side)!.name;
  // Where neither the lumbar counterstroke nor the kick's own setting holds the trunk,
  // an independent upper-body action can run alongside the legs.
  const trunk = path.counter === 0 && path.trunk === 0 ? [] : [TRUNK_RESOURCE];
  const footprints = {
    left: Object.freeze([segmentResource("foot.left"), LEG_RESOURCE, ...trunk]),
    right: Object.freeze([segmentResource("foot.right"), LEG_RESOURCE, ...trunk]),
  };
  /** Each leg's reach, hip to sole, m. */
  const reachOf = (side: Side): number => {
    const hip = body.built.spec.joints.find((joint) => joint.name === `hip.${side}`)!.centre.value;
    const sole = segmentOf(body.built.spec, `foot.${side}`)!.distal.value;
    return hypot(hip[0] - sole[0], hip[1] - sole[1], hip[2] - sole[2]);
  };
  const reaches = { left: reachOf("left"), right: reachOf("right") };
  const bears = weightRoom(body.built.spec);
  const swings = {
    left: legSwing({ spec: body.built.spec, side: "left", path, reach: reaches.left }),
    right: legSwing({ spec: body.built.spec, side: "right", path, reach: reaches.right }),
  };
  /** How far apart the soles' middles stand side to side as the body was built, m: the body's own balance. */
  const ownWidth = Math.abs(
    segmentOf(body.built.spec, "foot.left")!.points!.sole!.value[0] - segmentOf(body.built.spec, "foot.right")!.points!.sole!.value[0],
  );
  const sideOf = (name: string): Side => {
    if (name === "foot.left") return "left";
    if (name === "foot.right") return "right";
    throw new Error(`kick executor has no effector ${name}`);
  };
  /**
   * Each leg's chain, hip to foot, the freedoms the drive through moves, and where its hip stands in
   * the body frame. It moves the leg's flexions and the hip's abduction, which brings the leg in
   * toward the line through the standing foot, and holds the hip's turn: a leg thrown forward off
   * that line, or a hip turned flat out, spins the body about the one foot.
   */
  const legOf = (side: Side) => {
    const effector = bodyEffectors(body.built).find((one) => one.segment.spec.name === `foot.${side}`)!;
    const moved = effector.free.filter((f) => /flexion$|abduction$/.test(f.name));
    return { chain: effector.chain, free: copyFreedoms(moved), work: reachWork(moved.length), point: effector.points.get("strike")!,
      angles: effector.chain.map((joint) => joint.dofs.map(() => 0)), hip: effector.chain[0]!.spec.centre.value };
  };
  const legs = { left: legOf("left"), right: legOf("right") };
  const target = new Vector3();
  const hipAt = new Vector3();
  /** Drive through the predicted crossing with the knee straight. */
  const solveThrough = (view: BodyView, side: Side, at: Vec3, through: number): void => {
    const leg = legs[side];
    const { chain, angles, hip, free, work } = leg;
    chain.forEach((joint, j) => joint.dofs.forEach((_, k) => { angles[j]![k] = view.angles[channelName(joint, k)] ?? 0; }));
    // The hip, in the root's frame, in the world.
    hipAt.set(hip[0], hip[1], hip[2]).applyRotationQuaternionToRef(view.root.rotation, hipAt).addInPlace(view.root.position);
    const dx = at[0] - hipAt.x;
    const dz = at[2] - hipAt.z;
    const level = hypot(dx, dz) || 1;
    const out = level + through;
    intoFrameToRef(view.root, [hipAt.x + dx / level * out, at[1], hipAt.z + dz / level * out], target);
    for (const f of free) f.preferred = /^knee/.test(f.name) ? f.min : angles[f.joint]![f.k]!;
    solveReach(chain, angles, free, [{ point: leg.point, target: [target.x, target.y, target.z] }], undefined, work);
  };
  const sampled: [number, number, number] = [0, 0, 0];
  /**
   * The paths this step, `live` in one of its stages: each freedom of the stage's
   * goals (`KickMotion.goals`) from where the stage found it (`KickMotion.from`) toward its goal over the
   * stage's seconds, the extension's firm (`FreedomPath.firm`).
   */
  const authored = (live: Kick): Record<string, FreedomPath> => {
    const { motion } = live;
    const extend = live.stage === "extend";
    const seconds = live.stage === "chamber" ? path.chamberSeconds : extend ? path.extendSeconds : path.retractSeconds;
    const paths: Record<string, FreedomPath> = {};
    for (const [channel, goal] of Object.entries(motion.goals)) {
      const from = motion.from[channel] ?? [goal, 0];
      scalarPathToRef(from[0], from[1], goal, live.time, seconds, sampled);
      paths[channel] = {
        angle: sampled[0],
        rate: sampled[1],
        acceleration: sampled[2],
        seconds: path.pathSeconds,
        ...(extend ? { firm: true } : {}),
      };
    }
    motion.paths = paths;
    return paths;
  };
  /** Aim an interception at where the swing, `gone` s of it over, is forecast to cross from the sole that carries it, if it still does. */
  const reaim = (view: BodyView, live: Kick, around: ActionAround, gone: number): void => {
    const { motion } = live;
    if (!motion.intercept) return;
    const shot = swings[motion.foot].readiness({ view, around, target: live.request.target,
      approach: motion.aim, bearing: view.legs.ends[nameOf(otherSide(motion.foot))]!.middle, gone });
    if (shot.kind === "ready" && shot.window) motion.aim = shot.window.at;
  };
  /** Carry the last path’s rate into the next stage. Only a predicted interception redirects the extension. */
  const nextPaths = (view: BodyView, live: Kick, next: "chamber" | "extend" | "retract", phase = live.phase) => {
    const { motion } = live;
    const { foot } = motion;
    const leg = legs[foot];
    const hipFlexion = `hip.${foot} flexion`;
    const lumbar = "lumbar flexion";
    const goals: Record<string, number> = {};
    if (motion.intercept && next === "extend") {
      solveThrough(view, foot, motion.aim, path.through);
      for (const f of leg.free) goals[f.name] = leg.angles[f.joint]![f.k]!;
    } else {
      const swing = swings[foot][next];
      for (const f of leg.free) goals[f.name] = swing[f.name] ?? 0;
    }
    if (trunk.length) goals[lumbar] = (motion.posture[lumbar] ?? 0) - path.counter * goals[hipFlexion]!;
    motion.goals = goals;
    motion.from = Object.fromEntries(Object.keys(goals).map((channel) =>
      [channel, [view.angles[channel] ?? 0, motion.paths[channel]?.rate ?? 0] as const]));
    stage(live, next, phase);
  };
  const turn = new Quaternion();
  /** Where `side`'s sole's middle stands, its toes' share in, as the balance reads it, and the foot's turn, in the world. */
  const footing = (view: BodyView, side: Side): Footing => {
    const { middle } = view.legs.ends[nameOf(side)]!;
    view.root.rotation.multiplyToRef(view.effectors[nameOf(side)]!.rotation, turn).normalize();
    return { sole: [middle.x, middle.y, middle.z] as Vec3, rotation: [turn.x, turn.y, turn.z, turn.w] as const };
  };
  const stage = (live: Kick, next: KickStage, phase = live.phase) => {
    enter(live, phase, next);
    live.motion.held = 0;
    live.motion.reached = null;
  };
  /** Where the centre comes to rest over `sole`, let go on as it goes: its capture point, x and z. */
  const captured = (view: BodyView, sole: Vector3): readonly [number, number] => {
    const { centre, velocity } = view.legs;
    const rate = pendulumRate(-body.built.physics.gravity[1], centre.y - sole.y);
    return [centre.x + velocity.x / rate, centre.z + velocity.z / rate];
  };
  /** How far (`x`, `z`) is over the ground from the line from `from` to (`toX`, `toZ`), m. */
  const offLine = (from: Vector3, toX: number, toZ: number, x: number, z: number): number => {
    const lx = toX - from.x;
    const lz = toZ - from.z;
    const ex = x - from.x;
    const ez = z - from.z;
    const share = Math.min(1, Math.max(0, (ex * lx + ez * lz) / Math.max(lx * lx + lz * lz, Number.EPSILON)));
    return hypot(ex - share * lx, ez - share * lz);
  };
  /** Whether the centre would come to rest within `rests` of the line between the feet (`captured`). */
  const comesToRest = (view: BodyView): boolean => {
    const { middle: left } = view.legs.ends[nameOf("left")]!;
    const { middle: right } = view.legs.ends[nameOf("right")]!;
    const [x, z] = captured(view, left);
    return offLine(left, right.x, right.z, x, z) <= tuning.rests;
  };
  /**
   * Whether the body, falling about the standing sole over the step back's time, would then be within `homes` of the line between
   * the standing foot and where the kicking one stood (`to`).
   */
  const holdsHome = (view: BodyView, standing: FootState, to: readonly [number, number]): boolean => {
    const rate = pendulumRate(-body.built.physics.gravity[1], view.legs.centre.y - standing.middle.y);
    const [x, z] = captured(view, standing.middle);
    const [px, pz] = withinSupport([standing], x, z);
    const grow = exp(rate * HOMING.seconds);
    return offLine(standing.middle, to[0], to[1], px + (x - px) * grow, pz + (z - pz) * grow) <= tuning.homes;
  };
  /** End the stroke before its leg has left the ground as `ending`: both feet are down, and it only stands quiet again. */
  const release = (live: Kick, ending: ActionEnding) => {
    live.ending = ending;
    stage(live, "recenter", "release");
  };
  /** Whether the kicking foot has met the body it was thrown at, noted at the time it first did. */
  const touches = (view: BodyView, live: Kick): void => {
    const { motion } = live;
    const feedback = view.effectors[live.request.effector]?.feedback;
    const met = feedback?.contact?.target;
    const request = live.request.target;
    if (motion.touched === null && (feedback?.impulse ?? 0) > 0 && met?.kind === "body" && request.kind === "body"
      && met.body === request.body) {
      motion.touched = live.time;
    }
  };
  /** When in its stage the kicking hip and knee were first where it asked them; null while they are not. */
  const swung = (view: BodyView, live: Kick): number | null => {
    const { motion } = live;
    const there = [`hip.${motion.foot} flexion`, `knee.${motion.foot} flexion`]
      .every((channel) => Math.abs((view.angles[channel] ?? 0) - motion.goals[channel]!) <= POSED);
    if (there) motion.reached ??= live.time;
    return motion.reached;
  };
  return strikeExecutor<KickMotion>({
    label: "kick executor",
    effectors: ["foot.left", "foot.right"],
    yields: false,
    holds: (effector) => footprints[sideOf(effector)],
    readiness(view, { action, effector, target }, around) {
      const at = resolve(view, target, action, effector);
      if (!at) return { kind: "blocked", reason: "target has no aim" };
      const side = sideOf(effector);
      const standing = nameOf(otherSide(side));
      const bearing = view.legs.ends[standing]!.middle;
      const swing = swings[side].readiness({ view, target, around, approach: at, bearing });
      // Its standing foot in a step (`landed`), it does not begin, but its place to kick from stands: with none, each step of a
      // walk to a body lying had the other foot kick, and the place it walked to changed with it.
      if (swing.kind !== "ready" && swing.kind !== "position") return swing;
      const reason = tuning.landed === 1 && view.legs.own?.foot === standing ? "its standing foot is in a step"
        : !bears(view, bearing.x, bearing.z) ? "a wall holds its weight off its standing foot"
        : tuning.rests > 0 && swing.kind === "ready" && !comesToRest(view) ? "it is going away from both feet" : null;
      if (reason === null) return swing;
      return swing.window ? { kind: "position", window: swing.window, reason } : { kind: "waiting", reason };
    },
    begin(view, request, around) {
      const foot = sideOf(request.effector);
      const heading = view.legs.facing;
      // How far the standing sole stands to one side of the centre, across the heading. Further than half the body's own
      // balance, the standing foot first steps in to that, where it stands along the heading: the weight then has no further
      // to go across onto it than from the middle of the body's own balance.
      const standing = view.legs.ends[nameOf(otherSide(foot))]!.middle;
      const centre = view.legs.centre;
      const rx = cos(heading);
      const rz = -sin(heading);
      const across = (standing.x - centre.x) * rx + (standing.z - centre.z) * rz;
      const { middle: kicking } = view.legs.ends[nameOf(foot)]!;
      const apart = (standing.x - kicking.x) * rx + (standing.z - kicking.z) * rz;
      const over = tuning.nears === 1 ? Math.abs(apart) - ownWidth : Math.abs(across) - ownWidth / 2;
      const inward = Math.abs(across) > ownWidth / 2 && over > 0 ? Math.sign(across) * over : 0;
      const approach = resolve(view, request.target, request.action, request.effector);
      const projection = approach && swings[foot].readiness({ view, target: request.target, around, bearing: standing, approach });
      const window = projection?.kind === "ready" || projection?.kind === "position" ? projection.window : null;
      const intercept = window?.strike?.closing ? window.at : null;
      return { aim: null, stage: inward ? "gather" : "transfer", motion: {
        foot,
        from: {},
        held: 0,
        heading,
        height: supportHeight(view) - around.lower - tuning.lower,
        bearing: footing(view, otherSide(foot)),
        posture: {},
        intercept: !!intercept,
        aim: intercept ?? [0, 0, 0],
        touched: null,
        reached: null,
        home: null,
        gather: inward ? { to: [standing.x - inward * rx, standing.z - inward * rz], lifted: false } : null,
        goals: {},
        paths: {},
      } };
    },
    target: (view, live, { target }) =>
      live.motion.intercept ? live.motion.aim : resolve(view, target, live.request.action, live.request.effector),
    giveUp: release,
    advance(view, live, at, around, dt) {
      const { motion } = live;
      // The feet read where they stand now: the standing sole's outline the centre is held over moves as the body does.
      support.read(view.legs.centre, view.legs.velocity, dt);
      readSupport(feet, feet, middle);
      if (at) {
        live.aim = at;
        motion.aim = [at[0], at[1], at[2]];
      }
      const { foot } = motion;
      const other = otherSide(foot);
      const centre = view.legs.centre;
      // The place the transfer waits to have over the standing sole: the centre, led toward its capture point by `capture`.
      const standing = feet.find((one) => one.side === other)!;
      const velocity = view.legs.velocity;
      const rate = pendulumRate(-body.built.physics.gravity[1], centre.y - standing.middle.y);
      const lead = tuning.capture / rate;
      const px = centre.x + velocity.x * lead;
      const pz = centre.z + velocity.z * lead;
      const inside = withinSupport([standing], px, pz);
      // A free swing cannot count on the kicking foot returning to catch a fall.
      const caught = px === inside[0] && pz === inside[1];
      const bearingReady = support.state.loads[other] > 0 && !support.state.otherSupport && caught;
      const now = live.stage as KickStage;
      switch (now) {
        case "gather": {
          // The step in is over once its foot has swung and the balance stands again, or after `GATHER.most` s, a foot then in
          // the air first coming down; the transfer then reads the standing sole where it landed.
          const step = motion.gather!;
          const swinging = view.legs.phase === "swing" && (view.legs.own?.foot ?? nameOf(other)) === nameOf(other);
          if (swinging) step.lifted = true;
          if (step.lifted && view.legs.phase === "stand" || live.time >= GATHER.most && !swinging) {
            motion.bearing = footing(view, other);
            stage(live, "transfer");
          }
          break;
        }
        case "transfer": {
          if (tuning.follows === 1 || tuning.lands === 1 && !(support.state.loads[other] > 0)) motion.bearing = footing(view, other);
          motion.held = bearingReady && support.state.speed <= tuning.transferSlow ? motion.held + dt : 0;
          // A centre carried out over neither foot (a blow, as a rule) is caught by the balance's own standing, which steps.
          const base = withinSupport(feet, centre.x, centre.z, 0);
          if (base[0] !== centre.x || base[1] !== centre.z) release(live, { kind: "interrupted", reason: "centre left its base" });
          else if (live.time >= tuning.transferLimit) release(live, { kind: "stalled", reason: "support transfer deadline" });
          else if (motion.held >= tuning.hold) {
            // The step and weight shift moved the support. Check the crossing again
            // from the sole that will actually carry the swing, with no transfer left.
            reaim(view, live, around, path.transferSeconds);
            const { middle: stood } = view.legs.ends[nameOf(foot)]!;
            motion.home = { to: [stood.x, stood.z], lifted: false };
            nextPaths(view, live, "chamber", "commit");
            // The kicking leg's freedoms, its hip's, knee's and ankle's, held where the drive finds them.
            const joints = [`hip.${foot} `, `knee.${foot} `, `ankle.${foot} `];
            motion.posture = Object.fromEntries(Object.entries(view.angles)
              .filter(([channel]) => joints.some((joint) => channel.startsWith(joint))));
          }
          break;
        }
        case "chamber":
          if (swung(view, live) !== null) {
            if (tuning.reaims === 1) reaim(view, live, around, path.transferSeconds + path.chamberSeconds);
            nextPaths(view, live, "extend");
          } else if (live.time >= LATE * path.chamberSeconds) {
            live.ending = { kind: "stalled", reason: "fold deadline" };
            stage(live, "set");
          }
          break;
        case "extend": {
          touches(view, live);
          const done = motion.touched ?? swung(view, live);
          if (done !== null && live.time >= done + tuning.follow) nextPaths(view, live, "retract");
          else if (done === null && live.time >= LATE * path.extendSeconds) {
            live.ending = { kind: "stalled", reason: "drive deadline" };
            nextPaths(view, live, "retract");
          }
          break;
        }
        case "retract":
          // Once the support can no longer catch the body, let balance place the foot.
          if (!caught || swung(view, live) !== null || live.time >= LATE * path.retractSeconds) {
            if (tuning.homes === 0 || !holdsHome(view, standing, motion.home!.to)) motion.home = null;
            stage(live, "set");
          }
          break;
        case "set": {
          if (motion.home && view.legs.phase === "swing") motion.home.lifted = true;
          else if (motion.home?.lifted) motion.home = null;
          motion.held = view.legs.phase === "stand" && support.state.loads[foot] > 0 ? motion.held + dt : 0;
          if (motion.held >= tuning.hold) {
            stage(live, "recenter", "release");
          }
          else if (live.time >= tuning.setLimit) {
            return { kind: "stalled", reason: `set-down deadline after ${live.ending.reason ?? live.ending.kind}` };
          }
          break;
        }
        case "recenter":
          motion.held = (tuning.settled === 1 ? plantedSupport : betweenFeet)(support.state) ? motion.held + dt : 0;
          if (motion.held >= tuning.hold) return live.ending;
          if (live.time >= tuning.recenterLimit) {
            return { kind: "stalled", reason: `recenter deadline after ${live.ending.reason ?? live.ending.kind}` };
          }
          break;
        default: {
          const never: never = now;
          throw new Error(`unknown kick stage ${never}`);
        }
      }
      return null;
    },
    command(_view, live) {
      const { motion } = live;
      const { foot } = motion;
      const other = otherSide(foot);
      const both = !ONE_FOOT.has(live.stage);
      const own = live.stage === "set" || live.stage === "recenter";
      // The step in: the weight on the kicking foot, the standing one swung to its place.
      if (live.stage === "gather") {
        return {
          legs: {
            walk: null,
            feet: [nameOf(foot)],
            centre: null,
            height: motion.height,
            heading: motion.heading,
            swing: { foot: nameOf(other), to: motion.gather!.to, seconds: GATHER.seconds, lift: GATHER.lift },
          },
        };
      }
      if (live.stage === "set" && motion.home) {
        return {
          legs: {
            walk: null, feet: [nameOf(other)], centre: null, height: motion.height, heading: motion.heading,
            swing: { foot: nameOf(foot), to: motion.home.to, seconds: HOMING.seconds, lift: HOMING.lift, shift: false, early: true },
          },
        };
      }
      const inward = tuning.inside * (foot === "left" ? -1 : 1);
      const centred = live.stage === "recenter" && tuning.middle === 1 ? [middle.x, middle.z] as const : null;
      const standing: LegsGoal = {
        walk: null,
        feet: both ? [nameOf("left"), nameOf("right")] : [nameOf(other)],
        centre: own ? centred : [
          motion.bearing.sole[0] + tuning.ahead * sin(motion.heading) + inward * cos(motion.heading),
          motion.bearing.sole[2] + tuning.ahead * cos(motion.heading) - inward * sin(motion.heading),
        ],
        height: motion.height,
        heading: motion.heading,
        // The set-down and the recentre are the balance's own standing, which steps the kicking foot down where it catches
        // what the kick left moving: a pose holds a body only on planted feet, and takes no step; a step back to where the
        // foot stood lands where the body is no longer going.
        ...(own ? {}
          : { pose: { pitch: both ? 0 : tuning.lean, seconds: tuning.transferSeconds,
            ...(both ? {} : { anchors: { [nameOf(other)]: { position: motion.bearing.sole, rotation: motion.bearing.rotation } } }) } }) };
      if (live.stage === "chamber" || live.stage === "extend" || live.stage === "retract") {
        return { legs: standing, posture: { ...motion.posture }, paths: authored(live) };
      }
      return { legs: standing };
    },
  }, actions);
}
