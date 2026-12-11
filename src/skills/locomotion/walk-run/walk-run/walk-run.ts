import type { GaitStop, LegsDrive, Locomotion } from "../../../framework/locomotion-part.ts";
import { walkRunEnvelope } from "./envelope.ts";
import { footOn, standingFooting } from "../../../../control/support.ts";
import { Quaternion, Vector3 } from "../../../../core/math/vector.ts";
import type { Body, BodyView } from "../../../../control/body.ts";
import { gaitPace, quickened, validStanceEnvelope, type StanceEnvelope } from "../../../../control/stance/stance-envelope.ts";
import { hasteOver } from "../../../../core/bodies/human/attributes.ts";

import { atan2, cos, sin } from "../../../../core/math/real.ts";
import { wrap } from "../../../../core/math/turn.ts";
import { locomotion } from "../../shared/locomotion.ts";
import { gaitAssist, type GaitAssistMemory } from "./gait-assist.ts";
import { runCycle, validRunCycle, type RunCycleMemory, type RunCycleSettings, type RunTrim, type RunSteering } from "./cycle-run.ts";
import { quickness, scaledGait, scaledStride } from "./gait-scale.ts";
import { legOf } from "../../shared/leg.ts";
import { STANCE_GAIT, validGaitTuning, type GaitTuning } from "../../../../control/stance/stance-tuning.ts";
import { deepFreeze } from "../../../../core/state.ts";
import { stanceFeetOf, stanceSegmentsOf } from "../../shared/stance-feet.ts";
import { ALL_MET, fieldsOf, maskOf, setIn, type LegsField } from "../../../framework/skill.ts";
import { otherSide, type Side } from "../../../../core/bodies/bilateral.ts";

/** **The walk and run's settings** (`walkRun`): when it runs, and how its heading turns running. */
export interface WalkRunSettings {
  /** The walk asked forward past which it runs (`runCycle`), m/s. */
  readonly run: number;
  /**
   * Running, the heading's fastest turn, rad/s, and no faster than swings the body's velocity round
   * at `swerve`, m/s²; it slows its turn, or turns it the other way, by no more than `turnRate`
   * rad/s each second, stopping on the face asked.
   */
  readonly turn: number;
  readonly swerve: number;
  readonly turnRate: number;
  /**
   * The leg the settings were set for, m: the hip's centre to the ankle's in the reference pose
   * (`legOf`). A body whose leg is another length takes them scaled to it (`scaledGait`).
   */
  readonly leg: number;
  /** How a hasted body's gait is timed (`hasteOver`): its times go as one over its haste over a person's to this power, 0, 1/2 or 1. */
  readonly hasted: number;
}

/**
 * The walk and run as they are taken unless told otherwise: the run from the pace the run's search
 * set it at (`WALK_RUN_CYCLE`), and its heading turning as the run was searched turning, set for
 * the Warrior's leg.
 */
export const WALK_RUN: WalkRunSettings = Object.freeze({ run: 0.8614, turn: 2, swerve: 1.6, turnRate: 2, leg: 0.8815024260685317,
  hasted: 0 });

/**
 * The run the walk and run takes unless told otherwise, set for the Warrior's leg: `RUN_CYCLE`'s
 * lateral, lean, stance, swing and timing settings searched on the walk and run's handover, with
 * the pace it begins at (`WALK_RUN.run`; `research/skills/locomotion/walk-run/run-cycle-search.mjs`
 * before it played the run's drill, in the guard, on the Warrior, the Rogue and the skeleton,
 * running and stopping, empty-handed and with the club, still and in a gust), the rest
 * `RUN_CYCLE`'s.
 */
export const WALK_RUN_CYCLE: RunCycleSettings = Object.freeze({
  blend: 0.4708, gainsFrom: 4.3006, swingGain: 0.0932, cadenceGain: 0.0777, short: 0.1548, period: 0.985, accel: 1.115, brake: 0.473,
  ahead: 0.4603,
  lean: 0.3425, pelvis: 0.1941, leanGain: 0.1545, leanMost: 0.113, bank: 0.526, hold: 0.9742, settle: 0.1323, stance: 0.7308, swing: 0.8783,
  ankle: 0.7883,
  cv: 0.2649, cd: 0.0183, late: 0.798, paceGain: 0.0461, paceMost: 0.0228,
  contact: 0.1263, gainSide: 0.0513, width: 0.1861, cdSide: 0.2159, cvAnkleSide: -0.1302,
  kneeAdd: -0.152, ankleAdd: 0.0165, hipAdd: 0.0376, early: 0.2686, wait: 0.0051, arms: 0.6842, elbow: 1.5504,
});

