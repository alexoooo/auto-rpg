import { Quaternion, Vector3 } from "../../../../core/math/vector.ts";
import cycles from "../../../../../assets/skills/locomotion/cycle-run/run-cycle.json" with { type: "json" };
import type { Body, BodyView } from "../../../../control/body.ts";
import type { FreedomPath, MusclePush } from "../../../../control/motor.ts";
import type { Pose } from "../../../../core/bodies/spec/pose.ts";

import { acos, atan2, cos, hypot, sin } from "../../../../core/math/real.ts";
import { STANDARD_GRAVITY } from "../../../../core/constants.ts";
import { spinBetweenToRef, turnAboutToRef } from "../../../../core/math/turn.ts";
import { armSwing } from "../../shared/arm-swing.ts";
import { footOn } from "../../../../control/support.ts";
import { type Side, otherSide, SIDES } from "../../../../core/bodies/bilateral.ts";
import { channelSpeed } from "../../../../core/bodies/muscle/driver.ts";

/**
 * **A run that tracks a person's run cycle's settings** (`runCycle`). Angles are rad; times s;
 * "own phase" is a leg's place in its cycle, 0 as its sole lands.
 */
export interface RunCycleSettings {
  /** How far under the slowest cycle's pace and past the fastest's the blend may run, as a share of the span to the next cycle's. */
  readonly blend: number;
  /**
   * The pace from which the swing grows and the cycle quickens, m/s; per m/s past it, the hip's and
   * the knee's swing's growth, and the cycle's rate's.
   */
  readonly gainsFrom: number;
  readonly swingGain: number;
  readonly cadenceGain: number;
  /**
   * How much a pace under the slowest cycle's shortens the hip's and the knee's swing, its cadence
   * kept: 0 none, the slowest cycle's whole swing; 1 a swing as much shorter as the pace is.
   */
  readonly short: number;
  /** The cycle's time over the clips'. */
  readonly period: number;
  /** How fast the run's pace comes up to one asked faster, and down to one asked slower, m/s². */
  readonly accel: number;
  readonly brake: number;
  /**
   * How far the run's pace may go past the body's own speed along its heading, m/s: a cycle
   * quickened past what the body has come up to throws the body forward of its feet.
   */
  readonly ahead: number;
  /** The pelvis's lean forward, its servo's time and the stance hip's share of strength holding it. */
  readonly lean: number;
  readonly pelvis: number;
  /** The lean taken back per m/s the body goes faster than its pace (forward, slower), rad, and the most it changes so. */
  readonly leanGain: number;
  readonly leanMost: number;
  /**
   * The pelvis's lean into a turn, as a share of the lean whose tangent is the turn's pull over
   * gravity (the speed times the heading's rate, over g).
   */
  readonly bank: number;
  readonly hold: number;
  /** Each freedom's error is taken up over this, on the reference's own rate. */
  readonly settle: number;
  /** The shares of strength: the stance knee, the swinging leg, the ankles. */
  readonly stance: number;
  readonly swing: number;
  readonly ankle: number;
  /**
   * The swinging thigh's feedback, on from its own phase `late`: per m/s faster than the pace, per
   * m the centre of mass is ahead of the stance ankle.
   */
  readonly cv: number;
  readonly cd: number;
  readonly late: number;
  /**
   * The swinging thigh's trim, rad per m the body has gone faster than its pace, and the most it
   * comes to: the pace's error integrated, so the run holds the pace asked.
   */
  readonly paceGain: number;
  readonly paceMost: number;
  /**
   * Across the heading, the swinging sole lands where a hopping machine's does (Raibert 1986): half
   * the stance's sway, `contact` s of it, more by `gainSide` s of the sway's speed, `width` out,
   * and `cdSide` per m the centre of mass is out from the stance ankle.
   */
  readonly contact: number;
  readonly gainSide: number;
  readonly width: number;
  readonly cdSide: number;
  /** The stance ankle's inversion per m/s of sway. */
  readonly cvAnkleSide: number;
  /**
   * Along the heading, how far the swinging leg is drawn late in its swing (from `late`) to land
   * its ankle `placeAhead` s of the body's speed ahead of the centre of mass: 0 the clip's swing, 1
   * the hip and knee that put it there, the leg as two links in the heading's plane, between them
   * blended. None, neither: the clip's swing, every run's own. The clip's knee reaching out late in
   * the swing, not its thigh, sets where a sole lands: the thigh's feedback alone moves it little.
   * `place` without `placeAhead` lands it as far ahead as the blended clip's own does as it lands,
   * its hip and knee at its landing on a leg of the body's, in s of the clip's speed.
   */
  readonly place?: number;
  readonly placeAhead?: number;
  /**
   * Placed, the ankle landed not a fixed share of the speed ahead but at the stance's neutral point,
   * half the cycle's stance's travel ahead of the centre of mass (the speed times the clip's stance
   * time, over two), where its push and its brake balance, and `placeGain` s per m/s the body goes
   * faster than the pace asked further ahead: a body past its pace lands long and brakes. A
   * braking cycle places so only on the order to stand, where the pace asked is nought; its run's
   * slowings toward a pace asked are left to its swing. None, `placeAhead`'s fixed share.
   */
  readonly placeGain?: number;
  /**
   * The trunk's balance, fed back where the run places its feet (`place`): per rad the pelvis has
   * pitched forward past the lean asked, and past that its pitch's rate over `pitchLead` s, the
   * ankle landed `pitchPlace` m further out, and the lean asked `pitchLean` rad less for each rad
   * of it. None, none: a run that leans as asked whatever its trunk does.
   */
  readonly pitchPlace?: number;
  readonly pitchLead?: number;
  readonly pitchLean?: number;
  /** Offsets on the cycle's angles: the stance knee while it bears, the ankles, and the swinging hip. */
  readonly kneeAdd: number;
  readonly ankleAdd: number;
  readonly hipAdd: number;
  /** A sole landing within `early` of its own phase's end sets its phase to 0; one not down by then holds the phase for at most `wait`. */
  readonly early: number;
  readonly wait: number;
  /**
   * A bearing sole's phase on at the body's speed over the cycle's own (the clip's stride, shortened
   * as `short` shortens it, over the cycle's time), at most the slowest clip's, not the clock's: a
   * body slower than any clip runs pushes as its hip has passed its sole, and one at a clip's speed
   * steps at its clip's rate, its pace led on by `ahead` though it is. Its push comes as the hip has
   * passed over the sole as far as the clip's had, the leg pointing back, at any speed. No slower
   * than this share of the clock's rate, so a body that stalls over its sole still lifts it, nor
   * faster than the clock. None, the clock's: a run begun at a walking speed from a clip of 2.8 m/s
   * pushes before its hip is past its sole, and the push throws the body up, not on.
   */
  readonly travels?: number;
  /**
   * On the order to stand, the pace of each step whose swing began after it, set as its sole lands,
   * is the body's speed less `stepBrake` m/s, held to the next landing; the steps the order finds,
   * each sole off the ground as it comes (the swing coming down, and in flight the one just lifted
   * too), lands at the pace it was swung for: a sole already swung for the run, braked so, sinks
   * under a running body. Each swing is timed for the body its stance will leave, not for a pace
   * come down by the clock. A pace dropped to a standstill's in a stride times the next swing for a
   * body that is not there yet, and it lands short and late. None, the pace as `brake` brings it
   * down.
   */
  readonly stepBrake?: number;
  /**
   * In the air, the swing's phase on at the rate that lands it as the body comes down (the time to
   * fall from the centre's height to the height it last landed at, from its vertical speed), no
   * slower or faster than the clock's rate over and times 1 + `flies`. A stance that brakes hard on
   * a sole far ahead vaults the body up over it, and the next swing, on the clock, lands after its
   * body has passed where it was put. None, the clock's.
   */
  readonly flies?: number;
  /**
   * The shoulders' flexions carried along paths, their swing's rate and acceleration fed forward and
   * followed at `armPaths` s' response: a posture alone follows its servo's time late, a quarter of
   * a running cycle behind the legs, and the arms do not counter them. None, as posture.
   */
  readonly armPaths?: number;
  /**
   * The elbows' bend with the swing, rad for each rad of their shoulder's flexion asked: a runner's
   * elbow closes as its arm swings forward and opens as it swings back, its hand down by its hip
   * behind and up by its chest before. Carried along the shoulders' paths where they are. None, the
   * elbows held at `elbow`.
   */
  readonly elbowSwing?: number;
  /**
   * The stance ankle's offset while its sole bears, rad (+ dorsiflexion), beside `ankleAdd`: a
   * runner's plantarflexors take the shank's roll over the foot from early stance and push through
   * late, where an ankle on the cycle's angle and rate alone lets them idle until late. Each
   * stance holds the offset it landed with: an order to stand mid-stance that changed it would jump
   * the bearing ankle under the body. None, none.
   */
  readonly ankleBear?: number;
  /**
   * How far the swing's speed feedback (`cv`, and the placing's speed, `placeAhead`, `placeGain`)
   * reads the body's speed over its last stride, from the swinging sole's last landing, in place of
   * its speed now, 0 to 1: a push that throws the body faster sets the next sole down ahead, which
   * brakes it, the one after under it, which pushes, a limp a stride's mean speed does not see
   * (Raibert's placement by the speed over a stance). Braking reads the speed now. None, none.
   */
  readonly strideSpeed?: number;
  /**
   * The arms' swing centred this far behind the trunk's line, rad of each shoulder's flexion: a
   * runner's hands come forward to the chest and back past the hip, where a swing about a leaning
   * trunk's line carries the front hand up to the face and the back one never behind the trunk.
   * None, about the trunk's line.
   */
  readonly armBack?: number;
  /** The arms' swing against the legs (`armSwing`) and the elbows' bend. */
  readonly arms: number;
  readonly elbow: number;
}

