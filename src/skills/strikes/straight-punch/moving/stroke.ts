import type { Body, BodyView } from "../../../../control/body.ts";
import type { MusclePush } from "../../../../control/motor.ts";
import type { Pose } from "../../../../core/bodies/spec/pose.ts";
import type { Side } from "../../../../core/bodies/bilateral.ts";
import { chainTo } from "../../../../control/kinematics.ts";
import { channelName } from "../../../../core/bodies/muscle/driver.ts";
import { segmentResource, TRUNK_RESOURCE } from "../../../framework/action.ts";
import type { Goal, StrokeReach, ThrowMaker, TrunkAt } from "../../shared/straight-drive.ts";

/** What `moving`'s stroke is given each step (`drive`). */
interface StrokeAt {
  readonly view: BodyView;
  readonly since: number;
  readonly touched: number | null;
  readonly guard: Pose;
  /** What the stroke keeps from step to step of one commit: whether its arm is thrown at once (`Stroke.nearer`), null until its first step says. */
  readonly kept: { near: boolean | null };
  /** How far past the target the fist is steered toward, m (`StraightDrive.through`, its record's). */
  readonly through: number;
  /** How long after the arm is thrown its elbow is, s (`StraightDrive.elbow`, its record's). */
  readonly elbow: number;
  /** How it times and drives its blow (`Stroke`). */
  readonly stroke: Stroke;
  /** The other arm's channels, driven to the guard through the blow (`StraightDrive.guarded`); none where the guard has that arm. */
  readonly other: readonly string[];
  /** The arm's pose with its striking point `out(apart, along)` m from the shoulder on the line to the target, the `trunk` as it stands or turned (`StraightTechnique`'s `reach`). */
  reach(out: (apart: number, along: number) => number, trunk: TrunkAt): StrokeReach;
}

/** The channels of `hand`'s arm: its chain from the first joint off its effector's base (the shoulder) to the hand. */
const armOf = (body: Body, hand: Side): readonly string[] => {
  const segment = `hand.${hand}`, base = body.built.spec.effectors?.find((effector) => effector.segment === segment)?.base;
  const chain = chainTo(body.built, body.built.segments.get(segment)!), from = chain.findIndex((joint) => joint.spec.parent === base);
  return chain.slice(Math.max(0, from)).flatMap((joint) => joint.dofs.map((_dof, k) => channelName(joint, k)));
};

/** The channels of the limbs `body` bears on, the arms of `hands` apart: each end's chain from the joint it begins at. */
const borneOf = (body: Body, hands: readonly Side[]): ReadonlySet<string> => new Set((body.built.spec.ends ?? []).filter((end) => !hands.some((hand) => end.segment === `hand.${hand}`)).flatMap((end) => {
  const chain = chainTo(body.built, body.built.segments.get(end.segment)!), from = "from" in end ? chain.findIndex((joint) => joint.spec.name === end.from) : 0;
  return chain.slice(Math.max(0, from)).flatMap((joint) => joint.dofs.map((_dof, k) => channelName(joint, k)));
}));

/**
 * **`moving`'s throw** (`Throw`): its stroke (`drive`), steered as the drive is after it where
 * its settings are `steered`, on legs it leaves to whatever walks them. It holds its hand and the
 * trunk and no legs, gives the legs no goal (no stand, halt or height, no turn of the hips and no
 * shift of the weight), and begins its stroke `settle` s after it starts, whatever the stance
 * does under it; of the guard it returns to and of its pushes it asks its own arm's and the
 * trunk's channels, and none of a limb the body bears on (`BodySpec.ends`, `borneOf`). It is
 * touched by the body it is thrown at, not by a guard it drives through. With `guarded`, it holds
 * the other hand too and drives that arm to its guard pose through the blow (`drive`), so the
 * trunk's turn does not fling it back.
 */
