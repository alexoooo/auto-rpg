import { steeredRecords } from "../../../framework/records.ts";
import type { DataLoaders } from "../../../../core/data/store.ts";
import { dataAsset } from "../../../../core/data/asset.ts";

/** The walk and run's per-body settings: the record's, its actor's with them. */
export const RUN_DATA = {
  "run": steeredRecords(
    () => dataAsset(new URL("../../../../../assets/skills/locomotion/run/run.json", import.meta.url)),
    () => dataAsset(new URL("../../../../../assets/skills/locomotion/run/run.bin", import.meta.url))),
} satisfies DataLoaders;
