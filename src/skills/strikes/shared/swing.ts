import { segmentResource, LEG_RESOURCE, TRUNK_RESOURCE } from "../../framework/action.ts";
import { supportHeight } from "../../../control/support-reference.ts";
import { handConfiguration } from "../../reach/hand.ts";
import type { Body } from "../../../control/body.ts";
import type { MusclePush } from "../../../control/motor.ts";
import { atan2, cos, sin } from "../../../core/math/real.ts";
import { act, ask, learnerOf, restart, start, stop } from "../../../core/math/learning/learner.ts";
import { steerPushes, type SteerLayout } from "./steer.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import { type BearingEnd, type BodySpec } from "../../../core/bodies/spec/body.ts";
import { footOn } from "../../../control/support.ts";
import type { Executor, TargetResolver } from "../../framework/action.ts";
import { placedHeightFits } from "../../reach/arm-reach.ts";
import type { CarriedHand, CarriedStrikeMaking } from "./carried-strike.ts";
import type { StrikeSettings } from "./strike-skill.ts";
import { faceSteering } from "./face-steering.ts";
import { bodiesClear, clearAhead, quietToStrike, strikeWindow } from "./strike-window.ts";
import { sensedActionTarget } from "../../framework/action-aim.ts";
import { mirrorPushes, timedPushes, validPush, type TimedPush } from "./timed-push.ts";
import { eachHand, trainedHands, type Hands } from "./hands.ts";
import { mirrorPosture, opposite } from "../../../core/bodies/mirror.ts";
import { otherSide, type Side, SIDES } from "../../../core/bodies/bilateral.ts";
import { handMotion, handStroke, handTouches, moveAim, type HandMotion } from "./hand-stroke.ts";
import { strikeExecutor } from "./strike-executor.ts";

/**
 * **A swing's settings.** It is admitted with the body moving no faster than `pace` m/s, facing
 * the target, its head `reach` m from it across the ground (`band` m further at most, `CROWDED`
 * nearer), no more than `aside` m to either side of the line it faces, the target within the arm's
 * height band for its face (`placedHeightFits`), and with `poised` its balance already quiet. From
 * the admission the striking hand's trunk and arm channels `wound` names stand at its angles, rad
 * (the windup); with `footing`, the striking hand's, each foot first steps to its place, m behind
 * the target along the way the head faced it at the admission and to that way's right, and the
 * balance faces that way through the swing; once the feet are placed, the balance is quiet and has
 * stood wound `settle` s, each such channel at its angle or still (`WOUND_WITHIN`), `timed` pushes
 * each channel it names flat out over its own window of the swing (`TimedPush`), the rest held
 * wound.
 * What is one hand's own (`wound`, `timed`, `footing`) is the right's; the left's is its mirror (`mirrorSwing`).
 * The swing ends `follow` s after the hand begins to touch something, or `longest` s after it
 * began; the arm comes back to the guard over `recover` s. With `halts`, it stops a walk at once.
 * With `steered`, a swing whose kind has a steer's layout adds its steer to the pushes through the
 * swing (`steerPushes`): its trainer's, or its record's network's.
 */
export interface Swing {
  readonly pace: number;
  readonly reach: number;
  readonly band: number;
  readonly aside: number;
  readonly poised?: boolean;
  readonly halts?: boolean;
  readonly steered?: boolean;
  readonly settle: number;
  readonly wound: Readonly<Record<string, number>>;
  readonly timed: readonly TimedPush[];
  readonly footing?: SwingFooting;
  readonly follow: number;
  readonly longest: number;
  readonly recover: number;
}

/** Where each foot stands for a swing: m behind the target along the way the body faces it, and to that way's right. */
type SwingFooting = Readonly<Record<Side, readonly [behind: number, right: number]>>;

/** The settings every swing names; the rest are its options. */
const REQUIRED = ["pace", "reach", "band", "aside", "settle", "follow", "longest", "recover"] as const;

