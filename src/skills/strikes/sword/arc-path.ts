import { pointAtToRef, specChainTo } from "../../../control/kinematics.ts";
import { solveReach } from "../../../control/reach.ts";
import type { FreedomPath } from "../../../control/motor.ts";
import { scalarPathToRef } from "../../../control/point-path.ts";
import { pairedSegment, type Side } from "../../../core/bodies/bilateral.ts";
import { strikingMass } from "../../../combat/blow-life.ts";
import type { Rulebook } from "../../../combat/rulebook.ts";
import { carriedFrame, rigidOf, rigidPoints } from "../../../core/bodies/build/rigid.ts";
import { channelName } from "../../../core/bodies/muscle/driver.ts";
import { bodyPoint, carriedAt, frameOf, localDirection, segmentOf, type BodySpec } from "../../../core/bodies/spec/body.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import { add, cross, dot, normalize, scale, sub } from "../../../core/bodies/spec/vec.ts";
import { cos, sin } from "../../../core/math/real.ts";
import { Quaternion, Vector3 } from "../../../core/math/vector.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import { arcForecast } from "./arc-forecast.ts";
import { bladeOf, INTERVALS, MIDDLE, windTime, type SwingAim } from "./cut-path.ts";
import type { HandCut } from "./cut.ts";

/** When a part of a swing sets off and when it is through, s from the swing's start. */
type Span = readonly [begins: number, ends: number];

/**
 * **A slash as an arc in space**, the right hand's, its hand and its blade in one leaning plane, so that the edge leads through what it
 * meets.
 * The plane comes down toward the other side by `slant` and down ahead by `pitch`, rad. In it the hand goes round `centre` (body
 * frame, m) from the bearing `hand[0]` to `hand[1]`, rad from straight ahead toward the other side, `reach` m from it as it sets off,
 * halfway and at its end; the blade stands off the hand's own bearing by `blade[0]` as it sets off and `blade[1]` at its end, behind
 * it where under nothing. The hand begins `lift[0]` m over the plane, comes down into it,
 * and ends `lift[1]` m over it: on the other side.
 * Past halfway the edge rolls over out of the plane, by `roll` rad at the end: a wrist bends only so far the way the edge goes.
 */
export interface Swing {
  readonly slant: number;
  readonly pitch: number;
  readonly centre: Vec3;
  readonly hand: readonly [from: number, to: number];
  readonly reach: readonly [from: number, halfway: number, to: number];
  readonly blade: readonly [from: number, to: number];
  readonly lift: readonly [from: number, to: number];
  readonly roll: number;
}

/**
 * **An arc's settings**: its `swing`; the trunk's angles wound up and at its end (`wind`, `end`) by channel, rad; when the trunk, the
 * hand and the blade each go (`spans`); the arm's angles its solve is begun from (`arm`), rad; how long it is drawn on to its end from
 * where a body stopped it (`draw`), s; how near its top each freedom is as it turns there from its wind into its swing (`posed`), rad;
 * the time it closes on its path in as it cuts (`tight`), s: drawn on or wound up, it is as loose as any cut (`Cut.pathSeconds`);
 * the swings it picks among: the slants of its plane (`slants`, its own among them), how much further out than its own
 * path the hand goes, m (`outs`; less than none, it is drawn in for a foe up close), how far it is tipped up about its
 * shoulder (`tilts`) and how far to the side of its foe it goes (`rounds`), rad, turned no further than `turns`; how fast it goes
 * over from one to another as its foe moves (`sway`), m/s at the blade, none at 0; and the times and pace of a cut (`Cut`).
 */
export interface Arc {
  readonly swing: Swing;
  readonly wind: Pose;
  readonly end: Pose;
  readonly spans: { readonly trunk: Span; readonly hand: Span; readonly blade: Span };
  readonly arm: Pose;
  readonly draw: number;
  readonly posed: number;
  readonly slants: readonly number[];
  readonly outs: readonly number[];
  readonly tilts: readonly number[];
  readonly rounds: readonly number[];
  readonly turns: readonly [least: number, most: number];
  readonly sway: number;
  readonly windSeconds: number;
  readonly cutSeconds: number;
  readonly recover: number;
  readonly pathSeconds: number;
  readonly tight: number;
  /** How long the trunk takes to be wound up, s: ahead of the arm, it turns the blade off a foe before the arm lifts it. */
  readonly turnSeconds: number;
  readonly pace: number;
  readonly follow?: number;
}

