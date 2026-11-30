import { bodyRecords } from "../../../framework/records.ts";
import type { DataLoaders } from "../../../../core/data/store.ts";
import { dataAsset } from "../../../../core/data/asset.ts";

/** The kick's per-body settings, each record registered as its variation's (`kick/<variation>`). */
export const KICK_DATA = {
  "kick/push": bodyRecords(() => dataAsset(new URL("../../../../../assets/skills/strikes/kick/push.json", import.meta.url))),
  "kick/front": bodyRecords(() => dataAsset(new URL("../../../../../assets/skills/strikes/kick/front.json", import.meta.url))),
} satisfies DataLoaders;
