import type { DataLoaders } from "../../../core/data/store.ts";
import { bodyProfiles } from "../../framework/profile/lookup.ts";

/** The recovery techniques' measured profiles, and the predictors fitted to them. */
export const RECOVERY_DATA = {
  "edge-profiles": bodyProfiles(() => import("./edge-profiles.ts").then((m) => m.EDGE_PROFILES)),
  "edge-predictors": () => import("./edge-predictors.ts").then((m) => m.EDGE_PREDICTORS),
} satisfies DataLoaders;
