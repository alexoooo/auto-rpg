import { dataOf, type DataKey, type DataOf } from "../../../core/data/store.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { PredictionsPart } from "../contract/parts.ts";
import { anyBody } from "../../../parts/parts.ts";
import { deepFreeze } from "../../../core/state.ts";
import { validPressures } from "./exchange/pressure-table.ts";
import { ProfileExchange } from "./exchange/profile.ts";
import { predictedFoe } from "./exchange/foe.ts";
import { BY_HAND } from "./by-hand.ts";
import { atExit, ownSteps, predicted, type OutcomeModel } from "../../../skills/framework/outcomes.ts";
import { validPredictors, type ActTable } from "../../../skills/framework/predictor/predictor.ts";
import { optionalChoice } from "../../../parts/fields.ts";
import type { WalkStart } from "../contract/context.ts";
import { WALK_STARTS } from "../options/walk.ts";
import { validWalkTimes, walkArrivals } from "./walk-times.ts";
import { groundTries, validGroundTries } from "./ground-tries.ts";
import { switchCosts, validSwitchCosts } from "./switch-costs.ts";
import { falling, validFalls } from "./falls.ts";
import { measuredBrings, validBrings } from "./brings.ts";
import { measuredGoes, validGoes } from "./goes.ts";

/**
 * What an act brings, the body's own and the foe's strikes, its steps and its ways up, is read by
 * its skill's predictor (`predicted`, `predictedFoe`): fitted on its drills' trials (the default),
 * or on forks of fights, each Option run from a fight's state to its end (`forked`, `PREDICTORS`). Its foe's pressure is what bouts measured a
 * foe's fighting took (the default, `PressureTable`), his strikes' rate where they measured none
 * near; or that rate alone (`rate`). Its walks are priced as starting at the body's speed, or as another walk start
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
  readonly kind: "measured"; readonly predictors?: "forked"; readonly pressure?: "rate";
  readonly walkStart?: Exclude<WalkStart, "speed">; readonly sways?: "own"; readonly strikesTo?: "exit"; readonly walks?: "measured";
  readonly ground?: "measured"; readonly switches?: "measured"; readonly falls?: "measured"; readonly brings?: "measured"; readonly goes?: "measured";
}

/** The walk starts a config names (`MeasuredConfig.walkStart`), each with its label: all but the body's speed, the default. */
const STARTED = Object.entries(WALK_STARTS).filter(([start]) => start !== "speed").map(([start, rule]) => [start as Exclude<WalkStart, "speed">, rule.label] as const);

/** **Where a sway leaves the body** (`MeasuredConfig.sways`): what each makes of an outcome model. */
const SWAYS: Readonly<Record<"range" | NonNullable<MeasuredConfig["sways"]>, (model: OutcomeModel) => OutcomeModel>> = {
  range: (model) => model, own: ownSteps,
};

/**
 * **The assets an act's predictors are read from** (`MeasuredConfig.predictors`), each table's, and
 * what Options bring as measured on the prices they make (`brings`, which corrects them): the
 * forked predictors' read as the drills' are until it is measured on their own.
 */
const PREDICTORS = {
  drills: { strikes: "strike-predictors", steps: "step-predictors", edges: "edge-predictors", brings: "brings" },
  forked: { strikes: "strike-predictors-forked", steps: "step-predictors-forked", edges: "edge-predictors-forked", brings: "brings" },
} as const;

/** The tables an act's predictors are read from. */
const PREDICTED = ["strikes", "steps", "edges"] as const;

/** **How long a strike is priced as running** (`MeasuredConfig.strikesTo`): what each makes of an outcome model. */
const STRIKES_TO: Readonly<Record<"back" | NonNullable<MeasuredConfig["strikesTo"]>, (model: OutcomeModel) => OutcomeModel>> = {
  back: (model) => model, exit: atExit,
};

