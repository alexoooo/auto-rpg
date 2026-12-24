import movingMeta from "../../../../../assets/skills/strikes/straight-punch/moving.meta.json" with { type: "json" };
import movingSmallMeta from "../../../../../assets/skills/strikes/straight-punch/moving-small.meta.json" with { type: "json" };
import headMeta from "../../../../../assets/skills/strikes/straight-punch/head.meta.json" with { type: "json" };
import headSmallMeta from "../../../../../assets/skills/strikes/straight-punch/head-small.meta.json" with { type: "json" };
import type { Network } from "../../../../core/math/learning/recovery-network.ts";
import { deepFreeze } from "../../../../core/state.ts";
import type { SkillRecord } from "../../../framework/records.ts";
import type { StraightDrive } from "../../shared/straight-drive.ts";

/**
 * **A straight punch's record for one body** (`dataOf("straight-punch/moving")`,
 * `assets/skills/strikes/straight-punch/moving.json`, by model): the settings it was tuned to on that body,
 * whole, and the network that steers it where it was trained (`steerFeatures` in, its steer out,
 * as `MOVING_LAYOUT` (`straight-punch/index.ts`) lays them out and `recoveryNetwork` evaluates it), or null; `made` says how
 * (`research/skills/skill-records.mjs` writes it). A body throws the straight punch by its own record or
 * not at all: settings tuned on one body and thrown by another throw a different punch.
 */
export interface PunchRecord extends SkillRecord<StraightDrive> {
  readonly network: Network | null;
}

/** **A small copy of a punch's network for one body**, steering the same record's settings, and how it was `made`. */
export interface SmallNetwork {
  readonly made: string;
  readonly network: Network;
}

/** The small copies of a punch's network, by body model. */
type SmallNetworks = Readonly<Record<string, SmallNetwork>>;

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
    /** The bodies' small copies of the moving punch's network (`assets/skills/strikes/straight-punch/moving-small.json`). */
    "straight-punch/moving-small": SmallNetworks;
    /** The bodies' small copies of the head punch's network (`assets/skills/strikes/straight-punch/head-small.json`). */
    "straight-punch/head-small": SmallNetworks;
  }
}

/** **The bodies with the moving punch's record** (`assets/skills/strikes/straight-punch/moving.meta.json`). */
export const MOVING_BODIES: readonly string[] = deepFreeze(movingMeta.bodies);

/** **The bodies with a small copy of the moving punch's network** (`assets/skills/strikes/straight-punch/moving-small.meta.json`). */
export const MOVING_SMALL_BODIES: readonly string[] = deepFreeze(movingSmallMeta.bodies);

/** **The bodies with the head punch's record** (`assets/skills/strikes/straight-punch/head.meta.json`). */
export const HEAD_BODIES: readonly string[] = deepFreeze(headMeta.bodies);

/** **The bodies with a small copy of the head punch's network** (`assets/skills/strikes/straight-punch/head-small.meta.json`). */
export const HEAD_SMALL_BODIES: readonly string[] = deepFreeze(headSmallMeta.bodies);
