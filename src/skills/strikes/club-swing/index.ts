import headMeta from "../../../../assets/skills/strikes/club-swing/head.meta.json" with { type: "json" };
import headLayout from "../../../../assets/skills/strikes/club-swing/head.layout.json" with { type: "json" };
import trunkMeta from "../../../../assets/skills/strikes/club-swing/trunk.meta.json" with { type: "json" };
import { dataAsset } from "../../../core/data/asset.ts";
import { deepFreeze } from "../../../core/state.ts";
import { bodyRecords } from "../../framework/records.ts";
import { carriedStrikePart, type CarriedStrikeRecords } from "../shared/carried-strike.ts";
import { checkedLayout, type SteerLayout } from "../shared/steer.ts";
import { strike } from "../shared/strike.ts";
import type { StrikeConfig } from "../shared/strike-skill.ts";
import { SWING_SETTINGS, swingStrike, validSwing, type Swing } from "../shared/swing.ts";

declare module "../../../core/data/store.ts" {
  interface DataOf {
    /** Every body's record of the swing at the head, with the network that steers it where one was trained. */
    "club-swing/head": CarriedStrikeRecords<Swing>;
    /** Every body's record of the swing at the trunk. */
    "club-swing/trunk": CarriedStrikeRecords<Swing>;
  }
}

/**
 * **The club swing as a part** (`carriedStrikePart`, `swingExecutor`): the club swung on an arc that meets the target with its head,
 * its windup and its schedule of pushes searched for its body. At the head (`head`) it comes down from overhead, the arm
 * straight as it lands, steered by its record's network where it has one; at the trunk (`trunk`) it has no steer.
 */
const CLUB_SWING_PART = carriedStrikePart({
  // A club, with three marks of its blow round its head.
  icon: "M2.8 19.8L12.67 6.67A3.3 3.3 0 0 1 17.33 11.33L4.2 21.2ZM13.3 1.5h1.4v3h-1.4ZM19.9 2.7l1.4 1.4l-2 2l-1.4-1.4ZM19.5 9.3h3v1.4h-3Z",
  kind: "club-swing", label: "Club swing", item: "club", mechanism: "blunt",
  variations: {
    head: { data: "club-swing/head", bodies: headMeta.bodies, layout: deepFreeze(checkedLayout(headLayout as SteerLayout)) },
    trunk: { data: "club-swing/trunk", bodies: trunkMeta.bodies, layout: null },
  },
  settings: SWING_SETTINGS, fits: [], executor: swingStrike,
});

/** **The club swing**, with the hand that holds the club, at the trunk's middle and at the head. */
export const CLUB_SWING = strike({
  part: CLUB_SWING_PART,
  data: {
    "club-swing/head": bodyRecords(() => dataAsset(new URL("../../../../assets/skills/strikes/club-swing/head.json", import.meta.url))),
    "club-swing/trunk": bodyRecords(() => dataAsset(new URL("../../../../assets/skills/strikes/club-swing/trunk.json", import.meta.url))),
  },
  whole: validSwing,
  throws: {
    "club-swing-trunk": {
      label: "Club swing at the trunk", runs: { variation: "trunk" },
      limbs: "holding-hand", regions: [{ kind: "mark", mark: "middle" }], aim: { kind: "centre", lead: 0 },
    },
    "club-swing-head": {
      label: "Club swing at the head", runs: { variation: "head" },
      limbs: "holding-hand", regions: [{ kind: "mark", mark: "high" }], aim: { kind: "centre", lead: 0 },
      drill: { cell: "club-swing-head", rungs: ["overhead", "walk"], hit: "energy" },
      opponent: "club",
    },
  },
});

declare module "../../config.ts" {
  interface ExecutorConfigs {
    readonly "club-swing": StrikeConfig<"club-swing", Swing>;
  }
}
