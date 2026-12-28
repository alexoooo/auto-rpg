import meta from "../../../../assets/skills/strikes/sword-thrust/drive.meta.json" with { type: "json" };
import layoutFile from "../../../../assets/skills/strikes/sword-thrust/drive.layout.json" with { type: "json" };
import { dataAsset } from "../../../core/data/asset.ts";
import { handSet } from "../../../core/hand-set.ts";
import type { ConfigFor } from "../../../parts/lookup.ts";
import { fitsWhen } from "../../../parts/parts.ts";
import { deepFreeze } from "../../../core/state.ts";
import { bodyRecords } from "../../framework/records.ts";
import { carriedStrikePart, type CarriedStrikeRecords } from "../shared/carried-strike.ts";
import { strike } from "../shared/strike.ts";
import type { StrikeConfig, StrikeSettings } from "../shared/strike-skill.ts";
import {
  DRIVE_THROW, STRAIGHT_DRIVE_KEYS, straightDriveExecutor, straightDriveFits, timedChannelFault, validStraightDrive, validStraightDrivePart,
  type StraightDrive,
} from "../shared/straight-drive.ts";
import { checkedLayout, type SteerLayout } from "../shared/steer.ts";

/**
 * **A sword thrust's settings**: a straight drive's (`StraightDrive`) but `fire`, which reads the fist a carried face does not strike with.
 */
type SwordThrust = Omit<StraightDrive, "fire">;

/** Whether `settings`, some of a sword thrust's, are each valid, and name no `fire`. */
const validSwordThrustPart = (settings: Partial<SwordThrust>): boolean => validStraightDrivePart(settings) && !("fire" in settings);

/** Whether `settings` are a sword thrust's, whole (`validStraightDrive`), with no `fire`. */
const validSwordThrust = (settings: Partial<SwordThrust>): settings is SwordThrust =>
  validSwordThrustPart(settings) && validStraightDrive(settings);

/** **The sword thrust's settings** (`StrikeSettings`): a straight drive's but `fire`. */
const SWORD_THRUST_SETTINGS: StrikeSettings<SwordThrust> = deepFreeze({
  keys: STRAIGHT_DRIVE_KEYS.filter((key): key is keyof SwordThrust => key !== "fire"),
  validPart: validSwordThrustPart,
  valid: validSwordThrust,
  channelFault: timedChannelFault,
});

/**
 * How the sword thrust's steer reads and pushes: its networks' inputs and outputs (`assets/skills/strikes/sword-thrust/drive.layout.json`).
 */
const SWORD_THRUST_LAYOUT: SteerLayout = deepFreeze(checkedLayout(layoutFile as SteerLayout));

declare module "../../../core/data/store.ts" {
  interface DataOf {
    /**
     * Every body's sword thrust record, its drive variation's
     * (`assets/skills/strikes/sword-thrust/drive.json`), with the network that steers it where one
     * was trained.
     */
    "sword-thrust/drive": CarriedStrikeRecords<SwordThrust>;
  }
}

/** Aimed at the trunk's opening. */
const TRUNK_OPENING = handSet<ConfigFor<"aim">>({
  name: "TRUNK_OPENING", sort: "guess",
  says: "Where on the trunk the sword's thrust aims for an opening.",
  value: { kind: "surface", prefers: { upperTrunk: 1, middleTrunk: -1, square: 4 } },
});

/**
 * **The sword thrust as a part** (`carriedStrikePart`, `straightDriveExecutor`): a whole-body drive thrown with
 * the sword's point, its settings its body's record of the thrust
 * (`assets/skills/strikes/sword-thrust/drive.json`): a schedule of the trunk's, legs' and arm's
 * pushes, the arm held at its contact pose, the point along the line from the shoulder to the
 * target, steered by its network where it has one.
 */
const SWORD_THRUST_PART = carriedStrikePart({
  // A sword, point up.
  icon: "M12 1l2 4.5V15h-4V5.5ZM6.5 15h11v2h-11ZM11 17h2v3h-2ZM12 20a1.2 1.2 0 1 1 0 2.4a1.2 1.2 0 0 1 0-2.4Z",
  kind: "sword-thrust", label: "Sword thrust", item: "sword", mechanism: "point",
  variations: { drive: { data: "sword-thrust/drive", bodies: meta.bodies, layout: SWORD_THRUST_LAYOUT } },
  settings: SWORD_THRUST_SETTINGS,
  fits: [fitsWhen(straightDriveFits, "needs both arms on the upper trunk and a thoracic joint")],
  executor: ({ body, guard, actions, settings, resolve, faces, policy }) =>
    straightDriveExecutor(body, guard, actions, settings, resolve, {
      label: "sword thrust",
      layout: SWORD_THRUST_LAYOUT,
      throws: DRIVE_THROW,
      faces,
      ...(policy ? { policy } : {}),
    }),
});

/** **The sword thrust**, with the hand that holds the sword, at the trunk's opening. */
export const SWORD_THRUST = strike({
  part: SWORD_THRUST_PART,
  data: {
    "sword-thrust/drive": bodyRecords(() =>
      dataAsset(new URL("../../../../assets/skills/strikes/sword-thrust/drive.json", import.meta.url))),
  },
  whole: validSwordThrust,
  throws: {
    "sword-thrust": {
      label: "Sword thrust", limbs: "holding-hand", regions: [{ kind: "mark", mark: "middle" }], aim: TRUNK_OPENING,
      drill: { cell: "thrust", rungs: ["still", "walk"], hit: "point" },
      opponent: "sword",
    },
  },
});

declare module "../../config.ts" {
  interface ExecutorConfigs {
    readonly "sword-thrust": StrikeConfig<"sword-thrust", SwordThrust>;
  }
}
