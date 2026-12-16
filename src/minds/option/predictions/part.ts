import { dataOf, type DataKey, type DataOf } from "../../../core/data/store.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { PredictionsPart } from "../contract/parts.ts";
import { anyBody } from "../../../parts/parts.ts";
import { deepFreeze } from "../../../core/state.ts";
import { validPressureModel } from "./exchange/pressure-model.ts";
import { validObservedPressure } from "./exchange/observed.ts";
import { ProfileExchange } from "./exchange/profile.ts";
import { predictedFoe } from "./exchange/foe.ts";
import { BY_HAND, UNFAMILIAR } from "./by-hand.ts";
import { atExit, ownSteps, predicted, type OutcomeModel } from "../../../skills/framework/outcomes.ts";
import { validPredictors } from "../../../skills/framework/predictor/predictor.ts";
import { choice, optionalChoice } from "../../../parts/fields.ts";
import type { WalkStart } from "../contract/context.ts";
import { WALK_STARTS } from "./walk-start.ts";
import { validWalkTimes, walkArrivals } from "./walk-times.ts";
import { groundTries, validGroundTries } from "./ground-tries.ts";
import { switchCosts, validSwitchCosts } from "./switch-costs.ts";
import { falling, validFalls } from "./falls.ts";
import { measuredBrings, validBrings } from "./brings.ts";
import { measuredGoes, validGoes } from "./goes.ts";

/**
 * A skill's predictor prices the body's own acts. The default reads the foe's movement,
 * posture and equipment (`observed`). It and the older fit with limb estimates (`independent`)
 * are independent of the skill catalogue. The older fit with catalogue rates as fallback
 * (`catalogue`) and those rates alone (`rate`) remain available for comparison.
 * Its walks are priced as starting at the body's speed, or as another walk start
 * says (`WALK_STARTS`). A sway leaves the body where its trials ended (`range`, the
 * default) or by its own steps (`own`, `SWAYS`). A strike is priced until its limb is back at
 * its guard (`back`, the default) or until its exit, where its Option ends (`exit`, `STRIKES_TO`).
 * A walk is timed by its gait's reckoning alone (the default) or arrives as the record's walks did
 * (`measured`, `walkArrivals`), where they measured its gait for its body and foe. A try on the
 * ground is priced by its drill's predictor, else its guess (the default), or by what the record's
 * tries did (`measured`, `groundTries`), where they measured its Option begun where the body
 * lies, for its body and foe. Letting a running Option go costs nothing, its target kept a while
 * instead (`Deciding.keep`, the default), or what forks measured it cost (`measured`,
 * `switchCosts`), where they measured its kind for its body. Where the foe goes while an Option
 * runs is his motion carried on for the seconds its chooser sets (`Searched.carry`, the default),
 * or where the record's foes went from such a state (`measured`, `measuredGoes`), where they
 * measured its body and foe.
 */
interface MeasuredConfig {
  readonly kind: "measured";
  readonly pressure?: "observed" | "independent" | "catalogue" | "rate";
  readonly walkStart?: Exclude<WalkStart, "speed">;
  readonly sways?: "own";
  readonly strikesTo?: "exit";
  readonly walks?: "measured";
  readonly ground?: "measured";
  readonly switches?: "measured";
  readonly falls?: "measured";
  readonly brings?: "measured";
  readonly goes?: "measured";
}

const DEFAULT_PRESSURE = "observed";

/** One choice determines both the asset to load and which estimates the exchange can use. */
const PRESSURES = {
  observed: { data: "observed-pressure", catalogue: false },
  independent: { data: "pressure", catalogue: false },
  catalogue: { data: "pressure", catalogue: true },
  rate: { data: null, catalogue: true },
} as const;

/** The walk starts a config names (`MeasuredConfig.walkStart`), each with its label: all but the body's speed, the default. */
const STARTED = Object.entries(WALK_STARTS).filter(([start]) => start !== "speed")
  .map(([start, rule]) => [start as Exclude<WalkStart, "speed">, rule.label] as const);

