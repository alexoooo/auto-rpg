/**
 * **How a cell is judged from its trials**: by its judge (`JUDGES`), what a trial keeps for it
 * and each trial's value in the game's own terms; the reading's value their mean over its whole
 * protocol (`valueOf`), and a version against another paired trial by trial, beyond the spread of
 * the trials (`compareValues`); with the figures beside it and a strike's hit against the
 * person's (`personOf`).
 */
import { loadoutKey, type Loadout } from "../../core/bodies/items/carried.ts";
import type { Json } from "../evaluation.ts";
import type { BackStepReading } from "../back-step/read.ts";
import { coverValue, type CoverReading } from "../cover/read.ts";
import { STAND_WITHIN } from "../fall.ts";
import { ordersValue } from "../order-time.ts";
import { ROW_HEAD, rounded, type Kept, type Result } from "../results.ts";
import { mean, medianOf, pairBootstrap } from "../stats.ts";
import { BAR, strikeOffered, strikeTrade, type StrikeReading } from "../strike/read.ts";
import type { WayUpReading } from "../way-up/cases.ts";
import { ATTEMPT_CAP, attemptsValue, wayUpAttempts } from "../way-up/read.ts";
import type { HitFigure } from "../../skills/strikes/shared/strike.ts";
import type { Cell, Judge, Reading } from "./cells.ts";

/**
 * **What a fall costs** a trial of any skill but a way up's that ends down, s: the reference time
 * to stand (`STAND_WITHIN`), the same on every body, so no cell moves for a way up it does not read.
 */
export const FALL_PRICE = STAND_WITHIN;

/** A reading as its judge needs it: how its trials are valued, and for a strike what its figure reads of the hit. */
type Judged = Pick<Reading, "judge"> & { readonly hit?: HitFigure };

/**
 * A trial as the table reads it: its condition's name (`caseName`), what its judge keeps of it
 * (null for a fault), and its outcome's label where its result says.
 */
export interface Trial {
  readonly at: string;
  readonly kept: Kept | null;
  readonly outcome: string | null;
}

/** A result's trials on the conditions `names`, its list's. */
export const resultTrials = (result: Pick<Result, "trials" | "outcomes">, names: readonly string[]): Trial[] =>
  (result.trials ?? []).map((row, k) => ({
    at: names[k]!,
    kept: row && row.slice(ROW_HEAD),
    outcome: row && (result.outcomes?.[row[1]!]?.label ?? null),
  }));

/** What a value is counted in, and which way is better. */
interface ValueUnit {
  readonly unit: string;
  readonly better: "higher" | "lower";
}

/**
 * **A judge**, how a cell's trials of one kind are valued. `keep` takes what a trial keeps for it
 * from its drill's reading, a row of numbers whose places `places` names in order; `value` gives
 * one trial's value in the game's own terms, from its row and its outcome, a fall's rest costing
 * `rise` s (the table's `FALL_PRICE`), null where the trial does not count; `figures` says in
 * words what the trials came to beside their value; `unit` is what the value is counted in. A
 * strike's row and figures also read its hit (`HitFigure`), where its reading names one.
 */
interface TableJudge {
  readonly places: readonly string[];
  readonly unit: ValueUnit;
  keep(read: Json, hit: HitFigure | undefined): Kept;
  value(kept: Kept, outcome: string | null, rise: number): number | null;
  figures(trials: readonly Trial[], hit: HitFigure | undefined): string;
}

/** The row of `values`, each in its place as `places` names them in order. */
const rowOf = <P extends string>(places: readonly P[], values: Readonly<Record<P, number | null>>): Kept =>
  places.map((place) => values[place]);

/** **A kept row read by name**: a function that gives the number in the place named, as `places` names them in order. */
const placesOf = <P extends string>(places: readonly P[], row: Kept) => (place: P): number | null => row[places.indexOf(place)];

/**
 * The movement a value reads: the seconds lost against the orders and how long down at the end,
 * absent from a reading made before they were read.
 */
type Moved = { readonly lost?: number; readonly downFor?: number | null; readonly fell: boolean };

/** What a hit gives a strike's figure (`StrikeHit`). */
type Hit = {
  readonly speed: number | null;
  readonly energy: number;
  readonly closing: number;
  readonly held: { readonly value: number } | null;
};

const flag = (value: boolean): number => value ? 1 : 0;
const number = (value: number | null | undefined): number | null => value == null ? null : rounded(value);

/**
 * A way up's row: its attempts (null for a fall not made, 0 for one not exercised), those that
 * reached where it goes and their seconds together (`wayUpAttempts`); whether the body stood;
 * those let go stuck against an object, absent from a row kept before they were counted.
 */
const WAY_UP_PLACES = ["attempts", "reached", "reachedSeconds", "stood", "obstructed"] as const;

