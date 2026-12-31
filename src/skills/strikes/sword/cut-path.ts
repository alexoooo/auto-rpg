import { pointsInto } from "../../../combat/points.ts";
import type { BodyView } from "../../../control/body.ts";
import { specChainTo } from "../../../control/kinematics.ts";
import { scalarPathToRef } from "../../../control/point-path.ts";
import { pairedSegment, type Side } from "../../../core/bodies/bilateral.ts";
import { carriedFrame, rigidPoints } from "../../../core/bodies/build/rigid.ts";
import { opposite } from "../../../core/bodies/mirror.ts";
import { bodyPoint, carriedAt, segmentOf, type BodySpec, type ItemShape } from "../../../core/bodies/spec/body.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import { add, dot, scale, sub } from "../../../core/bodies/spec/vec.ts";
import type { BodySense } from "../../../core/bodies/senses.ts";
import { atan2, cos, hypot, sin } from "../../../core/math/real.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import type { Readiness, TargetRef, Window } from "../../framework/action.ts";
import { regionSegments, sensedActionTarget } from "../../framework/action-aim.ts";
import { straightSpot } from "../../intent/action-window.ts";
import { firstCrossing, swungFrom, type Crossing, type SweepSample } from "../../perception/sweep.ts";
import { nearestSurface } from "../../perception/targets.ts";
import { recoiled, strokePath } from "../shared/stroke-path.ts";

/**
 * **A cut's settings**: the poses it goes through, of the arm's and the trunk's freedoms by channel, rad, the right hand's: wound
 * up (`wind`) and at the end of its swing (`end`); how long each way takes, s; how long the hand is left to come back, s; the
 * response each freedom follows its path with, s; and the fastest its body may go over the ground as it begins, m/s. With `lead`, the
 * trunk swings that much before the arm, s: it is through that much before the cut ends, and the arm sets off that much after it
 * begins (`spanOf`). Swung together, the arm speeding up holds the chest back, and the push of both turns the hips away from the cut.
 * With `holds`, the cut foretells its path with the feet turning the body back over that long, s, as the swing turns it (`recoiled`);
 * absent, with feet that give way. With `follow`, its swing is over that long after it first touches a body, s; absent, it goes on for
 * its time, pushing on what has stopped it. With `arm`, what the arm behind the blade would meet first is no cut either: chest to
 * chest there is no room to swing. Absent, only the hand and what it holds are read.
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
  readonly arm?: boolean;
}

/** When a freedom sets off in `cut`'s swing and how long it takes, s: the trunk's, which are neither side's, `lead` before the arm's. */
export const spanOf = ({ cutSeconds, lead = 0 }: Cut, channel: string): readonly [begins: number, takes: number] =>
  [opposite(channel) === channel ? 0 : lead, cutSeconds - lead];

/** How near each freedom is to where the wind asked it as it is wound up, rad. */
export const POSED = .15;

/** How many parts a cut's path is read in. */
const INTERVALS = 12;

/** How many points of an edge are read, from the hilt out: near enough that no limb slips between two. */
const POINTS = 9;

/** The one of them in the middle. */
const MIDDLE = (POINTS - 1) / 2;

/** What a cut is asked of: whom it is thrown at, by a body as it stands. */
interface CutAsk {
  readonly view: BodyView;
  readonly target: TargetRef;
}

