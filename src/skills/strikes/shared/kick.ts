import { segmentResource, LEG_RESOURCE, TRUNK_RESOURCE } from "../../framework/action.ts";
import { supportHeight } from "../../../control/support-reference.ts";
import { Quaternion, Vector3 } from "../../../core/math/vector.ts";
import type { Body, BodyView } from "../../../control/body.ts";
import { footStatesOf, readSupport, soleRefusal, withinSupport } from "../../../control/support.ts";
import { intoFrameToRef, reachWork, solveReach } from "../../../control/kinematics.ts";
import { bodyEffectors, copyFreedoms } from "../../../control/effectors.ts";
import { channelName } from "../../../core/bodies/muscle/driver.ts";
import { supportReadiness, plantedSupport } from "./support-readiness.ts";
import { scalarPathToRef } from "../../../control/point-path.ts";
import type { FreedomPath } from "../../../control/motor.ts";
import { atan2, cos, exp, hypot, sin } from "../../../core/math/real.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import { segmentOf, type BearingEnd, type BodySpec } from "../../../core/bodies/spec/body.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import type { ActionEnding, ActionRequest, Executor, LifecycleUpdate, TargetResolver } from "../../framework/action.ts";
import type { LegsGoal } from "../../framework/skill.ts";
import { windowMiss } from "../../intent/action-window.ts";
import { pendulumRate } from "../../../control/balance/step.ts";
import { SIDES, type Side, otherSide } from "../../../core/bodies/bilateral.ts";
import { legSwing } from "./leg-swing.ts";

/**
 * **A kick's stages' settings** (`FRONT_KICK_PATH`). Control data, not anatomy; seconds, metres,
 * radians and m/s. A kick runs in stages: transfer moves the centre over the standing foot, both
 * feet bearing, until the place it is going (`capture`) is over that foot, or as near it as a
 * balance too wide to bring it there lets the kicking foot catch once it is set down again, and it
 * is quiet; then it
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
  /** How long a stage's end holds before the next. */
  hold: .03,
  /** How far the pelvis is lowered on the standing leg. */
  lower: .03,
  /** How long the drive runs on after the foot touches. */
  follow: .08,
  /**
   * The window, each a share of the kicking leg's reach (hip to sole), so a body of any size kicks
   * alike: the target from `alongNear` to `alongFar` ahead of the body's centre and within `across`
   * either side of its line; its facing, rad, and the most ground speed it admits, m/s. Where at
   * the target's height the leg reaches less far along the ground than the window's far edge (a
   * target low, a body lying, or high), the window is drawn in, its shares kept, until its far edge
   * is where the leg reaches. A target the leg reaches nowhere, or under its sole, it does not
   * strike (`Readiness`' `beyond`).
   */
  alongNear: .5178, alongFar: 1.1391, across: .2589, facing: .5, admitSpeed: .6,
});

/**
 * **The front kick's settings** (`frontKickExecutor`): its stages' (`KICK_STAGES`) and its authored
 * drive's, the keys every body's record of it holds, each record whole. The kicking leg is carried
 * along timed paths, the balance on the standing leg solving for what they ask of it. Chamber: the
 * knee brought up at the target, the hip flexed `chamberLift` past where it points the leg at the
 * target, and the knee folded to `chamberKnee`, over `chamberSeconds`; extend: the leg carried to
 * its drive through (`solveThrough`), its strike point `through` m past the target,
 * level at its height, the knee straight, over `extendSeconds`, its paths followed firm
 * (`FreedomPath.firm`), so the foot meets the target at speed with the leg held behind it, not
 * met limp where its path asks little torque, until `follow` s after the foot touches or after
 * the extension; retract: the knee folded to `chamberKnee` again and the hip flexed `retractLift`
 * past where it points the leg at the target, over `retractSeconds`. With the chamber's own lift
 * the leg goes back to its chamber. With no lift the leg is folded where it was driven, and is set
 * down from there. Throughout, the trunk counters the leg: the lumbar extended by `counter` of the
 * hip's flexion. Each path is followed at `pathSeconds`' response: at the motor's own, the balance's
 * solve holds a leg reaching forward short of its path.
 */
