/**
 * **Where a body's feet go**, read as it plays, in a drill trial (`research/drill-trials.mjs`) and in
 * a bout (`hub/lapses.mjs`) by the same rules, so a stub in a drill is a stub in a bout. From balance's
 * own reading (`BalanceReading`) and the balance goal its motor was last given (`MotorState.standing`):
 *
 * - **its landings**: each time a foot met the ground (`touching` turned on; off for less than
 *   `GAP` it is the same touch), with each that **slid** farther than `SLID` kept: when, which foot,
 *   how far it slid at the most, how long the ground bore it, where balance was in its step, how far
 *   from the aim of balance's own step it met the ground (null where it was no step of balance's
 *   own), what was being done and, where it touched during a swing of balance's own steps, that
 *   swing's lift (below). One that slid farther than `STUB` is a **stub**: a foot that meets the
 *   ground before it is set down and goes on along it (`hub/lapses.mjs` says how `STUB` was set).
 *   Beside them, how far from its step's aim each landing of balance's own steps met the ground;
 * - **its landings at a run** (`FastLanding`): each landing made while a walk is asked with its
 *   centre going `FAST` or faster over the ground: the landing knee's bend as it touches, its
 *   sole's height as the feet that bore the body left the ground and the flight since, how fast its
 *   sole came down and went on over the ground just before, and the centre's height and sinking;
 * - **each swing's lift**: each swing of balance's own steps, at the swing's middle (its planned
 *   time's half, or its end where it ended sooner), its sole's middle over where it last stood
 *   level, the height a step asks (`SwingGoal.lift`), and its sole's lowest corner over where that
 *   stood level, the height that drags: a foot pitched heel down drags its heel with its middle
 *   centimetres up (where it stood level, as a sole up on its toes stands its corners over the
 *   floor: read from there, a launched swing's lift read a centimetre low);
 *   and the lowest corner's highest over the swing, beside the lift asked, cm;
 * - **each start**: from a walk asked of a body standing (going slower than `MOVING`), the seconds
 *   and the landings until its centre goes the way asked within `NEAR` of the pace asked, and the
 *   seconds it stood on both feet before a foot first left the ground; null
 *   seconds where the play ended first. A start whose walk is withdrawn first is none: in a bout the
 *   Mind changes its pick many times a minute; and each start read on while a walk is asked (`Rise`):
 *   the seconds to each of `RISE_SPEEDS` and the ground covered by each of `RISE_COVERED`;
 * - **each stop**: from a walk asked to stop (no walk, or a halt) of a body going faster than
 *   `MOVING`, the seconds, the landings and the distance its centre went until it stood (slower
 *   than `STILL` for `HELD` seconds), and the most its pelvis turned off the heading asked in that
 *   time, deg; of its landings, those after balance's plan went slower than `STILL`: a stop's steps
 *   braking it and those settling it after; and the foot that landed last and where, along and across
 *   the heading asked from the other; null seconds where the play ended first. A stop a walk is asked
 *   again in first is none;
 * - **going backward when asked forward**: the seconds its centre went backward, over the last
 *   `OVER` seconds against the way its pelvis faced (within `CONE` of straight back), while the walk
 *   asked was ahead of the pelvis (within `CONE` of it);
 * - **the pace held along the walk asked**: over the seconds a walk is asked, how far its centre went
 *   the way asked against how far the walk asked would have taken it, m: a body that stands while
 *   asked to walk holds none of it; and the same once its start is over, with those seconds
 *   (`paced`): the pace it walks at against the pace asked, its start apart; and each walk asked
 *   alone (`walks`), from when it is asked to when it is not, its seconds and the same by the way it
 *   asked against the way its pelvis faced (within `CONE` of ahead, of straight back, or aside): a
 *   fight's walks, short and every way, told apart;
 * - **the legs' positive work**: while a walk is asked, the work each leg's hip, knee and ankle did
 *   where it did work, both legs, J: each freedom's torque over the last step by its speed
 *   (`MuscleReading.pulled`, `speed`), where it was above 0 (none where the muscles were not seen).
 *   A person's ankle does 54 % of it walking (Winter 1983).
 *
 * A body down ends every touch and every start and stop under way; a start or a stop it fell in has
 * null seconds. The soles' corners are read from the body by balance's own rule (`footStatesOf`).
 */
import type { BalanceGoal, BalanceReading } from "../control/balance/goal.ts";
import { Quaternion, Vector3 } from "../core/math/vector.ts";
import type { ReadBody, ReadJoint } from "../core/bodies/read-body.ts";
import { channelName, type MuscleReading } from "../core/bodies/muscle/driver.ts";
import { DOWN, footStatesOf, lowestCorner, soleMiddleToRef, type FootState } from "../control/support.ts";
import { atan2, cos, hypot, sin } from "../core/math/real.ts";
import { STANDARD_GRAVITY } from "../core/constants.ts";
import { jointAngles } from "../core/bodies/build/joint-state.ts";
import { massOf } from "../core/bodies/read-motion.ts";
import { PHYSICS_HZ } from "../core/world/world.ts";

const PI = Math.PI;

/**
 * A foot off the ground for less than `GAP`, s, is still on it; one that slid farther than `SLID`
 * while the ground bore it, m, is kept one by one, and farther than `STUB`, m, is a stub.
 */
export const GAP = 0.05;
export const SLID = 0.03;
export const STUB = 0.25;
/**
 * Travel is read over `OVER`, s; a body going faster than `MOVING`, m/s, is travelling; within `CONE`,
 * rad, of its facing it goes forward, within it of straight back, backward.
 */
export const OVER = 0.5;
export const MOVING = 0.25;
export const CONE = PI / 3;
/**
 * A landing with the centre going `FAST` or faster over the ground, m/s, is a landing at a run
 * (`FastLanding`); a knee bent less than `STRAIGHT`, deg, as it lands, lands straight
 * (`FeetBrief.landStraight`).
 */
export const FAST = 2.5;
const STRAIGHT = 30;
/** A walk asked slower than `ASKS`, m/s, is none. */
const ASKS = 0.05;
/** A start has reached the pace asked within `NEAR` of it, m/s. */
const NEAR = 0.1;
/**
 * A start's speeds read on to (`Rise`), m/s: a walk's top, a run's, and the run the Warrior is asked
 * at most; and the seconds from its start its ground covered is read at.
 */
export const RISE_SPEEDS: readonly number[] = [2, 3, 3.6, 4];
export const RISE_COVERED: readonly number[] = [1, 2, 3];
/** A stop has stood once its centre is slower than `STILL`, m/s, for `HELD`, s. */
const STILL = 0.1;
/**
 * A stop read from its order whether or not it stands (`Stop`): the speed it lost over its first `LOST_OVER` s, m/s, and the
 * seconds until its centre is slower than `SLOW`, m/s.
 */
const LOST_OVER = 1;
const SLOW = 0.15;
/** How many parts of a swing's time the ground's force along the walk is read by (`FeetRead.thrust`): sixths. */
const THRUST = 6;
/** The parts of a swing's time its push is read over, its first third; its brake, over the rest (`FeetBrief.push`, `brake`). */
const PUSHED = 2;
const HELD = 0.5;
/** How far back a swing's beginning reads the walk asked changing, s. */
const CHANGED = 0.5;

/**
 * A landing that slid: when, which foot, how far it slid, m, how long the ground bore it, s, balance's
 * step's phase, how far from its step's aim, m, what was being done, the lift of the swing that
 * landed it, and of one of balance's own swings of that foot whose middle came while the ground still
 * bore it, a swing dragged ([middle, lowest], cm), whether a blow or a clash met the body from
 * `FeetSeen.struck`'s while before it landed until it lifted, and the pace asked as it landed, m/s.
 */
export type Slid = readonly [
  time: number, foot: string, slid: number, seconds: number, phase: string, aim: number | null, doing: string | null,
  swing: readonly [middle: number, lowest: number] | null, dragged: readonly [middle: number, lowest: number] | null,
  struck: boolean, pace: number,
];
/**
 * A landing at a run, a foot meeting the ground while a walk is asked and the centre goes `FAST` or
 * faster over the ground, read the step it touches: when, which foot, its knee's bend, deg (null, a
 * foot with no sole to read a leg from); its sole's middle over where it last stood level, m, the
 * step after the last one another foot touched in (this step, where one touched the step before;
 * null, it has not stood level or none has touched); how fast its sole's middle came down, m/s, and
 * went the way the centre goes over the ground, m/s, from two steps before to the step before
 * (null, not read so long); the centre's height, m, and how fast it sinks, m/s; and the seconds
 * since another foot last touched, 0 where one does (null, none has).
 */
export type FastLanding = readonly [time: number, foot: string, knee: number | null, takeoff: number | null, down: number | null,
  slide: number | null, centre: number, sink: number, flight: number | null];