/** Whether `settings` are a walk and run's: each finite, its run, turns and leg positive, timed to its haste to the power 0, 1/2 or 1. */
export function validWalkRun(settings: WalkRunSettings): boolean {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return false;
  const { run, turn, swerve, turnRate, leg, hasted } = settings;
  return Object.keys(settings).length === Object.keys(WALK_RUN).length && Object.keys(WALK_RUN).every(key => Object.hasOwn(settings, key))
    && [run, turn, swerve, turnRate, leg].every((x) => Number.isFinite(x) && x > 0)
    && [0, 0.5, 1].includes(hasted);
}

/**
 * How fast the walk and run is braked where it runs and its stops are not measured, m/s²: under
 * its run's `brake`, since the run goes faster than the pace asked and slows from it late. Set so
 * that a run to a place stops close past it with how long it goes on before it slows counted in, so
 * it states no lag of its own (`GaitStop.lag`); a higher rate overshoots.
 */
const RUN_STOPPING = 0.2;

/** A stop at `RUN_STOPPING`, taken to stop on its place: how the walk and run is braked where its stops are not measured. */
const RUN_RATES: GaitStop["rates"] = deepFreeze([{ stopping: RUN_STOPPING, past: 0 }]);

/**
 * Changing between the walk and the run as a foot lands, m/s: the run begins once the walk asked
 * is `past` over the run's pace, the body has faced the way asked within `facing` rad for `settled`
 * s, its pelvis's facing taken over the walk's sway (followed with the time constant `sway` s: a
 * walk swings the pelvis round past `facing` at every stride), and its pelvis faces it within
 * `swayed` rad as the foot lands (a run goes where its pelvis faces, and one begun with the body
 * still turning onto it falls), and goes that way no slower than `short` under the run's pace, or
 * under the walk's own pace where the walk's envelope holds it slower, or the walk asked has stood
 * there `top` s with the body facing that way (a walk whose legs cap it under its envelope's pace;
 * a body still turning round has not been capped, and a run begun from it standing falls). It takes
 * over from that foot once its sole bears alone, the other's off the ground: a sole that has only
 * touched down still leaves the body on the other, and a run that swings that other leg drops it.
 * Once it has landed `landings` times, it gives way to the walk once the pace asked has come down `below`
 * under it, and the body's ground speed, across its heading as well
 * as along it, has slowed to the run's pace, its landings braking it until then, or, asked to stand,
 * to a braking step's (`stepBrake`), which would stop it: a run's step braked to a standstill
 * vaults the body up over its sole and lands it behind, where the walk's step stops it on the ground; a walk handed a
 * body going faster than it walks cannot catch it, nor one still going sideways off a run that drifted. A run
 * that gives way at its first landing hands the walk a body just come down from the run's first
 * flight.
 */
const RUN_SWITCH = { past: 0.05, short: 0.1, below: 0.2, top: 2, landings: 2, facing: 0.15, settled: 0.6, sway: 0.5, swayed: 0.2 } as const;

/**
 * Forward alignment for run entry, rad: numerical heading mismatch is tolerated, while a
 * diagonal or sideways order retains its requested facing and uses the walking stride.
 */
const RUN_WAY = 0.01;

/**
 * Running, the farthest the face asked may be from the run's heading for it to run on, rad: past
 * it, the run brakes, and the walk turns the body round.
 */
const RUN_ROUND = Math.PI / 2;

/**
 * The least share of its trials a pace must have held that way for the run to take it asked
 * (`gaitPace`): a mind may ask a pace it risks falling at, and the most it gets is one the body
 * held in a fifth of its tries.
 */
const REACH = 0.2;

