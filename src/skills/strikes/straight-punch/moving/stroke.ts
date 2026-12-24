import type { Body, BodyView } from "../../../../control/body.ts";
import type { MusclePush } from "../../../../control/motor.ts";
import type { Pose } from "../../../../core/bodies/spec/pose.ts";
import type { Side } from "../../../../core/bodies/bilateral.ts";
import { chainTo } from "../../../../control/kinematics.ts";
import { channelName } from "../../../../core/bodies/muscle/driver.ts";
import { segmentResource, TRUNK_RESOURCE } from "../../../framework/action.ts";
import type { Goal, StrokeReach, ThrowMaker, TrunkAt } from "../../shared/straight-drive.ts";
import { guardRestOf } from "../../../guard/shared/guard.ts";

/** What `moving`'s stroke is given each step (`drive`). */
interface StrokeAt {
  readonly view: BodyView;
  /** How long after the fire it is, s; and the stroke's own time then (`MOVING_THROW`). */
  readonly since: number;
  time(since: number): number;
  readonly touched: number | null;
  readonly guard: Pose;
  /**
   * What the stroke keeps from step to step of one commit: whether its arm is thrown as its target
   * is in reach (`Stroke.nearer`), null until its first step says; when it was thrown, s after
   * the fire, null until it is; how its trunk was turned at the last step, rad a channel, and when;
   * how far along its line its fist stood at the last step its elbow was open, m, and when; whether it has been as
   * fast as `Stroke.spent` there; and when it slowed under it since, null while it has not.
   */
  readonly kept: {
    near: boolean | null;
    thrown: number | null;
    turn: { readonly angles: readonly number[]; readonly since: number } | null;
    out: { readonly along: number; readonly since: number } | null;
    sped: boolean;
    slowed: number | null;
  };
  /** How far past the target the fist is steered toward, m (`StraightDrive.through`, its record's). */
  readonly through: number;
  /** How long after the arm is thrown its elbow is, s (`StraightDrive.elbow`, its record's). */
  readonly elbow: number;
  /** How it times and drives its blow (`Stroke`). */
  readonly stroke: Stroke;
  /**
   * The arm's pose with its striking point `out(apart, along)` m from the shoulder on the line to
   * the target, the `trunk` as it stands or turned (`StraightTechnique`'s `reach`).
   */
  reach(out: (apart: number, along: number) => number, trunk: TrunkAt): StrokeReach;
}

/** The channels of the limbs `body` bears on, the arms of `hands` apart: each end's chain from the joint it begins at. */
const borneOf = (body: Body, hands: readonly Side[]): ReadonlySet<string> => new Set((body.built.spec.ends ?? [])
  .filter((end) => !hands.some((hand) => end.segment === `hand.${hand}`)).flatMap((end) => {
  const chain = chainTo(body.built, body.built.segments.get(end.segment)!);
  const from = "from" in end ? chain.findIndex((joint) => joint.spec.name === end.from) : 0;
  return chain.slice(Math.max(0, from)).flatMap((joint) => joint.dofs.map((_dof, k) => channelName(joint, k)));
}));

/**
 * **`moving`'s throw** (`Throw`): its stroke (`drive`), steered as the drive is after it where
 * its settings are `steered`, on legs it leaves to whatever walks them. It holds its hand and the
 * trunk and no legs, gives the legs no goal (no stand, halt or height, no turn of the hips and no
 * shift of the weight), and begins its stroke `settle` s after it starts, whatever the balance
 * does under it; of the guard it returns to and of its pushes it asks its own arm's and the
 * trunk's channels, and none of a limb the body bears on (`BodySpec.ends`, `borneOf`). It is
 * touched by the body it is thrown at, not by a guard it drives through. With `guarded`, it holds
 * the other hand too, in every phase, at the guard's own place for it before the head
 * (`guardRestOf`), so neither the trunk's turn nor its lean takes it from the face.
 */