/**
 * A swing of balance's own steps: when it began, which foot, at its middle its sole's middle's lift and
 * its lowest corner's, the lowest corner's highest, and the lift asked, cm, whether it ended
 * before its middle, and as it began: the pace asked, m/s, the most the walk asked had changed over
 * the last `CHANGED` seconds, m/s, the seconds the other foot had been down (null, it was not),
 * what was being done, the share of the ground's force the command counted on that the swinging
 * foot bore the step before (`FootReading.asked`; null, none counted on), where the capture point
 * lay along the way from the other sole's middle to the swinging one's, 0 over the other, 1 over
 * the swinging, and balance's phase the step before; and its own goal: its time, s, how far its
 * sole's middle was asked to go, m, and which way against the way the pelvis faced, deg (0 ahead,
 * growing to the right, 180 back), and its knee's bend, deg; how far the pelvis turned about up over
 * it, deg; and at its
 * middle the swinging knee's bend and the other's, deg, how far the centre of mass had sunk since
 * it began, and how high its path asked the lowest corner then (`BalanceReading.swingPath`), cm
 * (null, it ended before its middle); and the most the corner fell short of the path over it, cm;
 * and the share of the body's weight the ground pushed up on the swinging foot as it began and the
 * most it did until the swing's middle (the contacts' impulses, as the physics gave them); and the
 * most share of their strength at their speed the swinging leg's hip's and knee's muscles pulled
 * until its middle (`MuscleReading.pulled`, `strength`; null where the muscles were not seen); and
 * the most share of the up force balance asked of its feet it asked of the swinging one until its
 * middle (`BalanceEnd.asked`; null, it asked none); and the most the swing asked its sole to speed up
 * upward until its middle, m/s² (`BalanceReading.swingAsk`), and the most share of the knee's
 * strength its motor's ceiling gave it (`MuscleReading.ceiling`; null where the muscles were not seen);
 * and the most share of its strength each freedom of the swinging hip pulled with, in the joint's
 * order, and the most any of the bearing leg's hip's did, until the middle (null, not seen); whether
 * it was a catch (`BalanceReading.recoveries` rose as it began); and how fast the walk asked as it
 * began went to the swinging foot's side of the facing, m/s (to the other side, below 0); and as it
 * began, how far the capture point lay from the other sole's middle to the swinging foot's side of
 * the facing and ahead along it, and how far the swinging sole's middle lay to its side, m (`aboutBearer`):
 * past both feet's spread on either side, whichever foot swings; and where the step was last aimed
 * and where its sole was as it ended, across from that sole to that side, and the capture point
 * then across from the sole set down toward the other foot, m (`landedOf`; below 0, outside it);
 * and where the pendulum alone puts the capture point at the step's planned landing, across from the
 * other sole's middle, the pressure held at that sole's edge toward the swinging foot (`foreseen`);
 * and where the step's own plan last put the capture point at its landing, across as its aim
 * (`WalkSwing.capture`, planned at its lift and kept as a walk's re-aims, planned again as a
 * transfer's does; null, a step that plans none, a catch's); and where it would have landed had the
 * leg reached the whole of it, across as its aim (`WalkSwing.wanted`, as it last re-aimed; null, as
 * the plan): whether a step that left the capture point outside its sole was cut short by its leg's
 * reach or aimed short; and its whole time as it last stood, s (`SwingGoal.seconds`): below its
 * time as it began, a swing landed sooner (`BalanceTuning.sooner`), and how long after its lift it
 * first was, s (null, never); whose it was as it began (`BalanceReading.whose`); how long it took,
 * s; where it was aimed at its middle and `AIMED_LATE` before it ended, across as its last aim;
 * and how far its sole ended short of its last aim along the way from where it lifted, and off
 * that way to either side, m: a swing cut off, or one that could not follow its aim; and as it
 * began, how far its capture point lay past where a catch steps (`BalanceReading.unheld`, m) and
 * whether a walk's pace had a step the leg reached as it was planned (`BalanceReading.reached`);
 * and how far its centre of mass rose over the stance it swung in, its highest less its lowest from
 * its lift to its landing, cm (a person's 4 to 5); and as it landed, where the capture point was
 * (`captureOf`'s rule, the step piece's pendulum) against where its plan put it at its lift
 * (`WalkSwing.capture` as it began: its re-aims forecast again on a horizon that shrinks to its
 * landing), ahead along the facing as it began and to its side, m (null, a step that plans none, or
 * one ended in a fall or the play's end): above 0 ahead, the body ran on past it; and the bearing
 * knee's most bend over it, deg, beside its bend at the middle (`stance`): the crouch a looker sees;
 * and at its middle the bearing hip's flexion, deg, and the upper trunk's lean forward along the facing
 * as it began from upright, deg (null, a swing with no middle); and whether it was launched, the foot
 * turned up about its front edge in the double support before it (`TransferSwing.peak`); and how far
 * the heading asked lay from the way the pelvis faced as it began, deg, to the right above 0 (null,
 * none asked); and how far its path went aside round the other foot as it began, m
 * (`BalanceReading.swingBow`), and whether the two feet pushed on each other before it ended. A joint's bend is read from straight:
 * its angle from the reference pose, which stands with each knee and hip a little bent, and that
 * pose's own (`DofSpec.bind`).
 */
export type Lift = readonly [
  time: number, foot: string, middle: number, lowest: number, highest: number, asked: number, short: boolean,
  pace: number, changed: number, bearing: number | null, doing: string | null, load: number | null, capture: number,
  prior: string | null, seconds: number, length: number, way: number, bent: number, yawed: number,
  knee: number | null, stance: number | null, sank: number | null, path: number | null, short: number,
  bore: number, boreMost: number, hipPull: number | null, kneePull: number | null,
  bearing: number | null, askUp: number, kneeCeiling: number | null,
  hipEach: readonly number[] | null, stanceHip: number | null, caught: boolean, aside: number,
  across: number, ahead: number, span: number, aimed: number, landed: number, captured: number | null,
  foreseen: number, planned: number | null, wanted: number | null, timed: number, sooner: number | null,
  whose: string | null, took: number, aimedMiddle: number, aimedLate: number, shortAlong: number, offWay: number,
  unheld: number | null, reached: boolean | null,
  rise: number, missAhead: number | null, missAside: number | null, stanceMost: number,
  stanceHip: number | null, lean: number | null, launched: boolean, turn: number | null,
  bowed: number, met: boolean,
];
/**
 * A start: when, the pace asked as it ended, m/s, the seconds to it (null, never reached), the
 * landings, and the seconds before a foot first left the ground (null, none did).
 */
export type Start = readonly [time: number, asked: number, seconds: number | null, steps: number, lifted: number | null];
/**
 * A start read on while a walk is asked: when, the most pace asked, m/s, the seconds until its centre
 * went the way asked within `NEAR` of each of `RISE_SPEEDS` (null, never), and how far it went that
 * way by each of `RISE_COVERED`, m (null, the walk was withdrawn or it went down first): how soon a
 * body gets going, and how far. Its pace asked may change on the way, as a walk handed to a run is
 * asked first at the walk's most and then at the run's.
 */
export type Rise = readonly [time: number, asked: number, reach: readonly (number | null)[], covered: readonly (number | null)[]];
/**
 * A stop: when, the pace it was going, m/s, the seconds to standing (null, never stood), the landings
 * and the distance, m, to then, the most its pelvis turned off the heading asked, deg, the most the
 * heading asked turned from the one asked as it began, deg, the landings after balance's plan went
 * slower than `STILL` (`settled`), and the foot that landed last (null, none) and where, m, along
 * and across the heading asked as it began (to its right) from the other foot; and, stood or not, the
 * speed it lost over its first `LOST_OVER` s (null, it ended first), the seconds until it went slower
 * than `SLOW` (null, never) and whether it went down.
 */
export type Stop = readonly [time: number, speed: number, seconds: number | null, steps: number, distance: number, twist: number,
  turned: number, settled: number, last: string | null, along: number | null, across: number | null, lost: number | null,
  slow: number | null, down: boolean];

/**
 * A spell balance's capture point lay past where its catch steps (`BalanceReading.unheld` above 0):
 * from when to when (null, it went down or the play ended), the most past, m, whose step was under
 * way and balance's phase as it began, and whose was the first of its own steps lifted in it (null,
 * none): a body going while no catch steps.
 */
export type Unheld = readonly [from: number, to: number | null, most: number, whose: string | null, phase: string, stepped: string | null];

/**
 * A walk asked: when it was first asked, its seconds asked, and how far its centre went the way
 * asked and how far the walk would have taken it, m, while the walk asked lay ahead of its pelvis,
 * aside, and back (`CONE`).
 */
export type Walk = readonly [from: number, seconds: number, aheadWent: number, aheadAsked: number,
  asideWent: number, asideAsked: number, backWent: number, backAsked: number];

/** **Where a body's feet went**, as `FeetReader.read` gives it. */
export interface FeetRead {
  /** How many times a foot met the ground, and each that slid farther than `SLID`. */
  readonly landings: readonly [number, readonly Slid[]];
  /** How far from its step's aim each landing of balance's own steps met the ground, m. */
  readonly aims: readonly number[];
  /** Each landing at a run (`FastLanding`). Absent from a play read before it was kept. */
  readonly fast?: readonly FastLanding[];
  readonly lifts: readonly Lift[];
  readonly starts: readonly Start[];
  readonly stops: readonly Stop[];
  /** Each spell its capture point lay past where a catch steps (`Unheld`). */
  readonly unheld: readonly Unheld[];
  /** The seconds it went backward while asked forward. */
  readonly backward: number;
  /** How far its centre went the way a walk asked while one was, and how far the walk asked would have taken it, m. */
  readonly held: readonly [went: number, asked: number];
  /** As `held`, once each start is over, m, and its seconds: the pace held against the pace asked. */
  readonly paced: readonly [went: number, asked: number, seconds: number];
  /** Each walk asked (`Walk`). Absent from a play read before it was kept. */
  readonly walks?: readonly Walk[];
  /** The positive work the legs' hips, knees and ankles did while a walk was asked, both legs, J. */
  readonly work: readonly [hip: number, knee: number, ankle: number];
  /**
   * Through balance's own swings while a walk was asked, by the sixth of its time a swing was in:
   * the impulse the ground gave the body along the walk asked, N s, and the seconds read (`THRUST`).
   * Absent from a play read before it was kept.
   */
  readonly thrust?: readonly (readonly [impulse: number, seconds: number])[];
  /** When it first went down, s; null, it did not. */
  readonly down: number | null;
  /** Each start read on (`Rise`). Absent from a play read before it was kept. */
  readonly rises?: readonly Rise[];
  /** What was under way as it went down: a start, a stop, a walk or a stand; absent, it did not. */
  readonly fellIn?: "start" | "stop" | "walk" | "stand";
}

/**
 * What one step shows the reader: the body, balance's reading, the root's turn, the balance goal its motor
 * carries, whether it is down, what is being done, and whether a blow or a clash has met the body
 * lately (a bout's `BEFORE`, `hub/lapses.mjs`; a drill, none).
 */
export interface FeetSeen {
  readonly body: ReadBody;
  readonly balance: BalanceReading;
  readonly rotation: Quaternion;
  readonly goal: BalanceGoal | null;
  /**
   * The walk the body is ordered, world (x, z), m/s, where what plays it knows one (a drill's script):
   * the walk asked where balance's goal is none or a pose, a gait of its own running the legs.
   */
  readonly ordered?: readonly [number, number] | null;
  readonly down: boolean;
  readonly doing: string | null;
  readonly struck?: boolean;
  /** The body's muscles, for how near their strength they pull (none, not read). */
  readonly muscles?: MuscleReading;
}

interface Touch {
  readonly name: string;
  readonly from: number;
  on: number;
  readonly x: number;
  readonly z: number;
  slid: number;
  readonly phase: string;
  readonly aim: number | null;
  readonly doing: string | null;
  /** The swing of balance's own steps under way as it touched, that foot's. */
  readonly swing: Swing | null;
  /** A swing of that foot whose middle came while the touch lasted. */
  dragged: Swing | null;
  struck: boolean;
  readonly pace: number;
}

interface Foot {
  touch: Touch | null;
  was: boolean;
  /**
   * Its sole's middle's and lowest corner's heights as the ground last bore it level (`level`), m:
   * the floor a swing's lift is read from.
   */
  ground: readonly [number, number] | null;
  /** Its sole's middle the step before and the step before that, each with its time: `[time, x, y, z]`; null, not read yet. */
  before: readonly [number, number, number, number] | null;
  earlier: readonly [number, number, number, number] | null;
  /**
   * Whether another foot touched the step before, when one last did, s (null, none has), and its own
   * sole's middle over `ground` the step after one did, m (null, it has not stood level): where its
   * sole is as the feet that bore the body leave the ground.
   */
  borne: boolean;
  bearer: number | null;
  takeoff: number | null;
}

/**
 * A swing under way: its middle's time, where its sole stood (`Foot.ground`), and its lifts (`[middle,
 * lowest]`) now, at its middle and the lowest's highest.
 */