export const MOVING_THROW: ThrowMaker = ({ body, guard, technique, settings, policy }) => {
  const guarded = settings.guarded === true;
  const sides = { left: [segmentResource("hand.left"), TRUNK_RESOURCE, ...(guarded ? [segmentResource("hand.right")] : [])],
    right: [segmentResource("hand.right"), TRUNK_RESOURCE, ...(guarded ? [segmentResource("hand.left")] : [])] };
  // An arm the stroke holds is not left to the body's bearing: with `guarded`, neither hand's.
  const borne = { left: borneOf(body, guarded ? ["left", "right"] : ["left"]), right: borneOf(body, guarded ? ["left", "right"] : ["right"]) };
  const other = { left: guarded ? armOf(body, "right") : [], right: guarded ? armOf(body, "left") : [] };
  const state: StrokeAt["kept"] = { near: null }, stroke = strokeOf(settings);
  return {
    state,
    holds: (hand) => sides[hand],
    quiet: () => true,
    begin() { state.near = null; },
    touches: (met) => !(met?.kind === "body" && met.guard),
    drive(view, hand, since, touched, pushes) {
      const posture = drive({ view, since, touched, guard, kept: state, through: settings.through, elbow: settings.elbow, stroke, other: other[hand], reach: (out, trunk) => technique.reach(view, hand, { out, trunk }) }, pushes);
      if (settings.steered) technique.steer(view, hand, since, pushes, policy);
      return posture;
    },
    done: (since, touched) => touched !== null ? touched >= settings.follow : since >= settings.longest,
    leaves: (hand) => borne[hand],
    legs: () => null,
  };
};

/** How the stroke times and drives its blow, each its record's where set (`StraightDrive`), else its own (`STROKE`). */
interface Stroke {
  /** How much nearer than the straight arm the target must be at the fire to throw the arm at once, m; else how long the trunk goes first, s. */
  readonly nearer: number;
  readonly turning: number;
  /** The fist's speed along the line it is steered toward, m/s, and how far ahead of it, s, its pose is solved. */
  readonly speed: number;
  readonly ahead: number;
  /** The fastest an arm's freedom is driven, rad/s; the trunk's. */
  readonly armSpeed: number;
  readonly trunkSpeed: number;
}
/** The stroke's own timing and speeds, where its record sets none (`Stroke`). */
const STROKE: Stroke = Object.freeze({ nearer: 0.03, turning: 0.14, speed: 10, ahead: 0.02, armSpeed: 40, trunkSpeed: 20 });
/** The stroke of a record's `settings`: each it sets, else the stroke's own (`STROKE`). */
const strokeOf = (settings: Partial<Stroke>): Stroke => ({ nearer: settings.nearer ?? STROKE.nearer, turning: settings.turning ?? STROKE.turning,
  speed: settings.speed ?? STROKE.speed, ahead: settings.ahead ?? STROKE.ahead, armSpeed: settings.armSpeed ?? STROKE.armSpeed, trunkSpeed: settings.trunkSpeed ?? STROKE.trunkSpeed });
/** The chest's and the waist's turn asked, rad: past either's range, so each is driven to its stop. */
const TURN = 1;
/** Within this of its goal a trunk freedom is held there, rad. */
const NEAR = 0.02;

