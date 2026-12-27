import { segmentDistanceSquared } from "../../core/math/segment.ts";
import { fistOn } from "../../core/bodies/human/endpoints.ts";
import { Quaternion, Vector3 } from "../../core/math/vector.ts";
import type { BodyView } from "../../control/body.ts";
import { attackPathToRef, attackPathWork, ATTACK_PATH } from "../reach/attack-path.ts";
import { pointPathTargetToRef } from "../../control/point-path.ts";
import { intoFrameToRef } from "../../control/kinematics.ts";
import type { BlowFamily } from "../reach/attack-path.ts";
import { aimOf } from "../reach/hand.ts";
import { placedReach, shoulderFromHead } from "../reach/arm-reach.ts";
import {
  frameOf,
  configurationShapeAt,
  type ConfigurationName,
  type BodySpec,
  type SegmentSpec,
  segmentOf,
} from "../../core/bodies/spec/body.ts";
import type { Vec3 } from "../../core/quantity.ts";
import { add, dot, length, scale, sub } from "../../core/bodies/spec/vec.ts";
import { hypot } from "../../core/math/real.ts";
import type { BodySense } from "../../core/bodies/senses.ts";
import { convexHull, type Hull } from "../../core/bodies/spec/hull.ts";
import { hullEntry } from "./hull-entry.ts";
import type { Side } from "../../core/bodies/bilateral.ts";

/**
 * **How an opening is ranked** among the foe's head, upper-trunk and middle-trunk surfaces, lowest
 * score first: each a cost added to the score, or a setting of the search.
 */
const OPENINGS = Object.freeze({
  // Seconds the sensed surfaces are carried on, linear and spin, past the observation's age.
  prediction: .12,
  // A blocked lane's cost; the cost per metre of distance off the arm's working range; the hand's radius, whole, as the lane's margin.
  blocked: 2, reachPenalty: 2, handMargin: 1,
  // Each surface's priority (head, upper trunk, middle trunk); an overhand's cost; a surface blocked last time's.
  head: 0, upperTrunk: .2, middleTrunk: .4, overhand: 0, repeated: 1,
  // The heights a capsule is aimed at, a fraction of its radius either side of its middle.
  elevation: .5,
  // Rays beside the head's middle, a fraction of its half-extent either side, kept on the sensed surface; 0 aims at the middle alone.
  headLateral: 0,
  // A hook's reach kept back, m, and its cost; the samples of a predicted hand path checked for a lane.
  hookReserve: .15, hookCost: .1, pathSamples: 4,
  // An uppercut's cost and reach kept back, m.
  uppercut: .1, uppercutReserve: .25,
  // How much a side blow's line from the striking shoulder off the surface's normal costs, by one
  // less its cosine: none unless a tuning asks.
  square: 0 });

/** What choosing a blow's family asks of it (`familyTerms`). */
interface FamilyTerms {
  /** The reach it keeps back. */
  readonly reserve: number;
  /** What it costs its score. */
  readonly cost: number;
  /** The vertical sense of its contact direction, 0 for none. */
  readonly vertical: -1 | 0 | 1;
}

/**
 * What choosing `family` asks of a blow: the reach it keeps back, its score, and the vertical sense
 * of its contact direction, 0 for none.
 */
function familyTerms(
  family: BlowFamily,
  settings: Readonly<Record<"hookReserve" | "hookCost" | "overhand" | "uppercut" | "uppercutReserve", number>>,
): FamilyTerms {
  switch (family) {
    case "straight": case "cross": case "downward": return { reserve: 0, cost: 0, vertical: 0 };
    case "hook": return { reserve: settings.hookReserve, cost: settings.hookCost, vertical: 0 };
    case "overhand": return { reserve: 0, cost: settings.overhand, vertical: -1 };
    case "uppercut": return { reserve: settings.uppercutReserve, cost: settings.uppercut, vertical: 1 };
    default: {
      const never: never = family;
      throw new Error(`unknown attack family ${never}`);
    }
  }
}

/** Immutable target preferences for development searches over the same geometry and executor. */
export type OpeningTuning = {
  readonly [K in
    | "head" | "upperTrunk" | "middleTrunk" | "blocked" | "reachPenalty" | "repeated"
    | "overhand" | "headLateral" | "hookCost" | "uppercut" | "uppercutReserve" | "square"]?: number
};

/** Each names one of the reader's (`OPENINGS`), and is finite; the lateral surface fraction stays on the sensed collider. */
export function validOpeningTuning(tuning: OpeningTuning): boolean {
  if (!tuning || typeof tuning !== "object" || Array.isArray(tuning)) return false;
  const lateral = tuning.headLateral ?? OPENINGS.headLateral;
  const known = Object.entries(tuning).every(([key, value]) => Object.hasOwn(OPENINGS, key) && Number.isFinite(value));
  return known && lateral >= 0 && lateral <= 1
    && (tuning.uppercutReserve ?? OPENINGS.uppercutReserve) >= 0;
}


/** Configuration proxies are immutable geometry, cached independently of observed poses. */
const CONFIGURED = new WeakMap<SegmentSpec, Map<ConfigurationName, SegmentSpec>>();
function configuredSegment(spec: BodySpec, segment: SegmentSpec, configuration: ConfigurationName | undefined): SegmentSpec {
  if (configuration === undefined || !segment.configurations) return segment;
  let configurations = CONFIGURED.get(segment);
  if (!configurations) CONFIGURED.set(segment, configurations = new Map());
  let configured = configurations.get(configuration);
  if (!configured) {
    configured = Object.freeze({ ...segment, shape: configurationShapeAt(spec, segment, configuration) });
    configurations.set(configuration, configured);
  }
  return configured;
}
function sensedSegment(foe: BodySense, name: string): SegmentSpec | undefined {
  const segment = segmentOf(foe.spec, name);
  return segment && configuredSegment(foe.spec, segment, foe.segments.get(name)?.configuration);
}

