import { steeredRecords } from "../../../framework/records.ts";
import type { DataLoaders } from "../../../../core/data/store.ts";
import { dataAsset } from "../../../../core/data/asset.ts";

/** The straight punch's per-body settings and networks, each record registered as its variation's (`straight-punch/<variation>`). */
export const STRAIGHT_PUNCH_DATA = {
  "straight-punch/moving": steeredRecords(
    () => dataAsset(new URL("../../../../../assets/skills/strikes/straight-punch/moving.json", import.meta.url)),
    () => dataAsset(new URL("../../../../../assets/skills/strikes/straight-punch/moving.bin", import.meta.url))),
  "straight-punch/head": steeredRecords(
    () => dataAsset(new URL("../../../../../assets/skills/strikes/straight-punch/head.json", import.meta.url)),
    () => dataAsset(new URL("../../../../../assets/skills/strikes/straight-punch/head.bin", import.meta.url))),
  "straight-punch/moving-small": steeredRecords(
    () => dataAsset(new URL("../../../../../assets/skills/strikes/straight-punch/moving-small.json", import.meta.url)),
    () => dataAsset(new URL("../../../../../assets/skills/strikes/straight-punch/moving-small.bin", import.meta.url))),
  "straight-punch/head-small": steeredRecords(
    () => dataAsset(new URL("../../../../../assets/skills/strikes/straight-punch/head-small.json", import.meta.url)),
    () => dataAsset(new URL("../../../../../assets/skills/strikes/straight-punch/head-small.bin", import.meta.url))),
} satisfies DataLoaders;
