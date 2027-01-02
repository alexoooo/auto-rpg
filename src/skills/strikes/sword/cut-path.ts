import type { BodyView } from "../../../control/body.ts";
import { specChainTo } from "../../../control/kinematics.ts";
import { scalarPathToRef } from "../../../control/point-path.ts";
import { pairedSegment, type Side } from "../../../core/bodies/bilateral.ts";
import { carriedFrame, rigidPoints } from "../../../core/bodies/build/rigid.ts";
import { opposite } from "../../../core/bodies/mirror.ts";
import { bodyPoint, carriedAt, segmentOf, type BodySpec, type ItemShape } from "../../../core/bodies/spec/body.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import { add, cross, dot, normalize, scale, sub } from "../../../core/bodies/spec/vec.ts";
import type { BodySense } from "../../../core/bodies/senses.ts";
import { acos, atan2, cos, hypot, sin } from "../../../core/math/real.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import type { Readiness, TargetRef, Window } from "../../framework/action.ts";
import { regionSegments, sensedActionTarget } from "../../framework/action-aim.ts";
import { straightSpot } from "../../intent/action-window.ts";
import { firstCrossing, type Crossing, type SweepSample } from "../../perception/sweep.ts";
import { nearestSurface } from "../../perception/targets.ts";
import type { HandCut } from "./cut.ts";
import { clearAhead, trunksClear } from "../shared/strike-window.ts";
import { recoiled, strokePath } from "../shared/stroke-path.ts";

/**
 * **A cut's settings**: the poses it goes through, of the arm's and the trunk's freedoms by channel, rad, the right hand's: wound
 * up (`wind`) and at the end of its swing (`end`); how long each way takes, s; how long the hand is left to come back, s; the
 * response each freedom follows its path with, s; and the fastest its body may go over the ground as it begins, m/s. With `lead`, the
 * trunk swings that much before the arm, s: it is through that much before the cut ends, and the arm sets off that much after it
 * begins (`spanOf`). Swung together, the arm speeding up holds the chest back, and the push of both turns the hips away from the cut.
 * With `holds`, the cut foretells its path with the feet turning the body back over that long, s, as the swing turns it (`recoiled`);
 * absent, with feet that give way. With `follow`, its swing is over that long after it first touches a body, s; absent, it goes on for
 * its time, pushing on what has stopped it. With `room`, it is ready only where the two trunks stand at least that far apart, m
 * (`trunksClear`); absent, up against the foe too, where a body has no room to turn.
 */
export interface Cut {
  readonly wind: Pose;
  readonly end: Pose;
  readonly windSeconds: number;
  readonly cutSeconds: number;
  readonly recover: number;
  readonly pathSeconds: number;
  readonly pace: number;
  readonly lead?: number;
  readonly holds?: number;
  readonly follow?: number;
  readonly room?: number;
}

/** When a freedom sets off in `cut`'s swing and how long it takes, s: the trunk's, which are neither side's, `lead` before the arm's. */
export const spanOf = ({ cutSeconds, lead = 0 }: Cut, channel: string): readonly [begins: number, takes: number] =>
  [opposite(channel) === channel ? 0 : lead, cutSeconds - lead];

/** How near each freedom is to where the wind asked it as it is wound up, rad. */
export const POSED = .15;

/** How many parts a cut's path is read in. */
export const INTERVALS = 12;

/** How many points of an edge are read, from the hilt out: near enough that no limb slips between two. */
export const POINTS = 9;

/** The one of them in the middle. */
export const MIDDLE = (POINTS - 1) / 2;

/** How long a wind of `seconds` to `wind` takes from `angles`, s: until its furthest freedom is near enough to swing (`posed`, rad). */
export function windTime(wind: Pose, seconds: number, angles: Readonly<Record<string, number>>, posed = POSED): number {
  const furthest = Math.max(...Object.entries(wind).map(([channel, goal]) => Math.abs((angles[channel] ?? 0) - goal)));
  const sampled: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < INTERVALS; i++) {
    const time = seconds * i / INTERVALS;
    scalarPathToRef(furthest, 0, 0, time, seconds, sampled);
    if (sampled[0] <= posed) return time;
  }
  return seconds;
}

/** What a cut is asked of: whom it is thrown at, by a body as it stands. */
export interface CutAsk {
  readonly view: BodyView;
  readonly target: TargetRef;
}

/**
 * **Which of a cut's swings**: its plane's `slant`, rad, and by halfway how much further `out` than its own path it goes, m, how far it
 * is tipped up about its shoulder (`tilt`), and how far to the side it is thrown (`round`, as a facing turns), rad.
 */
export interface SwingAim {
  readonly slant: number;
  readonly out: number;
  readonly tilt: number;
  readonly round: number;
}

