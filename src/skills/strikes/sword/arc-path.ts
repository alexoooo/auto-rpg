import { pointAtToRef, reachWork, solveReach, specChainTo } from "../../../control/kinematics.ts";
import { scalarPathToRef } from "../../../control/point-path.ts";
import { pairedSegment, type Side } from "../../../core/bodies/bilateral.ts";
import { carriedFrame, rigidPoints } from "../../../core/bodies/build/rigid.ts";
import { channelName } from "../../../core/bodies/muscle/driver.ts";
import { bodyPoint, carriedAt, segmentOf, type BodySpec } from "../../../core/bodies/spec/body.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import { add, cross, dot, normalize, scale, sub } from "../../../core/bodies/spec/vec.ts";
import { cos, sin } from "../../../core/math/real.ts";
import { Quaternion, Vector3 } from "../../../core/math/vector.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import { arcForecast } from "./arc-forecast.ts";
import { bladeOf, INTERVALS, MIDDLE, windTime } from "./cut-path.ts";
import type { HandCut } from "./cut.ts";

/** When a part of a swing sets off and when it is through, s from the swing's start. */
type Span = readonly [begins: number, ends: number];

/**
 * **A slash as an arc in space**, the right hand's, its hand and its blade in one leaning plane, so that the edge leads all the way.
 * The plane comes down toward the other side by `slant` and down ahead by `pitch`, rad. In it the hand goes round `centre` (body
 * frame, m) from the bearing `hand[0]` to `hand[1]`, rad from straight ahead toward the other side, `reach` m from it as it sets off,
 * halfway and at its end; the blade stands off the hand's own bearing by `blade[0]` as it sets off and `blade[1]` at its end, behind
 * it where under nothing. The hand begins `lift` m over the plane and comes down into it.
 */
export interface Swing {
  readonly slant: number;
  readonly pitch: number;
  readonly centre: Vec3;
  readonly hand: readonly [from: number, to: number];
  readonly reach: readonly [from: number, halfway: number, to: number];
  readonly blade: readonly [from: number, to: number];
  readonly lift: number;
}

/**
 * **An arc's settings**: its `swing`; the trunk's angles wound up and at its end (`wind`, `end`) by channel, rad; when the trunk, the
 * hand and the blade each go (`spans`); the arm's angles its solve is begun from (`arm`), rad; how it is drawn on from where a body
 * stopped it (`draw`): `back` m toward himself, then round to its end, in `seconds`; and the times and pace of a cut (`Cut`).
 */
