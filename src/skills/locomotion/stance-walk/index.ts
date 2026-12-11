import { varied, type Varied } from "../../framework/variations.ts";
import type { Body } from "../../../control/body.ts";
import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import { soleRefusal } from "../../../control/support.ts";
import type { GaitPart } from "../../framework/locomotion-part.ts";
import { deepFreeze } from "../../../core/state.ts";
import { si, sourced } from "../../../core/quantity.ts";
import {
  STAGGERED, validCarriage, validTurnLimit, validTurnStartup, validTurnStep, type Carriage, type TurnStartup,
} from "../shared/locomotion.ts";
import { stanceWalk } from "../shared/stance-walk.ts";
import { measuredStops } from "../shared/stops.ts";
import { STANCE_GAIT, type GaitTuning } from "../../../control/stance/stance-tuning.ts";

/** **The walk** within the body's stance envelope (`locomotion`). */
interface StanceWalkConfig extends Varied {
  readonly kind: "stance-walk";
  readonly tuning?: {
    /** A heading-speed ceiling, rad/s: it only lowers the envelope's turn, never raises it. */
    readonly turnLimit?: number;
    /** A brief heading-speed ceiling while setting off (`TurnStartup`). */
    readonly turnStartup?: TurnStartup;
    /** How far a step of a turn on the spot turns, rad (`WalkOptions.turnStep`); none, `TURN_STEP`. */
    readonly turnStep?: number;
  };
  /** The carriage it holds until a legs goal names another (`Carriage`); the square stance where none. */
  readonly carriage?: Carriage;
}

/**
 * The footwork's steps: the stance's own (`STANCE_GAIT`), a walk started with the foot whose first
 * landing is the further its way (`GaitTuning.startsToward`), so that a step to a side goes
 * the walk's way from its first lift.
 */
const FOOTWORK_STEPS: GaitTuning = deepFreeze({ ...STANCE_GAIT, startsToward: true });

/**
 * The quick start's steps: the stance's own (`STANCE_GAIT`), a walk from a stand falling the way it
 * goes before its first lift (`GaitTuning.fallsToStart`), so that its first step goes that way.
 */
const QUICK_START_STEPS: GaitTuning = deepFreeze({ ...STANCE_GAIT, fallsToStart: true });

/**
 * The strides' steps: the quick start's (`QUICK_START_STEPS`), lengthened as a person's are
 * (`GaitTuning.stepLength`) as soon as the body goes within 0.15 m/s of the walk asked
 * (`steadyAfter` 0, `steadyWithin`): a stance walk in range is footwork, short quick steps, and
 * once it travels steadily it takes a person's stride. Held to 0.75 s at that pace, its steps read
 * 0.41 s from landing to landing on its look's steady travel, under a person's 0.45 to 0.85; from
 * the tick it goes at the pace, 0.44, its cell's value 0.06 worse; lengthened whenever a walk is
 * asked, 0.45, its cell's value 0.21 worse, more of its walks still moving at their trials' ends
 * (14 of 32 against 11). Each swing takes 0.7 s at most (`swingMost`), so a slow walk's step is a
 * person's length (0.36 m at 0.5 m/s, swung in 0.64 s): held to 0.45 s, it was 0.27 m, and a look
 * read the walk as small lifts in place under the hips. With the leg's own swing as the longest
 * (0.65 to 0.77 s), before the steady gate held the long steps to their pace, a walk asked 0.5 m/s
 * ahead ran to 1.7 and fell. The long steps vault over the bearing leg as a person's do (`vaults`):
 * their reach is read with the hips fallen as the foot lands, so a step is bounded by the hip's
 * range, not by crouching. Each foot is lifted 0.1 m at the swing's middle (`lift`), clear as a
 * person's: lifted the stance's 0.05, a look read the steps as a shuffle with both feet on the
 * ground; at 0.1 the swing's knee bends to 76 to 85 degrees, and none of 16 walks (eight ways at
 * 0.5 and 1 m/s) fell.
 */
const STRIDES_STEPS: GaitTuning = deepFreeze({ ...QUICK_START_STEPS, lift: 0.1, stepLength: 1.2, steadyAfter: 0, steadyWithin: 0.15,
  swingMost: 0.7, vaults: true });

/**
 * How far the strides' arms swing against their legs while their steps are a person's
 * (`armSwing`'s gain, rad of each shoulder's flexion a metre the other sole leads its own, halved):
 * at a person's step at 1 m/s, about 0.6 m, each arm swings about 0.3 rad either way, a person's
 * walk's; while the steps are short, the guard holds them.
 */
const STRIDES_ARMS = 1;

/**
 * **The knee a fighter's guard stands on**, rad of flexion: the boxer's rear knee in the ready
 * position a straight punch starts from, 164 degrees included (`cheraghi-2014`). Of the guards
 * measured, the nearest ours: a striker's staggered stance before a punch, in 3D, its angle read
 * as the same paper's elbow in guard is. A karateka's starting knee, 13 to 22 degrees, names no leg
 * and no convention; a taekwondo kicker's 30 is at the kick's onset, not the guard.
 */
