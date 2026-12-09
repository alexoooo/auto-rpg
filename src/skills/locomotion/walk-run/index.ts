import { varied, type Varied } from "../../framework/variations.ts";
import type { Body } from "../../../control/body.ts";
import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import { STANCE_GAIT, validGaitTuning, type GaitTuning } from "../../../control/stance/stance-tuning.ts";
import { SIDES } from "../../../core/bodies/bilateral.ts";
import { dataOf } from "../../../core/data/store.ts";
import type { GaitPart } from "../../framework/locomotion-part.ts";
import type { SkillRecords } from "../../framework/records.ts";
import { soleRefusal } from "../../../control/support.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { deepFreeze } from "../../../core/state.ts";
import { runCycleSettings, validRunCycle, type RunCycleSettings } from "./walk-run/cycle-run.ts";
import { WALK_RUN, WALK_RUN_CYCLE, validWalkRun, walkRun, type WalkRunSettings } from "./walk-run/walk-run.ts";
import { learnedRun, learnedRunFaults, type LearnedRunSettings } from "./walk-run/learned-run.ts";
import { validStanceEnvelope, type StanceEnvelope } from "../../../control/stance/stance-envelope.ts";
import { measuredStops } from "../shared/stops.ts";

/** **The walk and run's settings for a body**: its physical gait and optional learned corrections. */
export interface WalkRunRecord {
  readonly walk: WalkRunSettings;
  readonly run: RunCycleSettings;
  /** The cycle used while the requested pace is below the cycle's pace or the body's speed. */
  readonly braking?: RunCycleSettings;
  /** The stance walk's stride while it walks toward or off the run; none, the motor's ordinary stance gait. */
  readonly stride?: GaitTuning;
  /** The learned corrections around this record's physical gait settings. */
  readonly learned?: LearnedRunSettings;
  /** The limits it holds; none, the run's measured envelope (`walkRunEnvelope`). */
  readonly envelope?: StanceEnvelope;
}

declare module "../../../core/data/store.ts" {
  interface DataOf {
    /** Every body's walk and run record, set for its own leg. */
    "walk-run": SkillRecords<WalkRunRecord>;
    /** Every body's authored walk and run, set for its own leg with no learned corrections (the variation `authored`). */
    "walk-run/authored": SkillRecords<WalkRunRecord>;
  }
}

/**
 * **The walk and run's config**: an experiment's research `tuning` of the stride, walk, run,
 * braking, envelope and learned settings, which a link does not carry; with `steered`, its
 * learned corrections' actor in learning mode, its trainer answering it (`learnedRun`); and with
 * `alone`, none of its learned settings: its authored walk and run alone, by their own entry and trim.
 */
interface WalkRunConfig extends Varied {
  readonly kind: "walk-run";
  readonly tuning?: { readonly walk?: Partial<WalkRunSettings>; readonly run?: Partial<RunCycleSettings>; readonly braking?: Partial<RunCycleSettings>; readonly stride?: Partial<GaitTuning>;
    readonly learned?: LearnedRunSettings; readonly envelope?: StanceEnvelope; readonly steered?: true; readonly alone?: true };
}

/** The settings `config`'s research tuning sets over `base`, whether its actor is steered by a trainer, and whether it runs alone, with none. */
const tunedOver = (base: WalkRunRecord, config: WalkRunConfig): WalkRunRecord & { readonly braking: RunCycleSettings; readonly steered: boolean; readonly alone: boolean } => {
  const run = runCycleSettings(config.tuning?.run, base.run);
  const stride = config.tuning?.stride ? { ...(base.stride ?? STANCE_GAIT), ...config.tuning.stride } : base.stride;
  const learned = config.tuning?.learned ?? base.learned;
  const envelope = config.tuning?.envelope ?? base.envelope;
  return { walk: { ...base.walk, ...config.tuning?.walk }, run,
    braking: runCycleSettings(config.tuning?.braking, base.braking ?? run), ...(stride ? { stride } : {}),
    ...(learned ? { learned } : {}), ...(envelope ? { envelope } : {}), steered: config.tuning?.steered === true, alone: config.tuning?.alone === true };
};

/** The defaults every body takes scaled to its leg (`scaledGait`) where it has no record of its own. */
const DEFAULTS: WalkRunRecord = deepFreeze({ walk: WALK_RUN, run: WALK_RUN_CYCLE });