/**
 * **Measured, by hand where nothing is**: the skills' predictors and the record's fits (`dataOf`);
 * each model its own where fresh, else its guess, set by hand (`BY_HAND`).
 */
export const MEASURED_PREDICTIONS = deepFreeze<PredictionsPart<MeasuredConfig>>({
  role: "predictions", label: "Measured, by hand where nothing is", slots: [], defaults: { kind: "measured" }, keys: { kind: true, predictors: true, pressure: true, walkStart: true, sways: true, strikesTo: true, walks: true, ground: true, switches: true, falls: true, brings: true, goes: true },
  fields: [optionalChoice<MeasuredConfig, "predictors">("predictors", "An act's outcomes are read by", "Its predictor fitted on its drills' trials", () => [["forked", "Its predictor fitted on forks of fights"]]),
    optionalChoice<MeasuredConfig, "pressure">("pressure", "The foe's pressure is read", "As bouts measured it, his strikes' rate where none near", () => [["rate", "His strikes' rate alone"]]),
    optionalChoice<MeasuredConfig, "walkStart">("walkStart", "A walk starts at", WALK_STARTS.speed.label, () => STARTED),
    optionalChoice<MeasuredConfig, "sways">("sways", "A sway leaves the body", "Where its trials ended", () => [["own", "By its own steps"]]),
    optionalChoice<MeasuredConfig, "strikesTo">("strikesTo", "A strike is priced until", "Its limb is back", () => [["exit", "Its exit"]]),
    optionalChoice<MeasuredConfig, "walks">("walks", "A walk is timed by", "Its gait's reckoning", () => [["measured", "What walks measured"]]),
    optionalChoice<MeasuredConfig, "ground">("ground", "A try on the ground is priced by", "Its drill's predictor, else a guess", () => [["measured", "What the record's tries did"]]),
    optionalChoice<MeasuredConfig, "switches">("switches", "Letting a running Option go costs", "Nothing: its target is kept a while", () => [["measured", "What forks measured"]]),
    optionalChoice<MeasuredConfig, "falls">("falls", "A body holding or walking falls", "As a clinch makes it", () => [["measured", "As the record's holds and walks fell"]]),
    optionalChoice<MeasuredConfig, "brings">("brings", "What an Option deals and takes is read", "As its model prices it", () => [["measured", "As its model prices it, corrected by what the record's dealt and took while one ran"]]),
    optionalChoice<MeasuredConfig, "goes">("goes", "Where the foe goes meanwhile is read", "As he moves, for the chooser's seconds", () => [["measured", "As the record's foes went"]])],
  fits: anyBody, faults: config => [...config.predictors === undefined || config.predictors === "forked" ? [] : ["predictors: forked or none"],
    ...config.pressure === undefined || config.pressure === "rate" ? [] : ["pressure: rate or none"],
    ...config.walkStart === undefined || STARTED.some(([start]) => start === config.walkStart) ? [] : [`walkStart: ${STARTED.map(([start]) => start).join(", ")} or none`],
    ...config.sways === undefined || config.sways === "own" ? [] : ["sways: own or none"],
    ...config.strikesTo === undefined || config.strikesTo === "exit" ? [] : ["strikesTo: exit or none"],
    ...config.walks === undefined || config.walks === "measured" ? [] : ["walks: measured or none"],
    ...config.ground === undefined || config.ground === "measured" ? [] : ["ground: measured or none"],
    ...config.switches === undefined || config.switches === "measured" ? [] : ["switches: measured or none"],
    ...config.falls === undefined || config.falls === "measured" ? [] : ["falls: measured or none"],
    ...config.brings === undefined || config.brings === "measured" ? [] : ["brings: measured or none"],
    ...config.goes === undefined || config.goes === "measured" ? [] : ["goes: measured or none"]],
  reads: config => [...PREDICTED.map((table) => PREDICTORS[config.predictors ?? "drills"][table]), ...config.pressure !== "rate" ? ["pressure-profiles"] as const : [], ...config.walks === "measured" ? ["walk-times"] as const : [], ...config.ground === "measured" ? ["ground-tries"] as const : [], ...config.switches === "measured" ? ["switch-costs"] as const : [], ...config.falls === "measured" ? ["falls"] as const : [], ...config.brings === "measured" ? [PREDICTORS[config.predictors ?? "drills"].brings] : [], ...config.goes === "measured" ? ["goes"] as const : []],
  make: config => {
    const keys = PREDICTORS[config.predictors ?? "drills"], strikes = predictorsOf(keys.strikes), read = predicted({ strikes, steps: predictorsOf(keys.steps), edges: predictorsOf(keys.edges) });
    const outcomes = STRIKES_TO[config.strikesTo ?? "back"](SWAYS[config.sways ?? "range"](read)), pressures = config.pressure === "rate" ? null : measuredPressures();
    return { outcomes, exchange: new ProfileExchange({ foe: predictedFoe(strikes, BY_HAND), pressures, guesses: BY_HAND }), walkStart: config.walkStart ?? "speed", walkArrivals: config.walks === "measured" ? measured("walk-times", validWalkTimes, walkArrivals) : null,
      groundTries: config.ground === "measured" ? measured("ground-tries", validGroundTries, groundTries) : null,
      switchCosts: config.switches === "measured" ? measured("switch-costs", validSwitchCosts, switchCosts) : null,
      falling: config.falls === "measured" ? measured("falls", validFalls, falling) : null,
      measuredBrings: config.brings === "measured" ? measured(keys.brings, validBrings, measuredBrings) : null,
      measuredGoes: config.goes === "measured" ? measured("goes", validGoes, measuredGoes) : null, guesses: BY_HAND };
  },
});

