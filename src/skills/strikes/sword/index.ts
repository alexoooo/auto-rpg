import arc from "../../../../assets/skills/strikes/sword/arc.meta.json" with { type: "json" };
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
import { arcCut, type Arc } from "./arc-path.ts";
import { poseCut, type Cut } from "./cut-path.ts";
import { cutExecutor } from "./cut.ts";

const TIMES = ["windSeconds", "cutSeconds", "recover", "pathSeconds", "pace"] as const;
const POSES = ["wind", "end"] as const;

/** **A sword's cut of either kind**: through two poses, or as an arc in space. */
type SwordCut = Cut | Arc;

/** Whether `settings` are some of an arc's. */
const ofArc = (settings: Partial<SwordCut>): settings is Partial<Arc> => "swing" in settings;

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

/** How many numbers each part of an arc's swing has: one of its own (0), or a list. */
const SWING = { slant: 0, pitch: 0, centre: 3, hand: 2, reach: 3, blade: 2, lift: 2, roll: 0 } as const;

/** Whether `settings` are an arc's, whole: its times over nothing, and every number of its swing, its spans and its poses finite. */
function validArc(settings: Partial<Arc>): settings is Arc {
  const { swing, spans, wind, end, arm, draw, posed, tight, turnSeconds, slants, outs, tilts, rounds, turns, sway, follow = 0 } = settings;
  if (!swing || !spans || !wind || !end || !arm || draw === undefined || posed === undefined || tight === undefined
    || turnSeconds === undefined
    || !slants || !outs || !tilts || !rounds || !turns || sway === undefined) return false;
  const listed = (list: unknown, count: number): boolean =>
    Array.isArray(list) && list.length === count && list.every(Number.isFinite);
  return TIMES.every((key) => Number.isFinite(settings[key]) && settings[key]! > 0) && Number.isFinite(follow) && follow >= 0
    && Number.isFinite(draw) && draw > 0 && Number.isFinite(posed) && posed > 0 && Number.isFinite(tight) && tight > 0
    && Number.isFinite(turnSeconds) && turnSeconds > 0
    && Number.isFinite(sway) && sway >= 0
    && [slants, outs, tilts, rounds].every((list) => Array.isArray(list) && list.length > 0 && list.every(Number.isFinite))
    && listed(turns, 2) && turns[0] <= 0 && turns[1] >= 0
    && slants.every((slant, i) => i === 0 || slant > slants[i - 1]!) && slants.includes(swing.slant)
    && [wind, end, arm].every((pose) => Object.values(pose).every(Number.isFinite))
    && Object.keys(wind).sort().join() === Object.keys(end).sort().join()
    && Object.entries(SWING).every(([key, count]) => count === 0 ? Number.isFinite(swing[key as keyof typeof SWING])
      : listed(swing[key as keyof typeof SWING], count))
    && [spans.trunk, spans.hand, spans.blade].every((span) => listed(span, 2) && span[0] < span[1]);
}

/** Why a body of `spec` cannot go through a cut's poses, or null: a freedom it lacks. */
function cutChannelFault(spec: BodySpec, settings: Partial<SwordCut>): string | null {
  const channels = new Set(spec.joints.flatMap((joint) => joint.dofs.map((dof) => `${joint.name} ${dof.positive}`)));
  const missing = POSES.flatMap((key) => Object.keys(settings[key] ?? {})).filter((channel) => !channels.has(channel));
  return missing.length ? `has no ${missing.join(", ")} to swing` : null;
}

/** `arc`, the right hand's, as the left hand throws it: the other way across. */
const mirroredArc = (arc: Arc): Arc => {
  const { swing } = arc;
  const [x, y, z] = swing.centre;
  return { ...arc, swing: { ...swing, slant: Math.PI - swing.slant, centre: [-x, y, z] },
    slants: arc.slants.map((slant) => Math.PI - slant).reverse(), rounds: arc.rounds.map((round) => -round),
    turns: [-arc.turns[1], -arc.turns[0]],
    wind: mirrorPosture(arc.wind), end: mirrorPosture(arc.end), arm: mirrorPosture(arc.arm) };
};

/** Whether `settings` are a cut's of either kind, whole. */
const validSwordCut = (settings: Partial<SwordCut>): settings is SwordCut => ofArc(settings) ? validArc(settings) : validCut(settings);

/** **A cut's settings** (`StrikeSettings`), of either kind. */
const CUT_SETTINGS: StrikeSettings<SwordCut> = deepFreeze({
  keys: [
    ...POSES, ...TIMES, "lead", "holds", "follow", "room", "swing", "spans", "arm", "draw", "posed", "tight", "turnSeconds",
    "slants", "outs", "tilts", "rounds", "turns", "sway",
  ],
  validPart: (settings: Partial<SwordCut>) => ofArc(settings) ? validArc(settings) : validCutPart(settings),
  valid: validSwordCut,
  channelFault: cutChannelFault,
  mirrored: (settings: SwordCut): SwordCut => ofArc(settings) ? mirroredArc(settings)
    : { ...settings, wind: mirrorPosture(settings.wind), end: mirrorPosture(settings.end) },
});

declare module "../../../core/data/store.ts" {
  interface DataOf {
    /** Every body's record of the slash (`assets/skills/strikes/sword/slash.json`). */
    "sword/slash": CarriedStrikeRecords<Cut>;
    /** Every body's record of the cut from over the shoulder, the trunk swinging first (`assets/skills/strikes/sword/over.json`). */
    "sword/over": CarriedStrikeRecords<Cut>;
    /** Every body's record of the cut along an arc in space (`assets/skills/strikes/sword/arc.json`). */
    "sword/arc": CarriedStrikeRecords<Arc>;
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
    arc: { data: "sword/arc", tuned: arc.bodies, layout: null },
  },
  settings: CUT_SETTINGS,
  fits: [],
  executor(making) {
    const { rules, body: { built: { spec } } } = making;
    return cutExecutor(making, "sword slash", (hand, settings) =>
      ofArc(settings) ? arcCut(spec, hand, settings as Arc, rules) : poseCut(spec, hand, settings));
  },
});

/** **The sword slash**, with the hand that holds the sword, from over its shoulder to the other hip, through whatever it meets. */
export const SWORD = strike({
  part: SWORD_PART,
  data: {
    "sword/slash": bodyRecords(() => dataAsset(new URL("../../../../assets/skills/strikes/sword/slash.json", import.meta.url))),
    "sword/over": bodyRecords(() => dataAsset(new URL("../../../../assets/skills/strikes/sword/over.json", import.meta.url))),
    "sword/arc": bodyRecords(() => dataAsset(new URL("../../../../assets/skills/strikes/sword/arc.json", import.meta.url))),
  },
  whole: validSwordCut,
  throws: {
    slash: {
      label: "Sword slash", limbs: "holding-hand", regions: [{ kind: "mark", mark: "any" }], aim: { kind: "nearest" },
      drill: { cell: "slash", rungs: ["any", "any-walk"], hit: "energy" },
    },
  },
});

declare module "../../config.ts" {
  interface ExecutorConfigs {
    readonly "sword": StrikeConfig<"sword", SwordCut>;
  }
}