/** The named anatomical channels consumed by the cycle and its arm swing. */
function walkRunRefusal(spec: BodySpec): string | null {
  const soles = soleRefusal(spec);
  if (soles) return soles;
  for (const side of SIDES) for (const [joint, motions] of [
    ["hip", ["flexion", "abduction", "internal rotation"]], ["knee", ["flexion"]],
    ["ankle", ["dorsiflexion", "inversion"]], ["shoulder", ["flexion", "abduction"]], ["elbow", ["flexion"]],
  ] as const) {
    const found = spec.joints.find(one => one.name === joint + "." + side);
    if (!found || motions.some(motion => !found.dofs.some(dof => dof.positive === motion)))
      return "the walk and run needs its bilateral hip, knee, ankle, shoulder and elbow channels";
  }
  return null;
}

/** The record each variation reads: the authored run its own, the others the walk and run's. */
const RECORDS = { "walk-run": "walk-run", "quick-start": "walk-run", authored: "walk-run/authored" } as const;

/**
 * The walk and run of the variation `variation` as `config` and its body's record of it set it
 * (`RECORDS`), `steps` laid over the stride its walk steps by, stopping as that variation was
 * measured to (`measuredStops`).
 */
function made(body: Body, config: WalkRunConfig, variation: keyof typeof RECORDS, steps: Partial<GaitTuning>, onItsWay = false) {
  const { walk, run, braking, stride, learned, envelope, steered, alone } = tunedOver(dataOf(RECORDS[variation])[body.built.spec.model]?.settings ?? DEFAULTS, config);
  // Alone, none of the learned settings: the entry and trim set with the actor are its, the authored run's its own.
  const actor = alone ? undefined : learned;
  const motion = walkRun(body, walk, run, { braking, stride, steps, envelope, entry: actor?.entry, trim: actor?.trim, onItsWay,
    stops: measuredStops(body.built.spec, `walk-run/${variation}`) });
  // Steered with no learned corrections, or alone, there is no actor: the gait runs as it is, and a trainer finds no learner in it.
  return actor ? learnedRun(body, motion, actor, run.settle, { steered }) : motion;
}

/**
 * How `its-way` holds its arms and leans running and braking, over its record's: its arms swung
 * against the legs as a runner's, about half a radian either way at the man's run (`armSwing`; past
 * a gain of 1.6 the shoulders' lag holds them there), and the elbows at 1.2 rad, the hands swinging
 * past the hips: asked 2, the elbows held 1.66 and the hands rode at the chin, a guard to a looker,
 * and the man ran 3.6 to 3.8 m/s where with them lower he runs 4; at the record's (the man's 0.53
 * and 1.55) the shoulders swing a fifth of a radian and the elbows sag to 1 rad, forearms out
 * ahead. And it leans into the run as a runner does, the pelvis 0.6 rad forward, not 0.34, taken
 * back 0.4 rad per m/s it goes past its pace, up to 0.3: upright, 4 s after an order to run at 4
 * m/s from rest it ran 3.3, where leaning it runs 4.2 to 4.5, then holds 4.3 to 4.4. Braking takes
 * the arms alone (`ITS_WAY_ARMS`): leant so, a brake from 4.3 m/s fell 1.7 to 2.6 s after the order
 * to stop, in each of the run cell's trials traced.
 */
const ITS_WAY_ARMS = deepFreeze({ arms: 2.4, elbow: 1.2 }), ITS_WAY_RUN = deepFreeze({ ...ITS_WAY_ARMS, lean: 0.6, leanGain: 0.4, leanMost: 0.3 });

/** `config` with `ITS_WAY_RUN` laid under its own research tuning of the run, and `ITS_WAY_ARMS` under the braking's. */
const armed = (config: WalkRunConfig): WalkRunConfig => ({ ...config, tuning: { ...config.tuning,
  run: { ...ITS_WAY_RUN, ...config.tuning?.run }, braking: { ...ITS_WAY_ARMS, ...config.tuning?.braking } } });

/**
 * The walk and run's variations: the walk and run; its quick start, the walk beneath it setting
 * off by steps that fall to start (`GaitTuning.fallsToStart`), as the stance walk's quick start
 * does; the authored run, by its own record with no learned corrections: what code alone runs; and
 * `its-way`, the walk and run entering its run only asked a way it runs on (`walkRun`'s
 * `onItsWay`), its arms swung and body leant as a runner's (`ITS_WAY_RUN`), by the walk and run's
 * record and stopping as it was measured to.
 */