/** A round collider's centre line in its segment's frame, with its radius and the most its surface is from the frame's origin. */
interface Capsule {
  readonly a: Vec3;
  readonly b: Vec3;
  readonly radius: number;
  readonly bound: number;
}

/**
 * A convex collider in its segment's frame: its hull's planes, its corners, their middle and
 * extent, and the most a corner is from the origin.
 */
interface Polyhedron {
  readonly planes: Hull["planes"];
  readonly vertices: readonly Vec3[];
  readonly middle: Vec3;
  readonly extent: Vec3;
  readonly bound: number;
}

/** Sourced collider centre lines in their segment frames; this cache contains no changing poses. */
const LOCAL = new WeakMap<SegmentSpec, Capsule>();
const POLYS = new WeakMap<SegmentSpec, Polyhedron>();

/** The least of `vertices`' coordinate `k`. */
const leastAt = (vertices: readonly Vec3[], k: number): number => Math.min(...vertices.map(p => p[k]!));

/** The most of `vertices`' coordinate `k`. */
const mostAt = (vertices: readonly Vec3[], k: number): number => Math.max(...vertices.map(p => p[k]!));

/** `poly`'s middle's coordinate `k`, moved toward `local`'s by `OPENINGS.elevation` of its half-extent. */
const towardAt = (poly: Polyhedron, local: readonly number[], k: number): number =>
  poly.middle[k]! + (local[k]! > poly.middle[k]! ? 1 : local[k]! < poly.middle[k]! ? -1 : 0) * OPENINGS.elevation * poly.extent[k]! / 2;

function polyhedron(segment: SegmentSpec): Polyhedron | null {
  const shape = segment.shape;
  if(shape.kind!=="hull"&&shape.kind!=="box")return null;
  const found = POLYS.get(segment);
  if(found)return found;
  const frame = frameOf(segment);
  const local = (at:Vec3):Vec3 => {
    const d=sub(at,frame.origin);
    return [dot(d,frame.x),dot(d,frame.y),dot(d,frame.z)];
  };
  const vertices: Vec3[] = shape.kind==="hull"?shape.points.map(p=>local(p.value)):[];
  if(shape.kind==="box")for(const x of [-1/2,1/2])for(const y of [-1/2,1/2])for(const z of [-1/2,1/2])
    vertices.push(local(add(shape.centre.value,add(
      scale(frame.x,x*shape.size.value[0]),
      add(scale(frame.y,y*shape.size.value[1]),scale(frame.z,z*shape.size.value[2])),
    ))));
  const low: Vec3 = [leastAt(vertices, 0), leastAt(vertices, 1), leastAt(vertices, 2)];
  const high: Vec3 = [mostAt(vertices, 0), mostAt(vertices, 1), mostAt(vertices, 2)];
  const middle = scale(vertices.reduce((a,p)=>add(a,p),[0,0,0] as Vec3),1/vertices.length);
  const bound = Math.max(...vertices.map(p => length(p)));
  const result = Object.freeze({
    bound,
    planes: convexHull(vertices).planes,
    vertices: Object.freeze(vertices),
    middle,
    extent: sub(high, low),
  });
  POLYS.set(segment,result);
  return result;
}

function capsule(segment: SegmentSpec): Capsule | null {
  let local = LOCAL.get(segment);
  if (local) return local;
  const shape = segment.shape;
  if (shape.kind !== "capsule" && shape.kind !== "sphere") return null;
  const frame = frameOf(segment);
  const point = (at: Vec3): Vec3 => {
    const delta = sub(at, frame.origin);
    return [dot(delta, frame.x), dot(delta, frame.y), dot(delta, frame.z)];
  };
  const a = point(shape.kind === "capsule" ? shape.from.value : shape.centre.value);
  const b = point(shape.kind === "capsule" ? shape.to.value : shape.centre.value);
  local = Object.freeze({ a, b, radius: shape.radius.value, bound: Math.max(length(a), length(b)) + shape.radius.value });
  LOCAL.set(segment, local);
  return local;
}

/** A vertical ray onto the actual sensed surface, suitable for attacks over a grounded trunk. */
function upperSurface(foe: BodySense, name: string, from?: Vec3): Vec3 | null {
  return verticalSurface(foe, name, from, 1);
}

/** A ray from below onto the actual collider, for an upward attack. */
function lowerSurface(foe: BodySense, name: string, from?: Vec3): Vec3 | null {
  return verticalSurface(foe, name, from, -1);
}

/** The near face of an observed collider, including limbs below a standing opponent's trunk. */
export function nearSurface(foe: BodySense, name: string, from: Vec3): Vec3 | null {
  const segment = sensedSegment(foe, name);
  const sensed = foe.segments.get(name);
  if (!segment || !sensed) return null;
  const scratch = new Vector3();
  const inverse = new Quaternion();
  scratch.set(...from).subtractInPlace(sensed.position)
    .applyRotationQuaternionToRef(Quaternion.InverseToRef(sensed.rotation, inverse), scratch);
  const start: Vec3 = [scratch.x, scratch.y, scratch.z];
  const round = capsule(segment);
  const poly = polyhedron(segment);
  let at: Vec3 | null = null;
  if (round) {
    const axis = sub(round.b, round.a);
    const squared = dot(axis, axis);
    const centre = add(round.a, scale(axis, squared ? Math.max(0, Math.min(1, dot(sub(start, round.a), axis) / squared)) : 0));
    const normal = sub(start, centre);
    const size = length(normal);
    at = size ? add(centre, scale(normal, round.radius / size)) : add(centre, [round.radius, 0, 0]);
  } else if (poly) at = hullEntry(poly.planes, start, poly.middle);
  if (!at) return null;
  scratch.set(...at).applyRotationQuaternionToRef(sensed.rotation, scratch).addInPlace(sensed.position);
  return [scratch.x, scratch.y, scratch.z];
}