interface Swing {
  readonly foot: string;
  readonly from: number;
  readonly middle: number;
  readonly base: readonly [number, number];
  readonly asked: number;
  highest: number;
  at: readonly [number, number] | null;
  last: readonly [number, number];
  /** As it began: the pace asked, how much the walk asked had changed, how long the other foot had borne, and what was being done. */
  readonly began: readonly [pace: number, changed: number, bearing: number | null, doing: string | null, load: number | null,
    capture: number, prior: string | null, seconds: number, length: number, way: number, bent: number];
  /** The way the pelvis faced as it began, rad, and how far it has turned from there since. */
  readonly facing: number;
  yawed: number;
  /** The centre of mass's height as it began, m, and at its middle the knees' bends, deg, and how far the centre had sunk, cm. */
  readonly height: number;
  /** The centre of mass's lowest and highest since it began, m, and the bearing knee's most bend, deg. */
  low: number;
  high: number;
  stanceMost: number;
  middling: readonly [knee: number, stance: number, sank: number, path: number] | null;
  /** At its middle the bearing hip's flexion and the upper trunk's lean forward, deg; null before it. */
  bowed: readonly [hip: number, lean: number | null] | null;
  /** The most the lowest corner has been below where the path asked it, m. */
  short: number;
  /** The share of the body's weight the ground bore on the swinging foot as it began, and the most since, until its middle. */
  readonly bore: number;
  boreMost: number;
  /** The most share of their strength the hip's and the knee's muscles pulled until the middle; null, not read. */
  pulls: [hip: readonly number[], knee: number, stance: number] | null;
  /** The most share of the up force balance asked of the feet it asked of this one, until the middle; null, none asked. */
  bearing: number | null;
  /** The most the swing asked its sole to speed up upward, m/s², and the knee's ceiling's most share of its strength, until the middle. */
  askUp: number;
  kneeCeiling: number | null;
  /** Whether it was a catch, and how fast the walk asked went to its side of the facing as it began, m/s. */
  readonly caught: boolean;
  readonly aside: number;
  /** As it began, the capture point across and ahead of the other sole's middle, and the swinging sole across, m (`aboutBearer`). */
  readonly about: readonly [across: number, ahead: number, span: number];
  /**
   * As it began, the other sole's middle and the swinging foot's side across the facing (`across`);
   * and, each step since, where its step was aimed and where its sole was, world (x, z).
   */
  readonly bearer: readonly [x: number, z: number, side: number, facing: number];
  aimed: readonly [number, number];
  sole: readonly [number, number];
  /**
   * Where its plan last put the capture point at its landing, and where it would have landed
   * unreached, world (x, z); null, a step that plans none.
   */
  planned: readonly [number, number] | null;
  wanted: readonly [number, number] | null;
  /** Where its plan put the capture point at its landing as it began, world (x, z); null, none. */
  readonly forecast: readonly [number, number] | null;
  /** Its whole time as it last stood, s (`SwingGoal.seconds`), and how long after its lift it first shortened, s (null, never). */
  timed: number;
  sooner: number | null;
  /** Whose it was as it began (`BalanceReading.whose`), and where its sole lifted, world (x, z). */
  readonly whose: string | null;
  /** Whether it was launched (`TransferSwing.peak`). */
  readonly launched: boolean;
  /** How far the heading asked lay from its facing as it began, deg; null, none asked. */
  readonly turn: number | null;
  /** How far its path went aside round the other foot as it began, m, and whether the two have pushed on each other in it. */
  readonly round: number;
  met: boolean;
  /** As it began, how far its capture point lay past where a catch steps, m, and whether a walk's pace reached (`BalanceReading`). */
  readonly unheld: number | null;
  readonly reached: boolean | null;
  readonly start: readonly [number, number];
  /** Each step's time and its aim then, world (x, z). */
  readonly aims: [number, number, number][];
  /** Where the pendulum alone puts the capture point at its planned landing, across from the other sole's middle, m (`foreseen`). */
  readonly foreseen: number;
}

interface Starting {
  readonly from: number;
  readonly landings: number;
  pace: number;
  lifted: number | null;
}

interface Rising {
  readonly from: number;
  pace: number;
  went: number;
  readonly reach: (number | null)[];
  readonly covered: (number | null)[];
}

interface Stopping {
  readonly from: number;
  readonly speed: number;
  readonly landings: number;
  readonly x: number;
  readonly z: number;
  twist: number;
  readonly heading: number | null;
  turned: number;
  still: number | null;
  /** The landings counted as balance's plan went slower than `STILL`; null, not yet. */
  braked: number | null;
  /** The foot that landed last in it, and where from the other along and across its heading. */
  last: readonly [foot: string, along: number, across: number] | null;
  /** The speed it lost over its first `LOST_OVER` s, and when it first went slower than `SLOW`, from its order; null, not yet. */
  lost: number | null;
  slow: number | null;
}

const round = (x: number) => Math.round(x * 100) / 100;
const fine = (x: number) => Math.round(x * 1000) / 1000;
const cm = (m: number) => Math.round(m * 1000) / 10;
/** `swing`'s lift at its middle, or as it ended short of it, cm. */
const liftOf = (swing: Swing | null) => {
  const lift = swing ? swing.at ?? swing.last : null;
  return lift ? [cm(lift[0]), cm(lift[1])] as const : null;
};
/** `a` less `b`, rad, within a half turn. */
const off = (a: number, b: number) => atan2(sin(a - b), cos(a - b));

/** The share of the ground's upward force `up` (by foot) that `foot` bears; null where none. */
function shareOf(up: Readonly<Record<string, number>>, foot: string): number | null {
  const all = Object.values(up).reduce((sum, one) => sum + one, 0);
  return all > 0 ? round(up[foot]! / all) : null;
}

/** Where `balance`'s capture point lies along the way from the other sole's middle to `foot`'s, 0 over the other, 1 over `foot`. */
function captureOf({ ends, centre, velocity, support }: BalanceReading, foot: string): number {
  const swing = ends[foot]!;
  const other = Object.entries(ends).find(([name]) => name !== foot)![1];
  const time = Math.sqrt(Math.max(centre.y - support.y, 0) / STANDARD_GRAVITY.value);
  const dx = swing.middle.x - other.middle.x;
  const dz = swing.middle.z - other.middle.z;
  const along = (centre.x + velocity.x * time - other.middle.x) * dx + (centre.z + velocity.z * time - other.middle.z) * dz;
  return round(along / Math.max(dx * dx + dz * dz, 1e-6));
}

/**
 * Where `balance`'s capture point lies from the middle of the sole other than `foot`'s, to `foot`'s
 * side of the facing (`side`: 1, the right) and ahead along it, and where `foot`'s sole's middle lies
 * to that side, m.
 */
function aboutBearer({ ends, centre, velocity, support, facing }: BalanceReading, foot: string, side: number): [number, number, number] {
  const swing = ends[foot]!.middle;
  const other = Object.entries(ends).find(([name]) => name !== foot)![1].middle;
  const time = Math.sqrt(Math.max(centre.y - support.y, 0) / STANDARD_GRAVITY.value);
  const x = centre.x + velocity.x * time - other.x;
  const z = centre.z + velocity.z * time - other.z;
  const across = (dx: number, dz: number): number => round(side * (dx * cos(facing) - dz * sin(facing)));
  return [across(x, z), round(x * sin(facing) + z * cos(facing)), across(swing.x - other.x, swing.z - other.z)];
}

/**
 * Where `swing`'s step was last aimed and where its sole last was, across from the other sole's
 * middle as it began to the swinging foot's side of the facing then, m; and, read as it ended
 * (`balance`, none where it ended in a fall or the play's end), the capture point across from the
 * sole it set down toward the other foot, m (`aboutBearer` of the other foot): below 0, outside it.
 */
function landedOf(
  swing: Swing, balance: BalanceReading | null,
): [aimed: number, landed: number, captured: number | null, foreseen: number, planned: number | null, wanted: number | null,
  timed: number, sooner: number | null, whose: string | null, took: number, aimedMiddle: number, aimedLate: number,
  shortAlong: number, offWay: number, unheld: number | null, reached: boolean | null] {
  const [bx, bz, side, facing] = swing.bearer;
  const across = ([x, z]: readonly [number, number]): number => round(side * ((x - bx) * cos(facing) - (z - bz) * sin(facing)));
  const other = balance && Object.keys(balance.ends).find((name) => name !== swing.foot);
  return [across(swing.aimed), across(swing.sole), other ? aboutBearer(balance, other, -side)[0] : null, swing.foreseen,
    swing.planned && across(swing.planned), swing.wanted && across(swing.wanted), round(swing.timed),
    swing.sooner && round(swing.sooner), ...aimingOf(swing, across), swing.unheld, swing.reached];
}

/**
 * Where `balance`'s capture point was as `swing` landed (`captureOf`'s rule) less where its plan put
 * it as it began (`Swing.forecast`), ahead along the facing as it began and to the swinging foot's
 * side, m; null where it planned none or ended in a fall or the play's end.
 */
function missOf(swing: Swing, balance: BalanceReading | null): [ahead: number | null, aside: number | null] {
  if (!balance || !swing.forecast) return [null, null];
  const { centre, velocity, support } = balance;
  const time = Math.sqrt(Math.max(centre.y - support.y, 0) / STANDARD_GRAVITY.value);
  const dx = centre.x + velocity.x * time - swing.forecast[0];
  const dz = centre.z + velocity.z * time - swing.forecast[1];
  const [, , side, facing] = swing.bearer;
  return [round(dx * sin(facing) + dz * cos(facing)), round(side * (dx * cos(facing) - dz * sin(facing)))];
}

/** How long before a swing's end its aim is read again (`Lift`'s `aimedLate`), s. */
const AIMED_LATE = 0.05;

/**
 * Whose `swing` was, how long it took, where it was aimed at its middle and `AIMED_LATE` before its
 * end (`across`), and how far its sole ended short of its last aim along the way from where it
 * lifted, and off that way, m.
 */
function aimingOf(
  swing: Swing, across: (at: readonly [number, number]) => number,
): [string | null, number, number, number, number, number] {
  const { aims, start, sole, aimed, from } = swing;
  const till = aims.at(-1)?.[0] ?? from;
  const at = (t: number): readonly [number, number] => {
    let one = aims[0];
    for (const aim of aims) if (aim[0] <= t + 1e-9) one = aim;
    return one ? [one[1], one[2]] : aimed;
  };
  const way = hypot(aimed[0] - start[0], aimed[1] - start[1]);
  const [ux, uz] = way > 1e-6 ? [(aimed[0] - start[0]) / way, (aimed[1] - start[1]) / way] : [0, 0];
  const [dx, dz] = [aimed[0] - sole[0], aimed[1] - sole[1]];
  return [swing.whose, round(till - from), across(at(from + (till - from) / 2)), across(at(till - AIMED_LATE)),
    round(dx * ux + dz * uz), round(Math.abs(dx * uz - dz * ux))];
}

/**
 * Where the capture point `across` (m, from the bearing sole's middle) comes to after `seconds` of
 * the pendulum about that sole's edge `edge` across, the centre `height` over the soles: its offset
 * from the edge grows by e^(rate × seconds), the pendulum's rate √(g / height).
 */