/** **Where a sway leaves the body** (`MeasuredConfig.sways`): what each makes of an outcome model. */
const SWAYS: Readonly<Record<"range" | NonNullable<MeasuredConfig["sways"]>, (model: OutcomeModel) => OutcomeModel>> = {
  range: (model) => model, own: ownSteps,
};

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
    kind: true, pressure: true, walkStart: true, sways: true, strikesTo: true, walks: true,
    ground: true, switches: true, falls: true, brings: true, goes: true,
  },
  fields: [
    choice<MeasuredConfig, "pressure">(
      "pressure", "The foe's pressure is read",
      () => [
        ["observed", "From movement, posture and equipment"],
        ["independent", "Measured, with limb estimates independent of skills"],
        ["catalogue", "Measured, with strike catalogue fallback"],
        ["rate", "His strikes' rate alone"],
      ],
      { preset: DEFAULT_PRESSURE },
    ),
    optionalChoice<MeasuredConfig, "walkStart">("walkStart", "A walk starts at", WALK_STARTS.speed.label, () => STARTED),
    optionalChoice<MeasuredConfig, "sways">(
      "sways", "A sway leaves the body", "Where its trials ended",
      () => [["own", "By its own steps"]],
    ),
    optionalChoice<MeasuredConfig, "strikesTo">(
      "strikesTo", "A strike is priced until", "Its limb is back",
      () => [["exit", "Its exit"]],
    ),
    optionalChoice<MeasuredConfig, "walks">(
      "walks", "A walk is timed by", "Its gait's reckoning",
      () => [["measured", "What walks measured"]],
    ),
    optionalChoice<MeasuredConfig, "ground">(
      "ground", "A try on the ground is priced by", "Its drill's predictor, else a guess",
      () => [["measured", "What the record's tries did"]],
    ),
    optionalChoice<MeasuredConfig, "switches">(
      "switches", "Letting a running Option go costs", "Nothing: its target is kept a while",
      () => [["measured", "What forks measured"]],
    ),
    optionalChoice<MeasuredConfig, "falls">(
      "falls", "A body holding or walking falls", "As a clinch makes it",
      () => [["measured", "As the record's holds and walks fell"]],
    ),
    optionalChoice<MeasuredConfig, "brings">(
      "brings", "What an Option deals and takes is read", "As its model prices it",
      () => [["measured", "As its model prices it, corrected by what the record's dealt and took while one ran"]],
    ),
    optionalChoice<MeasuredConfig, "goes">(
      "goes", "Where the foe goes meanwhile is read", "As he moves, for the chooser's seconds",
      () => [["measured", "As the record's foes went"]],
    ),
  ],
  fits: anyBody,
  faults: () => [],
  reads: config => [
    "strike-predictors", "step-predictors", "edge-predictors",
    ...pressureData(config.pressure),
    ...config.walks === "measured" ? ["walk-times"] as const : [],
    ...config.ground === "measured" ? ["ground-tries"] as const : [],
    ...config.switches === "measured" ? ["switch-costs"] as const : [],
    ...config.falls === "measured" ? ["falls"] as const : [],
    ...config.brings === "measured" ? ["brings"] as const : [],
    ...config.goes === "measured" ? ["goes"] as const : [],
  ],
  make: (config, body) => {
    const strikes = predictorsOf("strike-predictors");
    const read = predicted({ strikes, steps: predictorsOf("step-predictors"), edges: predictorsOf("edge-predictors") });
    const outcomes = STRIKES_TO[config.strikesTo ?? "back"](SWAYS[config.sways ?? "range"](read));
    return {
      outcomes, exchange: measuredExchange(config.pressure, strikes, measuredPressure(config.pressure)),
      walkStart: config.walkStart ?? "speed",
      walkArrivals: config.walks === "measured" ? measured("walk-times", validWalkTimes, walkArrivals, body) : null,
      groundTries: config.ground === "measured" ? measured("ground-tries", validGroundTries, groundTries, body) : null,
      switchCosts: config.switches === "measured" ? measured("switch-costs", validSwitchCosts, switchCosts, body) : null,
      falling: config.falls === "measured" ? measured("falls", validFalls, falling, body) : null,
      measuredBrings: config.brings === "measured" ? measured("brings", validBrings, measuredBrings, body) : null,
      measuredGoes: config.goes === "measured" ? measured("goes", validGoes, measuredGoes, body) : null,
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

/** Only the legacy exchange infers the foe's repertoire from the observer's catalogue. */
export function measuredExchange(
  mode: MeasuredConfig["pressure"], strikes: DataOf["strike-predictors"], pressure: DataOf["pressure" | "observed-pressure"] | null,
) {
  const { catalogue } = PRESSURES[mode ?? DEFAULT_PRESSURE];
  const guesses = catalogue ? BY_HAND : UNFAMILIAR;
  return new ProfileExchange({ foe: predictedFoe(catalogue ? strikes : [], guesses), pressure, guesses });
}

/**
 * **What the measured data `key` reads for `body`** (`dataOf`): `read` of it for that body; an
 * error where `valid` says it is not what its reader reads.
 */
function measured<K extends DataKey & keyof DataOf, R>(
  key: K, valid: (value: unknown) => value is DataOf[K], read: (value: DataOf[K], body: BodySpec) => R, body: BodySpec,
): R {
  const value: unknown = dataOf(key);
  if (!valid(value)) throw new Error(`${key}: not what its reader reads`);
  return read(value, body);
}

function pressureData(mode: MeasuredConfig["pressure"]) {
  const { data } = PRESSURES[mode ?? DEFAULT_PRESSURE];
  return data ? [data] : [];
}

/** Read the fit declared by the selected pressure model, checking its features and horizons. */
function measuredPressure(mode: MeasuredConfig["pressure"]) {
  const { data } = PRESSURES[mode ?? DEFAULT_PRESSURE];
  if (!data) return null;
  const model = dataOf(data);
  const valid = data === "observed-pressure" ? validObservedPressure : validPressureModel;
  if (!valid(model)) throw new Error(`${data}: invalid pressure model`);
  return model;
}

/** **The prior alone**: no predictor, each model its guess, set by hand (`BY_HAND`); its walks priced as starting at the body's speed. */
export const PRIOR_PREDICTIONS = deepFreeze<PredictionsPart<{ readonly kind: "prior" }>>({
  role: "predictions", label: "The prior alone", fields: [], slots: [], defaults: { kind: "prior" }, keys: { kind: true },
  fits: anyBody, faults: () => [],
  make: () => ({
    outcomes: predicted({}),
    exchange: new ProfileExchange({ foe: predictedFoe([], BY_HAND), pressure: null, guesses: BY_HAND }),
    walkStart: "speed", walkArrivals: null, groundTries: null, switchCosts: null, falling: null, measuredBrings: null, measuredGoes: null,
    guesses: BY_HAND,
  }),
});

declare module "../contract/parts.ts" {
  interface PredictionsConfigs {
    readonly measured: MeasuredConfig;
    readonly prior: { readonly kind: "prior" };
  }
}
