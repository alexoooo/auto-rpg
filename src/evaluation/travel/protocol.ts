import { sin, cos } from "../../core/math/real.ts";
import { randomStream, seedOf } from "../../core/math/random.ts";
import type { Loadout } from "../../core/bodies/items/carried.ts";
import type { Orders } from "../../minds/orders.ts";
import type { GaitName } from "../../skills/framework/skill.ts";
import type { GroundPoint } from "../../skills/framework/movement.ts";
import { ARRIVAL } from "../../minds/command/goals.ts";
import type { LoneCue } from "../lone.ts";

/**
 * Minimum travel capability targets, independent of a controller's advertised envelope. The body is
 * let stand `start` s before its first order, and an entry counts from rest alone (`still`): the
 * Warrior steps into its stance for some 2 s, at 0.3 to 0.4 m/s 1 s in. A walking start walks
 * `walked` s at `directional` before the run is asked; a route runs `leg` m ahead, then `aside` m
 * to one side; a moved goal is `ahead` m ahead until `moved` s after the start, when it moves
 * `aside` m to one side; a place is met within the commanders' arrival (`ARRIVAL.point`). A swerve
 * faces its heading and is asked its way `swerveWay` deg to one side of it and then the other at
 * `swervePace`, each for `swerve` s, asked again `reask` times a second, as a Mind's travel asks.
 */
export const TRAVEL = Object.freeze({ start: 2.5, forward: 4, directional: 1, entry: 4, headingEntry: 6,
  hold: 10, circleSpeed: 2, circleRate: 1, corner: 5, reverse: 7, tangent: 2,
  stop: 2, quiet: 2, still: .15, corridor: 1, angle: 20 * Math.PI / 180, hz: 120,
  reverseGuide: .5, stepClear: .05, walked: 3, leg: 24, aside: 12, ahead: 40, moved: 6, near: ARRIVAL.point,
  swerve: .5, swerveWay: 60, swervePace: .8, reask: 8 });

/**
 * **What a trial is held to, where it is eased**: the share of its pace the body must reach by the
 * entry's deadline and hold every rolling second after it, and be at as the stop is ordered
 * (`share`), and the seconds from the stop it has to be still in (`stop`). A speed held at its
 * pace by a controller hovers about it, so its slowest second sits under it: of 6657 saved trials
 * of every subject none met the bar as set (`TRAVEL`), held speed's 90th percentile 3.92 m/s at
 * a pace of 4, and the stop and settle missed in 5633. And the segment its facing is read from
 * (`face`), where not the root: a guard blades the pelvis 0.30 to 0.33 rad from the face it is
 * told against a limit of 0.35, its chest and head turned to it.
 */
export type TravelBar = { readonly share: number; readonly stop: number; readonly face?: string };

/** The eased bar: nine tenths of the pace, still within 3 s of the stop, facing read from the chest. */
export const EASED: TravelBar = Object.freeze({ share: .9, stop: 3, face: "upperTrunk" });

/** The speed `c` is held to: its pace, or its bar's share of it. */
export const barPace = (c: TravelCondition): number => c.pace * (c.bar?.share ?? 1);

/** The seconds from the stop `c` has to be still in. */
export const barStop = (c: TravelCondition): number => c.bar?.stop ?? TRAVEL.stop;

export type TravelMode = "forward" | "heading" | "facing" | "circle" | "corner" | "reverse" | "walking" | "route" | "moved"
  | "swerve" | "fight" | "turn";

/**
 * **The walks a fight asks**, each its seconds, its pace, m/s, and its way from his facing, deg: the
 * Warrior's own in his bouts against himself, on the old balance walking his quick start, each walk
 * asked from when it was asked to when it was not, as many each way as he asked them (ahead within
 * 60 degrees of his facing, 44 of 64; aside, 9; back, 11), each way's at even quantiles of its
 * seconds; and the seconds he stood between two (`FIGHT_STANDS`), at even quantiles. He asked 44
 * walks a bout, most for under half a second, 0.13 m each: too short for a step, where every other
 * drill holds a walk for seconds.
 */