/** A swing chosen, and what it would do (`worth`), none at 0. */
export interface SwingChoice {
  readonly aim: SwingAim;
  readonly worth: number;
}

/**
 * Where the frame of a body stands that a cut's path goes with, the way it faces, how it goes over the ground (x, z), m/s, and the way
 * its own up points where it leans.
 */
export interface Footing {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly face: number;
  readonly going: readonly [number, number];
  readonly up?: Vec3;
  /** The part of `going` that is his own walk, m/s, where he slows evenly to rest, and how long he takes to, s; absent, he keeps on. */
  readonly halts?: { readonly walk: readonly [number, number]; readonly seconds: number };
}

/** `way` of a body that stands upright, turned as the body leans, its own up pointing along `up`. */
function leant(way: Vec3, [x, y, z]: Vec3): Vec3 {
  const axis: Vec3 = [z, 0, -x];
  const across = cross(axis, way);
  return add(add(way, across), scale(cross(axis, across), 1 / (1 + y)));
}

/** The corners of an item's shape that stand furthest along `way`: an edge's line, a guard's end. None but a hull has corners. */
function leading(shape: ItemShape, way: Vec3): readonly Vec3[] {
  const corners = shape.kind === "hull" ? shape.points.map((point) => point.value) : [];
  const most = Math.max(...corners.map((corner) => dot(corner, way)));
  return corners.filter((corner) => most - dot(corner, way) < 1e-9);
}

/** The middle of `points`. */
const middleOf = (points: readonly Vec3[]): Vec3 => scale(points.reduce(add), 1 / points.length);

/**
 * **What the hand and what it holds would meet a body with**, each a point in the body frame at the reference pose: points of
 * its edge from the hilt out, then what meets a body blunt before it: the hand, and any region of the item that
 * stands out past the edge. And the way the edge faces, and where the item ends. The edge is read to `short` m
 * from its end.
 */
export function bladeOf(spec: BodySpec, hand: Side, way: (at: Vec3, facing: Vec3) => number, short: number) {
  const carried = carriedAt(spec, pairedSegment("hand", hand))!;
  const frame = carriedFrame(carried);
  const place = (point: Vec3): Vec3 => bodyPoint(frame, point);
  const regions = carried.item.contacts ?? [];
  const edges = regions.flatMap(({ shape, surface: { directed } }) => {
    if (directed?.mechanism !== "edge") return [];
    const facing = directed.direction.value;
    const line = [...leading(shape, facing)].sort((a, b) => a[1] - b[1]);
    const [hilt, end] = [line[0]!, line.at(-1)!];
    const ends = [hilt, add(end, scale(normalize(sub(hilt, end)), short))];
    const faces = sub(place(facing), place([0, 0, 0]));
    return [{ facing, faces, ends, alignment: directed.alignment.value, leads: way(place(middleOf(ends)), faces) }];
  });
  const edge = edges.reduce((a, b) => b.leads > a.leads ? b : a);
  const past = (point: Vec3): boolean => dot(point, edge.facing) > dot(edge.ends[0]!, edge.facing);
  const out = regions.filter(({ surface }) => !surface.directed).map(({ shape }) => middleOf(leading(shape, edge.facing))).filter(past);
  const knuckles = rigidPoints(spec, segmentOf(spec, pairedSegment("hand", hand))!).get("strike")!.value;
  return {
    edge: Array.from({ length: POINTS }, (_, i) =>
      place(add(edge.ends[0]!, scale(sub(edge.ends[1]!, edge.ends[0]!), i / (POINTS - 1))))),
    blunt: [knuckles, ...out.map(place)],
    end: place(regions.map(({ shape }) => middleOf(leading(shape, [0, 1, 0]))).reduce((a, b) => b[1] > a[1] ? b : a)),
    faces: edge.faces,
    alignment: edge.alignment,
  };
}

/** **What a cut would do from where its body stands** (`cutForecast`). */
export interface CutPath {
  readiness(ask: CutAsk): Readiness;
}

/**
 * **A swing whose path is known**: where its points go, body frame, in `INTERVALS` equal parts of it (`path`), the first `POINTS` of
 * them its edge's; the way the edge faces at each (`faces`), and how near to that a cut must be, the cosine (`alignment`); which
 * sample is at a part of the way through the arm's own swing (`through`); how long its wind takes from a body's angles as they are,
 * s (`winds`); and the times, pace and room of its settings (`Cut`).
 */
export interface KnownSwing extends Pick<Cut, "windSeconds" | "cutSeconds" | "recover" | "pace" | "room"> {
  readonly path: readonly SweepSample[];
  readonly faces: readonly Vec3[];
  readonly alignment: number;
  through(part: number): number;
  winds(angles: Readonly<Record<string, number>>): number;
}

