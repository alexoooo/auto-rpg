import type { DataLoaders } from "../../../core/data/store.ts";
import { dataAsset } from "../../../core/data/asset.ts";
import type { Predictor } from "../../framework/predictor/predictor.ts";
import { bodyRecords } from "../../framework/records.ts";

declare module "../../../core/data/store.ts" { interface DataOf { "edge-predictors": readonly Predictor[] } }

/** Recovery settings and predictors fitted to the techniques' drill profiles. */
export const RECOVERY_DATA = {
  "kip-up": bodyRecords(() => dataAsset(new URL("../../../../assets/skills/recovery/kip-up.json", import.meta.url))),
  "edge-predictors": () => dataAsset(new URL("../../../../assets/skills/recovery/edge-predictors.json", import.meta.url))
    .then((data) => (data as { readonly predictors: unknown }).predictors),
} satisfies DataLoaders;