export const FIGHT_WALKS: readonly (readonly [seconds: number, pace: number, way: number])[] = [
  [0.04, 0.25, 0], [0.05, 0.2, 0], [0.05, 0.4, 0], [0.07, 0.29, 0], [0.08, 0.38, 0], [0.09, 0.67, 0], [0.1, 0.2, 0],
  [0.1, 0.4, 0], [0.11, 0.27, 0], [0.12, 0.33, 0], [0.15, 0.2, 0], [0.16, 0.19, 0], [0.17, 0.12, 0], [0.19, 0.21, 0],
  [0.2, 0.25, 0], [0.21, 0.24, 0], [0.23, 0.22, 0], [0.25, 0.88, 0], [0.28, 0.29, 0], [0.3, 0.27, 0], [0.31, 0.23, 0],
  [0.31, 0.29, 0], [0.31, 0.39, 0], [0.35, 0.23, 0], [0.36, 0.19, 0], [0.36, 0.25, 0], [0.36, 0.28, 0], [0.36, 0.31, 0],
  [0.36, 0.39, 0], [0.39, 0.33, 0], [0.4, 0.3, 0], [0.41, 0.32, 0], [0.45, 0.27, 0], [0.48, 0.42, 0], [0.52, 0.17, 0],
  [0.59, 0.27, 0], [0.6, 0.67, 0], [0.65, 0.28, 0], [0.74, 0.18, 0], [0.8, 0.34, 0], [0.92, 0.36, 0], [1.13, 0.83, 0],
  [1.43, 0.9, 0], [2, 0.35, 0], [0.05, 0.2, 90], [0.08, 0.38, 90], [0.1, 0.4, 90], [0.15, 0.27, 90], [0.2, 0.3, 90],
  [0.26, 0.31, 90], [0.36, 0.22, 90], [0.42, 0.43, 90], [0.75, 0.21, 90], [0.05, 0.2, 180], [0.07, 0.14, 180], [0.09, 0.44, 180],
  [0.1, 0.3, 180], [0.11, 0.27, 180], [0.15, 0.27, 180], [0.2, 0.2, 180], [0.25, 0.24, 180], [0.35, 0.14, 180], [0.5, 0.4, 180],
  [1, 0.12, 180],
];
export const FIGHT_STANDS: readonly number[] = [
  0.01, 0.01, 0.02, 0.02, 0.04, 0.04, 0.04, 0.04, 0.04, 0.04, 0.04, 0.04, 0.04, 0.04, 0.05, 0.05,
  0.05, 0.05, 0.05, 0.05, 0.05, 0.06, 0.07, 0.09, 0.09, 0.09, 0.09, 0.09, 0.1, 0.1, 0.1, 0.1,
  0.1, 0.1, 0.1, 0.11, 0.11, 0.11, 0.12, 0.13, 0.14, 0.15, 0.15, 0.15, 0.18, 0.19, 0.2, 0.2,
  0.22, 0.24, 0.25, 0.3, 0.31, 0.35, 0.4, 0.44, 0.5, 0.55, 0.64, 0.8, 1.1, 1.26, 1.49, 3.5,
];
/**
 * **The gaits a fight's walks are asked with**: under each span's seconds, each gait's share of the
 * Warrior's walks asked that long in the recorded mirror. The retired leaning walk's draws
 * use square, the fallback Move already used for those orders. Keep their intervals separate
 * so the same seed still asks the same sequence of steps.
 */
export const FIGHT_GAITS: readonly (readonly [under: number, shares: readonly (readonly [GaitName, number])[]])[] = [
  [0.25, [["square", 0.482], ["run", 0.202], ["square", 0.162], ["staggered", 0.154]]],
  [0.5, [["square", 0.696], ["run", 0.114], ["staggered", 0.099], ["square", 0.091]]],
  [1, [["run", 0.364], ["square", 0.363], ["square", 0.139], ["staggered", 0.134]]],
  [Infinity, [["run", 0.485], ["square", 0.215], ["staggered", 0.17], ["square", 0.13]]],
];

