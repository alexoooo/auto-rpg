import { mindOf, seatCharacter } from "../evaluation.ts";
import type { Cases } from "../evaluation.ts";
import { OPEN_FLOOR, type BuiltLone } from "../lone.ts";
import { type GameContext, perContext } from "../../game/context.ts";
import { REPRESENTATIVE } from "../loadouts.ts";
import { DEFAULT_ENGINE } from "../../core/physics/engines.ts";
import { deepFreeze } from "../../core/state.ts";
import { createLocomotionCases } from "../locomotion/cases.ts";
import { EASED, TRAVEL, travelScript, type TravelBar, type TravelCondition, type TravelMode } from "./protocol.ts";
import { readTravel, type TravelReading } from "./read.ts";
import { later, turned } from "../twin.ts";

/**
 * Which of the travel trials a protocol plays: the confirmation's or the minimum's, the
 * confirmation's training twin, and the bar it is held to where eased.
 */
interface TravelChoice {
  readonly confirmation: boolean;
  /** The swerves (`swerves`) in place of the confirmation's or the minimum's trials. */
  readonly swerve?: boolean;
  /** The paces (`paces`) in their place. */
  readonly paces?: boolean;
  /** The walks ahead (`aheads`) in their place. */
  readonly ahead?: boolean;
  /** A fight's walks (`fights`) in their place. */
  readonly fight?: boolean;
  /** The dashes (`dashes`) in their place. */
  readonly dash?: boolean;
  /** The turns at a walk (`turns`) in their place. */
  readonly turn?: boolean;
  readonly twin?: boolean;
  readonly bar?: TravelBar;
}

/**
 * Minimum capability cases; confirmation reserves intermediate directions and starting headings.
 * Both run forward from a walk, and to a place by a route with a corner and to a goal moved while
 * the body runs, to each side, as the game's commanders order.
 * The confirmation's training twin (`twin`, `src/evaluation/twin.ts`) is the confirmation's
 * trials on the next four seeds, its starting headings and its ways turned halfway between the
 * confirmation's: research's to tune on, the confirmation held out.
 */
function conditions({ confirmation, twin = false, bar }: TravelChoice): TravelCondition[] {
  const seeds = [1, 2, 3, 4];
  const count = confirmation ? 16 : 8;
  return REPRESENTATIVE.flatMap(loadout => [false, true].flatMap(gusts => (twin ? later(seeds) : seeds).flatMap((seed, k) => {
    const heading = k * Math.PI / 2 + (confirmation ? Math.PI / 8 : 0) + (twin ? Math.PI / 4 : 0);
    const base = { model: "man" as const, loadout, gusts, seed, heading, ...(bar ? { bar } : {}) };
    const rows: TravelCondition[] = [];
    const add = (mode: TravelMode, way = 0, sense: 1 | -1 = 1) => {
      const pace = mode === "circle" ? TRAVEL.circleSpeed : mode === "facing" && way !== 0 ? TRAVEL.directional : TRAVEL.forward;
      rows.push({ ...base, mode, way, sense, pace });
    };
    add("forward");
    add("walking");
    const ways = Array.from({ length: count }, (_, k) => k * 360 / count);
    for (const way of twin ? turned(ways) : ways) {
      add("heading", way);
      add("facing", way);
    }
    for (const sense of [-1, 1] as const) {
      add("circle", 0, sense);
      add("corner", 0, sense);
      add("reverse", 0, sense);
      add("route", 0, sense);
      add("moved", 0, sense);
    }
    return rows;
  })));
}

/**
 * The swerves: a walk faced to its heading and asked to one side of it and the other (`TRAVEL.swerve`)
 * at `swervePace`, each side first, on 32 seeds, calm and in gusts, its twin on the next 32. In the
 * Warrior's bouts the falls with nothing touching came as the walk asked jumped by 0.7 to 0.8 m/s in
 * half a second, some 60 degrees off his facing, where other swings saw a third of that; on these
 * swerves at 0.4 and 0.8 m/s, 6 of the old balance's 7 falls in 32 trials came at 0.8. A mend that
 * halves the falls from near 0.37 a trial is told at about three times its error over 128.
 */
function swerves(twin: boolean): TravelCondition[] {
  const seeds = Array.from({ length: 32 }, (_, k) => k + 1);
  return REPRESENTATIVE.flatMap(loadout => [false, true].flatMap(gusts => (twin ? later(seeds) : seeds).flatMap((seed, k) =>
    [-1, 1].map((sense): TravelCondition => ({
      model: "man", loadout, gusts, seed, heading: k * Math.PI / 16 + (twin ? Math.PI / 32 : 0),
      mode: "swerve", way: TRAVEL.swerveWay, sense: sense as 1 | -1, pace: TRAVEL.swervePace,
    })))));
}

