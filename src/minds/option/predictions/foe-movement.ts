import { deepFreeze } from "../../../core/state.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { nearestBody, type MeasuredBody, validBodies } from "../../../skills/framework/profile/measured-body.ts";
import { hypot } from "../../../core/math/real.ts";
import type { Origin } from "../../../skills/framework/profile/profile.ts";
import { remembered } from "../../../core/remembered.ts";
import type { FoeMovement } from "../contract/predictors.ts";
import type { Situation } from "../contract/situation.ts";
import { graceAt } from "../situation/reach-memory.ts";
import { keyedForests, treesAt, validKeyed, validTrees, type KeyedTrees, type Trees } from "./value/boosted-trees.ts";
import { FEATURES, featuresOf, stateOnly, stateSetOf, stateValueSource, readingAt, type Reading } from "./value/state-value.ts";

/** **No move**: none along x or z. */
const NONE = Object.freeze({ x: 0, z: 0 });

/**
 * What a measured foe's going reads past the state: the foe's velocity and the body's, along the
 * line from the body to the foe and across it (to its right), m/s.
 */
const GOES_MOTION = deepFreeze(["foeAlong", "foeAcross", "ownAlong", "ownAcross"]);

/** **Everything a measured foe's going reads of the state feature set `set`** (`stateSetOf`), by name, in `foeMovementFeatures`' order. */
export const goingFeaturesOf = remembered((set: readonly string[]): readonly string[] =>
  deepFreeze([...stateOnly(set), ...GOES_MOTION]));

/** **Everything a measured foe's going reads of the man's state** (`goingFeaturesOf`). */
export const FOE_MOVEMENT_FEATURES = goingFeaturesOf(FEATURES);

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

/** **The state `r` as numbers** (`goingFeaturesOf` the state feature set `set`). */
export function foeMovementFeatures(r: Reading, set: readonly string[] = FEATURES): number[] {
  const { into } = frameOf(r);
  return [...featuresOf(r, stateOnly(set)), ...into(r.foeVelocity[0], r.foeVelocity[1]), ...into(r.velocity[0], r.velocity[1])];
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
  /** How far along at each horizon: its trees, or one forest reading the horizon as a feature (`KeyedTrees`, `foeGoings`). */
  readonly along: readonly Trees[] | KeyedTrees;
  /** How far across, as `along` is kept. */
  readonly across: readonly Trees[] | KeyedTrees;
}

/** Each horizon's trees of `trees` (`FoeMovementFit.along`): its own, or its keyed forest read at each (`keyedForests`). */
const atHorizons = (trees: readonly Trees[] | KeyedTrees): readonly Trees[] => "forest" in trees ? keyedForests(trees) : trees;

/** **Each horizon's trees along and across** of `value` (`atHorizons`). */
export const foeGoings = (value: FoeMovementFit) => ({ along: atHorizons(value.along), across: atHorizons(value.across) });

/** Whether `trees` are a foe's going at `horizons`: each horizon's trees, or a forest keyed by them. */
const validGoing = (trees: readonly Trees[] | KeyedTrees | undefined, horizons: readonly number[]): boolean => {
  if (!trees || typeof trees !== "object") return false;
  if ("forest" in trees) return validKeyed(trees, horizons.length) && trees.keys.every((key, k) => key === horizons[k]);
  return trees.length === horizons.length && trees.every(validTrees);
};

/** Whether `value` is a measured foe's going over a feature set of today's (`goingFeaturesOf`), its horizons rising, each fitted. */
export const validFoeMovement = (value: unknown): value is FoeMovementFit => {
  const v = value as FoeMovementFit | null;
  return !!v && typeof v === "object" && validBodies(v.bodies)
    && stateSetOf(v.features, goingFeaturesOf) !== null
    && Array.isArray(v.horizons) && v.horizons.length > 0 && v.horizons.every((h, i) => Number.isFinite(h) && h > (v.horizons[i - 1] ?? 0))
    && validGoing(v.along, v.horizons) && validGoing(v.across, v.horizons);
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
  const { along, across } = foeGoings(value);
  const set = stateSetOf(value.features, goingFeaturesOf)!;
  return {
    from: remembered((at: Situation) => {
      const reading = sourceOf(at.focus) && readingAt(at, graceAt(at), []);
      if (!reading) return null;
      const x = foeMovementFeatures(reading, set);
      const { ux, uz } = frameOf(reading);
      const moved = horizons.map((_, k) => {
        const a = treesAt(along[k]!, x);
        const c = treesAt(across[k]!, x);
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
