import { bodyRecords } from "../../../framework/records.ts";
import type { DataLoaders } from "../../../../core/data/store.ts";
import { dataAsset } from "../../../../core/data/asset.ts";

/** Righting by recipe's per-body recipes. */
export const RIGHTING_DATA = {
  "righting": bodyRecords(() => dataAsset(new URL("../../../../../assets/skills/recovery/righting/righting.json", import.meta.url))),
} satisfies DataLoaders;
