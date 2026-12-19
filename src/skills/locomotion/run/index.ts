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
 * The walk and run as `config` and its body's record (`dataOf("run")`) set it, its handover waiting
 * `settled` s of facing, holding its stop where `holdsStop` (`Locomotion.holdsStop`), its walk carrying
 * it the whole way where `walks`.
 */
function made(body: Body, config: RunConfig, settled?: number, holdsStop?: boolean, walks?: boolean) {
  const recorded = dataOf("run")[body.built.spec.model]?.settings;
  const { walk, run, braking, stride, learned, envelope, steered, alone, entry, trim } = tunedOver(recorded ?? DEFAULTS, config);
  // Alone, none of the learned settings: the entry and trim set with the actor are its, the
  // authored run's its own (its record's `entry`).
  const actor = alone ? undefined : learned;
  const motion = runMotion(body, walk, run, {
    braking, stride, envelope, entry: actor?.entry ?? entry, trim: actor?.trim ?? trim, settled, holdsStop, walks,
  });
  // Steered with no learned corrections, or alone, there is no actor: the gait runs as it is, and a trainer finds no learner in it.
  return actor && !walks ? learnedRun(body, motion, actor, run.settle, { steered }) : motion;
}

/**
 * Balance's run's cycle over its record's (`RunCycleSettings`): its pace may go `ahead` m/s past his
 * own speed, and it leans into the pace it is short of by `leanGain` rad a m/s, up to `leanMost`. The
 * record's lean, 0.08 rad a m/s, stays under its 0.21 cap at any lead; it is the lean that bounds the
 * rise, not the lead. Probed on the dash, trial by trial against 0.9 ahead and the record's lean:
 * - ahead 1.4: to 4 m/s 0.32 s sooner; 2 no sooner again;
 * - with a lean of 0.3 up to 0.35: to 4 m/s 0.72 s sooner, to 2 0.26 sooner, 0.49 m more by 3 s,
 *   1 of 32 down where none had been, stubs as many;
 * - a lean of 0.5: 1.09 s sooner, but 4 of 32 down, 3 in the stop;
 * - a lean of 0.3 at 0.9 ahead: 0.60 s sooner, 3 down.
 * Its arms swing with the legs' cycle (`armsWithHip`), elbows bent near a right angle: swung against
 * the soles, they swung a third of a person's, a quarter of a cycle behind the legs, and a look read
 * them held out level ahead. Probed on the dash against them: with the hip at the soles' size, 0.23 s
 * sooner to 4 m/s; at 1.2 with the elbows at 1.5, 0.33 s sooner, the stop 0.06 s later, 3 down where
 * 1 had been, not told apart. Braking's arms swing against the soles still: swung with the hip, at 1.2
 * or 0.55, the stop came 0.2 to 0.3 s later.
 * Its lead, lean and swinging thigh's speed feedback (`cv`, the record's 0.32) are a search's best
 * point at its eleventh generation, with its brake's (`BALANCE_BRAKING`) and the walk's pace it runs
 * past (`BALANCE_RUN`): probed on the dash trial by trial against 1.4 ahead, a lean of 0.3 up to 0.35,
 * the record's feedback, brake and lean and a 2 m/s walk, to 4 m/s 0.19 ± 0.07 s sooner, standing again
 * 0.12 ± 0.06 s sooner after the stop, as many down (1 of 32) and as many standing (31).
 */
export const BALANCE_CYCLE = { ahead: 2.0562, leanGain: 0.4349, leanMost: 0.3344, armsWithHip: 1.2, elbow: 1.5, cv: 0.15 };

/**
 * How long balance's run's walk faces the way asked before the run takes over, s (`RUN_SWITCH.settled`
 * the run's, 0.6). Probed on the dash: 0.3 covered 0.23 m more by 2 s and 0.35 m by 3 s, with no more falls.
 */
const BALANCE_SETTLED = 0.3;

/** Balance's run's stride's own through its catches (`StepTuning.recoveryLever`, `StepTuning.catch`): see `VARIATIONS`. */
export const BALANCE_STRIDE = { recoveryLever: 0.6, catch: { longest: 1.4, effort: 0.8, reach: 0.1 } };