/** How much longer one who slows evenly to rest in `seconds` would have gone on for the way he goes in `time`, s. */
const slowed = (time: number, seconds: number): number =>
  time <= 0 ? 0 : time < seconds ? time * time / (2 * seconds) : time - seconds / 2;

/** **A known swing about a body where it stands**: where it goes, and whether what it meets there is cut. */
export function swingOf({ path, faces, cutSeconds }: KnownSwing) {
  return {
    /**
     * Where its points go from now on, thrown by a body that stands `from` there now, `since` s after its foe was seen, wound up at
     * `after`. A swing is chosen out of many by where each goes, so a point is carried there in numbers.
     */
    goes({ x, y, z, face, going, up, halts }: Footing, since: number, after: number): readonly SweepSample[] {
      const forward = sin(face);
      const right = cos(face);
      return path.filter(({ time }) => time + after >= since).map(({ time: into, points }) => {
        const time = into + after;
        const gone = time - since;
        const short = halts ? slowed(gone, halts.seconds) : 0;
        const onX = going[0] * gone - (halts ? halts.walk[0] : 0) * short;
        const onZ = going[1] * gone - (halts ? halts.walk[1] : 0) * short;
        return { time, points: points.map(([px, h, pz]): Vec3 => {
          const atX = x + px * right + pz * forward;
          const atY = y + h;
          const atZ = z - px * forward + pz * right;
          if (!up) return [atX + onX, atY, atZ + onZ];
          // `leant`, about the hips.
          const [ux, uy, uz] = up;
          const upright = 1 / (1 + uy);
          const wx = atX - x;
          const wy = atY - y;
          const wz = atZ - z;
          const ax = ux * wy;
          const ay = -ux * wx - uz * wz;
          const az = uz * wy;
          return [
            x + (wx + ax + ux * ay * upright) + onX,
            y + (wy + ay + (-ux * ax - uz * az) * upright),
            z + (wz + az + uz * ay * upright) + onZ,
          ];
        }) };
      });
    },
    /** How squarely the edge meets `met`, its body standing as it does, rad off square; null, something else of the sword meets it. */
    offSquare(met: Crossing, after: number, { face, up }: Pick<Footing, "face" | "up">): number | null {
      if (met.point >= POINTS || met.closing <= 0) return null;
      const [x, y, z] = faces[Math.round((met.time - after) / cutSeconds * INTERVALS)]!;
      const turned: Vec3 = [x * cos(face) + z * sin(face), y, z * cos(face) - x * sin(face)];
      const into = dot(normalize(up ? leant(turned, up) : turned), scale(met.normal, -1));
      return acos(Math.max(-1, Math.min(1, into)));
    },
  };
}

/**
 * **What a swing of a known path meets**, carried with the body as it goes. Asked of a foe it answers with the first part the edge
 * meets edge first. What the hand, the hilt or the flat meets first it does not claim. Where it cuts nothing from here it says where
 * to stand: with the foe's nearest surface where the middle of the path goes; and where nothing is met from there either, it has
 * nothing to offer.
 */
