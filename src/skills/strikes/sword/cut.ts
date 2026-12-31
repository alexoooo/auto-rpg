import type { BodyView } from "../../../control/body.ts";
import type { FreedomPath } from "../../../control/motor.ts";
import { scalarPathToRef } from "../../../control/point-path.ts";
import { pairedSegment, type Side } from "../../../core/bodies/bilateral.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import { segmentResource, TRUNK_RESOURCE, type Executor, type Resource } from "../../framework/action.ts";
import type { CarriedStrikeMaking } from "../shared/carried-strike.ts";
import { handMotion, handStroke, type HandMotion } from "../shared/hand-stroke.ts";
import { eachHand } from "../shared/hands.ts";
import { strikeExecutor, type Stroke } from "../shared/strike-executor.ts";
import { cutPath, POSED, spanOf, type Cut } from "./cut-path.ts";

/** How many times its seconds a wind may take. */
const LATE = 2;

/** What a cut keeps through one stroke: where each freedom's path in its stage began, angle and rate, and its last step's paths. */
interface CutMotion extends HandMotion {
  from: Record<string, readonly [number, number]>;
  paths: Record<string, FreedomPath>;
}

/**
 * **A cut**: the arm and the trunk are wound up, then swung through to the end of the cut, each freedom along a path of its own
 * (`spanOf`) and the swing at its muscles' full strength (`FreedomPath.firm`). The legs are left to whatever walks them, but
 * for the hips, which the feet turn with the cut where its settings say (`Cut.hips`).
 */
export function cutExecutor({ body, actions, resolve, hands }: CarriedStrikeMaking<Cut>, label: string): Executor {
  const paths = eachHand(hands, ({ settings }, hand) => cutPath(body.built.spec, hand, settings));
  const settingsOf = (hand: Side): Cut => hands[hand]!.settings;
  const holding = (hand: Side): readonly Resource[] => Object.freeze([segmentResource(pairedSegment("hand", hand)), TRUNK_RESOURCE]);
  const sampled: [number, number, number] = [0, 0, 0];
  /** The stage `live` is in begins: each freedom's path goes on from where it is, at its last path's rate. */
  const stage = (view: BodyView, motion: CutMotion, goals: Pose): void => {
    motion.from = Object.fromEntries(Object.keys(goals).map((channel) =>
      [channel, [view.angles[channel] ?? 0, motion.paths[channel]?.rate ?? 0] as const]));
  };
  /** A path for each freedom of `goals`, each as `sample` leaves it in `sampled`. */
  const pathsOf = (goals: Pose, seconds: number, firm: boolean, sample: (channel: string, goal: number) => void) => {
    const paths: Record<string, FreedomPath> = {};
    for (const [channel, goal] of Object.entries(goals)) {
      sample(channel, goal);
      paths[channel] = { angle: sampled[0], rate: sampled[1], acceleration: sampled[2], seconds, ...(firm ? { firm } : {}) };
    }
    return paths;
  };
  const winding = ({ motion, time }: Stroke<CutMotion>, { wind, windSeconds, pathSeconds }: Cut) =>
    pathsOf(wind, pathSeconds, false, (channel, goal) => scalarPathToRef(...motion.from[channel]!, goal, time, windSeconds, sampled));
  /** The swing's paths: a freedom that sets off later goes on to where the wind asks it until it does, and from there. */
  const swinging = ({ motion, time }: Stroke<CutMotion>, cut: Cut) => pathsOf(cut.end, cut.pathSeconds, true, (channel, goal) => {
    const [begins, takes] = spanOf(cut, channel);
    const wound = cut.wind[channel]!;
    if (begins === 0) scalarPathToRef(...motion.from[channel]!, goal, time, takes, sampled);
    else if (time < begins) scalarPathToRef(...motion.from[channel]!, wound, time, begins, sampled);
    else scalarPathToRef(wound, 0, goal, time - begins, takes, sampled);
  });
  const posed = (view: BodyView, goals: Pose): boolean =>
    Object.entries(goals).every(([channel, goal]) => Math.abs((view.angles[channel] ?? 0) - goal) <= POSED);
  return strikeExecutor(handStroke<CutMotion>({
    label,
    settle: () => 0,
    recover: (hand) => settingsOf(hand).recover,
    holds: { left: holding("left"), right: holding("right") },
    strikesWith: (hand) => hands[hand] !== undefined,
    readiness: (view, hand, { target }) => paths[hand]!.readiness({ view, target }),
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
      const cut = settingsOf(motion.hand);
      const { hips } = cut;
      const turned = (turn: number | undefined) => turn === undefined ? {} : { hips: turn };
      switch (phase) {
        case "prepare": return { paths: motion.paths = winding(live, cut), ...turned(hips?.[0]) };
        case "commit": return { paths: motion.paths = swinging(live, cut), ...turned(hips?.[1]) };
        case "release": return {};
        default: {
          const never: never = phase;
          throw new Error(`unknown phase ${never}`);
        }
      }
    },
  }), actions);
}