const VARIATIONS = {
  "walk-run": (body: Body, config: WalkRunConfig) => made(body, config, "walk-run", {}),
  "quick-start": (body: Body, config: WalkRunConfig) => made(body, config, "quick-start", { fallsToStart: true }),
  authored: (body: Body, config: WalkRunConfig) => made(body, config, "authored", {}),
  "its-way": (body: Body, config: WalkRunConfig) => made(body, armed(config), "walk-run", {}, true),
};

/**
 * **The walk and run** (`walkRun`): its settings its body's record (`assets/skills/locomotion/walk-run/walk-run.json`,
 * `dataOf("walk-run")`), else the defaults (`WALK_RUN`, `WALK_RUN_CYCLE`) scaled to its leg, a
 * research `tuning` over either, with the record's learned corrections (`learnedRun`) where it
 * has them, their actor steered by a trainer where the tuning says `steered`, and none where it
 * says `alone`. It holds its run's envelope (`walkRunEnvelope`, or the record's) and stops
 * as its variation was measured to (`measuredStops`, `walkRun`).
 */
export const WALK_RUN_PART = deepFreeze<GaitPart<WalkRunConfig>>({
  // Two footprints, with the marks of their speed behind them.
  icon: "M12 3.3a2.8 4.2 0 0 1 0 8.4a2.8 4.2 0 0 1 0-8.4ZM12 12.6a1.9 1.9 0 0 1 0 3.8a1.9 1.9 0 0 1 0-3.8ZM19 7.8a2.8 4.2 0 0 1 0 8.4a2.8 4.2 0 0 1 0-8.4ZM19 17.1a1.9 1.9 0 0 1 0 3.8a1.9 1.9 0 0 1 0-3.8ZM2 6h5v1.5H2ZM1 11.3h5v1.5H1ZM2 16.6h5v1.5H2Z",
  role: "gait", requires: [SUPPORT_REFERENCE], label: "Walk and run", travels: true, fields: [], slots: [], defaults: { kind: "walk-run" },
  // The quick start first: of two gaits priced alike, the first listed is walked; the authored run after the run.
  gaits: [{ name: "quick-run", label: "Quick-start run", legs: { kind: "walk-run", variation: "quick-start" } }, { name: "run", label: "Run", legs: { kind: "walk-run" } },
    { name: "authored-run", label: "Authored run", legs: { kind: "walk-run", variation: "authored" } }],
  keys: { kind: true, variation: true, tuning: true },
  tuning: ["walk", "run", "braking", "stride", "learned", "envelope", "steered", "alone"],
  ...varied({ skill: "walk-run", label: "walk and run", variations: VARIATIONS, of: (body, config) => [body.built.spec, config], fits: [walkRunRefusal] }),
  faults: (config) => {
    if (config.tuning !== undefined && (!config.tuning || typeof config.tuning !== "object" || Array.isArray(config.tuning))) return ["invalid walk and run tuning"];
    if (config.tuning && Object.entries(config.tuning).some(([key, value]) => key === "steered" || key === "alone" ? value !== true : !value || typeof value !== "object" || Array.isArray(value))) return ["invalid walk and run tuning"];
    const { walk, run, braking, stride, learned, envelope } = tunedOver(DEFAULTS, config);
    return [
      ...learned === undefined ? [] : learnedRunFaults(learned),
      ...(envelope === undefined || validStanceEnvelope(envelope) ? [] : ["invalid travel envelope"]),
      ...(stride === undefined || validGaitTuning(stride) ? [] : ["invalid travel stride settings"]),
      ...validRunCycle(braking) ? [] : ["a braking cycle needs the run cycle's complete valid settings"],
      ...validWalkRun(walk) ? [] : ["a walk and run's walk gives only the walk's settings, each finite, its run, turns and leg positive, timed to its haste to the power 0, 1/2 or 1"],
      ...validRunCycle(run) ? [] : ["a walk and run's run gives only the run's settings, each finite, its times and the cycle's positive and its shares of strength within (0, 1]"],
    ];
  },
  reads: (config) => [RECORDS[(config.variation ?? "walk-run") as keyof typeof RECORDS] ?? "walk-run"],
  asSkill: { group: "Travel", ends: ["standing"] },
});

declare module "../../config.ts" {
  interface GaitConfigs {
    readonly "walk-run": WalkRunConfig;
  }
}
