import { dataOf, type DataKey, type DataOf } from "../../../core/data/store.ts";
import { dataAt } from "../../catalog/versioned.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { PredictionsPart } from "../contract/parts.ts";
import { anyBody } from "../../../parts/parts.ts";
import { deepFreeze } from "../../../core/state.ts";
import { validPressureModel } from "./exchange/pressure-model.ts";
import { validObservedPressure } from "./exchange/observed.ts";
import { type DownBy, ProfileExchange } from "./exchange/profile.ts";
import { predictedFoe } from "./exchange/foe.ts";
import { BY_HAND, UNFAMILIAR } from "./by-hand.ts";
import { atExit, ownSteps, predicted, type OutcomeModel } from "../../../skills/framework/outcomes.ts";
import { validPredictors } from "../../../skills/framework/predictor/predictor.ts";
import { choice, optionalChoice } from "../../../parts/fields.ts";
import type { WalkStart } from "../contract/context.ts";
import { WALK_STARTS } from "./walk-start.ts";
import { validWalkArrivalTime, walkArrivalTime } from "./walk-arrival-time.ts";
import { STRIKE_OUTCOMES, strikeOutcomes, validStrikeOutcome } from "./strike-outcome.ts";
import { groundTryOutcome, validGroundTryOutcome } from "./ground-try-outcome.ts";
import { switchCost, validSwitchCost } from "./switch-cost.ts";
import { fallRate, validFallRate } from "./fall-rate.ts";
import { optionLifeCorrection, validOptionLifeCorrection } from "./option-life-correction.ts";
import { foeMovement, validFoeMovement } from "./foe-movement.ts";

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
 * (`measured`, `walkArrivalTime`), where they measured its gait for its body and foe. A try on the
 * ground is priced by its drill's predictor, else its guess (the default), or by what the record's
 * tries did (`measured`, `groundTryOutcome`), where they measured its Option begun where the body
 * lies, for its body and foe. Letting a running Option go costs nothing, its target kept a while
 * instead (`Deciding.keep`, the default), or what forks measured it cost (`measured`,
 * `switchCost`), where they measured its kind for its body. Where the foe goes while an Option
 * runs is his motion carried on for the seconds its chooser sets (`Searched.carry`, the default),
 * or where the record's foes went from such a state (`measured`, `foeMovement`), where they
 * measured its body and foe. A strike is priced by its skill's predictor, corrected by what the
 * record brought (the default), or by one model of all it brought from the stance it started in
 * (`measured`, `strikeOutcomes`), where they are fitted for its skill, body and foe. A second down
 * costs what its posture's rate says (the default), or what the foe's pressure takes from a body
 * standing where it lies (`pressure`, `downCost`).
 */
interface MeasuredConfig {
  readonly kind: "measured";
  readonly pressure?: "observed" | "independent" | "catalogue" | "rate";
  readonly walkStart?: Exclude<WalkStart, "speed">;
  readonly sways?: "own";
  readonly strikesTo?: "exit";
  readonly walkArrivalTime?: "measured";
  readonly groundTryOutcome?: "measured";
  readonly switchCost?: "measured";
  readonly fallRate?: "measured";
  readonly optionLifeCorrection?: "measured";
  readonly foeMovement?: "measured";
  readonly strikeOutcomes?: "measured";
  readonly downCost?: Exclude<DownBy, "posture">;
}

const DEFAULT_PRESSURE = "observed";

