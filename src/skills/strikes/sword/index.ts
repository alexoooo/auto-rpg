import over from "../../../../assets/skills/strikes/sword/over.meta.json" with { type: "json" };
import slash from "../../../../assets/skills/strikes/sword/slash.meta.json" with { type: "json" };
import { mirrorPosture } from "../../../core/bodies/mirror.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { dataAsset } from "../../../core/data/asset.ts";
import { deepFreeze } from "../../../core/state.ts";
import { bodyRecords } from "../../framework/records.ts";
import { carriedStrikePart, type CarriedStrikeRecords } from "../shared/carried-strike.ts";
import { strike } from "../shared/strike.ts";
import type { StrikeConfig, StrikeSettings } from "../shared/strike-skill.ts";
import type { Cut } from "./cut-path.ts";
import { cutExecutor } from "./cut.ts";

const TIMES = ["windSeconds", "cutSeconds", "recover", "pathSeconds", "pace"] as const;
const POSES = ["wind", "end"] as const;

/** Whether `settings`, some of a cut's, are each valid: every time over nothing, every pose's angles finite. */
const validCutPart = (settings: Partial<Cut>): boolean => !!settings && typeof settings === "object" && !Array.isArray(settings)
  && TIMES.every((key) => settings[key] === undefined || Number.isFinite(settings[key]) && settings[key] > 0)
  && POSES.every((key) => settings[key] === undefined || Object.values(settings[key]).every(Number.isFinite))
  && (settings.lead === undefined || Number.isFinite(settings.lead) && settings.lead >= 0)
  && (settings.holds === undefined || Number.isFinite(settings.holds) && settings.holds > 0)
  && (settings.follow === undefined || Number.isFinite(settings.follow) && settings.follow >= 0)
  && (settings.room === undefined || Number.isFinite(settings.room) && settings.room >= 0);

/** Whether `settings` are a cut's, whole, its two poses of the same freedoms, its trunk's lead shorter than it. */
const validCut = (settings: Partial<Cut>): settings is Cut =>
  validCutPart(settings) && [...TIMES, ...POSES].every((key) => settings[key] !== undefined)
  && Object.keys(settings.wind!).sort().join() === Object.keys(settings.end!).sort().join()
  && (settings.lead ?? 0) < settings.cutSeconds!;

/** Why a body of `spec` cannot go through a cut's poses, or null: a freedom it lacks. */
function cutChannelFault(spec: BodySpec, settings: Partial<Cut>): string | null {
  const channels = new Set(spec.joints.flatMap((joint) => joint.dofs.map((dof) => `${joint.name} ${dof.positive}`)));
  const missing = POSES.flatMap((key) => Object.keys(settings[key] ?? {})).filter((channel) => !channels.has(channel));
  return missing.length ? `has no ${missing.join(", ")} to swing` : null;
}

/** **A cut's settings** (`StrikeSettings`). */
const CUT_SETTINGS: StrikeSettings<Cut> = deepFreeze({
  keys: [...POSES, ...TIMES, "lead", "holds", "follow", "room"],
  validPart: validCutPart,
  valid: validCut,
  channelFault: cutChannelFault,
  mirrored: (settings: Cut): Cut => ({ ...settings, wind: mirrorPosture(settings.wind), end: mirrorPosture(settings.end) }),
});

declare module "../../../core/data/store.ts" {
  interface DataOf {
    /** Every body's record of the slash (`assets/skills/strikes/sword/slash.json`). */
    "sword/slash": CarriedStrikeRecords<Cut>;
    /** Every body's record of the cut from over the shoulder, the trunk swinging first (`assets/skills/strikes/sword/over.json`). */
    "sword/over": CarriedStrikeRecords<Cut>;
  }
}

/** **The sword's cuts as a part** (`carriedStrikePart`, `cutExecutor`), each variation a cut with its own poses. */
const SWORD_PART = carriedStrikePart({
  // A sword leaning over, its cut an arc under it.
  icon: "M20.5 2 21.6 3.1 11 13.7 9.3 12ZM7.2 11.2 12.4 16.4 11 17.8 5.8 12.6ZM6.3 15.4 8.2 17.3 4.9 20.6 3 18.7Z"
    + "M14 20.5A9 9 0 0 0 21 11.5h1.8A11 11 0 0 1 14 22.3Z",
  kind: "sword", label: "Sword slash", weapon: "sword", mechanism: "edge",
  variations: {
    slash: { data: "sword/slash", tuned: slash.bodies, layout: null },
    over: { data: "sword/over", tuned: over.bodies, layout: null },
  },
  settings: CUT_SETTINGS,
  fits: [],
  executor: (making) => cutExecutor(making, "sword slash"),
});

/** **The sword slash**, with the hand that holds the sword, from over its shoulder to the other hip, through whatever it meets. */
export const SWORD = strike({
  part: SWORD_PART,
  data: {
    "sword/slash": bodyRecords(() => dataAsset(new URL("../../../../assets/skills/strikes/sword/slash.json", import.meta.url))),
    "sword/over": bodyRecords(() => dataAsset(new URL("../../../../assets/skills/strikes/sword/over.json", import.meta.url))),
  },
  whole: validCut,
  throws: {
    slash: {
      label: "Sword slash", limbs: "holding-hand", regions: [{ kind: "mark", mark: "any" }], aim: { kind: "nearest" },
      drill: { cell: "slash", rungs: ["any", "any-walk"], hit: "energy" },
    },
  },
});

declare module "../../config.ts" {
  interface ExecutorConfigs {
    readonly "sword": StrikeConfig<"sword", Cut>;
  }
}
