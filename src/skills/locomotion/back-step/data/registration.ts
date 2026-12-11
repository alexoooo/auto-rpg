import type { DataLoaders } from "../../../../core/data/store.ts";
import { dataAsset } from "../../../../core/data/asset.ts";
import type { Predictor } from "../../../framework/predictor/predictor.ts";

declare module "../../../../core/data/store.ts" { interface DataOf { "step-predictors": readonly Predictor[] } }

/**
 * The predictors of the steps a mind takes out of a blow's way (the back step's), fitted to their
 * profiles (`research/skills/predictors.mjs`).
 */
export const STEP_PREDICTORS_DATA = {
  "step-predictors": () => dataAsset(new URL("../../../../../assets/skills/locomotion/step-predictors.json", import.meta.url))
    .then((data) => (data as { readonly predictors: unknown }).predictors),
} satisfies DataLoaders;