/** Immutable natural collider descriptions use the segment's common physical frame. */
const ENTRY_SHAPES = new WeakMap<SegmentSpec, readonly SegmentSpec[]>();

function entryShapes(segment: SegmentSpec): readonly SegmentSpec[] {
  let shapes = ENTRY_SHAPES.get(segment);
  if (!shapes) {
    shapes = Object.freeze([segment, ...(segment.contacts ?? []).map(contact => Object.freeze({ ...segment, shape: contact.shape }))]);
    ENTRY_SHAPES.set(segment, shapes);
  }
  return shapes;
}

/** The most a sensed segment's surface is from where the segment is sensed to be (`SegmentSense.position`), m; 0 with none. */
export function surfaceBound(foe: BodySense, name: string): number {
  const segment = sensedSegment(foe, name);
  return segment ? Math.max(...entryShapes(segment).map((shape) => capsule(shape)?.bound ?? polyhedron(shape)?.bound ?? 0)) : 0;
}

/** A point on or inside any natural collider has no fresh exposed approach from there. */
export function surfaceContains(foe: BodySense, name: string, at: Vec3): boolean {
  const segment = sensedSegment(foe, name);
  const sensed = foe.segments.get(name);
  return !!segment && !!sensed && entryShapes(segment).some(shape => shapeEntry(shape, sensed, at, at) === false);
}

/** First exposed entry into a sensed segment's primary collider or natural contact regions. */
export function surfaceEntry(foe: BodySense, name: string, from: Vec3, to: Vec3): { readonly at: Vec3; readonly normal: Vec3 } | null {
  const segment = sensedSegment(foe, name);
  const sensed = foe.segments.get(name);
  if (!segment || !sensed) return null;
  let best: { readonly at: Vec3; readonly normal: Vec3 } | null = null;
  let distance = Infinity;
  for (const shape of entryShapes(segment)) {
    const hit = shapeEntry(shape, sensed, from, to);
    if (hit === false) return null;
    if (!hit) continue;
    const dx = hit.at[0] - from[0];
    const dy = hit.at[1] - from[1];
    const dz = hit.at[2] - from[2];
    const squared = dx * dx + dy * dy + dz * dz;
    if (squared < distance) {
      best = hit;
      distance = squared;
    }
  }
  return best;
}

/** An internal start has no exposed entry into the compound segment. */
function shapeEntry(
  segment: SegmentSpec,
  sensed: { readonly position: Vector3; readonly rotation: Quaternion },
  from: Vec3,
  to: Vec3,
): { readonly at: Vec3; readonly normal: Vec3 } | false | null {
  const round = capsule(segment);
  const poly = polyhedron(segment);
  const bound = round?.bound ?? poly?.bound;
  if (bound === undefined) return null;
  const x = from[0] - sensed.position.x;
  const y = from[1] - sensed.position.y;
  const z = from[2] - sensed.position.z;
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const reach = bound + Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (x * x + y * y + z * z > reach * reach) return null;
  const scratch = new Vector3();
  const inverse = Quaternion.Inverse(sensed.rotation);
  const local = (p: Vec3): Vec3 => {
    scratch.set(...p).subtractInPlace(sensed.position).applyRotationQuaternionToRef(inverse, scratch);
    return [scratch.x, scratch.y, scratch.z];
  };
  const start = local(from);
  const finish = local(to);
  const direction = sub(finish, start);
  let at: Vec3 | null = null;
  let normal: Vec3 | null = null;
  if (poly) {
    if (poly.planes.every(plane => dot(plane.normal, start) <= plane.offset)) return false;
    at = hullEntry(poly.planes, start, finish);
    if (at) {
      let nearest = -Infinity;
      for (const plane of poly.planes) {
        const distance = dot(plane.normal, at) - plane.offset;
        if (distance > nearest) {
          nearest = distance;
          normal = plane.normal;
        }
      }
    }
  } else if (round) {
    const axis = sub(round.b, round.a);
    const squared = dot(axis, axis);
    const offset = sub(start, round.a);
    const projection = squared ? Math.max(0, Math.min(1, dot(offset, axis) / squared)) : 0;
    const nearest = sub(offset, scale(axis, projection));
    if (dot(nearest, nearest) <= round.radius * round.radius) return false;
    let first = Infinity;
    const roots = (a: number, b: number, c: number) => {
      const determinant = b * b - 4 * a * c;
      return a > 0 && determinant >= 0 ? [(-b - Math.sqrt(determinant)) / (2 * a), (-b + Math.sqrt(determinant)) / (2 * a)] : [];
    };
    const accept = (t: number, centre: Vec3) => {
      if (!(t >= 0 && t <= 1 && t < first)) return;
      const p = add(start, scale(direction, t));
      const n = sub(p, centre);
      if (!(dot(n, direction) < 0)) return;
      first = t;
      at = p;
      normal = scale(n, 1 / length(n));
    };
    if (squared) {
      const along = dot(offset, axis) / squared;
      const speed = dot(direction, axis) / squared;
      const radial = sub(offset, scale(axis, along));
      const motion = sub(direction, scale(axis, speed));
      for (const t of roots(dot(motion, motion), 2 * dot(radial, motion), dot(radial, radial) - round.radius * round.radius)) {
        const position = along + t * speed;
        if (position >= 0 && position <= 1) accept(t, add(round.a, scale(axis, position)));
      }
    }
    for (const [end, side] of [[round.a, -1], [round.b, 1]] as const) {
      const offset = sub(start, end);
      for (const t of roots(dot(direction, direction), 2 * dot(offset, direction), dot(offset, offset) - round.radius * round.radius)) {
        const position = dot(sub(add(start, scale(direction, t)), end), axis);
        if (!squared || side * position >= 0) accept(t, end);
      }
    }
  }
  if (!at || !normal) return null;
  scratch.set(...at).applyRotationQuaternionToRef(sensed.rotation, scratch).addInPlace(sensed.position);
  const position: Vec3 = [scratch.x, scratch.y, scratch.z];
  scratch.set(...normal).applyRotationQuaternionToRef(sensed.rotation, scratch);
  return { at: position, normal: [scratch.x, scratch.y, scratch.z] };
}