/** Every setting a swing may name (`Swing`). */
const SWING_KEYS: readonly (keyof Swing)[] = Object.freeze([...REQUIRED, "poised", "halts", "steered", "wound", "timed", "footing"]);

/**
 * Whether `settings`, some of a swing's, are each valid: its numbers finite and not negative, its
 * pace, reach, band, aside and length positive, its windup's angles finite, its pushes valid and
 * its footing's places finite.
 */
function validSwingPart(settings: Partial<Swing>): boolean {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return false;
  const flag = (value: unknown) => value === undefined || typeof value === "boolean";
  return REQUIRED.every((key) => settings[key] === undefined || Number.isFinite(settings[key]) && settings[key] >= 0)
    && (["pace", "reach", "band", "aside", "longest"] as const).every((key) => settings[key] === undefined || settings[key] > 0)
    && flag(settings.poised) && flag(settings.halts) && flag(settings.steered)
    && (settings.wound === undefined || typeof settings.wound === "object" && settings.wound !== null
      && Object.values(settings.wound).every(Number.isFinite))
    && (settings.timed === undefined || Array.isArray(settings.timed) && settings.timed.every(validPush))
    && (settings.footing === undefined || SIDES.every((foot) => {
      const place = settings.footing![foot];
      return Array.isArray(place) && place.length === 2 && place.every(Number.isFinite);
    }));
}

/**
 * Whether `settings` are a swing's: each it names valid (`validSwingPart`), and every one it must
 * name named, its windup and its pushes too.
 */
export function validSwing(settings: Partial<Swing>): settings is Swing {
  return validSwingPart(settings) && REQUIRED.every((key) => settings[key] !== undefined) && settings.wound !== undefined
    && settings.timed !== undefined;
}

/** Why a body of `spec` cannot take `settings`' windup and pushes, or null: a channel they name that it lacks. */
function swingChannelFault(spec: BodySpec, settings: Partial<Swing>): string | null {
  const channels = new Set(spec.joints.flatMap((joint) => joint.dofs.map((dof) => `${joint.name} ${dof.positive}`)));
  const named = [...Object.keys(settings.wound ?? {}), ...(settings.timed ?? []).map((push) => push.channel)];
  const missing = [...new Set([...named, ...named.map(opposite)].filter((channel) => !channels.has(channel)))];
  return missing.length ? `has no ${missing.join(", ")} to swing` : null;
}

/** A swing's settings for the other hand: its windup and its pushes the other side's, and its feet's places changed over. */
function mirrorSwing(settings: Swing): Swing {
  const { wound, timed, footing } = settings;
  const across = ([behind, right]: SwingFooting[Side]): SwingFooting[Side] => [behind, -right];
  return { ...settings, wound: mirrorPosture(wound), timed: mirrorPushes(timed),
    ...(footing ? { footing: { left: across(footing.right), right: across(footing.left) } } : {}) };
}

/** **The swings' settings** (`StrikeSettings`). */
export const SWING_SETTINGS: StrikeSettings<Swing> = Object.freeze({
  keys: SWING_KEYS,
  validPart: validSwingPart,
  valid: validSwing,
  channelFault: swingChannelFault,
  mirrored: mirrorSwing,
});

/** **A swing's executor as a held strike makes it** (`swingExecutor`). */
export const swingStrike = (making: CarriedStrikeMaking<Swing>): Executor =>
  swingExecutor(making.body, making.guard, making.actions, making.hands, making.resolve, making.layout);

/**
 * When a wound channel has reached its windup: within `WOUND_WITHIN` rad of its angle, or turning
 * slower than `WOUND_STILL` rad/s, as near as the muscles hold it against the item's weight.
 */
const WOUND_WITHIN = 0.1;
const WOUND_STILL = 0.5;