/**
 * The walk asked forward past which balance's run runs, m/s (`RunSettings.run`): past its walk's own
 * fastest steps (about 1.5 m/s on the balance's stride), so the run takes over as he comes up to the
 * walk's pace (`handover`), not at the run's own 0.86. Probed on the dash with the balance's stride, its
 * trials against the run's stride and 0.86: 0.18 s sooner to 2 m/s, 0.12 s to 3, 0.21 m more by 3 s,
 * 0.75 s sooner still after the stop, none falling where 2 of 32 had. Raised to the search's point with
 * its cycle (`BALANCE_CYCLE`).
 */
export const BALANCE_RUN = 2.4716;

/**
 * Balance's run's brake over its record's (`RunCycleSettings`): its swings land at least `clear` m out
 * of the stance sole's line. In the brake's slow strides a swing came forward onto that line and its
 * foot caught on the back of the stance calf, held a quarter metre up while he ran on past it, and he
 * came down twice on one foot. Probed on the dash: 0.15 took him from 3 of 32 down to 1, 24 passed to
 * 26, and 7 short of stopping and settling to 5, the stop 0.045 s later, not told apart; 0.12, 2 down;
 * 0.18, 1 down and 0.08 s later. Its width alone, 0.15 or 0.2 where the run's is 0.10, put 5 and 6 down.
 * Its period, brake and lean (its record's 1.02, 5 m/s² and -0.05) are the search's point with its
 * cycle (`BALANCE_CYCLE`). By hand, a period of 0.9 or 0.95 put 6 to 17 of 32 down at every lean
 * from -0.05 to -0.2 and brake from 5 to 6.5; 1.0, 1 to 6 down and no sooner stop.
 * Its arms rest at the sides, unswung (`armsWithHip` 0), the elbows eased (`elbow`), as the run rests
 * them through the stop after it (`RUN_REST`): a look read the forearms held out level ahead through
 * the braking. Probed on the dash, trial by trial: the stop no later (0.000 +- 0.054 s), none down, the
 * pelvis's turn 3.1 +- 1.9 deg more, within its error; the elbows at 0.8, the stop 0.07 s later.
 */
export const BALANCE_BRAKING = { clear: 0.15, period: 1.0403, brake: 4.7871, lean: -0.0365, armsWithHip: 0, elbow: 0.3 };

/** Balance's run's config over `config`, its stride's own settings `stride` (`VARIATIONS`). */
const onBalance = (config: RunConfig, stride: Partial<StepTuning> = {}): RunConfig => ({ ...config, tuning: { ...config.tuning,
  stride: {
    ...BALANCE_STEP, fallsToStart: true, holdsHeading: true, standsAsLanded: true, ...BALANCE_STRIDE, ...stride, ...config.tuning?.stride,
  },
  run: { ...BALANCE_CYCLE, ...config.tuning?.run },
  braking: { ...BALANCE_BRAKING, ...config.tuning?.braking }, walk: { run: BALANCE_RUN, ...config.tuning?.walk } } });

/**
 * The stride run's own (`StepTuning.push`, `StepTuning.rise`): balance's run whose walk carries him the
 * whole way, its stance pushing him on toward the walk asked at 1.5 m/s² a m/s short, leaning into it,
 * its pace let past the walk's fastest by the body's own speed, its swing lifted 0.025 m more a m/s.
 * Probed on the dash, trial by trial: against balance's walk alone (1.45 m/s at its top) it covers 0.23 m
 * more by 1 s, 0.58 m by 2 s and 0.72 m by 3 s, and holds 1.75 to 2.07 m/s on its traced trial where the
 * walk holds 1.58; against balance's run, 0.10 m more by 1 s, then 0.96 m less by 2 s and 3.1 m less by
 * 3 s, reaching neither 3 nor 4 m/s; 4 of 32 down (three while running at about 2 m/s, one in the start)
 * where balance's run has none. A push of 1 put 1 down and 2 put 4 to 8; with no rise, 6 down, its swing
 * dragging its foot at 2 m/s; a rise of 0.04, 6 down. Its push asked past what the bearing soles give,
 * and its solve keeping the force before the pitch, it leaned back 6 to 10 deg all its run where the
 * walk alone leans 5 forward: pushing only as far as the soles bear and holding the pitch first
 * (`StepTuning.recoveryLever`), none of 32 down where 4 had been, 0.04 m less by 1 s, 0.10 m less by
 * 2 s, still leaning back 5 to 7 deg. It has not yet flown: it steps the whole way.
 */