function foreseen(across: number, edge: number, height: number, seconds: number): number {
  const rate = Math.sqrt(STANDARD_GRAVITY.value / Math.max(height, 1e-3));
  return round(edge + (across - edge) * Math.exp(rate * seconds));
}

/**
 * The walk asked, world (x, z), m/s, or null where none is: balance's `goal`'s, none where it halts or
 * names no walk; where there is no goal or a posed one, the walk `ordered`; none slower than `ASKS`.
 */
function askedOf({ goal, ordered }: Pick<FeetSeen, "goal" | "ordered">): readonly [number, number] | null {
  const walk = !goal || goal.pose ? ordered ?? null : goal.halt ? null : goal.walk;
  return !walk || hypot(walk[0], walk[1]) < ASKS ? null : walk;
}

/**
 * The landing at a run of `foot` (`name`) at `now` (`FastLanding`), its knee bent `knee` and
 * `flight` seconds since another foot touched: its sole's speed from its last two middles, along
 * the way `balance`'s centre goes over the ground.
 */
function fastLanding(
  { now, name, foot, knee, flight }: { now: number; name: string; foot: Foot; knee: number | null; flight: number | null },
  { centre, velocity }: BalanceReading,
): FastLanding {
  const { before, earlier, takeoff } = foot;
  const dt = before && earlier ? before[0] - earlier[0] : 0;
  const speed = hypot(velocity.x, velocity.z);
  const down = dt > 0 ? fine((earlier![2] - before![2]) / dt) : null;
  const slide = dt > 0 ? fine(((before![1] - earlier![1]) * velocity.x + (before![3] - earlier![3]) * velocity.z) / (dt * speed)) : null;
  return [round(now), name, knee, takeoff === null ? null : fine(takeoff), down, slide, fine(centre.y), fine(-velocity.y),
    flight === null ? null : fine(flight)];
}

/**
 * **A reader of where one body's feet go**: `take` after each step of its world, with the world's
 * seconds and what the step shows (`FeetSeen`; null for a body with no balance), and `read` once it
 * is over.
 */
export class FeetReader {
  private readonly feet = new Map<string, Foot>();
  private landed = 0;
  private readonly slid: Slid[] = [];
  private readonly aims: number[] = [];
  private readonly fast: FastLanding[] = [];
  private readonly lifts: Lift[] = [];
  private readonly starts: Start[] = [];
  private readonly stops: Stop[] = [];
  private readonly unheld: [number, number | null, number, string | null, string, string | null][] = [];
  private spell: [number, number | null, number, string | null, string, string | null] | null = null;
  private backward = 0;
  private held: [number, number] = [0, 0];
  private readonly paced: [number, number, number] = [0, 0, 0];
  private readonly walks: Walk[] = [];
  private readonly rises: Rise[] = [];
  private rising: Rising | null = null;
  private fellIn: FeetRead["fellIn"] | null = null;
  /** The walk asked now (`Walk`), its sums open, null while none is. */
  private walk: [number, number, number, number, number, number, number, number] | null = null;
  private readonly work: [number, number, number] = [0, 0, 0];
  private readonly thrust: [number, number][] = Array.from({ length: THRUST }, (): [number, number] => [0, 0]);
  /** The body's mass, kg, once read; and its centre's speed along the walk asked at the last step of a swing, null between swings. */
  private mass: number | null = null;
  private along: number | null = null;
  private swing: Swing | null = null;
  private starting: Starting | null = null;
  private stopping: Stopping | null = null;
  private asked: readonly [number, number] | null = null;
  private readonly trail: [number, number, number][] = [];
  /** The walk asked over the last `CHANGED` seconds: when, x, z, m/s. */
  private readonly asks: [number, number, number][] = [];
  /** Balance's phase and the ground's upward force its command counted on at each sole, N, the step before. */
  private prior: { readonly phase: string; readonly up: Readonly<Record<string, number>> } | null = null;
  private last: number | null = null;
  private down: number | null = null;
  /**
   * Balance's catches as the last swing began (`BalanceReading.recoveries`), or as the reader first
   * saw it: a reader of a bout loaded part way (`hub/moments.mjs`) counts no catch of before.
   */
  private caught: number | null = null;
  private soles: ReadonlyMap<string, FootState> | null = null;
  private readonly sole = new Vector3();
  private readonly angles: number[] = [];
  private readonly turn = new Quaternion();
  private readonly up = new Vector3();

  take(now: number, seen: FeetSeen | null): void {
    const dt = this.last === null ? 0 : now - this.last;
    this.last = now;
    if (!seen) return;
    if (seen.down) {
      this.fellIn ??= this.starting ? "start" : this.stopping ? "stop" : this.asked ? "walk" : "stand";
      this.down ??= now;
      this.fell();
      return;
    }
    this.caught ??= seen.balance.recoveries;
    this.asking(now, seen);
    this.touches(now, seen);
    this.lifted(now, seen);
    this.unheldOf(now, seen.balance);
    this.walked(now, seen);
    this.went(now, dt, seen);
    this.worked(dt, seen);
    this.thrusted(now, dt, seen);
  }

  /** Each of balance's own steps read so far (`FeetRead.lifts`), its row added as it ends: what a reader watches as the bout plays. */
  get liftsSoFar(): readonly Lift[] { return this.lifts; }
  /** Each walk asked alone that has ended so far (`walks`): a moment kept before one (`hub/moments.mjs`) is read as it ends. */
  get walksSoFar(): readonly Walk[] { return this.walks; }

  read(): FeetRead {
    this.fell();
    return { landings: [this.landed, this.slid], aims: this.aims, fast: this.fast, lifts: this.lifts, starts: this.starts,
      stops: this.stops, unheld: this.unheld,
      backward: round(this.backward), held: [round(this.held[0]), round(this.held[1])],
      paced: [round(this.paced[0]), round(this.paced[1]), round(this.paced[2])],
      walks: this.walks,
      work: [round(this.work[0]), round(this.work[1]), round(this.work[2])],
      thrust: this.thrust.map(([impulse, seconds]) => [round(impulse), fine(seconds)] as const),
      down: this.down === null ? null : round(this.down), rises: this.rises, ...(this.fellIn ? { fellIn: this.fellIn } : {}) };
  }

  /** It is down, or the play is over: every touch, swing, start and stop under way ends. */
  private fell(): void {
    for (const foot of this.feet.values()) if (foot.touch) this.lift(foot);
    this.feet.clear();
    if (this.swing) this.swung(this.swing);
    this.swing = null;
    this.spell = null;
    if (this.starting) this.started(null);
    if (this.stopping) this.stopped(null);
    this.risen();
    this.walkEnded();
    this.asked = null;
    this.trail.length = 0;
    this.asks.length = 0;
    this.prior = null;
    this.along = null;
  }

  /** Each foot as the ground bears it: each touch counted, how far it slid read while it lasts (`hub/lapses.mjs`'s rule). */
  private touches(now: number, seen: FeetSeen): void {
    const { balance, doing } = seen;
    const struck = seen.struck === true;
    const { ends, phase, own } = balance;
    for (const [name, end] of Object.entries(ends)) {
      let foot = this.feet.get(name);
      if (!foot) {
        foot = { touch: null, was: end.touching, ground: null, before: null, earlier: null, borne: false, bearer: null, takeoff: null };
        this.feet.set(name, foot);
      }
      const { x, y, z } = end.middle;
      const others = Object.entries(ends).some(([one, other]) => one !== name && other.touching);
      if (foot.borne) foot.takeoff = foot.ground ? y - foot.ground[0] : null;
      if (end.touching) {
        // A paw lands and slides too, but has no foot corners to measure a lift from.
        const sole = this.solesOf(seen.body).get(name);
        if (sole) {
          const lowest = this.lowest(sole);
          if (this.level(sole)) foot.ground = [end.middle.y, lowest];
        }
        if (foot.touch) {
          foot.touch.struck ||= struck;
          foot.touch.slid = Math.max(foot.touch.slid, hypot(x - foot.touch.x, z - foot.touch.z));
          foot.touch.on = now;
        } else if (!foot.was) {
          this.landed++;
          const stopping = this.stopping;
          const other = Object.entries(ends).find(([one]) => one !== name)?.[1];
          if (stopping && stopping.heading !== null && other) {
            const dx = x - other.middle.x;
            const dz = z - other.middle.z;
            const h = stopping.heading;
            stopping.last = [name, round(dx * sin(h) + dz * cos(h)), round(dx * cos(h) - dz * sin(h))];
          }
          const aim = own?.foot === name ? round(hypot(x - own.to[0], z - own.to[1])) : null;
          if (aim !== null) this.aims.push(aim);
          const swing = this.swing?.foot === name ? this.swing : null;
          const asked = askedOf(seen);
          const pace = asked ? round(hypot(asked[0], asked[1])) : 0;
          foot.touch = { name, from: now, on: now, x, z, slid: 0, phase, doing, aim, swing, dragged: null, struck, pace };
          if (asked && hypot(balance.velocity.x, balance.velocity.z) >= FAST) {
            const flight = others ? 0 : foot.bearer === null ? null : now - foot.bearer;
            this.fast.push(fastLanding({ now, name, foot, knee: sole ? this.knee(name) : null, flight }, balance));
          }
        }
      } else if (foot.touch && now - foot.touch.on >= GAP) this.lift(foot);
      foot.was = end.touching || !!foot.touch;
      foot.borne = others;
      if (others) foot.bearer = now;
      foot.earlier = foot.before;
      foot.before = [now, x, y, z];
    }
  }

  /** The walk `goal` asks now, kept `CHANGED` seconds. */
  private asking(now: number, seen: FeetSeen): void {
    const [x, z] = askedOf(seen) ?? [0, 0];
    this.asks.push([now, x, z]);
    while (this.asks[0]![0] < now - CHANGED) this.asks.shift();
  }

  /** `foot`'s touch is over: kept where it slid farther than `SLID`. */
  private lift(foot: Foot): void {
    const touch = foot.touch!;
    if (touch.slid > SLID) {
      const seconds = round(touch.on - touch.from);
      const { phase, aim, doing, struck, pace } = touch;
      const lifts = [liftOf(touch.swing), liftOf(touch.dragged)] as const;
      this.slid.push([round(touch.from), touch.name, fine(touch.slid), seconds, phase, aim, doing, ...lifts, struck, pace]);
    }
    foot.touch = null;
  }

