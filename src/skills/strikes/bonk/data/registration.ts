import { bodyRecords } from "../../../framework/records.ts";
import type { DataLoaders } from "../../../../core/data/store.ts";
import { dataAsset } from "../../../../core/data/asset.ts";

/** The bonk's per-body settings and networks, its swing variation's. */
export const BONK_DATA = {
  "bonk/swing": bodyRecords(() => dataAsset(new URL("../../../../../assets/skills/strikes/bonk/swing.json", import.meta.url))),
} satisfies DataLoaders;
