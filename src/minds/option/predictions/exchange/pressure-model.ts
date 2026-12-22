import type { BodySpec } from "../../../../core/bodies/spec/body.ts";
import { deepFreeze } from "../../../../core/state.ts";
import { handSet } from "../../../../core/hand-set.ts";
import { bodySide, measuredBody, nearestBody, validBodies, type MeasuredBody } from "../../../../skills/framework/profile/measured-body.ts";
import type { Origin } from "../../../../skills/framework/profile/profile.ts";
import { measuredFrom, type Source } from "../../../../skills/framework/profile/source.ts";
import type { FoePhase } from "../../../../skills/perception/threat.ts";
import { remembered } from "../../../../core/remembered.ts";
import { fixedAt, keyedForests, treesAt, validKeyed, validTrees, type KeyedTrees, type Trees } from "../value/boosted-trees.ts";
import { losses, observedFeatures, validExposures, type Exposure, type ObservedPressure } from "./observed.ts";

/** What the foe can be doing as the struck body senses it (`FoePhase`), each a model of its own. */
const PHASES: readonly FoePhase[] = deepFreeze(["striking", "down", "rising", "clear"]);

/** What a phase's model reads of a moment, in order (`pressureFeatures`). */
export const PRESSURE_FEATURES = deepFreeze(
  ["range", "strikerStature", "strikerMass", "struckStature", "struckMass", "closing", "crossing"],
);

/** What a model fitted before the two bodies' speeds were read holds: the first of them, so it reads the same moment. */
const SPEEDLESS = PRESSURE_FEATURES.indexOf("closing");

/** Whether `features` are a pressure's: all of today's, or all but the speeds (`SPEEDLESS`). */
const pressureReads = (features: unknown): boolean =>
  [SPEEDLESS, PRESSURE_FEATURES.length].some((n) => JSON.stringify(features) === JSON.stringify(PRESSURE_FEATURES.slice(0, n)));

/**
 * **A measured pressure**: what a striker's fighting took from a struck body in bouts, as one model
 * of every pair of bodies the bouts held (`research/minds/pressure-fit.mjs`,
 * `assets/minds/foe-pressure.json`). For what the striker was doing as the struck body sensed it
 * (`phases`: each `FoePhase`, and `any`, it doing anything), and each of `horizons` s after a
 * moment, boosted trees read the share of full life the struck body lost by then from the moment's
 * features (`pressureFeatures`): how far apart the two stood centre to centre, both bodies'
 * stature and mass, and how fast the two closed and crossed. A phase is a model of its own, as a body down deals next to nothing however
 * near. So a pair of bodies never fought together is read from bouts each fought, and a new body
 * needs bouts against its mirror and one other, never against every body. Each body is read as
 * the one it was fitted on nearest it, however far (`bodies`, `nearestBody`), in a phase the bouts held enough
 * moments of to fit, within the ranges they held it at (`ranges`, m).
 */
export interface PressureModel {
  readonly origin?: string;
  readonly from?: Origin;
  readonly bodies: readonly MeasuredBody[];
  readonly horizons: readonly number[];
  readonly features: readonly string[];
  readonly phases: Readonly<Record<string, PhasePressure>>;
  /**
   * Where a phase holds no trees of its own: one forest of the life lost, reading the phase's place
   * (`PhasePressure.key`) at the feature after the moment's and the horizon after that (`KeyedTrees`).
   */
  readonly lost?: KeyedTrees;
  /** What a second down costs a body, by its posture, and in `any`; none in a model fitted before it was measured. */
  readonly down?: Readonly<Record<string, Exposure>>;
}

/**
 * **One phase's pressure** (`PressureModel.phases`): the ranges its moments were at, m, and its trees
 * a horizon, or its place in the model's one forest (`PressureModel.lost`).
 */
interface PhasePressure {
  readonly ranges: readonly [number, number];
  readonly models?: readonly Trees[];
  readonly key?: number;
}

/**
 * **Each phase's trees a horizon** of `model`: its own, or the model's forest read at its place and
 * each horizon (`keyedForests`), made once.
 */
export const phaseTrees = remembered((model: PressureModel): Readonly<Record<string, readonly Trees[]>> =>
  Object.fromEntries(Object.entries(model.phases).map(([phase, one]) => [phase, one.models
    ?? keyedForests({ ...model.lost!, forest: fixedAt(model.lost!.forest, model.features.length, one.key!) })])));

/** Whether `one` is a phase's trees at `horizons`: each horizon's, or a place in `lost`, keyed by them. */
const validPhaseTrees = (one: PhasePressure, { lost, horizons, features }: PressureModel): boolean => {
  if (one.models) return Array.isArray(one.models) && one.models.length === horizons.length && one.models.every(validTrees);
  return Number.isInteger(one.key) && validKeyed(lost, horizons.length) && lost!.feature === features.length + 1
    && lost!.keys.every((key, k) => key === horizons[k]);
};

/**
 * **Whether `value` is a measured pressure** (`PressureModel`) read by today's features, its
 * horizons rising and each phase's trees one a horizon.
 */
export function validPressureModel(value: unknown): value is PressureModel {
  const model = value as Partial<PressureModel> | null;
  return !!model && validBodies(model.bodies) && model.bodies.length > 0
    && Array.isArray(model.horizons) && model.horizons.length > 0
    && model.horizons.every((h, i) => Number.isFinite(h) && h > (model.horizons![i - 1] ?? 0))
    && pressureReads(model.features) && (!model.down || validExposures(model.down))
    && !!model.phases && typeof model.phases === "object"
    && Object.entries(model.phases).every(([phase, one]) => (phase === "any" || PHASES.includes(phase as FoePhase))
      && !!one && Array.isArray(one.ranges) && one.ranges.length === 2
      && Number.isFinite(one.ranges[0]) && Number.isFinite(one.ranges[1]) && one.ranges[0] <= one.ranges[1]
      && validPhaseTrees(one, model as PressureModel));
}

