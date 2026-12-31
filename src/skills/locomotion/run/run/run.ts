import type { GaitStop, LegsDrive, Locomotion } from "../../../framework/locomotion-part.ts";
import { measuredStops, runEnvelope } from "../../shared/measured.ts";
import { feetOf, footOn, standingFooting } from "../../../../control/support.ts";
import { Quaternion, Vector3 } from "../../../../core/math/vector.ts";
import type { Body, BodyView } from "../../../../control/body.ts";
import type { Quantity } from "../../../../core/quantity.ts";
import { gaitPace, quickened, validWalkEnvelope, type WalkEnvelope } from "../../../../control/balance/walk-envelope.ts";
import { hasteOver } from "../../../../core/bodies/human/attributes.ts";

import { atan2, cos, sin } from "../../../../core/math/real.ts";
import { wrap } from "../../../../core/math/turn.ts";
import { locomotion } from "../../shared/locomotion.ts";
import { gaitAssist, type GaitAssistMemory } from "./gait-assist.ts";
import { runCycle, validRunCycle, type RunCycleMemory, type RunCycleSettings, type RunTrim, type RunSteering } from "./cycle-run.ts";
import { quickness, scaledGait, scaledStride } from "./gait-scale.ts";
import { legOf } from "../../shared/leg.ts";
import { BALANCE_STEP, validStepTuning, type StepTuning } from "../../../../control/balance/tuning.ts";
import { deepFreeze } from "../../../../core/state.ts";
import { ALL_MET, fieldsOf, maskOf, setIn, type LegsField } from "../../../framework/skill.ts";
import type { Side } from "../../../../core/bodies/bilateral.ts";
import { frontOf } from "../../../../core/bodies/front.ts";
import { handover, RUN_SWITCH, RUN_WAY, type HandoverMemory } from "./handover.ts";

