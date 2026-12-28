/**
 * **The Locomotion drill's cases**: a lone body under the subject's mind (`lone.ts`) on an open floor
 * (`OPEN_FLOOR`: a run goes further than the arena's parapet and passes through its ring of posts),
 * given orders and shoves by a script, its gaits the ones its mind chooses for them. Each trial is one of:
 *
 * - `walk`: told to walk `way` degrees from forward (+z, toward +x) at `pace` m/s, facing forward,
 *   from `START` s for `WALK` s, then to stop;
 * - `run`: told to go forward with no pace, facing the way it goes, for `RUN` s, then to stop;
 * - `turn`: told to go forward with no pace for `WALK` s, then `way` degrees aside for `WALK` s, then
 *   to stop;
 * - `shove`: standing, shoved level at the middle trunk by `impulse` N s from `way` degrees at
 *   `SHOVE` s; a protocol names the Warrior's impulses, and each body is shoved by its own share
 *   of them (`shoveOf`);
 * - `shoved-walk`: told to walk forward at `pace` for `WALK` s, then to stop, and shoved by
 *   `impulse` from `way` degrees `SETTLE` s after the stop is asked;
 * - `run-held`: told to run forward with no pace for `RUN_UP` s and `HOLD` s more, then to stop;
 * - `run-turn`: told to run forward at `TURNING_PACE` for `RUN_UP` s, then the way asked turning
 *   `way` times `TURN_RATE` rad/s for a circle, then to stop;
 * - `run-stop`: told to run forward at `STOPPING_PACE` for `RUN_UP` s and `SETTLE` s more, then to stop;
 * - `run-route`: told to run with no pace to a place by a route `COURSE.leg` m forward, then
 *   `COURSE.aside` m to the side `way` names (1 toward +x), met within the commanders' arrival;
 * - `run-moved`: told to run with no pace to a place `COURSE.ahead` m forward, which moves
 *   `COURSE.aside` m to the side `way` names `RUN_UP` s on, as the body runs;
 * - `run`: told to walk forward at `WALKING_PACE` for `RUN_UP` s, then to run forward with no
 *   pace for `RUN_UP` s and `SETTLE` s more, then to stop;
 * - `step`: told to stand at a place `distance` m from where it is put, `way` degrees from forward,
 *   within `ARRIVED` of it, at `pace` m/s, facing forward, from `START` for `WALK` s, then to stop.
 *   The order is given again each `CUE`, as a Commander gives one each step, so each span it does
 *   not close on the place at the pace is lost (`orderTime`).
 * - `leave`: standing with a limp body lying by its feet (`lying`), told from `START` s to go to a place `LEAVE` m off, `way`
 *   degrees from forward, at `pace` m/s, facing as it likes, for `WALK` s, then to stop.
 * - `about`: standing (`walking` false), or walking forward at `pace` m/s from `START`, told at `at` s to go `way` degrees from
 *   forward at `pace`, facing as it goes, for `ABOUT_SECONDS`, then to stop.
 *
 * A trial may name what the body holds (`loadout`, empty hands where it names none), the lab's
 * gusts (`gusts`, `labGusts`: the Warrior's, scaled by the body's mass) and the seed of its mind's chance and the gusts (`seed`). Calm
 * air, no assist unless its character has Steadiness. A change here is a new protocol.
 */
import { mindOf, seatCharacter } from "../evaluation.ts";
import { presetFitsModel } from "../../minds/catalog/controller.ts";
import type { Orders } from "../../minds/orders.ts";
import { cos, sin } from "../../core/math/real.ts";
import { modelHolding, modelSpec, plainSpec, type BodyModel } from "../../core/bodies/models.ts";
import { EMPTY_LOADOUT, loadoutKey, type Loadout } from "../../core/bodies/items/carried.ts";
import { envelopePace } from "../../control/balance/walk-envelope.ts";
import { walkEnvelope } from "../../skills/locomotion/shared/measured.ts";
import { REPRESENTATIVE } from "../loadouts.ts";
import { randomStream } from "../../core/math/random.ts";
import { deepFreeze } from "../../core/state.ts";
import type { Cases, Json, Subject } from "../evaluation.ts";
import { OPEN_FLOOR, type BuiltLone, type LoneCue, type LoneLying } from "../lone.ts";
import { readLocomotion, type LocomotionReading } from "./read.ts";
import { between, later, turned } from "../twin.ts";
import { type GameContext, perContext } from "../../game/context.ts";
import { ARRIVAL } from "../../minds/command/goals.ts";
import { ARRIVED, placeMovement } from "../../skills/framework/movement.ts";

