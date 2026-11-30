import { bodyRecords } from "../../../framework/records.ts";
import type { DataLoaders } from "../../../../core/data/store.ts";
import { dataAsset } from "../../../../core/data/asset.ts";

/** The stomp's per-body settings, each record registered as its variation's (`stomp/<variation>`). */
export const STOMP_DATA = {
  "stomp/stomp": bodyRecords(() => dataAsset(new URL("../../../../../assets/skills/strikes/stomp/stomp.json", import.meta.url))),
  "stomp/front": bodyRecords(() => dataAsset(new URL("../../../../../assets/skills/strikes/stomp/front.json", import.meta.url))),
} satisfies DataLoaders;
