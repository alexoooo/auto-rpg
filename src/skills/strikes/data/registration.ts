import type { DataLoaders } from "../../../core/data/store.ts";

/** The predictors of the strikes, fitted to their drills' profiles (`research/skills/predictors.mjs`). */
export const STRIKE_PREDICTORS_DATA = {
  "strike-predictors": () => import("./strike-predictors.ts").then((m) => m.STRIKE_PREDICTORS),
} satisfies DataLoaders;