/** **What the walk and run remembers**, besides the stance's legs' own (`locomotion`) and the run's (`runCycle`). */
interface WalkRunMemory {
  /** Whether it runs. */
  running: boolean;
  /** The foot the stance's walk swung at its last step until that sole is on the ground, its landing; null once it is. */
  swinging: Side | null;
  /** The sole the run takes over from, landed, until it bears alone (`RUN_SWITCH`); null when none waits. */
  bearing: Side | null;
  /**
   * How long the walk asked has stood past the run's pace a way it runs (`RUN_WAY`), s; and how
   * long of it the body has faced that way (`RUN_SWITCH.settled`, `RUN_SWITCH.top`).
   */
  capped: number;
  faced: number;
  /**
   * The pelvis's facing over the walk's sway, rad: followed with the time constant
   * `RUN_SWITCH.sway` while the walk asked stands past the run's pace, the pelvis's own until then.
   */
  facing: number;
  /** How many times the run has landed since it began (`RUN_SWITCH.landings`), and the sole that landed last: a sole that
   * touches down again before the other has landed has bounced in its stance, and has not landed. */
  ran: number;
  landed: Side;
  /** Running: the heading, rad, its turn, rad/s, and the way asked at the last step, rad; and the pace it is asked, m/s. */
  heading: number;
  spin: number;
  face: number;
  pace: number;
  /** The pelvis's turn as the last step found it, for what the run asks of the body's assist (`gaitAssist`). */
  assisted: GaitAssistMemory;
  /** What the run left undone of its last goal (`Locomotion.unmet`, `RUN_LEAVES`). */
  unmet: { fields: readonly LegsField[]; centre: number; height: number };
}

/** The gait's complete motion state, including the cycle's current phase and requested pace. */
export interface WalkRunState {
  readonly legs: object;
  readonly walkRun: WalkRunMemory;
  readonly run: RunCycleMemory;
}

/** The fields of a legs goal the run does not carry out: it holds no carriage, gait by name or stance of the stance's. */
const RUN_LEAVES = maskOf(["carriage", "gait", "feet", "height", "heading", "centre", "pose", "swing", "halt"]);

/**
 * **The walk and the run**: a locomotion skill (`Locomotion`) that walks by the stance's own walk
 * (`locomotion`: capture-point steps it plans itself) and runs by a run that tracks a person's
 * cycle (`runCycle`), driving the legs itself (`LegsDrive`).
 *
 * Asked past `run` a way near enough the face asked (`RUN_WAY`), the walk turns the body to face
 * that way and goes it at what its legs and its envelope hold, and once the body faces it and has
 * come up to that pace or the run's, or the walk asked has stood past it `RUN_SWITCH.top` s, the
 * run takes over as the stance's next step lands, from that foot, at the pace the body goes;
 * running, it goes the way asked, turning only by its heading, and a run landing gives the legs
 * back to the stance's walk once the pace asked has come down under the run's, or the way asked has
 * gone round past `RUN_WAY`, and the body has slowed to it (`RUN_SWITCH`). The stance takes the
 * body up as it is, moving (`Locomotion.resume`). Asked to stand while running, the run brakes and
 * the walk stops the body.
 *
 * Its envelope is its run's (`walkRunEnvelope`, or `envelope`), and it stops as `stops` says,
 * as measured (`measuredStops`: its walk's stretch under the pace its walk is held under, `run`,
 * then its run's); where none is given, its walk's and its run's, each at `RUN_STOPPING` with no
 * lag. A run whose envelope holds it no faster forward than the stance's walk's
 * (`Body.envelope`) is not run, and it walks by that envelope, stopping as its walk does. Its
 * settings and the run's are taken scaled to the body's leg (`scaledGait`, `legOf`) from the leg
 * they were set for, and quickened by its haste (`quickness`), as the run's envelope is; so is
 * the stride its walk steps by, `stride` (the stance's own, `STANCE_GAIT`, where none is given)
 * with `steps` laid over it.
 * The optional first-lift entry takes the first clear swinging foot after facing settles,
 * beginning the cycle on the opposite planted sole; landing entry waits for a walking landing.
 * With `onItsWay`, the run is entered only asked a way it runs on (`RUN_WAY` of the face asked,
 * as running asks): without it, a way off the face asked enters a run that runs no pace, its cycle
 * stepping in place from the body as the walk left it until it lands.
 */
