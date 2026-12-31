import { varied, type Varied } from "../../framework/variations.ts";
import type { Body } from "../../../control/body.ts";
import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import { BALANCE_STEP, validStepTuning, type StepTuning } from "../../../control/balance/tuning.ts";
import { SIDES } from "../../../core/bodies/bilateral.ts";
import { dataOf } from "../../../core/data/store.ts";
import type { GaitPart } from "../../framework/locomotion-part.ts";
import type { SkillRecords } from "../../framework/records.ts";
import { soleRefusal } from "../../../control/support.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { sourced, type Quantity } from "../../../core/quantity.ts";
import { deepFreeze } from "../../../core/state.ts";
import { runCycleSettings, validRunCycle, type RunCycleSettings, type RunTrim } from "./run/cycle-run.ts";
import { RUN_SETTINGS, RUN_CYCLE, validRun, runMotion, type RunSettings } from "./run/run.ts";
import { learnedRun, learnedRunFaults, type LearnedRunSettings } from "./run/learned-run.ts";
import { validWalkEnvelope, type WalkEnvelope } from "../../../control/balance/walk-envelope.ts";

/** **The walk and run's settings for a body**: its physical gait and optional learned corrections. */
interface RunRecord {
  readonly walk: RunSettings;
  readonly run: RunCycleSettings;
  /** The cycle used while the requested pace is below the cycle's pace or the body's speed. */
  readonly braking?: RunCycleSettings;
  /** The balance walk's stride while it walks toward or off the run; none, the motor's ordinary balance gait. */
  readonly stride?: StepTuning;
  /** The learned corrections around this record's physical gait settings. */
  readonly learned?: LearnedRunSettings;
  /** How its run takes over from its walk with no learned actor to set it (`runMotion`'s `entry`); none, as a step lands. */
  readonly entry?: "landing" | "first-lift";
  /** When its run's speed-error trim integrates with no learned actor to set it (`runCycle`'s `trim`); none, continuously. */
  readonly trim?: RunTrim;
  /** The limits it holds; none, the run's measured envelope (`runEnvelope`). */
  readonly envelope?: WalkEnvelope;
}

declare module "../../../core/data/store.ts" {
  interface DataOf {
    /** Every body's walk and run record, set for its own leg. */
    "run": SkillRecords<RunRecord>;
  }
}

/**
 * **The walk and run's config**: an experiment's research `tuning` of the stride, walk, run,
 * braking, envelope and learned settings, which a link does not carry; with `steered`, its
 * learned corrections' actor in learning mode, its trainer answering it (`learnedRun`); and with
 * `alone`, none of its learned settings: its authored walk and run alone, by their own entry and trim.
 */
interface RunConfig extends Varied {
  readonly kind: "run";
  readonly tuning?: {
    readonly walk?: Partial<RunSettings>;
    readonly run?: Partial<RunCycleSettings>;
    readonly braking?: Partial<RunCycleSettings>;
    readonly stride?: Partial<StepTuning>;
    readonly learned?: LearnedRunSettings;
    readonly envelope?: WalkEnvelope;
    readonly steered?: true;
    readonly alone?: true;
  };
}

/**
 * The settings `config`'s research tuning sets over `base`, whether its actor is steered by a
 * trainer, and whether it runs alone, with none.
 */
const tunedOver = (
  base: RunRecord,
  config: RunConfig,
): RunRecord & { readonly braking: RunCycleSettings; readonly steered: boolean; readonly alone: boolean } => {
  const run = runCycleSettings(config.tuning?.run, base.run);
  const stride = config.tuning?.stride ? { ...(base.stride ?? BALANCE_STEP), ...config.tuning.stride } : base.stride;
  const learned = config.tuning?.learned ?? base.learned;
  const envelope = config.tuning?.envelope ?? base.envelope;
  return {
    walk: { ...base.walk, ...config.tuning?.walk },
    run,
    braking: runCycleSettings(config.tuning?.braking, base.braking ?? run),
    ...(stride ? { stride } : {}),
    ...(learned ? { learned } : {}),
    ...(envelope ? { envelope } : {}),
    ...(base.entry ? { entry: base.entry } : {}),
    ...(base.trim ? { trim: base.trim } : {}),
    steered: config.tuning?.steered === true,
    alone: config.tuning?.alone === true,
  };
};

/** The defaults every body takes scaled to its leg (`scaledGait`) where it has no record of its own. */
const DEFAULTS: RunRecord = deepFreeze({ walk: RUN_SETTINGS, run: RUN_CYCLE });