/** What a swing keeps through one stroke. */
interface SwingMotion extends HandMotion {
  /** The way it faces, rad: at its target until its blow begins. */
  face: number;
  /**
   * Where each foot is placed, world (x, z), m, by its end, from the footing and the target and
   * facing at the admission; null with none.
   */
  readonly footing: Record<BearingEnd, [number, number]> | null;
  /** The way the balance faces with a footing, rad: the head's to the target at the admission. */
  readonly heading: number;
  /** Each wound channel's angle last step, rad, by name: how fast it still turns toward its windup. */
  readonly last: Record<string, number>;
  /** Where the target is sensed, world, and how fast it moved over the last step, m/s (`moveAim`): what a steer reads. */
  readonly sensed: [number, number, number];
  readonly aimed: [number, number, number];
  /** Whether a steered swing has read itself before its swing (its one decision over the windup). */
  opened: boolean;
}

/**
 * **A swing**: a carried item's blow thrown on an arc that meets the target with the item's face
 * first (`StrikingFace`: a club's head). Admitted where its window says
 * (`strikeWindow`), it winds the trunk and the striking arm up to its record's angles and, each
 * there or still (`WOUND_WITHIN`), stands quiet there `settle` s; then its schedule pushes each
 * channel it names flat out over its window (`timedPushes`), the arc's speed coming from the windup's range, the face meeting the target
 * where the arc passes it. With a footing, it steps the feet to it and turns the balance to the
 * target before it settles, so the arc starts from the same balance wherever the walk left it.
 * After the swing it brings the arm back to the guard. An attack given up
 * before the swing is dropped; a swing begun is thrown to its end. It has the hand, the trunk and
 * the legs from its windup to its return, and the hand grips throughout. With a `layout` (`SteerLayout`), a
 * `steered` swing's learner runs from its start to its release: it reads itself once as it begins
 * (one decision over the windup, which no steer moves), then every decision interval of its layout
 * through the swing (`steerFeatures`: the target from the striking shoulder, the face from the
 * target, the arm's straight length from the shoulder to the face), and adds the steer,
 * `policy`'s or its trainer's, to its pushes (`steerPushes`).
 */