export const MOVING_THROW: ThrowMaker = ({ body, guard, technique, settings }) => {
  const guarded = settings.guarded === true;
  const sides = { left: [segmentResource("hand.left"), TRUNK_RESOURCE, ...(guarded ? [segmentResource("hand.right")] : [])],
    right: [segmentResource("hand.right"), TRUNK_RESOURCE, ...(guarded ? [segmentResource("hand.left")] : [])] };
  // An arm the stroke holds is not left to the body's bearing: with `guarded`, neither hand's.
  const borne = {
    left: borneOf(body, guarded ? ["left", "right"] : ["left"]),
    right: borneOf(body, guarded ? ["left", "right"] : ["right"]),
  };
  // The other hand's guard, where it holds it: where the guard's posture puts it before the head.
  const rests = guarded ? { left: guardRestOf(body.built.spec, "hand.right"), right: guardRestOf(body.built.spec, "hand.left") } : null;
  const state: StrokeAt["kept"] = { near: null, thrown: null, turn: null, out: null, sped: false, slowed: null };
  const stroke = strokeOf(settings);
  const waits = (): boolean => !state.near && state.thrown === null;
  // The stroke's own time `since` s after the fire: where the trunk's turn throws the arm, that is `turning` whenever it comes.
  const time = (since: number): number => {
    if (state.near || stroke.turned === null) return since;
    return state.thrown === null ? Math.min(since, stroke.turning) : stroke.turning + since - state.thrown;
  };
  return {
    state,
    holds: sides,
    leaves: borne,
    quiet: () => true,
    begin() {
      state.near = null;
      state.thrown = null;
      state.turn = null;
      state.out = null;
      state.sped = false;
      state.slowed = null;
    },
    touches: (met) => !(met?.kind === "body" && met.guard),
    drive(view, hand, since, touched, pushes) {
      const posture = drive({
        view,
        since,
        time,
        touched,
        guard,
        kept: state,
        through: settings.through,
        elbow: settings.elbow,
        stroke,
        reach: (out, trunk) => technique.reach(view, hand, { out, trunk }),
      }, pushes);
      if (settings.steered) technique.steer(view, hand, time(since), pushes);
      return posture;
    },
    waits,
    ending(since, touched) {
      const met = touched ?? (state.slowed === null ? null : since - state.slowed);
      if (met !== null && met >= settings.follow || touched === null && time(since) >= settings.longest) return { kind: "completed" };
      if (!waits() || since < WAIT_LIMIT) return null;
      return { kind: "stalled", reason: "its trunk did not turn" };
    },
    effectors: (view, hand) => rests ? { [hand === "left" ? "hand.right" : "hand.left"]: rests[hand](view) } : null,
    legs: () => null,
  };
};

/** How the stroke times and drives its blow, each its record's where set (`StraightDrive`), else its own (`STROKE`). */
interface Stroke {
  /**
   * How much nearer than the straight arm the target must be at the fire to throw the arm at once,
   * m; else how long the trunk goes first, s.
   */
  readonly nearer: number;
  readonly turning: number;
  /**
   * How far short of its stop the trunk's turn may be as the arm is thrown, rad, its channels'
   * together, the turn at rest there; null, thrown by the clock (`turning`).
   */
  readonly turned: number | null;
  /**
   * The fist's speed out along its line, m/s, under which a blow that has been faster is spent, and done as one that
   * touched is; null, it drives on to its record's `longest`.
   */
  readonly spent: number | null;
  /** The fist's speed along the line it is steered toward, m/s, and how far ahead of it, s, its pose is solved. */
  readonly speed: number;
  readonly ahead: number;
  /** The fastest an arm's freedom is driven, rad/s; the trunk's. */
  readonly armSpeed: number;
  readonly trunkSpeed: number;
  /**
   * How far the elbow is bent while the arm waits for the trunk, rad, and how fast it is taken there, rad/s; null, held as it
   * is. A punch thrown from an elbow left open by the last one has no way to gather speed.
   */
  readonly coil: number | null;
  readonly coiling: number;
  /** Whether the elbow is bent so again from the touch on, the fist drawn back for the next punch; else the arm is held there. */
  readonly draws: boolean;
}
/** The stroke's own timing and speeds, where its record sets none (`Stroke`). */
const STROKE: Stroke = Object.freeze({
  nearer: 0.03, turning: 0.14, turned: null, spent: null, speed: 10, ahead: 0.02, armSpeed: 40, trunkSpeed: 20,
  coil: null, coiling: 40, draws: false,
});
/** The stroke of a record's `settings`: each it sets, else the stroke's own (`STROKE`). */
const strokeOf = (settings: Partial<Stroke>): Stroke => ({
  nearer: settings.nearer ?? STROKE.nearer,
  turning: settings.turning ?? STROKE.turning,
  turned: settings.turned ?? STROKE.turned,
  spent: settings.spent ?? STROKE.spent,
  speed: settings.speed ?? STROKE.speed,
  ahead: settings.ahead ?? STROKE.ahead,
  armSpeed: settings.armSpeed ?? STROKE.armSpeed,
  trunkSpeed: settings.trunkSpeed ?? STROKE.trunkSpeed,
  coil: settings.coil ?? STROKE.coil,
  coiling: settings.coiling ?? STROKE.coiling,
  draws: settings.draws ?? STROKE.draws,
});
/** The chest's and the waist's turn asked, rad: past either's range, so each is driven to its stop. */
const TURN = 1;
/** Within this of its goal a trunk freedom is held there, rad; and moving no more than this over `Stroke.ahead`, its turn is at rest. */
const NEAR = 0.02;
/** The longest the arm waits for its trunk to turn, s after the fire; past it the punch gives up. */
const WAIT_LIMIT = 0.5;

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
 *   the trunk brings the shoulder in, and thrown `turning` s after the fire, the turn done from a
 *   ready stance; or with `turned`, once the turn is that near its stop and at rest there (`NEAR`),
 *   however it stood at the fire, and given up where `WAIT_LIMIT` s do not bring it there. An
 *   arm thrown while the trunk still turns stalls the turn and pushes the shoulder back (the turn's
 *   muscles are weaker than the throw), and its fist ends short: of a fresh punch's blows, thrown
 *   0.2 rad short of the stop one took 1.9% of a life, as the turn came within 0.05 of it 2.5%, and
 *   0.03 s later 3.6%.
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
 *   turning trunk behind it; with `draws`, its elbow is bent again from there, the blow's harm done as it touched.
 * - **Done** `follow` s after its first touch, or after its fist has slowed (`Stroke.spent`) whatever stopped it; with
 *   neither, its record's `longest` s of the stroke's own time.
 * - **Its joints** as its reach names them (`StrokeReach`): the trunk's turns, chest and waist, and
 *   the elbow.
 *
 * On a Warrior at a target that stands, swept from 0.45 to 1.2 m trunk to trunk: thrown at once it
 * lands 0.6 to 0.9 hp from 0.67 to 0.70 m; trunk first, 0.5 to 1.5 hp from 0.75 to 0.87 m, the fist
 * at 5 to 7 m/s, the elbow bent 30 to 60 degrees; between and beside them blows of 0.3 to 0.5 hp.
 */