  /** Balance's own step's swing: begun, read at its middle and at its highest, and kept as it ends. */
  private lifted(now: number, seen: FeetSeen): void {
    const { body, balance, doing, muscles } = seen;
    const { phase, own, ends } = balance;
    const before = this.prior;
    this.prior = { phase, up: Object.fromEntries(Object.entries(ends).map(([name, end]) => [name, end.asked.force.y])) };
    const swinging = phase === "swing" && own ? own : null;
    if (this.swing && this.swing.foot !== swinging?.foot) {
      this.swung(this.swing, balance);
      this.swing = null;
    }
    if (!swinging) return;
    const end = ends[swinging.foot]!;
    const lowest = this.lowest(this.solesOf(body).get(swinging.foot)!);
    if (!this.swing) {
      const base = this.feet.get(swinging.foot)?.ground ?? [end.middle.y, lowest];
      const middle = now + swinging.seconds / 2;
      const [x, z] = askedOf(seen) ?? [0, 0];
      const changed = Math.max(0, ...this.asks.map(([, ax, az]) => hypot(x - ax, z - az)));
      const other = [...this.feet].find(([name]) => name !== swinging.foot)?.[1].touch;
      const bearing = other ? round(now - other.from) : null;
      const load = before ? shareOf(before.up, swinging.foot) : null;
      const capture = captureOf(balance, swinging.foot);
      const dx = swinging.to[0] - end.middle.x;
      const dz = swinging.to[1] - end.middle.z;
      const way = round(off(atan2(dx, dz), balance.facing) * 180 / PI);
      const bent = this.knee(swinging.foot);
      const own = [round(swinging.seconds), round(hypot(dx, dz)), way, bent] as const;
      const began = [round(hypot(x, z)), round(changed), bearing, doing, load, capture, before?.phase ?? null, ...own] as const;
      const caught = balance.recoveries > (this.caught ?? balance.recoveries);
      this.caught = balance.recoveries;
      const right = this.soles!.get(swinging.foot)!.side === "right" ? 1 : -1;
      const aside = round(right * (x * cos(balance.facing) - z * sin(balance.facing)));
      const { foot, lift } = swinging;
      const { facing } = balance;
      const height = balance.centre.y;
      const start = { foot, from: now, middle, base, asked: lift, highest: 0, at: null, last: [0, 0] as const, began };
      const bore = this.borne(body, foot);
      const about = aboutBearer(balance, foot, right);
      const bearer = [...Object.entries(ends)].find(([name]) => name !== foot)![1].middle;
      const width = [...this.soles!].find(([name]) => name !== foot)![1].width;
      const ahead = foreseen(about[0], width / 2, balance.centre.y - balance.support.y, swinging.seconds);
      const sole = [end.middle.x, end.middle.z] as const;
      const unheld = balance.unheld === null ? null : round(balance.unheld);
      const launched = "peak" in swinging && swinging.peak !== undefined;
      const turn = seen.goal ? round(off(seen.goal.heading, balance.facing) * 180 / PI) : null;
      const aims = [] as [number, number, number][];
      const gone = { round: Math.round(balance.swingBow * 1000) / 1000, met: false };
      const aiming = { whose: balance.whose, start: sole, aims, unheld, reached: balance.reached, launched, turn, ...gone };
      const planned = swinging.capture ?? null;
      const wanted = swinging.wanted ?? null;
      const frame = { bearer: [bearer.x, bearer.z, right, facing] as const, aimed: swinging.to, sole, foreseen: ahead, planned, wanted,
        forecast: planned };
      const timed = swinging.seconds;
      const read = { bore, boreMost: bore, pulls: null, bearing: null, askUp: -Infinity, kneeCeiling: null, caught, aside, about };
      const centre = { height, low: height, high: height, stanceMost: -Infinity };
      this.swing = { ...start, facing, yawed: 0, ...centre, middling: null, bowed: null, short: 0, ...read, ...frame, timed, sooner: null,
        ...aiming };
    }
    const swing = this.swing;
    swing.aimed = swinging.to;
    swing.aims.push([now, swinging.to[0], swinging.to[1]]);
    swing.planned = swinging.capture ?? null;
    swing.wanted = swinging.wanted ?? null;
    if (swing.sooner === null && swinging.seconds < swing.timed - 1e-9) swing.sooner = now - swing.from;
    swing.timed = swinging.seconds;
    swing.sole = [end.middle.x, end.middle.z];
    swing.yawed = off(balance.facing, swing.facing);
    swing.low = Math.min(swing.low, balance.centre.y);
    swing.high = Math.max(swing.high, balance.centre.y);
    swing.stanceMost = Math.max(swing.stanceMost, this.knee([...this.soles!.keys()].find((name) => name !== swing.foot)!));
    swing.short = Math.max(swing.short, balance.swingPath.y - lowest);
    if (swing.at === null) {
      swing.boreMost = Math.max(swing.boreMost, this.borne(body, swing.foot));
      const asked = shareOf(this.prior.up, swing.foot);
      if (asked !== null) swing.bearing = Math.max(swing.bearing ?? asked, asked);
      swing.askUp = Math.max(swing.askUp, balance.swingAsk.y);
      if (muscles) {
        const [hip, knee, ceiling] = this.pulled(muscles, swing.foot);
        const bearer = [...this.soles!.keys()].find((one) => one !== swing.foot)!;
        const stance = Math.max(0, ...this.pulled(muscles, bearer)[0]);
        const was = swing.pulls;
        const hips = hip.map((one, k) => Math.max(was?.[0][k] ?? 0, one));
        swing.pulls = [hips, Math.max(was?.[1] ?? 0, knee), Math.max(was?.[2] ?? 0, stance)];
        swing.kneeCeiling = Math.max(swing.kneeCeiling ?? 0, ceiling);
      }
    }
    swing.met ||= this.meets(body, swing.foot);
    swing.last = [end.middle.y - swing.base[0], lowest - swing.base[1]];
    swing.highest = Math.max(swing.highest, swing.last[1]);
    if (swing.at === null && now >= swing.middle) {
      swing.at = swing.last;
      const other = [...this.soles!.keys()].find((name) => name !== swing.foot)!;
      const sank = cm(swing.height - balance.centre.y);
      swing.middling = [this.knee(swing.foot), this.knee(other), sank, cm(balance.swingPath.y - swing.base[1])];
      swing.bowed = [this.bend(other, 0), this.lean(body, swing.facing)];
      const touch = this.feet.get(swing.foot)?.touch;
      if (touch) touch.dragged = swing;
    }
  }

  /**
   * The share of `body`'s weight the ground pushed up on foot `name` over the last physics step: its
   * parts' contacts with fixed colliders, each impulse's upward part over the step and the weight.
   */
  private borne(body: ReadBody, name: string): number {
    const weight = massOf([...body.segments.values()]) * -body.physics.gravity[1];
    let up = 0;
    for (const { segment } of this.soles!.get(name)!.contactParts) {
      for (const contact of body.physics.contactsOf(segment.body)) {
        if (contact.fixed !== null) for (const pair of contact.pairs) up += pair.impulse * -pair.normal[1];
      }
    }
    return weight > 0 ? up * PHYSICS_HZ.value / weight : 0;
  }

  /** Whether foot `name` and the other pushed on each other over the last physics step. */
  private meets(body: ReadBody, name: string): boolean {
    const others = [...this.soles!].filter(([one]) => one !== name).flatMap(([, { contactParts }]) => contactParts);
    const theirs: ReadonlySet<unknown> = new Set(others.map(({ segment }) => segment.body));
    return this.soles!.get(name)!.contactParts.some(({ segment }) =>
      body.physics.contactsOf(segment.body, (other) => other !== null && theirs.has(other)).some(({ pairs }) => pairs.length > 0));
  }

  /**
   * The share of its strength at its speed each freedom of foot `name`'s hip pulls with now, and the
   * most its knee's does: each channel's torque over the last step over what its muscles give that
   * way; and the most share of what its knee's muscles give that its motor's ceiling allows.
   */
  private pulled(muscles: MuscleReading, name: string): [hip: number[], knee: number, ceiling: number] {
    const chain = this.soles!.get(name)!.chain;
    const each = (joint: ReadJoint) => joint.dofs.map((_, k) => {
      const c = muscles.channel(channelName(joint, k));
      const pulled = muscles.pulled[c]!;
      const strength = muscles.strength(c, pulled < 0 ? -1 : 1);
      return strength > 0 ? Math.abs(pulled) / strength : 0;
    });
    const knee = chain[1]!;
    const ceiling = Math.max(0, ...knee.dofs.map((_, k) => {
      const c = muscles.channel(channelName(knee, k));
      const strength = Math.max(muscles.strength(c, 1), muscles.strength(c, -1));
      return strength > 0 ? muscles.ceiling[c]! / strength : 0;
    }));
    return [each(chain[0]!), Math.max(0, ...each(knee)), ceiling];
  }

  /**
   * The positive work each leg's hip, knee and ankle (its chain's joints, `footStatesOf`) did over the
   * last `dt` s while a walk is asked: each freedom's torque by its speed, where above 0.
   */
  private worked(dt: number, { body, muscles }: FeetSeen): void {
    if (!this.asked || !muscles || dt <= 0) return;
    for (const { chain } of this.solesOf(body).values()) {
      chain.forEach((joint, j) => joint.dofs.forEach((_, k) => {
        const c = muscles.channel(channelName(joint, k));
        this.work[j]! += Math.max(0, muscles.pulled[c]! * muscles.speed(c)) * dt;
      }));
    }
  }

  /**
   * The ground's impulse on the body along the walk asked over the last `dt` s, while balance swings
   * its own step and a walk is asked (`FeetRead.thrust`): its mass times the change of its centre's
   * speed that way, put in the sixth of the swing's time the step ends in. A swing's first step reads
   * none, its speed before being another phase's.
   */
  private thrusted(now: number, dt: number, { body, balance }: FeetSeen): void {
    const swing = this.swing;
    const asked = this.asked;
    if (!swing || !asked || dt <= 0) {
      this.along = null;
      return;
    }
    this.mass ??= [...body.segments.values()].reduce((sum, segment) => sum + segment.body.massProperties.mass, 0);
    const along = (balance.velocity.x * asked[0] + balance.velocity.z * asked[1]) / hypot(asked[0], asked[1]);
    if (this.along !== null) {
      const sixth = Math.min(THRUST - 1, Math.max(0, Math.floor(THRUST * (now - swing.from) / swing.timed)));
      this.thrust[sixth]![0] += this.mass * (along - this.along);
      this.thrust[sixth]![1] += dt;
    }
    this.along = along;
  }

  /** Foot `name`'s knee's bend now, deg from straight (its leg's second joint's first freedom, `bend`). */
  private knee(name: string): number {
    return this.bend(name, 1);
  }

  /**
   * Foot `name`'s leg's joint `at` (0 the hip, 1 the knee) in its first freedom now, deg from
   * straight: its angle from the reference pose, and that pose's own.
   */
  private bend(name: string, at: number): number {
    const joint = this.soles!.get(name)!.chain[at]!;
    return round((jointAngles(joint, this.angles)[0]! + joint.dofs[0]!.spec.bind.value) * 180 / PI);
  }

  /** The upper trunk's lean forward along `facing` from upright now, deg: its up as it stood turned as it is (none, a body without one). */
  private lean(body: ReadBody, facing: number): number | null {
    const trunk = body.segments.get("upperTrunk");
    if (!trunk) return null;
    const turned = trunk.pose.rotation.multiplyToRef(Quaternion.InverseToRef(trunk.rest, this.turn), this.turn);
    const up = this.up.set(0, 1, 0).applyRotationQuaternionToRef(turned, this.up);
    return round(atan2(up.x * sin(facing) + up.z * cos(facing), up.y) * 180 / PI);
  }

  /** The body's feet as balance reads them, once. */
  private solesOf(body: ReadBody): ReadonlyMap<string, FootState> {
    return this.soles ??= new Map(footStatesOf(body).map((foot) => [foot.name, foot]));
  }

