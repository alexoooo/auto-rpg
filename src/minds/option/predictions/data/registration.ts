import type { DataLoaders } from "../../../../core/data/store.ts";
import { dataAsset } from "../../../../core/data/asset.ts";
import type { PressureTable } from "../exchange/pressure-table.ts";
import type { GroundTries } from "../ground-tries.ts";
import type { SwitchCosts } from "../switch-costs.ts";
import type { Falls } from "../falls.ts";
import type { Brings } from "../brings.ts";
import type { Goes } from "../goes.ts";
import type { WalkTimes } from "../walk-times.ts";
import type { FittedValue } from "../value/fitted-value.ts";
import type { ActionPrior } from "../action-prior.ts";
import type { OptionValues } from "../../choosers/learned.ts";


declare module "../../../../core/data/store.ts" {
  interface DataOf {
    "pressure-profiles": readonly PressureTable[];
    "ground-tries": GroundTries;
    "switch-costs": SwitchCosts;
    "falls": Falls;
    "brings": Brings;
    "brings-forked": Brings;
    "goes": Goes;
    "walk-times": WalkTimes;
    "fitted-value": FittedValue;
    "action-prior": ActionPrior;
    "learned-chooser": OptionValues;
    "outcome-chooser": OptionValues;
    "learner-state-chooser": OptionValues;
  }
}

/** What a foe's fighting took from a body in bouts (`PressureTable`): a striker's body on a struck one, read by any pairing near enough (`pressureTable`), so every body's (no `identity`). */
export const PRESSURE_PROFILES_DATA = {
  "pressure-profiles": () => dataAsset(new URL("../../../../../assets/minds/pressure-profiles.json", import.meta.url)).then((data) => (data as { readonly profiles: unknown }).profiles),
} satisfies DataLoaders;

/** What the record's tries on the ground did (`GroundTries`), read by a try on the ground priced by them: every body's (no `identity`). */
export const GROUND_TRIES_DATA = {
  "ground-tries": () => dataAsset(new URL("../../../../../assets/minds/ground-tries.json", import.meta.url)),
} satisfies DataLoaders;

/** What letting a running Option go costs (`SwitchCosts`), read by a selection that prices it so: every body's (no `identity`). */
export const SWITCH_COSTS_DATA = {
  "switch-costs": () => dataAsset(new URL("../../../../../assets/minds/switch-costs.json", import.meta.url)),
} satisfies DataLoaders;

/** How often a body fell while it held or walked (`Falls`), read by a Mind whose falls are measured: every body's (no `identity`). */
export const FALLS_DATA = {
  "falls": () => dataAsset(new URL("../../../../../assets/minds/falls.json", import.meta.url)),
} satisfies DataLoaders;

/**
 * What a body's Options dealt and took while they ran (`Brings`), read by a Mind whose Options'
 * bringing is measured: every body's (no `identity`); `-forked` as measured on the prices of the
 * predictors fitted from forks, which it corrects.
 */
export const BRINGS_DATA = {
  "brings": () => dataAsset(new URL("../../../../../assets/minds/brings.json", import.meta.url)),
  "brings-forked": () => dataAsset(new URL("../../../../../assets/minds/brings-forked.json", import.meta.url)),
} satisfies DataLoaders;

/** Where foes went (`Goes`), read by a search whose foe goes as measured: every body's (no `identity`). */
export const GOES_DATA = {
  "goes": () => dataAsset(new URL("../../../../../assets/minds/goes.json", import.meta.url)),
} satisfies DataLoaders;

/** How long walks took to arrive (`WalkTimes`), read by a walk timed by what walks measured: every body's (no `identity`). */
export const WALK_TIMES_DATA = {
  "walk-times": () => dataAsset(new URL("../../../../../assets/minds/walk-times.json", import.meta.url)),
} satisfies DataLoaders;

/** What followed the states bouts reached (`FittedValue`), read by the tree chooser's fitted leaf: every body's (no `identity`). */
export const FITTED_VALUE_DATA = {
  "fitted-value": () => dataAsset(new URL("../../../../../assets/minds/fitted-value.json", import.meta.url)),
} satisfies DataLoaders;



/** Fits of the search's choices. The prior guides a search and the learned chooser prices its own offers. */
export const CHOICE_DATA = {
  "action-prior": () => dataAsset(new URL("../../../../../assets/minds/action-prior.json", import.meta.url)),
  "learned-chooser": () => dataAsset(new URL("../../../../../assets/minds/learned-chooser.json", import.meta.url)),
  "outcome-chooser": () => dataAsset(new URL("../../../../../assets/minds/outcome-chooser.json", import.meta.url)),
  "learner-state-chooser": () => dataAsset(new URL("../../../../../assets/minds/learner-state-chooser.json", import.meta.url)),
} satisfies DataLoaders;