/** Where the hand and the blade are to be: the grip's place, the way the blade points and the way its leading edge faces. */
interface Held {
  readonly grip: Vec3;
  readonly blade: Vec3;
  readonly edge: Vec3;
}

/** How far through `span` a smooth stroke is at `time`, 0 to 1. */
function through(time: number, [begins, ends]: Span): number {
  const sampled: [number, number, number] = [0, 0, 0];
  scalarPathToRef(0, 0, 1, Math.max(0, time - begins), ends - begins, sampled);
  return sampled[0];
}

const between = (from: number, to: number, part: number): number => from + (to - from) * part;

/** Where `arc` has the hand and the blade `time` into its swing in the plane of `slant`, body frame of a body standing upright. */
function heldAt({ swing, spans }: Arc, time: number, slant: number): Held {
  const { pitch, centre, hand, reach, blade, lift, roll } = swing;
  const aside: Vec3 = [-cos(slant), -sin(slant), 0];
  const forward: Vec3 = [0, sin(pitch), cos(pitch)];
  const ahead = normalize(sub(forward, scale(aside, dot(forward, aside))));
  const square = cross(ahead, aside);
  const over = square[1] > 0 ? square : scale(square, -1);
  const at = (bearing: number): Vec3 => add(scale(ahead, cos(bearing)), scale(aside, sin(bearing)));
  const gone = through(time, spans.hand);
  const bearing = between(...hand, gone);
  const off = 2 * gone - 1;
  const out = reach[1] - (reach[1] - reach[off < 0 ? 0 : 2]) * off * off;
  const points = bearing + between(...blade, through(time, spans.blade));
  // Over the plane toward its end alone: what it meets halfway it meets on the plane.
  const above = lift[0] * (1 - gone) * (1 - gone) + lift[1] * gone * gone * gone * gone;
  const rolled = roll * gone * gone * gone * gone;
  const edge = add(scale(at(points + Math.PI / 2), cos(rolled)), scale(over, sin(rolled)));
  return { grip: add(add(centre, scale(at(bearing), out)), scale(over, above)), blade: at(points), edge };
}

/** The turn that takes the directions `from` and `fromEdge`, square to each other, to `to` and `toEdge`. */
function turnTaking(from: Vec3, fromEdge: Vec3, to: Vec3, toEdge: Vec3, out: Quaternion): Quaternion {
  const before = [from, fromEdge, cross(from, fromEdge)] as const;
  const after = [to, toEdge, cross(to, toEdge)] as const;
  const column = (j: number): Vector3 => new Vector3(...[0, 1, 2].map((i) =>
    before.reduce((sum, axis, k) => sum + axis[j]! * after[k]![i]!, 0)) as [number, number, number]);
  return out.copyFrom(Quaternion.RotationQuaternionFromAxis(column(0), column(1), column(2)));
}

/** `point` turned to the side by `round`, as a facing turns. */
const turned = ([x, y, z]: Vec3, round: number): Vec3 => [x * cos(round) + z * sin(round), y, z * cos(round) - x * sin(round)];

/** `way` tipped up by `tilt`, rad. */
const tipped = ([x, y, z]: Vec3, tilt: number): Vec3 => [x, y * cos(tilt) + z * sin(tilt), z * cos(tilt) - y * sin(tilt)];

/** How far from the body's middle a blade goes round it, m: what its sway turns it at. */
const ROUND = 1;

/** `from` moved toward `to` by `most` at the most. */
const nearer = (from: number, to: number, most: number): number => from + Math.max(-most, Math.min(most, to - from));

/** How far behind its way round the blade must be, rad, for what it met to have stopped it: more than a free swing lags. */
const BEHIND = .4;

/** The share of a stopped blade's drawing on that it is drawn back for, and carried across for at its end: for a while, both. */
const DRAWS = .65;

/** How far inside its range each of the arm's freedoms is held, rad. */
const INSIDE = .02;

/** How far out the turn of the hand counts as its place does, m: about the length of a hand. */
const LEVER = .2;

/** How far short of its path a swung blade may fall, m: what only so much of its end would meet is not counted on. */
const SHORT = .08;

/** How many times over the arm's first place is solved, begun from `Arc.arm`. */
const SETTLES = 6;

/** The step the rates of an arc's angles are read over, s. */
const NEARBY = 1 / 240;

