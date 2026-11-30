import type { DataLoaders } from "../../../../core/data/store.ts";
import { bodyProfiles } from "../../../framework/profile/lookup.ts";

/** The measured profiles of the steps a mind takes out of a blow's way (the back step's), and the predictors fitted to them. */
export const STEP_PROFILES_DATA = {
  "step-profiles": bodyProfiles(() => import("./step-profiles.ts").then((m) => m.STEP_PROFILES)),
  "step-predictors": () => import("./step-predictors.ts").then((m) => m.STEP_PREDICTORS),
} satisfies DataLoaders;