export function swingExecutor(body: Body, guard: Pose, actions: readonly string[], hands: Hands<CarriedHand<Swing>>,
  resolve: TargetResolver, layout?: SteerLayout): Executor {
  const spec = body.built.spec;
  const clear = bodiesClear(spec);
  const steering = layout ? faceSteering(body, eachHand(hands, ({ face }) => face), layout) : null;
  const state = {
    /**
     * With a layout, its learner (`Learner`), running through a steered swing alone, waiting on a
     * trainer only so steered with no network; null without.
     */
    learner: layout
      ? learnerOf(layout.inputs.length, layout.interval, { running: false, trained: trainedHands(hands) })
      : null,
  };
  const halt = () => { if (state.learner) stop(state.learner); };
  /** The guard but the other hand's channels, which are left to whatever moves it. */
  const guarded = (hand: Side): Pose =>
    Object.fromEntries(Object.entries(guard).filter(([channel]) => !channel.includes(`.${otherSide(hand)} `)));
  return strikeExecutor(handStroke<SwingMotion>({
    label: "a swing",
    settle: (hand) => hands[hand]!.settings.settle,
    recover: (hand) => hands[hand]!.settings.recover,
    state,
    holds: {
      left: [segmentResource("hand.left"), TRUNK_RESOURCE, LEG_RESOURCE],
      right: [segmentResource("hand.right"), TRUNK_RESOURCE, LEG_RESOURCE],
    },
    strikesWith: (hand) => hands[hand] !== undefined,
    readiness(view, hand, { action, effector, target }, around) {
      const { settings, face } = hands[hand]!;
      const at = resolve(view, target, action, effector);
      if (!at) return { kind: "blocked", reason: "target has no aim" };
      if (!placedHeightFits(spec, hand, at[1] - view.head.y, face.point)) {
        return { kind: "blocked", reason: "target is outside the arm's height band" };
      }
      return strikeWindow(view, at, around.heading, {
        standOff: settings.reach,
        band: settings.band,
        aside: settings.aside,
        across: 0,
        pace: settings.pace,
        poised: settings.poised === true,
        clear: clearAhead(view, at, around.heading, sensedActionTarget(view, target), clear),
        ...(target.kind === "body" ? { on: target.body } : {}),
      });
    },
    begin(view, hand, request) {
      const { settings } = hands[hand]!;
      const at = resolve(view, request.target, request.action, request.effector);
      if (!at) throw new Error("a swing's target has no aim");
      const face = atan2(at[0] - view.head.x, at[2] - view.head.z);
      const places = settings.footing;
      // Behind is against the facing (sin, cos) over the ground; right is (cos, -sin).
      const placed = (foot: Side): [number, number] => {
        const [behind, right] = places![foot];
        const ahead = sin(face);
        const along = cos(face);
        return [at[0] - behind * ahead + right * along, at[2] - behind * along - right * ahead];
      };
      if (settings.steered && state.learner) start(state.learner);
      return { aim: [at[0], at[1], at[2]], motion: {
        ...handMotion(hand),
        face,
        footing: places ? { [footOn(spec, "left")]: placed("left"), [footOn(spec, "right")]: placed("right") } : null,
        heading: face,
        last: {},
        sensed: [at[0], at[1], at[2]],
        aimed: [0, 0, 0],
        opened: false,
      } };
    },
    target: (view, _live, { target, action, effector }) => resolve(view, target, action, effector),
    follow(view, live, at) {
      if (live.phase === "prepare") {
        live.aim = [at[0], at[1], at[2]];
        live.motion.face = atan2(at[0] - view.head.x, at[2] - view.head.z);
      }
      moveAim(live.motion.sensed, live.motion.aimed, at, live.step);
    },
    prepares(view, live, around) {
      const { motion } = live;
      // The feet are placed before the balance settles; the legs say so a step after they were asked.
      const set = motion.footing === null || live.stage !== "admitting" && (live.stage === "settle" || around.placed === true);
      live.stage = set ? "settle" : "set";
      let reached = true;
      for (const [channel, angle] of Object.entries(hands[motion.hand]!.settings.wound)) {
        const now = view.angles[channel] ?? 0;
        const was = motion.last[channel];
        if (Math.abs(now - angle) > WOUND_WITHIN && (was === undefined || Math.abs(now - was) > WOUND_STILL * live.step)) reached = false;
        motion.last[channel] = now;
      }
      return set && quietToStrike(view) && reached;
    },
    strike() { if (state.learner?.running) restart(state.learner); },
    touches: () => true,
    over({ motion, time }, touched) {
      const { follow, longest } = hands[motion.hand]!.settings;
      return touched !== null && touched >= follow || time >= longest ? { kind: "completed" } : null;
    },
    returns: halt,
    end: halt,
    command(view, live) {
      const { motion } = live;
      const { hand } = motion;
      const { settings, policy } = hands[hand]!;
      const pushes: MusclePush[] = [];
      if (live.phase === "commit") timedPushes(settings.timed, live.time, live.step, pushes);
      const { learner } = state;
      if (steering && learner?.running && live.phase !== "release") {
        const steer = act(learner, policy);
        if ((live.phase === "commit" || !motion.opened) && ask(learner, live.step)) {
          motion.opened = true;
          steering.read(view, hand, { since: live.time, sensed: motion.sensed, aimed: motion.aimed, touching: handTouches(view, live) },
            learner.inputs);
        }
        if (live.phase === "commit") steerPushes(pushes, steering.channels[hand], steer);
      }
      const configuration = handConfiguration(spec, `hand.${hand}`, "grip");
      return {
        posture: live.phase === "release" ? guarded(hand) : { ...guarded(hand), ...settings.wound },
        pushes,
        ...(configuration ? { configurations: { [`hand.${hand}`]: configuration } } : {}),
        legs: { walk: null, face: motion.face, ...(settings.halts ? { halt: true } : {}), height: supportHeight(view) - live.lower,
          ...(live.phase !== "release" && motion.footing ? { footing: motion.footing, heading: motion.heading } : {}) },
      };
    },
  }), actions);
}