/**
 * The run as it is taken unless told otherwise, set for the Warrior's leg (`SimbiconSettings.leg`):
 * its lateral, lean, stance and swing settings searched on the Warrior, the Rogue and the skeleton
 * together (`research/skills/locomotion/walk-run/run-cycle-search.mjs`, before it played the run's
 * drill), running, turning, stopping, empty-handed and with the club, in the guard and in wind,
 * with the walk's `run` and `speedup` (`SIMBICON`). Its `brake` is the walk's `slowdown` the search
 * stops it by: the run's pace asked comes down no faster than that.
 */
export const RUN_CYCLE: RunCycleSettings = Object.freeze({
  blend: 0.3036, gainsFrom: 4.3006, swingGain: 0.0932, cadenceGain: 0.0777, short: 0.1612, period: 1.0481, accel: 1.1428, brake: 0.473,
  ahead: 0.4603,
  lean: 0.3224, pelvis: 0.1946, leanGain: 0.0767, leanMost: 0.1415, bank: 0.526, hold: 0.9465, settle: 0.1277, stance: 0.7509,
  swing: 0.8715, ankle: 0.6568,
  cv: 0.3177, cd: 0.1805, late: 0.7804, paceGain: 0.0461, paceMost: 0.0228,
  contact: 0.1677, gainSide: 0.0257, width: 0.0997, cdSide: 0.4542, cvAnkleSide: -0.2591,
  kneeAdd: -0.1387, ankleAdd: -0.0395, hipAdd: 0.0364, early: 0.2654, wait: 0.0184, arms: 0.6842, elbow: 1.5504,
});

/**
 * Where a run holds the arms that it does not swing, rad: at the sides. The guard's, drawn in across
 * the trunk, held through a run and the walk it gives way to, throw the body sideways at every step,
 * and it falls far more often stopping from a run.
 */
