import { bodyRecords } from "../../../framework/records.ts";
import type { DataLoaders } from "../../../../core/data/store.ts";
import { dataAsset } from "../../../../core/data/asset.ts";

/** The straight punch's per-body settings and networks, each record registered as its variation's (`straight-punch/<variation>`). */
export const STRAIGHT_PUNCH_DATA = {
  "straight-punch/moving": bodyRecords(() =>
    dataAsset(new URL("../../../../../assets/skills/strikes/straight-punch/moving.json", import.meta.url))),
  "straight-punch/head": bodyRecords(() =>
    dataAsset(new URL("../../../../../assets/skills/strikes/straight-punch/head.json", import.meta.url))),
} satisfies DataLoaders;