export const FRONT_KICK_PATH = Object.freeze({
  ...KICK_STAGES,
  chamberSeconds: .2, chamberLift: .2, chamberKnee: 2.1, extendSeconds: .12, through: .15, retractSeconds: .15, retractLift: .2,
  counter: .1, pathSeconds: .03,
});

type StageTuning = { readonly [K in keyof typeof KICK_STAGES]: number };
export type FrontKickTuning = { readonly [K in keyof typeof FRONT_KICK_PATH]: number };

/** Whether `tuning`'s stages are a kick's: each setting finite, its times and window positive where they must be. */
const validStages = (tuning: StageTuning): boolean => Object.values(tuning).every(Number.isFinite)
  && [
    tuning.transferLimit, tuning.setLimit, tuning.recenterLimit, tuning.transferSeconds, tuning.transferSlow, tuning.across, tuning.facing,
  ].every((v) => v > 0)
  && [tuning.hold, tuning.lower, tuning.follow, tuning.admitSpeed, tuning.capture].every((v) => v >= 0)
  && tuning.alongFar > tuning.alongNear;

/** Whether `tuning` is a front kick's: its stages' (`validStages`), its paths' times positive and its reach through not negative. */
export function validFrontKickTuning(tuning: FrontKickTuning): boolean {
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

export const validFrontKickPart = partOf<FrontKickTuning>(FRONT_KICK_PATH);
export const wholeFrontKick = wholeOf<FrontKickTuning>(FRONT_KICK_PATH, validFrontKickTuning);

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
 * s, its lift, m, and the most it is waited for, s, before the kick goes on without it. A body can
 * bring its weight that far across onto one foot only by a lurch, which the balance catches with a
 * step of its own.
 */
const GATHER = Object.freeze({ seconds: .3, lift: .05, most: 1 });

/** The stages a kick stands on its one foot through. */
const ONE_FOOT: ReadonlySet<string> = new Set(["chamber", "extend", "retract"]);

/** Where a sole stands in the world, and the foot's turn, a quaternion. */
interface Footing {
  sole: Vec3;
  rotation: readonly [number, number, number, number];
}

/**
 * **The front kick**: a drive of either foot ahead at a target its leg reaches, from where the body
 * stands, with no step to square up, on `path` (`FRONT_KICK_PATH`). Its weight goes onto the other
 * foot, which first steps in where the weight stands further to its side than half the body's own
 * balance (`GATHER`); the kicking leg is carried along authored paths through a chamber, an extension at the
 * target and a retraction, each its own stage; the balance then steps it down. Its stroke ends (`release`) once
 * that foot is set down: until then the leg it kicks with bears nothing, and what holds the legs
 * next would take them with a foot in the air. A transfer, a set-down or a recentre past its
 * deadline ends it `stalled`; the body down ends it `interrupted`.
 *
 * The swing carries a fixed stroke through any exposed surface. The downward drive strikes only a target no higher than its
 * kicking hip. A target above the hip is not its to strike (`Readiness`' `beyond`), and is left to
 * a kick that drives level.
 */
export function frontKickExecutor(
  body: Body,
  actions: readonly string[],
  path: FrontKickTuning,
  resolve: TargetResolver,
  drive: "front" | "down" | "swing" = "front",
): Executor {
  if (!validFrontKickTuning(path)) throw new Error("invalid front kick executor settings");
  const tuning: StageTuning = path;
  const feet = footStatesOf(body.built);
  const support = supportReadiness(body.built);
  const middle = new Vector3();
  const nameOf = (side: Side): BearingEnd => feet.find((foot) => foot.side === side)!.name;
  // Only the lumbar counterstroke needs the trunk. With no counterstroke
  // an independent upper-body action can run alongside the legs.
  const trunk = drive === "swing" && path.counter === 0 ? [] : [TRUNK_RESOURCE];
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
  const swings = drive === "swing" ? {
    left: legSwing({ spec: body.built.spec, side: "left", path, reach: reaches.left }),
    right: legSwing({ spec: body.built.spec, side: "right", path, reach: reaches.right }),
  } : null;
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
  /**
   * The angle in the body frame's sagittal plane of each leg at rest, hip to sole, from straight down, rad: what the hip's flexion turns.
   */
  const restOf = (side: Side): number => {
    const hip = body.built.spec.joints.find((joint) => joint.name === `hip.${side}`)!.centre.value;
    const sole = segmentOf(body.built.spec, `foot.${side}`)!.distal.value;
    return atan2(sole[2] - hip[2], hip[1] - sole[1]);
  };
  const rests = { left: restOf("left"), right: restOf("right") };
  /** Each hip's most flexion, rad. */
  const hipMost = (side: Side): number => body.built.spec.joints.find((joint) => joint.name === `hip.${side}`)!
    .dofs.find((dof) => dof.positive === "flexion")!.max.value;
  const hipsMost = { left: hipMost("left"), right: hipMost("right") };
  const target = new Vector3();
  const hipAt = new Vector3();
  /**
   * `side`'s leg solved toward `at` from where `view` has it, into its chain's angles
   * (`legs[side].angles`): its strike point at `at`'s height, `reach(level)` m out from the hip
   * toward `at`, `level` m from the hip along the ground; the knee straight where `straight`, else
   * folded, each other freedom it moves nearest where it stands.
   */
  const solveToward = (view: BodyView, side: Side, at: Vec3, reach: (level: number) => number, straight: boolean): void => {
    const leg = legs[side];
    const { chain, angles, hip, free, work } = leg;
    chain.forEach((joint, j) => joint.dofs.forEach((_, k) => { angles[j]![k] = view.angles[channelName(joint, k)] ?? 0; }));
    // The hip, in the root's frame, in the world.
    hipAt.set(hip[0], hip[1], hip[2]).applyRotationQuaternionToRef(view.root.rotation, hipAt).addInPlace(view.root.position);
    const dx = at[0] - hipAt.x;
    const dz = at[2] - hipAt.z;
    const level = hypot(dx, dz) || 1;
    const out = reach(level);
    intoFrameToRef(view.root, [hipAt.x + dx / level * out, at[1], hipAt.z + dz / level * out], target);
    for (const f of free) f.preferred = /^knee/.test(f.name) ? (straight ? f.min : f.max) : angles[f.joint]![f.k]!;
    solveReach(chain, angles, free, [{ point: leg.point, target: [target.x, target.y, target.z] }], undefined, work);
  };
  /**
   * **The drive through**: `side`'s leg solved (`solveToward`) for its strike
   * point `through` m past `at`, level at its height, with the knee straight. Out level from a
   * chamber, the sole meets the target at speed with the leg behind it, where a foot carried onto
   * the target slows onto it, and one driven at it from below meets the thighs before the mark.
   */
  const solveThrough = (view: BodyView, side: Side, at: Vec3, through: number): void =>
    solveToward(view, side, at, (level) => level + through, true);
  const sampled: [number, number, number] = [0, 0, 0];
  /**
   * The paths this step, `live` in one of its stages: each freedom of the stage's
   * goals (`Motion.goals`) from where the stage found it (`live.from`) toward its goal over the
   * stage's seconds, the extension's firm (`FreedomPath.firm`).
   */
  const authored = (live: Motion): Record<string, FreedomPath> => {
    const extend = live.stage === "extend";
    const seconds = live.stage === "chamber" ? path.chamberSeconds : extend ? path.extendSeconds : path.retractSeconds;
    const paths: Record<string, FreedomPath> = {};
    for (const [channel, goal] of Object.entries(live.goals)) {
      const from = live.from[channel] ?? [goal, 0];
      scalarPathToRef(from[0], from[1], goal, live.time, seconds, sampled);
      paths[channel] = {
        angle: sampled[0],
        rate: sampled[1],
        acceleration: sampled[2],
        seconds: path.pathSeconds,
        ...(extend ? { firm: true } : {}),
      };
    }
    live.paths = paths;
    return paths;
  };
  /**
   * The next stage: its goals (`Motion.goals`), and each path starting from where
   * its freedom is, at the rate the last step's path had it moving. The chamber and the retraction:
   * the hip flexed `chamberLift` or `retractLift` past where it points the leg at the target, the knee folded to
   * `chamberKnee`, the leg's other freedoms where the drive found them; the extension: the leg's
   * drive through (`solveThrough`). The lumbar counters the hip's flexion in each.
   */
  const nextPaths = (view: BodyView, next: "chamber" | "extend" | "retract") => {
    const live = state.live!;
    const foot = live.foot;
    const leg = legs[foot];
    const hipFlexion = `hip.${foot} flexion`;
    const lumbar = "lumbar flexion";
    if (!swings && next !== "retract") {
      // The hip's flexion that points the leg, hip to sole, at the target: in the body frame's sagittal plane, less the leg's own at rest.
      intoFrameToRef(view.root, live.aim, target);
      live.aimHip = Math.min(Math.max(atan2(target.z - leg.hip[2], leg.hip[1] - target.y) - rests[foot], 0), hipsMost[foot]);
    }
    const goals: Record<string, number> = {};
    if (swings && !(live.intercept && next === "extend")) {
      const swing = swings[foot][next];
      for (const f of leg.free) goals[f.name] = swing[f.name] ?? 0;
    } else if (next === "extend") {
      solveThrough(view, foot, live.aim, path.through);
      for (const f of leg.free) goals[f.name] = leg.angles[f.joint]![f.k]!;
    } else {
      for (const f of leg.free) goals[f.name] = live.posture[f.name] ?? view.angles[f.name] ?? 0;
      goals[hipFlexion] = Math.min(live.aimHip + (next === "chamber" ? path.chamberLift : path.retractLift), hipsMost[foot]);
      goals[`knee.${foot} flexion`] = path.chamberKnee;
    }
    if (trunk.length) goals[lumbar] = (live.posture[lumbar] ?? 0) - path.counter * goals[hipFlexion]!;
    live.goals = goals;
    live.from = Object.fromEntries(Object.keys(goals).map((channel) =>
      [channel, [view.angles[channel] ?? 0, live.paths[channel]?.rate ?? 0] as const]));
    stage(next);
  };
  const world = new Vector3();
  const turn = new Quaternion();
  /** Where `side`'s sole stands, and the foot's turn, in the world. */
  const footing = (view: BodyView, side: Side): Footing => {
    const effector = view.effectors[`foot.${side}`]!;
    effector.points.sole!.applyRotationQuaternionToRef(view.root.rotation, world).addInPlace(view.root.position);
    view.root.rotation.multiplyToRef(effector.rotation, turn).normalize();
    return { sole: [world.x, world.y, world.z] as Vec3, rotation: [turn.x, turn.y, turn.z, turn.w] as const };
  };
  type Motion = {
    request: ActionRequest;
    foot: Side;
    stage: "gather" | "transfer" | "chamber" | "extend" | "retract" | "set" | "recenter";
    phase: "prepare" | "commit" | "release";
    time: number;
    step: number;
    held: number;
    heading: number;
    height: number;
    bearing: Footing;
    posture: Pose;
    /** Whether aim is a predicted crossing, fixed before the weight shifts. */
    intercept: boolean;
    aim: Vec3;
    touched: number | null;
    withdrawn: boolean;
    ending: ActionEnding;
    /**
     * Where the standing foot steps in to first (`GATHER`), world x and z, m, and whether it has
     * lifted; null where the feet stand no wider than the body's own balance.
     */
    gather: { readonly to: readonly [number, number]; lifted: boolean } | null;
    /**
     * Each freedom's goal in its stage; where each path of its stage began,
     * angle and rate; the paths of the last step; the hip's flexion that points the leg at the target.
     */
    goals: Record<string, number>;
    from: Record<string, readonly [number, number]>;
    paths: Record<string, FreedomPath>;
    aimHip: number;
  };
  const state = { live: null as Motion | null };
  const stage = (next: Motion["stage"]) => {
    const live = state.live!;
    live.stage = next;
    live.time = 0;
    live.held = 0;
  };
  /** End the stroke as `ending`, its foot set down next (`set`), or already down (`recenter`): its release once that foot is. */
  const release = (ending: ActionEnding, next: "set" | "recenter") => {
    const live = state.live!;
    live.ending = ending;
    if (next === "recenter") live.phase = "release";
    stage(next);
  };
  /** Whether the kicking foot has met the body it was thrown at, noted at the time it first did. */
  const touches = (view: BodyView, live: Motion): void => {
    const feedback = view.effectors[live.request.effector]?.feedback;
    const met = feedback?.contact?.target;
    const request = live.request.target;
    if (live.touched === null && (feedback?.impulse ?? 0) > 0 && met?.kind === "body" && request.kind === "body"
      && met.body === request.body) {
      live.touched = live.time;
    }
  };
  const finish = (ending: ActionEnding): LifecycleUpdate => {
    const id = state.live!.request.id;
    state.live = null;
    return { id, ending };
  };
  return {
    state,
    needs(_action, effector) { return footprints[sideOf(effector)]; },
    readiness(view, action, effector, target, around) {
      if (!actions.includes(action)) return { kind: "blocked", reason: "unknown action" };
      if (effector !== "foot.left" && effector !== "foot.right") return { kind: "blocked", reason: "unsupported effector" };
      if (view.down) return { kind: "blocked", reason: "body is down" };
      if (state.live) return { kind: "waiting", reason: "a kick is under way" };
      const at = resolve(view, target, action, effector);
      if (!at) return { kind: "blocked", reason: "target has no aim" };
      const side = sideOf(effector);
      if (swings) {
        const bearing = view.legs.ends[nameOf(otherSide(side))]!.middle;
        return swings[side].readiness({ view, target, around, approach: at, bearing });
      }
      const sole = view.legs.ends[nameOf(side)]!.middle.y;
      // The leg's reach, or, where at the target's height it reaches less far along the ground
      // (from the hip) than the window's far edge, what puts that edge there: the window's shares
      // are of it.
      hipAt.set(...legs[side].hip).applyRotationQuaternionToRef(view.root.rotation, hipAt).addInPlace(view.root.position);
      const reach = reaches[side];
      const rise = at[1] - hipAt.y;
      const level = reach * reach - rise * rise;
      if (at[1] < sole || !(level > 0)) return { kind: "beyond", reason: "target is out of the leg's reach" };
      // A kick driven down does not strike a target above its kicking hip.
      if (drive === "down" && rise > 0) return { kind: "beyond", reason: "target is above the kicking hip" };
      const of = Math.min(reach, Math.sqrt(level) / tuning.alongFar);
      const window = {
        at,
        along: [tuning.alongNear * of, tuning.alongFar * of] as const,
        across: [-tuning.across * of, tuning.across * of] as const,
        facing: tuning.facing,
        speed: tuning.admitSpeed,
        ...(target.kind === "body" ? { on: target.body } : {}),
      };
      const miss = windowMiss(view, window, around.heading);
      return miss === null ? { kind: "ready", window } : { kind: "position", window, reason: miss };
    },
    resume() { state.live = null; },
    start(view, request, around) {
      if (state.live) throw new Error("kick executor already owns an instance");
      const foot = sideOf(request.effector);
      const heading = swings ? view.legs.facing : around.heading;
      // How far the standing sole stands to one side of the centre, across the heading. Further than half the body's own
      // balance, the standing foot first steps in to that, where it stands along the heading: the weight then has no further
      // to go across onto it than from the middle of the body's own balance.
      const standing = view.legs.ends[nameOf(otherSide(foot))]!.middle;
      const centre = view.legs.centre;
      const rx = cos(heading);
      const rz = -sin(heading);
      const across = (standing.x - centre.x) * rx + (standing.z - centre.z) * rz;
      const inward = Math.abs(across) > ownWidth / 2 ? across - Math.sign(across) * ownWidth / 2 : 0;
      const approach = swings && resolve(view, request.target, request.action, request.effector);
      const projection = approach && swings?.[foot].readiness({ view, target: request.target, around, bearing: standing, approach });
      const window = projection?.kind === "ready" || projection?.kind === "position" ? projection.window : null;
      const intercept = window?.strike?.closing ? window.at : null;
      state.live = {
        request: { ...request },
        foot,
        stage: inward ? "gather" : "transfer",
        phase: "prepare",
        time: 0,
        step: 0,
        held: 0,
        heading,
        height: supportHeight(view) - around.lower - tuning.lower,
        bearing: footing(view, otherSide(foot)),
        posture: {},
        intercept: !!intercept,
        aim: intercept ?? [0, 0, 0],
        touched: null,
        withdrawn: false,
        ending: { kind: "completed" },
        gather: inward ? { to: [standing.x - inward * rx, standing.z - inward * rz], lifted: false } : null,
        goals: {},
        from: {},
        paths: {},
        aimHip: 0,
      };
    },
    update(view, continued, _around, dt) {
      const live = state.live;
      if (!live) return [];
      // The feet read where they stand now: the standing sole's outline the centre is held over moves as the body does.
      support.read(view.legs.centre, view.legs.velocity, dt);
      readSupport(feet, feet, middle);
      if (view.down) return [finish({ kind: "interrupted", reason: "body is down" })];
      const request = continued.find((one) => one.id === live.request.id);
      if (!request) live.withdrawn = true;
      const at = live.intercept ? live.aim : resolve(view, (request ?? live.request).target, live.request.action, live.request.effector);
      if (at) live.aim = [at[0], at[1], at[2]];
      if (live.phase === "prepare" && (live.withdrawn || !at)) {
        release(!at ? { kind: "lost", reason: "target is no longer sensed" } : { kind: "cancelled" }, "recenter");
      }
      live.time += dt;
      live.step = dt;
      const foot = live.foot;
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
      // Off the standing sole, the body falls about the sole's nearest point, and that place runs from the point e^(rate t) as far
      // in t s (the pendulum's). It is near enough where, in the time the kicking foot is in the air, it does not run past where
      // that foot stands now: the foot set down again then catches the body. Over the sole it does not run at all.
      const kicking = feet.find((one) => one.side === foot)!;
      const air = path.chamberSeconds + path.extendSeconds + tuning.follow + path.retractSeconds;
      // A free swing does not set the foot back where it started. It cannot
      // count on that spot to catch a transfer still falling off the support.
      const caught = swings ? px === inside[0] && pz === inside[1]
        : hypot(px - inside[0], pz - inside[1]) * exp(rate * air)
          <= hypot(kicking.middle.x - inside[0], kicking.middle.z - inside[1]);
      const bearingReady = support.state.loads[other] > 0 && !support.state.otherSupport && caught;
      switch (live.stage) {
        case "gather": {
          // The step in is over once its foot has swung and the balance stands again, or after `GATHER.most` s; the transfer
          // then reads the standing sole where it landed.
          const step = live.gather!;
          if (view.legs.phase === "swing" && (view.legs.own?.foot ?? nameOf(other)) === nameOf(other)) step.lifted = true;
          if (step.lifted && view.legs.phase === "stand" || live.time >= GATHER.most) {
            live.bearing = footing(view, other);
            stage("transfer");
          }
          break;
        }
        case "transfer": {
          live.held = bearingReady && support.state.speed <= tuning.transferSlow ? live.held + dt : 0;
          // A centre carried out over neither foot (a blow, as a rule) is caught by the balance's own standing, which steps.
          const base = withinSupport(feet, centre.x, centre.z, 0);
          if (base[0] !== centre.x || base[1] !== centre.z) release({ kind: "interrupted", reason: "centre left its base" }, "recenter");
          else if (live.time >= tuning.transferLimit) release({ kind: "stalled", reason: "support transfer deadline" }, "recenter");
          else if (live.held >= tuning.hold) {
            nextPaths(view, "chamber");
            live.phase = "commit";
            // The kicking leg's freedoms, its hip's, knee's and ankle's, held where the drive finds them.
            const joints = [`hip.${foot} `, `knee.${foot} `, `ankle.${foot} `];
            live.posture = Object.fromEntries(Object.entries(view.angles)
              .filter(([channel]) => joints.some((joint) => channel.startsWith(joint))));
          }
          break;
        }
        case "chamber":
          if (live.time >= path.chamberSeconds) nextPaths(view, "extend");
          break;
        case "extend":
          touches(view, live);
          if (live.time >= (live.touched ?? path.extendSeconds) + tuning.follow) nextPaths(view, "retract");
          break;
        case "retract":
          if (live.time >= path.retractSeconds) stage("set");
          break;
        case "set": {
          live.held = view.legs.phase === "stand" && support.state.loads[foot] > 0 ? live.held + dt : 0;
          if (live.held >= tuning.hold) {
            live.phase = "release";
            stage("recenter");
          }
          else if (live.time >= tuning.setLimit) {
            return [finish({ kind: "stalled", reason: `set-down deadline after ${live.ending.reason ?? live.ending.kind}` })];
          }
          break;
        }
        case "recenter":
          live.held = plantedSupport(support.state) ? live.held + dt : 0;
          if (live.held >= tuning.hold) return [finish(live.ending)];
          if (live.time >= tuning.recenterLimit) {
            return [finish({ kind: "stalled", reason: `recenter deadline after ${live.ending.reason ?? live.ending.kind}` })];
          }
          break;
        default: {
          const never: never = live.stage;
          throw new Error(`unknown kick stage ${never}`);
        }
      }
      return [{ id: live.request.id, phase: live.phase, stage: live.stage, holds: footprints[live.foot], ...(at ? { aim: at } : {}) }];
    },
    command(_view, id) {
      const live = state.live;
      if (!live || live.request.id !== id) throw new Error(`kick executor has no instance ${id}`);
      const foot = live.foot;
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
            height: live.height,
            heading: live.heading,
            swing: { foot: nameOf(other), to: live.gather!.to, seconds: GATHER.seconds, lift: GATHER.lift },
          },
        };
      }
      const standing: LegsGoal = {
        walk: null,
        feet: both ? [nameOf("left"), nameOf("right")] : [nameOf(other)],
        centre: own ? null : [
          live.bearing.sole[0] + tuning.ahead * sin(live.heading),
          live.bearing.sole[2] + tuning.ahead * cos(live.heading),
        ],
        height: live.height,
        heading: live.heading,
        // The set-down and the recentre are the balance's own standing, which steps the kicking foot down where it catches
        // what the kick left moving: a pose holds a body only on planted feet, and takes no step; a step back to where the
        // foot stood lands where the body is no longer going.
        ...(own ? {}
          : { pose: { pitch: both ? 0 : tuning.lean, seconds: tuning.transferSeconds,
            ...(both ? {} : { anchors: { [nameOf(other)]: { position: live.bearing.sole, rotation: live.bearing.rotation } } }) } }) };
      if (live.stage === "chamber" || live.stage === "extend" || live.stage === "retract") {
        return { legs: standing, posture: { ...live.posture }, paths: authored(live) };
      }
      return { legs: standing };
    },
  };
}