const STRIDE_PUSH = { push: 1.5, rise: 0.025 };

/**
 * The flying run's own (`StepTuning.flies`): the stride run, which past its walk's fastest steady pace runs in flying steps
 * (`flyingStep`), its stance a spring-mass runner's (`springOf`), its walk's pace coming up and down at 4 m/s² (`accel`), twice
 * the stride's. Not yet what it is for: probed on the dash, five draws a trial, it reaches 2 m/s in 1.31 s and 3 in 2.87, 3.6
 * in 12 of 32 trials and 4 in 1, where 4 is asked; its stop slow 1.64 s after the order; 15 of 160 down; its feet landing 9
 * times a trial outside the line its run goes along. At the stride's 2 m/s², 0.16 m less by 1 s and 0.26 m less by 2 s, 2 m/s
 * 0.07 s later, 10 down; at 6, 0.38 m more by 2 s and 2 m/s 0.13 s sooner than at 2, and 15 down, 12 of them in its stop where
 * 5; its pace coming down at the stride's own, its stops' falls the same to the trial.
 */
const FLYING = { ...STRIDE_PUSH, flies: true, accel: 4 } as const;

/**
 * The sprinting run's own (`StepTuning.heightAtPace`, `StepTuning.retracts`): the flying run held 3 mm higher for each m/s of
 * its pace, its flying swing's sole going back from the body at 0.5 m/s as the body comes down to it. Paired on the dash
 * against the flying run, five draw sets of 32 trials: 3 m/s in 2.75 s where 3.40 (-0.65 +- 0.03 s; 16 of 160 trials still
 * over 3 s, the worst 3.27), 11 of 800 down where 6 (+0.006 +- 0.005; 6 in the stop, 4 before its pace), slow at the stop in
 * 1.375 s where 1.306 (6 of 160 over 1.5 s), its swing clearing the floor by 6.0 cm where 7.9, its feet crossing 5.0 times a
 * trial where 3.8. Held higher alone, 4.9 mm a m/s: 3 m/s in 2.86 s and 13 of 800 down, 8 of them tripping at about 3 m/s
 * on a landing whose knee had all but straightened (16% of its landings past 2.5 m/s under 30 deg, where 2%, on one draw
 * set), its swing reaching its landing late and diving 2 m/s to the floor. Retracted alone, on one draw set: 3 m/s in 2.98 s,
 * its landings bent (0.2% under 30 deg), 4 of 160 down where 2. Retracted at 1 m/s, 24 down, its stops sinking under a body
 * run lower; held from sooner in its swing (`RUN_HOLD` 0.5), 3 m/s in 2.32 s but 18 down, its swing low and stubbing.
 */
const SPRINT = { ...FLYING, heightAtPace: 0.003, retracts: 0.5 } as const;

/**
 * The landing run's own (`StepTuning.landing`): the flying run whose swing comes down to a few centimetres over the floor by
 * its bearer's take-off and is then hung on a bent leg's line under the falling body, retracted at the sprinting run's
 * 0.5 m/s, so that the floor meets a foot moving with the body rather than one diving 2 m/s into it. Its line 0.9 of the
 * spring's reach, 0.97 m on the man, the line its bent landings had; 4 cm clear. With only its lift brought forward to the
 * take-off, all 160 of the dash's trials went down (`StepTuning.landing`); its whole swing so brought forward is not yet played.
 */
const LANDING = { ...FLYING, retracts: 0.5, landing: { clear: 0.04, line: 0.9 } } as const;