function verticalSurface(foe: BodySense, name: string, from: Vec3 | undefined, sense: 1 | -1): Vec3 | null {
  const segment=sensedSegment(foe,name);
  const sensed=foe.segments.get(name);
  if(!segment||!sensed)return null;
  const poly=polyhedron(segment);
  const round=capsule(segment);
  const scratch=new Vector3();
  const inverse=new Quaternion();
  const world=(p:Vec3):Vec3=>{
    scratch.set(...p).applyRotationQuaternionToRef(sensed.rotation,scratch).addInPlace(sensed.position);
    return [scratch.x,scratch.y,scratch.z];
  };
  if(round){
    const a=world(round.a);
    const b=world(round.b);
    const top=sense*a[1]>=sense*b[1]?a:b;
    return [top[0],top[1]+sense*round.radius,top[2]];
  }
  if(!poly)return null;
  let toward=poly.middle;
  if(from) {
    scratch.set(...from).subtractInPlace(sensed.position)
      .applyRotationQuaternionToRef(Quaternion.InverseToRef(sensed.rotation,inverse),scratch);
    const local=[scratch.x,scratch.y,scratch.z];
    toward = [towardAt(poly, local, 0), towardAt(poly, local, 1), towardAt(poly, local, 2)];
  }
  const middle=world(toward);
  scratch.set(middle[0],middle[1]+sense*foe.spec.stature.value,middle[2]).subtractInPlace(sensed.position)
    .applyRotationQuaternionToRef(Quaternion.InverseToRef(sensed.rotation,inverse),scratch);
  const entry=hullEntry(poly.planes,[scratch.x,scratch.y,scratch.z],toward);
  return entry?world(entry):null;
}

/** An opening found: the blow's hand, point and family, and how it ranks. */
interface Opening {
  readonly hand: Side;
  readonly target: Vec3;
  /** The face point the target is predicted from, in its segment's frame (`openingNow`). */
  readonly local: Vec3;
  readonly family: BlowFamily;
  readonly direction?: Vec3;
  readonly segment: string;
  readonly blocked: boolean;
  readonly reach: number;
  readonly score: number;
}

/** A guarding limb's centre line, world, and how near a blow's line may pass it: a work entry of the selector's own. */
interface Obstacle {
  readonly a: [number, number, number];
  readonly b: [number, number, number];
  radius: number
}

/** Whether the segment from `a` to `b` passes within any of the first `count` of `obstacles`' radii of its centre line. */
function crosses(obstacles: readonly Obstacle[], count: number, a: Vec3, b: Vec3): boolean {
  for (let k = 0; k < count; k++) {
    const o = obstacles[k]!;
    if (segmentDistanceSquared(a, b, o.a, o.b) <= o.radius * o.radius) return true;
  }
  return false;
}

/** Each repertoire's blow families (`openingSelector`). */
const LINEAR: readonly BlowFamily[] = Object.freeze(["straight"]);
const MIXED: readonly BlowFamily[] = Object.freeze(["straight", "hook"]);
const VERTICAL: readonly BlowFamily[] = Object.freeze(["straight", "hook", "overhand"]);
const BOXING: readonly BlowFamily[] = Object.freeze(["straight", "hook", "uppercut"]);
/** Each family alone: what a call that names its family weighs. */
const FAMILY: Readonly<Record<BlowFamily, readonly BlowFamily[]>> = Object.freeze({
  straight: LINEAR,
  cross: Object.freeze<BlowFamily[]>(["cross"]),
  hook: Object.freeze<BlowFamily[]>(["hook"]),
  downward: Object.freeze<BlowFamily[]>(["downward"]),
  overhand: Object.freeze<BlowFamily[]>(["overhand"]),
  uppercut: Object.freeze<BlowFamily[]>(["uppercut"]),
});

/** Round colliders are exact; convex guards use a conservative enclosing sphere for lane clearance. */
const GUARD_BOUNDS = new WeakMap<SegmentSpec, Capsule>();
function guardBound(segment: SegmentSpec): Capsule | null {
  const round = capsule(segment);
  if (round) return round;
  const known = GUARD_BOUNDS.get(segment);
  if (known) return known;
  const poly = polyhedron(segment);
  if (!poly) return null;
  const radius = Math.max(...poly.vertices.map(vertex => length(sub(vertex, poly.middle))));
  const bound = Object.freeze({ a: poly.middle, b: poly.middle, radius, bound: poly.bound });
  GUARD_BOUNDS.set(segment, bound);
  return bound;
}

