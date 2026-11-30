import type { DataLoaders } from "../../../../core/data/store.ts";

/** The predictors of the steps a mind takes out of a blow's way (the back step's), fitted to their profiles (`research/skills/predictors.mjs`). */
export const STEP_PREDICTORS_DATA = {
  "step-predictors": () => import("./step-predictors.ts").then((m) => m.STEP_PREDICTORS),
} satisfies DataLoaders;
