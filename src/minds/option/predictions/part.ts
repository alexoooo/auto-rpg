import { dataOf, type DataKey, type DataOf } from "../../../core/data/store.ts";
import { dataAt } from "../../catalog/versioned.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { PredictionsPart } from "../contract/parts.ts";
import { anyBody } from "../../../parts/parts.ts";
import { deepFreeze } from "../../../core/state.ts";
import { validPressureModel } from "./exchange/pressure-model.ts";
import { validObservedPressure } from "./exchange/observed.ts";
import { type DownBy, ProfileExchange } from "./exchange/profile.ts";
import { BY_HAND, UNFAMILIAR } from "./by-hand.ts";
import { atExit, ownSteps, predicted, type OutcomeModel } from "../../../skills/framework/outcomes.ts";
import { validPredictors } from "../../../skills/framework/predictor/predictor.ts";
import { choice, optionalChoice } from "../../../parts/fields.ts";
import type { WalkStart } from "../contract/context.ts";
import { WALK_STARTS } from "./walk-start.ts";
import { ROUNDS, type RoundName } from "../../../skills/perception/downed/route.ts";
import { validWalkArrivalTime, walkArrivalTime } from "./walk-arrival-time.ts";
import { SWING_TAKES, swingTakes, validSwingTakes } from "./swing-takes.ts";
import { STRIKE_OUTCOMES, strikeOutcomes, validStrikeOutcome } from "./strike-outcome.ts";

/**
 * A skill's predictor prices the body's own acts. The default reads the foe's movement,
 * posture and equipment (`observed`), or its body alone (`independent`); neither knows its skills.
 * Its walks are priced as starting at the body's speed, or as another walk start
 * says (`WALK_STARTS`). A sway leaves the body where its trials ended (`range`, the
 * default) or by its own steps (`own`, `SWAYS`). A strike is priced until its limb is back at
 * its guard (`back`, the default) or until its exit, where its Option ends (`exit`, `STRIKES_TO`).
 * A walk's way past a body lying goes round all of it (the default) or round each of its limbs
 * (`limbs`, `ROUNDS`). A walk is timed by its gait's reckoning alone (the default) or arrives as the record's walks did
 * (`measured`, `walkArrivalTime`), where they measured its gait for its body and foe. A strike is
 * priced by its skill's predictor (the default), or by one model of all it brought from the stance it started in
 * (`measured`, `strikeOutcomes`), where they are fitted for its skill, body and foe. What a swing takes of a fallen foe, averaged
 * over where such swings went, sets nothing (the default), where he stands for it, the life it is priced to take, or both
 * (`swings`, `SWINGS`), where they were followed for its skill, body and foe. A second down
 * costs what its posture's rate says (the default), or what the foe's pressure takes from a body
 * standing where it lies (`pressure`, `downCost`).
 */
interface MeasuredConfig {
  readonly kind: "measured";
  readonly pressure?: keyof typeof PRESSURES;
  readonly walkStart?: Exclude<WalkStart, "speed">;
  readonly round?: Exclude<RoundName, "body">;
  readonly sways?: "own";
  readonly strikesTo?: "exit";
  readonly walkArrivalTime?: "measured";
  readonly strikeOutcomes?: "measured";
  readonly swings?: keyof typeof SWINGS;
  readonly downCost?: Exclude<DownBy, "posture">;
}

const DEFAULT_PRESSURE = "observed";

/** **What the foe's pressure is read from** (`MeasuredConfig.pressure`): the fit of each choice, with what says it is one. */
const PRESSURES = {
  observed: { data: "observed-foe-pressure", valid: validObservedPressure },
  independent: { data: "foe-pressure", valid: validPressureModel },
} as const;

/** The walk starts a config names (`MeasuredConfig.walkStart`), each with its label: all but the body's speed, the default. */
const STARTED = Object.entries(WALK_STARTS).filter(([start]) => start !== "speed")
  .map(([start, rule]) => [start as Exclude<WalkStart, "speed">, rule.label] as const);

