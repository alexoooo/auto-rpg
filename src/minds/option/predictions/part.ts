import { dataOf, type DataKey, type DataOf } from "../../../core/data/store.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { PredictionsPart } from "../contract/parts.ts";
import { anyBody } from "../../../parts/parts.ts";
import { validProfiles, type Profile } from "../../../skills/framework/profile/profile.ts";
import { deepFreeze } from "../../../core/state.ts";
import { validPressures } from "./exchange/pressure-table.ts";
import { ProfileExchange } from "./exchange/profile.ts";
import { predictedFoe, profileFoe, type FoeReader } from "./exchange/foe.ts";
import type { ModelledStrike } from "../contract/situation.ts";
import { BY_HAND } from "./by-hand.ts";
import { atExit, nearestTrials, ownSteps, predicted, writtenForms, type OutcomeModel, type PredictorTables, type Tables } from "../../../skills/framework/outcomes.ts";
import { validPredictors } from "../../../skills/framework/predictor/predictor.ts";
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
 * An experiment may supply the ground profiles measured for the skill settings it runs. Its foe's
 * pressure is what bouts measured a foe's fighting took (`measured`, the default, `PressureTable`),
 * its strikes' rate where they measured none near; or that rate alone (`rate`). Its Options ask
 * what an act brings of a form fitted to its trials (`written`, the default, `writtenForms`), of
 * its trials nearest the start (`nearest`, `nearestTrials`), or of its skill's predictor
 * (`predicted`, `predicted`), which answers the body's own strikes and steps, its ways up still
 * read by their forms. Its walks are priced as starting at the body's speed, or as another walk start
 * says (`WALK_STARTS`). A sway leaves the body where its trials ended (`range`, the
 * default) or by its own steps (`own`, `SWAYS`). A strike is priced until its limb is back at
 * its guard (`back`, the default) or until its exit, where its Option ends (`exit`, `STRIKES_TO`).
 * A walk is timed by its gait's reckoning alone (the default) or arrives as the record's walks did
 * (`measured`, `walkArrivals`), where they measured its gait for its body and foe. A try on the
 * ground is priced by its drill's profile, else its guess (the default), or by what the record's
 * tries did (`measured`, `groundTries`), where they measured its Option begun where the body
 * lies, for its body and foe. Letting a running Option go costs nothing, its target kept a while
 * instead (`Deciding.keep`, the default), or what forks measured it cost (`measured`,
 * `switchCosts`), where they measured its kind for its body. Where the foe goes while an Option
 * runs is his motion carried on for the seconds its chooser sets (`Searched.carry`, the default),
 * or where the record's foes went from such a state (`measured`, `measuredGoes`), where they
 * measured its body and foe.
 */
interface MeasuredConfig {
  readonly kind: "measured"; readonly edges?: readonly Profile[]; readonly pressure?: "rate" | "measured"; readonly outcomes?: "nearest" | "written" | "predicted";
  readonly walkStart?: Exclude<WalkStart, "speed">; readonly sways?: "own"; readonly strikesTo?: "exit"; readonly walks?: "measured";
  readonly ground?: "measured"; readonly switches?: "measured"; readonly falls?: "measured"; readonly brings?: "measured"; readonly goes?: "measured";
}

/** The walk starts a config names (`MeasuredConfig.walkStart`), each with its label: all but the body's speed, the default. */
const STARTED = Object.entries(WALK_STARTS).filter(([start]) => start !== "speed").map(([start, rule]) => [start as Exclude<WalkStart, "speed">, rule.label] as const);

/** **Where a sway leaves the body** (`MeasuredConfig.sways`): what each makes of an outcome model. */
const SWAYS: Readonly<Record<"range" | NonNullable<MeasuredConfig["sways"]>, (model: OutcomeModel) => OutcomeModel>> = {
  range: (model) => model, own: ownSteps,
};

/** **How long a strike is priced as running** (`MeasuredConfig.strikesTo`): what each makes of an outcome model. */
const STRIKES_TO: Readonly<Record<"back" | NonNullable<MeasuredConfig["strikesTo"]>, (model: OutcomeModel) => OutcomeModel>> = {
  back: (model) => model, exit: atExit,
};