const RUN_ARMS = Object.freeze({ abduction: 0 });

/** The run's settings, `tuning` over `base` (by default `RUN_CYCLE`). */
export function runCycleSettings(tuning: Partial<RunCycleSettings> = {}, base: RunCycleSettings = RUN_CYCLE): RunCycleSettings {
  return { ...base, ...tuning };
}

/** The run's settings none of its records name, set together or not at all: none, the run's own swing. */
const OPTIONAL_RUN = [
  "place", "placeAhead", "placeGain", "pitchPlace", "pitchLead", "pitchLean", "travels", "stepBrake", "flies", "armPaths", "elbowSwing",
  "ankleBear", "armBack", "strideSpeed",
] as const;

/**
 * Whether a run's settings are each finite and none missing or more, its times, its pace's rates
 * and lead and the cycle's positive, and its shares of strength and `short` within (0, 1] and [0,
 * 1].
 */
export function validRunCycle(run: RunCycleSettings): boolean {
  if (!run || typeof run !== "object" || Array.isArray(run)) return false;
  const { settle, pelvis, period, accel, brake, ahead, contact, stance, swing, ankle, hold, early, wait, paceMost, leanMost, short } = run;
  return Object.keys(run).every((key) => Object.hasOwn(RUN_CYCLE, key) || OPTIONAL_RUN.some((known) => known === key))
    && Object.keys(RUN_CYCLE).every(key => Object.hasOwn(run, key))
    && (Object.values(run) as number[]).every(Number.isFinite) && (run.placeAhead === undefined || run.place !== undefined)
    && (run.place === undefined || run.place >= 0 && run.place <= 1)
    && [settle, pelvis, period, accel, brake, ahead, contact].every((x) => x > 0)
    && [stance, swing, ankle, hold].every((x) => x > 0 && x <= 1)
    && (run.travels === undefined || run.travels > 0 && run.travels <= 1) && (run.stepBrake === undefined || run.stepBrake > 0)
    && (run.flies === undefined || run.flies > 0) && (run.armPaths === undefined || run.armPaths > 0)
    && (run.elbowSwing === undefined || run.elbowSwing > 0) && (run.ankleBear === undefined || Number.isFinite(run.ankleBear))
    && (run.armBack === undefined || Number.isFinite(run.armBack))
    && (run.strideSpeed === undefined || run.strideSpeed > 0 && run.strideSpeed <= 1)
    && early > 0 && early < 0.5 && wait >= 0 && paceMost >= 0 && leanMost >= 0 && short >= 0 && short <= 1;
}

/**
 * A clip's cycle as `research/skills/locomotion/walk-run/run-cycle.mjs` writes it
 * (`assets/skills/locomotion/cycle-run/run-cycle.json`): its leg's three series and when its sole
 * leaves.
 */
interface Cycle {
  readonly leg: number;
  readonly speed: number;
  readonly period: number;
  readonly leaves: number;
  readonly lean: number;
  readonly hip: readonly number[];
  readonly knee: readonly number[];
  readonly ankle: readonly number[];
}

/** The cycles the run blends between, the slower first (`research/skills/locomotion/walk-run/run-cycle.mjs` writes them so, by Froude). */
const CYCLES: readonly Cycle[] = cycles.cycles;
const CHANNELS = ["hip", "knee", "ankle"] as const;
type Channel = (typeof CHANNELS)[number];

/** The world's right, +x: the axis a pelvis leans forward about. Never written. */
const RIGHT = Vector3.Right();
/** The world's forward, +z: the axis a pelvis leans to the side about. Never written. */
const FORWARD = Vector3.Forward();

/** A leg's channels and their offsets from the anatomical angles the cycles are in. */
interface Leg {
  readonly hip: readonly [number, number, number];
  readonly knee: number;
  readonly ankle: readonly [number, number];
  readonly names: { readonly hip: readonly [string, string, string]; readonly knee: string; readonly ankle: readonly [string, string] };
  readonly bind: { readonly [C in Channel]: number };
  /** The hip's abduction in the reference pose, rad: what its abduction channel reads 0 at. */
  readonly spread: number;
}

/** **What the run remembers.** */
export interface RunCycleMemory {
  /** The left leg's phase, turns, and how long the phase has waited for a landing, s. */
  phase: number;
  waited: number;
  /** The pace it runs at, m/s, and the swinging thigh's trim, rad. */
  pace: number;
  trim: number;
  /** The order whose initial reference acceleration has completed, or none yet. */
  trimOrder: number | null;
  /**
   * The pelvis's forward pitch at the last step, rad, none (NaN) as the run begins; and the lean
   * last asked before the trunk's balance took its share off (`pitchLean`).
   */
  pitch: number;
  asked: number;
  /** Whether each sole touched at the last step. */
  touching: { left: boolean; right: boolean };
  /** Each sole's stance ankle offset as it last landed, rad (`ankleBear`). */
  bear: { left: number; right: number };
  /** The pelvis's turn as the last step found it, for its spin; and the heading, rad, for its rate. */
  root: Quaternion;
  heading: number;
  /** The pelvis's lean forward and its bank to the right that the stance hip last held it to, rad: the run's own lean as it begins. */
  lean: number;
  bank: number;
  /** Bounded feedback offsets and the control steps since run entry. */
  steer: RunSteer;
  steps: number;
  /**
   * The centre of mass's height as a sole last landed, m, NaN none yet; and the pace held from that
   * landing on the order to stand (`stepBrake`), NaN none.
   */
  landed: number;
  stepPace: number;
  /** The time the run has run, s, and where the centre of mass was, and when, as each sole last landed (`strideSpeed`), NaN none yet. */
  clock: number;
  strode: Record<Side, { x: number; z: number; at: number }>;
  /** Each sole off the ground as the order to stand came (`stepBrake`), until it lands. */
  found: Record<Side, boolean>;
  /** Each shoulder's flexion carried last step (`armPaths`) and its rate, NaN none, and whether by the braking cycle's swing. */
  arms: Record<Side, { angle: number; rate: number }>;
  armsBraking: boolean;
}