/** **Where a sway leaves the body** (`MeasuredConfig.sways`): what each makes of an outcome model. */
const SWAYS: Readonly<Record<"range" | NonNullable<MeasuredConfig["sways"]>, (model: OutcomeModel) => OutcomeModel>> = {
  range: (model) => model, own: ownSteps,
};

/** What a swing's take of a fallen foe sets, where it is read (`MeasuredConfig.swings`). */
const SWINGS = deepFreeze({
  places: { places: true, prices: false }, prices: { places: false, prices: true }, both: { places: true, prices: true },
});

/** **How long a strike is priced as running** (`MeasuredConfig.strikesTo`): what each makes of an outcome model. */
const STRIKES_TO: Readonly<Record<"back" | NonNullable<MeasuredConfig["strikesTo"]>, (model: OutcomeModel) => OutcomeModel>> = {
  back: (model) => model, exit: atExit,
};

/**
 * **Measured, by hand where nothing is**: the skills' predictors and the record's fits (`dataOf`);
 * each model its own where fresh, else its guess, set by hand (`BY_HAND`).
 */
export const MEASURED_PREDICTIONS = deepFreeze<PredictionsPart<MeasuredConfig>>({
  role: "predictions", label: "Measured, by hand where nothing is", slots: [], defaults: { kind: "measured" },
  keys: {
    kind: true, pressure: true, walkStart: true, round: true, sways: true, strikesTo: true, walkArrivalTime: true,
    strikeOutcomes: true, swings: true, downCost: true,
  },
  fields: [
    choice<MeasuredConfig, "pressure">(
      "pressure", "The foe's pressure is read",
      () => [
        ["observed", "From movement, posture and equipment"],
        ["independent", "From its body alone"],
      ],
      { preset: DEFAULT_PRESSURE },
    ),
    optionalChoice<MeasuredConfig, "walkStart">("walkStart", "A walk starts at", WALK_STARTS.speed.label, () => STARTED),
    optionalChoice<MeasuredConfig, "round">(
      "round", "A way past a fallen body goes round", ROUNDS.body.label,
      () => [["limbs", ROUNDS.limbs.label]],
    ),
    optionalChoice<MeasuredConfig, "sways">(
      "sways", "A sway leaves the body", "Where its trials ended",
      () => [["own", "By its own steps"]],
    ),
    optionalChoice<MeasuredConfig, "strikesTo">(
      "strikesTo", "A strike is priced until", "Its limb is back",
      () => [["exit", "Its exit"]],
    ),
    optionalChoice<MeasuredConfig, "walkArrivalTime">(
      "walkArrivalTime", "Walk arrival time", "Its gait's reckoning",
      () => [["measured", "Measured: what walks took to arrive"]],
    ),
    optionalChoice<MeasuredConfig, "strikeOutcomes">(
      "strikeOutcomes", "Strike outcomes", "Its drill's predictor and the foe's pressure",
      () => [["measured", "Measured: what each strike brought from the stance it started in"]],
    ),
    optionalChoice<MeasuredConfig, "swings">(
      "swings", "A swing's take of a fallen foe, by where such swings went, sets", "Nothing",
      () => [["places", "Where he stands for it"], ["prices", "The life it is priced to take"], ["both", "Both"]],
    ),
    optionalChoice<MeasuredConfig, "downCost">(
      "downCost", "A second down costs", "What its posture did",
      () => [["pressure", "The foe's pressure where it lies"]],
    ),
  ],
  fits: anyBody,
  faults: () => [],
  reads: config => [
    "strike-predictors", "step-predictors", "edge-predictors",
    PRESSURES[config.pressure ?? DEFAULT_PRESSURE].data,
    ...config.walkArrivalTime === "measured" ? ["walk-arrival-time"] as const : [],
    ...config.strikeOutcomes === "measured" ? Object.values(STRIKE_OUTCOMES) : [],
    ...config.swings ? Object.values(SWING_TAKES) : [],
  ],
  make: (config, body, data) => {
    const strikes = predictorsOf("strike-predictors");
    const read = predicted({ strikes, steps: predictorsOf("step-predictors"), edges: predictorsOf("edge-predictors") });
    const outcomes = STRIKES_TO[config.strikesTo ?? "back"](SWAYS[config.sways ?? "range"](read));
    return {
      outcomes,
      exchange: new ProfileExchange({
        pressure: measuredPressure(config.pressure, data), down: config.downCost ?? "posture", guesses: UNFAMILIAR,
      }),
      walkStart: config.walkStart ?? "speed",
      round: config.round ?? "body",
      walkArrivalTime: config.walkArrivalTime === "measured"
        ? measured("walk-arrival-time", validWalkArrivalTime, walkArrivalTime, body, data) : null,
      strikeOutcomes: config.strikeOutcomes === "measured" ? strikeOutcomes(strikeFits(body, data), body) : null,
      swings: config.swings ? { takes: swingTakes(swingFits(body, data), body), ...SWINGS[config.swings] } : null,
      guesses: BY_HAND,
    };
  },
});