  /** The height of the lowest corner of the sole now, m. */
  private lowest(foot: FootState): number {
    soleMiddleToRef(foot, this.sole);
    return lowestCorner(foot);
  }

  /**
   * Whether the sole, as `lowest` last read it, lies level: its corners within `DOWN` of
   * one another, as balance reads a sole on neither end alone. Up on one edge, its corners stand over
   * the floor it bears on.
   */
  private level({ corners }: FootState): boolean {
    let low = Infinity;
    let high = -Infinity;
    for (const { y } of corners) {
      low = Math.min(low, y);
      high = Math.max(high, y);
    }
    return high - low <= DOWN;
  }

  private swung(swing: Swing, balance: BalanceReading | null = null): void {
    const [middle, lowest] = swing.at ?? swing.last;
    const { from, foot, highest, asked, at, began, yawed, middling, short } = swing;
    const { bore, boreMost, pulls, bearing, askUp, kneeCeiling, caught, aside, about } = swing;
    const late = middling ?? [null, null, null, null];
    const lifted = [cm(middle), cm(lowest), cm(highest), cm(asked), at === null] as const;
    this.lifts.push([round(from), foot, ...lifted, ...began, round(yawed * 180 / PI), ...late, cm(short), round(bore), round(boreMost),
      pulls && round(Math.max(...pulls[0])), pulls && round(pulls[1]), bearing,
      round(askUp), kneeCeiling === null ? null : round(kneeCeiling),
      pulls && pulls[0].map((one) => round(one)), pulls && round(pulls[2]), caught, aside, ...about, ...landedOf(swing, balance),
      cm(swing.high - swing.low), ...missOf(swing, balance), swing.stanceMost, ...(swing.bowed ?? [null, null]),
      swing.launched, swing.turn, swing.round, swing.met]);
  }

  /** A spell its capture point lay past where a catch steps (`Unheld`): begun, read on, or ended (a fall ends it unended, `fell`). */
  private unheldOf(now: number, balance: BalanceReading): void {
    const past = balance.unheld !== null && balance.unheld > 0 ? round(balance.unheld) : null;
    const spell = this.spell;
    if (past !== null && !spell) this.unheld.push(this.spell = [round(now), null, past, balance.whose, balance.phase, null]);
    else if (past !== null && spell) {
      spell[2] = Math.max(spell[2], past);
      if (spell[5] === null && this.swing && this.swing.from >= spell[0] - 1e-9) spell[5] = this.swing.whose;
    } else if (past === null && spell) {
      spell[1] = round(now);
      this.spell = null;
    }
  }

  /** The walk asked now kept (`walks`), where one is. */
  private walkEnded(): void {
    if (!this.walk) return;
    const [from, seconds, aheadWent, aheadAsked, asideWent, asideAsked, backWent, backAsked] = this.walk;
    this.walks.push([from, round(seconds), round(aheadWent), round(aheadAsked), round(asideWent), round(asideAsked),
      round(backWent), round(backAsked)]);
    this.walk = null;
  }

  /** A start or a stop begun as the walk asked changes, and each under way read on. */
  private walked(now: number, seen: FeetSeen): void {
    const { balance, goal } = seen;
    const asked = askedOf(seen);
    const { velocity, centre } = balance;
    const speed = hypot(velocity.x, velocity.z);
    if (asked && !this.asked && speed < MOVING && !this.starting) {
      this.starting = { from: now, landings: this.landed, pace: 0, lifted: null };
      this.rising ??= { from: now, pace: hypot(asked[0], asked[1]), went: 0, reach: RISE_SPEEDS.map(() => null),
        covered: RISE_COVERED.map(() => null) };
    }
    if (!asked && this.asked && speed >= MOVING && !this.stopping) {
      const heading = goal?.heading ?? null;
      this.stopping = {
        from: now, speed, landings: this.landed, x: centre.x, z: centre.z, twist: 0, heading, turned: 0, still: null,
        braked: null, last: null, lost: null, slow: null,
      };
    }
    if (asked && !this.asked) this.walk = [round(now), 0, 0, 0, 0, 0, 0, 0];
    if (!asked && this.asked) this.walkEnded();
    this.asked = asked;
    this.rose(now, asked, velocity);
    if (this.starting) {
      const starting = this.starting;
      if (!asked) this.starting = null;
      else {
        starting.pace = hypot(asked[0], asked[1]);
        const lifting = Object.values(balance.ends).some((end) => !end.touching);
        if (lifting && starting.lifted === null) starting.lifted = now - starting.from;
        const along = (velocity.x * asked[0] + velocity.z * asked[1]) / starting.pace;
        if (along >= starting.pace - NEAR) this.started(now);
      }
    }
    const stopping = this.stopping;
    if (!stopping) return;
    if (asked) {
      this.stopping = null;
      return;
    }
    if (goal) stopping.twist = Math.max(stopping.twist, Math.abs(off(balance.facing, goal.heading)));
    if (stopping.lost === null && now - stopping.from >= LOST_OVER) stopping.lost = stopping.speed - speed;
    if (stopping.slow === null && speed < SLOW) stopping.slow = now - stopping.from;
    if (stopping.braked === null && hypot(balance.planVelocity.x, balance.planVelocity.z) < STILL) stopping.braked = this.landed;
    if (goal && stopping.heading !== null) stopping.turned = Math.max(stopping.turned, Math.abs(off(goal.heading, stopping.heading)));
    if (speed >= STILL) stopping.still = null;
    else if (stopping.still === null) stopping.still = now;
    if (stopping.still !== null && now - stopping.still >= HELD) this.stopped(stopping.still, centre);
  }

  /** The start read on (`rising`): each speed it reaches, or ended where its walk is withdrawn. */
  private rose(now: number, asked: readonly [number, number] | null, velocity: { readonly x: number; readonly z: number }): void {
    const rising = this.rising;
    if (!rising) return;
    if (!asked) return this.risen();
    const pace = hypot(asked[0], asked[1]);
    const along = (velocity.x * asked[0] + velocity.z * asked[1]) / pace;
    rising.pace = Math.max(rising.pace, pace);
    RISE_SPEEDS.forEach((speed, k) => {
      if (rising.reach[k] === null && along >= speed - NEAR) rising.reach[k] = round(now - rising.from);
    });
  }

  /** The start read on kept (`rises`), where one is. */
  private risen(): void {
    if (!this.rising) return;
    const { from, pace, reach, covered } = this.rising;
    this.rises.push([round(from), round(pace), reach, covered]);
    this.rising = null;
  }

  private started(reached: number | null): void {
    const { from, landings, pace, lifted } = this.starting!;
    const seconds = reached === null ? null : round(reached - from);
    this.starts.push([round(from), round(pace), seconds, this.landed - landings, lifted === null ? null : round(lifted)]);
    this.starting = null;
  }

  private stopped(still: number | null, centre: { readonly x: number; readonly z: number } | null = null): void {
    const { from, speed, landings, x, z, twist, turned, braked, last, lost, slow } = this.stopping!;
    const distance = centre ? hypot(centre.x - x, centre.z - z) : 0;
    this.stops.push([round(from), round(speed), still === null ? null : round(still - from), this.landed - landings, round(distance),
      round(twist * 180 / PI), round(turned * 180 / PI), braked === null ? 0 : this.landed - braked, last?.[0] ?? null, last?.[1] ?? null,
      last?.[2] ?? null, lost === null ? null : round(lost), slow === null ? null : round(slow), this.down !== null && this.down >= from]);
    this.stopping = null;
  }

  /**
   * Its centre's travel the way the walk asked goes, and the walk's, while one is asked; and over the
   * last `OVER` seconds against the way its pelvis faces, while the walk asked is ahead of it.
   */
  private went(now: number, dt: number, { balance, rotation }: FeetSeen): void {
    const { centre, velocity } = balance;
    const q = rotation;
    const yaw = atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
    const face = [sin(yaw), cos(yaw)] as const;
    const asked = this.asked;
    const toward = asked ? (asked[0] * face[0] + asked[1] * face[1]) / hypot(asked[0], asked[1]) : 0;
    if (asked) {
      const pace = hypot(asked[0], asked[1]);
      const went = dt * (velocity.x * asked[0] + velocity.z * asked[1]) / pace;
      this.held[0] += went;
      this.held[1] += dt * pace;
      if (!this.starting) {
        this.paced[0] += went;
        this.paced[1] += dt * pace;
        this.paced[2] += dt;
      }
      const rising = this.rising;
      if (rising) {
        rising.went += went;
        RISE_COVERED.forEach((seconds, k) => {
          if (rising.covered[k] === null && now - rising.from >= seconds) rising.covered[k] = round(rising.went);
        });
      }
      const walk = this.walk!;
      const way = toward > cos(CONE) ? 2 : toward < -cos(CONE) ? 6 : 4;
      walk[1] += dt;
      walk[way] += went;
      walk[way + 1] += dt * pace;
    }
    this.trail.push([now, centre.x, centre.z]);
    while (this.trail[0]![0] < now - OVER) this.trail.shift();
    const [then, x, z] = this.trail[0]!;
    const span = now - then;
    const dx = centre.x - x;
    const dz = centre.z - z;
    const far = hypot(dx, dz);
    if (!asked || span < OVER / 2 || far < MOVING * span) return;
    if (toward > cos(CONE) && (dx * face[0] + dz * face[1]) / far < -cos(CONE)) this.backward += dt;
  }
}

/**
 * How far past the other sole, across the facing away from the swinging foot, m, the capture point
 * lies as a swing of balance's own begins for it to have crossed (`FeetBrief.crossed`): in the
 * Warrior's bouts, of his own swings begun so, more than half were followed by a fall within 1.5 s,
 * against one in ten of those begun 0.03 to 0.1 m past and one in a hundred and fifty between his feet.
 */
const CROSSED = 0.1;

/**
 * Whether `lift` is an ordinary step of balance's own: no catch, its swing begun with the capture
 * point no farther past the other sole than `CROSSED`, past its middle, and read as it ended.
 */
const ordinary = (lift: Lift): boolean => !lift[33] && lift[35] >= -CROSSED && !lift[6] && lift[40] !== null;

/**
 * How far the capture point lies past the sole a step set down, m, for the step to have left it
 * outside (`MOMENT_KINDS.outside`): past its edge, half a sole's width, by as much again.
 */
const OUTSIDE = 0.05;
/**
 * How far the capture point lies from the sole a step set down toward the other foot, m, for the
 * step to have left the body falling that way (`MOMENT_KINDS.toward`).
 */
const TOWARD = 0.35;

/** Whether `lift` is an ordinary step that left the capture point outside the sole it set down (`MOMENT_KINDS.outside`). */
const outsideStep = (lift: Lift): boolean => ordinary(lift) && lift[40]! < -OUTSIDE;
/** Whether `lift` is an ordinary step that left the body falling toward the other foot (`MOMENT_KINDS.toward`). */
const towardStep = (lift: Lift): boolean => ordinary(lift) && lift[40]! >= TOWARD;