/** One choice determines both the asset to load and which estimates the exchange can use. */
const PRESSURES = {
  observed: { data: "observed-foe-pressure", catalogue: false },
  independent: { data: "foe-pressure", catalogue: false },
  catalogue: { data: "foe-pressure", catalogue: true },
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
    kind: true, pressure: true, walkStart: true, sways: true, strikesTo: true, walkArrivalTime: true,
    groundTryOutcome: true, switchCost: true, fallRate: true, optionLifeCorrection: true, foeMovement: true,
    strikeOutcomes: true, downCost: true,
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
    optionalChoice<MeasuredConfig, "walkArrivalTime">(
      "walkArrivalTime", "Walk arrival time", "Its gait's reckoning",
      () => [["measured", "Measured: what walks took to arrive"]],
    ),
    optionalChoice<MeasuredConfig, "groundTryOutcome">(
      "groundTryOutcome", "Ground try outcome", "Its drill's predictor, else a guess",
      () => [["measured", "Measured: what the record's tries on the ground did"]],
    ),
    optionalChoice<MeasuredConfig, "switchCost">(
      "switchCost", "Switch cost", "None: its target is kept a while",
      () => [["measured", "Measured: what letting a running Option go cost in forks"]],
    ),
    optionalChoice<MeasuredConfig, "fallRate">(
      "fallRate", "Fall rate while holding or walking", "As a clinch makes it",
      () => [["measured", "Measured: as the record's holds and walks fell"]],
    ),
    optionalChoice<MeasuredConfig, "optionLifeCorrection">(
      "optionLifeCorrection", "Option life correction", "None: its model's price alone",
      () => [["measured", "Measured: the record's life dealt and taken a second over the model's price"]],
    ),
    optionalChoice<MeasuredConfig, "foeMovement">(
      "foeMovement", "Foe movement", "Carried on for the chooser's seconds",
      () => [["measured", "Measured: as the record's foes went"]],
    ),
    optionalChoice<MeasuredConfig, "strikeOutcomes">(
      "strikeOutcomes", "Strike outcomes", "Its drill's predictor and the foe's pressure",
      () => [["measured", "Measured: what each strike brought from the stance it started in"]],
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
    ...pressureData(config.pressure),
    ...config.walkArrivalTime === "measured" ? ["walk-arrival-time"] as const : [],
    ...config.groundTryOutcome === "measured" ? ["ground-try-outcome"] as const : [],
    ...config.switchCost === "measured" ? ["switch-cost"] as const : [],
    ...config.fallRate === "measured" ? ["fall-rate"] as const : [],
    ...config.optionLifeCorrection === "measured" ? ["option-life-correction"] as const : [],
    ...config.foeMovement === "measured" ? ["foe-movement"] as const : [],
    ...config.strikeOutcomes === "measured" ? Object.values(STRIKE_OUTCOMES) : [],
  ],
  make: (config, body, data) => {
    const strikes = predictorsOf("strike-predictors");
    const read = predicted({ strikes, steps: predictorsOf("step-predictors"), edges: predictorsOf("edge-predictors") });
    const outcomes = STRIKES_TO[config.strikesTo ?? "back"](SWAYS[config.sways ?? "range"](read));
    return {
      outcomes, exchange: measuredExchange(config.pressure, strikes, measuredPressure(config.pressure, data), config.downCost),
      walkStart: config.walkStart ?? "speed",
      walkArrivalTime: config.walkArrivalTime === "measured"
        ? measured("walk-arrival-time", validWalkArrivalTime, walkArrivalTime, body, data) : null,
      groundTryOutcome: config.groundTryOutcome === "measured"
        ? measured("ground-try-outcome", validGroundTryOutcome, groundTryOutcome, body, data) : null,
      switchCost: config.switchCost === "measured"
        ? measured("switch-cost", validSwitchCost, switchCost, body, data) : null,
      fallRate: config.fallRate === "measured"
        ? measured("fall-rate", validFallRate, fallRate, body, data) : null,
      optionLifeCorrection: config.optionLifeCorrection === "measured"
        ? measured("option-life-correction", validOptionLifeCorrection, optionLifeCorrection, body, data) : null,
      foeMovement: config.foeMovement === "measured"
        ? measured("foe-movement", validFoeMovement, foeMovement, body, data) : null,
      strikeOutcomes: config.strikeOutcomes === "measured" ? strikeOutcomes(strikeFits(body, data), body) : null,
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
  mode: MeasuredConfig["pressure"], strikes: DataOf["strike-predictors"], pressure: DataOf["foe-pressure" | "observed-foe-pressure"] | null,
  down: DownBy = "posture",
) {
  const { catalogue } = PRESSURES[mode ?? DEFAULT_PRESSURE];
  const guesses = catalogue ? BY_HAND : UNFAMILIAR;
  return new ProfileExchange({ foe: predictedFoe(catalogue ? strikes : [], guesses), pressure, down, guesses });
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

function pressureData(mode: MeasuredConfig["pressure"]) {
  const { data } = PRESSURES[mode ?? DEFAULT_PRESSURE];
  return data ? [data] : [];
}

/** Read the fit declared by the selected pressure model at the data version `version` (`dataAt`), checking its features and horizons. */
function measuredPressure(mode: MeasuredConfig["pressure"], version: string | null) {
  const { data } = PRESSURES[mode ?? DEFAULT_PRESSURE];
  if (!data) return null;
  const model = dataAt(data, version);
  const valid = data === "observed-foe-pressure" ? validObservedPressure : validPressureModel;
  if (!valid(model)) throw new Error(`${data}: invalid pressure model`);
  return model;
}

/** **The prior alone**: no predictor, each model its guess, set by hand (`BY_HAND`); its walks priced as starting at the body's speed. */
export const PRIOR_PREDICTIONS = deepFreeze<PredictionsPart<{ readonly kind: "prior" }>>({
  role: "predictions", label: "The prior alone", fields: [], slots: [], defaults: { kind: "prior" }, keys: { kind: true },
  fits: anyBody, faults: () => [],
  make: () => ({
    outcomes: predicted({}),
    exchange: new ProfileExchange({ foe: predictedFoe([], BY_HAND), pressure: null, down: "posture", guesses: BY_HAND }),
    walkStart: "speed", walkArrivalTime: null, groundTryOutcome: null, switchCost: null, fallRate: null, optionLifeCorrection: null,
    foeMovement: null, strikeOutcomes: null,
    guesses: BY_HAND,
  }),
});

declare module "../contract/parts.ts" {
  interface PredictionsConfigs {
    readonly measured: MeasuredConfig;
    readonly prior: { readonly kind: "prior" };
  }
}