/**
 * **A way up's judge**: its seconds an attempt (`attemptsValue`, an attempt not reaching where it
 * goes at `ATTEMPT_CAP`); a fall not made or not exercised does not count.
 */
const WAY_UP: TableJudge = {
  places: WAY_UP_PLACES,
  unit: { unit: "s an attempt", better: "lower" },
  keep(read) {
    const r = read as WayUpReading;
    const one = wayUpAttempts(r);
    return rowOf(WAY_UP_PLACES, {
      attempts: one?.attempts ?? null, reached: one?.reached ?? null, reachedSeconds: number(one?.reachedSeconds),
      stood: flag(r.stood && r.verified !== null), obstructed: one?.obstructed ?? null,
    });
  },
  value(kept) {
    const at = placesOf(WAY_UP_PLACES, kept);
    if (at("attempts") === null) return null;
    return attemptsValue({ attempts: at("attempts")!, reached: at("reached")!, reachedSeconds: at("reachedSeconds")! });
  },
  figures(trials) {
    const rows = trials.map((trial) => placesOf(WAY_UP_PLACES, trial.kept!));
    const made = rows.filter((at) => at("attempts") !== null);
    const exercised = made.filter((at) => at("attempts")! > 0);
    const attempts = exercised.reduce((sum, at) => sum + at("attempts")!, 0);
    const reached = exercised.reduce((sum, at) => sum + at("reached")!, 0);
    const obstructed = exercised.reduce((sum, at) => sum + (at("obstructed") ?? 0), 0);
    return `${attempts} attempts over ${exercised.length} falls, ${reached} reached, the rest at ${ATTEMPT_CAP} s, `
      + `${obstructed} let go stuck against an object; ${made.length - exercised.length} falls not exercised, `
      + `${rows.length - made.length} not made; ${made.filter((at) => at("stood")).length} of ${made.length} stood`;
  },
};

/**
 * A move's row: the seconds lost against the orders (null where the reading has none); how long
 * down at the end, s (null where it stood); whether it fell.
 */
const ORDERS_PLACES = ["lost", "downFor", "fell"] as const;

/** **A move's judge**: its seconds lost against its orders, a fall's rest added (`ordersValue`). */
const ORDERS: TableJudge = {
  places: ORDERS_PLACES,
  unit: { unit: "s lost against the orders", better: "lower" },
  keep(read) {
    const r = read as Moved;
    return rowOf(ORDERS_PLACES, { lost: number(r.lost), downFor: number(r.downFor), fell: flag(r.fell) });
  },
  value(kept, _outcome, rise) {
    const at = placesOf(ORDERS_PLACES, kept);
    return at("lost") === null ? null : ordersValue({ lost: at("lost")!, downFor: at("downFor")! }, rise);
  },
  figures(trials) {
    const rows = trials.map((trial) => placesOf(ORDERS_PLACES, trial.kept!));
    return `${rows.filter((at) => at("fell")).length} fell, ${rows.filter((at) => at("downFor") !== null).length} ended down`;
  },
};

/**
 * A strike's row: the life traded, hp, and the cycle before a fall's rise, s (`strikeTrade`; null
 * for an action not begun); whether the striker fell; what the figure reads of the hit (null
 * where nothing hit or the reading names no figure).
 */
const STRIKE_PLACES = ["net", "cycle", "down", "hit"] as const;

/**
 * **A blow's judge**: its life traded over its cycle, a fall adding its rise; a blow not begun
 * where the drill asked for it (`strikeOffered`) is worth 0, and one whose fixture did not reach
 * its case does not count.
 */
const STRIKE: TableJudge = {
  places: STRIKE_PLACES,
  unit: { unit: "hp a second traded", better: "higher" },
  keep(read, hit) {
    const r = read as StrikeReading & { readonly hit: Hit | null };
    const trade = r.taken === undefined || r.recovers === undefined ? null : strikeTrade(r);
    return rowOf(STRIKE_PLACES, {
      net: number(trade?.net), cycle: number(trade?.cycle), down: flag(r.down),
      hit: r.hit === null || hit === undefined ? null : rounded(figureOf(hit, r.hit)),
    });
  },
  value(kept, outcome, rise) {
    const at = placesOf(STRIKE_PLACES, kept);
    if (at("net") !== null) return at("net")! / (at("cycle")! + (at("down") ? rise : 0));
    return strikeOffered(outcome) ? 0 : null;
  },
  figures(trials, hit) {
    const rows = trials.map((trial) => ({ at: placesOf(STRIKE_PLACES, trial.kept!), outcome: trial.outcome }));
    const begun = rows.filter(({ at }) => at("net") !== null);
    const declined = rows.filter(({ at, outcome }) => at("net") === null && strikeOffered(outcome));
    const onMark = begun.filter(({ at, outcome }) => (outcome === "landed" || outcome === "weak") && at("hit") !== null);
    const median = medianOf(onMark.map(({ at }) => at("hit")!))?.toFixed(2) ?? "-";
    const unit = hit === "energy" ? "J" : "m/s";
    const figure = hit === undefined ? "" : `; the hit's ${median} ${unit} on the mark (median; the person's ${personOf(hit)})`;
    return `${begun.length} begun, ${onMark.length} on the mark, ${rows.filter(({ at }) => at("down")).length} fell, `
      + `${declined.length} not begun at 0; ${outcomeCounts(trials)}${figure}`;
  },
};

