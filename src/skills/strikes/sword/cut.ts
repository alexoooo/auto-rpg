import type { BodyView } from "../../../control/body.ts";
import type { FreedomPath } from "../../../control/motor.ts";
import { scalarPathToRef } from "../../../control/point-path.ts";
import { pairedSegment, type Side } from "../../../core/bodies/bilateral.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import { segmentResource, TRUNK_RESOURCE, type Executor, type Resource } from "../../framework/action.ts";
import type { CarriedStrikeMaking } from "../shared/carried-strike.ts";
import { handMotion, handStroke, handTouches, type HandMotion } from "../shared/hand-stroke.ts";
import { eachHand } from "../shared/hands.ts";
import { strikeExecutor, type Stroke } from "../shared/strike-executor.ts";
import { POSED, type Cut, type CutAsk, type CutPath, type SwingAim, type SwingChoice } from "./cut-path.ts";


/** How often a cut chooses its swing again, s. */
const CHOOSES = 1 / 30;

/** How far behind its path up a freedom is, rad, as the blade touches something, where that is what holds it. */
const CAUGHT = .6;

/** How many times its seconds a wind may take, or the drawing back of a blade caught in one. */
const LATE = 2;

/** A freedom's angle and rate, rad and rad/s, as its stage began. */
export type Began = Readonly<Record<string, readonly [angle: number, rate: number]>>;

/** Each freedom's path by channel. */
type Paths = Readonly<Record<string, FreedomPath>>;

/** **How a hand cuts** (`cutExecutor`): what it would meet, where it is wound up to, and how each freedom goes through its swing. */
export interface HandCut extends CutPath {
  readonly times: Pick<Cut, "windSeconds" | "cutSeconds" | "recover" | "pathSeconds" | "follow">;
  /** Where each freedom is to be as it is wound up for the swing `aim`, of those it picks among. */
  wound(aim: SwingAim | null): Pose;
  /** How long the freedom `channel` takes to be wound up, s; `windSeconds` if not given. */
  winds?(channel: string): number;
  /** How near it each freedom is to be for the swing to begin, rad; `POSED` if not given. */
  readonly posed?: number;
  /** How it picks its swing and keeps to what it is thrown at; none, it has the one swing, which goes where it goes. */
  readonly picks?: Picks;
  /** Each freedom `time` into a swing `aim` that `began` as it did, going on from its `last` paths. */
  swung(began: Began, time: number, aim: SwingAim | null, last: Paths): Paths;
  /** How it goes on once a body has stopped its blade; none, it goes on as it was. */
  readonly drawn?: Drawn;
}

/** **How a cut picks among its swings**, as it begins and again every step until it has met something. */
export interface Picks {
  /** The swing that would do most, it being at `was` (null as it begins), `swung` s into its swing (null before). */
  choose(ask: CutAsk, was: SwingAim | null, swung: number | null): SwingChoice;
  /** `aim` moved toward `to` as far as it goes in `dt` s. */
  toward(aim: SwingAim, to: SwingAim, dt: number): SwingAim;
}

/** **A cut drawn on** from where a body stopped its blade. */
export interface Drawn {
  /** How long it takes from there to the end of its swing, s. */
  readonly seconds: number;
  /** Whether what it met has stopped the blade, `time` into its swing. */
  stopped(view: BodyView, time: number, aim: SwingAim | null): boolean;
  /** Each freedom `since` seconds after the blade was stopped with the arm and the trunk at `from`. */
  goes(from: Pose, since: number, aim: SwingAim | null): Paths;
  /** How long it takes to draw a blade back off what caught it as it was wound up, s. */
  readonly back: number;
  /** Each freedom `since` seconds after the blade was caught there with them at `from`. */
  frees(from: Pose, since: number, aim: SwingAim | null): Paths;
}

/** What a cut keeps through one stroke: where each freedom's path in its stage began, and its last step's paths. */
interface CutMotion extends HandMotion {
  from: Began;
  paths: Paths;
  /** The swing it is at, and the one it last chose and is going over to; null, it has but the one. */
  aim: SwingAim | null;
  choice: SwingChoice | null;
  /** The world's clock when it chose it, s. */
  chosen: number;
  /** How far into its wind it winds up from, s: its start, or where its blade was drawn back to off what caught it. */
  winds: number;
  /** How far into its swing a body stopped its blade, or caught it in its wind, s, and each freedom's angle then, once it has. */
  stopped: { readonly at: number; readonly from: Pose } | null;
}

/**
 * **A cut**: the arm and the trunk are wound up, then swung through to the end of the cut, each freedom along a path of its own.
 * The legs are left to whatever walks them.
 */