export function cutForecast(spec: BodySpec, swing: KnownSwing): CutPath {
  const { path, through, winds, cutSeconds, pace, room } = swing;
  const halfway = path[through(1 / 2)]!.points;
  const crossed = path.slice(through(1 / 4), through(3 / 4) + 1).map((sample) => sample.points[MIDDLE]![0]);
  const along = [halfway[0]![2], halfway[POINTS - 1]![2]].sort((a, b) => a - b) as [number, number];
  const across: [number, number] = [Math.min(...crossed), Math.max(...crossed)];
  const facing = atan2(across[1] - across[0], along[0] + along[1]);
  const seconds = swing.windSeconds + cutSeconds + swing.recover;
  const clear = trunksClear(spec);

  const { goes, offSquare } = swingOf(swing);
  const limit = acos(swing.alignment);
  /** What the cut first meets of `foe`, its body standing `from` there now, `since` s after the foe was seen, and wound up at `after`. */
  const meets = (foe: BodySense, from: Footing, since: number, after: number): Crossing | null =>
    firstCrossing(foe, goes(from, since, after));
  return {
    readiness({ view, target }) {
      const foe = sensedActionTarget(view, target);
      if (!foe || target.kind !== "body") return { kind: "blocked", reason: "no sensed opponent" };
      const { centre, facing: face, velocity } = view.legs;
      const { position } = view.root;
      const region = regionSegments(foe.spec, target.region);
      const height = position.y + halfway[MIDDLE]![1];
      const nearest = nearestSurface(view.senses, [centre.x, height, centre.z], () => true, foe.id, target.region);
      if (!nearest) return { kind: "blocked", reason: "no sensed surface" };
      const since = Math.max(0, view.time - (foe.time ?? view.time));
      const after = since + winds(view.angles);
      const window: Window = { at: nearest.at, on: foe.id, along, across, facing, speed: pace };
      const struck = (met: Crossing | null, at: number): Crossing | null =>
        met && region.includes(met.segment) && (offSquare(met, after, { face: at }) ?? Infinity) <= limit ? met : null;
      const from: Footing = { x: position.x, y: position.y, z: position.z, face, going: [velocity.x, velocity.z] };
      const here = struck(meets(foe, from, since, after), face);
      const forecast = (hit: Crossing | null): Window => hit
        ? { ...window, at: hit.at, strike: { segment: hit.segment, seconds, closing: hit.closing } } : window;
      const ahead = (nearest.at[0] - centre.x) * sin(face) + (nearest.at[2] - centre.z) * cos(face);
      if (here && room !== undefined && ahead < clearAhead(view, nearest.at, face, foe, clear) + room) {
        return { kind: "position", window: forecast(here), reason: "near" };
      }
      if (here) {
        return hypot(velocity.x, velocity.z) <= pace ? { kind: "ready", window: forecast(here) }
          : { kind: "position", window: forecast(here), reason: "fast" };
      }
      const spot = straightSpot(window, centre);
      const there = meets(foe, { x: spot.x, y: position.y, z: spot.z, face: spot.face, going: [0, 0] }, since, after);
      if (!there) return { kind: "beyond", reason: "its path meets nothing there" };
      const hit = struck(there, spot.face);
      return { kind: "position", window: hit ? { ...window, strike: { segment: hit.segment, seconds, closing: hit.closing } } : window,
        reason: "no cutting crossing" };
    },
  };
}

/**
 * **A cut through two poses**, each freedom along a path of its own (`spanOf`). Where its blade goes is worked out once from the body's
 * own joints and masses and the item's own faces (`strokePath`, `recoiled`), and what it meets from that (`cutForecast`).
 */
export function poseCut(spec: BodySpec, hand: Side, cut: Cut): HandCut {
  const chain = specChainTo(spec, pairedSegment("hand", hand));
  const stroke = { chain, from: cut.wind, to: cut.end, seconds: cut.cutSeconds, spans: (channel: string) => spanOf(cut, channel) };
  const goes = (points: readonly Vec3[]): readonly SweepSample[] =>
    recoiled(spec, stroke, strokePath(stroke, points, INTERVALS, 0), cut.holds);
  const [setsOff, takes] = [cut.lead ?? 0, cut.cutSeconds - (cut.lead ?? 0)];
  /** The sample of the path nearest `part` of the way through the arm's own swing. */
  const through = (part: number): number => Math.round((setsOff + takes * part) / cut.cutSeconds * INTERVALS);
  const half = through(1 / 2);
  // Which of the blade's edges leads: the one that faces the way it goes, halfway.
  const blade = bladeOf(spec, hand, (at, faces) => {
    const around = goes([at, add(at, faces)]);
    const went = sub(around[half + 1]!.points[0]!, around[half - 1]!.points[0]!);
    return dot(sub(around[half]!.points[1]!, around[half]!.points[0]!), went) / hypot(...went);
  }, 0);
  const points = [...blade.edge, ...blade.blunt];
  const path = goes(points);
  const faces = goes([blade.edge[MIDDLE]!, add(blade.edge[MIDDLE]!, blade.faces)]).map(({ points: [at, out] }) => sub(out!, at!));
  return {
    ...cutForecast(spec, { ...cut, path, faces, alignment: blade.alignment, through,
      winds: (angles) => windTime(cut.wind, cut.windSeconds, angles) }),
    times: cut,
    wound: () => cut.wind,
    // A freedom that sets off later goes on to where the wind asks it until it does, and from there.
    swung: (began, time) => Object.fromEntries(Object.entries(cut.end).map(([channel, goal]) => {
      const [begins, takes] = spanOf(cut, channel);
      const wound = cut.wind[channel]!;
      const sampled: [number, number, number] = [0, 0, 0];
      if (begins === 0) scalarPathToRef(...began[channel]!, goal, time, takes, sampled);
      else if (time < begins) scalarPathToRef(...began[channel]!, wound, time, begins, sampled);
      else scalarPathToRef(wound, 0, goal, time - begins, takes, sampled);
      const [angle, rate, acceleration] = sampled;
      return [channel, { angle, rate, acceleration, seconds: cut.pathSeconds, firm: true }];
    })),
  };
}
