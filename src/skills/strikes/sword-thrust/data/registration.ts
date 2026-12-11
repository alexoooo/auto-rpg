import { bodyRecords } from "../../../framework/records.ts";
import type { DataLoaders } from "../../../../core/data/store.ts";
import { dataAsset } from "../../../../core/data/asset.ts";

/** The sword thrust's per-body settings and networks, its drive variation's. */
export const SWORD_THRUST_DATA = {
  "sword-thrust/drive": bodyRecords(() =>
    dataAsset(new URL("../../../../../assets/skills/strikes/sword-thrust/drive.json", import.meta.url))),
} satisfies DataLoaders;