/** When a trial's first order comes, and how long a walk or a turn's leg lasts, s. */
export const START = 1;
export const WALK = 4;

/** How long a run lasts, the standing shove's time, and how long after a stop the walked body is shoved, s. */
const RUN = 6;
const SHOVE = 2;
const SETTLE = 2;

/**
 * The run's bar: how long a run is given to come up to speed, and how long it is then held, s; the
 * pace a turning run is asked, m/s, and how fast its way turns, rad/s; and the pace a run is
 * stopped from, m/s.
 */
export const RUN_UP = 3;
export const HOLD = 10;
const TURNING_PACE = 2;
export const TURN_RATE = 1;
const STOPPING_PACE = 3;

/** The pace a run is started from while walking, m/s. */
const WALKING_PACE = 1;

/**
 * A run to a place: a route's first leg and how far a goal is ahead, and how far the route's second
 * leg or the moved goal is to the side, m. A place held to the end is to be reached in the time its
 * legs take at `STOPPING_PACE` after the run-up.
 */
const COURSE = deepFreeze({ leg: 15, ahead: 24, aside: 9 });

/** How often a turning way, or a place stepped to, is given again, s. */
const CUE = .1;

/** How long a trial runs on after its last cue, s: what its stop or its shove is read over. */
export const AFTER = 4;

/** One trial: its kind, its body, and what the kind reads (`way` degrees from forward toward +x, `pace` m/s, `impulse` N s). */
export type LocomotionCondition = Fixed & (
  | { readonly kind: "walk"; readonly model: BodyModel; readonly way: number; readonly pace: number }
  | { readonly kind: "run"; readonly model: BodyModel }
  | { readonly kind: "turn"; readonly model: BodyModel; readonly way: number }
  | { readonly kind: "shove"; readonly model: BodyModel; readonly way: number; readonly impulse: number }
  | { readonly kind: "shoved-walk"; readonly model: BodyModel; readonly way: number; readonly impulse: number; readonly pace: number }
  | { readonly kind: "run-held"; readonly model: BodyModel }
  | { readonly kind: "run-turn"; readonly model: BodyModel; readonly way: 1 | -1 }
  | { readonly kind: "run-stop"; readonly model: BodyModel }
  | { readonly kind: "run-route"; readonly model: BodyModel; readonly way: 1 | -1 }
  | { readonly kind: "run-moved"; readonly model: BodyModel; readonly way: 1 | -1 }
  | { readonly kind: "run"; readonly model: BodyModel }
  | { readonly kind: "step"; readonly model: BodyModel; readonly way: number; readonly distance: number; readonly pace: number }
  | { readonly kind: "leave"; readonly model: BodyModel; readonly way: number; readonly pace: number; readonly lying: LoneLying }
  | { readonly kind: "about"; readonly model: BodyModel; readonly way: number; readonly pace: number; readonly walking: boolean;
    readonly at: number });

/** What a trial may name beside its kind: what its body holds, the lab's gusts, and its seed. */
type Fixed = { readonly loadout?: Loadout; readonly gusts?: true; readonly seed?: number };

/**
 * The screen: each body, the walk four ways at a slow and a brisk pace, a run, a turn each way,
 * shoves eight ways at three sizes, and a shove four ways after a walk.
 */
const SCREEN = deepFreeze({
  models: ["man", "woman"] as BodyModel[],
  ways: [0, 90, 180, 270], paces: [.3, .7], turns: [90, 270],
  shoves: { ways: [0, 45, 90, 135, 180, 225, 270, 315], impulses: [30, 45, 60] },
  walked: { ways: [0, 90, 180, 270], impulse: 20, pace: .3 },
});