/** The predictors loaded as `key` (`dataOf`), an error where they are not predictors. */
function predictorsOf(key: "strike-predictors" | "step-predictors" | "edge-predictors") {
  const value: unknown = dataOf(key);
  if (!validPredictors(value)) throw new Error(`${key}: invalid predictors`);
  return value;
}

/**
 * **What the measured data `key` reads for `body`** at the Mind's data version `data` (`dataAt`):
 * `read` of it for that body; an error where `valid` says it is not what its reader reads.
 */
function measured<K extends DataKey & keyof DataOf, R>(
  key: K, valid: (value: unknown) => value is DataOf[K], read: (value: DataOf[K], body: BodySpec) => R, body: BodySpec, data: string | null,
): R {
  const value: unknown = dataAt(key, data);
  if (!valid(value)) throw new Error(`${key}: not what its reader reads`);
  return read(value, body);
}

/** Every fitted strike's outcome (`STRIKE_OUTCOMES`) by its skill, at the data version `data`. */
const strikeFits = (body: BodySpec, data: string | null) => Object.fromEntries(
  Object.entries(STRIKE_OUTCOMES).map(([skill, key]) => [skill, measured(key, validStrikeOutcome, (fit) => fit, body, data)]));

/** Every followed strike's swings (`SWING_TAKES`) by its skill, at the data version `data`. */
const swingFits = (body: BodySpec, data: string | null) => Object.fromEntries(
  Object.entries(SWING_TAKES).map(([skill, key]) => [skill, measured(key, validSwingTakes, (fit) => fit, body, data)]));

/** Read the fit declared by the selected pressure model at the data version `version` (`dataAt`), checking its features and horizons. */
function measuredPressure(mode: MeasuredConfig["pressure"], version: string | null) {
  const { data, valid } = PRESSURES[mode ?? DEFAULT_PRESSURE];
  const model: unknown = dataAt(data, version);
  if (!valid(model)) throw new Error(`${data}: invalid pressure model`);
  return model;
}

/** **The prior alone**: no predictor, each model its guess, set by hand (`BY_HAND`); its walks priced as starting at the body's speed. */
export const PRIOR_PREDICTIONS = deepFreeze<PredictionsPart<{ readonly kind: "prior" }>>({
  role: "predictions", label: "The prior alone", fields: [], slots: [], defaults: { kind: "prior" }, keys: { kind: true },
  fits: anyBody, faults: () => [],
  make: () => ({
    outcomes: predicted({}),
    exchange: new ProfileExchange({ pressure: null, down: "posture", guesses: BY_HAND }),
    walkStart: "speed", round: "body", walkArrivalTime: null, strikeOutcomes: null, swings: null,
    guesses: BY_HAND,
  }),
});

declare module "../contract/parts.ts" {
  interface PredictionsConfigs {
    readonly measured: MeasuredConfig;
    readonly prior: { readonly kind: "prior" };
  }
}