export function cutExecutor<S>(
  { actions, resolve, hands }: CarriedStrikeMaking<S>, label: string, cutOf: (hand: Side, settings: S) => HandCut,
): Executor {
  const cuts = eachHand(hands, ({ settings }, hand) => cutOf(hand, settings));
  const holding = (hand: Side): readonly Resource[] => Object.freeze([segmentResource(pairedSegment("hand", hand)), TRUNK_RESOURCE]);
  /** A stage begins: each freedom's path goes on from where it is, at its last path's rate. */
  const stage = (view: BodyView, motion: CutMotion): void => {
    motion.from = Object.fromEntries(Object.keys(cuts[motion.hand]!.wound(motion.aim)).map((channel) =>
      [channel, [view.angles[channel] ?? 0, motion.paths[channel]?.rate ?? 0]]));
  };
  /** Whether a freedom is so far behind its path up that what the blade touches holds it (`CAUGHT`). */
  const caught = (view: BodyView, { paths }: CutMotion): boolean =>
    Object.entries(paths).some(([channel, { angle }]) => Math.abs((view.angles[channel] ?? 0) - angle) > CAUGHT);
  /** Its blade is stopped or caught `time` into its stage: where each freedom is. */
  const met = (view: BodyView, { from }: CutMotion, time: number): CutMotion["stopped"] =>
    ({ at: time, from: Object.fromEntries(Object.keys(from).map((channel) => [channel, view.angles[channel]!])) });
  /** Whether each freedom is as near the top of its wind as it turns there. */
  const atTop = (view: BodyView, { hand, aim }: CutMotion): boolean => {
    const { wound, posed = POSED } = cuts[hand]!;
    return Object.entries(wound(aim)).every(([channel, goal]) => Math.abs((view.angles[channel] ?? 0) - goal) <= posed);
  };
  /** Chooses again, by what is seen now, and goes over toward it. */
  const follow = (view: BodyView, { motion, phase, time, step, request: { target } }: Stroke<CutMotion>): void => {
    const { picks } = cuts[motion.hand]!;
    if (!picks || phase === "release" || phase === "commit" && motion.stopped) return;
    if (view.time - motion.chosen > CHOOSES - step / 2) {
      motion.choice = picks.choose({ view, target }, motion.aim, phase === "commit" ? time : null);
      motion.chosen = view.time;
    }
    if (motion.choice!.worth > 0) motion.aim = picks.toward(motion.aim!, motion.choice!.aim, step);
  };
  return strikeExecutor(handStroke<CutMotion>({
    label,
    settle: () => 0,
    recover: (hand) => cuts[hand]!.times.recover,
    holds: { left: holding("left"), right: holding("right") },
    strikesWith: (hand) => hands[hand] !== undefined,
    readiness: (view, hand, { target }) => cuts[hand]!.readiness({ view, target }),
    begin(view, hand, request) {
      const at = resolve(view, request.target, request.action, request.effector)!;
      const choice = cuts[hand]!.picks?.choose({ view, target: request.target }, null, null) ?? null;
      const aim = choice && choice.aim;
      const motion: CutMotion = { ...handMotion(hand), from: {}, paths: {}, aim, choice, chosen: view.time, winds: 0, stopped: null };
      stage(view, motion);
      return { motion, aim: at };
    },
    target: (view, _live, { target, action, effector }) => resolve(view, target, action, effector),
    follow(view, live, at) {
      live.aim = at;
      follow(view, live);
    },
    prepares(view, live) {
      const { motion, time } = live;
      live.stage = "wind";
      // Wound up, it is thrown or let go (`drops`), never held: where he and the foe are going is foreseen already.
      return time >= motion.winds + LATE * cuts[motion.hand]!.times.windSeconds || atTop(view, motion);
    },
    drops(view, { motion }) {
      if (!motion.choice) return null;
      if (motion.choice.worth === 0) return { kind: "lost", reason: "no swing would cut it" };
      return atTop(view, motion) ? null : { kind: "lost", reason: "it was never wound up" };
    },
    strike(view, { motion }) {
      motion.stopped = null;
      stage(view, motion);
    },
    touches: (met) => met?.kind === "body",
    over({ time, motion }, touched) {
      const { times: { cutSeconds, follow = cutSeconds }, drawn } = cuts[motion.hand]!;
      const done = motion.stopped ? time >= motion.stopped.at + drawn!.seconds
        : touched !== null && touched >= follow || time >= cutSeconds;
      return done ? { kind: "completed" } : null;
    },
    command(view, live) {
      const { motion, phase, time } = live;
      const { wound, swung, drawn } = cuts[motion.hand]!;
      switch (phase) {
        case "prepare": {
          // Caught once, it is drawn back once, until nothing holds it or it has had `LATE` times as long, and then wound up from there.
          if (drawn && motion.winds === 0 && handTouches(view, live) && caught(view, motion)) {
            motion.stopped = met(view, motion, time);
            motion.winds = time + drawn.back;
          }
          if (motion.stopped && handTouches(view, live) && time < motion.stopped.at + LATE * drawn!.back) {
            motion.winds = Math.max(motion.winds, time);
          }
          if (motion.stopped && time <= motion.winds) {
            return { paths: motion.paths = drawn!.frees(motion.stopped.from, time - motion.stopped.at, motion.aim) };
          }
          if (motion.stopped) {
            motion.stopped = null;
            stage(view, motion);
          }
          return { paths: motion.paths = windingTo(motion.from, wound(motion.aim), time - motion.winds, cuts[motion.hand]!) };
        }
        case "commit": {
          if (drawn && !motion.stopped && motion.touched !== null && drawn.stopped(view, time, motion.aim)) {
            motion.stopped = met(view, motion, time);
          }
          return { paths: motion.paths = motion.stopped
            ? drawn!.goes(motion.stopped.from, time - motion.stopped.at, motion.aim)
            : swung(motion.from, time, motion.aim, motion.paths) };
        }
        case "release": return {};
        default: {
          const never: never = phase;
          throw new Error(`unknown phase ${never}`);
        }
      }
    },
  }), actions);
}

/** Each freedom of `goals` `time` into its wind to it, that `began` as it did. */
function windingTo(began: Began, goals: Pose, time: number, { times, winds }: HandCut): Record<string, FreedomPath> {
  const { windSeconds, pathSeconds } = times;
  return Object.fromEntries(Object.entries(goals).map(([channel, goal]) => {
    const sampled: [number, number, number] = [0, 0, 0];
    scalarPathToRef(...began[channel]!, goal, time, winds?.(channel) ?? windSeconds, sampled);
    const [angle, rate, acceleration] = sampled;
    return [channel, { angle, rate, acceleration, seconds: pathSeconds }];
  }));
}
