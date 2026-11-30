import { bodyRecords } from "../../../framework/records.ts";
import type { DataLoaders } from "../../../../core/data/store.ts";
import { dataAsset } from "../../../../core/data/asset.ts";

/** The club blow's per-body settings, its swing variation's. */
export const CLUB_BLOW_DATA = {
  "club-blow/swing": bodyRecords(() => dataAsset(new URL("../../../../../assets/skills/strikes/club-blow/swing.json", import.meta.url))),
} satisfies DataLoaders;