/** A screen's trials, and with `fastest`, each way's walks up to the body's fastest that way (`pacesOf`). */
type Protocol = typeof SCREEN & { readonly fastest?: true };

/**
 * The walk on every body in every rated loadout (`REPRESENTATIVE`): the screen's trials eight ways,
 * the diagonals among them, each way's walks up to the fastest the body holds that way
 * (`fastest`), and its walks again in the lab's gusts.
 */
const EVERY = deepFreeze({
  ...SCREEN,
  models: ["man", "woman", "skeleton"] as BodyModel[],
  ways: [0, 45, 90, 135, 180, 225, 270, 315],
  fastest: true as const,
  loadouts: REPRESENTATIVE as Loadout[],
  gusts: true,
});

/**
 * **The walk's training twin** (`src/evaluation/twin.ts`): `EVERY`'s trials drawn at other points,
 * research's to tune on, the cell's held out: its ways and its shoves' turned half their spacing
 * (each way's fastest walk read at its own way), its paces and impulses drawn between, as many, its turns
 * aside half as far, and the next seed.
 */
const EVERY_TWIN = deepFreeze({
  ...EVERY,
  ways: turned(EVERY.ways),
  paces: between(EVERY.paces),
  turns: EVERY.turns.map((way) => way < 180 ? way / 2 : 360 - (360 - way) / 2),
  shoves: { ways: turned(EVERY.shoves.ways), impulses: between(EVERY.shoves.impulses) },
  walked: { ...EVERY.walked, ways: turned(EVERY.walked.ways) },
  seed: 2,
});

/**
 * **The screen on the four-legged**, the rat's: its trials eight ways, at a slow walk and at the
 * pace its trot holds aside and back (0.17 m/s), where it steps about a foe's reach.
 */
const QUADRUPEDS = deepFreeze({
  ...SCREEN,
  models: ["rat"] as BodyModel[],
  ways: [0, 45, 90, 135, 180, 225, 270, 315],
  paces: [.1, .17],
});

/** The run's bar on the Warrior and the Rogue in every rated loadout: each run trial in calm air and the lab's gusts, seeds 1 to 4. */
const RUN_BAR = deepFreeze({
  models: ["man", "woman"] as BodyModel[],
  loadouts: REPRESENTATIVE as Loadout[],
  seeds: [1, 2, 3, 4],
  airs: [false, true],
});

/** **The run's bar's training twin**: its trials on the next seeds (`later`), research's to tune on. */
const RUN_TWIN = deepFreeze({ ...RUN_BAR, seeds: later(RUN_BAR.seeds) });

/**
 * **The short step** on every body in every rated loadout: a place a fraction of a metre off each
 * of eight ways, at the screen's slow and brisk pace, the facing held. What a fight asks of the
 * legs between its blows.
 */
const STEP = deepFreeze({
  models: ["man", "woman", "skeleton"] as BodyModel[],
  loadouts: REPRESENTATIVE as Loadout[],
  ways: [0, 45, 90, 135, 180, 225, 270, 315],
  distances: [.2, .4],
  paces: SCREEN.paces,
});

/**
 * Leaving a body that lies by his feet, as after a foe has fallen to him: the Warrior, a skeleton limp on its back, the line it lies
 * along `aside` m from his centre, least and most, its middle up to `along` m along that line, turned any way, and a place any way
 * from him. Each of the `trials` is drawn on `seed`, its pace each of `paces` in turn. He seldom treads on the body, 10 landings in all
 * of them, and it is still settling from where it was laid as he is told to go.
 */
const LEAVING = deepFreeze({ model: "man" as BodyModel, lying: "skeleton" as BodyModel, aside: [.6, .9], along: .7, paces: [.8, 1],
  trials: 2400, seed: 1 });

/** How far off the place is, m: a walk of `WALK` s at the slower pace, with time to start and turn. */
const LEAVE = 2;

/**
 * Going about: the Warrior turned a quarter right, a half and a quarter left, each way drawn up to `within` degrees off, at a walk and
 * a brisk one, from a stand and from a walk, told `draws` times each at a moment drawn over a step or more (`moment`, s).
 */