/** Where the frame of a body stands that a cut's path goes with, the way it faces, and how it goes over the ground (x, z), m/s. */
interface Footing {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly face: number;
  readonly going: readonly [number, number];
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
 * stands out past the edge. And the way the edge faces.
 */
function bladeOf(spec: BodySpec, hand: Side, way: (at: Vec3, facing: Vec3) => number) {
  const carried = carriedAt(spec, pairedSegment("hand", hand))!;
  const frame = carriedFrame(carried);
  const place = (point: Vec3): Vec3 => bodyPoint(frame, point);
  const regions = carried.item.contacts ?? [];
  const edges = regions.flatMap(({ shape, surface: { directed } }) => {
    if (directed?.mechanism !== "edge") return [];
    const facing = directed.direction.value;
    const line = [...leading(shape, facing)].sort((a, b) => a[1] - b[1]);
    const ends = [line[0]!, line.at(-1)!];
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
    faces: edge.faces,
    alignment: edge.alignment,
  };
}

/** **What a cut would do from where its body stands** (`cutPath`). */
export interface CutPath {
  readiness(ask: CutAsk): Readiness;
}

/**
 * **A cut's path, and what it meets.** It is worked out once from the body's own joints and masses and the item's own faces
 * (`strokePath`, `recoiled`), and carried with the body as it goes. Asked of a foe it answers with the first part the edge meets
 * edge first. What the hand, the hilt or the flat meets first it does not claim. Where it cuts nothing from here it says where to
 * stand: with the foe's nearest surface where the middle of the path goes; and where nothing is met from there either, it has
 * nothing to offer.
 */
export function cutPath(spec: BodySpec, hand: Side, cut: Cut): CutPath {
  const chain = specChainTo(spec, pairedSegment("hand", hand));
  const stroke = { chain, from: cut.wind, to: cut.end, seconds: cut.cutSeconds, spans: (channel: string) => spanOf(cut, channel) };
  const goes = (points: readonly Vec3[], along = chain): readonly SweepSample[] =>
    recoiled(spec, stroke, strokePath({ ...stroke, chain: along }, points, INTERVALS, 0), cut.holds);
  const [setsOff, takes] = [cut.lead ?? 0, cut.cutSeconds - (cut.lead ?? 0)];
  /** The sample of the path nearest `part` of the way through the arm's own swing. */
  const through = (part: number): number => Math.round((setsOff + takes * part) / cut.cutSeconds * INTERVALS);
  const half = through(1 / 2);
  // Which of the blade's edges leads: the one that faces the way it goes, halfway.
  const blade = bladeOf(spec, hand, (at, faces) => {
    const around = goes([at, add(at, faces)]);
    const went = sub(around[half + 1]!.points[0]!, around[half - 1]!.points[0]!);
    return dot(sub(around[half]!.points[1]!, around[half]!.points[0]!), went) / hypot(...went);
  });
  const points = [...blade.edge, ...blade.blunt];
  // The part the hand hangs from, by the end it hangs from in turn and its middle.
  const { parent } = spec.joints.find(({ child }) => child === pairedSegment("hand", hand))!;
  const { proximal, distal } = segmentOf(spec, parent)!;
  const arm = cut.arm ? goes([proximal.value, middleOf([proximal.value, distal.value])], specChainTo(spec, parent)) : null;
  const path = goes(points).map((sample, i): SweepSample => arm ? { ...sample, points: [...sample.points, ...arm[i]!.points] } : sample);
  const faces = goes([blade.edge[MIDDLE]!, add(blade.edge[MIDDLE]!, blade.faces)]).map(({ points: [at, out] }) => sub(out!, at!));
  const halfway = path[half]!.points;
  const crossed = path.slice(through(1 / 4), through(3 / 4) + 1).map((sample) => sample.points[MIDDLE]![0]);
  const along = [halfway[0]![2], halfway[POINTS - 1]![2]].sort((a, b) => a - b) as [number, number];
  const across: [number, number] = [Math.min(...crossed), Math.max(...crossed)];
  const facing = atan2(across[1] - across[0], along[0] + along[1]);
  const seconds = cut.windSeconds + cut.cutSeconds + cut.recover;

  /** How long the wind takes from `angles`, s: until its furthest freedom is as near as its cut waits for (`POSED`). */
  const winds = (angles: Readonly<Record<string, number>>): number => {
    const furthest = Math.max(...Object.entries(cut.wind).map(([channel, goal]) => Math.abs((angles[channel] ?? 0) - goal)));
    const sampled: [number, number, number] = [0, 0, 0];
    for (let i = 0; i < INTERVALS; i++) {
      const time = cut.windSeconds * i / INTERVALS;
      scalarPathToRef(furthest, 0, 0, time, cut.windSeconds, sampled);
      if (sampled[0] <= POSED) return time;
    }
    return cut.windSeconds;
  };
  /** What the cut first meets of `foe`, its body standing `from` there now, `since` s after the foe was seen, and wound up at `after`. */
  const meets = (foe: BodySense, from: Footing, since: number, after: number): Crossing | null => {
    const samples = swungFrom({ path, height: from.y, after }, from.x, from.z, from.face);
    return firstCrossing(foe, samples.map(({ time, points: at }): SweepSample => {
      const gone = time - since;
      return { time, points: at.map(([x, y, z]): Vec3 => [x + from.going[0] * gone, y, z + from.going[1] * gone]) };
    }));
  };
  /** Whether `met` is cut: met by the edge, the edge facing it as the rules ask. */
  const cuts = (met: Crossing, after: number, face: number): boolean => {
    if (met.point >= blade.edge.length || met.closing <= 0) return false;
    const [x, y, z] = faces[Math.round((met.time - after) / cut.cutSeconds * INTERVALS)]!;
    const turned: Vec3 = [x * cos(face) + z * sin(face), y, z * cos(face) - x * sin(face)];
    return pointsInto(turned, scale(met.normal, -1), blade.alignment);
  };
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
      const window: Window = { at: nearest.at, on: foe.id, along, across, facing, speed: cut.pace };
      const struck = (met: Crossing | null, at: number): Crossing | null =>
        met && region.includes(met.segment) && cuts(met, after, at) ? met : null;
      const from: Footing = { x: position.x, y: position.y, z: position.z, face, going: [velocity.x, velocity.z] };
      const here = struck(meets(foe, from, since, after), face);
      const forecast = (hit: Crossing | null): Window => hit
        ? { ...window, at: hit.at, strike: { segment: hit.segment, seconds, closing: hit.closing } } : window;
      if (here) {
        return hypot(velocity.x, velocity.z) <= cut.pace ? { kind: "ready", window: forecast(here) }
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