/** The ways the paces are asked, each `[way, sense]`: ahead, back and to each side of the heading. */
const PACE_WAYS: readonly (readonly [number, 1 | -1])[] = [[0, 1], [180, 1], [90, 1], [90, -1]];
/** The paces asked, m/s: those a walk is asked at in the man's bouts, 0.3 to 1. */
const PACES: readonly number[] = [0.4, 0.6, 0.8, 1];

/**
 * The paces: from a stand, a walk faced to its heading asked one way at one pace (`PACE_WAYS`,
 * `PACES`), held, then stopped, so a start from a stand, a stop and its twist are each read alone.
 * On the swerves the walk asked jumps each half second, so their 34 starts read 6 s and 19 steps to
 * their pace: a start is read there of a walk asked anew, not from a stand. Held to the eased bar
 * (`EASED`), as the run cell's: the bar as set is met by none. Calm and in gusts, on 4 seeds, its
 * twin on the next 4: 128 trials, as the swerves'.
 */
function paces(twin: boolean): TravelCondition[] {
  const seeds = [1, 2, 3, 4];
  return REPRESENTATIVE.flatMap(loadout => [false, true].flatMap(gusts => (twin ? later(seeds) : seeds).flatMap((seed, k) =>
    PACE_WAYS.flatMap(([way, sense]) => PACES.map((pace): TravelCondition => ({
      model: "man", loadout, gusts, seed, heading: k * Math.PI / 2 + (twin ? Math.PI / 4 : Math.PI / 8),
      mode: "facing", way, sense, pace, bar: EASED,
    }))))));
}

/** The paces a walk ahead is asked, m/s: a slow walk's and a brisk one's, a walk past where a flat walk holds, and between. */
const AHEAD: readonly number[] = [0.5, 1.2, 1.6, 2];

/**
 * The walks ahead: from a stand, faced to his heading, a walk asked straight ahead at one pace
 * (`AHEAD`), held, then stopped: the pace held, the steps' forecasts, the stance's rise, the stance
 * knee and the ankle's work, read on a walk that goes the way he faces. The balance's own walk is
 * asked, its carriage the balance's (the walk's `square`), so its steps are the balance's at every
 * pace, the run never taking them over; the ask clipped to its walk envelope, as any walk's is. Held to the eased bar
 * (`EASED`), as `paces`. Calm and in gusts, on 16 seeds, each its own heading, so a calm walk is
 * read at 16 headings, as many trials as `paces`; its twin on the next 16, headings between.
 */
function aheads(twin: boolean): TravelCondition[] {
  const seeds = Array.from({ length: 16 }, (_, k) => k + 1);
  return REPRESENTATIVE.flatMap(loadout => [false, true].flatMap(gusts => (twin ? later(seeds) : seeds).flatMap((seed, k) =>
    AHEAD.map((pace): TravelCondition => ({
      model: "man", loadout, gusts, seed, heading: k * Math.PI / 8 + (twin ? Math.PI / 16 : Math.PI / 32),
      mode: "facing", way: 0, sense: 1, pace, bar: EASED, gait: "square",
    })))));
}

/**
 * A fight's walks: faced to his heading, from 1 s to 15 s, the walks a fight asks (`FIGHT_WALKS`),
 * each after a stand as long as a fight's, drawn on the seed, each in the gait the Warrior's Mind
 * asks a walk so long with (`FIGHT_GAITS`): his run most, a strike's walk on Move's `otherwise`; then a stop.
 * Read for how far each walk went against how far it asked, the seconds going backward while asked
 * ahead, and falls and stubs: nothing of a way's is held. Calm and in gusts on 64 seeds, each its
 * own heading, 128 trials as `ahead`'s; its twin on the next 64 at headings between.
 */
function fights(twin: boolean): TravelCondition[] {
  const seeds = Array.from({ length: 64 }, (_, k) => k + 1);
  return REPRESENTATIVE.flatMap(loadout => [false, true].flatMap(gusts => (twin ? later(seeds) : seeds).flatMap((seed, k) => ({
    // Its pace is each walk's own (`FIGHT_WALKS`).
    model: "man" as const, loadout, gusts, seed, heading: k * Math.PI / 32 + (twin ? Math.PI / 64 : 0),
    mode: "fight" as const, way: 0, sense: 1 as const, pace: 0, bar: EASED,
  }))));
}

/**
 * The dashes: from a stand, faced to his heading, the run asked straight ahead at the most a run is
 * asked (`TRAVEL.forward`), held, then stopped: how soon he is going at each speed, how far he has gone
 * by each second and how soon he stands again (feet's `Rise` and `stopSeconds`), and what he fell in.
 * Held to the eased bar (`EASED`), as the run cell's. Calm and in gusts on 16 seeds, each its own
 * heading: 32 trials, a look's; its twin on the next 16, headings between.
 */