const ABOUT = deepFreeze({ model: "man" as BodyModel, ways: [90, 180, 270], within: 10, paces: [.7, 1.2], walking: [false, true],
  moment: 1, draws: 48, seed: 4 });

/** How long a body told to go about goes that way, s: a half turn at a walk's own rate and two more. */
export const ABOUT_SECONDS = 8;

/** Facing forward, +z. */
const FORWARD = deepFreeze({ x: 0, z: 1 });

/** The ground direction `degrees` from +z toward +x. */
export const toward = (degrees: number) => {
  const way = degrees * Math.PI / 180;
  return { x: sin(way), z: cos(way) };
};

const STOP: Orders = deepFreeze({ move: null, face: FORWARD });

/** A run to `points` (`run-route`, `run-moved`), as fast as the body goes, met within the commanders' arrival. */
const placed = (points: readonly { readonly x: number; readonly z: number }[]): Orders =>
  ({ move: { kind: "place", points, near: ARRIVAL.point }, gait: "run", face: null });

/** The script `condition` gives its body, and when its last cue comes, s: for a place held to the end, when it is to have come there. */
export function scriptOf(condition: LocomotionCondition): { readonly cues: readonly LoneCue[]; readonly last: number } {
  switch (condition.kind) {
    case "walk": {
      const walk: Orders = { move: { kind: "direct", direction: toward(condition.way) }, pace: condition.pace, face: FORWARD };
      return { last: START + WALK, cues: [{ at: START, orders: walk }, { at: START + WALK, orders: STOP }] };
    }
    case "run": {
      const run: Orders = { move: { kind: "direct", direction: FORWARD }, face: null };
      return { last: START + RUN, cues: [{ at: START, orders: run }, { at: START + RUN, orders: STOP }] };
    }
    case "turn": {
      const ahead: Orders = { move: { kind: "direct", direction: FORWARD }, face: null };
      const aside: Orders = { move: { kind: "direct", direction: toward(condition.way) }, face: null };
      return { last: START + 2 * WALK, cues: [
        { at: START, orders: ahead },
        { at: START + WALK, orders: aside },
        { at: START + 2 * WALK, orders: STOP },
      ] };
    }
    case "shove": {
      const shove = { impulse: condition.impulse, degrees: condition.way };
      return { last: SHOVE, cues: [{ at: 0, orders: STOP }, { at: SHOVE, shove }] };
    }
    case "shoved-walk": {
      const walk: Orders = { move: { kind: "direct", direction: FORWARD }, pace: condition.pace, face: FORWARD };
      return { last: START + WALK + SETTLE, cues: [
        { at: START, orders: walk },
        { at: START + WALK, orders: STOP },
        { at: START + WALK + SETTLE, shove: { impulse: condition.impulse, degrees: condition.way } },
      ] };
    }
    case "run-held": {
      const run: Orders = { move: { kind: "direct", direction: FORWARD }, gait: "run", face: null };
      return { last: START + RUN_UP + HOLD, cues: [{ at: START, orders: run }, { at: START + RUN_UP + HOLD, orders: STOP }] };
    }
    case "run-turn": {
      const run: Orders = { move: { kind: "direct", direction: FORWARD }, pace: TURNING_PACE, gait: "run", face: null };
      const cues: LoneCue[] = [{ at: START, orders: run }];
      for (let k = 1; k * CUE <= TURNING; k++) {
        const angle = condition.way * TURN_RATE * k * CUE;
        const turning: Orders = {
          move: { kind: "direct", direction: { x: sin(angle), z: cos(angle) } },
          pace: TURNING_PACE,
          gait: "run",
          face: null,
        };
        cues.push({ at: START + RUN_UP + k * CUE, orders: turning });
      }
      cues.push({ at: START + RUN_UP + TURNING, orders: STOP });
      return { last: START + RUN_UP + TURNING, cues };
    }
    case "run-stop": {
      const run: Orders = { move: { kind: "direct", direction: FORWARD }, pace: STOPPING_PACE, gait: "run", face: null };
      return { last: START + RUN_UP + SETTLE, cues: [{ at: START, orders: run }, { at: START + RUN_UP + SETTLE, orders: STOP }] };
    }
    case "run-route": {
      const route = placed([{ x: 0, z: COURSE.leg }, { x: condition.way * COURSE.aside, z: COURSE.leg }]);
      return { last: START + RUN_UP + (COURSE.leg + COURSE.aside) / STOPPING_PACE, cues: [{ at: START, orders: route }] };
    }
    case "run-moved": {
      const ahead = placed([{ x: 0, z: COURSE.ahead }]);
      const moved = placed([{ x: condition.way * COURSE.aside, z: COURSE.ahead }]);
      return { last: START + RUN_UP + (COURSE.ahead + COURSE.aside) / STOPPING_PACE, cues: [
        { at: START, orders: ahead },
        { at: START + RUN_UP, orders: moved },
      ] };
    }
    case "run": {
      const walk: Orders = { move: { kind: "direct", direction: FORWARD }, pace: WALKING_PACE, face: FORWARD };
      const run: Orders = { move: { kind: "direct", direction: FORWARD }, gait: "run", face: null };
      return { last: START + 2 * RUN_UP + SETTLE, cues: [
        { at: START, orders: walk },
        { at: START + RUN_UP, orders: run },
        { at: START + 2 * RUN_UP + SETTLE, orders: STOP },
      ] };
    }
    case "step": {
      const way = toward(condition.way);
      const place = placeMovement({ x: condition.distance * way.x, z: condition.distance * way.z }, ARRIVED);
      const orders: Orders = { move: place, pace: condition.pace, face: FORWARD };
      const cues: LoneCue[] = [];
      for (let k = 0; k * CUE < WALK; k++) cues.push({ at: START + k * CUE, orders });
      cues.push({ at: START + WALK, orders: STOP });
      return { last: START + WALK, cues };
    }
    case "leave": {
      const way = toward(condition.way);
      const place = placeMovement({ x: LEAVE * way.x, z: LEAVE * way.z }, ARRIVAL.point);
      const orders: Orders = { move: place, pace: condition.pace, face: null };
      return { last: START + WALK, cues: [{ at: START, orders }, { at: START + WALK, orders: STOP }] };
    }
    case "about": {
      const { pace, at } = condition;
      const ahead: Orders = { move: { kind: "direct", direction: FORWARD }, pace, face: null };
      const about: Orders = { move: { kind: "direct", direction: toward(condition.way) }, pace, face: null };
      return { last: at + ABOUT_SECONDS, cues: [
        ...(condition.walking ? [{ at: START, orders: ahead }] : []),
        { at, orders: about },
        { at: at + ABOUT_SECONDS, orders: STOP },
      ] };
    }
    default: {
      const never: never = condition;
      throw new Error(`no locomotion trial ${JSON.stringify(never)}`);
    }
  }
}