/** Each spec's guarding limbs (its hands and forearms with a centre line), read once: what a blow's path must clear. */
const GUARDS = new WeakMap<BodySpec, readonly { readonly name: string; readonly local: Capsule }[]>();
function guardsOf(spec: BodySpec) {
  let guards = GUARDS.get(spec);
  if (!guards) GUARDS.set(spec, guards = Object.freeze(spec.segments.filter(s => /^hand\.|^forearm\./.test(s.name)).flatMap(segment => {
    const local = guardBound(segment);
    return local ? [{ name: segment.name, local }] : [];
  })));
  return guards;
}

/** Each spec's parts a blow is aimed at unless told others: its high mark, then its middle ones, read once. */
const TARGETS = new WeakMap<BodySpec, readonly string[]>();
function targetsOf(spec: BodySpec): readonly string[] {
  let names = TARGETS.get(spec);
  if (!names) TARGETS.set(spec, names = Object.freeze([spec.marks.high, ...spec.marks.middle]));
  return names;
}

/** The heights and sideways offsets a face is aimed at, as fractions of its half-extent (`OPENINGS.elevation`). */
const ELEVATIONS: readonly number[] = Object.freeze([-OPENINGS.elevation, 0, OPENINGS.elevation]);

/** The lateral offsets of a part other than the head: straight at it. */
const NO_OFFSET: readonly number[] = Object.freeze([0]);

/** A point path's start velocity: at rest. */
const AT_REST: Vec3 = Object.freeze([0, 0, 0] as const);

/** Each hand's effector by side. */

/** A sensed segment's pose and motion, as a foe's senses give it. */
type Sensed = BodySense["segments"] extends ReadonlyMap<string, infer S> ? S : never;

/**
 * **A call's search**, as the candidates it weighs read it: plain fields the selector sets each
 * call. The segment weighed: its name, its sensed pose and whether it was blocked last. The best so
 * far: whether there is one, and its family, segment, blocked, reach, score and vertical sense; its
 * target is the selector's `bestTarget`.
 */
interface Search {
  view: BodyView | null;
  hand: Side;
  aim: string;
  families: readonly BlowFamily[];
  linear: boolean;
  ahead: number;
  obstacles: number;
  name: string;
  sensed: Sensed | null;
  repeated: boolean;
  found: boolean;
  family: BlowFamily;
  segment: string;
  blocked: boolean;
  reach: number;
  score: number;
  vertical: number;
}

/**
 * A replaceable, bounded geometric selector; reads physical shapes and poses, never opponent policy
 * or health. A call allocates only the opening it returns: its candidates, paths and obstacles are
 * worked in arrays made once a selector and read by index, since a `for…of` over a frozen array
 * allocates at every element.
 */
/**
 * **Where an opening held at `local` on `foe`'s segment `name` (`Opening.local`) is aimed now**:
 * that point where the segment is sensed, led by its motion as the selector leads a face point
 * (`OPENINGS.prediction` and the sensing's age); null where the segment is not sensed.
 */
export function openingNow(view: BodyView, foe: BodySense, name: string, local: Vec3): Vec3 | null {
  const sensed = foe.segments.get(name);
  if (!sensed) return null;
  const at = NOW.set(local[0], local[1], local[2]).applyRotationQuaternionToRef(sensed.rotation, NOW).addInPlace(sensed.position);
  const ahead = OPENINGS.prediction + Math.max(0, view.time - (foe.time ?? view.time));
  const spin = sensed.spin;
  const velocity = sensed.velocity;
  const lx = at.x - sensed.centre.x;
  const ly = at.y - sensed.centre.y;
  const lz = at.z - sensed.centre.z;
  return [at.x + (velocity.x + (spin.y * lz - spin.z * ly)) * ahead, at.y + (velocity.y + (spin.z * lx - spin.x * lz)) * ahead,
    at.z + (velocity.z + (spin.x * ly - spin.y * lx)) * ahead];
}

/** `openingNow`'s work vector, which carries nothing between calls. */
const NOW = new Vector3();

