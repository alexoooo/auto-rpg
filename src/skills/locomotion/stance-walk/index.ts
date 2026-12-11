import { varied, type Varied } from "../../framework/variations.ts";
import type { Body } from "../../../control/body.ts";
import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import { soleRefusal } from "../../../control/support.ts";
import type { GaitPart } from "../../framework/locomotion-part.ts";
import { deepFreeze } from "../../../core/state.ts";
import { STAGGERED, validCarriage, type Carriage } from "../shared/locomotion.ts";
import { stanceWalk } from "../shared/stance-walk.ts";
import { measuredStops } from "../shared/stops.ts";
import { STANCE_GAIT, type GaitTuning } from "../../../control/stance/stance-tuning.ts";

/** **The walk** within the body's stance envelope (`locomotion`). */
interface StanceWalkConfig extends Varied {
  readonly kind: "stance-walk";
  /** The carriage it holds until a legs goal names another (`Carriage`); the square stance where none. */
  readonly carriage?: Carriage;
}

/**
 * The quick start's steps: the stance's own (`STANCE_GAIT`), a walk from a stand falling the way it
 * goes before its first lift (`GaitTuning.fallsToStart`), so that its first step goes that way.
 */
const QUICK_START_STEPS: GaitTuning = deepFreeze({ ...STANCE_GAIT, fallsToStart: true });

/**
 * How far each placement of a turn on the spot turns, rad (`WalkOptions.turnStep`), authored: the
 * empty-handed man in the guard, asked to face a quarter round standing, faces within 0.2 rad of it
 * in 1.7 s by three steps, and half round in 4.3 s by six, none falling; at 1 rad a step, a quarter
 * round took 3.0 s.
 */
const TURN_STEP = 1.6;

/**
 * The walk in the stance (`stanceWalk`) of the variation `variation` as `config` sets it, by the
 * stance's own steps or by `steps`, stopping as that variation was measured to (`measuredStops`).
 */
const walk = (body: Body, config: StanceWalkConfig, variation: string, steps?: GaitTuning) =>
  stanceWalk(body, {
    turnStep: TURN_STEP,
    carriage: config.carriage,
    stops: measuredStops(body.built.spec, `stance-walk/${variation}`) ?? undefined,
  }, steps);

/**
 * Walk in the stance's variations: the walk in the stance, by the steps the stance has; the walk
 * held in the staggered carriage (`STAGGERED`) where its config names none; and the quick start,
 * the walk by steps that fall to start (`QUICK_START_STEPS`), which it asks of the stance with each
 * goal, so a stance tuned to other steps walks the quick start's under it.
 */
const VARIATIONS = {
  "stance-walk": (body: Body, config: StanceWalkConfig) => walk(body, config, "stance-walk"),
  "staggered": (body: Body, config: StanceWalkConfig) => walk(body, { ...config, carriage: config.carriage ?? STAGGERED }, "staggered"),
  "quick-start": (body: Body, config: StanceWalkConfig) => walk(body, config, "quick-start", QUICK_START_STEPS),
};

/**
 * **Walk in the stance** (`locomotion`): it holds the body's stance envelope (`Body.envelope`) and
 * stops as its variation was measured to (`measuredStops`).
 */
export const STANCE_WALK_PART = deepFreeze<GaitPart<StanceWalkConfig>>({
  // Two footprints.
  icon: "M8 3.3a2.8 4.2 0 0 1 0 8.4a2.8 4.2 0 0 1 0-8.4ZM8 12.6a1.9 1.9 0 0 1 0 3.8a1.9 1.9 0 0 1 0-3.8Z"
    + "M16 7.8a2.8 4.2 0 0 1 0 8.4a2.8 4.2 0 0 1 0-8.4ZM16 17.1a1.9 1.9 0 0 1 0 3.8a1.9 1.9 0 0 1 0-3.8Z",
  role: "gait",
  requires: [SUPPORT_REFERENCE],
  label: "Walk in the stance",
  travels: true,
  fields: [],
  slots: [],
  defaults: { kind: "stance-walk" },
  // Standing, it turns on the spot (`WalkOptions.turnStep`).
  turnsStanding: () => true,
  // Braced, the fighting step; staggered, that walk in the staggered carriage; the quick start, that
  // walk falling to start.
  gaits: [{ name: "braced", label: "Braced", legs: { kind: "stance-walk", variation: "stance-walk" } },
    { name: "quick-start", label: "Quick start", legs: { kind: "stance-walk", variation: "quick-start" } },
    { name: "staggered", label: "Staggered", legs: { kind: "stance-walk", variation: "staggered" } }],
  keys: { kind: true, variation: true, carriage: true },
  ...varied({
    skill: "stance-walk",
    label: "walk in the stance",
    variations: VARIATIONS,
    of: (body, config) => [body.built.spec, config],
    fits: [soleRefusal],
  }),
  faults: (config) => [
    ...(config.carriage === undefined || validCarriage(config.carriage)
      ? [] : ["a carriage needs a positive width or none, and a finite stagger and lowering"]),
  ],
  asSkill: { group: "Travel", ends: ["standing"] },
});

declare module "../../config.ts" {
  interface GaitConfigs {
    readonly "stance-walk": StanceWalkConfig;
  }
}