/**
 * A cover's row: the life lost, hp (null where the opponent attempted no attack); the blows that
 * touched, those the buckler met first, the life lost on the head, hp; whether it fell.
 */
const COVER_PLACES = ["lost", "blows", "shielded", "headTaken", "down"] as const;

/** **A cover's judge**: its life lost to the opponent's blows (`coverValue`); a cover never attacked does not count. */
const COVER: TableJudge = {
  places: COVER_PLACES,
  unit: { unit: "hp lost a trial", better: "lower" },
  keep(read) {
    const r = read as CoverReading;
    return rowOf(COVER_PLACES, {
      lost: number(coverValue(r)), blows: r.blows, shielded: r.shielded, headTaken: rounded(r.headTaken), down: flag(r.down),
    });
  },
  value(kept) {
    return placesOf(COVER_PLACES, kept)("lost");
  },
  figures(trials) {
    const rows = trials.map((trial) => placesOf(COVER_PLACES, trial.kept!));
    const blows = rows.reduce((sum, at) => sum + at("blows")!, 0);
    const shielded = rows.reduce((sum, at) => sum + at("shielded")!, 0);
    const head = rows.reduce((sum, at) => sum + at("headTaken")!, 0).toFixed(1);
    const fell = rows.filter((at) => at("down")).length;
    const unattacked = rows.filter((at) => at("lost") === null).length;
    return `${shielded} of ${blows} blows met by the buckler first, ${head} hp on the head, ${fell} fell, ${unattacked} unattacked`;
  },
};

/**
 * A step out of a blow's way's row: the life lost to the punches thrown at it, hp; how many were thrown, took a landed blow's
 * life, and left it out of the attacker's reach; whether it went down.
 */
const EVADE_PLACES = ["lost", "thrown", "taken", "left", "down"] as const;

/**
 * **A step out of a blow's way's judge**: the share of the punches thrown at it that took its life, a trial it
 * fell in as though all had; one with none thrown and no fall does not count.
 */
const EVADE: TableJudge = {
  places: EVADE_PLACES,
  unit: { unit: "share of punches taken, a fall as all", better: "lower" },
  keep(read) {
    const r = read as BackStepReading;
    return rowOf(EVADE_PLACES, { lost: rounded(r.lost), thrown: r.thrown, taken: r.taken, left: r.left, down: flag(r.down) });
  },
  value(kept) {
    const at = placesOf(EVADE_PLACES, kept);
    if (at("down")) return 1;
    return at("thrown")! > 0 ? at("taken")! / at("thrown")! : null;
  },
  figures(trials) {
    const rows = trials.map((trial) => placesOf(EVADE_PLACES, trial.kept!));
    const sum = (place: "thrown" | "taken" | "left") => rows.reduce((total, at) => total + at(place)!, 0);
    const fell = rows.filter((at) => at("down")).length;
    return `${sum("taken")} of ${sum("thrown")} punches taken, ${sum("left")} left it out of reach, ${fell} fell`;
  },
};

/** **Every judge**, by its name (`Judge`). */
export const JUDGES: Readonly<Record<Judge, TableJudge>> = Object.freeze({
  "way-up": WAY_UP, orders: ORDERS, strike: STRIKE, cover: COVER, evade: EVADE,
});

/**
 * The loadout a condition is played holding: its own; or `left` (empty where it names none) and
 * `held` in the right (the Cover drill's); empty hands where it names neither.
 */
const loadoutOf = (condition: Record<string, unknown>): Loadout => condition.loadout ? condition.loadout as Loadout
  : { left: (condition.left ?? "empty") as Loadout["left"], right: (condition.held ?? "empty") as Loadout["right"] };

/** Those of `cases` on `cell`'s body, and on its loadout where `reading` lays its trials out by loadout. */
export function casesOn<T extends { readonly condition: Json }>(
  cell: Pick<Cell, "body" | "loadout">,
  reading: Pick<Reading, "byLoadout">,
  cases: readonly T[],
): T[] {
  return cases.filter(({ condition }) => {
    const one = condition as Record<string, unknown>;
    return one.model === cell.body && (!reading.byLoadout || loadoutKey(loadoutOf(one)) === loadoutKey(cell.loadout));
  });
}

