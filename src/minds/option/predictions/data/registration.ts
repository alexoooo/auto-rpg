import type { DataLoaders } from "../../../../core/data/store.ts";
import { dataAsset } from "../../../../core/data/asset.ts";
import { unpackedTrees } from "../../../../core/data/heap-trees.ts";
import type { PressureModel } from "../exchange/pressure-model.ts";
import type { ObservedPressure } from "../exchange/observed.ts";
import type { GroundTryOutcomeFit } from "../ground-try-outcome.ts";
import type { SwitchCostFit } from "../switch-cost.ts";
import type { FallRateFit } from "../fall-rate.ts";
import type { OptionLifeCorrectionFit } from "../option-life-correction.ts";
import type { FoeMovementFit } from "../foe-movement.ts";
import type { StrikeOutcomeFit } from "../strike-outcome.ts";
import type { WalkArrivalTimeFit } from "../walk-arrival-time.ts";
import type { StateValueFit } from "../value/state-value.ts";
import type { SearchOrderPriorFit } from "../search-order-prior.ts";
import type { OptionValues } from "../../contract/chooser.ts";


declare module "../../../../core/data/store.ts" {
  interface DataOf {
    "foe-pressure": PressureModel;
    "observed-foe-pressure": ObservedPressure;
    "ground-try-outcome": GroundTryOutcomeFit;
    "switch-cost": SwitchCostFit;
    "fall-rate": FallRateFit;
    "option-life-correction": OptionLifeCorrectionFit;
    "foe-movement": FoeMovementFit;
    "moving-punch-outcome": StrikeOutcomeFit;
    "head-punch-outcome": StrikeOutcomeFit;
    "low-kick-outcome": StrikeOutcomeFit;
    "walk-arrival-time": WalkArrivalTimeFit;
    "state-value": StateValueFit;
    "search-order-prior": SearchOrderPriorFit;
    "learned-chooser": OptionValues;
    "outcome-chooser": OptionValues;
    "learner-state-chooser": OptionValues;
  }
}

/**
 * What a foe's fighting took from a body in bouts (`PressureModel`): one model of every pair of
 * bodies the bouts held, read by any pairing whose bodies are near them (`pairPressure`), so every
 * body's (no `identity`).
 */
export const PRESSURE_DATA = {
  "foe-pressure": () => dataAsset(new URL("../../../../../assets/minds/foe-pressure.json", import.meta.url)).then(unpackedTrees),
  "observed-foe-pressure": () => dataAsset(new URL("../../../../../assets/minds/observed-foe-pressure.json", import.meta.url)),
} satisfies DataLoaders;

/**
 * What the record's tries on the ground did (`GroundTryOutcomeFit`), read by a try on the ground
 * priced by them: every body's (no `identity`).
 */
export const GROUND_TRY_OUTCOME_DATA = {
  "ground-try-outcome": () =>
    dataAsset(new URL("../../../../../assets/minds/ground-try-outcome.json", import.meta.url)).then(unpackedTrees),
} satisfies DataLoaders;

/** What letting a running Option go costs (`SwitchCostFit`), read by a selection that prices it so: every body's (no `identity`). */
export const SWITCH_COST_DATA = {
  "switch-cost": () => dataAsset(new URL("../../../../../assets/minds/switch-cost.json", import.meta.url)),
} satisfies DataLoaders;

/**
 * How often a body fell while it held or walked (`FallRateFit`), read by a Mind whose fall rate is
 * measured: every body's (no `identity`).
 */
export const FALL_RATE_DATA = {
  "fall-rate": () => dataAsset(new URL("../../../../../assets/minds/fall-rate.json", import.meta.url)).then(unpackedTrees),
} satisfies DataLoaders;

/**
 * What a body's Options dealt and took a second while they ran over their models' price
 * (`OptionLifeCorrectionFit`), read by a Mind whose option life correction is measured: every
 * body's (no `identity`).
 */
export const OPTION_LIFE_CORRECTION_DATA = {
  "option-life-correction": () =>
    dataAsset(new URL("../../../../../assets/minds/option-life-correction.json", import.meta.url)).then(unpackedTrees),
} satisfies DataLoaders;

/** Where foes went (`FoeMovementFit`), read by a search whose foe movement is measured: every body's (no `identity`). */
export const FOE_MOVEMENT_DATA = {
  "foe-movement": () => dataAsset(new URL("../../../../../assets/minds/foe-movement.json", import.meta.url)).then(unpackedTrees),
} satisfies DataLoaders;

/** What each strike brought, whole (`StrikeOutcomeFit`), read by a strike priced so: every body's (no `identity`). */
export const STRIKE_OUTCOME_DATA = {
  "moving-punch-outcome": () =>
    dataAsset(new URL("../../../../../assets/minds/moving-punch-outcome.json", import.meta.url)).then(unpackedTrees),
  "head-punch-outcome": () =>
    dataAsset(new URL("../../../../../assets/minds/head-punch-outcome.json", import.meta.url)).then(unpackedTrees),
  "low-kick-outcome": () => dataAsset(new URL("../../../../../assets/minds/low-kick-outcome.json", import.meta.url)).then(unpackedTrees),
} satisfies DataLoaders;

/** How long walks took to arrive (`WalkArrivalTimeFit`), read by a walk whose arrival time is measured: every body's (no `identity`). */
export const WALK_ARRIVAL_TIME_DATA = {
  "walk-arrival-time": () => dataAsset(new URL("../../../../../assets/minds/walk-arrival-time.json", import.meta.url)).then(unpackedTrees),
} satisfies DataLoaders;

/**
 * What followed the states bouts reached (`StateValueFit`), read by the tree chooser's state-value
 * leaves: every body's (no `identity`).
 */
export const STATE_VALUE_DATA = {
  "state-value": () => dataAsset(new URL("../../../../../assets/minds/state-value.json", import.meta.url)).then(unpackedTrees),
} satisfies DataLoaders;



/** Fits of the search's choices. The prior guides a search and the learned chooser prices its own offers. */
export const CHOICE_DATA = {
  "search-order-prior": () =>
    dataAsset(new URL("../../../../../assets/minds/search-order-prior.json", import.meta.url)).then(unpackedTrees),
  "learned-chooser": () => dataAsset(new URL("../../../../../assets/minds/learned-chooser.json", import.meta.url)),
  "outcome-chooser": () => dataAsset(new URL("../../../../../assets/minds/outcome-chooser.json", import.meta.url)),
  "learner-state-chooser": () => dataAsset(new URL("../../../../../assets/minds/learner-state-chooser.json", import.meta.url)),
} satisfies DataLoaders;
