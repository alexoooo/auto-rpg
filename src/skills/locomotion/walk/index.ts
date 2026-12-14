import { chosenVariation, varied, type Varied } from "../../framework/variations.ts";
import type { Body } from "../../../control/body.ts";
import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import { soleRefusal } from "../../../control/support.ts";
import type { GaitPart } from "../../framework/locomotion-part.ts";
import { deepFreeze } from "../../../core/state.ts";
import { CARRIAGES, isCarriageName, type CarriageName } from "../shared/locomotion.ts";
import { balanceWalk } from "../shared/walk.ts";
import { measuredStops } from "../shared/measured.ts";
import { BALANCE_STEP, type StepTuning } from "../../../control/balance/tuning.ts";

/** **The walk** within the body's walk envelope (`locomotion`). */
interface WalkLegsConfig extends Varied {
  readonly kind: "walk";
  /** The carriage it holds where a legs goal names none (`CARRIAGES`); its record's where none. */
  readonly carriage?: CarriageName;
  /**
   * Whether a walk from a stand falls the way it goes before its first lift, so that its first step
   * goes that way (`StepTuning.fallsToStart`); its record's where none says, else not.
   */
  readonly leans?: boolean;
}

/** **A record of the walk**: the settings one of its variations walks by where its config names none. */
type WalkRecord = Pick<WalkLegsConfig, "carriage" | "leans">;

/**
 * The walk's records, each a variation: square, the fighting step in the square carriage;
 * upright, the quick start in the upright carriage; staggered, that walk in the staggered
 * carriage; and the quick start, square leaning to start.
 */
const RECORDS: Readonly<Record<string, WalkRecord>> = deepFreeze({
  "square": { carriage: "square" },
  "upright": { carriage: "upright", leans: true },
  "staggered": { carriage: "staggered" },
  "quick-start": { carriage: "square", leans: true },
});

/** The carriage the walk of `variation` as `config` sets it stands in (`CARRIAGES`): its config's, else its record's. */
const carriageOf = (config: WalkLegsConfig, variation: string): CarriageName => config.carriage ?? RECORDS[variation]!.carriage!;

/** The steps of a walk that leans to start: the balance's own (`BALANCE_STEP`), falling to start. */
const LEANING_STEPS: StepTuning = deepFreeze({ ...BALANCE_STEP, fallsToStart: true });

/**
 * How far each placement of a turn on the spot turns, rad (`WalkOptions.turnStep`), authored: the
 * empty-handed man in the guard, asked to face a quarter round standing, faces within 0.2 rad of it
 * in 1.7 s by three steps, and half round in 4.3 s by six, none falling; at 1 rad a step, a quarter
 * round took 3.0 s.
 */
const TURN_STEP = 1.6;

/**
 * The walk on balance (`balanceWalk`) of the variation `variation`: in the carriage and leaning as
 * `config` sets, else as its record does (`RECORDS`), stopping as that variation was measured to
 * (`measuredStops`). One that leans asks its steps (`LEANING_STEPS`) of balance with each goal, so
 * balance tuned to other steps walks them under it; one that does not walks by the balance's own.
 */
const walk = (variation: string) => (body: Body, config: WalkLegsConfig) => {
  const record = RECORDS[variation]!;
  return balanceWalk(body, {
    turnStep: TURN_STEP,
    carriage: carriageOf(config, variation),
    stops: measuredStops(body.built.spec, `walk/${variation}`) ?? undefined,
  }, config.leans ?? record.leans ? LEANING_STEPS : undefined);
};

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
  fields: [],
  slots: [],
  defaults: { kind: "walk" },
  // Standing, it turns on the spot (`WalkOptions.turnStep`).
  turnsStanding: () => true,
  // Square, the fighting step; upright, the quick start stood taller; staggered, that walk in the
  // staggered carriage; the quick start, that walk falling to start.
  gaits: [{ name: "square", label: "Square", legs: { kind: "walk", variation: "square" } },
    { name: "upright", label: "Upright", legs: { kind: "walk", variation: "upright" } },
    { name: "quick-start", label: "Quick start", legs: { kind: "walk", variation: "quick-start" } },
    { name: "staggered", label: "Staggered", legs: { kind: "walk", variation: "staggered" } }],
  keys: { kind: true, variation: true, carriage: true, leans: true },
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
    ...(config.leans === undefined || typeof config.leans === "boolean" ? [] : ["leans: true or false"]),
  ],
  asSkill: { group: "Travel", ends: ["standing"] },
});

declare module "../../config.ts" {
  interface GaitConfigs {
    readonly "walk": WalkLegsConfig;
  }
}
