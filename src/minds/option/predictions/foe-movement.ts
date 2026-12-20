import { deepFreeze } from "../../../core/state.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { nearestBody, type MeasuredBody, validBodies } from "../../../skills/framework/profile/measured-body.ts";
import { hypot } from "../../../core/math/real.ts";
import type { Origin } from "../../../skills/framework/profile/profile.ts";
import { remembered } from "../../../core/remembered.ts";
import type { FoeMovement } from "../contract/predictors.ts";
import type { Situation } from "../contract/situation.ts";
import { graceAt } from "../situation/reach-memory.ts";
import { treesAt, validTrees, type Trees } from "./value/boosted-trees.ts";
import { FEATURES, featuresOf, stateValueSource, readingAt, STATE_FEATURES, type Reading } from "./value/state-value.ts";

/** **No move**: none along x or z. */
const NONE = Object.freeze({ x: 0, z: 0 });

/** Where each of the state's features (`STATE_FEATURES`) is among the state value's. */
const STATE_AT = STATE_FEATURES.map((name) => FEATURES.indexOf(name));

/**
 * What a measured foe's going reads past the state: the foe's velocity and the body's, along the
 * line from the body to the foe and across it (to its right), m/s.
 */
const GOES_MOTION = deepFreeze(["foeAlong", "foeAcross", "ownAlong", "ownAcross"]);

/** **Everything a measured foe's going reads**, by name, in `foeMovementFeatures`' order: what its asset is checked against. */
export const FOE_MOVEMENT_FEATURES = deepFreeze([...STATE_FEATURES, ...GOES_MOTION]);

/**
 * **The line from the body to the foe** (`frameOf`): its unit along (`ux`, `uz`), and a motion
 * over the ground in it (`into`).
 */
interface LineFrame {
  readonly ux: number;
  readonly uz: number;
  readonly into: (x: number, z: number) => readonly [number, number];
}

/**
 * **The line from the body to the foe in `r`**: its unit along, and `(x, z)` over the ground in it
 * (`along`, `across`: to the body's right as it faces the foe).
 */
export function frameOf(r: Reading): LineFrame {
  const dx = r.foeAt[0] - r.at[0];
  const dz = r.foeAt[1] - r.at[1];
  const d = hypot(dx, dz) || 1;
  const ux = dx / d;
  const uz = dz / d;
  return { ux, uz, into: (x, z) => [x * ux + z * uz, x * uz - z * ux] };
}

/** **The state `r` as numbers** (`FOE_MOVEMENT_FEATURES`). */
export function foeMovementFeatures(r: Reading): number[] {
  const state = featuresOf(r);
  const { into } = frameOf(r);
  return [...STATE_AT.map((i) => state[i]!), ...into(r.foeVelocity[0], r.foeVelocity[1]), ...into(r.velocity[0], r.velocity[1])];
}

/**
 * **Where foes went** (`assets/minds/foe-movement.json`, fitted by `research/minds/measure.mjs` from the
 * fight record): boosted trees over `FOE_MOVEMENT_FEATURES` reading how far the foe had moved over the
 * ground at each of `horizons` s on, along the line from the body to him and across it; the
 * bodies its bouts played (`MeasuredBody`) and where it came from.
 */
export interface FoeMovementFit {
  readonly origin: string;
  readonly from?: Origin;
  readonly bodies: readonly MeasuredBody[];
  readonly features: readonly string[];
  readonly horizons: readonly number[];
  readonly along: readonly Trees[];
  readonly across: readonly Trees[];
}

/** Whether `value` is a measured foe's going over today's `FOE_MOVEMENT_FEATURES`, its horizons rising, along and across fitted at each. */
export const validFoeMovement = (value: unknown): value is FoeMovementFit => {
  const v = value as FoeMovementFit | null;
  return !!v && typeof v === "object" && validBodies(v.bodies)
    && Array.isArray(v.features) && v.features.length === FOE_MOVEMENT_FEATURES.length
    && v.features.every((name, i) => name === FOE_MOVEMENT_FEATURES[i])
    && Array.isArray(v.horizons) && v.horizons.length > 0 && v.horizons.every((h, i) => Number.isFinite(h) && h > (v.horizons[i - 1] ?? 0))
    && Array.isArray(v.along) && v.along.length === v.horizons.length && v.along.every(validTrees)
    && Array.isArray(v.across) && v.across.length === v.horizons.length && v.across.every(validTrees);
};

/**
 * **Where the foe goes, as `value` measured it** (`FoeMovement`), for the body `body` (found by its numbers, `nearestBody`):
 * against a foe it was fitted on (`stateValueSource`), how far its trees read him moved at each of
 * its horizons, along the line from the body to him and across it, read off at the seconds asked
 * along straight lines between them (from none at none), and as far as the last past it. Null where
 * no body it was fitted on holds what this one holds.
 */
export function foeMovement(value: FoeMovementFit, body: BodySpec): FoeMovement | null {
  if (!nearestBody(value.bodies, body)) return null;
  const sourceOf = stateValueSource(value.bodies, body);
  const horizons = value.horizons;
  return {
    from: remembered((at: Situation) => {
      const reading = sourceOf(at.focus) && readingAt(at, graceAt(at), []);
      if (!reading) return null;
      const x = foeMovementFeatures(reading);
      const { ux, uz } = frameOf(reading);
      const moved = horizons.map((_, k) => {
        const a = treesAt(value.along[k]!, x);
        const c = treesAt(value.across[k]!, x);
        return { x: a * ux + c * uz, z: a * uz - c * ux };
      });
      return (seconds: number) => {
        if (!(seconds > 0)) return NONE;
        const k = horizons.findIndex((h) => h >= seconds);
        if (k < 0) return moved[moved.length - 1]!;
        const was = k === 0 ? 0 : horizons[k - 1]!;
        const from = k === 0 ? NONE : moved[k - 1]!;
        const to = moved[k]!;
        const share = (seconds - was) / (horizons[k]! - was);
        return { x: from.x + share * (to.x - from.x), z: from.z + share * (to.z - from.z) };
      };
    }),
    source: (at) => sourceOf(at.focus),
  };
}