/** Feedback offsets on the swinging and bearing legs, pelvis, cadence, blend pace and effort. */
interface RunSteer {
  swingHip: number;
  swingOut: number;
  swingKnee: number;
  swingAnkle: number;
  stanceKnee: number;
  stanceAnkle: number;
  stanceRoll: number;
  lean: number;
  bank: number;
  cadence: number;
  pace: number;
  effort: number;
}

/** A run controller reads the current body and writes its offsets before the cycle advances. */
export type RunSteering = (view: BodyView, heading: number, asked: number, turning: number, state: RunCycleMemory) => RunSteer;

/** Whether speed-error trim integrates during reference acceleration or waits for the requested pace. */
export type RunTrim = "continuous" | "at-pace" | "after-pace";

/**
 * **A run that tracks a person's** (the tracking of a captured cycle, Lee, Kim and Lee 2010,
 * "Data-driven biped control"): each leg's hip, knee and ankle follow a clip's run cycle as a
 * Fourier series in the leg's own phase (`assets/skills/locomotion/cycle-run/run-cycle.json`,
 * `research/skills/locomotion/walk-run/run-cycle.mjs`), blended by the pace between the two clips
 * whose paces bracket it, the swing grown and the cycle quickened past `gainsFrom`, and shortened
 * under the slowest one's pace (`short`). The cycles' speeds and times go to the body's leg by
 * Froude (`k`, the body's leg over the clip's); the settings come scaled to it.
 *
 * A braking calibration supplies the cycle while the requested pace is below its reference pace
 * or the order is to stop; omitted, the running calibration supplies both.
 * At-pace trim holds its integral while the reference pace accelerates or brakes toward the order.
 * After-pace trim integrates the whole speed cycle once the reference reaches an unchanged order.
 * The phase runs on at the cycle's rate. A sole landing near its own phase's end sets it to 0, and
 * one not yet down holds it a while. While a leg's sole bears, its hip turns the pelvis upright,
 * leaning `lean`, less as the body goes faster than its pace (`leanGain`), and into a turn
 * (`bank`), toward the heading, as SIMBICON's stance hip does (Yin, Loken and van de Panne 2007);
 * the swinging thigh's reference is set in the world, the clip's lean taken off, with the pace's
 * feedback late in the swing; across the heading the swinging sole is placed by Raibert's rule.
 */
