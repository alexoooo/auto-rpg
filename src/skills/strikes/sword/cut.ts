import type { BodyView } from "../../../control/body.ts";
import type { FreedomPath } from "../../../control/motor.ts";
import { scalarPathToRef } from "../../../control/point-path.ts";
import { pairedSegment, type Side } from "../../../core/bodies/bilateral.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import { segmentResource, TRUNK_RESOURCE, type Executor, type Resource } from "../../framework/action.ts";
import type { CarriedStrikeMaking } from "../shared/carried-strike.ts";
import { handMotion, handStroke, type HandMotion } from "../shared/hand-stroke.ts";
import { strikeExecutor, type Stroke } from "../shared/strike-executor.ts";

/**
 * **A cut's settings**: the poses it goes through, of the arm's and the trunk's freedoms by channel, rad, the right hand's: wound
 * up (`wind`) and at the end of its swing (`end`); how long each way takes, s; how long the hand is left to come back, s; and
 * the response each freedom follows its path with, s.
 */
export interface Cut {
  readonly wind: Pose;
  readonly end: Pose;
  readonly windSeconds: number;
  readonly cutSeconds: number;
  readonly recover: number;
  readonly pathSeconds: number;
}

/** How near each freedom is to where a stage asked it as that stage is done, rad, and how many times its seconds a stage may take. */
const POSED = .15;
const LATE = 2;

/** What a cut keeps through one stroke: where each freedom's path in its stage began, angle and rate, and its last step's paths. */
interface CutMotion extends HandMotion {
  from: Record<string, readonly [number, number]>;
  paths: Record<string, FreedomPath>;
}

/**
 * **A cut**: the arm and the trunk are wound up, then swung through to the end of the cut, each freedom along a path of its own
 * and the swing at its muscles' full strength (`FreedomPath.firm`). The legs are left to whatever walks them.
 */
export function cutExecutor({ actions, resolve, hands }: CarriedStrikeMaking<Cut>, label: string): Executor {
  const settingsOf = (hand: Side): Cut => hands[hand]!.settings;
  const holding = (hand: Side): readonly Resource[] => Object.freeze([segmentResource(pairedSegment("hand", hand)), TRUNK_RESOURCE]);
  const sampled: [number, number, number] = [0, 0, 0];
  /** The stage `live` is in begins: each freedom's path goes on from where it is, at its last path's rate. */
  const stage = (view: BodyView, motion: CutMotion, goals: Pose): void => {
    motion.from = Object.fromEntries(Object.keys(goals).map((channel) =>
      [channel, [view.angles[channel] ?? 0, motion.paths[channel]?.rate ?? 0] as const]));
  };
  const along = ({ motion, time }: Stroke<CutMotion>, goals: Pose, seconds: number, firm: boolean): Record<string, FreedomPath> => {
    const paths: Record<string, FreedomPath> = {};
    for (const [channel, goal] of Object.entries(goals)) {
      const [angle, rate] = motion.from[channel]!;
      scalarPathToRef(angle, rate, goal, time, seconds, sampled);
      paths[channel] = { angle: sampled[0], rate: sampled[1], acceleration: sampled[2], seconds: settingsOf(motion.hand).pathSeconds,
        ...(firm ? { firm } : {}) };
    }
    return paths;
  };
  const posed = (view: BodyView, goals: Pose): boolean =>
    Object.entries(goals).every(([channel, goal]) => Math.abs((view.angles[channel] ?? 0) - goal) <= POSED);
  return strikeExecutor(handStroke<CutMotion>({
    label,
    settle: () => 0,
    recover: (hand) => settingsOf(hand).recover,
    holds: { left: holding("left"), right: holding("right") },
    strikesWith: (hand) => hands[hand] !== undefined,
    readiness: () => ({ kind: "ready" }),
    begin(view, hand, request) {
      const at = resolve(view, request.target, request.action, request.effector)!;
      const motion: CutMotion = { ...handMotion(hand), from: {}, paths: {} };
      stage(view, motion, settingsOf(hand).wind);
      return { motion, aim: at };
    },
    target: (view, _live, { target, action, effector }) => resolve(view, target, action, effector),
    follow: (_view, live, at) => { live.aim = at; },
    prepares(view, live) {
      const { wind, windSeconds } = settingsOf(live.motion.hand);
      live.stage = "wind";
      return posed(view, wind) || live.time >= LATE * windSeconds;
    },
    strike: (view, { motion }) => stage(view, motion, settingsOf(motion.hand).end),
    touches: (met) => met?.kind === "body",
    over: ({ time, motion }) => time >= settingsOf(motion.hand).cutSeconds ? { kind: "completed" } : null,
    command(_view, live) {
      const { motion, phase } = live;
      const { wind, end, windSeconds, cutSeconds } = settingsOf(motion.hand);
      switch (phase) {
        case "prepare": return { paths: motion.paths = along(live, wind, windSeconds, false) };
        case "commit": return { paths: motion.paths = along(live, end, cutSeconds, true) };
        case "release": return {};
        default: {
          const never: never = phase;
          throw new Error(`unknown phase ${never}`);
        }
      }
    },
  }), actions);
}