/** One of a body's falls as its bout's lapses keep it (`hub/lapses.mjs`): when, s, and whether a blow or a clash met it just before. */
export type FallRow = readonly [time: number, touched: boolean, ...rest: unknown[]];

/**
 * A kind of moment a drill is made of: the rows it is read from, one of balance's own steps
 * (`Lift`) or one of the body's falls (`FallRow`), its test of such a row, and how long before the
 * row's time (a step's lift, a fall's start) a moment of it is kept, s.
 */
export type MomentKind =
  | { readonly of: "lift"; readonly is: (lift: Lift) => boolean; readonly lead: number }
  | { readonly of: "fall"; readonly is: (fall: FallRow) => boolean; readonly lead: number };

/** How long before a fall a moment of it is kept, s (`MOMENT_KINDS.fall`): longer than any step kind's lead has needed. */
const FALL_LEAD = 3;

/**
 * **The kinds of moment a drill is made of** (`hub/moments.mjs`), each a test of a row and its
 * lead: for a kind of step, how long before the step's lift its moment is kept, the longest at which
 * play nudged there still comes to four fifths of the falls its steps begin (a set's null,
 * `hub/drills.mjs`); for a kind of fall, long enough before it that its nulls nudged nearer say when
 * each was decided (`decidedOf`). Play
 * from a save is chaotic at any size: moments kept a second before the feet fighter's own steps of
 * each kind, nudged 1 mm/s, fell 0.17 of the time before an outside step against 0.63 played
 * exactly, and nudged 1 µm/s 0.18; nudged 0.5 s before its lift 0.34, 0.25 s 0.52, as it lifted
 * 0.64. Before a toward step, 0.15, 0.22, 0.24 and 0.24, against 0.25. So a moment kept earlier
 * than its lead credits a change with the falls it no longer comes to, whatever the change did:
 * - `outside`: an ordinary step (`ordinary`) that left the capture point outside the sole it set
 *   down, by more than `OUTSIDE`. In the bouts of balance with following, the steps that leave it
 *   5 to 10 cm out began a run of catches to a fall 45% of the time, 10 to 20 cm 77%, beyond 95%,
 *   and those leaving it inside almost never (17 in 70,446);
 * - `toward`: an ordinary step that left it `TOWARD` or more toward the other foot: a long side-step
 *   whose body goes on toward the foot to swing next, the catch that follows to cross under it.
 *   Those began a run of catches to a fall 5.7% of the time, as many runs as the other kind;
 * - `caught`: a catch of balance's own (`Lift`'s `caught`) that left the capture point outside the
 *   sole it set down, by more than `OUTSIDE`. In the bouts of balance landing sooner, 0.17 a bout,
 *   and two thirds of them began a run to a fall, most untouched: as many untouched runs as there
 *   were untouched falls. Kept a second before its lift and nudged there 0.27 of its moments fell,
 *   0.5 s before 0.54, 0.25 s 0.61, as it lifted 0.66 and as it landed 0.69, against 0.68 played
 *   exactly: its falls are decided within half a second of its lift;
 * - `round`: a recovery whose path goes round the other foot as it lifts (`BalanceReading.swingBow`), whatever came of it: kept
 *   just before the lift, as its time and its landing are settled, for a change to how a foot goes round;
 * - `fall`: a fall of the body's own with nothing touching, kept `FALL_LEAD` before it. Each kind of
 *   step above turned out to follow something earlier, each found by how often a fall came after
 *   it; a fall kept for itself says by its nulls when it was decided, and what came before then.
 */
export const MOMENT_KINDS: Readonly<Record<string, MomentKind>> = {
  outside: { of: "lift", is: outsideStep, lead: 0.25 },
  toward: { of: "lift", is: towardStep, lead: 0.5 },
  caught: { of: "lift", is: (lift) => !!lift[33] && lift[40] !== null && lift[40] < -OUTSIDE, lead: 0.25 },
  round: { of: "lift", is: (lift) => lift[46] === "recovery" && lift[62] > 0, lead: 0.1 },
  fall: { of: "fall", is: (fall) => !fall[1], lead: FALL_LEAD },
};

/**
 * How far the capture point lay from the sole each ordinary step of `lifts` set down toward the
 * other foot, m (`ordinary`; below 0, outside it).
 */
export const stepsOf = (lifts: readonly Lift[]): number[] => lifts.filter(ordinary).map((lift) => lift[40]!);

/** The mean of `values`, null where there are none. */
const meanOf = (values: readonly number[]): number | null => values.length ? values.reduce((a, x) => a + x, 0) / values.length : null;

/**
 * **One play's feet in brief**, each a number a drill trial is set beside its baseline's by
 * (`FEET`), null where the play read none: its landings and stubs, and the stubs of balance's own
 * steps (`ownStubs`: those with an aim, not a gait's cycle's), its landings at a run (`fastLandings`
 * and what `fastOf` reads of them), the swings that began with the capture
 * point past the other sole, across, away from the swinging foot by more than `CROSSED` (`crossed`), its
 * steps of each kind of `MOMENT_KINDS` (`outside`, `toward`), the mean distance from its
 * step's aim, m, its swings' mean lift at their middle, the sole's lowest corner's (`lift`) and least
 * (`least`) and its middle's (`middle`), cm, the lifts at the middle (`[middle, lowest]`) of the
 * swings each stub touched in (`stubbed`), how many stubs the ground bore through a swing's middle
 * (`dragged`), its starts' mean seconds and landings to the pace asked,
 * how many never reached it and the mean seconds on both feet before a foot first lifted
 * (`firstLift`), each start's pace asked, seconds, landings and first lift (`starting`), its stops' mean landings,
 * those after balance's plan went still (`stopSettled`), each stop's pace, landings, those after, twist and last
 * landing (`stopping`), and distance
 * to standing (and its seconds, `stopSeconds`) and how many never stood, every stop's mean speed at its order, speed
 * lost over its first second and seconds to slow (`stopSpeed`, `stopLost`, `stopSlow`) and how many never went slow or
 * went down in it (`stopNever`, `stopDown`), its starts' mean seconds to each
 * of `RISE_SPEEDS` and ground covered by each of `RISE_COVERED` (`reach2` to `reach4`, `covered1` to
 * `covered3`), what was under way as it went down (`fellIn`), the most a stop turned off its heading, deg, and the
 * seconds it went backward while asked forward; the share of the walk asked its centre went the way
 * asked (`held`; null, none asked, or read before it was kept); how far the pace it held once its
 * starts were over was from the pace asked, m/s (`paceOff`), its steps' mean miss of the capture
 * point their plans forecast at their landing, m (`miss`), and its mean along the facing (`missAhead`,
 * above 0 the body ran on past it), their stances' mean rise, cm (`rise`), their stance knee's mean
 * bend at their middle and its mean most over them, the stance hip's mean flexion and the upper
 * trunk's mean lean forward at their middle, deg (`stanceKnee`, `kneeMost`, `stanceHip`, `lean`),
 * the ankles' share of the legs' positive work (`ankle`), and the ground's mean force along the walk
 * asked in the first third of balance's own swings and after it, N (`push`, `brake`), each null
 * where none was read; and where it went down, the swing last begun before it
 * (`fallen`): the seconds from its start, its time, length and way, how much the walk asked had
 * changed and where the capture point lay as it began, how high its lowest corner was at its middle
 * and the most it fell short of its path, cm, whether it was a catch and how fast the walk asked went
 * to its side of the facing, m/s.
 */
export function feetBrief(read: FeetRead): FeetBrief {
  const [landings, slid] = read.landings;
  const reached = read.starts.filter(([, , seconds]) => seconds !== null);
  const stood = read.stops.filter(([, , seconds]) => seconds !== null);
  const middles = read.lifts.map(([, , middle]) => middle);
  const lowests = read.lifts.map(([, , , lowest]) => lowest);
  const stubs = slid.filter(([, , far]) => far > STUB);
  const r = (x: number | null, k = 1000) => x === null ? null : Math.round(x * k) / k;
  return {
    landings, stubs: stubs.length, ownStubs: stubs.filter(([, , , , , aim]) => aim !== null).length,
    crossed: read.lifts.filter((lift) => lift[35] < -CROSSED).length, aim: r(meanOf(read.aims)),
    outside: read.lifts.filter(outsideStep).length, toward: read.lifts.filter(towardStep).length,
    lift: r(meanOf(lowests), 10), least: lowests.length ? Math.min(...lowests) : null, middle: r(meanOf(middles), 10),
    stubbed: stubs.map(([, , , , , , , swing]) => swing),
    dragged: stubs.filter(([, , , , , , , , dragged]) => dragged).length,
    start: r(meanOf(reached.map(([, , seconds]) => seconds!))), startSteps: r(meanOf(reached.map(([, , , steps]) => steps))),
    unreached: read.starts.length - reached.length,
    firstLift: r(meanOf(read.starts.flatMap(([, , , , lifted]) => lifted === null ? [] : [lifted]))),
    starting: read.starts.map(([, pace, seconds, steps, lifted]) => [pace, seconds, steps, lifted] as const),
    stopSteps: r(meanOf(stood.map(([, , , steps]) => steps))), stopSettled: r(meanOf(stood.map((stop) => stop[7]))),
    stopping: stood.map(([, speed, , steps, , twist, , settled, last, along, across]) =>
      [speed, steps, settled, twist, last, along, across] as const),
    stopDistance: r(meanOf(stood.map(([, , , , distance]) => distance))),
    stopSeconds: r(meanOf(stood.map(([, , seconds]) => seconds!))),
    stopSpeed: r(meanOf(read.stops.map(([, speed]) => speed))),
    stopLost: r(meanOf(read.stops.flatMap((stop) => stop[11] === undefined || stop[11] === null ? [] : [stop[11]]))),
    stopSlow: r(meanOf(read.stops.flatMap((stop) => stop[12] === undefined || stop[12] === null ? [] : [stop[12]]))),
    stopNever: read.stops.filter((stop) => stop[12] === null).length,
    stopDown: read.stops.filter((stop) => stop[13] === true).length,
    ...risesOf(read.rises ?? []), ...fastOf(read.fast ?? []), fellIn: read.fellIn ?? null,
    unstood: read.stops.length - stood.length, twist: read.stops.length ? Math.max(...read.stops.map(([, , , , , twist]) => twist)) : null,
    backward: read.backward,
    held: read.held?.[1] ? r(read.held[0] / read.held[1]) : null,
    paceOff: read.paced?.[2] ? r(Math.abs(read.paced[0] - read.paced[1]) / read.paced[2]) : null,
    // A bout kept before they were read has lifts without them.
    miss: r(meanOf(read.lifts.flatMap((lift) => lift[55] === undefined || lift[55] === null ? [] : [hypot(lift[55], lift[56]!)]))),
    rise: r(meanOf(read.lifts.flatMap((lift) => lift[54] === undefined ? [] : [lift[54]])), 10),
    stanceKnee: r(meanOf(read.lifts.flatMap((lift) => lift[20] === null ? [] : [lift[20]])), 10),
    kneeMost: r(meanOf(read.lifts.flatMap((lift) => lift[57] === undefined ? [] : [lift[57]])), 10),
    missAhead: r(meanOf(read.lifts.flatMap((lift) => lift[55] === undefined || lift[55] === null ? [] : [lift[55]]))),
    stanceHip: r(meanOf(read.lifts.flatMap((lift) => lift[58] === undefined || lift[58] === null ? [] : [lift[58]])), 10),
    lean: r(meanOf(read.lifts.flatMap((lift) => lift[59] === undefined || lift[59] === null ? [] : [lift[59]])), 10),
    ankle: ankleShare(read.work),
    push: forceOver(read.thrust, 0, PUSHED),
    brake: forceOver(read.thrust, PUSHED, THRUST),
    fallen: fallenOf(read),
  };
}