/**
 * **Measured, by hand where nothing is**: supplied ground profiles where given, otherwise the
 * drills' (`dataOf`); each model its own where fresh, else its guess, set by hand (`BY_HAND`).
 */
export const MEASURED_PREDICTIONS = deepFreeze<PredictionsPart<MeasuredConfig>>({
  role: "predictions", label: "Measured, by hand where nothing is", slots: [], defaults: { kind: "measured" }, keys: { kind: true, edges: true, pressure: true, outcomes: true, walkStart: true, sways: true, strikesTo: true, walks: true, ground: true, switches: true, falls: true, brings: true, goes: true }, tuning: ["edges"],
  fields: [optionalChoice<MeasuredConfig, "outcomes">("outcomes", "What an act brings is read", "A form fitted to its trials", () => [["nearest", "Its trials nearest the start"], ["predicted", "Its skill's predictor"]]),
    optionalChoice<MeasuredConfig, "walkStart">("walkStart", "A walk starts at", WALK_STARTS.speed.label, () => STARTED),
    optionalChoice<MeasuredConfig, "sways">("sways", "A sway leaves the body", "Where its trials ended", () => [["own", "By its own steps"]]),
    optionalChoice<MeasuredConfig, "strikesTo">("strikesTo", "A strike is priced until", "Its limb is back", () => [["exit", "Its exit"]]),
    optionalChoice<MeasuredConfig, "walks">("walks", "A walk is timed by", "Its gait's reckoning", () => [["measured", "What walks measured"]]),
    optionalChoice<MeasuredConfig, "ground">("ground", "A try on the ground is priced by", "Its drill, else a guess", () => [["measured", "What the record's tries did"]]),
    optionalChoice<MeasuredConfig, "switches">("switches", "Letting a running Option go costs", "Nothing: its target is kept a while", () => [["measured", "What forks measured"]]),
    optionalChoice<MeasuredConfig, "falls">("falls", "A body holding or walking falls", "As a clinch makes it", () => [["measured", "As the record's holds and walks fell"]]),
    optionalChoice<MeasuredConfig, "brings">("brings", "What an Option deals and takes is read", "As its model prices it", () => [["measured", "As the record's dealt and took while one ran"]]),
    optionalChoice<MeasuredConfig, "goes">("goes", "Where the foe goes meanwhile is read", "As he moves, for the chooser's seconds", () => [["measured", "As the record's foes went"]])],
  fits: anyBody, faults: config => [...config.edges === undefined || validProfiles(config.edges) ? [] : ["edges: invalid profiles"],
    ...config.pressure === undefined || config.pressure === "rate" || config.pressure === "measured" ? [] : ["pressure: rate or measured"],
    ...config.outcomes === undefined || Object.hasOwn(OUTCOMES, config.outcomes) ? [] : ["outcomes: nearest, written or predicted"],
    ...config.outcomes === "predicted" && config.edges !== undefined ? ["edges: profiles, read only by the nearest or written outcomes"] : [],
    ...config.walkStart === undefined || STARTED.some(([start]) => start === config.walkStart) ? [] : [`walkStart: ${STARTED.map(([start]) => start).join(", ")} or none`],
    ...config.sways === undefined || config.sways === "own" ? [] : ["sways: own or none"],
    ...config.strikesTo === undefined || config.strikesTo === "exit" ? [] : ["strikesTo: exit or none"],
    ...config.walks === undefined || config.walks === "measured" ? [] : ["walks: measured or none"],
    ...config.ground === undefined || config.ground === "measured" ? [] : ["ground: measured or none"],
    ...config.switches === undefined || config.switches === "measured" ? [] : ["switches: measured or none"],
    ...config.falls === undefined || config.falls === "measured" ? [] : ["falls: measured or none"],
    ...config.brings === undefined || config.brings === "measured" ? [] : ["brings: measured or none"],
    ...config.goes === undefined || config.goes === "measured" ? [] : ["goes: measured or none"]],
  reads: config => [...config.outcomes === "predicted" ? ["strike-predictors", "step-predictors", "edge-predictors"] as const : config.edges === undefined ? ["strike-profiles", "edge-profiles", "step-profiles"] as const : ["strike-profiles", "step-profiles"] as const, ...config.pressure !== "rate" ? ["pressure-profiles"] as const : [], ...config.walks === "measured" ? ["walk-times"] as const : [], ...config.ground === "measured" ? ["ground-tries"] as const : [], ...config.switches === "measured" ? ["switch-costs"] as const : [], ...config.falls === "measured" ? ["falls"] as const : [], ...config.brings === "measured" ? ["brings"] as const : [], ...config.goes === "measured" ? ["goes"] as const : []],
  make: config => {
    const read = OUTCOMES[config.outcomes ?? "written"](() => deepFreeze({ strikes: dataOf("strike-profiles"), edges: config.edges ?? dataOf("edge-profiles"), steps: dataOf("step-profiles") }),
      () => ({ strikes: predictorsOf("strike-predictors"), steps: predictorsOf("step-predictors"), edges: predictorsOf("edge-predictors") }));
    const outcomes = STRIKES_TO[config.strikesTo ?? "back"](SWAYS[config.sways ?? "range"](read.outcomes)), pressures = config.pressure === "rate" ? null : measuredPressures();
    return { outcomes, exchange: ({ strikes }) => new ProfileExchange({ foe: read.foe(strikes), pressures, guesses: BY_HAND }), walkStart: config.walkStart ?? "speed", walkArrivals: config.walks === "measured" ? measured("walk-times", validWalkTimes, walkArrivals) : null,
      groundTries: config.ground === "measured" ? measured("ground-tries", validGroundTries, groundTries) : null,
      switchCosts: config.switches === "measured" ? measured("switch-costs", validSwitchCosts, switchCosts) : null,
      falling: config.falls === "measured" ? measured("falls", validFalls, falling) : null,
      measuredBrings: config.brings === "measured" ? measured("brings", validBrings, measuredBrings) : null,
      measuredGoes: config.goes === "measured" ? measured("goes", validGoes, measuredGoes) : null, guesses: BY_HAND };
  },
});