/**
 * The walk and run's variations: the run; and balance's run, to become the run on balance's own
 * steps, read beside it on the dash (the `dash` cell). As yet it is the run whose walk is the upright
 * walk's: the balance's own stride (`BALANCE_STEP`) falling to start (`StepTuning.fallsToStart`),
 * where the run's own first shifts its weight onto the bearing sole before it lifts, half a second of
 * a dash's first second, and whose catches as the run hands it back are aimed at the heading run
 * (`StepTuning.holdsHeading`), not the way the pelvis faces, which the run's last stance had turned
 * 16 to 24 deg off it: probed on the dash, none of 32 down where 1 had been, spun on over the stance
 * hip onto the line; the most the pelvis turned in a stop 49 deg where it had been 116, the stop no
 * later; handed back at 3 or 3.5 m/s, 6 and 20 down with it, 8 and 21 without; and whose solve
 * through those catches holds the body's pitch before its braking (`StepTuning.recoveryLever`): the
 * soles had kept the braking and given up the moment, and the body pitched over the planted foot with
 * the stance hip's strength to spare; probed on the dash, none of 32 down and the stop 0.06 s sooner,
 * handed back at 3 m/s 4 down where 6 had been; whose catches reach 1.4 legs, their swings timed
 * within 0.8 of the hip's strength, and land a tenth past the capture point (`StepTuning.catch`); and
 * which holds its stop (`Locomotion.holdsStop`), keeping the legs through its catches and the stand
 * after them until he is still, where Move had given them to the stock walk at a catch's landing and
 * that walk squared his feet a second after he stood: probed on the dash, the stop's settle short in
 * 2 of 32 where 13 had been, none down, the stop no later (0.03 +- 0.03 s); its arms hanging at its
 * sides through that stop where the guard's rest had held them up before the chest: the stop 0.07 +-
 * 0.03 s sooner, the pelvis turning 2.7 +- 1.0 deg less, none down; whose walk ends standing on its
 * feet as they landed (`StepTuning.standsAsLanded`), where one step more had widened them from 0.31 m
 * across to the body's own 0.39 as he came still, its weight shifted across and back: probed on the
 * dash, five draws a trial, the stop standing 0.52 +- 0.02 s sooner and slow 0.14 +- 0.02 s sooner, no
 * trial more down, the stride run's stop 0.81 s sooner and balance's run's to the hundredth; whose pace may go
 * further past his own speed and who leans harder into it (`BALANCE_CYCLE`), where the run's own held
 * his rise from 2 to 4 m/s to 0.6 m/s² however fast its pace was let come up; whose brake's swings
 * land clear of the stance sole (`BALANCE_BRAKING`); and which takes over from the walk once he has
 * faced the way asked `BALANCE_SETTLED` s and come up to its walk's pace (`BALANCE_RUN`). And the
 * stride run, balance's run whose walk carries it the whole way and never hands it to the run's
 * cycle, its stance pushing (`STRIDE_PUSH`); the flying run, the stride run that flies past its walk (`FLYING`); and the
 * sprinting run, the flying run held higher at pace and its swing retracted as it lands (`SPRINT`); and the landing run,
 * the flying run whose swing lands on the body's way down (`LANDING`).
 */
const VARIATIONS = {
  "run": (body: Body, config: RunConfig) => made(body, config),
  "balance": (body: Body, config: RunConfig) => made(body, onBalance(config), BALANCE_SETTLED, true),
  "stride": (body: Body, config: RunConfig) => made(body, onBalance(config, STRIDE_PUSH), BALANCE_SETTLED, true, true),
  "flying": (body: Body, config: RunConfig) => made(body, onBalance(config, FLYING), BALANCE_SETTLED, true, true),
  "sprint": (body: Body, config: RunConfig) => made(body, onBalance(config, SPRINT), BALANCE_SETTLED, true, true),
  "landing": (body: Body, config: RunConfig) => made(body, onBalance(config, LANDING), BALANCE_SETTLED, true, true),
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