/**
 * **`arc` as the arm of `hand` goes through it.** The trunk's angles are the settings' own. The arm's are solved for where the hand
 * and the blade are to be (`solveReach`) in the frame of the hips, which carry the arc with them. Each solve is drawn toward the
 * arc's angles as worked out once from its start, so it keeps to one way of bending the arm. The edge that
 * leads is the one the arm can lead with. It picks its swing by what `rules` say a blow costs.
 */
export function arcCut(spec: BodySpec, hand: Side, arc: Arc, rules: Rulebook): HandCut {
  const segment = pairedSegment("hand", hand);
  const chain = specChainTo(spec, segment);
  const channels = chain.map((joint) => joint.dofs.map((_, k) => channelName(joint, k)));
  /** Where the arm hangs from the trunk: its first joint that the trunk's settings do not turn. */
  const shoulder = chain.find((_, j) => !channels[j]!.some((name) => name in arc.wind))!.spec.centre.value;
  const frame = carriedFrame(carriedAt(spec, segment)!);
  const pommel = bodyPoint(frame, [0, 0, 0]);
  const points = normalize(sub(bodyPoint(frame, [0, 1, 0]), pommel));
  // Where the item's own line goes through the palm.
  const palm = rigidPoints(spec, segmentOf(spec, segment)!).get("palm")!.value;
  const grip = add(pommel, scale(points, dot(sub(palm, pommel), points)));
  const turn = new Quaternion();
  const trunkAt = (time: number): Pose => {
    const gone = through(time, arc.spans.trunk);
    return Object.fromEntries(Object.keys(arc.wind).map((channel) => [channel, between(arc.wind[channel]!, arc.end[channel]!, gone)]));
  };
  /** Solves the arm for `held`, root's frame, from `angles` and drawn toward `drawn`; how far off it is left, m. */
  const solve = (angles: number[][], drawn: readonly (readonly number[])[], held: Held, faces: Vec3): number => {
    const free = chain.flatMap((joint, j) => joint.dofs.flatMap((dof, k) => channels[j]![k]! in arc.wind ? []
      : [{ joint: j, k, min: dof.spec.min.value + INSIDE, max: dof.spec.max.value - INSIDE, preferred: drawn[j]![k]! }]));
    // Something in its way may have left the arm's path outside its range: it is solved from within it.
    for (const { joint, k, min, max } of free) angles[joint]![k] = Math.max(min, Math.min(max, angles[joint]![k]!));
    return solveReach(chain, angles, free, [{ point: grip, target: held.grip }], undefined,
      { target: turnTaking(points, faces, held.blade, held.edge, turn), lever: LEVER });
  };
  const steps = Math.round(arc.cutSeconds / NEARBY);
  /**
   * The arc in the plane of `slant` over upright hips with the edge that faces `faces` leading: its angles each `NEARBY`, and how far
   * off they are left in all.
   */
  const upright = (slant: number, faces: Vec3) => {
    const angles = channels.map((names) => names.map((name) => arc.arm[name] ?? 0));
    let off = 0;
    const table = Array.from({ length: steps + 1 }, (_, i) => {
      const time = i * NEARBY;
      const trunk = trunkAt(time);
      channels.forEach((names, j) => names.forEach((name, k) => { angles[j]![k] = trunk[name] ?? angles[j]![k]!; }));
      for (let n = 0; n < (i ? 1 : SETTLES); n++) {
        const left = solve(angles, angles.map((joint) => [...joint]), heldAt(arc, time, slant), faces);
        if (n === 0 && i) off += left;
      }
      return angles.map((joint) => [...joint]);
    });
    return { table, off };
  };
  let led: { readonly off: number; readonly faces: Vec3 } | null = null;
  const blade = bladeOf(spec, hand, (_at, faces) => {
    const { off } = upright(arc.swing.slant, faces);
    if (!led || off < led.off) led = { off, faces };
    return -off;
  }, SHORT);
  const { faces } = led!;
  const struck = [...blade.edge, ...blade.blunt, blade.end];
  // A blow is over before the arm comes after it: the hand and what it holds turn about the wrist, the further out the less behind it.
  const { mass, centre: held, tensor: [xx, yy, zz, xy, xz, yz] } = rigidOf(spec, segmentOf(spec, segment)!);
  const wrist = chain.at(-1)!.spec.centre.value;
  const [nx, ny, nz] = localDirection(frameOf(segmentOf(spec, segment)!), cross(points, faces));
  const turns = xx * nx * nx + yy * ny * ny + zz * nz * nz + 2 * (xy * nx * ny + xz * nx * nz + yz * ny * nz)
    + mass * dot(sub(held, wrist), sub(held, wrist));
  const behind = struck.map((point) => Math.min(strikingMass(spec, segment), turns / dot(sub(point, wrist), sub(point, wrist))));
  /** Each slant it picks among, the least first, and the arc's angles in its plane. */
  const planes = arc.slants.map((slant) => ({ slant, table: upright(slant, faces).table }));
  /** The arc's angles `time` into it in the plane of `slant`, between those of the two planes it lies between. */
  const nominal = (time: number, slant: number): readonly (readonly number[])[] => {
    const at = Math.max(0, Math.min(steps, Math.round(time / NEARBY)));
    const k = Math.max(1, planes.findIndex((plane) => plane.slant >= slant));
    const [under, over] = [planes[k - 1]!, planes[k] ?? planes[k - 1]!];
    if (over === under) return under.table[at]!;
    const part = (slant - under.slant) / (over.slant - under.slant);
    return under.table[at]!.map((joint, j) => joint.map((angle, i) => between(angle, over.table[at]![j]![i]!, part)));
  };
  /** Where `aim` has the hand and the blade `time` into it: by halfway as much further out, tipped up and to the side as it is thrown. */
  const aimed = (time: number, { slant, out, tilt, round }: SwingAim): Held => {
    const gone = through(time, [0, (setsOff + ends) / 2]);
    const { grip, blade, edge } = heldAt(arc, time, slant);
    const to = (way: Vec3): Vec3 => turned(tipped(way, tilt * gone), round * gone);
    const held = add(shoulder, tipped(sub(grip, shoulder), tilt * gone));
    return { grip: turned(add(held, [0, 0, out * gone]), round * gone), blade: to(blade), edge: to(edge) };
  };
  /** The angles `time` into `aim`, solved from `from`: near where the arm is, it does not go over to another way of bending. */
  const anglesAt = (time: number, aim: SwingAim, from: Readonly<Record<string, FreedomPath>>): Pose => {
    const near = nominal(time, aim.slant);
    const trunk = trunkAt(time);
    const angles = channels.map((names, j) => names.map((name, k) => trunk[name] ?? from[name]?.angle ?? near[j]![k]!));
    solve(angles, near, aimed(time, aim), faces);
    return poseOf(angles);
  };
  const goes = (time: number, slant: number, of: readonly Vec3[]): readonly Vec3[] =>
    of.map((point) => pointAtToRef(chain, nominal(time, slant), point, new Vector3()).asArray());
  const times = Array.from({ length: INTERVALS + 1 }, (_, i) => arc.cutSeconds * i / INTERVALS);
  const middle = blade.edge[MIDDLE]!;
  const [setsOff, ends] = arc.spans.hand;
  const poseOf = (angles: readonly (readonly number[])[]): Pose =>
    Object.fromEntries(channels.flatMap((names, j) => names.map((name, k) => [name, angles[j]![k]!])));
  const wound = (slant: number): Pose => poseOf(nominal(0, slant));
  /**
   * Each freedom `since` seconds after the blade met something with them at `from`, on its way in `seconds` to where it is `time` into
   * `aim`: back along the blade first, which what it met does not stop, then across, unless it only draws `back`.
   */
  const drawnTo = (
    from: Pose, since: number, seconds: number, time: number, aim: SwingAim, leads: "across" | "back",
  ): Record<string, FreedomPath> => {
    const bit = channels.map((names) => names.map((name) => from[name]!));
    const last = nominal(time, aim.slant);
    const at = (point: Vec3): Vec3 => pointAtToRef(chain, bit, point, new Vector3()).asArray();
    const held = at(grip);
    const lay = sub(at(add(grip, points)), held);
    const led = sub(at(add(grip, faces)), held);
    const goal = aimed(time, aim);
    const way = sub(goal.grip, held);
    const back = scale(lay, Math.min(0, dot(way, lay)));
    const across = sub(way, back);
    const [before, now, after] = [-NEARBY, 0, NEARBY].map((off) => {
      const drawn = through(since + off, [0, seconds * DRAWS]);
      const gone = leads === "back" ? 0 : through(since + off, [seconds * (1 - DRAWS), seconds]);
      const place = add(held, add(scale(back, drawn), scale(across, gone)));
      const blade = normalize(add(scale(lay, 1 - gone), scale(goal.blade, gone)));
      const edge = add(scale(led, 1 - gone), scale(goal.edge, gone));
      // Drawn back, a straight arm is bent as it is there: along its own line alone, no solve would bend it.
      const near = bit.map((joint, j) => joint.map((angle, k) => between(angle, last[j]![k]!, leads === "back" ? drawn : gone)));
      const angles = near.map((joint) => [...joint]);
      solve(angles, near, { grip: place, blade, edge: normalize(sub(edge, scale(blade, dot(edge, blade)))) }, faces);
      return poseOf(angles);
    });
    return Object.fromEntries(Object.entries(now!).map(([channel, angle]) => {
      const [a, c] = [before![channel]!, after![channel]!];
      return [channel, { angle, rate: (c - a) / (2 * NEARBY), acceleration: (c - 2 * angle + a) / (NEARBY * NEARBY),
        seconds: arc.pathSeconds, firm: true }];
    }));
  };
  const own: SwingAim = { slant: arc.swing.slant, out: 0, tilt: 0, round: 0 };
  const swings = planes.map(({ slant }) => {
    const top = wound(slant);
    const path = times.map((time) => ({ time, points: goes(time, slant, struck) }));
    const faces = times.map((time) => {
      const [at, out] = goes(time, slant, [middle, add(middle, blade.faces)]);
      return sub(out!, at!);
    });
    const tip = (tilt: number) => ({
      path: path.map(({ time, points }) => ({ time, points: points.map((at) => add(shoulder, tipped(sub(at, shoulder), tilt))) })),
      faces: faces.map((way) => tipped(way, tilt)),
    });
    // Many places are tried with each tilt there is to pick, and then, as he swings, with the one he has come to.
    const each = new Map(arc.tilts.map((tilt) => [tilt, tip(tilt)]));
    let last = { tilt: 0, ...tip(0) };
    return { slant, tipped(tilt: number) {
      if (last.tilt !== tilt && !each.has(tilt)) last = { tilt, ...tip(tilt) };
      return each.get(tilt) ?? last;
    }, swing: { ...arc, alignment: blade.alignment, path, faces,
      through: (part: number) => Math.round(between(setsOff, ends, part) / arc.cutSeconds * INTERVALS),
      winds: (angles: Readonly<Record<string, number>>) => windTime(top, arc.windSeconds, angles, arc.posed),
    } };
  });
  const { readiness, choose } = arcForecast(rules, swings, own, { ...arc, behind });
  return {
    readiness,
    picks: {
      choose,
      toward: (aim, to, dt) => {
        const [most, turn] = [arc.sway * dt, arc.sway * dt / ROUND];
        return { slant: nearer(aim.slant, to.slant, turn), out: nearer(aim.out, to.out, most),
          tilt: nearer(aim.tilt, to.tilt, turn), round: nearer(aim.round, to.round, turn) };
      },
    },
    times: arc,
    drawn: {
      seconds: arc.draw,
      stopped(view, time, aim) {
        const now = channels.map((names) => names.map((name) => view.angles[name]!));
        const at = (point: Vec3): Vec3 => pointAtToRef(chain, now, point, new Vector3()).asArray();
        return dot(sub(at(add(grip, points)), at(grip)), aimed(time, aim ?? own).blade) < cos(BEHIND);
      },
      goes: (from, since, aim) => drawnTo(from, since, arc.draw, arc.cutSeconds, aim ?? own, "across"),
      back: arc.draw * DRAWS,
      frees: (from, since, aim) => drawnTo(from, since, arc.draw, 0, aim ?? own, "back"),
    },
    wound: (aim) => wound((aim ?? own).slant),
    winds: (channel) => channel in arc.wind ? arc.turnSeconds : arc.windSeconds,
    posed: arc.posed,
    // What the wind left each freedom short of its place it makes up as it swings.
    swung(began, time, aim, last) {
      const top = wound((aim ?? own).slant);
      const [before, now, after] = [-NEARBY, 0, NEARBY].map((off) => anglesAt(time + off, aim ?? own, last));
      return Object.fromEntries(Object.entries(now!).map(([channel, angle]) => {
        const [a, c] = [before![channel]!, after![channel]!];
        const short: [number, number, number] = [0, 0, 0];
        const [from, rate] = began[channel]!;
        scalarPathToRef(from - top[channel]!, rate, 0, time, (setsOff + ends) / 2, short);
        return [channel, {
          angle: angle + short[0], rate: (c - a) / (2 * NEARBY) + short[1], seconds: arc.tight, firm: true,
          acceleration: (c - 2 * angle + a) / (NEARBY * NEARBY) + short[2],
        }];
      }));
    },
  };
}
