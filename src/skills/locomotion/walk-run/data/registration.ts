import { bodyRecords } from "../../../framework/records.ts";
import type { DataLoaders } from "../../../../core/data/store.ts";
import { dataAsset } from "../../../../core/data/asset.ts";

/** The walk and run's per-body settings: the record's, its actor's with them, and the authored variation's, with none. */
export const WALK_RUN_DATA = {
  "walk-run": bodyRecords(() => dataAsset(new URL("../../../../../assets/skills/locomotion/walk-run/walk-run.json", import.meta.url))),
  "walk-run/authored": bodyRecords(() => dataAsset(new URL("../../../../../assets/skills/locomotion/walk-run/authored.json", import.meta.url))),
} satisfies DataLoaders;