/**
 * **A reading's value**: each counted trial's, by its condition's name; whether the protocol is
 * whole (every case has a trial, none faulted); the trials' mean (null where it is not whole or
 * none counts); and the figures beside it in words.
 */
export interface Valued {
  readonly trials: ReadonlyMap<string, number>;
  readonly whole: boolean;
  readonly value: number | null;
  readonly figures: string;
}

/**
 * **`trials` valued as `reading` reads them**, a fall's rest costing `rise` s, against the
 * protocol's `required` cases by name: valued only where every case has a trial and none faulted,
 * so one trial never stands for a protocol.
 */
export function valueOf(reading: Judged, trials: readonly Trial[], required: readonly string[], rise: number): Valued {
  const present = new Set(trials.map(trial => trial.at));
  const missing = required.filter(name => !present.has(name)).length;
  const read = trials.filter(trial => trial.kept !== null);
  const faulted = trials.length - read.length;
  const judge = JUDGES[reading.judge];
  const values = new Map<string, number>();
  for (const trial of read) {
    const value = judge.value(trial.kept!, trial.outcome, rise);
    if (value !== null) values.set(trial.at, value);
  }
  const whole = trials.length > 0 && missing === 0 && faulted === 0;
  const coverage = missing || faulted ? `; ${required.length - missing} of ${required.length} cases, ${faulted} faulted` : "";
  return { trials: values, whole, value: whole && values.size > 0 ? mean([...values.values()]) : null,
    figures: `${values.size} of ${trials.length} trials counted, ${judge.figures(read, reading.hit)}${coverage}` };
}

/** How many of `trials` came to each outcome, the commonest first: `23 landed, 6 outside`. */
export function outcomeCounts(trials: readonly Trial[]): string {
  const counts = new Map<string, number>();
  for (const { outcome } of trials) if (outcome !== null) counts.set(outcome, (counts.get(outcome) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).map(([label, count]) => `${count} ${label}`).join(", ");
}

/**
 * What a hit gives the figure `figure` reads (`HitFigure`): a limb's speed over its last run in;
 * the contact's energy; its closing speed, a point's or teeth's.
 */
function figureOf(figure: HitFigure, hit: Hit): number {
  switch (figure) {
    case "fist": case "foot": return hit.speed ?? 0;
    case "energy": return hit.energy;
    case "point": case "teeth": return hit.closing;
    default: {
      const never: never = figure;
      throw new Error(`no hit figure ${String(never)}`);
    }
  }
}

/** **The person's figure** for a hit's `figure` (`BAR`, `src/evaluation/strike/read.ts`): a scale beside a value, deciding nothing. */
export function personOf(figure: HitFigure): string {
  switch (figure) {
    case "fist": return `${BAR.speed.right} m/s rear hand, ${BAR.speed.left} m/s lead`;
    case "foot": return `${BAR.foot} m/s`;
    case "energy": return `${BAR.held.energy} J`;
    case "point": return `${BAR.held.point} m/s`;
    case "teeth": return "none: a person does not bite";
    default: {
      const never: never = figure;
      throw new Error(`no hit figure ${String(never)}`);
    }
  }
}

/**
 * A comparison of two versions (`compareValues`): the verdict, the conditions paired, and the mean
 * difference with its interval's low and high ends (null where none paired).
 */
interface Comparison {
  readonly verdict: "better" | "worse" | "within" | "unpaired";
  readonly pairs: number;
  readonly difference: number | null;
  readonly low: number | null;
  readonly high: number | null;
}

/**
 * **A version against another**, trial by trial on the conditions both counted: the mean
 * difference (`now` less `then`) with its 95 % paired bootstrap interval, and the verdict: `better`
 * or `worse` where the interval leaves zero on that side (`better` the way `unit` says), else
 * `within` the spread of the trials; `unpaired` where no condition counted in both.
 */
export function compareValues(now: ReadonlyMap<string, number>, then: ReadonlyMap<string, number>, unit: ValueUnit): Comparison {
  const differences = [...now].flatMap(([key, value]) => then.has(key) ? [value - then.get(key)!] : []);
  const estimate = pairBootstrap(differences, mean);
  if (estimate === null) return { verdict: "unpaired", pairs: 0, difference: null, low: null, high: null };
  // The interval turned so that a gain is positive.
  const [low, high] = unit.better === "higher" ? [estimate.low, estimate.high] : [-estimate.high, -estimate.low];
  const verdict = low > 0 ? "better" : high < 0 ? "worse" : "within";
  return { verdict, pairs: differences.length, difference: estimate.value, low: estimate.low, high: estimate.high };
}
