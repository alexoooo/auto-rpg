import type { DataLoaders } from "../../../../core/data/store.ts";

/** What a foe's fighting took from a body in bouts (`PressureTable`): a striker's body on a struck one, read by any pairing near enough (`pressureTable`), so every body's (no `identity`). */
export const PRESSURE_PROFILES_DATA = {
  "pressure-profiles": () => import("./pressure-profiles.ts").then((m) => m.PRESSURE_PROFILES),
} satisfies DataLoaders;

/** What the record's tries on the ground did (`GroundTries`), read by a try on the ground priced by them: every body's (no `identity`). */
export const GROUND_TRIES_DATA = {
  "ground-tries": () => import("./ground-tries.ts").then((m) => m.GROUND_TRIES),
} satisfies DataLoaders;

/** What letting a running Option go costs (`SwitchCosts`), read by a selection that prices it so: every body's (no `identity`). */
export const SWITCH_COSTS_DATA = {
  "switch-costs": () => import("./switch-costs.ts").then((m) => m.SWITCH_COSTS),
} satisfies DataLoaders;

/** How often a body fell while it held or walked (`Falls`), read by a Mind whose falls are measured: every body's (no `identity`). */
export const FALLS_DATA = {
  "falls": () => import("./falls.ts").then((m) => m.FALLS),
} satisfies DataLoaders;

/** What a body's Options dealt and took while they ran (`Brings`), read by a Mind whose Options' bringing is measured: every body's (no `identity`). */
export const BRINGS_DATA = {
  "brings": () => import("./brings.ts").then((m) => m.BRINGS),
} satisfies DataLoaders;

/** Where foes went (`Goes`), read by a search whose foe goes as measured: every body's (no `identity`). */
export const GOES_DATA = {
  "goes": () => import("./goes.ts").then((m) => m.GOES),
} satisfies DataLoaders;

/** How long walks took to arrive (`WalkTimes`), read by a walk timed by what walks measured: every body's (no `identity`). */
export const WALK_TIMES_DATA = {
  "walk-times": () => import("./walk-times.ts").then((m) => m.WALK_TIMES),
} satisfies DataLoaders;

/** What followed the states bouts reached (`FittedValue`), read by the tree chooser's fitted leaf: every body's (no `identity`). */
export const FITTED_VALUE_DATA = {
  "fitted-value": () => import("./fitted-value.ts").then((m) => m.FITTED_VALUE),
} satisfies DataLoaders;



/** What a body does at a state, learned (`ActionPrior`), read by a tree search its prior guides: every body's (no `identity`). */
export const ACTION_PRIOR_DATA = {
  "action-prior": () => import("./action-prior.ts").then((m) => m.ACTION_PRIOR),
} satisfies DataLoaders;
