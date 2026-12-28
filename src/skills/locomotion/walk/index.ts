import { chosenVariation, varied, type Varied } from "../../framework/variations.ts";
import type { Body } from "../../../control/body.ts";
import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import { soleRefusal } from "../../../control/support.ts";
import type { GaitPart } from "../../framework/locomotion-part.ts";
import { deepFreeze } from "../../../core/state.ts";
import { CARRIAGES, isCarriageName, type CarriageName } from "../shared/locomotion.ts";
import { balanceWalk } from "../shared/walk.ts";
import { measuredStops } from "../shared/measured.ts";

/** **The walk** within the body's walk envelope (`locomotion`). */
interface WalkLegsConfig extends Varied {
  readonly kind: "walk";
  /** The carriage it holds where a legs goal names none (`CARRIAGES`); its record's where none. */
  readonly carriage?: CarriageName;
  /** What a stop sets its feet about (`WalkOptions.stands`): the middle of the feet; the centre of mass where none. */
  readonly stands?: "feet";
}

/** **A record of the walk**: the settings one of its variations walks by where its config names none. */
interface WalkRecord extends Pick<WalkLegsConfig, "carriage"> {
  /** How it turns on the spot (`WalkOptions.turns`): stepping round as it walks; by placements where none. */
  readonly turns?: "stepping";
  /** Whether it walks taller than it stands (`WalkOptions.upright`). */
  readonly upright?: boolean;
  /** The variation whose measured stops (`measuredStops`) and walk times it goes by, walking as that one does; its own where none. */
  readonly measured?: string;
}

/**
 * The walk's records, each a variation: square, the fighting step in the square carriage, and
 * staggered, with one foot ahead; and turning, the staggered walk that steps round where it turns on the spot;
 * and upright, the staggered walk that rises by its pace and sinks into its guard as it stops: kept low, his knees never
 * came straighter than 30 degrees; and upright-turning, the upright walk that steps round as turning does.
 */
const RECORDS: Readonly<Record<string, WalkRecord>> = deepFreeze({
  "square": { carriage: "square" },
  "staggered": { carriage: "staggered" },
  "turning": { carriage: "staggered", turns: "stepping", measured: "staggered" },
  "upright": { carriage: "staggered", upright: true, measured: "staggered" },
  "upright-turning": { carriage: "staggered", upright: true, turns: "stepping", measured: "staggered" },
});

/** The carriage the walk of `variation` as `config` sets it stands in (`CARRIAGES`): its config's, else its record's. */
const carriageOf = (config: WalkLegsConfig, variation: string): CarriageName => config.carriage ?? RECORDS[variation]!.carriage!;

/** The variation whose measurements the walk of `variation` goes by (`WalkRecord.measured`). */
const measuredAs = (variation: string): string => RECORDS[variation]!.measured ?? variation;

/**
 * How far each placement of a turn on the spot turns, rad (`WalkOptions.turnStep`), authored: the
 * empty-handed man in the guard, asked to face a quarter round standing, faces within 0.2 rad of it
 * in 1.7 s by three steps, and half round in 4.3 s by six, none falling; at 1 rad a step, a quarter
 * round took 3.0 s.
 */
const TURN_STEP = 1.6;

/**
 * The walk on balance (`balanceWalk`) of the variation `variation`: in the carriage `config` sets,
 * else its record's (`RECORDS`), stopping as that variation was measured to (`measuredStops`), on the
 * balance's own steps.
 */
const walk = (variation: string) => (body: Body, config: WalkLegsConfig) => balanceWalk(body, {
  turnStep: TURN_STEP,
  turns: RECORDS[variation]!.turns,
  carriage: carriageOf(config, variation),
  upright: RECORDS[variation]!.upright,
  stands: config.stands,
  stops: measuredStops(body.built.spec, `walk/${measuredAs(variation)}`) ?? undefined,
});

/** The walk's variations: one for each of its records, each walked by the one walk (`walk`). */
const VARIATIONS = Object.fromEntries(Object.keys(RECORDS).map((name) => [name, walk(name)]));

/**
 * **The walk** (`locomotion`): it holds the body's walk envelope (`Body.envelope`) and
 * stops as its variation was measured to (`measuredStops`).
 */
export const WALK_PART = deepFreeze<GaitPart<WalkLegsConfig>>({
  // Two footprints.
  icon: "M8 3.3a2.8 4.2 0 0 1 0 8.4a2.8 4.2 0 0 1 0-8.4ZM8 12.6a1.9 1.9 0 0 1 0 3.8a1.9 1.9 0 0 1 0-3.8Z"
    + "M16 7.8a2.8 4.2 0 0 1 0 8.4a2.8 4.2 0 0 1 0-8.4ZM16 17.1a1.9 1.9 0 0 1 0 3.8a1.9 1.9 0 0 1 0-3.8Z",
  role: "gait",
  requires: [SUPPORT_REFERENCE],
  label: "Walk",
  carriage: (config, spec) => {
    const variation = chosenVariation(spec, "walk", config);
    return variation !== undefined && Object.hasOwn(RECORDS, variation) ? carriageOf(config, variation) : null;
  },
  times: (config, spec) => {
    const variation = chosenVariation(spec, "walk", config);
    return variation !== undefined && Object.hasOwn(RECORDS, variation) ? measuredAs(variation) : null;
  },
  fields: [],
  slots: [],
  defaults: { kind: "walk" },
  // Standing, it turns on the spot (`WalkOptions.turnStep`).
  turnsStanding: () => true,
  gaits: [{ name: "square", label: "Square", legs: { kind: "walk", variation: "square" } },
    { name: "staggered", label: "Staggered", legs: { kind: "walk", variation: "staggered" } },
    { name: "turning", label: "Turning", legs: { kind: "walk", variation: "turning" } },
    { name: "upright", label: "Upright", legs: { kind: "walk", variation: "upright" } },
    { name: "upright-turning", label: "Upright, turning by steps", legs: { kind: "walk", variation: "upright-turning" } }],
  keys: { kind: true, variation: true, carriage: true, stands: true },
  ...varied({
    skill: "walk",
    label: "walk",
    variations: VARIATIONS,
    of: (body, config) => [body.built.spec, config],
    fits: [soleRefusal],
  }),
  faults: (config) => [
    ...(config.carriage === undefined || isCarriageName(config.carriage)
      ? [] : [`carriage: one of ${Object.keys(CARRIAGES).join(", ")}`]),
    ...(config.stands === undefined || config.stands === "feet" ? [] : ["stands: feet"]),
  ],
  asSkill: { group: "Travel", ends: ["standing"] },
});

declare module "../../config.ts" {
  interface GaitConfigs {
    readonly "walk": WalkLegsConfig;
  }
}
