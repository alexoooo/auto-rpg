import { varied, type Varied } from "../../framework/variations.ts";
import type { Body } from "../../../control/body.ts";
import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import { soleRefusal } from "../../../control/support.ts";
import type { GaitPart } from "../../framework/locomotion-part.ts";
import { deepFreeze } from "../../../core/state.ts";
import { STAGGERED, validCarriage, type Carriage } from "../shared/locomotion.ts";
import { balanceWalk } from "../shared/walk.ts";
import { measuredStops } from "../shared/stops.ts";
import { BALANCE_STEP, type StepTuning } from "../../../control/balance/tuning.ts";

/** **The walk** within the body's walk envelope (`locomotion`). */
interface WalkLegsConfig extends Varied {
  readonly kind: "walk";
  /** The carriage it holds until a legs goal names another (`Carriage`); the square carriage where none. */
  readonly carriage?: Carriage;
}

/**
 * The quick start's steps: the balance's own (`BALANCE_STEP`), a walk from a stand falling the way it
 * goes before its first lift (`StepTuning.fallsToStart`), so that its first step goes that way.
 */
const QUICK_START_STEPS: StepTuning = deepFreeze({ ...BALANCE_STEP, fallsToStart: true });

/**
 * How far each placement of a turn on the spot turns, rad (`WalkOptions.turnStep`), authored: the
 * empty-handed man in the guard, asked to face a quarter round standing, faces within 0.2 rad of it
 * in 1.7 s by three steps, and half round in 4.3 s by six, none falling; at 1 rad a step, a quarter
 * round took 3.0 s.
 */
const TURN_STEP = 1.6;

/**
 * The walk on balance (`balanceWalk`) of the variation `variation` as `config` sets it, by
 * balance's own steps or by `steps`, stopping as that variation was measured to (`measuredStops`).
 */
const walk = (body: Body, config: WalkLegsConfig, variation: string, steps?: StepTuning) =>
  balanceWalk(body, {
    turnStep: TURN_STEP,
    carriage: config.carriage,
    stops: measuredStops(body.built.spec, `walk/${variation}`) ?? undefined,
  }, steps);

/**
 * The walk's variations: square, by the steps balance has; staggered, that walk held in the
 * staggered carriage (`STAGGERED`) where its config names none; and the quick start, the walk by
 * steps that fall to start (`QUICK_START_STEPS`), which it asks of balance with each goal, so
 * balance tuned to other steps walks the quick start's under it.
 */
const VARIATIONS = {
  "square": (body: Body, config: WalkLegsConfig) => walk(body, config, "square"),
  "staggered": (body: Body, config: WalkLegsConfig) => walk(body, { ...config, carriage: config.carriage ?? STAGGERED }, "staggered"),
  "quick-start": (body: Body, config: WalkLegsConfig) => walk(body, config, "quick-start", QUICK_START_STEPS),
};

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
  travels: true,
  fields: [],
  slots: [],
  defaults: { kind: "walk" },
  // Standing, it turns on the spot (`WalkOptions.turnStep`).
  turnsStanding: () => true,
  // Square, the fighting step; staggered, that walk in the staggered carriage; the quick start, that
  // walk falling to start.
  gaits: [{ name: "square", label: "Square", legs: { kind: "walk", variation: "square" } },
    { name: "quick-start", label: "Quick start", legs: { kind: "walk", variation: "quick-start" } },
    { name: "staggered", label: "Staggered", legs: { kind: "walk", variation: "staggered" } }],
  keys: { kind: true, variation: true, carriage: true },
  ...varied({
    skill: "walk",
    label: "walk",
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
    readonly "walk": WalkLegsConfig;
  }
}
