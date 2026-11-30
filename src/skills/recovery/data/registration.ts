import type { DataLoaders } from "../../../core/data/store.ts";

/** The predictors of the recovery techniques, fitted to their drills' profiles (`research/skills/predictors.mjs`). */
export const RECOVERY_DATA = {
  "edge-predictors": () => import("./edge-predictors.ts").then((m) => m.EDGE_PREDICTORS),
} satisfies DataLoaders;
