import type { DataLoaders } from "../../../core/data/store.ts";
import { dataAsset } from "../../../core/data/asset.ts";
import type { Predictor } from "../../framework/predictor/predictor.ts";

declare module "../../../core/data/store.ts" { interface DataOf { "strike-predictors": readonly Predictor[]; "strike-predictors-forked": readonly Predictor[] } }

/** The predictors of the strikes, fitted to their drills' profiles, and to forks of fights (`-forked`; `research/skills/predictors.mjs`). */
export const STRIKE_PREDICTORS_DATA = {
  "strike-predictors": () => dataAsset(new URL("../../../../assets/skills/strikes/strike-predictors.json", import.meta.url)).then((data) => (data as { readonly predictors: unknown }).predictors),
  "strike-predictors-forked": () => dataAsset(new URL("../../../../assets/skills/strikes/strike-predictors-forked.json", import.meta.url)).then((data) => (data as { readonly predictors: unknown }).predictors),
} satisfies DataLoaders;