export interface Arc {
  readonly swing: Swing;
  readonly wind: Pose;
  readonly end: Pose;
  readonly spans: { readonly trunk: Span; readonly hand: Span; readonly blade: Span };
  readonly arm: Pose;
  readonly draw: { readonly seconds: number; readonly back: number };
  readonly windSeconds: number;
  readonly cutSeconds: number;
  readonly recover: number;
  readonly pathSeconds: number;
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

/** Where `arc` has the hand and the blade `time` into its swing, body frame of a body standing upright. */
function heldAt({ swing, spans }: Arc, time: number): Held {
  const { slant, pitch, centre, hand, reach, blade, lift } = swing;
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
  const above = lift * (1 - gone) * (1 - gone);
  return { grip: add(add(centre, scale(at(bearing), out)), scale(over, above)), blade: at(points), edge: at(points + Math.PI / 2) };
}

/** The turn that takes the directions `from` and `fromEdge`, square to each other, to `to` and `toEdge`. */
function turnTaking(from: Vec3, fromEdge: Vec3, to: Vec3, toEdge: Vec3, out: Quaternion): Quaternion {
  const before = [from, fromEdge, cross(from, fromEdge)] as const;
  const after = [to, toEdge, cross(to, toEdge)] as const;
  const column = (j: number): Vector3 => new Vector3(...[0, 1, 2].map((i) =>
    before.reduce((sum, axis, k) => sum + axis[j]! * after[k]![i]!, 0)) as [number, number, number]);
  return out.copyFrom(Quaternion.RotationQuaternionFromAxis(column(0), column(1), column(2)));
}

/** How far behind its way round the blade must be, rad, for what it met to have stopped it: more than a free swing lags. */
const BEHIND = .8;

/** The share of a stopped blade's way on that it is pulled back in; the rest it goes round in. */
const PULLING = .4;

/** How far inside its range each of the arm's freedoms is held, rad. */
const INSIDE = .02;

/** How far out the turn of the hand counts as its place does, m: about the length of a hand. */
const LEVER = .2;

/** How far short of its path a swung blade may fall, m: what only so much of its end would meet is not counted on. */
const SHORT = .03;

/** How many times over the arm's first place is solved, begun from `Arc.arm`. */
const SETTLES = 6;

/** The step the rates of an arc's angles are read over, s. */
const NEARBY = 1 / 240;

/**
 * **`arc` as the arm of `hand` goes through it.** The trunk's angles are the settings' own. The arm's are solved for where the hand
 * and the blade are to be (`solveReach`) in the frame of the hips, which carry the arc with them. Each solve is drawn toward the
 * arc's angles as worked out once from its start, so it keeps to one way of bending the arm. The edge that
 * leads is the one the arm can lead with.
 */
export function arcCut(spec: BodySpec, hand: Side, arc: Arc): HandCut {
  const segment = pairedSegment("hand", hand);
  const chain = specChainTo(spec, segment);
  const channels = chain.map((joint) => joint.dofs.map((_, k) => channelName(joint, k)));
  const frame = carriedFrame(carriedAt(spec, segment)!);
  const pommel = bodyPoint(frame, [0, 0, 0]);
  const points = normalize(sub(bodyPoint(frame, [0, 1, 0]), pommel));
  // Where the item's own line goes through the palm.
  const palm = rigidPoints(spec, segmentOf(spec, segment)!).get("palm")!.value;
  const grip = add(pommel, scale(points, dot(sub(palm, pommel), points)));
  const work = reachWork(channels.flat().length);
  const turn = new Quaternion();
  const trunkAt = (time: number): Pose => {
    const gone = through(time, arc.spans.trunk);
    return Object.fromEntries(Object.keys(arc.wind).map((channel) => [channel, between(arc.wind[channel]!, arc.end[channel]!, gone)]));
  };
  /** Solves the arm for `held`, root's frame, from `angles` and drawn toward `drawn`; how far off it is left, m. */
  const solve = (angles: number[][], drawn: readonly (readonly number[])[], held: Held, faces: Vec3): number => {
    const free = chain.flatMap((joint, j) => joint.dofs.flatMap((dof, k) => channels[j]![k]! in arc.wind ? []
      : [{ joint: j, k, min: dof.spec.min.value + INSIDE, max: dof.spec.max.value - INSIDE, preferred: drawn[j]![k]! }]));
    return solveReach(chain, angles, free, [{ point: grip, target: held.grip }], undefined, work,
      { target: turnTaking(points, faces, held.blade, held.edge, turn), lever: LEVER });
  };
  const steps = Math.round(arc.cutSeconds / NEARBY);
  /** The arc over upright hips with the edge that faces `faces` leading: its angles each `NEARBY`, and how far off they are left in all. */
  const upright = (faces: Vec3) => {
    const angles = channels.map((names) => names.map((name) => arc.arm[name] ?? 0));
    let off = 0;
    const table = Array.from({ length: steps + 1 }, (_, i) => {
      const time = i * NEARBY;
      const trunk = trunkAt(time);
      channels.forEach((names, j) => names.forEach((name, k) => { angles[j]![k] = trunk[name] ?? angles[j]![k]!; }));
      for (let n = 0; n < (i ? 1 : SETTLES); n++) {
        const left = solve(angles, angles.map((joint) => [...joint]), heldAt(arc, time), faces);
        if (n === 0 && i) off += left;
      }
      return angles.map((joint) => [...joint]);
    });
    return { table, off };
  };
  let led: { readonly table: readonly (readonly (readonly number[])[])[]; readonly off: number; readonly faces: Vec3 } | null = null;
  const blade = bladeOf(spec, hand, (_at, faces) => {
    const swung = upright(faces);
    if (!led || swung.off < led.off) led = { ...swung, faces };
    return -swung.off;
  }, SHORT);
  const { table, faces } = led!;
  const nominal = (time: number) => table[Math.max(0, Math.min(steps, Math.round(time / NEARBY)))]!;
  /** Its angles `time` into it, the hand by halfway `out` m further ahead than the arc has it. */
  const anglesAt = (time: number, out: number): Pose => {
    const near = nominal(time);
    const angles = near.map((joint) => [...joint]);
    const held = heldAt(arc, time);
    const ahead = out * through(time, [0, (setsOff + ends) / 2]);
    solve(angles, near, { ...held, grip: add(held.grip, [0, 0, ahead]) }, faces);
    return poseOf(angles);
  };
  const goes = (time: number, of: readonly Vec3[]): readonly Vec3[] =>
    of.map((point) => pointAtToRef(chain, nominal(time), point, new Vector3()).asArray());
  const times = Array.from({ length: INTERVALS + 1 }, (_, i) => arc.cutSeconds * i / INTERVALS);
  const middle = blade.edge[MIDDLE]!;
  const [setsOff, ends] = arc.spans.hand;
  const poseOf = (angles: readonly (readonly number[])[]): Pose =>
    Object.fromEntries(channels.flatMap((names, j) => names.map((name, k) => [name, angles[j]![k]!])));
  const wound = poseOf(table[0]!);
  return {
    ...arcForecast(spec, hand, {
      ...arc, alignment: blade.alignment,
      path: times.map((time) => ({ time, points: goes(time, [...blade.edge, ...blade.blunt]) })),
      faces: times.map((time) => {
        const [at, out] = goes(time, [middle, add(middle, blade.faces)]);
        return sub(out!, at!);
      }),
      through: (part) => Math.round(between(setsOff, ends, part) / arc.cutSeconds * INTERVALS),
      winds: (angles) => windTime(wound, arc.windSeconds, angles),
    }),
    times: arc,
    drawn: {
      seconds: arc.draw.seconds,
      stopped(view, time) {
        const now = channels.map((names) => names.map((name) => view.angles[name]!));
        const at = (point: Vec3): Vec3 => pointAtToRef(chain, now, point, new Vector3()).asArray();
        return dot(sub(at(add(grip, points)), at(grip)), heldAt(arc, time).blade) < cos(BEHIND);
      },
      goes(from, since) {
        const bit = channels.map((names) => names.map((name) => from[name]!));
        const last = table.at(-1)!;
        const at = (point: Vec3): Vec3 => pointAtToRef(chain, bit, point, new Vector3()).asArray();
        const held = at(grip);
        const lay = sub(at(add(grip, points)), held);
        const led = sub(at(add(grip, faces)), held);
        const goal = heldAt(arc, arc.cutSeconds);
        const back = add(held, [0, 0, -arc.draw.back]);
        const [before, now, after] = [-NEARBY, 0, NEARBY].map((off) => {
          // First straight back toward himself, the blade lying as it does, and only then round to the end of the swing. Pulled along
          // itself or turned while it is held, the blade is pressed on the side it met, and its grip there keeps it.
          const pulled = through(since + off, [0, arc.draw.seconds * PULLING]);
          const gone = through(since + off, [arc.draw.seconds * PULLING, arc.draw.seconds]);
          const place = add(add(held, scale(sub(back, held), pulled)), scale(sub(goal.grip, back), gone));
          const blade = normalize(add(scale(lay, 1 - gone), scale(goal.blade, gone)));
          const edge = add(scale(led, 1 - gone), scale(goal.edge, gone));
          const near = bit.map((joint, j) => joint.map((angle, k) => between(angle, last[j]![k]!, gone)));
          const angles = near.map((joint) => [...joint]);
          solve(angles, near, { grip: place, blade, edge: normalize(sub(edge, scale(blade, dot(edge, blade)))) }, faces);
          return poseOf(angles);
        });
        return Object.fromEntries(Object.entries(now!).map(([channel, angle]) => {
          const [a, c] = [before![channel]!, after![channel]!];
          return [channel, { angle, rate: (c - a) / (2 * NEARBY), acceleration: (c - 2 * angle + a) / (NEARBY * NEARBY),
            seconds: arc.pathSeconds, firm: true }];
        }));
      },
    },
    wound,
    // What the wind left each freedom short of its place it makes up as it swings.
    swung(began, time, out) {
      const [before, now, after] = [-NEARBY, 0, NEARBY].map((off) => anglesAt(time + off, out));
      return Object.fromEntries(Object.entries(now!).map(([channel, angle]) => {
        const [a, c] = [before![channel]!, after![channel]!];
        const short: [number, number, number] = [0, 0, 0];
        const [from, rate] = began[channel]!;
        scalarPathToRef(from - wound[channel]!, rate, 0, time, setsOff + ends, short);
        return [channel, {
          angle: angle + short[0], rate: (c - a) / (2 * NEARBY) + short[1], seconds: arc.pathSeconds, firm: true,
          acceleration: (c - 2 * angle + a) / (NEARBY * NEARBY) + short[2],
        }];
      }));
    },
  };
}