/** The named anatomical channels consumed by the cycle and its arm swing. */
function runRefusal(spec: BodySpec): string | null {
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

/**
 * The walk and run as `config` and its body's record (`dataOf("run")`) set it, its walk carrying it the whole way where `walks`,
 * beginning and ending by the stride `slow` where given, the way it goes `evened` and its pace no faster than `top` (`runMotion`).
 */
function made(
  body: Body,
  config: RunConfig,
  { walks = false, slow, evened, top }: {
    readonly walks?: boolean;
    readonly slow?: StepTuning;
    readonly evened?: number;
    readonly top?: Quantity<number>;
  } = {},
) {
  const recorded = dataOf("run")[body.built.spec.model]?.settings;
  const { walk, run, braking, stride, learned, envelope, steered, alone, entry, trim } = tunedOver(recorded ?? DEFAULTS, config);
  // Alone, none of the learned settings: the entry and trim set with the actor are its, the
  // authored run's its own (its record's `entry`).
  const actor = alone ? undefined : learned;
  const motion = runMotion(body, walk, run, {
    braking, stride, envelope, entry: actor?.entry ?? entry, trim: actor?.trim ?? trim, walks, evened, top, ...(slow ? { slow } : {}),
  });
  // Steered with no learned corrections, or alone, there is no actor: the gait runs as it is, and a trainer finds no learner in it.
  return actor && !walks ? learnedRun(body, motion, actor, run.settle, { steered }) : motion;
}

/**
 * The sprinting run's stride over the balance's own (`BALANCE_STEP`): its walk carries him the whole way (`runMotion`'s `walks`)
 * and past its fastest steady pace flies (`flies`, `flyingStep`), its stance a spring-mass runner's (`springOf`).
 * - It falls to start (`fallsToStart`) where the run first shifts its weight onto the bearing sole, half a second of a dash's first.
 * - Its catches are aimed at the heading run (`holdsHeading`), not the way the pelvis faces, and reach 1.4 legs, their swings timed
 *   within 0.8 of the hip's strength, landing a tenth past the capture point (`catch`).
 * - Its solve holds the body's pitch before its braking (`recoveryLever`): keeping the braking, the body pitched over the planted foot.
 * - It ends standing on its feet as they landed (`standsAsLanded`): 0.81 s sooner than with one step more to widen them.
 * - Its stance pushes toward the walk asked at 1.5 m/s² a m/s short (`push`) and its swing lifts 0.025 m more a m/s (`rise`): at 1, 1 of
 *   32 down, at 2, 4 to 8; with no rise 6, its swing dragging its foot at 2 m/s, and at 0.04, 6.
 * - Its walk's pace comes up and down at 4 m/s² (`accel`): at 2, 0.26 m less by 2 s; at 6, 0.38 m more, and 15 of 160 down, 12 in the stop.
 * - It is held 3 mm higher for each m/s of its pace (`heightAtPace`), its flying swing's sole going back from the body at 0.5 m/s as
 *   the body comes down to it (`retracts`). Paired on the dash, five draw sets of 32 trials: 3 m/s in 2.75 s where 3.40 without
 *   (-0.65 +- 0.03 s; 16 of 160 trials still over 3 s, the worst 3.27), 11 of 800 down where 6 (+0.006 +- 0.005; 6 in the stop, 4
 *   before its pace), slow at the stop in 1.375 s where 1.306, its swing clearing the floor by 6.0 cm where 7.9, its feet crossing 5.0
 *   times a trial where 3.8. Held higher alone, 4.9 mm a m/s: 2.86 s and 13 of 800 down, 8 tripping at about 3 m/s on a landing whose
 *   knee had all but straightened. Retracted alone, on one draw set: 2.98 s, 4 of 160 down where 2. Retracted at 1 m/s, 24 down, its
 *   stops sinking under a body run lower; held from sooner in its swing (`RUN_HOLD` 0.5), 2.32 s but 18 down, its swing stubbing.
 */
const SPRINT: StepTuning = {
  ...BALANCE_STEP, fallsToStart: true, holdsHeading: true, standsAsLanded: true, recoveryLever: 0.6,
  catch: { longest: 1.4, effort: 0.8, reach: 0.1 }, push: 1.5, rise: 0.025, flies: true, accel: 4, heightAtPace: 0.003, retracts: 0.5,
};

/** `config` with a sprinting run's stride (`SPRINT`) under its own. */
const sprinting = (config: RunConfig): RunConfig =>
  ({ ...config, tuning: { ...config.tuning, stride: { ...SPRINT, ...config.tuning?.stride } } });

/**
 * The steady jog over the jogging run: how long the way it goes is evened over, s, and the fastest it goes, m/s.
 * - Its steps sway the way it goes 15 degrees to each side, and near `BRAKES_FIRST`'s angle each sway began or ended its braking,
 *   3.6 times a corner: of 2,880 jogs through a turn of 15 to 90 degrees, 10.8% fell after 2.5 m and 7.7% after 4.5 m, and evened over
 *   0.3 s, 8.1% and 5.4%, 0.1 s sooner over 9 m; over 0.2 or 0.4 s, much the same.
 * - Its envelope opens to 6.5 m/s, which it never comes to: asked that past a slight turn, it surged the way it went and fell. Of 2,400
 *   jogs so evened, 8.1% fell with no top, 2.5% at 3 m/s, 2.3% at 2.7 and 1.6% at 2.1, taking 6.39, 6.52, 6.59 and 6.85 s to 9 m.
 */
const STEADY = { evened: 0.3, top: sourced(3, "m/s", "steady-jog", "the fastest it is asked to go forward") } as const;

/**
 * The walk and run's variations: the run; the sprinting run, balance's own steps the whole way (`SPRINT`), holding its stop; and the
 * jogging run, the sprinting run begun and ended at the balance's walk, which turns its corners; and the steady jog, that run with the
 * way it goes evened and its pace held (`STEADY`).
 */
const VARIATIONS = {
  "run": (body: Body, config: RunConfig) => made(body, config),
  "sprint": (body: Body, config: RunConfig) => made(body, sprinting(config), { walks: true }),
  "jogging": (body: Body, config: RunConfig) => made(body, sprinting(config), { walks: true, slow: BALANCE_STEP }),
  "steady-jogging": (body: Body, config: RunConfig) => made(body, sprinting(config), { walks: true, slow: BALANCE_STEP, ...STEADY }),
};

/**
 * **The walk and run** (`runMotion`): its settings its body's record (`assets/skills/locomotion/run/run.json`,
 * `dataOf("run")`), else the defaults (`RUN_SETTINGS`, `RUN_CYCLE`) scaled to its leg, a
 * research `tuning` over either, with the record's learned corrections (`learnedRun`) where it
 * has them, their actor steered by a trainer where the tuning says `steered`, and none where it
 * says `alone`. It holds its run's envelope (`runEnvelope`, or the record's).
 */
export const RUN_PART = deepFreeze<GaitPart<RunConfig>>({
  // Two footprints, with the marks of their speed behind them.
  icon: "M12 3.3a2.8 4.2 0 0 1 0 8.4a2.8 4.2 0 0 1 0-8.4ZM12 12.6a1.9 1.9 0 0 1 0 3.8a1.9 1.9 0 0 1 0-3.8Z"
    + "M19 7.8a2.8 4.2 0 0 1 0 8.4a2.8 4.2 0 0 1 0-8.4ZM19 17.1a1.9 1.9 0 0 1 0 3.8a1.9 1.9 0 0 1 0-3.8Z"
    + "M2 6h5v1.5H2ZM1 11.3h5v1.5H1ZM2 16.6h5v1.5H2Z",
  role: "gait", requires: [SUPPORT_REFERENCE], label: "Run", fields: [], slots: [], defaults: { kind: "run" },
  gaits: [{ name: "run", label: "Run", legs: { kind: "run" } }],
  keys: { kind: true, variation: true, tuning: true },
  tuning: ["walk", "run", "braking", "stride", "learned", "envelope", "steered", "alone"],
  ...varied({
    skill: "run",
    label: "run",
    variations: VARIATIONS,
    of: (body, config) => [body.built.spec, config],
    fits: [runRefusal],
  }),
  faults: (config) => {
    if (config.tuning !== undefined && (!config.tuning || typeof config.tuning !== "object" || Array.isArray(config.tuning))) {
      return ["invalid walk and run tuning"];
    }
    const wrong = ([key, value]: [string, unknown]): boolean =>
      key === "steered" || key === "alone" ? value !== true : !value || typeof value !== "object" || Array.isArray(value);
    if (config.tuning && Object.entries(config.tuning).some(wrong)) {
      return ["invalid walk and run tuning"];
    }
    const { walk, run, braking, stride, learned, envelope } = tunedOver(DEFAULTS, config);
    return [
      ...learned === undefined ? [] : learnedRunFaults(learned),
      ...(envelope === undefined || validWalkEnvelope(envelope) ? [] : ["invalid travel envelope"]),
      ...(stride === undefined || validStepTuning(stride) ? [] : ["invalid travel stride settings"]),
      ...validRunCycle(braking) ? [] : ["a braking cycle needs the run cycle's complete valid settings"],
      ...validRun(walk) ? [] : [
        "a walk and run's walk gives only the walk's settings, each finite, its run, turns and leg positive,"
          + " timed to its haste to the power 0, 1/2 or 1",
      ],
      ...validRunCycle(run) ? [] : [
        "a walk and run's run gives only the run's settings, each finite, its times and the cycle's positive"
          + " and its shares of strength within (0, 1]",
      ],
    ];
  },
  reads: () => ["run"],
  asSkill: { group: "Travel", ends: ["standing"] },
});

declare module "../../config.ts" {
  interface GaitConfigs {
    readonly "run": RunConfig;
  }
}
