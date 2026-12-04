import movingMeta from "../../../../../assets/skills/strikes/straight-punch/moving.meta.json" with { type: "json" };
import headMeta from "../../../../../assets/skills/strikes/straight-punch/head.meta.json" with { type: "json" };
import type { Network } from "../../../../core/math/learning/recovery-network.ts";
import { deepFreeze } from "../../../../core/state.ts";
import type { SkillRecord } from "../../../framework/records.ts";
import type { StraightDrive } from "../../shared/straight-drive.ts";

/**
 * **A straight punch's record for one body** (`dataOf("straight-punch/moving")`,
 * `assets/skills/strikes/straight-punch/moving.json`, by model): the settings it was tuned to on that body,
 * whole, and the network that steers it where it was trained (`steerFeatures` in, its steer out,
 * as `MOVING_LAYOUT` (`straight-punch/index.ts`) lays them out and `recoveryNetwork` evaluates it), or null; `made` says how
 * (`research/skills/strikes/straight-punch/punch-export.mjs` writes it). A body throws the straight punch by its own record or
 * not at all: settings tuned on one body and thrown by another throw a different punch.
 */
export interface PunchRecord extends SkillRecord<StraightDrive> {
  readonly network: Network | null;
}

/** Every body's straight punch record, by model. */
type PunchRecords = Readonly<Record<string, PunchRecord>>;

/** **The straight punch's records**, each a variation's own (`straight-punch/<variation>`) and read by every variation that names it. */
export type PunchRecordKey = "straight-punch/moving" | "straight-punch/head";

declare module "../../../../core/data/store.ts" {
  interface DataOf {
    /** Every body's record of the punch on the move (`assets/skills/strikes/straight-punch/moving.json`). */
    "straight-punch/moving": PunchRecords;
    /** Every body's record of the punch at the head (`assets/skills/strikes/straight-punch/head.json`). */
    "straight-punch/head": PunchRecords;
  }
}

/** **The bodies with the moving punch's record** (`assets/skills/strikes/straight-punch/moving.meta.json`). */
export const MOVING_BODIES: readonly string[] = deepFreeze(movingMeta.bodies);

/** **The bodies with the head punch's record** (`assets/skills/strikes/straight-punch/head.meta.json`). */
export const HEAD_BODIES: readonly string[] = deepFreeze(headMeta.bodies);
