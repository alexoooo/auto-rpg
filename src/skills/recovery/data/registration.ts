import type { DataLoaders } from "../../../core/data/store.ts";
import { dataAsset } from "../../../core/data/asset.ts";
import type { Predictor } from "../../framework/predictor/predictor.ts";

declare module "../../../core/data/store.ts" { interface DataOf { "edge-predictors": readonly Predictor[]; "edge-predictors-forked": readonly Predictor[] } }

/** The predictors of the recovery techniques, fitted to their drills' profiles, and to forks of fights (`-forked`; `research/skills/predictors.mjs`). */
export const RECOVERY_DATA = {
  "edge-predictors": () => dataAsset(new URL("../../../../assets/skills/recovery/edge-predictors.json", import.meta.url)).then((data) => (data as { readonly predictors: unknown }).predictors),
  "edge-predictors-forked": () => dataAsset(new URL("../../../../assets/skills/recovery/edge-predictors-forked.json", import.meta.url)).then((data) => (data as { readonly predictors: unknown }).predictors),
} satisfies DataLoaders;