/** How long a turning run's way turns: a circle at `TURN_RATE`, s. */
export const TURNING = 2 * Math.PI / TURN_RATE;

/**
 * **The shove a body takes for the Warrior's `impulse`**, N s: the one that changes its speed as
 * much as the Warrior's changes his, `impulse` times its mass over his (`BodySpec.mass`). The
 * Warrior's is `impulse` itself.
 */
const shoveOf = (model: BodyModel, impulse: number): number =>
  impulse * (modelSpec(model).mass.value / plainSpec("man").mass.value);

/**
 * **The paces `protocol` walks `model` holding `loadout` the way `way` degrees from forward**, m/s:
 * its paces; and where it asks the `fastest`, the fastest the balance's envelope measured on the body
 * nearest it, holding it (`walkEnvelope`), holds that way (`envelopePace`, the rule
 * the game's walk is held to), to the centimetre below, its paces past that left out, as the game
 * asks no walk faster than its body holds.
 */
function pacesOf(protocol: Protocol, model: BodyModel, loadout: Loadout | undefined, way: number): readonly number[] {
  const envelope = protocol.fastest ? walkEnvelope(modelHolding(model, loadout ?? EMPTY_LOADOUT)) : null;
  if (!envelope) return protocol.paces;
  const angle = way * Math.PI / 180;
  const fastest = Math.floor(envelopePace(envelope, cos(angle), sin(angle)) * 100) / 100;
  return fastest > 0 ? [...protocol.paces.filter((pace) => pace < fastest), fastest] : protocol.paces;
}

