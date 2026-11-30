import { bodyRecords } from "../../../framework/records.ts";
import type { DataLoaders } from "../../../../core/data/store.ts";
import { dataAsset } from "../../../../core/data/asset.ts";

/** The bite's per-body settings, its bite variation's. */
export const BITE_DATA = {
  "bite/bite": bodyRecords(() => dataAsset(new URL("../../../../../assets/skills/strikes/bite/bite.json", import.meta.url))),
} satisfies DataLoaders;
