import { bodyRecords } from "../../../framework/records.ts";
import type { DataLoaders } from "../../../../core/data/store.ts";
import { dataAsset } from "../../../../core/data/asset.ts";

/**
 * The walk and run's per-body settings: the record's, its actor's with them, the authored
 * variation's, with none, and `its-way`'s, its own run's.
 */
export const WALK_RUN_DATA = {
  "walk-run": bodyRecords(() => dataAsset(new URL("../../../../../assets/skills/locomotion/walk-run/walk-run.json", import.meta.url))),
  "walk-run/authored": bodyRecords(() =>
    dataAsset(new URL("../../../../../assets/skills/locomotion/walk-run/authored.json", import.meta.url))),
  "walk-run/its-way": bodyRecords(() =>
    dataAsset(new URL("../../../../../assets/skills/locomotion/walk-run/its-way.json", import.meta.url))),
} satisfies DataLoaders;