/** The conditions of `protocol`, body by body, in the order the kinds are listed above. */
function conditionsOf(protocol: Protocol): LocomotionCondition[] {
  return screenOf(protocol, {});
}

/** The screen's trials of `protocol` on each of its bodies, each naming what it keeps `fixed`. */
function screenOf(protocol: Protocol, fixed: Fixed): LocomotionCondition[] {
  return protocol.models.flatMap((model): LocomotionCondition[] => [
    ...protocol.ways.flatMap((way) =>
      pacesOf(protocol, model, fixed.loadout, way).map((pace) => ({ kind: "walk" as const, model, way, pace }))),
    { kind: "run" as const, model },
    ...protocol.turns.map((way) => ({ kind: "turn" as const, model, way })),
    ...protocol.shoves.impulses.flatMap((impulse) =>
      protocol.shoves.ways.map((way) => ({ kind: "shove" as const, model, way, impulse: shoveOf(model, impulse) }))),
    ...protocol.walked.ways.map((way) => ({
      kind: "shoved-walk" as const,
      model,
      way,
      impulse: shoveOf(model, protocol.walked.impulse),
      pace: protocol.walked.pace,
    })),
  ].map((condition) => ({ ...condition, ...fixed })));
}

/**
 * The walk on every body in every loadout (`EVERY`): the screen's trials holding each, then its
 * walks in the gusts; each on the protocol's seed where it names one.
 */
const everyOf = (protocol: typeof EVERY & { readonly seed?: number }): LocomotionCondition[] =>
  protocol.loadouts.flatMap((loadout) => {
    const seeded = protocol.seed === undefined ? {} : { seed: protocol.seed };
    return [...screenOf(protocol, { loadout, ...seeded }),
      ...screenOf(protocol, { loadout, gusts: true, ...seeded }).filter((condition) => condition.kind === "walk")];
  });

/** The run's bar's trials (`RUN_BAR`): each body and loadout, each run trial, in each air and seed. */
const runsOf = (protocol: typeof RUN_BAR): LocomotionCondition[] => protocol.models.flatMap((model) =>
  protocol.loadouts.flatMap((loadout) => protocol.airs.flatMap((gusts) => protocol.seeds.flatMap((seed): LocomotionCondition[] => {
    const fixed: Fixed = { loadout, seed, ...(gusts ? { gusts: true as const } : {}) };
    return [
      { kind: "run-held", model, ...fixed },
      { kind: "run-turn", model, way: 1, ...fixed },
      { kind: "run-turn", model, way: -1, ...fixed },
      { kind: "run-stop", model, ...fixed },
      { kind: "run-route", model, way: 1, ...fixed },
      { kind: "run-route", model, way: -1, ...fixed },
      { kind: "run-moved", model, way: 1, ...fixed },
      { kind: "run-moved", model, way: -1, ...fixed },
      { kind: "run", model, ...fixed },
    ];
  }))));

/** The short step's trials (`STEP`): each body and loadout, each way, distance and pace. */
const stepsOf = (protocol: typeof STEP): LocomotionCondition[] => protocol.models.flatMap((model) =>
  protocol.loadouts.flatMap((loadout) => protocol.ways.flatMap((way) => protocol.distances.flatMap((distance) =>
    protocol.paces.map((pace): LocomotionCondition => ({ kind: "step", model, way, distance, pace, loadout }))))));

/** The trials of leaving a body lying (`LEAVING`). */
function leavesOf({ model, lying, aside, along, paces, trials, seed }: typeof LEAVING): LocomotionCondition[] {
  const draw = randomStream(seed);
  const between = (least: number, most: number) => least + (most - least) * draw.next();
  return Array.from({ length: trials }, (_, k) => {
    const heading = between(0, 2 * Math.PI);
    const off = between(aside[0]!, aside[1]!);
    const on = between(-along, along);
    const at = [off * cos(heading) + on * sin(heading), on * cos(heading) - off * sin(heading)] as const;
    return { kind: "leave", model, way: between(0, 360), pace: paces[k % paces.length]!, lying: { model: lying, at, heading } };
  });
}