/**
 * Its starts read on (`FeetRead.rises`) in brief: the mean seconds to each of `RISE_SPEEDS` over those
 * that reached it, and the mean ground covered by each of `RISE_COVERED`, m, over those read so long.
 */
type Risen = Pick<FeetBrief, "reach2" | "reach3" | "reach36" | "reach4" | "covered1" | "covered2" | "covered3">;
function risesOf(rises: readonly Rise[]): Risen {
  const mean = (at: 2 | 3, k: number) => {
    const read = meanOf(rises.flatMap((rise) => rise[at][k] ?? []));
    return read === null ? null : Math.round(read * 1000) / 1000;
  };
  return { reach2: mean(2, 0), reach3: mean(2, 1), reach36: mean(2, 2), reach4: mean(2, 3),
    covered1: mean(3, 0), covered2: mean(3, 1), covered3: mean(3, 2) };
}

/**
 * Its landings at a run (`FeetRead.fast`) in brief: how many (`fastLandings`); the landing knee's
 * mean bend, the bend a twentieth of them land straighter than, deg, and the share that land
 * straighter than `STRAIGHT` (`landKnee`, `landKneeLow`, `landStraight`); the landing sole's mean
 * height as the feet that bore the body left the ground, m (`takeoffHeight`); its mean speed down and
 * the way the centre goes over the ground just before it touches, m/s (`landDown`, `landSlide`); the
 * centre's mean height, m, and speed down as it touches, m/s (`landCentre`, `landSink`); and the mean
 * seconds no other foot had touched (`flight`): each over the landings that read it, null where none did.
 */
type Fasts = Pick<FeetBrief, "fastLandings" | "landKnee" | "landKneeLow" | "landStraight" | "takeoffHeight" | "landDown" | "landSlide"
  | "landCentre" | "landSink" | "flight">;
function fastOf(fast: readonly FastLanding[]): Fasts {
  const mean = (at: 2 | 3 | 4 | 5 | 6 | 7 | 8, k = 1000) => {
    const read = meanOf(fast.flatMap((one) => one[at] ?? []));
    return read === null ? null : Math.round(read * k) / k;
  };
  const knees = fast.flatMap((one) => one[2] ?? []).sort((a, b) => a - b);
  const straight = knees.filter((knee) => knee < STRAIGHT).length;
  return { fastLandings: fast.length, landKnee: mean(2, 10), landKneeLow: knees[Math.floor(knees.length / 20)] ?? null,
    landStraight: knees.length ? Math.round(straight / knees.length * 1000) / 1000 : null,
    takeoffHeight: mean(3), landDown: mean(4), landSlide: mean(5), landCentre: mean(6), landSink: mean(7), flight: mean(8) };
}

/** The ankles' share of the legs' positive work `work` (`FeetRead.work`); null, none read. */
function ankleShare(work: FeetRead["work"] | undefined): number | null {
  const all = work ? work[0] + work[1] + work[2] : 0;
  return work && all > 0 ? Math.round(work[2] / all * 1000) / 1000 : null;
}

/**
 * The ground's mean force along the walk asked over the parts `from` to `to` of balance's own swings
 * (`FeetRead.thrust`), N; null, none read.
 */
function forceOver(thrust: FeetRead["thrust"], from: number, to: number): number | null {
  if (!thrust) return null;
  const parts = thrust.slice(from, to);
  const seconds = parts.reduce((a, [, s]) => a + s, 0);
  return seconds > 0 ? Math.round(parts.reduce((a, [impulse]) => a + impulse, 0) / seconds) : null;
}

/** Where `read` went down, the swing last begun before it (`FeetBrief.fallen`); null, it did not go down. */
function fallenOf({ down, lifts }: FeetRead): FeetBrief["fallen"] {
  if (down === null) return null;
  const last = lifts.filter(([time]) => time <= down).at(-1);
  if (!last) return [null, null, null, null, null, null, null, null, null, null];
  return [round(down - last[0]), last[14], last[15], last[16], last[8], last[12], last[3], last[23], last[33], last[34]];
}

/** One play's feet in brief (`feetBrief`). */
export interface FeetBrief {
  readonly landings: number;
  readonly stubs: number;
  readonly ownStubs: number;
  readonly crossed: number;
  readonly outside: number;
  readonly toward: number;
  readonly aim: number | null;
  readonly lift: number | null;
  readonly least: number | null;
  readonly middle: number | null;
  readonly stubbed: readonly (readonly [number, number] | null)[];
  readonly dragged: number;
  readonly start: number | null;
  readonly startSteps: number | null;
  readonly unreached: number;
  readonly firstLift: number | null;
  readonly starting: readonly (readonly [pace: number, seconds: number | null, steps: number, lifted: number | null])[];
  readonly stopSteps: number | null;
  readonly stopSettled: number | null;
  readonly stopping: readonly (readonly [speed: number, steps: number, settled: number, twist: number, last: string | null,
    along: number | null, across: number | null])[];
  readonly stopDistance: number | null;
  /** Its stops' mean seconds to standing. */
  readonly stopSeconds: number | null;
  /**
   * Every stop from its order, stood or not (`Stop`): its mean speed at the order, m/s lost over its first `LOST_OVER` s and
   * seconds to slower than `SLOW`; how many never went so slow, and how many went down in it.
   */
  readonly stopSpeed: number | null;
  readonly stopLost: number | null;
  readonly stopSlow: number | null;
  readonly stopNever: number;
  readonly stopDown: number;
  /** Its starts' mean seconds to each of `RISE_SPEEDS` (`reach36`, 3.6 m/s), and ground covered by each of `RISE_COVERED`, m. */
  readonly reach2: number | null;
  readonly reach3: number | null;
  readonly reach36: number | null;
  readonly reach4: number | null;
  readonly covered1: number | null;
  readonly covered2: number | null;
  readonly covered3: number | null;
  /** Its landings at a run in brief (`fastOf`). */
  readonly fastLandings: number;
  readonly landKnee: number | null;
  readonly landKneeLow: number | null;
  readonly landStraight: number | null;
  readonly takeoffHeight: number | null;
  readonly landDown: number | null;
  readonly landSlide: number | null;
  readonly landCentre: number | null;
  readonly landSink: number | null;
  readonly flight: number | null;
  /** What was under way as it went down (`FeetRead.fellIn`); null, it did not. */
  readonly fellIn: FeetRead["fellIn"] | null;
  readonly unstood: number;
  readonly twist: number | null;
  readonly backward: number;
  readonly held: number | null;
  readonly paceOff: number | null;
  readonly miss: number | null;
  readonly rise: number | null;
  readonly stanceKnee: number | null;
  readonly kneeMost: number | null;
  readonly missAhead: number | null;
  readonly stanceHip: number | null;
  readonly lean: number | null;
  readonly ankle: number | null;
  readonly push: number | null;
  readonly brake: number | null;
  readonly fallen: readonly [before: number | null, seconds: number | null, length: number | null, way: number | null,
    changed: number | null, capture: number | null, lowest: number | null, short: number | null,
    caught: boolean | null, aside: number | null] | null;
}

/**
 * **The feet readings a drill trial is set beside its baseline's by**, each with which way is
 * better: fewer stubs and falls, fewer steps of each kind that begins one (`MOMENT_KINDS`), landing
 * nearer the aim, a higher lift, a quicker start, a shorter stop, less twist, less backward; the
 * pace asked held more nearly, the landing nearer its forecast, a vault's higher rise, a straighter
 * stance knee, more of the work at the ankle, and the ground's force along the walk through a swing
 * nearer the pendulum's, less push in its first third and less brake after (the push-off plan's); a
 * stop still sooner, and a start at each speed sooner and further along by each second (a run's);
 * and of a run's landings, more of them, on a knee more bent and fewer on a straight one, from a
 * sole held higher as the body left the ground and a longer flight, the sole coming down and going
 * on over the ground slower, the centre higher and sinking slower. A
 * task may be judged on them (`SkillTask.feet`).
 */
export const FEET = Object.freeze({
  falls: "lower", stubs: "lower", ownStubs: "lower", crossed: "lower", outside: "lower", toward: "lower", aim: "lower",
  lift: "higher", least: "higher", middle: "higher",
  start: "lower", startSteps: "lower", unreached: "lower", firstLift: "lower",
  stopSteps: "lower", stopSettled: "lower", stopDistance: "lower", unstood: "lower", twist: "lower", backward: "lower", held: "higher",
  paceOff: "lower", miss: "lower", rise: "higher", stanceKnee: "lower", kneeMost: "lower", ankle: "higher",
  push: "lower", brake: "higher",
  stopSeconds: "lower", stopSpeed: "higher", stopLost: "higher", stopSlow: "lower", stopNever: "lower", stopDown: "lower",
  reach2: "lower", reach3: "lower", reach36: "lower", reach4: "lower",
  covered1: "higher", covered2: "higher", covered3: "higher",
  fastLandings: "higher", landKnee: "higher", landKneeLow: "higher", landStraight: "lower", takeoffHeight: "lower",
  landDown: "lower", landSlide: "lower", landCentre: "higher", landSink: "lower", flight: "higher",
} as const);
export type FeetMeasure = keyof typeof FEET;

/** A reading over many plays: its mean, its standard error (null for fewer than two) and how many read it. */
export interface FeetMean {
  readonly mean: number;
  readonly se: number | null;
  readonly n: number;
}

/**
 * **Many plays' feet together** (each `feetBrief`'s, a drill trial's with its `falls`, 1 where it
 * went down): each of `FEET` over the plays that read it, its mean and error, null where none did.
 */
export function feetOver(briefs: readonly Partial<Record<FeetMeasure, number | null>>[]): Record<FeetMeasure, FeetMean | null> {
  const r = (x: number) => Math.round(x * 1000) / 1000;
  const over = (name: FeetMeasure): FeetMean | null => {
    const read = briefs.map((one) => one[name]).filter((x): x is number => typeof x === "number");
    const n = read.length;
    if (!n) return null;
    const mean = read.reduce((a, x) => a + x, 0) / n;
    const se = n > 1 ? Math.sqrt(read.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1) / n) : null;
    return { mean: r(mean), se: se === null ? null : r(se), n };
  };
  return Object.fromEntries((Object.keys(FEET) as FeetMeasure[]).map((name) => [name, over(name)])) as Record<FeetMeasure, FeetMean | null>;
}