/** The predictors loaded as `key` (`dataOf`), an error where they are not predictors. */
function predictorsOf(key: typeof PREDICTORS[keyof typeof PREDICTORS][ActTable]) {
  const value: unknown = dataOf(key);
  if (!validPredictors(value)) throw new Error(`${key}: invalid predictors`);
  return value;
}

/**
 * **A body's reader of the measured data `key`** (`dataOf`): `read` of it for the body asked;
 * an error where `valid` says it is not what its reader reads.
 */
function measured<K extends DataKey & keyof DataOf, R>(key: K, valid: (value: unknown) => value is DataOf[K], read: (value: DataOf[K], body: BodySpec) => R): (body: BodySpec) => R {
  const value: unknown = dataOf(key);
  if (!valid(value)) throw new Error(`${key}: not what its reader reads`);
  return (body) => read(value, body);
}

/** The measured pressures (`dataOf("pressure-profiles")`), an error where they are not. */
function measuredPressures() {
  const tables: unknown = dataOf("pressure-profiles");
  if (!validPressures(tables)) throw new Error("pressure-profiles: invalid pressure tables");
  return tables;
}

/** **The prior alone**: no predictor, each model its guess, set by hand (`BY_HAND`); its walks priced as starting at the body's speed. */
export const PRIOR_PREDICTIONS = deepFreeze<PredictionsPart<{ readonly kind: "prior" }>>({
  role: "predictions", label: "The prior alone", fields: [], slots: [], defaults: { kind: "prior" }, keys: { kind: true },
  fits: anyBody, faults: () => [], make: () => ({ outcomes: predicted({}), exchange: new ProfileExchange({ foe: predictedFoe([], BY_HAND), pressures: null, guesses: BY_HAND }), walkStart: "speed", walkArrivals: null, groundTries: null, switchCosts: null, falling: null, measuredBrings: null, measuredGoes: null, guesses: BY_HAND }),
});

declare module "../contract/parts.ts" {
  interface PredictionsConfigs {
    readonly measured: MeasuredConfig;
    readonly prior: { readonly kind: "prior" };
  }
}