/** The trials of going about (`ABOUT`). */
function aboutsOf({ model, ways, within, paces, walking, moment, draws, seed }: typeof ABOUT): LocomotionCondition[] {
  const draw = randomStream(seed);
  const told = (walks: boolean, pace: number, way: number): LocomotionCondition => ({
    kind: "about", model, way: way + within * (2 * draw.next() - 1), pace, walking: walks,
    at: START + (walks ? RUN_UP : 0) + moment * draw.next(),
  });
  return walking.flatMap((walks) => paces.flatMap((pace) => ways.flatMap((way) =>
    Array.from({ length: draws }, () => told(walks, pace, way)))));
}

/** How long a trial of `conditions` plays at most: its last cue and `AFTER`, s. */
const longest = (conditions: readonly LocomotionCondition[]) =>
  Math.max(...conditions.map((condition) => scriptOf(condition).last)) + AFTER;

export const createLocomotionCases = perContext((context: GameContext) => {
  const { controllers: CONTROLLERS } = context.catalog;

  /** Why `value` cannot walk `model`: not a mind, or a named calibration that keeps it off that body. */
  function faultsOf(value: Json, model: BodyModel, subject?: Subject): readonly string[] {
    const record = typeof value === "object" && value !== null && !Array.isArray(value);
    const kind = record ? (value as { kind?: unknown }).kind : undefined;
    if (typeof kind !== "string" || !Object.hasOwn(CONTROLLERS, kind)) {
      return [`no mind: a config names its kind (${Object.keys(CONTROLLERS).join(", ")})`];
    }
    if (presetFitsModel(subject ?? {}, model)) return [];
    return [`named calibration allows ${subject?.models?.join(", ") || "no bodies"}; ${model} is unavailable`];
  }

  function locomotionCases(
    play: Json,
    conditions: readonly LocomotionCondition[],
  ): Cases<LocomotionCondition, LocomotionReading, BuiltLone> {
    return {
      arity: 1,
      play,
      conditions,
      seconds: longest(conditions),
      faults: (value, { model }, subject) => faultsOf(value, model, subject),
      world: ([mind], condition, engine, [seat]) => ({ kind: "lone", engine,
        lone: { model: condition.model, mind: mindOf(mind), script: scriptOf(condition).cues, floorSize: OPEN_FLOOR,
          ...seatCharacter(condition.model, seat),
          ...(condition.loadout && loadoutKey(condition.loadout) !== "empty,empty" ? { loadout: condition.loadout } : {}),
          ...(condition.kind === "leave" ? { lying: condition.lying } : {}),
          ...(condition.gusts ? { gusts: true as const } : {}),
          ...(condition.seed !== undefined ? { seed: condition.seed } : {}) } }),
      read: (built, condition) => readLocomotion(built, condition),
    };
  }

  /** Every protocol the drill may be played on, by name. */
  const LOCOMOTION_CASES: Readonly<Record<string, Cases<LocomotionCondition, LocomotionReading, BuiltLone>>> = Object.freeze({
    screen: locomotionCases(SCREEN, conditionsOf(SCREEN)),
    every: { ...locomotionCases(EVERY, everyOf(EVERY)), twin: "every-twin" },
    "every-twin": locomotionCases(EVERY_TWIN, everyOf(EVERY_TWIN)),
    run: { ...locomotionCases(RUN_BAR, runsOf(RUN_BAR)), twin: "run-twin" },
    "run-twin": locomotionCases(RUN_TWIN, runsOf(RUN_TWIN)),
    step: locomotionCases(STEP, stepsOf(STEP)),
    leave: locomotionCases(LEAVING, leavesOf(LEAVING)),
    about: locomotionCases(ABOUT, aboutsOf(ABOUT)),
    quadrupeds: locomotionCases(QUADRUPEDS, conditionsOf(QUADRUPEDS)),
  });

  return { LOCOMOTION_CASES };
});
