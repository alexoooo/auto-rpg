import type { BodyView } from "../../../control/body.ts";
import type { FreedomPath } from "../../../control/motor.ts";
import { scalarPathToRef } from "../../../control/point-path.ts";
import { pairedSegment, type Side } from "../../../core/bodies/bilateral.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import { segmentResource, TRUNK_RESOURCE, type Executor, type Resource } from "../../framework/action.ts";
import type { CarriedStrikeMaking } from "../shared/carried-strike.ts";
import { handMotion, handStroke, type HandMotion } from "../shared/hand-stroke.ts";
import { eachHand } from "../shared/hands.ts";
import { strikeExecutor } from "../shared/strike-executor.ts";
import { POSED, type Cut, type CutAsk, type CutPath } from "./cut-path.ts";

/** How many times its seconds a wind may take. */
const LATE = 2;

/** A freedom's angle and rate, rad and rad/s, as its stage began. */
export type Began = Readonly<Record<string, readonly [angle: number, rate: number]>>;

/** **How a hand cuts** (`cutExecutor`): what it would meet, where it is wound up to, and how each freedom goes through its swing. */
export interface HandCut extends CutPath {
  readonly times: Pick<Cut, "windSeconds" | "cutSeconds" | "recover" | "pathSeconds" | "follow">;
  /** Where each freedom is to be as it is wound up. */
  readonly wound: Pose;
  /** How near it each freedom is to be for the swing to begin, rad; `POSED` if not given. */
  readonly posed?: number;
  /** How much further out than its own path its swing goes, m, as it begins; none, it has the one path. */
  outward?(ask: CutAsk): number;
  /** Each freedom `time` into a swing that `began` as it did and goes `out` m further out than its own path. */
  swung(began: Began, time: number, out: number): Readonly<Record<string, FreedomPath>>;
  /** How it goes on once a body has stopped its blade; none, it goes on as it was. */
  readonly drawn?: Drawn;
}

/** **A cut drawn on** from where a body stopped its blade. */
export interface Drawn {
  /** How long it takes from there to the end of its swing, s. */
  readonly seconds: number;
  /** Whether what it met has stopped the blade, `time` into its swing. */
  stopped(view: BodyView, time: number): boolean;
  /** Each freedom `since` seconds after the blade was stopped with the arm and the trunk at `from`. */
  goes(from: Pose, since: number): Readonly<Record<string, FreedomPath>>;
}

/** What a cut keeps through one stroke: where each freedom's path in its stage began, and its last step's paths. */
interface CutMotion extends HandMotion {
  from: Began;
  paths: Readonly<Record<string, FreedomPath>>;
  /** How much further out than its own path its swing goes, m. */
  out: number;
  /** How far into its swing a body stopped its blade, s, and each freedom's angle then, once one has. */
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
    motion.from = Object.fromEntries(Object.keys(cuts[motion.hand]!.wound).map((channel) =>
      [channel, [view.angles[channel] ?? 0, motion.paths[channel]?.rate ?? 0]]));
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
      const motion: CutMotion = { ...handMotion(hand), from: {}, paths: {}, out: 0, stopped: null };
      stage(view, motion);
      return { motion, aim: at };
    },
    target: (view, _live, { target, action, effector }) => resolve(view, target, action, effector),
    follow: (_view, live, at) => { live.aim = at; },
    prepares(view, live) {
      const { motion, time } = live;
      const { times, wound, posed = POSED } = cuts[motion.hand]!;
      live.stage = "wind";
      return time >= LATE * times.windSeconds
        || Object.entries(wound).every(([channel, goal]) => Math.abs((view.angles[channel] ?? 0) - goal) <= posed);
    },
    strike(view, { motion, request: { target } }) {
      stage(view, motion);
      motion.out = cuts[motion.hand]!.outward?.({ view, target }) ?? 0;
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
      const { times, wound, swung, drawn } = cuts[motion.hand]!;
      switch (phase) {
        case "prepare": return { paths: motion.paths = windingTo(motion.from, wound, time, times) };
        case "commit": {
          if (drawn && !motion.stopped && motion.touched !== null && drawn.stopped(view, time)) {
            const from = Object.fromEntries(Object.keys(motion.from).map((channel) => [channel, view.angles[channel]!]));
            motion.stopped = { at: time, from };
          }
          return { paths: motion.paths = motion.stopped
            ? drawn!.goes(motion.stopped.from, time - motion.stopped.at)
            : swung(motion.from, time, motion.out) };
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

/** Each freedom of `goals` `time` into a wind of `windSeconds` to it, that `began` as it did. */
function windingTo(began: Began, goals: Pose, time: number, { windSeconds, pathSeconds }: HandCut["times"]): Record<string, FreedomPath> {
  return Object.fromEntries(Object.entries(goals).map(([channel, goal]) => {
    const sampled: [number, number, number] = [0, 0, 0];
    scalarPathToRef(...began[channel]!, goal, time, windSeconds, sampled);
    const [angle, rate, acceleration] = sampled;
    return [channel, { angle, rate, acceleration, seconds: pathSeconds }];
  }));
}