function dashes(twin: boolean): TravelCondition[] {
  const seeds = Array.from({ length: 16 }, (_, k) => k + 1);
  return REPRESENTATIVE.flatMap(loadout => [false, true].flatMap(gusts => (twin ? later(seeds) : seeds).map((seed, k): TravelCondition => ({
    model: "man", loadout, gusts, seed, heading: k * Math.PI / 8 + (twin ? Math.PI / 16 : Math.PI / 32),
    mode: "forward", way: 0, sense: 1, pace: TRAVEL.forward, bar: EASED,
  }))));
}

/** The paces a walk is turned at, m/s, and how far it is turned, degrees. */
const TURN_PACES: readonly number[] = [1, 1.5];
const TURNS: readonly number[] = [45, 90, 135, 180];

/**
 * The turns: at a walk facing its way, told at once to go and face another way (`TURNS`), to each side, then a stop: how soon he goes the
 * new way (`turnedAt`), what he lost against his orders and whether he fell. The corners and reversals are a run's, and the swerves keep
 * his facing, so no drill turned a walk as a fight does. Held to the eased bar (`EASED`). Calm and in gusts, on 4 seeds, its twin on the
 * next 4, headings between: 128 trials.
 */
function turns(twin: boolean): TravelCondition[] {
  const seeds = [1, 2, 3, 4];
  return REPRESENTATIVE.flatMap(loadout => [false, true].flatMap(gusts => (twin ? later(seeds) : seeds).flatMap((seed, k) =>
    TURNS.flatMap(way => [-1, 1].flatMap(sense => TURN_PACES.map((pace): TravelCondition => ({
      model: "man", loadout, gusts, seed, heading: k * Math.PI / 2 + (twin ? Math.PI / 4 : Math.PI / 8),
      mode: "turn", way, sense: sense as 1 | -1, pace, bar: EASED, gait: "square",
    })))))));
}

export const createTravelCases = perContext((context: GameContext) => {
  const admission = createLocomotionCases(context).LOCOMOTION_CASES.run!;
  const protocol = (choice: TravelChoice): Cases<TravelCondition, TravelReading, BuiltLone> => {
    const { confirmation, twin = false, bar, swerve = false, paces: paced = false, ahead = false, fight = false, dash = false,
      turn = false } = choice;
    const cases = swerve ? swerves(twin) : paced ? paces(twin) : ahead ? aheads(twin) : fight ? fights(twin) : dash ? dashes(twin)
      : turn ? turns(twin) : conditions({ confirmation, twin, bar });
    return {
      arity: 1,
      engine: DEFAULT_ENGINE,
      play: { target: TRAVEL, confirmation, ...(twin ? { twin } : {}), ...(bar ? { bar } : {}) },
      conditions: cases,
      seconds: Math.max(...cases.map(c => travelScript(c).end)),
      faults: (value, c, subject) => admission.faults?.(value, { kind: "run", model: c.model }, subject) ?? [],
      world: ([mind], c, engine, [seat]) => ({ kind: "lone", engine, lone: {
        model: c.model, mind: mindOf(mind), loadout: c.loadout, steadiness: 0, floorSize: OPEN_FLOOR,
        heading: c.heading, seed: c.seed, script: travelScript(c).cues,
        ...seatCharacter(c.model, seat), ...(c.gusts ? { gusts: true as const } : {}),
      } }),
      read: readTravel,
    };
  };
  return { TRAVEL_CASES: deepFreeze({
    minimum: protocol({ confirmation: false }),
    confirmation: { ...protocol({ confirmation: true }), twin: "confirmation-twin" },
    "confirmation-twin": protocol({ confirmation: true, twin: true }),
    // The same trials held to the eased bar (`EASED`): the bar as set was met by none of 6657.
    eased: protocol({ confirmation: false, bar: EASED }),
    "eased-confirmation": { ...protocol({ confirmation: true, bar: EASED }), twin: "eased-confirmation-twin" },
    "eased-confirmation-twin": protocol({ confirmation: true, twin: true, bar: EASED }),
    swerve: { ...protocol({ confirmation: true, swerve: true }), twin: "swerve-twin" },
    "swerve-twin": protocol({ confirmation: true, twin: true, swerve: true }),
    paces: { ...protocol({ confirmation: true, paces: true }), twin: "paces-twin" },
    "paces-twin": protocol({ confirmation: true, twin: true, paces: true }),
    ahead: { ...protocol({ confirmation: true, ahead: true }), twin: "ahead-twin" },
    "ahead-twin": protocol({ confirmation: true, twin: true, ahead: true }),
    fight: { ...protocol({ confirmation: true, fight: true }), twin: "fight-twin" },
    "fight-twin": protocol({ confirmation: true, twin: true, fight: true }),
    dash: { ...protocol({ confirmation: true, dash: true }), twin: "dash-twin" },
    "dash-twin": protocol({ confirmation: true, twin: true, dash: true }),
    turn: { ...protocol({ confirmation: true, turn: true }), twin: "turn-twin" },
    "turn-twin": protocol({ confirmation: true, twin: true, turn: true }),
  }) };
});