/**
 * **The outcome model a config names** (`MeasuredConfig.outcomes`), of the profiles `tables`
 * gives or of the predictors `predictors` gives, each loaded only by the kind that reads it; and
 * how it reads a foe's strikes (`FoeReader`), given the body's own (`ModelledStrike`): the
 * profiles' by the profiles, the predictors' by the predictors.
 */
const OUTCOMES: Readonly<Record<NonNullable<MeasuredConfig["outcomes"]>, (tables: () => Tables, predictors: () => PredictorTables) => { readonly outcomes: OutcomeModel; readonly foe: (strikes: readonly ModelledStrike[]) => FoeReader }>> = {
  nearest: (tables) => { const read = tables(); return { outcomes: nearestTrials(read), foe: (strikes) => profileFoe({ strikes, measured: read.strikes ?? [] }, BY_HAND) }; },
  written: (tables) => { const read = tables(); return { outcomes: writtenForms(read), foe: (strikes) => profileFoe({ strikes, measured: read.strikes ?? [] }, BY_HAND) }; },
  predicted: (_, predictors) => { const read = predictors(), foe = predictedFoe(read.strikes ?? [], BY_HAND); return { outcomes: predicted(read), foe: () => foe }; },
};

/** The predictors loaded as `key` (`dataOf`), an error where they are not predictors. */
function predictorsOf(key: "strike-predictors" | "step-predictors" | "edge-predictors") {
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

/** **The prior alone**: no profile, each model its guess, set by hand (`BY_HAND`); its walks priced as starting at the body's speed. */
export const PRIOR_PREDICTIONS = deepFreeze<PredictionsPart<{ readonly kind: "prior" }>>({
  role: "predictions", label: "The prior alone", fields: [], slots: [], defaults: { kind: "prior" }, keys: { kind: true },
  fits: anyBody, faults: () => [], make: () => ({ outcomes: nearestTrials({ strikes: [], edges: [] }), exchange: ({ strikes }) => new ProfileExchange({ foe: profileFoe({ strikes, measured: [] }, BY_HAND), pressures: null, guesses: BY_HAND }), walkStart: "speed", walkArrivals: null, groundTries: null, switchCosts: null, falling: null, measuredBrings: null, measuredGoes: null, guesses: BY_HAND }),
});

declare module "../contract/parts.ts" {
  interface PredictionsConfigs {
    readonly measured: MeasuredConfig;
    readonly prior: { readonly kind: "prior" };
  }
}