export function runCycle(body: Body, settings: RunCycleSettings, leg: number, quick = 1, braking: RunCycleSettings = settings,
  { trim = "continuous", steer: steering }: { readonly trim?: RunTrim; readonly steer?: RunSteering } = {}): {
  readonly state: RunCycleMemory;
  /** Begins the run from the body as it is, as the sole `landed` lands. */
  begin(view: BodyView, heading: number, landed: Side): void;
  /** The pace it runs at, m/s. */
  readonly pace: number;
  /** One step toward `asked` m/s along `heading`: the legs' pushes and the arms' posture; and the sole that landed, if one did. */
  drive(view: BodyView, dt: number, heading: number, asked: number): {
    readonly posture: Pose;
    readonly pushes: MusclePush[];
    readonly landed: Side | null;
    readonly paths?: Readonly<Record<string, FreedomPath>>;
  };
} {
  if (trim !== "continuous" && trim !== "at-pace" && trim !== "after-pace") {
    throw new Error("run trim is continuous, at-pace or after-pace");
  }
  const muscles = body.muscles;
  const dynamics = muscles.dynamics;
  const spec = body.built.spec;
  if (CYCLES.length < 2) throw new Error("a run cycle needs two clips' cycles to blend between");
  const scale = (c: Cycle): number => Math.sqrt(leg / c.leg);
  // Each clip's speed and time taken to the body's leg, and quickened as its gait is.
  const speeds = CYCLES.map((c) => c.speed * scale(c) * quick);
  const periods = CYCLES.map((c) => c.period * scale(c) / quick);
  const slowSpeed = speeds[0]!;
  const slowPeriod = periods[0]!;
  const terms = CYCLES[0]!.hip.length;
  const series = { hip: new Float64Array(terms), knee: new Float64Array(terms), ankle: new Float64Array(terms) };
  /** The cycle at `pace`: the blended series, its time, s, when its sole leaves, its lean and the speed it runs at, m/s. */
  const blended = { period: 0, leaves: 0, lean: 0, speed: 0, lands: 0 };
  const blend = (pace: number, p: RunCycleSettings): void => {
    // The two clips whose paces bracket the pace, the slowest two under the slowest and the fastest two past the fastest.
    let i = 0;
    while (i + 2 < CYCLES.length && pace > speeds[i + 1]!) i++;
    const slow = CYCLES[i]!;
    const fast = CYCLES[i + 1]!;
    const from = speeds[i]!;
    const to = speeds[i + 1]!;
    const w = Math.max(i === 0 ? -p.blend : 0, Math.min(i + 2 === CYCLES.length ? 1 + p.blend : 1, (pace - from) / (to - from)));
    const past = Math.max(0, pace - p.gainsFrom);
    const under = pace < slowSpeed ? 1 - p.short * (1 - Math.max(0, pace) / slowSpeed) : 1;
    const grown = (1 + p.swingGain * past) * under;
    for (const channel of CHANNELS) {
      const a = slow[channel];
      const b = fast[channel];
      const out = series[channel];
      const g = channel === "ankle" ? 1 : grown;
      for (let k = 0; k < terms; k++) out[k] = (a[k]! + w * (b[k]! - a[k]!)) * (k === 0 ? 1 : g);
    }
    blended.period = Math.max(slowPeriod / 2, periods[i]! + w * (periods[i + 1]! - periods[i]!)) * p.period / (1 + p.cadenceGain * past);
    blended.leaves = slow.leaves + w * (fast.leaves - slow.leaves);
    blended.lean = slow.lean + w * (fast.lean - slow.lean);
    blended.speed = (speeds[i]! + w * (speeds[i + 1]! - speeds[i]!)) * (periods[i]! + w * (periods[i + 1]! - periods[i]!))
      * under / blended.period;
    // The clip's own lead as its sole lands (phase 0): its ankle ahead of its hip, the thigh from the
    // clip's lean, on a leg of the body's. A series' value at phase 0 is the sum of its constant and
    // its cosine terms.
    const atLanding = (x: Float64Array): number => {
      let y = x[0]!;
      for (let k = 1; 2 * k < terms; k++) y += x[2 * k - 1]!;
      return y;
    };
    const thigh = atLanding(series.hip) - blended.lean;
    blended.lands = (leg / 2) * (sin(thigh) + sin(thigh - atLanding(series.knee))) / blended.speed;
  };
  // The harmonics' cosines and sines at a phase, by the angle sum from the first.
  const harmonics = { cos: new Float64Array(terms), sin: new Float64Array(terms) };
  const at = (phase: number): void => {
    const c1 = cos(2 * Math.PI * phase);
    const s1 = sin(2 * Math.PI * phase);
    const hc = harmonics.cos;
    const hs = harmonics.sin;
    let c = c1;
    let s = s1;
    for (let k = 1; 2 * k < terms; k++) {
      hc[k] = c;
      hs[k] = s;
      const nc = c * c1 - s * s1;
      s = s * c1 + c * s1;
      c = nc;
    }
  };
  /** A channel's angle at the phase `at` was last given, and its rate, rad/s. */
  const angle = (channel: Channel): number => {
    const x = series[channel];
    let y = x[0]!;
    for (let k = 1; 2 * k < terms; k++) y += x[2 * k - 1]! * harmonics.cos[k]! + x[2 * k]! * harmonics.sin[k]!;
    return y;
  };
  const rate = (channel: Channel): number => {
    const x = series[channel];
    let y = 0;
    for (let k = 1; 2 * k < terms; k++) y += 2 * Math.PI * k * (x[2 * k]! * harmonics.cos[k]! - x[2 * k - 1]! * harmonics.sin[k]!);
    return y * (1 + memory.steer.cadence) / blended.period;
  };
  const bindOf = (joint: string, dof = 0): number => {
    const found = spec.joints.find((j) => j.name === joint);
    if (!found) throw new Error(`a run cycle needs a joint ${joint}`);
    return found.dofs[dof]!.bind.value;
  };
  const limbOf = (side: Side): Leg => {
    const names = {
      hip: [`hip.${side} flexion`, `hip.${side} abduction`, `hip.${side} internal rotation`] as const,
      knee: `knee.${side} flexion`, ankle: [`ankle.${side} dorsiflexion`, `ankle.${side} inversion`] as const,
    };
    return {
      names,
      hip: [muscles.channel(names.hip[0]), muscles.channel(names.hip[1]), muscles.channel(names.hip[2])],
      knee: muscles.channel(names.knee),
      ankle: [muscles.channel(names.ankle[0]), muscles.channel(names.ankle[1])],
      bind: { hip: bindOf(`hip.${side}`), knee: bindOf(`knee.${side}`), ankle: bindOf(`ankle.${side}`) },
      spread: bindOf(`hip.${side}`, 1),
    };
  };
  const legs = { left: limbOf("left"), right: limbOf("right") };
  const legChannels = SIDES.flatMap(side => [...legs[side].hip, legs[side].knee, ...legs[side].ankle]);
  const neutral = (): RunSteer => ({ swingHip: 0, swingOut: 0, swingKnee: 0, swingAnkle: 0, stanceKnee: 0, stanceAnkle: 0, stanceRoll: 0,
    lean: 0, bank: 0, cadence: 0, pace: 0, effort: 0 });
  const memory: RunCycleMemory = {
    phase: 0,
    waited: 0,
    pace: 0,
    trim: 0,
    trimOrder: null,
    pitch: 0,
    asked: 0,
    touching: { left: true, right: true },
    bear: { left: 0, right: 0 },
    root: new Quaternion(),
    heading: 0,
    lean: 0,
    bank: 0,
    steer: neutral(),
    steps: 0,
    landed: NaN,
    stepPace: NaN,
    clock: 0,
    strode: { left: { x: NaN, z: NaN, at: NaN }, right: { x: NaN, z: NaN, at: NaN } },
    found: { left: false, right: false },
    arms: { left: { angle: NaN, rate: NaN }, right: { angle: NaN, rate: NaN } },
    armsBraking: false,
  };
  const scratch = {
    up: new Vector3(),
    spin: new Vector3(),
    target: new Quaternion(),
    pitch: new Quaternion(),
    roll: new Quaternion(),
    error: new Vector3(),
    relative: new Vector3(),
    speeds: [0, 0, 0] as [number, number, number],
    rates: new Float64Array(muscles.channels.length),
    pushes: new Int32Array(muscles.channels.length),
  };
  const runner = armSwing(spec, settings.arms, settings.armBack);
  const brakeRunner = armSwing(spec, braking.arms, braking.armBack);
  const feet = { left: footOn(spec, "left"), right: footOn(spec, "right") };
  /** Whether the ground bore the foot on `side` in the last step (`StanceEnd.touching`). */
  const touching = (view: BodyView, side: Side): boolean => view.stance.ends[feet[side]]!.touching;
  const own = (side: Side): number => {
    const x = side === "left" ? memory.phase : memory.phase - 0.5;
    return x - Math.floor(x);
  };

  /**
   * The speeds of a hip's three freedoms that give it the relative spin `spin` (world), by Cramer's
   * rule; zero where the axes are all but flat.
   */
  const speedsFor = (channels: readonly number[], spin: Vector3, out: [number, number, number]): [number, number, number] => {
    const a = dynamics.axis(channels[0]!);
    const b = dynamics.axis(channels[1]!);
    const c = dynamics.axis(channels[2]!);
    const triple = (x: readonly number[], y: readonly number[], z: readonly number[]): number =>
      x[0]! * (y[1]! * z[2]! - y[2]! * z[1]!) - x[1]! * (y[0]! * z[2]! - y[2]! * z[0]!) + x[2]! * (y[0]! * z[1]! - y[1]! * z[0]!);
    const det = triple(a, b, c);
    const w = [spin.x, spin.y, spin.z];
    if (Math.abs(det) < 1e-9) {
      out[0] = 0;
      out[1] = 0;
      out[2] = 0;
      return out;
    }
    out[0] = triple(w, b, c) / det;
    out[1] = triple(a, w, c) / det;
    out[2] = triple(a, b, w) / det;
    return out;
  };

  return {
    state: memory,
    get pace() { return memory.pace; },
    begin(view, heading, landed) {
      const s = view.stance;
      const fx = sin(heading);
      const fz = cos(heading);
      memory.phase = landed === "left" ? 0 : 0.5;
      memory.waited = 0;
      memory.pace = Math.max(0, s.velocity.x * fx + s.velocity.z * fz);
      memory.trim = 0;
      memory.trimOrder = null;
      for (const side of SIDES) memory.strode[side].at = NaN;
      memory.touching.left = touching(view, "left");
      memory.touching.right = touching(view, "right");
      memory.root.copyFrom(view.root.rotation);
      memory.heading = heading;
      memory.lean = settings.lean;
      memory.asked = settings.lean;
      memory.pitch = NaN;
      memory.bank = 0;
      memory.steer = neutral();
      memory.steps = 0;
      memory.landed = NaN;
      memory.stepPace = NaN;
      for (const side of SIDES) memory.found[side] = false;
      for (const side of SIDES) memory.arms[side].angle = memory.arms[side].rate = NaN;
    },
    drive(view, dt, heading, asked) {
      const s = view.stance;
      const c = s.centre;
      const v = s.velocity;
      const fx = sin(heading);
      const fz = cos(heading);
      const rx = cos(heading);
      const rz = -sin(heading);
      const along = v.x * fx + v.z * fz;
      const turned = heading - memory.heading;
      const turning = (turned - 2 * Math.PI * Math.round(turned / (2 * Math.PI))) / dt;
      if (steering) memory.steer = steering(view, heading, asked, turning, memory);
      const steer = memory.steer;
      memory.steps += 1;
      memory.clock += dt;
      const p = asked === 0 || asked < memory.pace ? braking : settings;
      memory.pace += Math.max(-p.brake * dt, Math.min(p.accel * dt, Math.min(asked, along + p.ahead) - memory.pace));
      // On the order to stand, each step's pace is the body's as its sole lands less a step's brake
      // (`stepBrake`), as a sole lifted after the order lands: a sole it finds off the ground lands
      // at the pace it was swung for, at most the body's.
      const stopping = asked <= 0;
      const landing = SIDES.find((side) => touching(view, side) && !memory.touching[side]);
      if (!stopping || p.stepBrake === undefined) {
        memory.stepPace = NaN;
        for (const side of SIDES) memory.found[side] = false;
      } else {
        if (!Number.isFinite(memory.stepPace)) {
          memory.stepPace = Math.min(memory.pace, along);
          for (const side of SIDES) memory.found[side] = !touching(view, side);
        } else if (landing !== undefined && memory.found[landing]) {
          memory.stepPace = Math.min(memory.stepPace, along);
          memory.found[landing] = false;
        } else if (landing !== undefined) memory.stepPace = Math.max(0, along - p.stepBrake);
        memory.pace = memory.stepPace;
      }
      blend(memory.pace + steer.pace, p);
      // The phase: on at the cycle's rate, set to a landing near its own, held a while for one late.
      const bears = own("left") < 0.5 ? "left" : "right";
      const travel = p.travels !== undefined && touching(view, bears) && own(bears) < blended.leaves
        ? Math.max(p.travels, Math.min(1, along / Math.min(blended.speed, slowSpeed))) : 1;
      // In the air, the swing timed to land as the body comes down (`flies`).
      let fly = 1;
      if (p.flies !== undefined && !touching(view, "left") && !touching(view, "right") && Number.isFinite(memory.landed)) {
        const swinging: Side = own("left") >= 0.5 ? "left" : "right";
        const rest = 1 - own(swinging);
        const fall = (v.y + Math.sqrt(Math.max(0, v.y * v.y + 2 * STANDARD_GRAVITY.value * (c.y - memory.landed))))
          / STANDARD_GRAVITY.value;
        if (fall > 0) fly = Math.max(1 / (1 + p.flies), Math.min(1 + p.flies, rest * blended.period / (1 + steer.cadence) / fall));
      }
      let next = memory.phase + dt * travel * fly * (1 + steer.cadence) / blended.period;
      let landed: Side | null = null;
      for (const side of SIDES) {
        const o = own(side);
        if (touching(view, side) && !memory.touching[side]) {
          landed = side;
          memory.landed = c.y;
          memory.strode[side].x = c.x;
          memory.strode[side].z = c.z;
          memory.strode[side].at = memory.clock;
          memory.bear[side] = p.ankleBear ?? 0;
          if (o >= 1 - p.early) {
            next = memory.phase + (1 - o);
            memory.waited = 0;
          }
        }
      }
      for (const side of SIDES) {
        const o = own(side);
        if (o + (next - memory.phase) >= 1 && o >= 1 - p.early && !touching(view, side) && memory.waited < p.wait) {
          next = memory.phase + (1 - 1e-6 - o);
          memory.waited += dt;
        }
      }
      memory.touching.left = touching(view, "left");
      memory.touching.right = touching(view, "right");
      memory.phase = next - Math.floor(next);
      const stanceSide: Side = own("left") < 0.5 ? "left" : "right";
      const swingSide: Side = otherSide(stanceSide);
      const st = legs[stanceSide];
      const sw = legs[swingSide];
      const out = stanceSide === "left" ? 1 : -1;
      const os = own(stanceSide);
      const ow = own(swingSide);
      const bearing = touching(view, stanceSide) && os < blended.leaves + 0.05;
      // The pelvis in the world: its lean forward and to the right of the heading, and its spin.
      const turn = view.root.rotation;
      const up = scratch.up.set(0, 1, 0).applyRotationQuaternionToRef(turn, scratch.up);
      const pitch = atan2(up.x * fx + up.z * fz, up.y);
      const roll = atan2(up.x * rx + up.z * rz, up.y);
      const spin = spinBetweenToRef(memory.root, turn, dt, scratch.spin);
      memory.root.copyFrom(turn);
      // How far, and how fast, the pelvis has pitched forward past the lean last asked (`pitchPlace`, `pitchLean`).
      const tipped = pitch - memory.asked;
      const tipping = dt > 0 && Number.isFinite(memory.pitch) ? (pitch - memory.pitch) / dt : 0;
      memory.pitch = pitch;
      const pushes: { channel: string; sense: 1 | -1; level: number; speed: number }[] = [];
      scratch.pushes.fill(-1);
      const drive = (name: string, i: number, goal: number, level: number, more = 0): void => {
        const u = more + (goal - muscles.angle(i)) / p.settle;
        scratch.rates[i] = u;
        scratch.pushes[i] = pushes.length;
        pushes.push({ channel: name, sense: u >= 0 ? 1 : -1, level: Math.min(1, level * (1 + steer.effort)), speed: u });
      };
      const a = dynamics.pivot(st.ankle[0]);
      const across = v.x * rx + v.z * rz;
      const error = along - memory.pace;
      memory.heading = heading;
      let accumulate: boolean;
      switch (trim) {
        case "continuous":
          accumulate = true;
          break;
        case "at-pace":
          accumulate = memory.pace === asked;
          break;
        case "after-pace":
          memory.trimOrder = memory.trimOrder === asked || memory.pace === asked ? asked : null;
          accumulate = memory.trimOrder === asked;
          break;
        default: {
          const never: never = trim;
          throw new Error(`no run trim ${never}`);
        }
      }
      if (accumulate) memory.trim = Math.max(-p.paceMost, Math.min(p.paceMost, memory.trim + p.paceGain * error * dt));
      // The swinging leg: its thigh in the world, the clip's lean taken off, with the feedback late in its swing.
      at(ow);
      // The speed the swing places by (`strideSpeed`): over its sole's last stride, where it has one.
      // Braking reads the speed now.
      const strode = memory.strode[swingSide];
      const over = memory.clock - strode.at;
      const strideAlong = ((c.x - strode.x) * fx + (c.z - strode.z) * fz) / over;
      const placing = p === settings && p.strideSpeed !== undefined && over > 0 ? along + p.strideSpeed * (strideAlong - along) : along;
      const behind = (c.x - a[0]!) * fx + (c.z - a[2]!) * fz;
      const feedback = ow >= p.late || ow < 0.5 ? p.cv * (placing - memory.pace) + p.cd * behind + memory.trim : 0;
      const hp = dynamics.pivot(sw.hip[0]);
      const ground = Math.min(s.ends[feet.left]!.middle.y, s.ends[feet.right]!.middle.y);
      const height = Math.max(0.3, hp[1]! - ground);
      // Placed (`place`), late in its swing the thigh and knee that land the ankle `placeAhead` s of the speed ahead of the centre of mass.
      let thigh = angle("hip") - blended.lean;
      let knee = angle("knee");
      if (p.place !== undefined && p.place > 0 && (p !== braking || stopping) && (ow >= p.late || ow < 0.5)) {
        const kp = dynamics.pivot(sw.knee);
        const ap = dynamics.pivot(sw.ankle[0]);
        const upper = hypot(kp[0]! - hp[0]!, kp[1]! - hp[1]!, kp[2]! - hp[2]!);
        const lower = hypot(ap[0]! - kp[0]!, ap[1]! - kp[1]!, ap[2]! - kp[2]!);
        const ahead = (c.x - hp[0]!) * fx + (c.z - hp[2]!) * fz
          + (p.placeGain === undefined
            ? placing * (p.placeAhead ?? blended.lands)
            : placing * blended.leaves * blended.period / 2 + p.placeGain * (placing - asked))
          + (p.pitchPlace ?? 0) * (tipped + (p.pitchLead ?? 0) * tipping);
        const down = Math.max(0.1, height - (a[1]! - ground));
        const reach = Math.min(upper + lower - 1e-3, hypot(ahead, down));
        const cosine = (x: number): number => acos(Math.max(-1, Math.min(1, x)));
        thigh += p.place * (atan2(ahead, down) + cosine((upper * upper + reach * reach - lower * lower) / (2 * upper * reach)) - thigh);
        knee += p.place * (Math.PI - cosine((upper * upper + lower * lower - reach * reach) / (2 * upper * lower)) - knee);
      }
      drive(sw.names.hip[0], sw.hip[0], thigh - sw.bind.hip + p.hipAdd + feedback + pitch + steer.swingHip, p.swing, rate("hip"));
      const aside = ((c.x - hp[0]!) * rx + (c.z - hp[2]!) * rz + across * (p.contact / 2 + p.gainSide)) * out;
      const landOut = atan2(aside + p.width, height) + p.cdSide * ((c.x - a[0]!) * rx + (c.z - a[2]!) * rz) * out;
      drive(sw.names.hip[1], sw.hip[1], landOut + out * roll - sw.spread + steer.swingOut, p.swing);
      drive(sw.names.hip[2], sw.hip[2], 0, p.swing);
      drive(sw.names.knee, sw.knee, knee - sw.bind.knee + steer.swingKnee, p.swing, rate("knee"));
      drive(sw.names.ankle[0], sw.ankle[0], angle("ankle") - sw.bind.ankle + p.ankleAdd + steer.swingAnkle, p.swing, rate("ankle"));
      drive(sw.names.ankle[1], sw.ankle[1], 0, p.swing);
      // The leg on the stance side: knee and ankle on the cycle; its hip holds the pelvis while its sole bears.
      at(os);
      drive(st.names.knee, st.knee, angle("knee") - st.bind.knee + (bearing ? p.kneeAdd : 0) + steer.stanceKnee, p.stance, rate("knee"));
      drive(
        st.names.ankle[0],
        st.ankle[0],
        angle("ankle") - st.bind.ankle + p.ankleAdd + (bearing ? memory.bear[stanceSide] : 0) + steer.stanceAnkle,
        p.ankle,
        rate("ankle"),
      );
      drive(st.names.ankle[1], st.ankle[1], p.cvAnkleSide * across * out + steer.stanceRoll, p.ankle);
      if (bearing) {
        const asked = p.lean - Math.max(-p.leanMost, Math.min(p.leanMost, p.leanGain * error)) + steer.lean;
        const lean = asked - (p.pitchLean ?? 0) * tipped;
        memory.asked = asked;
        // Leaning into the turn: to the right (about forward, negative) as the heading turns right.
        const roll = -p.bank * atan2(along * turning, STANDARD_GRAVITY.value) + steer.bank * out;
        memory.lean = lean;
        memory.bank = roll;
        turnAboutToRef(Vector3.UpReadOnly, heading, scratch.target).multiplyInPlace(turnAboutToRef(RIGHT, lean, scratch.pitch))
          .multiplyInPlace(turnAboutToRef(FORWARD, roll, scratch.roll));
        const wanted = spinBetweenToRef(turn, scratch.target, p.pelvis, scratch.error);
        // The hip's spin now, the thigh's less the pelvis's, less the change the pelvis is asked for.
        const relative = scratch.relative.setAll(0);
        for (const i of st.hip) {
          const axis = dynamics.axis(i);
          const u = muscles.speed(i);
          relative.x += axis[0]! * u;
          relative.y += axis[1]! * u;
          relative.z += axis[2]! * u;
        }
        relative.addInPlace(spin).subtractInPlace(wanted);
        const speeds = speedsFor(st.hip, relative, scratch.speeds);
        for (let k = 0; k < 3; k++) {
          pushes.push({
            channel: st.names.hip[k]!,
            sense: speeds[k]! >= 0 ? 1 : -1,
            level: Math.min(1, p.hold * (1 + steer.effort)),
            speed: speeds[k]!,
          });
        }
      } else {
        drive(st.names.hip[0], st.hip[0], angle("hip") - st.bind.hip - blended.lean + pitch, p.swing, rate("hip"));
        drive(st.names.hip[1], st.hip[1], -st.spread, p.swing);
        drive(st.names.hip[2], st.hip[2], 0, p.swing);
      }
      // Pose errors and clip derivatives are coordinate rates; motors read channel speeds.
      // The bearing hip already computes its channel speeds from the requested world spin.
      for (const i of legChannels) {
        const at = scratch.pushes[i]!;
        if (at < 0) continue;
        const speed = channelSpeed(muscles, i, scratch.rates, i - muscles.channels[i]!.index);
        pushes[at]!.speed = speed;
        pushes[at]!.sense = speed >= 0 ? 1 : -1;
      }
      // The arms swing at the sides, neither drawn in nor out (`RUN_ARMS`), whatever the guard holds.
      const swung = (p === braking ? brakeRunner : runner)(view, heading, { step: null, swung: 0, off: false });
      // Each elbow bent with its shoulder's swing (`elbowSwing`), no straighter than straight.
      const bend = (flexion: number): number => Math.max(0, p.elbow + (p.elbowSwing ?? 0) * flexion);
      const arms: Pose = {
        "shoulder.left abduction": RUN_ARMS.abduction,
        "shoulder.right abduction": RUN_ARMS.abduction,
        ...(p.elbowSwing === undefined ? { "elbow.left flexion": p.elbow, "elbow.right flexion": p.elbow } : {}),
      };
      if (p.armPaths === undefined) {
        const left = swung["shoulder.left flexion"]!;
        const right = swung["shoulder.right flexion"]!;
        const posture: Pose = {
          "shoulder.left flexion": left,
          "shoulder.right flexion": right,
          "elbow.left flexion": bend(left),
          "elbow.right flexion": bend(right),
          ...arms,
        };
        return { posture, pushes, landed };
      }
      // Carried along paths (`armPaths`), each rate and acceleration by the step's difference, from rest where its swing changed.
      const paths: Record<string, FreedomPath> = {};
      const fresh = memory.armsBraking !== (p === braking);
      memory.armsBraking = p === braking;
      for (const side of SIDES) {
        const name = `shoulder.${side} flexion`;
        const angle = swung[name]!;
        const last = memory.arms[side];
        const rate = fresh || !Number.isFinite(last.angle) ? 0 : (angle - last.angle) / dt;
        const acceleration = fresh || !Number.isFinite(last.rate) ? 0 : (rate - last.rate) / dt;
        paths[name] = { angle, rate, acceleration, seconds: p.armPaths };
        // The elbow on the shoulder's path, its rate and acceleration the shoulder's times `elbowSwing`.
        const elbow = bend(angle);
        const swings = elbow > 0 ? p.elbowSwing : 0;
        if (swings !== undefined) {
          paths[`elbow.${side} flexion`] = { angle: elbow, rate: swings * rate, acceleration: swings * acceleration, seconds: p.armPaths };
        }
        last.angle = angle;
        last.rate = rate;
      }
      return { posture: arms, pushes, landed, paths };
    },
  };
}