const GUARD_KNEE = Math.PI - si(sourced(164, "deg", "cheraghi-2014", "table 4, the knee's onset angle")).value;

/**
 * **The strides' carriage** (`Carriage`): the staggered carriage's feet (`STAGGERED`) on the knees a
 * fighter's guard stands on (`GUARD_KNEE`): the man's centre 3.2 cm low on his legs. The staggered
 * carriage's 0.1 m bends his knees past 50 degrees, deeper than a striker's measured guard, as the
 * lookers read it ("crouch too deep"); it keeps that, the stance a Mind's measured gait stances
 * (`GAIT_STANCES`) were read in.
 */
const STRIDES_CARRIAGE: Carriage = deepFreeze({ ...STAGGERED, lower: { knee: GUARD_KNEE } });

/**
 * How far each placement of a turn on the spot turns, rad (`WalkOptions.turnStep`), authored: the
 * empty-handed man in the guard, asked to face a quarter round standing, faces within 0.2 rad of it
 * in 1.7 s by three steps, and half round in 4.3 s by six, none falling; at 1 rad a step, a quarter
 * round took 3.0 s.
 */
const TURN_STEP = 1.6;

/**
 * The walk in the stance (`stanceWalk`) of the variation `variation` as `config` sets it, by the
 * stance's own steps or by `steps`, its arms swung by `arms` while those are a person's, stopping as
 * that variation was measured to (`measuredStops`).
 */
const walk = (body: Body, config: StanceWalkConfig, variation: string, steps?: GaitTuning, arms?: number) =>
  stanceWalk(body, {
    turnLimit: config.tuning?.turnLimit,
    turnStartup: config.tuning?.turnStartup,
    turnStep: config.tuning?.turnStep ?? TURN_STEP,
    carriage: config.carriage,
    stops: measuredStops(body.built.spec, `stance-walk/${variation}`) ?? undefined,
    ...(arms === undefined ? {} : { arms }),
  }, steps);

/**
 * Walk in the stance's variations: the walk in the stance, by the steps the stance has; the
 * footwork, a fight's short steps (`FOOTWORK_STEPS`), which it asks of the stance with each goal,
 * so a stance tuned to other steps walks the footwork's under it; the walk held in the
 * staggered carriage (`STAGGERED`) where its config names none; and the quick start, the walk
 * by steps that fall to start (`QUICK_START_STEPS`); and the strides, the man's fighting walk,
 * the quick start's steps in its own carriage (`STRIDES_CARRIAGE`), with a full stride once the walk is steady
 * (`STRIDES_STEPS`) and the arms swinging with it (`STRIDES_ARMS`), developed toward a person's.
 */
const VARIATIONS = {
  "stance-walk": (body: Body, config: StanceWalkConfig) => walk(body, config, "stance-walk"),
  "footwork": (body: Body, config: StanceWalkConfig) => walk(body, config, "footwork", FOOTWORK_STEPS),
  "staggered": (body: Body, config: StanceWalkConfig) => walk(body, { ...config, carriage: config.carriage ?? STAGGERED }, "staggered"),
  "quick-start": (body: Body, config: StanceWalkConfig) => walk(body, config, "quick-start", QUICK_START_STEPS),
  strides: (body: Body, config: StanceWalkConfig) =>
    walk(body, { ...config, carriage: config.carriage ?? STRIDES_CARRIAGE }, "strides", STRIDES_STEPS, STRIDES_ARMS),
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
  // Braced, the fighting step; the footwork, that walk started with the other foot; staggered, that
  // walk in the staggered carriage; the quick start, that walk falling to start.
  gaits: [{ name: "braced", label: "Braced", legs: { kind: "stance-walk", variation: "stance-walk" } },
    { name: "quick-start", label: "Quick start", legs: { kind: "stance-walk", variation: "quick-start" } },
    { name: "footwork", label: "Footwork", legs: { kind: "stance-walk", variation: "footwork" } },
    { name: "staggered", label: "Staggered", legs: { kind: "stance-walk", variation: "staggered" } },
    { name: "strides", label: "Strides", legs: { kind: "stance-walk", variation: "strides" } }],
  keys: { kind: true, variation: true, tuning: true, carriage: true },
  tuning: ["turnLimit", "turnStartup", "turnStep"],
  ...varied({
    skill: "stance-walk",
    label: "walk in the stance",
    variations: VARIATIONS,
    of: (body, config) => [body.built.spec, config],
    fits: [soleRefusal],
  }),
  faults: (config) => [
    ...(validTurnLimit(config.tuning?.turnLimit) ? [] : ["locomotion turn limit must be finite and positive"]),
    ...(validTurnStartup(config.tuning?.turnStartup) ? [] : ["invalid combat turn startup settings"]),
    ...(validTurnStep(config.tuning?.turnStep) ? [] : ["a turn on the spot's step must be finite and positive"]),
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