/**
 * **`moving`'s stroke**: a punch that meets its target fast and held. Read on a target that stands,
 * the drive's stroke met it either fast (5 to 6 m/s) with about a kilogram behind the fist, its
 * muscles a torque source that gives the arm no strength against the blow, or held (15 to 24 kg)
 * at the end of its travel, slowed to 3 m/s: never both, a clean blow under half a hit point.
 *
 * - **The trunk** turns, chest and waist driven to their stops the way that brings the striking
 *   shoulder forward, and leans to the drive's lean, from the fire and on through the touch.
 * - **The arm**, at the fire, is thrown at once where the straight arm already reaches the target
 *   (the target no further from the shoulder than the arm less `nearer`); else it is held while
 *   the trunk brings the shoulder in, and thrown `turning` s after the fire, the turn done. An
 *   arm thrown while the trunk still turns stalls the turn and pushes the shoulder back (the turn's
 *   muscles are weaker than the throw), and its fist ends short.
 * - **Thrown**, the fist is steered along the line from the shoulder to the target: each step the
 *   arm's pose is solved for the fist `speed` × `ahead` m further along that line than it stands
 *   (no further than its record's `through` m past the target), with the trunk as it stands, and each of the
 *   arm's freedoms is pushed at full level toward the speed that would reach that pose in `ahead`
 *   s (no faster than `armSpeed`), the elbow flat out toward its pose, never braked short of it,
 *   from its record's `elbow` s after the arm is thrown and held where it is until then: so the
 *   upper arm lifts the fist to a line that rises before the forearm opens along it, where an
 *   elbow opened first swings the fist forward at the height of the elbow.
 * - **Held**: from the fist's first touch of the body (a guard it drives through), the arm is held
 *   where it is at full strength, speed nought, for its record's `follow` s, a strut with the
 *   turning trunk behind it.
 * - **Done** `follow` s after its first touch, or its record's `longest` s after the fire with none.
 * - **Its joints** as its reach names them (`StrokeReach`): the trunk's turns, chest and waist, and
 *   the elbow.
 *
 * On a Warrior at a target that stands, swept from 0.45 to 1.2 m trunk to trunk: thrown at once it
 * lands 0.6 to 0.9 hp from 0.67 to 0.70 m; trunk first, 0.5 to 1.5 hp from 0.75 to 0.87 m, the fist
 * at 5 to 7 m/s, the elbow bent 30 to 60 degrees; between and beside them blows of 0.3 to 0.5 hp.
 */
function drive(at: StrokeAt, pushes: MusclePush[]): Pose {
  const { view, touched, kept, stroke } = at, posture: Record<string, number> = { ...at.guard };
  const reached = at.reach((apart, along) => Math.min(apart + at.through, Math.max(0, along) + stroke.speed * stroke.ahead), "standing"), pose = reached.pose;
  const trunk: Goal[] = [];
  for (const goal of reached.trunk) {
    if (!reached.turns.includes(goal.channel)) { trunk.push(goal); continue; }
    const sense = Math.sign(goal.angle) || 1;
    for (const channel of reached.turns) trunk.push({ channel, angle: sense * TURN });
  }
  const held = (channel: string) => pushes.push({ channel, sense: 1, level: 1, speed: 0 });
  const toward = (goal: Goal, speed: number) => {
    const error = goal.angle - (view.angles[goal.channel] ?? 0), v = Math.max(-speed, Math.min(speed, error / stroke.ahead));
    pushes.push({ channel: goal.channel, sense: v >= 0 ? 1 : -1, level: 1, speed: v });
  };
  for (const goal of [...trunk, ...pose]) posture[goal.channel] = goal.angle;
  // The other arm, where the stroke holds it, is driven to its guard pose and held there, whatever the trunk does.
  for (const channel of at.other) {
    const angle = at.guard[channel];
    if (angle === undefined) continue;
    if (Math.abs(angle - (view.angles[channel] ?? 0)) <= NEAR) held(channel);
    else toward({ channel, angle }, stroke.armSpeed);
  }
  for (const goal of trunk) {
    if (Math.abs(goal.angle - (view.angles[goal.channel] ?? 0)) <= NEAR) held(goal.channel);
    else toward(goal, stroke.trunkSpeed);
  }
  if (touched !== null) {
    for (const goal of pose) held(goal.channel);
    return posture;
  }
  kept.near ??= reached.apart <= reached.arm - stroke.nearer;
  if (!kept.near && at.since < stroke.turning) {
    for (const goal of pose) held(goal.channel);
    return posture;
  }
  const opened = at.since >= (kept.near ? 0 : stroke.turning) + at.elbow;
  for (const goal of pose) {
    if (reached.elbow.has(goal.channel) && !opened) held(goal.channel);
    else if (reached.elbow.has(goal.channel)) {
      const sense = goal.angle >= (view.angles[goal.channel] ?? 0) ? 1 : -1;
      pushes.push({ channel: goal.channel, sense, level: 1, speed: sense * stroke.armSpeed });
    } else toward(goal, stroke.armSpeed);
  }
  return posture;
}