/** The gait a fight's walk of `seconds` is asked with, drawn at `FIGHT_GAITS`'s shares by `u` in [0, 1). */
function fightGait(seconds: number, u: number): GaitName {
  const shares = FIGHT_GAITS.find(([under]) => seconds < under)![1];
  let below = 0;
  for (const [gait, share] of shares) if (u < (below += share)) return gait;
  return shares[shares.length - 1]![0];
}

export type TravelCondition = { readonly model: "man"; readonly mode: TravelMode;
  readonly way: number; readonly sense: 1 | -1; readonly pace: number; readonly heading: number;
  readonly loadout: Loadout; readonly seed: number; readonly gusts: boolean;
  /** Its bar where eased (`TravelBar`); as `TRAVEL` sets it where none. */
  readonly bar?: TravelBar;
  /** The gait its orders name (`Orders.gait`); the walk and run where none. */
  readonly gait?: GaitName };

const travelWay = (angle: number) => ({ x: sin(angle), z: cos(angle) });

/**
 * A fight's walks asked from `begin` to `stop` (`FIGHT_WALKS`), faced to `c`'s heading: a stand,
 * then a walk, each drawn on its seed, a walk aside to either side; its gait as `c` names it, or
 * where it names none, drawn as the Warrior's Mind asks a walk so long (`FIGHT_GAITS`).
 */
function fightCues(c: TravelCondition, begin: number, stop: number): LoneCue[] {
  const draw = randomStream(seedOf(c.seed, "fight walks")).next;
  const pick = <T>(of: readonly T[]): T => of[Math.floor(draw() * of.length)]!;
  const face = travelWay(c.heading);
  const cues: LoneCue[] = [];
  for (let at = begin + pick(FIGHT_STANDS); at < stop; at += pick(FIGHT_STANDS)) {
    const [seconds, pace, way] = pick(FIGHT_WALKS);
    const side = draw() < 0.5 ? 1 : -1;
    const direction = travelWay(c.heading + side * way * Math.PI / 180);
    const gait = c.gait ?? fightGait(seconds, draw());
    cues.push({ at, orders: { move: { kind: "direct", direction }, pace, gait, face } });
    at = Math.min(stop, at + seconds);
    cues.push({ at, orders: { move: null, face } });
  }
  return cues;
}
export const travelTurns = (mode: TravelMode): boolean => mode === "circle" || mode === "corner" || mode === "reverse" || mode === "turn";
/** Whether `mode` orders a place (a route, a goal moved) rather than a way. */
export const travelPlaced = (mode: TravelMode): boolean => mode === "route" || mode === "moved";

/** `distance` m from `from` along `angle`. */
const ahead = (from: GroundPoint, angle: number, distance: number): GroundPoint =>
  ({ x: from.x + distance * sin(angle), z: from.z + distance * cos(angle) });

/**
 * Order times and the requested route; a direction change never resets the physical body. A place
 * is held to the trial's end, so it gives no stop: the body is to have stopped there by the time
 * its course's legs take at the pace after the entry (`stop`).
 */
