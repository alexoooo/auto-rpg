import { deepFreeze } from "../../../core/state.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { nearestBody, type MeasuredBody, validBodies } from "../../../skills/framework/profile/measured-body.ts";
import { hypot } from "../../../core/math/real.ts";
import type { WalkArrivalTime } from "../contract/predictors.ts";
import type { GroundPoint } from "../../../skills/framework/movement.ts";
import type { Origin } from "../../../skills/framework/profile/profile.ts";
import { keyedForests, validKeyed, validTrees, type KeyedTrees, type Trees } from "./value/boosted-trees.ts";
import { pairedTrees4 } from "./value/interval-trees.ts";
import { remembered } from "../../../core/remembered.ts";
import { stateValueSource } from "./value/state-value.ts";

/**
 * **What a walk's arrival is read from** (`walkFeatures`), by name, in order: the way to its spot,
 * m, straight from where the body stands; the body's speed along that way and across it, m/s; and
 * the focus's closing along it, m/s, toward the body.
 */
export const WALK_FEATURES = deepFreeze(["way", "along", "across", "closing"]);

/**
 * **How long the record's walks took to arrive** (`assets/minds/walk-arrival-time.json`, fitted by the
 * measuring command, `research/minds/walk-fit.mjs`): for each gait, as its walk Option names it
 * (its label, in lower case: "run", "quick start"), boosted regression trees over `WALK_FEATURES`
 * for the seconds from a state of a walk to a strike's window to its arrival there (`seconds`, its
 * strike taken next) and the speed along the way it arrived at (`speed`), of the walks the Minds
 * that played its bouts took with both bodies standing, and the span of each feature those states
 * cover (`over`, the least and the most), outside which they read nothing; and the bodies those
 * bouts played.
 */
export interface WalkArrivalTimeFit {
  readonly origin: string;
  readonly from?: Origin;
  readonly bodies: readonly MeasuredBody[];
  readonly features: readonly string[];
  readonly gaits: Readonly<Record<string, GaitTimes>>;
  /**
   * Where a gait holds no trees of its own: one forest of the seconds, reading its place
   * (`GaitTimes.key`) after the features (`KeyedTrees`).
   */
  readonly seconds?: KeyedTrees;
  /** The speed, as `seconds` is kept. */
  readonly speed?: KeyedTrees;
}

/**
 * **One gait's walk times** (`WalkArrivalTimeFit.gaits`): the span each feature was measured over
 * (`over`), and the trees that read a walk's seconds and the speed it arrives at, or its place in
 * the asset's forests (`key`).
 */
interface GaitTimes {
  /** Where a gait was measured apart from the rest (a fit that walked none of it kept it): its own origin. */
  readonly origin?: string;
  readonly over: readonly (readonly [number, number])[];
  readonly seconds?: Trees;
  readonly speed?: Trees;
  readonly key?: number;
}

/** A gait's walk times with its own trees (`GaitTimes`). */
type GaitTrees = GaitTimes & { readonly seconds: Trees; readonly speed: Trees };

/** **Each gait with its own trees** of `value`: its own, or the asset's forests read at its place (`keyedForests`), made once. */
export const walkGaits = remembered((value: WalkArrivalTimeFit): Readonly<Record<string, GaitTrees>> =>
  Object.fromEntries(Object.entries(value.gaits).map(([gait, one]) => [gait, {
    ...one, seconds: one.seconds ?? keyedForests(value.seconds!)[one.key!]!, speed: one.speed ?? keyedForests(value.speed!)[one.key!]!,
  }])));

/** Whether `gait` is read: its own trees, or a place in the asset's `seconds` and `speed`. */
const validGait = (gait: GaitTimes, value: WalkArrivalTimeFit): boolean => gait.seconds || gait.speed
  ? validTrees(gait.seconds) && validTrees(gait.speed)
  : [value.seconds, value.speed].every((one) => validKeyed(one, one?.keys.length ?? 0) && one!.feature === WALK_FEATURES.length
    && one!.keys[gait.key!] !== undefined);

/** A gait's immutable arrival model, prepared once across bodies that read the same asset. */
const arrivalOf = remembered((gait: GaitTrees) => pairedTrees4(gait.seconds, gait.speed));

/** Whether `value` is walk times over today's features (`WALK_FEATURES`). */
export const validWalkArrivalTime = (value: unknown): value is WalkArrivalTimeFit => {
  const v = value as WalkArrivalTimeFit | null;
  return !!v && typeof v === "object" && validBodies(v.bodies)
    && Array.isArray(v.features) && v.features.length === WALK_FEATURES.length && v.features.every((name, i) => name === WALK_FEATURES[i])
    && !!v.gaits && typeof v.gaits === "object"
    && Object.values(v.gaits).every((gait) => !!gait && validGait(gait, v)
      && Array.isArray(gait.over) && gait.over.length === WALK_FEATURES.length
      && gait.over.every((span) => Array.isArray(span) && span.length === 2 && span[0]! <= span[1]!));
};

/** **A walk's state as numbers** (`walkFeatures`): its features (`x`), and the way's direction (`ux`, `uz`). */
interface WalkState {
  readonly x: readonly number[];
  readonly ux: number;
  readonly uz: number;
}

/**
 * **A walk's state as walk times read it** (`WALK_FEATURES`): the body at `where` moving at
 * `velocity`, the focus moving at `foe`, walking to `spot`; and the way's direction (toward the
 * spot, along x where the body stands at it).
 */
export function walkFeatures(where: GroundPoint, velocity: GroundPoint, foe: GroundPoint, spot: GroundPoint): WalkState {
  const dx = spot.x - where.x;
  const dz = spot.z - where.z;
  const way = hypot(dx, dz);
  const ux = way > 0 ? dx / way : 1;
  const uz = way > 0 ? dz / way : 0;
  return { x: [way, velocity.x * ux + velocity.z * uz, Math.abs(-velocity.x * uz + velocity.z * ux), -(foe.x * ux + foe.z * uz)], ux, uz };
}

/**
 * **Walk times as a walk asks them** (`WalkArrivalTime`), for the body `body` (found by its numbers, `nearestBody`), none where no body
 * they were fitted on holds what this one holds: read where both bodies stand, as in every walk
 * they were fitted on, where its focus is read as a body they were fitted on too (`fittedOn`), its
 * gait was fitted and the state is within the span its states cover (`over`), the seconds and
 * speed no less than none.
 */
export function walkArrivalTime(value: WalkArrivalTimeFit, body: BodySpec): WalkArrivalTime | null {
  if (!nearestBody(value.bodies, body)) return null;
  const sourceOf = stateValueSource(value.bodies, body);
  return (at, gait, spot) => {
    const focus = at.focus;
    const model = walkGaits(value)[gait];
    const source = model ? sourceOf(focus) : null;
    if (!focus || !model || !source) return null;
    // The walks were measured with both bodies standing. A walk where either is not, such as one
    // round a foe down by its own body's rule, is timed by its gait along its own way instead.
    if (at.posture !== "standing" || focus.down) return null;
    const { x } = walkFeatures(at.where, at.velocity, focus.velocity, spot);
    if (!x.every((read, f) => read >= model.over[f]![0] && read <= model.over[f]![1])) return null;
    const [seconds, speed] = arrivalOf(model)(x);
    return { seconds: Math.max(0, seconds), speed: Math.max(0, speed), source };
  };
}
