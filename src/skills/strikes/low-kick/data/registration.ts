import { bodyRecords } from "../../../framework/records.ts";
import type { DataLoaders } from "../../../../core/data/store.ts";
import { dataAsset } from "../../../../core/data/asset.ts";

/** The low kick's per-body settings, each record registered as its variation's (`low-kick/<variation>`). */
export const LOW_KICK_DATA = {
  "low-kick/swing": bodyRecords(() => dataAsset(new URL("../../../../../assets/skills/strikes/low-kick/swing.json", import.meta.url))),
} satisfies DataLoaders;