export function openingSelector(spec: BodySpec, tuning: OpeningTuning = {}) {
  const hands = { left: fistOn(spec, "left"), right: fistOn(spec, "right") };
  if (!validOpeningTuning(tuning)) throw new Error("opening preferences must be finite and headLateral must be in [0,1]");
  const settings = { ...OPENINGS, ...tuning };
  /** The preference for a part by its segment's name (`OpeningTuning`'s `head`, `upperTrunk`, `middleTrunk`); none, 0. */
  const preference: Readonly<Record<string, number | undefined>> = settings;
  const headOffsets: readonly number[] = settings.headLateral ? [-settings.headLateral, 0, settings.headLateral] : [0];
  const scratch = new Vector3();
  const inverse = new Quaternion();
  // What a family asks of a blow, read once a family: the settings do not change.
  const terms = new Map<BlowFamily, FamilyTerms>();
  const termsOf = (family: BlowFamily) => {
    let found = terms.get(family);
    if (!found) terms.set(family, found = familyTerms(family, settings));
    return found;
  };
  // How near a blow's line may pass a guarding limb beyond its radius, by hand: a share of that hand's own radius.
  const marginOf = (hand: Side): number => {
    const segment = hands[hand];
    if (segment === undefined) return 0;
    const handShape = segmentOf(spec, segment)!.shape;
    return (handShape.kind === "capsule" || handShape.kind === "sphere" ? handShape.radius.value : 0) * OPENINGS.handMargin;
  };
  const margins: Readonly<Record<Side, number>> = { left: marginOf("left"), right: marginOf("right") };
  // A path's samples, in work arrays of this selector's own that carry nothing between calls.
  const along: [number, number, number] = [0, 0, 0];
  const work: [number, number, number] = [0, 0, 0];
  const previous: [number, number, number] = [0, 0, 0];
  const next: [number, number, number] = [0, 0, 0];
  // A candidate's face point, its predicted target and a hull's aim, likewise.
  const front: [number, number, number] = [0, 0, 0];
  const target: [number, number, number] = [0, 0, 0];
  const toward: [number, number, number] = [0, 0, 0];
  // A path's ends and contact direction in the body's frame, its path, and where its point path starts, likewise.
  const home: [number, number, number] = [0, 0, 0];
  const end: [number, number, number] = [0, 0, 0];
  const direction: [number, number, number] = [0, 0, 0];
  const from: { position: Vec3; readonly velocity: Vec3 } = { position: AT_REST, velocity: AT_REST };
  const path = attackPathWork();
  // The striking shoulder, world, and a candidate face's outward normal, likewise.
  const shoulder: [number, number, number] = [0, 0, 0];
  const normal: [number, number, number] = [0, 0, 0];
  // Where the hand starts, world; that start in a hull's frame; a capsule's ends and middle, world; and the best target found.
  const start: [number, number, number] = [0, 0, 0];
  const inside: [number, number, number] = [0, 0, 0];
  const bestTarget: [number, number, number] = [0, 0, 0];
  const bestFront: [number, number, number] = [0, 0, 0];
  const capsuleA: [number, number, number] = [0, 0, 0];
  const capsuleB: [number, number, number] = [0, 0, 0];
  const capsuleMiddle: [number, number, number] = [0, 0, 0];
  const capsuleParts: readonly Vec3[] = [capsuleA, capsuleMiddle, capsuleB];
  // The guarding limbs a call's paths must clear, grown to the most a foe has.
  const obstacles: Obstacle[] = [];
  const search: Search = {
    view: null,
    hand: "right",
    aim: "",
    families: LINEAR,
    linear: true,
    ahead: 0,
    obstacles: 0,
    name: "",
    sensed: null,
    repeated: false,
    found: false,
    family: "straight",
    segment: "",
    blocked: false,
    reach: 0,
    score: 0,
    vertical: 0,
  };
  /** `at`, in the frame of sensed segment `sensed`, into `out` in the world's. */
  const pointToRef = (sensed: { readonly position: Vector3; readonly rotation: Quaternion }, at: Vec3, out: [number, number, number]) => {
    scratch.set(at[0], at[1], at[2]).applyRotationQuaternionToRef(sensed.rotation, scratch).addInPlace(sensed.position);
    out[0] = scratch.x;
    out[1] = scratch.y;
    out[2] = scratch.z;
  };
  /** `at`, in `view`'s root frame, into `out` in the world's. */
  const worldToRef = (view: BodyView, at: Vec3, out: [number, number, number]) => {
    scratch.set(at[0], at[1], at[2]).applyRotationQuaternionToRef(view.root.rotation, scratch).addInPlace(view.root.position);
    out[0] = scratch.x;
    out[1] = scratch.y;
    out[2] = scratch.z;
  };
  /**
   * Each blow at `front`, a point on the searched segment's face (its top or bottom for an overhand
   * or an uppercut, its side for any other), scored: in the order the faces are found, so that a tie
   * keeps the first. The target is read into a work array, and copied only into the best.
   */
  const consider = (front: Vec3, face: "side" | "top" | "bottom", outward: Vec3 | null = null) => {
    const view = search.view;
    const hand = search.hand;
    const sensed = search.sensed;
    const name = search.name;
    if (view === null || sensed === null) throw new Error("a blow is weighed before its call set the search");
    const ahead = search.ahead;
    const spin = sensed.spin;
    const velocity = sensed.velocity;
    const lx = front[0] - sensed.centre.x;
    const ly = front[1] - sensed.centre.y;
    const lz = front[2] - sensed.centre.z;
    target[0] = front[0] + (velocity.x + (spin.y * lz - spin.z * ly)) * ahead;
    target[1] = front[1] + (velocity.y + (spin.z * lx - spin.x * lz)) * ahead;
    target[2] = front[2] + (velocity.z + (spin.x * ly - spin.y * lx)) * ahead;
    const armReach = placedReach(spec, hand, target[1] - view.head.y);
    const flat = hypot(target[0] - view.head.x, target[1] - target[1], target[2] - view.head.z);
    let off = 0;
    if (settings.square && outward) {
      const lx = target[0] - shoulder[0];
      const ly = target[1] - shoulder[1];
      const lz = target[2] - shoulder[2];
      const line = hypot(lx, ly, lz);
      if (line > 0) off = settings.square * (1 + (lx * outward[0] + ly * outward[1] + lz * outward[2]) / line);
    }
    const families = search.families;
    for (let f = 0; f < families.length; f++) {
      const family = families[f]!;
      if ((family === "overhand") !== (face === "top")) continue;
      if ((family === "uppercut") !== (face === "bottom")) continue;
      const terms = termsOf(family);
      const reach = Math.max(0, armReach - terms.reserve);
      let blocked: boolean;
      if (search.linear) blocked = crosses(obstacles, search.obstacles, start, target);
      else {
        intoFrameToRef(view.root, target, scratch);
        end[0] = scratch.x;
        end[1] = scratch.y;
        end[2] = scratch.z;
        const contactDirection = terms.vertical !== 0 ? scratch.set(0, terms.vertical, 0)
          .applyRotationQuaternionToRef(Quaternion.InverseToRef(view.root.rotation, inverse), scratch) : null;
        if (contactDirection) {
          direction[0] = contactDirection.x;
          direction[1] = contactDirection.y;
          direction[2] = contactDirection.z;
        }
        const p = view.effectors[hands[hand]!]!.points[search.aim]!;
        home[0] = p.x;
        home[1] = p.y;
        home[2] = p.z;
        attackPathToRef(home, end, hand, family, ATTACK_PATH, contactDirection ? direction : undefined, path);
        from.position = path.chamber;
        worldToRef(view, path.chamber, previous);
        blocked = false;
        const curve = path.curved ? path.curve : undefined;
        for (let sample = 1; sample <= settings.pathSamples; sample++) {
          pointPathTargetToRef(
            from, end, path.seconds * sample / settings.pathSamples, path.seconds, along, work, path.contactVelocity, curve,
          );
          worldToRef(view, along, next);
          if (crosses(obstacles, search.obstacles, previous, next)) {
            blocked = true;
            break;
          }
          previous[0] = next[0];
          previous[1] = next[1];
          previous[2] = next[2];
        }
      }
      const score = (preference[name] ?? 0) + (search.repeated ? settings.repeated : 0) + (blocked ? settings.blocked : 0)
        + settings.reachPenalty * Math.abs(flat - reach + ATTACK_PATH.windup) + terms.cost + off;
      if (!search.found || score < search.score) {
        search.found = true;
        bestTarget[0] = target[0];
        bestTarget[1] = target[1];
        bestTarget[2] = target[2];
        bestFront[0] = front[0];
        bestFront[1] = front[1];
        bestFront[2] = front[2];
        search.segment = name;
        search.family = family;
        search.blocked = blocked;
        search.reach = reach;
        search.score = score;
        search.vertical = terms.vertical;
      }
    }
  };
  return (
    view: BodyView,
    foe: BodySense,
    hand: Side,
    blockedSurface: string | null = null,
    repertoire: "linear" | "mixed" | "vertical" | "boxing" = "linear",
    selection?: { readonly family: BlowFamily; readonly segments: readonly string[]; readonly blocked?: readonly string[] },
  ): Opening | null => {
    const segment = hands[hand];
    if (segment === undefined) return null;
    const margin = margins[hand];
    const observed = view.effectors[hands[hand]!]!.feedback?.point;
    if (observed) {
      start[0] = observed[0];
      start[1] = observed[1];
      start[2] = observed[2];
    }
    else {
      const fist = view.pointMotion[segment]!.knuckles!.position;
      start[0] = fist.x;
      start[1] = fist.y;
      start[2] = fist.z;
    }
    const guards = guardsOf(foe.spec);
    let count = 0;
    for (let k = 0; k < guards.length; k++) {
      const guard = guards[k]!;
      const sensed = foe.segments.get(guard.name);
      if (!sensed) continue;
      const obstacle = obstacles[count] ??= { a: [0, 0, 0], b: [0, 0, 0], radius: 0 };
      const segment = sensedSegment(foe, guard.name);
      const local = segment && guardBound(segment);
      if (!local) continue;
      pointToRef(sensed, local.a, obstacle.a);
      pointToRef(sensed, local.b, obstacle.b);
      obstacle.radius = local.radius + margin;
      count++;
    }
    let families: readonly BlowFamily[];
    switch (repertoire) {
      case "linear":
        families = LINEAR;
        break;
      case "mixed":
        families = MIXED;
        break;
      case "vertical":
        families = VERTICAL;
        break;
      case "boxing":
        families = BOXING;
        break;
      default: {
        const never: never = repertoire;
        throw new Error(`unknown repertoire ${never}`);
      }
    }
    if (selection) families = FAMILY[selection.family];
    const high = foe.spec.marks.high;
    search.view = view;
    search.hand = hand;
    search.aim = aimOf(spec, hand);
    search.families = families;
    search.linear = repertoire === "linear";
    search.ahead = OPENINGS.prediction + Math.max(0, view.time - (foe.time ?? view.time));
    search.obstacles = count;
    search.found = false;
    if (settings.square) {
      const at = shoulderFromHead(spec, hand);
      scratch.set(at[0], at[1], at[2]).applyRotationQuaternionToRef(view.root.rotation, scratch).addInPlace(view.head);
      shoulder[0] = scratch.x;
      shoulder[1] = scratch.y;
      shoulder[2] = scratch.z;
    }
    const names = selection?.segments ?? targetsOf(foe.spec);
    for (let n = 0; n < names.length; n++) {
      const name = names[n]!;
      const segment = sensedSegment(foe, name);
      const sensed = foe.segments.get(name);
      const local = segment && capsule(segment);
      const poly = segment && polyhedron(segment);
      if ((!local && !poly) || !sensed) continue;
      const top = selection?.family === "overhand" || repertoire === "vertical" ? upperSurface(foe, name, start) : null;
      const bottom = selection?.family === "uppercut" || repertoire === "boxing" ? lowerSurface(foe, name, start) : null;
      search.name = name;
      search.sensed = sensed;
      search.repeated = name === blockedSurface || !!selection?.blocked?.includes(name);
      if (poly) {
        scratch.set(start[0], start[1], start[2]).subtractInPlace(sensed.position)
          .applyRotationQuaternionToRef(Quaternion.InverseToRef(sensed.rotation, inverse), scratch);
        inside[0] = scratch.x;
        inside[1] = scratch.y;
        inside[2] = scratch.z;
        const planes = poly.planes;
        for (let v = 0; v < ELEVATIONS.length; v++) for (let l = 0; l < ELEVATIONS.length; l++) {
          const vertical = ELEVATIONS[v]!;
          const lateral = ELEVATIONS[l]!;
          toward[0] = poly.middle[0] + lateral * poly.extent[0] / 2;
          toward[1] = poly.middle[1] + vertical * poly.extent[1] / 2;
          toward[2] = poly.middle[2] + 0;
          const entry = hullEntry(planes, inside, toward);
          if (!entry) continue;
          pointToRef(sensed, entry, front);
          let facing = planes[0]!;
          let nearest = -Infinity;
          for (let k = 0; k < planes.length; k++) {
            const plane = planes[k]!;
            const n = plane.normal;
            const d = (n[0] * entry[0] + n[1] * entry[1] + n[2] * entry[2]) - plane.offset;
            if (d > nearest) {
              nearest = d;
              facing = plane;
            }
          }
          scratch.set(facing.normal[0], facing.normal[1], facing.normal[2]).applyRotationQuaternionToRef(sensed.rotation, scratch);
          normal[0] = scratch.x;
          normal[1] = scratch.y;
          normal[2] = scratch.z;
          consider(front, "side", normal);
        }
      }
      if (local) {
        const a = capsuleA;
        const b = capsuleB;
        const radius = local.radius;
        pointToRef(sensed, local.a, a);
        pointToRef(sensed, local.b, b);
        capsuleMiddle[0] = (a[0] + b[0]) * (1 / 2);
        capsuleMiddle[1] = (a[1] + b[1]) * (1 / 2);
        capsuleMiddle[2] = (a[2] + b[2]) * (1 / 2);
        // The centre line's axis, and each candidate in numbers: this runs for every candidate blow each control step.
        const ax = b[0] - a[0];
        const ay = b[1] - a[1];
        const az = b[2] - a[2];
        const squared = ax * ax + ay * ay + az * az;
        const offsets = name === high ? headOffsets : NO_OFFSET;
        for (let q = 0; q < capsuleParts.length; q++) for (let e = 0; e < ELEVATIONS.length; e++) for (let o = 0; o < offsets.length; o++) {
          const part = capsuleParts[q]!;
          const elevation = ELEVATIONS[e]!;
          const lateral = offsets[o]!;
          const w0 = start[0] - part[0];
          const w2 = start[2] - part[2];
          const far = hypot(w0, 0, w2);
          const flatRadius = radius * Math.sqrt(1 - elevation * elevation);
          const c = Math.sqrt(1 - lateral * lateral);
          let cx = part[0];
          let cy = part[1];
          let cz = part[2];
          if (far > 0 && lateral === 0) {
            cx = part[0] + w0 * flatRadius / far;
            cy = part[1] + elevation * radius;
            cz = part[2] + w2 * flatRadius / far;
          }
          else if (far > 0) {
            cx = part[0] + (w0 * c + w2 * lateral) * flatRadius / far;
            cy = part[1] + elevation * radius;
            cz = part[2] + (w2 * c - w0 * lateral) * flatRadius / far;
          }
          const fraction = squared ? Math.max(0, Math.min(1, ((cx - a[0]) * ax + (cy - a[1]) * ay + (cz - a[2]) * az) / squared)) : 0;
          const nx = a[0] + ax * fraction;
          const ny = a[1] + ay * fraction;
          const nz = a[2] + az * fraction;
          const mx = cx - nx;
          const my = cy - ny;
          const mz = cz - nz;
          const normalLength = hypot(mx, my, mz);
          if (normalLength > 0) {
            const out = radius / normalLength;
            front[0] = nx + mx * out;
            front[1] = ny + my * out;
            front[2] = nz + mz * out;
            normal[0] = mx / normalLength;
            normal[1] = my / normalLength;
            normal[2] = mz / normalLength;
            consider(front, "side", normal);
          } else {
            front[0] = cx;
            front[1] = cy;
            front[2] = cz;
            consider(front, "side");
          }
        }
      }
      if (top) consider(top, "top");
      if (bottom) consider(bottom, "bottom");
    }
    if (!search.found) return null;
    const chosen = foe.segments.get(search.segment)!;
    scratch.set(bestFront[0], bestFront[1], bestFront[2]).subtractInPlace(chosen.position)
      .applyRotationQuaternionToRef(Quaternion.InverseToRef(chosen.rotation, inverse), scratch);
    return {
      hand,
      target: [bestTarget[0], bestTarget[1], bestTarget[2]],
      local: [scratch.x, scratch.y, scratch.z],
      segment: search.segment,
      family: search.family,
      blocked: search.blocked,
      reach: search.reach,
      score: search.score,
      ...(search.vertical !== 0 ? { direction: [0, search.vertical, 0] as Vec3 } : {}),
    };
  };
}

/**
 * **Derive what sensing `spec` derives from the spec alone** (each segment's hull or centre line
 * and its entry shapes, the guarding limbs, the parts aimed at), so a thread that is sent a spec
 * derives it as it arrives, not in the step a mind first senses a body of it. Each is cached by
 * the spec's own objects, as reading it derives it.
 */
export function deriveSensed(spec: BodySpec): void {
  for (const segment of spec.segments) {
    for (const configuration of [undefined, ...Object.keys(segment.configurations?.shapes ?? {})]) {
      const configured = configuredSegment(spec, segment, configuration);
      polyhedron(configured);
      capsule(configured);
      guardBound(configured);
      for (const shape of entryShapes(configured)) {
        polyhedron(shape);
        capsule(shape);
      }
    }
  }
  guardsOf(spec);
  targetsOf(spec);
}