export function travelScript(c: TravelCondition) {
  const turning = travelTurns(c.mode);
  const circle = c.mode === "circle";
  const placed = travelPlaced(c.mode);
  const begin = TRAVEL.start + (c.mode === "walking" ? TRAVEL.walked : 0);
  const deadline = c.mode === "heading" ? TRAVEL.headingEntry : TRAVEL.entry;
  const cue = begin + deadline + (circle ? 0 : TRAVEL.hold);
  const transition = circle
    ? Math.round(2 * Math.PI / TRAVEL.circleRate * TRAVEL.hz) / TRAVEL.hz
    : c.mode === "corner" || c.mode === "turn" ? TRAVEL.corner : TRAVEL.reverse;
  const initial = turning || placed ? c.heading : c.heading + c.sense * c.way * Math.PI / 180;
  const aside = c.heading + c.sense * Math.PI / 2;
  const turn = circle ? 2 * Math.PI : c.mode === "corner" ? Math.PI / 2 : c.mode === "turn" ? c.way * Math.PI / 180 : Math.PI;
  const final = placed ? aside : turning ? c.heading + c.sense * turn : initial;
  const holdFrom = turning ? cue + transition : begin + deadline;
  const course = c.mode === "route" ? TRAVEL.leg + TRAVEL.aside : TRAVEL.ahead + TRAVEL.aside;
  const stop = placed ? begin + deadline + course / c.pace : holdFrom + (circle ? TRAVEL.tangent : TRAVEL.hold);
  const facing = c.mode === "facing" || c.mode === "swerve";
  // A walk turned is told to face the way it is told to go, as a fight tells it.
  const faceOf = (angle: number): Orders["face"] => facing ? travelWay(c.heading) : c.mode === "turn" ? travelWay(angle) : null;
  const order = (angle: number, face: Orders["face"] = faceOf(angle)): Orders =>
    ({ move: { kind: "direct", direction: travelWay(angle) }, pace: c.pace, gait: c.gait ?? "run", face });
  const place = (points: readonly GroundPoint[]): Orders =>
    ({ move: { kind: "place", points, near: TRAVEL.near }, pace: c.pace, gait: c.gait ?? "run", face: null });
  const origin = { x: 0, z: 0 };
  const corner = ahead(origin, c.heading, TRAVEL.leg);
  const far = ahead(origin, c.heading, TRAVEL.ahead);
  const goal = c.mode === "route"
    ? ahead(corner, aside, TRAVEL.aside)
    : c.mode === "moved" ? ahead(far, aside, TRAVEL.aside) : null;
  const cues: LoneCue[] = [{ at: 0, orders: { move: null, face: travelWay(c.heading) } }];
  if (c.mode === "walking") {
    const walk: Orders = { move: { kind: "direct", direction: travelWay(initial) }, pace: TRAVEL.directional, face: null };
    cues.push({ at: TRAVEL.start, orders: walk });
  }
  if (c.mode === "route") cues.push({ at: begin, orders: place([corner, goal!]) });
  else if (c.mode === "moved") cues.push({ at: begin, orders: place([far]) }, { at: begin + TRAVEL.moved, orders: place([goal!]) });
  else if (c.mode === "fight") cues.push(...fightCues(c, begin, stop));
  else if (c.mode === "swerve") {
    // To one side and the other in turn, each order asked again `reask` times a second.
    for (let k = 0; k < Math.round((stop - begin) * TRAVEL.reask); k++) {
      const side = Math.floor(k / (TRAVEL.swerve * TRAVEL.reask)) % 2 === 0 ? 1 : -1;
      cues.push({ at: begin + k / TRAVEL.reask, orders: order(c.heading + side * c.sense * c.way * Math.PI / 180) });
    }
  } else cues.push({ at: begin, orders: order(initial) });
  if (circle) {
    for (let k = 0; k / TRAVEL.hz < transition; k++) cues.push({ at: cue + k / TRAVEL.hz,
      orders: order(c.heading + c.sense * TRAVEL.circleRate * k / TRAVEL.hz) });
    cues.push({ at: holdFrom, orders: order(final) });
  } else if (turning) {
    // The opposite move begins immediately; a quarter-turn facing cue selects its turning route.
    cues.push({ at: cue, orders: order(final, c.mode === "reverse" ? travelWay(c.heading + c.sense * Math.PI / 2) : null) });
    if (c.mode === "reverse") cues.push({ at: cue + TRAVEL.reverseGuide, orders: order(final) });
  }
  if (!placed) cues.push({ at: stop, orders: { move: null, face: travelWay(facing ? c.heading : final) } });
  return { cues, begin, deadline, cue, transition, holdFrom, stop, end: stop + barStop(c) + TRAVEL.quiet, initial, final, goal };
}
