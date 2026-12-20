import { remembered } from "../../../core/remembered.ts";
import { deepFreeze } from "../../../core/state.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { nearestBody, type MeasuredBody, validBodies } from "../../../skills/framework/profile/measured-body.ts";
import { exp, hypot } from "../../../core/math/real.ts";
import { POSITIONS, type Position } from "../../../control/ground-reading.ts";
import type { Origin } from "../../../skills/framework/profile/profile.ts";
import { moveTrees, validTrees, type Trees } from "./value/boosted-trees.ts";
import { stateValueSource, type Reading } from "./value/state-value.ts";
import { CLINCHED } from "./by-hand.ts";
import type { FallRate, Landing } from "../contract/predictors.ts";
import type { Situation } from "../contract/situation.ts";

/** What a fall's model reads of a state (`Reading`): where the two stand and how they move, the body's posture and carriage. */
export type FallReading = Pick<Reading, "range" | "apart" | "posture" | "carriage" | "velocity" | "foeVelocity" | "at" | "foeAt">;

/**
 * **What a fall's model reads** (`fallFeatures`), by name: of the state as an Option is begun, the
 * range and the centres apart (m), the two closing and crossing along the line between them and
 * each one's speed (m/s), the body's posture and its carriage's stagger, width and height; of the
 * Option, as its model says, its seconds, how far it moves the body and how far from the foe it
 * leaves it (m; -1 where it names no end). Never its kind or its name.
 */
export const FALL_FEATURES = deepFreeze([
  "range", "apart", "closing", "across", "ownSpeed", "foeSpeed", "posture", "stagger", "width", "height", "seconds", "moved", "endApart",
]);

/** **The state `r` and an Option of `seconds` ending at `end` as numbers** (`FALL_FEATURES`). */
export function fallFeatures(r: FallReading, seconds: number, end: { readonly x: number; readonly z: number } | null): number[] {
  return withMove(fallState(r), r, seconds, end);
}

function fallState(r: FallReading): number[] {
  const dx = r.foeAt[0] - r.at[0];
  const dz = r.foeAt[1] - r.at[1];
  const d = hypot(dx, dz) || 1;
  const ux = dx / d;
  const uz = dz / d;
  const rvx = r.velocity[0] - r.foeVelocity[0];
  const rvz = r.velocity[1] - r.foeVelocity[1];
  const posture = POSITIONS.indexOf(r.posture as (typeof POSITIONS)[number]);
  return [
    r.range, r.apart, rvx * ux + rvz * uz, Math.abs(-rvx * uz + rvz * ux), hypot(...r.velocity), hypot(...r.foeVelocity),
    posture < 0 ? POSITIONS.length : posture, ...r.carriage,
  ];
}

const FALL_STATE_SIZE = FALL_FEATURES.indexOf("seconds");

/** Reuse the fixed state while comparing moves that start there. */
function withMove(x: number[], r: FallReading, seconds: number, end: { readonly x: number; readonly z: number } | null): number[] {
  x.length = FALL_STATE_SIZE;
  x.push(seconds, end ? hypot(end.x - r.at[0], end.z - r.at[1]) : -1, end ? hypot(end.x - r.foeAt[0], end.z - r.foeAt[1]) : -1);
  return x;
}

/**
 * **How a body falls** (`assets/minds/fall-rate.json`, fitted by `research/minds/measure.mjs` from the
 * fight record): how often, unstruck, while an Option that holds or walks runs, boosted trees over
 * `FALL_FEATURES` reading the log of its falls a second; the posture each of its falls came to rest
 * in, with the share of them; the bodies its bouts played (`MeasuredBody`) and where it came from.
 */
export interface FallRateFit {
  readonly origin: string;
  readonly from?: Origin;
  readonly bodies: readonly MeasuredBody[];
  readonly features: readonly string[];
  readonly rate: Trees;
  readonly lands: readonly (readonly [string, number])[];
}

/** Whether `value` is a fall model over today's `FALL_FEATURES`. */
export const validFallRate = (value: unknown): value is FallRateFit => {
  const v = value as FallRateFit | null;
  return !!v && typeof v === "object" && validBodies(v.bodies)
    && Array.isArray(v.features) && v.features.length === FALL_FEATURES.length && v.features.every((name, i) => name === FALL_FEATURES[i])
    && validTrees(v.rate)
    && Array.isArray(v.lands) && v.lands.length > 0
    && v.lands.every((land) => Array.isArray(land) && POSITIONS.includes(land[0] as Position) && land[1] > 0);
};

/** What a fall's model reads of the body at `at` (`FallReading`), as the state value reads it (`readingAt`); null with no focus. */
function fallReading(at: Situation): FallReading | null {
  const focus = at.focus;
  const own = at.carriages?.own;
  return focus && {
    range: at.range, apart: at.apart, posture: at.posture, carriage: own ? [own.stagger, own.width, own.height] : [0, 0, 0],
    velocity: [at.velocity.x, at.velocity.z], foeVelocity: [focus.velocity.x, focus.velocity.z],
    at: [at.where.x, at.where.z], foeAt: [focus.centre.x, focus.centre.z],
  };
}

const fallReader = remembered((rate: Trees) => moveTrees([rate], FALL_STATE_SIZE));

/**
 * **A body's falls holding or walking, as `value` measured them** (`FallRate`), for the body
 * `body` (found by its numbers, `nearestBody`): against a foe it was fitted on (`stateValueSource`), one less the chance of none
 * over the seconds, falls coming at the rate its trees read, and each fall lying as its falls came
 * to rest (its shares made to sum to one); against any other, and with no focus, as the clinch and the guess say (`CLINCHED`).
 * Null where no body it was fitted on holds what this one holds.
 */
export function fallRate(value: FallRateFit, body: BodySpec): FallRate | null {
  if (!nearestBody(value.bodies, body)) return null;
  const sourceOf = stateValueSource(value.bodies, body);
  const predict = fallReader(value.rate);
  let previous: Situation | null = null;
  let features: number[] = [];
  const whole = value.lands.reduce((sum, land) => sum + land[1], 0);
  const lands: readonly Landing[] = Object.freeze(value.lands.map(([posture, share]) =>
    Object.freeze({ posture: posture as Position, share: share / whole })));
  return {
    chance(at, seconds, end) {
      const reading = sourceOf(at.focus) ? fallReading(at) : null;
      if (!reading) return CLINCHED.chance(at, seconds, end);
      if (!(seconds > 0)) return 0;
      if (at !== previous) {
        features = fallState(reading);
        previous = at;
      }
      const [logRate] = predict(withMove(features, reading, seconds, end));
      return 1 - exp(-exp(logRate) * seconds);
    },
    source: (at) => sourceOf(at.focus) ?? CLINCHED.source(at),
    lands: (at) => sourceOf(at.focus) ? lands : CLINCHED.lands(at),
  };
}