export function walkRun(
  body: Body,
  given: WalkRunSettings = WALK_RUN,
  givenRun: RunCycleSettings = WALK_RUN_CYCLE,
  { braking = givenRun, stride = STANCE_GAIT, steps = {}, envelope, entry = "landing", trim, steer, stops, onItsWay = false }: {
    readonly braking?: RunCycleSettings;
    readonly stride?: GaitTuning;
    readonly steps?: Partial<GaitTuning>;
    readonly envelope?: StanceEnvelope;
    readonly stops?: readonly GaitStop[] | null;
    readonly onItsWay?: boolean;
    readonly entry?: "landing" | "first-lift";
    readonly trim?: RunTrim;
    readonly steer?: RunSteering;
  } = {},
): Locomotion & { readonly state: WalkRunState } {
  if (entry !== "landing" && entry !== "first-lift") throw new Error("run entry is landing or first-lift");
  if (!validWalkRun(given)) {
    throw new Error(
      "a walk and run needs every setting finite, its run, turns and leg positive, timed to its haste to the power 0, 1/2 or 1",
    );
  }
  if (!validRunCycle(givenRun)) {
    throw new Error("a run cycle needs every setting finite, its times and the cycle's positive and its shares of strength within (0, 1]");
  }
  if (!validRunCycle(braking)) throw new Error("a braking cycle needs the run cycle's complete valid settings");
  if (!validGaitTuning({ ...stride, ...steps })) throw new Error("a travel stride needs complete valid gait settings");
  if (envelope !== undefined && !validStanceEnvelope(envelope)) {
    throw new Error("a travel envelope needs finite nonnegative limits and ordered turn speeds");
  }
  const k = legOf(body.built.spec) / given.leg;
  const quick = quickness(hasteOver(body.built.spec), given.hasted);
  const settings = scaledGait(given, k, quick);
  const running = scaledGait(givenRun, k, quick);
  const brakes = scaledGait(braking, k, quick);
  const cycle = runCycle(body, running, legOf(body.built.spec), quick, brakes, { trim, steer });
  const steady = gaitAssist(body.assist, [...body.built.segments.values()].reduce((sum, segment) => sum + segment.rigid.mass, 0));
  const aim = { heading: 0, lean: 0, bank: 0 };
  const runEnvelope = envelope ? quickened(envelope, quick) : body.envelope ? quickened(walkRunEnvelope(body.built.spec), quick) : null;
  const travelStride = scaledStride({ ...stride, ...steps }, k, quick);
  // A run whose envelope holds it no faster forward than the walk's holds the walk is not run: the walk and run walks.
  const may = runEnvelope === null || body.envelope === null || runEnvelope.ways.forward.value > body.envelope.ways.forward.value;
  const pacedBy = may ? runEnvelope : body.envelope;
  const feet = stanceFeetOf(body.built.spec);
  const legs = locomotion(feet, pacedBy, { segments: stanceSegmentsOf(body.built.spec), builtFooting: standingFooting(body.built),
    gait: () => travelStride });
  /** Whether the ground bore the foot on `side` in the last step (`StanceEnd.touching`). */
  const ends = { left: footOn(body.built.spec, "left"), right: footOn(body.built.spec, "right") };
  const touching = (view: BodyView, side: Side): boolean => view.stance.ends[ends[side]]!.touching;
  const memory: WalkRunMemory = { running: false, swinging: null, bearing: null, capped: 0, faced: 0, facing: 0, ran: 0, landed: "left",
    heading: 0, spin: 0, face: 0, pace: 0,
    assisted: { root: new Quaternion(), read: false, request: { force: new Vector3(), moment: new Vector3() } }, unmet: { ...ALL_MET } };
  const state = { legs: legs.state, walkRun: memory, run: cycle.state };

  /** The stance's walk takes the legs, and the body up as it is, from the run or from another skill (`Locomotion.resume`). */
  const walkOn = (view: BodyView, heading?: number): void => {
    steady.rest(memory.assisted);
    memory.running = false;
    memory.swinging = null;
    memory.bearing = null;
    memory.capped = 0;
    memory.faced = 0;
    memory.facing = view.stance.facing;
    memory.pace = 0;
    legs.resume(view, heading);
  };
  /** The run begins from the body as it is, the sole `landed` bearing alone, the heading the walk's, asked the way `toward`. */
  const runFrom = (view: BodyView, landed: Side, toward: number): void => {
    memory.running = true;
    memory.ran = 0;
    memory.landed = landed;
    memory.heading = legs.heading;
    memory.spin = 0;
    memory.face = toward;
    cycle.begin(view, memory.heading, landed);
  };
  /** The run's heading this step: toward the way asked, at the turn the run takes at the pace it goes (`WalkRunSettings.turn`). */
  const turnToward = (view: BodyView, toward: number, dt: number): void => {
    const v = view.stance.velocity;
    const going = Math.max(memory.pace, Math.sqrt(v.x * v.x + v.z * v.z));
    const turn = wrap(toward - memory.heading);
    const turning = wrap(toward - memory.face) / dt;
    memory.face = toward;
    const most = Math.min(settings.turn, going > 0 ? settings.swerve / going : Infinity);
    const closing = Math.sqrt(2 * settings.turnRate * Math.abs(turn));
    // The turn wanted: the way's own, and on to close on it as fast as a turn slowing at `turnRate` stops on it. A faster turn the
    // same way is taken at once; a slower one, or one the other way, is come to at that.
    const wanted = Math.max(-most, Math.min(most, Math.max(-most, Math.min(most, turning)) + (turn < 0 ? -closing : closing)));
    const change = settings.turnRate * dt;
    if (wanted * memory.spin >= 0 && Math.abs(wanted) >= Math.abs(memory.spin)) memory.spin = wanted;
    else memory.spin += Math.max(-change, Math.min(change, wanted - memory.spin));
    const step = memory.spin * dt;
    // A step that would pass the way asked lands on it.
    if (turn > 0 ? step >= turn : turn < 0 ? step <= turn : true) {
      memory.heading += turn;
      memory.spin = turn / dt;
    }
    else memory.heading += step;
  };
  /**
   * The walk the stance is asked, where it runs: forward no faster than the run's pace, its way kept. A stance walk asked past
   * what it holds sets its steps for a pace it does not make, and comes up to less than it would at its own.
   */
  const walkable = (asked: readonly [number, number] | null): readonly [number, number] | null =>
    may && asked && asked[0] > settings.run ? [settings.run, asked[1] * settings.run / asked[0]] : asked;
  /**
   * Whether the way `asked` is one it runs (`RUN_WAY`): along the legs' heading `heading`, and with
   * `onItsWay`, the face asked `face` too, as running asks.
   */
  const runsWay = (asked: readonly [number, number] | null, heading: number, face: number): boolean =>
    asked !== null && Math.abs(atan2(asked[1], asked[0])) <= RUN_WAY
    && (!onItsWay || Math.abs(wrap(heading + atan2(asked[1], asked[0]) - face)) <= RUN_WAY);

  return {
    state,
    supports: legs.supports,
    get lower() { return legs.lower; },
    envelope: pacedBy,
    // Running, it goes along its heading, turning onto the way asked (`turnToward`): its pace is read along it.
    get turnsOnto() { return memory.running; },
    // Unmeasured, its two stretches, its walk's under its switch and its run's, are braked as its run is, with no lag: braked as its
    // walk stops under its switch, or after its walk's lag alone, the Warrior's knockouts within 60 s are 0.40 to 0.50 against 0.68,
    // its downs a bout 2.6 to 2.9 against 1.6, most as its walk takes a body backing off at speed from its back step.
    stops: may
      ? stops ?? deepFreeze([{ below: settings.run, lag: 0, rates: RUN_RATES }, { below: Infinity, lag: 0, rates: RUN_RATES }])
      : legs.stops,
    get heading() { return memory.running ? memory.heading : legs.heading; },
    get pace() { return memory.running ? memory.pace : legs.pace; },
    get reference() { return legs.reference; },
    get placed() { return !memory.running && legs.placed; },
    get unmet() { return memory.running ? memory.unmet : legs.unmet; },
    resume: walkOn,
    goal(view, goal, dt): LegsDrive {
      const inputHeading = memory.running ? memory.heading : legs.heading;
      const s = view.stance;
      const v = s.velocity;
      const asked = goal.walk;
      const face = goal.face;
      if (goal.footing) {
        if (memory.running) walkOn(view);
        return legs.goal(view, goal, dt);
      }
      if (view.down) {
        if (memory.running) walkOn(view);
        return legs.goal(view, { ...goal, walk: null }, dt);
      }
      if (!memory.running) {
        const h = legs.heading;
        const along = v.x * sin(h) + v.z * cos(h);
        const speed = asked ? Math.sqrt(asked[0] * asked[0] + asked[1] * asked[1]) : 0;
        memory.capped = may && runsWay(asked, inputHeading, face) && speed > settings.run + RUN_SWITCH.past ? memory.capped + dt : 0;
        // A step of the stance's walk ends as its foot lands: the run takes over from that foot. A step
        // whose landing was given up in the air has not landed until its sole is on the ground.
        let landed: Side | null = null;
        if (s.phase === "swing") memory.swinging = s.own ? feet[s.own.foot]! : null;
        else if (memory.swinging !== null && touching(view, memory.swinging)) {
          landed = memory.swinging;
          memory.swinging = null;
        }
        // Entering the run, the walk keeps its requested world direction while turning to face it.
        memory.facing = memory.capped > 0 ? memory.facing + wrap(s.facing - memory.facing) * Math.min(1, dt / RUN_SWITCH.sway) : s.facing;
        const way = memory.capped > 0 ? inputHeading + atan2(asked![1], asked![0]) : face;
        const facing = Math.abs(wrap(way - memory.facing)) <= RUN_SWITCH.facing;
        memory.faced = memory.capped > 0 && facing ? memory.faced + dt : 0;
        if (landed && memory.capped > 0 && memory.faced >= RUN_SWITCH.settled && Math.abs(wrap(way - s.facing)) <= RUN_SWITCH.swayed
          && (along >= Math.min(settings.run, legs.pace) - RUN_SWITCH.short || memory.faced >= RUN_SWITCH.top)) {
          memory.bearing = landed;
        }
        if (entry === "first-lift" && memory.bearing === null && memory.capped > 0 && memory.faced >= RUN_SWITCH.settled
          && Math.abs(wrap(way - s.facing)) <= RUN_SWITCH.swayed && s.phase === "swing" && s.own) {
          const swung = feet[s.own.foot];
          if (swung && touching(view, otherSide(swung)) && !touching(view, swung)) memory.bearing = otherSide(swung);
        }
        // A sole that leaves the ground again before it bears alone has not landed; one asked no longer to run waits no more.
        if (memory.bearing !== null && !touching(view, memory.bearing)) {
          memory.swinging = memory.bearing;
          memory.bearing = null;
        }
        if (memory.capped === 0) memory.bearing = null;
        if (memory.bearing !== null && !touching(view, otherSide(memory.bearing))) {
          runFrom(view, memory.bearing, way);
          memory.bearing = null;
        }
        else return legs.goal(view, { ...goal, walk: walkable(asked), face: way }, dt);
      }
      // Running: along the heading, turning toward the way asked, at what the run's envelope holds; braking to turn round past
      // `RUN_ROUND`, and, asked to stand or a way it does not run, along the heading as it is. Asked slower than its walk takes over
      // at (`RUN_SWITCH.below` under `run`), it brakes as asked to stand, its stride no slower than
      // its slowest cycle's, and its walk takes the pace asked.
      const speed = asked ? Math.sqrt(asked[0] * asked[0] + asked[1] * asked[1]) : 0;
      const holds = asked && pacedBy ? gaitPace(pacedBy, asked[0], asked[1], true, REACH) : Infinity;
      const share = speed > holds ? holds / speed : 1;
      const requested = asked ? inputHeading + atan2(asked[1], asked[0]) : memory.heading;
      const on = asked !== null && Math.abs(wrap(requested - face)) <= RUN_WAY && Math.abs(wrap(requested - memory.heading)) <= RUN_ROUND;
      const toward = on ? requested : memory.heading;
      memory.pace = on && speed * share > settings.run - RUN_SWITCH.below ? speed * share : 0;
      if (on) turnToward(view, toward, dt);
      else memory.spin = 0;
      const h = memory.heading;
      const driven = cycle.drive(view, dt, h, memory.pace);
      memory.unmet.fields = fieldsOf(setIn(goal, RUN_LEAVES));
      const landing = driven.landed !== null && driven.landed !== memory.landed;
      if (landing) {
        memory.landed = driven.landed!;
        memory.ran += 1;
      }
      if (landing && memory.ran >= RUN_SWITCH.landings && memory.pace <= settings.run - RUN_SWITCH.below
        && Math.sqrt(v.x * v.x + v.z * v.z) <= Math.max(settings.run, memory.pace === 0 ? brakes.stepBrake ?? 0 : 0)) {
        walkOn(view);
        return legs.goal(view, goal, dt);
      }
      // What the body's steadiness gives the run (`gaitAssist`): its pelvis as its stance hip last held it.
      aim.heading = h;
      aim.lean = cycle.state.lean;
      aim.bank = cycle.state.bank;
      const assist = steady.ask(view, aim, memory.assisted, dt);
      return {
        kind: "drive",
        posture: driven.posture,
        pushes: driven.pushes,
        ...(driven.paths ? { paths: driven.paths } : {}),
        ...(assist ? { assist } : {}),
      };
    },
  };
}
