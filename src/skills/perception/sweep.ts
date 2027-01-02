import { solverNumbers, solvers } from "../../control/solvers.ts";
import type { BodySense } from "../../core/bodies/senses.ts";
import { cos, sin } from "../../core/math/real.ts";
import type { Vec3 } from "../../core/quantity.ts";
import type { Swing } from "../framework/action.ts";
import { SOLID, solidsOf } from "./openings.ts";

/** The same points of a striking surface at each sample, in world coordinates, seconds from the observation. */
export interface SweepSample {
  readonly time: number;
  readonly points: readonly Vec3[];
}

/** A stroke's path made from the ground point (`x`, `z`) facing `face`. */
export function swungFrom(
  { path, height, after }: Pick<Swing, "path" | "height" | "after">, x: number, z: number, face: number,
): readonly SweepSample[] {
  const forward = sin(face);
  const right = cos(face);
  return path.map(({ time, points }) => ({
    time: time + after,
    points: points.map(([px, h, pz]): Vec3 => [x + px * right + pz * forward, height + h, z - px * forward + pz * right]),
  }));
}

/**
 * What `swing`, made along `samples` (`swungFrom`), strikes of `foe`: the first surface it meets, where one of its parts; else null.
 * `foe` goes on as its parts move now, or, not `moving`, lies as it does: a swing made once a walk is done.
 */
export function struckBy(foe: BodySense, swing: Swing, samples: readonly SweepSample[], moving = true): Crossing | null {
  const hit = firstCrossing(foe, samples, moving);
  return hit && hit.closing > 0 && swing.strikes.includes(hit.segment) ? hit : null;
}

/** The first surface crossed by the stroke, with the speed into it in metres per second. */
export interface Crossing {
  readonly segment: string;
  /** Which of the path's points met it first, by its place among them. */
  readonly point: number;
  readonly at: Vec3;
  readonly normal: Vec3;
  readonly time: number;
  readonly closing: number;
  /** How the point that met it goes past it, m/s. */
  readonly going: Vec3;
}

/**
 * Where each part of a question and its answer lies in the solver's numbers (`Io` of `src/control/native/sweep.rs`): how many parts,
 * samples and points there are and what it found; the parts, their colliders and those's planes; the samples' times and their
 * points; and the crossings.
 */
const [PARTS, SOLIDS, PLANES, SAMPLES, POINTS] = [32, 64, 8192, 64, 32];
const [PART, PLANE, CROSSING] = [12, 4, 14];
const PART_AT = 4;
const SOLID_AT = PART_AT + PARTS * PART;
const PLANE_AT = SOLID_AT + SOLIDS * SOLID;
const TIME_AT = PLANE_AT + PLANES * PLANE;
const POINT_AT = TIME_AT + SAMPLES;
const CROSSING_AT = POINT_AT + SAMPLES * POINTS * 3;
const NUMBERS = CROSSING_AT + PARTS * CROSSING;

let numbers: Float64Array | null = null;

/** The solver's own numbers, one set a realm. */
function io(): Float64Array {
  const { sweep_io, sweep_size } = solvers();
  return numbers ??= solverNumbers(sweep_io(), sweep_size(), NUMBERS);
}

/** What parts the solver was last given: a stroke is swept past those alone. */
let given: object | null = null;

/** Where a stroke first enters a part, and on the way to which of its samples. */
interface Entered extends Crossing {
  readonly sample: number;
}

/**
 * **A body's parts for strokes to be swept past**, as they go on or, not `moving`, as they lie. Asked of a stroke it answers with every
 * part it goes through, each where first met, in the order met; null where the stroke begins inside one. It is asked of many strokes at
 * once: what the body is made of and where is read as it is made.
 */
function swept(foe: BodySense, moving: boolean, names: Iterable<string>): (path: readonly SweepSample[]) => readonly Entered[] | null {
  const parts = [...names].flatMap((name) => {
    const [solids, sensed] = [solidsOf(foe, name), foe.segments.get(name)];
    return solids && sensed ? [{ name, solids, sensed }] : [];
  });
  const give = (to: Float64Array): void => {
    let [part, solid, plane] = [PART_AT, SOLID_AT, PLANE_AT];
    for (const { solids, sensed: { position, rotation, velocity } } of parts) {
      position.toArray(to, part);
      to[part + 3] = rotation.x;
      to[part + 4] = rotation.y;
      to[part + 5] = rotation.z;
      to[part + 6] = rotation.w;
      if (moving) velocity.toArray(to, part + 7);
      else to.fill(0, part + 7, part + 10);
      to[part + 10] = solids.bound;
      to[part + 11] = solids.count;
      part += PART;
      if (part > SOLID_AT || solid + solids.each.length > PLANE_AT || plane + solids.planes.length > TIME_AT) {
        throw new Error(`a stroke is swept past at most ${PARTS} parts of ${SOLIDS} colliders and ${PLANES} planes`);
      }
      to.set(solids.each, solid);
      to.set(solids.planes, plane);
      solid += solids.each.length;
      plane += solids.planes.length;
    }
  };
  const mine = {};
  return (path) => {
    const to = io();
    if (given !== mine) give(to);
    given = mine;
    const points = path[0]!.points.length;
    if (path.length > SAMPLES || points > POINTS) throw new Error(`a stroke is at most ${SAMPLES} samples of ${POINTS} points`);
    to[0] = parts.length;
    to[1] = path.length;
    to[2] = points;
    let at = POINT_AT;
    for (let i = 0; i < path.length; i++) {
      const sample = path[i]!;
      to[TIME_AT + i] = sample.time;
      for (let k = 0; k < points; k++) {
        const point = sample.points[k]!;
        to[at++] = point[0];
        to[at++] = point[1];
        to[at++] = point[2];
      }
    }
    solvers().sweep_cross();
    const found = to[3]!;
    if (found < 0) return null;
    return Array.from({ length: found }, (_, i): Entered => {
      const from = CROSSING_AT + i * CROSSING;
      const three = (k: number): Vec3 => [to[from + k]!, to[from + k + 1]!, to[from + k + 2]!];
      return { segment: parts[to[from]!]!.name, point: to[from + 1]!, sample: to[from + 2]!, at: three(3), normal: three(6),
        time: to[from + 9]!, closing: to[from + 10]!, going: three(11) };
    });
  };
}

/** Intersect in the translating frame of each sensed part (at rest, not `moving`), carrying the earliest crossing back to world space. */
export function firstCrossing(foe: BodySense, path: readonly SweepSample[], moving = true): Crossing | null {
  const met = path.length < 2 ? null : swept(foe, moving, foe.segments.keys())(path);
  return met?.length ? met.reduce((first, one) => one.sample < first.sample ? one : first) : null;
}

/** **Every part of `foe`, as it lies, that a stroke goes through** (`swept`); none where it begins inside one. */
export function crossingsOf(foe: BodySense): (path: readonly SweepSample[]) => readonly Crossing[] {
  const through = swept(foe, false, foe.segments.keys());
  return (path) => path.length < 2 ? [] : through(path) ?? [];
}

/** A point on or inside any natural collider has no fresh exposed approach from there. */
export function surfaceContains(foe: BodySense, name: string, at: Vec3): boolean {
  return swept(foe, false, [name])([{ time: 0, points: [at] }]) === null;
}

/** First exposed entry into a sensed segment's primary collider or natural contact regions. */
export function surfaceEntry(foe: BodySense, name: string, from: Vec3, to: Vec3): Pick<Crossing, "at" | "normal"> | null {
  return swept(foe, false, [name])([{ time: 0, points: [from] }, { time: 1, points: [to] }])?.[0] ?? null;
}