/** **The walk and run's settings** (`runMotion`): when it runs, and how its heading turns running. */
export interface RunSettings {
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
 * set it at (`RUN_CYCLE`), and its heading turning as the run was searched turning, set for
 * the Warrior's leg.
 */
export const RUN_SETTINGS: RunSettings = Object.freeze({ run: 0.8614, turn: 2, swerve: 1.6, turnRate: 2, leg: 0.8815024260685317,
  hasted: 0 });

/**
 * The run the walk and run takes unless told otherwise, set for the Warrior's leg: `RUN_CYCLE`'s
 * lateral, lean, stance, swing and timing settings searched on the walk and run's handover, with
 * the pace it begins at (`RUN_SETTINGS.run`; `research/skills/locomotion/run/run-cycle-search.mjs`
 * before it played the run's drill, in the guard, on the Warrior, the Rogue and the skeleton,
 * running and stopping, empty-handed and with the club, still and in a gust), the rest
 * `RUN_CYCLE`'s.
 */
export const RUN_CYCLE: RunCycleSettings = Object.freeze({
  blend: 0.4708, gainsFrom: 4.3006, swingGain: 0.0932, cadenceGain: 0.0777, short: 0.1548, period: 0.985, accel: 1.115, brake: 0.473,
  ahead: 0.4603,
  lean: 0.3425, pelvis: 0.1941, leanGain: 0.1545, leanMost: 0.113, bank: 0.526, hold: 0.9742, settle: 0.1323, stance: 0.7308, swing: 0.8783,
  ankle: 0.7883,
  cv: 0.2649, cd: 0.0183, late: 0.798, paceGain: 0.0461, paceMost: 0.0228,
  contact: 0.1263, gainSide: 0.0513, width: 0.1861, cdSide: 0.2159, cvAnkleSide: -0.1302,
  kneeAdd: -0.152, ankleAdd: 0.0165, hipAdd: 0.0376, early: 0.2686, wait: 0.0051, arms: 0.6842, elbow: 1.5504,
});

/** Whether `settings` are a walk and run's: each finite, its run, turns and leg positive, timed to its haste to the power 0, 1/2 or 1. */
export function validRun(settings: RunSettings): boolean {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return false;
  const { run, turn, swerve, turnRate, leg, hasted } = settings;
  const keys = Object.keys(RUN_SETTINGS);
  return Object.keys(settings).length === keys.length && keys.every(key => Object.hasOwn(settings, key))
    && [run, turn, swerve, turnRate, leg].every((x) => Number.isFinite(x) && x > 0)
    && [0, 0.5, 1].includes(hasted);
}

/**
 * How fast the walk and run is braked where it runs, m/s²: under
 * its run's `brake`, since the run goes faster than the pace asked and slows from it late. Set so
 * that a run to a place stops close past it with how long it goes on before it slows counted in, so
 * it states no lag of its own (`GaitStop.lag`); a higher rate overshoots.
 */
const RUN_STOPPING = 0.2;

/** A stop at `RUN_STOPPING`, taken to stop on its place: how the walk and run is braked. */
const RUN_RATES: GaitStop["rates"] = deepFreeze([{ stopping: RUN_STOPPING, past: 0 }]);

/**
 * How fast a run that begins from a walk (`runMotion`'s `slow`) is braked to stop on its place while it runs, m/s²; while it walks
 * (`RUNS_FROM`), as the walk stops. Of 48 orders each, it is at a place 7 m off in 4.3 s and 14 m off in 7.0, falling 0 and 2 times;
 * walking, in 5.5 and 10.1, falling at none.
 */
const FROM_WALK_STOPPING = 0.5;

/**
 * How fast such a run is braked for a corner, m/s²: asked a pace there that it runs at, it is not slowed by its walk's steps as at a stop,
 * and braked at `FROM_WALK_STOPPING` it comes to a corner of 45 degrees at 2.0 m/s, and goes on past it; at 0.28, at 1.7. Two legs of 7 m
 * with a corner of 45 or 90 degrees between take 9.5 and 9.9 s so, falling 2 times of 48 each; walking, 11.1 and 11.5, at none.
 */
const FROM_WALK_CORNERING = 0.25;

/**
 * How fast the body goes, m/s, for a run that begins from a walk to step by its run's stride: slower, it steps by its walk's.
 * Run from the first step, 12 of 96 plays of a straight way fell; from here, 1 or 2.
 */
const RUNS_FROM = 0.9;

/**
 * A run that begins from a walk, going more than `within` rad off the way asked, is asked no more than `pace` m/s until it goes that way:
 * on 48 ways of three legs of 8 to 14 m, 42 with no fall, 33 where it was asked its run through its corners. Slower than `going` m/s
 * the body goes no way to speak of. With `within` 0.25 a run was braked to a walk's pace in its stride on a bend of 20 degrees: 11 of 48
 * fell there and the rest were at its end in 9.2 s, where 5 of 48 here, in 7.9. `pace` is under `RUNS_FROM`: held to a pace it runs at,
 * whose steps take nothing off what it goes across its way, it went on beside its way at that pace.
 */
const TURNS_ONTO = Object.freeze({ within: 0.5, pace: 0.8, going: 0.4 });

/**
 * A run that begins from a walk, going `off` rad or more off the way asked, is first asked on the way it goes, facing it, at `pace` m/s,
 * until it steps by its walk, which turns, here under `from` m/s in place of `RUNS_FROM`: its flying steps land along its way and
 * take nothing off what it goes across it. Told a new way each 1 to 3 s at 2 m/s, it fell 8.6 times a minute asked the new way at
 * once; asked to stand in place of `pace`, 1.1, and not facing the way it goes, 4.1. With `from` at 0.9 it falls 0.28 times a minute, as
 * its walk (0.30), and here 0.50, but on short ways it drifted beside its way at that pace for seconds; at 1.2, 0.90.
 */
const BRAKES_FIRST = Object.freeze({ off: 0.5, pace: 0.5, from: 1.05 });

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

/** **What the walk and run remembers**, besides the balance's legs' own (`locomotion`) and the run's (`runCycle`). */
interface RunMemory extends HandoverMemory {
  /** Running: the heading, rad, its turn, rad/s, and the way asked at the last step, rad; and the pace it is asked, m/s. */
  heading: number;
  spin: number;
  face: number;
  pace: number;
  /** The way the body goes, m/s, its velocity evened over `evened` s (`runMotion`): its steps sway it 15 degrees to each side. */
  goes: { x: number; z: number };
  /** The pelvis's turn as the last step found it, for what the run asks of the body's assist (`gaitAssist`). */
  assisted: GaitAssistMemory;
  /** What the run left undone of its last goal (`Locomotion.unmet`, `RUN_LEAVES`). */
  unmet: { fields: readonly LegsField[]; centre: number; height: number };
}

/** The gait's complete motion state, including the cycle's current phase and requested pace. */
export interface RunState {
  readonly legs: object;
  readonly runMotion: RunMemory;
  readonly run: RunCycleMemory;
}

/** The fields of a legs goal the run does not carry out: it holds no carriage, gait by name or balance of the balance's. */
const RUN_LEAVES = maskOf(["carriage", "gait", "feet", "height", "heading", "centre", "pose", "swing", "halt"]);

/** The fields of a legs goal the run leaves undone while it runs (`RUN_LEAVES`), as a list (`Locomotion.leaves`). */
const RUN_LEFT = fieldsOf(RUN_LEAVES);
/**
 * **The walk and the run**: a locomotion skill (`Locomotion`) that walks by the balance's own walk
 * (`locomotion`: capture-point steps it plans itself) and runs by a run that tracks a person's
 * cycle (`runCycle`), driving the legs itself (`LegsDrive`).
 *
 * Asked past `run` a way near enough the face asked (`RUN_WAY`), the walk turns the body to face
 * that way and goes it at what its legs and its envelope hold, and once the body faces it and has
 * come up to that pace or the run's, or the walk asked has stood past it `RUN_SWITCH.top` s, the
 * run takes over as the balance's next step lands, from that foot, at the pace the body goes;
 * running, it goes the way asked, turning only by its heading, and a run landing gives the legs
 * back to the balance's walk once the pace asked has come down under the run's, or the way asked has
 * gone round past `RUN_WAY`, and the body has slowed to it (`handover`). The balance takes the
 * body up as it is, moving (`Locomotion.resume`). Asked to stand while running, the run brakes and
 * the walk stops the body.
 *
 * Its envelope is its run's (`runEnvelope`, on its balance variation: none where that variation
 * was measured on none; or `envelope`), and it stops by two stretches, its
 * walk's under the pace its walk is held under (`run`) and its run's, each at `RUN_STOPPING` with
 * no lag. A run whose envelope holds it no faster forward than the balance's walk's
 * (`Body.envelope`) is not run, and it walks by that envelope, stopping as its walk does. Its
 * settings and the run's are taken scaled to the body's leg (`scaledGait`, `legOf`) from the leg
 * they were set for, and quickened by its haste (`quickness`), as the run's envelope is; so is
 * the stride its walk steps by, `stride` (the balance's own, `BALANCE_STEP`, where none is given).
 * It enters the run at a walking landing or at the first clear lift (`entry`, `handover`). With `walks` its walk carries the body the
 * whole way, a stride that runs past its walk (`StepTuning.flies`), and holds its stop (`Locomotion.holdsStop`): the run never takes
 * the legs. With `slow` that way begins and ends at a walk: it steps by `slow` until the body goes `RUNS_FROM`, brakes along the way
 * it goes before it turns onto another (`BRAKES_FIRST`), turns onto it at a walk (`TURNS_ONTO`), and says it turns onto its way
 * (`Locomotion.turnsOnto`), so that its pace is read ahead. The way it goes is its velocity evened over `evened` s; 0, as it is.
 * It goes forward no faster than `top`, where given, whatever its envelope holds.
 */
export function runMotion(
  body: Body,
  given: RunSettings = RUN_SETTINGS,
  givenRun: RunCycleSettings = RUN_CYCLE,
  { braking = givenRun, stride = BALANCE_STEP, envelope, entry = "landing", trim, steer, walks = false, slow, evened = 0, top }: {
    readonly braking?: RunCycleSettings;
    readonly stride?: StepTuning;
    readonly envelope?: WalkEnvelope;
    readonly entry?: "landing" | "first-lift";
    readonly trim?: RunTrim;
    readonly steer?: RunSteering;
    readonly walks?: boolean;
    readonly slow?: StepTuning;
    readonly evened?: number;
    readonly top?: Quantity<number>;
  } = {},
): Locomotion & { readonly state: RunState } {
  if (entry !== "landing" && entry !== "first-lift") throw new Error("run entry is landing or first-lift");
  if (!validRun(given)) {
    throw new Error(
      "a walk and run needs every setting finite, its run, turns and leg positive, timed to its haste to the power 0, 1/2 or 1",
    );
  }
  if (!validRunCycle(givenRun)) {
    throw new Error("a run cycle needs every setting finite, its times and the cycle's positive and its shares of strength within (0, 1]");
  }
  if (!validRunCycle(braking)) throw new Error("a braking cycle needs the run cycle's complete valid settings");
  if (!validStepTuning(stride)) throw new Error("a travel stride needs complete valid gait settings");
  if (envelope !== undefined && !validWalkEnvelope(envelope)) {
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
  const measured = body.envelope ? runEnvelope(body.built.spec) : null;
  const held = envelope ?? measured;
  const topped = held && top && top.value < held.ways.forward.value ? { ...held, ways: { ...held.ways, forward: top } } : held;
  const cycleEnvelope = topped ? quickened(topped, quick) : null;
  const travelStride = scaledStride(stride, k, quick);
  const slowStride = slow ? scaledStride(slow, k, quick) : travelStride;
  /** The stride of this step (`RUNS_FROM`), set by each legs goal before the legs read it. */
  let strideNow = slowStride;
  // A run whose envelope holds it no faster forward than the walk's holds the walk is not run: the walk and run walks.
  const may = cycleEnvelope === null || body.envelope === null || cycleEnvelope.ways.forward.value > body.envelope.ways.forward.value;
  // One that begins from a walk turns its corners by its walk's steps, so by its walk's turns.
  const byWalk = slow && cycleEnvelope && body.envelope ? { ...cycleEnvelope, turns: body.envelope.turns } : cycleEnvelope;
  const pacedBy = may ? byWalk : body.envelope;
  const feet = feetOf(body.built.spec);
  // One that begins from a walk stops from its walk's pace as the walk of its carriage does.
  const slowStops = slow ? measuredStops(body.built.spec, "walk/square") : null;
  const legs = locomotion(feet, pacedBy, { front: frontOf(body.built.spec), builtFooting: standingFooting(body.built),
    stepwise: body.stepwise, gait: () => strideNow, ...(slowStops ? { stops: slowStops } : {}) });
  /** Whether the ground bore the foot on `side` in the last step (`FootReading.touching`). */
  const ends = { left: footOn(body.built.spec, "left"), right: footOn(body.built.spec, "right") };
  const touching = (view: BodyView, side: Side): boolean => view.legs.ends[ends[side]]!.touching;
  const memory: RunMemory = { running: false, swinging: null, bearing: null, capped: 0, faced: 0, facing: 0, ran: 0, landed: "left",
    heading: 0, spin: 0, face: 0, pace: 0, goes: { x: 0, z: 0 },
    assisted: { root: new Quaternion(), read: false, request: { force: new Vector3(), moment: new Vector3() } }, unmet: { ...ALL_MET } };
  const state = { legs: legs.state, runMotion: memory, run: cycle.state };
  const hands = handover(feet, touching, {
    run: settings.run, may: may && !walks, entry, stepBrake: brakes.stepBrake ?? 0,
  }, memory);

  /** The balance's walk takes the legs, and the body up as it is, from the run or from another skill (`Locomotion.resume`). */
  const walkOn = (view: BodyView, heading?: number): void => {
    steady.rest(memory.assisted);
    memory.running = false;
    memory.swinging = null;
    memory.bearing = null;
    memory.capped = 0;
    memory.faced = 0;
    memory.facing = view.legs.facing;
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
  /** The run's heading this step: toward the way asked, at the turn the run takes at the pace it goes (`RunSettings.turn`). */
  const turnToward = (view: BodyView, toward: number, dt: number): void => {
    const v = view.legs.velocity;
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
   * The walk the balance is asked, where it runs: forward no faster than the run's pace, its way kept. Balance walk asked past
   * what it holds sets its steps for a pace it does not make, and comes up to less than it would at its own. A walk that
   * carries the body the whole way (`walks`) is asked the walk asked: it runs past its walk.
   */
  const walkable = (asked: readonly [number, number] | null): readonly [number, number] | null =>
    may && !walks && asked && asked[0] > settings.run ? [settings.run, asked[1] * settings.run / asked[0]] : asked;
  /** The walk `asked`, no faster than `TURNS_ONTO.pace` while the body goes another way. */
  const turnedOnto = (asked: readonly [number, number] | null): readonly [number, number] | null => {
    if (!asked) return asked;
    const v = memory.goes;
    const speed = Math.sqrt(asked[0] * asked[0] + asked[1] * asked[1]);
    if (speed <= TURNS_ONTO.pace || Math.sqrt(v.x * v.x + v.z * v.z) <= TURNS_ONTO.going) return asked;
    const off = wrap(legs.heading + atan2(asked[1], asked[0]) - atan2(v.x, v.z));
    const share = Math.abs(off) > TURNS_ONTO.within ? TURNS_ONTO.pace / speed : 1;
    return [asked[0] * share, asked[1] * share];
  };
  /** The way the body goes, rad, where a run that begins from a walk goes `BRAKES_FIRST.off` or more off the walk `asked`, else null. */
  const astray = (asked: readonly [number, number] | null): number | null => {
    if (!slow || !asked) return null;
    const goes = atan2(memory.goes.x, memory.goes.z);
    return Math.abs(wrap(legs.heading + atan2(asked[1], asked[0]) - goes)) > BRAKES_FIRST.off ? goes : null;
  };

  /** Its two stretches, its walk's, as its walk stops, and its run's, braked at `stopping` m/s² with no lag. */
  const brakedAt = (stopping: number): readonly GaitStop[] =>
    deepFreeze([{ ...legs.stops[0]!, below: RUNS_FROM }, { below: Infinity, lag: 0, rates: [{ stopping, past: 0 }] }]);
  // Its two stretches, its walk's under its switch and its run's, are braked as its run is, with no lag: braked as its
  // walk stops under its switch, or after its walk's lag alone, the Warrior's knockouts within 60 s are 0.40 to 0.50 against 0.68,
  // its downs a bout 2.6 to 2.9 against 1.6, most as its walk takes a body backing off at speed from its back step.
  const stops = !may ? legs.stops : slow ? brakedAt(FROM_WALK_STOPPING)
    : deepFreeze([{ below: settings.run, lag: 0, rates: RUN_RATES }, { below: Infinity, lag: 0, rates: RUN_RATES }]);

  return {
    state,
    supports: legs.supports,
    get lower() { return legs.lower; },
    envelope: pacedBy,
    // Running, it goes along its heading, turning onto the way asked (`turnToward`): its pace is read along it.
    get turnsOnto() { return memory.running || slow !== undefined; },
    stops,
    slows: may && slow ? brakedAt(FROM_WALK_CORNERING) : stops,
    get heading() { return memory.running ? memory.heading : legs.heading; },
    get pace() { return memory.running ? memory.pace : legs.pace; },
    get reference() { return legs.reference; },
    get placed() { return !memory.running && legs.placed; },
    get unmet() { return memory.running ? memory.unmet : legs.unmet; },
    leaves: RUN_LEFT,
    ...(walks ? { holdsStop: true } : {}),
    gait: null, gaits: null, limitsOf: () => null,
    resume: walkOn,
    goal(view, goal, dt): LegsDrive {
      const inputHeading = memory.running ? memory.heading : legs.heading;
      const { velocity } = view.legs;
      const kept = evened > dt ? 1 - dt / evened : 0;
      memory.goes.x = memory.goes.x * kept + velocity.x * (1 - kept);
      memory.goes.z = memory.goes.z * kept + velocity.z * (1 - kept);
      const aside = astray(goal.walk ?? null);
      const runsFrom = aside === null ? RUNS_FROM : BRAKES_FIRST.from;
      strideNow = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z) < runsFrom ? slowStride : travelStride;
      const goes = strideNow === slowStride ? null : aside;
      const asked = goes !== null
        ? [BRAKES_FIRST.pace * cos(goes - legs.heading), BRAKES_FIRST.pace * sin(goes - legs.heading)] as const
        : slow ? turnedOnto(goal.walk ?? null) : goal.walk;
      const face = goes ?? goal.face;
      if (goal.footing) {
        if (memory.running) walkOn(view);
        return legs.goal(view, goal, dt);
      }
      if (view.down) {
        if (memory.running) walkOn(view);
        return legs.goal(view, { ...goal, walk: null }, dt);
      }
      if (!memory.running) {
        const { way, from } = hands.fromWalk(view, asked, face, legs.heading, legs.pace, dt);
        if (from === null) return legs.goal(view, { ...goal, walk: walkable(asked), face: way }, dt);
        runFrom(view, from, way);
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
      if (hands.toWalk(view, driven.landed, memory.pace)) {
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
        ...(assist ? { assist } : {}),
      };
    },
  };
}