/**
 * **A moment as a phase's model reads it** (`PRESSURE_FEATURES`): the range, m, the two bodies' stature, m, and mass, kg, and
 * the struck body's velocity against the striker's toward it and across, either way alike, m/s (`startOf`).
 */
export function pressureFeatures(
  striker: MeasuredBody, struck: MeasuredBody, range: number, velocity: readonly [number, number],
): number[] {
  return [range, striker.stature, striker.mass, struck.stature, struck.mass, velocity[0], Math.abs(velocity[1])];
}

/** The life a struck body loses by `seconds` s after a moment (`PressureModel`), rising from none. */
type PressureCurve = (seconds: number) => number;

/** How many places a range is rounded to where it keys a curve already made: a hundred a metre. */
const CURVE_GRAIN = handSet({
  name: "CURVE_GRAIN", sort: "own",
  says: "How finely a range is rounded where it finds a pressure curve already made: this many places a metre.",
  value: 100,
});

/**
 * **A measured pressure as one pairing reads it**: the model, the two bodies' numbers, where the
 * reading comes from (`source`: bouts of the bodies nearest these, and how far each is, `measuredFrom`), and the curves of a
 * model that reads no speeds, read so far (a cache: the model never changes).
 */
export interface PairPressure {
  readonly model: PressureModel | ObservedPressure;
  readonly striker: MeasuredBody;
  readonly struck: MeasuredBody;
  readonly source: Source;
  readonly curves: Map<string, PressureCurve | null>;
}

/**
 * **`model` as `striker` fighting `struck` reads it**, made once a model and each of the two specs;
 * null where either body holds what none the model was fitted on held (`nearestBody`), and the
 * pairing is priced by its strikes' rate.
 */
export const pairPressure = remembered((model: PressureModel | ObservedPressure) => remembered((striker: BodySpec) =>
  remembered((struck: BodySpec): PairPressure | null => {
    const mine = nearestBody(model.bodies, striker);
    const theirs = nearestBody(model.bodies, struck);
    return mine && theirs ? { model, striker: measuredBody(striker), struck: measuredBody(struck), curves: new Map(),
      source: measuredFrom({ body: bodySide(mine, striker), target: bodySide(theirs, struck), pairing: true }) } : null;
  })));

/**
 * **`ys` at `seconds`**, one a horizon of `horizons`: through none at none, straight between
 * horizons; none at none or before.
 */
function alongHorizons(horizons: readonly number[], ys: readonly number[], seconds: number): number {
  if (!(seconds > 0)) return 0;
  let k = 0;
  while (k < horizons.length && horizons[k]! < seconds) k++;
  if (k === horizons.length) return ys[k - 1]!;
  const h0 = k === 0 ? 0 : horizons[k - 1]!;
  const y0 = k === 0 ? 0 : ys[k - 1]!;
  return y0 + (ys[k]! - y0) * (seconds - h0) / (horizons[k]! - h0);
}

/**
 * **The life `pressure` reads lost by each seconds after a moment `range` m apart centre to
 * centre**, the striker in `phase`, or in any where null: the model's reading at each horizon,
 * never below none nor below the horizon before; straight between horizons, and on past the last
 * at the rate of its last span. Null where the bouts held too few moments of the phase to fit it, or none at that range.
 */
export function pressureCurve(
  pressure: PairPressure, phase: string | null, range: number, velocity: readonly [number, number],
): PressureCurve | null {
  const { model } = pressure;
  if ("models" in model) {
    const x = observedFeatures(pressure.striker, pressure.struck, range, velocity, phase ?? "clear");
    return curveThrough(model.horizons, losses(model.models, x));
  }
  const at = Math.round(range * CURVE_GRAIN) / CURVE_GRAIN;
  const moves = model.features.length > SPEEDLESS;
  const key = `${phase ?? "any"} ${at}`;
  const curves = pressure.curves;
  if (!moves && curves.has(key)) return curves.get(key)!;
  const seen = Object.hasOwn(model.phases, phase ?? "any") ? model.phases[phase ?? "any"]! : null;
  let curve: PressureCurve | null = null;
  if (seen && at >= seen.ranges[0] && at <= seen.ranges[1]) {
    const x = pressureFeatures(pressure.striker, pressure.struck, at, velocity);
    const ys: number[] = [];
    for (const [k, trees] of phaseTrees(model)[phase ?? "any"]!.entries()) ys.push(Math.max(treesAt(trees, x), k === 0 ? 0 : ys[k - 1]!));
    curve = curveThrough(model.horizons, ys);
  }
  if (!moves) curves.set(key, curve);
  return curve;
}

/** The curve through none at none and `ys` at each of `horizons`, rising, straight between, on past the last at its last span's rate. */
function curveThrough(horizons: readonly number[], ys: readonly number[]): PressureCurve {
  const last = horizons.length - 1;
  const before = last === 0 ? 0 : horizons[last - 1]!;
  const rate = (ys[last]! - (last === 0 ? 0 : ys[last - 1]!)) / (horizons[last]! - before);
  return (seconds) => seconds >= horizons[last]! ? ys[last]! + rate * (seconds - horizons[last]!) : alongHorizons(horizons, ys, seconds);
}
