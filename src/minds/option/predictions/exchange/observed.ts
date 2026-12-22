import { validBodies, type MeasuredBody } from "../../../../skills/framework/profile/measured-body.ts";
import { treesAt, validTrees, type Trees } from "../value/boosted-trees.ts";

/** Inputs shared by the hub and the game, all available in the delayed observation. */
export const OBSERVED_FEATURES = Object.freeze([
  "range", "closing", "crossing", "striking", "down", "rising",
  "height", "mass", "heldMass", "reach", "ownHeight", "ownMass", "ownHeldMass", "ownReach",
]);

function bodyFeatures(body: MeasuredBody): number[] {
  let mass = 0;
  let reach = 0;
  for (const item of Object.values(body.held ?? {})) {
    mass += item.mass;
    reach = Math.max(reach, item.reach);
  }
  return [body.stature, body.mass, mass, reach];
}

export function observedFeatures(
  striker: MeasuredBody, struck: MeasuredBody, range: number, velocity: readonly [number, number], phase: string,
): number[] {
  return [range, velocity[0], Math.abs(velocity[1]), Number(phase === "striking"), Number(phase === "down"),
    Number(phase === "rising"), ...bodyFeatures(striker), ...bodyFeatures(struck)];
}

/** A body down pays for each second exposed, separately from the cost of getting up. */
export interface Exposure {
  readonly seconds: number;
  readonly lost: number;
  readonly rate: number;
}

/** Whether `down` is a body's exposure by posture, each a rate over some seconds. */
export const validExposures = (down: Readonly<Record<string, Exposure>> | undefined): boolean =>
  !!down && Object.values(down).every((row) => Number.isFinite(row.rate) && row.rate >= 0 && row.seconds > 0);

export interface ObservedPressure {
  readonly features: readonly string[];
  readonly bodies: readonly MeasuredBody[];
  readonly horizons: readonly number[];
  readonly models: readonly Trees[];
  readonly down: Readonly<Record<string, Exposure>>;
}

export function validObservedPressure(value: unknown): value is ObservedPressure {
  const model = value as Partial<ObservedPressure> | null;
  return !!model && validBodies(model.bodies) && model.bodies.length > 0
    && JSON.stringify(model.features) === JSON.stringify(OBSERVED_FEATURES)
    && Array.isArray(model.horizons) && model.horizons.length > 0
    && model.horizons.every((h, i) => Number.isFinite(h) && h > (model.horizons![i - 1] ?? 0))
    && Array.isArray(model.models) && model.models.length === model.horizons.length && model.models.every(validTrees)
    && validExposures(model.down);
}

/** Accumulated loss is nonnegative and cannot decrease at a later horizon. */
export function losses(models: readonly Trees[], features: number[]): number[] {
  const result: number[] = [];
  let previous = 0;
  for (const model of models) {
    previous = Math.max(previous, treesAt(model, features));
    result.push(previous);
  }
  return result;
}