function drive(at: StrokeAt, pushes: MusclePush[]): Pose {
  const { view, touched, kept, stroke } = at;
  const posture: Record<string, number> = { ...at.guard };
  const reached = at.reach((apart, along) => Math.min(apart + at.through, Math.max(0, along) + stroke.speed * stroke.ahead), "standing");
  const pose = reached.pose;
  const trunk: Goal[] = [];
  let left = 0;
  for (const goal of reached.trunk) {
    if (!reached.turns.some(({ channel }) => channel === goal.channel)) {
      trunk.push(goal);
      continue;
    }
    const sense = Math.sign(goal.angle) || 1;
    for (const { channel, min, max } of reached.turns) {
      trunk.push({ channel, angle: sense * TURN });
      left += Math.max(0, sense * ((sense > 0 ? max : min) - (view.angles[channel] ?? 0)));
    }
  }
  const hold = (channel: string) => pushes.push({ channel, sense: 1, level: 1, speed: 0 });
  const toward = (goal: Goal, speed: number) => {
    const error = goal.angle - (view.angles[goal.channel] ?? 0);
    const v = Math.max(-speed, Math.min(speed, error / stroke.ahead));
    pushes.push({ channel: goal.channel, sense: v >= 0 ? 1 : -1, level: 1, speed: v });
  };
  for (const goal of [...trunk, ...pose]) posture[goal.channel] = goal.angle;
  for (const goal of trunk) {
    if (Math.abs(goal.angle - (view.angles[goal.channel] ?? 0)) <= NEAR) hold(goal.channel);
    else toward(goal, stroke.trunkSpeed);
  }
  const wait = (bends: boolean) => {
    for (const { channel } of pose) {
      if (bends && stroke.coil !== null && reached.elbow.has(channel)) toward({ channel, angle: stroke.coil }, stroke.coiling);
      else hold(channel);
    }
    return posture;
  };
  if (touched !== null) return wait(stroke.draws);
  kept.near ??= reached.apart <= reached.arm - stroke.nearer;
  const last = kept.turn;
  const turn = kept.turn = { angles: reached.turns.map(({ channel }) => view.angles[channel] ?? 0), since: at.since };
  const rests = last !== null
    && turn.angles.every((angle, k) => Math.abs(angle - last.angles[k]!) * stroke.ahead <= NEAR * (turn.since - last.since));
  if (stroke.turned === null ? at.since >= stroke.turning : rests && left <= stroke.turned) kept.thrown ??= at.since;
  if (!kept.near && kept.thrown === null) return wait(true);
  const opened = at.time(at.since) >= (kept.near ? 0 : stroke.turning) + at.elbow;
  if (opened && stroke.spent !== null) {
    const was = kept.out;
    kept.out = { along: reached.along, since: at.since };
    if (was !== null && reached.along - was.along >= stroke.spent * (at.since - was.since)) {
      kept.sped = true;
      kept.slowed = null;
    } else if (kept.sped) kept.slowed ??= at.since;
  }
  for (const goal of pose) {
    if (reached.elbow.has(goal.channel) && !opened) hold(goal.channel);
    else if (reached.elbow.has(goal.channel)) {
      const sense = goal.angle >= (view.angles[goal.channel] ?? 0) ? 1 : -1;
      pushes.push({ channel: goal.channel, sense, level: 1, speed: sense * stroke.armSpeed });
    } else toward(goal, stroke.armSpeed);
  }
  return posture;
}
