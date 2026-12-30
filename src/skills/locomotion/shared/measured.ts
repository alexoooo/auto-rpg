import carriagesMeasured from "../../../../assets/skills/locomotion/carriages.json" with { type: "json" };
import { carriedIn, type Carried } from "../../../core/bodies/items/carried.ts";
import { SIDES, type Side } from "../../../core/bodies/bilateral.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { handSet } from "../../../core/hand-set.ts";
import { derive, sourced, type Quantity } from "../../../core/quantity.ts";
import type { SourceKey } from "../../../core/sources.ts";
import { deepFreeze } from "../../../core/state.ts";
import { mirroredEnvelope, slowerEnvelope, type WalkEnvelope } from "../../../control/balance/walk-envelope.ts";
import type { GaitStop } from "../../framework/locomotion-part.ts";
import { measuredBody, nearestBody, validBodies, type MeasuredBody } from "../../framework/profile/measured-body.ts";
import { chosenVariation } from "../../framework/variations.ts";
import type { CarriageNumbers } from "../../framework/profile/profile.ts";
import { dataInCode } from "../../../core/data/asset.ts";

const walkMeasured =
  dataInCode(new URL("../../../../assets/skills/locomotion/balance/walk-envelope.bin", import.meta.url)) as EnvelopeTable;
const runMeasured = dataInCode(new URL("../../../../assets/skills/locomotion/run/run-envelope.bin", import.meta.url)) as EnvelopeTable;
const stopsMeasured = dataInCode(new URL("../../../../assets/skills/locomotion/stops.bin", import.meta.url));

/**
 * **What a gait can do, measured**, read in one place: how fast each gait walks each way and turns
 * (its envelope), how it stops at each rate of braking, and how a body stands in each carriage.
 * Each is read of the measured body nearest the body asking, by its numbers alone (`nearestBody`:
 * its stature and mass, however far), so a body made tomorrow reads what the bodies nearest it
 * measured. What its hands hold picks within that body's readings, where an asset measured it apart
 * (`eachHeld`): each was measured in the right hand, is read mirrored for the left, and with both
 * hands full the slower of the two holds.
 *
 * - **The balance's envelope** (`walkEnvelope`): `assets/skills/locomotion/balance/walk-envelope.bin`,
 *   which `research/skills/locomotion/walk/walk-envelope.mjs --write` writes from the gait battery
 *   (`research/skills/locomotion/walk/walk-trials.mjs`' walk, five ways at each speed) and the turn
 *   battery (its turn: half round each way at each rate, walking at each of the gait battery's
 *   speeds up to the fastest walk, from the walk's setting off and through its first strides as
 *   well as under way; and a quarter round onto a way to the side asked from the turn's start, as a
 *   fight walks to a place beside where the body faces), and which names the harness and rate it
 *   was measured on. It is a parent-axis Rapier reference at that harness and rate; it does not
 *   validate another gameplay engine or a reduced balance allowance. A turn is read at each speed
 *   because it depends on it: a body may turn several times faster a little below its fastest walk
 *   than at it, so one turn for all speeds would make a run crawl round a bend. Measured on the
 *   body as a fight plays it, at the rate the asset names: in the guard, under its character's
 *   steadiness, with each thing a fight puts in its right hand. A body holding one of them reads
 *   that item's own envelope where the asset measured it, and the least of them where not.
 *   Another rate, or another thing carried, is a body the table did not see.
 * - **The run's envelope** (`runEnvelope`): the walk and run (`src/skills/locomotion/run/run/run.ts`)
 *   free to run, `assets/skills/locomotion/run/run-envelope.bin`, each way's walks by the rule
 *   (`research/skills/locomotion/walk/walk-envelope.mjs --legs run`), and its turns.
 * - **The stops** (`measuredStops`): `assets/skills/locomotion/stops.bin`,
 *   `research/skills/locomotion/walk/walk-stops.mjs`, each gait's at each rate, by what the
 *   right hand holds.
 * - **The carriages** (`measuredCarriages`): `assets/skills/locomotion/carriages.json`, how a body
 *   walking in each carriage stands (`CarriageNumbers`), by the carriage's name (`CARRIAGES`): the
 *   mean over the trials of a Warrior sparring a Warrior, each walking square or staggered, 5,287
 *   and 5,269 bodies (sd 0.10 m stagger, 0.11 width, 0.015 and 0.020 height); what a walk in it
 *   leaves the body standing at in a search (`Leaves.balance`). A carriage none was measured
 *   walking in has none.
 *
 * An asset that keys its readings by model names each model's numbers beside them (`bodies`,
 * `bodiesOf`), and is read by those numbers alone. The envelopes and the stops are kept by the
 * balance variation they were measured on (`variations`, `BalanceVariation`): a body reads those of
 * the variation it runs, and a variation measured on no body reads none. The walk's envelope keeps
 * a walk other than the balance's own apart (`walks`, by `walk/<variation>`), which a body holding
 * that walk alone reads (`walkOf`); the stops are kept by each walk's name already.
 */

/** The balance whose measurements a body with no balance of its own reads. */
export const DEFAULT_BALANCE = "push";

/**
 * **The balance variation a body of `spec` runs** (`chosenVariation`), whose envelopes and stops
 * it reads; the balance's own where its character has no balance, as every body read before the
 * variations were measured apart.
 */
export const balanceOf = (spec: Pick<BodySpec, "skills">): string =>
  chosenVariation(spec, "balance", { kind: "balance" }) ?? DEFAULT_BALANCE;

/**
 * The balance each reads the measurements of where its own were not taken, or that one's: each but goes by its
 * steps, catches, or stops and goes on, its own way. The stops kept as `wheeling` were taken on the balance before it, which differed only
 * in how it turned.
 */
const MEASURED_AS: Readonly<Record<string, string>> = Object.freeze({ wheeling: "thrown",
  catching: "wheeling", righting: "catching", easing: "righting", quickening: "easing" });
/** The balance variations `balance` reads the measurements of, in order: its own, then those it reads until its own are taken. */
const readsOf = (balance: string): readonly string[] =>
  balance in MEASURED_AS ? [balance, ...readsOf(MEASURED_AS[balance]!)] : [balance];
/** What `kept` holds of each balance variation `balance` reads (`readsOf`), in that order. */
const measuredOn = <R>(kept: ReadonlyMap<string, R> | undefined, balance: string): readonly R[] =>
  readsOf(balance).map((one) => kept?.get(one)).filter((held) => held !== undefined);

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** A body an asset measured, as numbers, with what the asset kept of it. */
type Measured<R> = MeasuredBody & { readonly row: R };

/**
 * **The one lookup**: of the bodies `measured`, the readings of the one a body of `spec` reads
 * (`nearestBody`, what it holds aside); null where none was measured.
 */
const nearest = <R>(measured: readonly Measured<R>[], spec: BodySpec): R | null => nearestBody(measured, spec, false)?.row ?? null;

/** Each model an asset keys its readings by, as numbers (`MeasuredBody`): what its writer writes beside them. */
type Bodies = Readonly<Record<string, MeasuredBody>>;

/**
 * **The numbers of each model of `models`**, as an asset's writer writes them beside its readings
 * (`bodies`): each model's spec (`spec`, which a research script builds) as numbers, what it holds aside.
 */
export function bodiesOf(models: Readonly<Record<string, unknown>>, spec: (model: string) => BodySpec): Bodies {
  return Object.fromEntries(Object.keys(models).map((model) => {
    const { stature, mass } = measuredBody(spec(model));
    return [model, { stature, mass }];
  }));
}

/** The bodies of an asset that keys its readings by model, each as its numbers (`bodies`), with its key and readings. */
function byModel<R>(bodies: unknown, models: Readonly<Record<string, R>>, what: string,
): readonly Measured<{ readonly key: string; readonly row: R }>[] {
  const named = isRecord(bodies) ? bodies : {};
  return Object.entries(models).map(([key, row]) => {
    const found = [named[key]];
    if (!validBodies(found)) throw new Error(`${what} gives no numbers for ${key}`);
    const { stature, mass } = found[0]!;
    return { stature, mass, row: { key, row } };
  });
}

/**
 * **The rule**: the fastest speed of a battery at which every one of its `trials` held, whatever a
 * slower speed did; 0 if none. `counts` is how many held at each speed, null where the battery did
 * not play them all (it gave up on the speed at a trial that did not hold).
 */
function fastestEvery(speeds: readonly number[], trials: number, counts: readonly (number | null)[]): number {
  let fastest = 0;
  for (let i = 0; i < speeds.length; i++) if (counts[i] === trials) fastest = speeds[i]!;
  return fastest;
}

/**
 * How many of a speed's turns at a rate must have held for the body to be taken to turn so. Of the 56 a body holding one thing is
 * asked, two may fail.
 */
export const TURN_HELD_SHARE = handSet({
  name: "TURN_HELD_SHARE", sort: "own",
  says: "The share of the turns tried at a speed and a rate that must hold for a body to be read as turning at it.",
  value: .95,
});

/**
 * A body's readings in an envelope's asset: its one fastest walk where it measured no way by
 * itself, or each way's trials (`wayHeld`, in the order of `ways`), and its turns.
 */
interface EnvelopeEntry {
  readonly walk?: number;
  /** How many walks each way walked at each speed, and how many of them held at each, null where not all were played. */
  readonly wayTrials?: number;
  readonly wayHeld?: readonly (readonly (number | null)[])[];
  /**
   * The least pace a calm walk that held went along its way at each speed, null where none held; a
   * reading measured before the asset kept it has none, and is taken to have gone as asked.
   */
  readonly wayWent?: readonly (readonly (number | null)[])[];
  /**
   * At each speed up to its fastest walk forward, how many of its turns held at each rate (`EnvelopeTable.rates`),
   * null where not all were played.
   */
  readonly turnHeld: readonly (readonly (number | null)[])[];
}

/**
 * A model's readings in an envelope's asset: over every thing its right hand can hold, the least, with each one's own where
 * measured. A model measured with some of them alone has no reading over every one.
 */
type EnvelopeModel = Partial<EnvelopeEntry> & { readonly holds?: Readonly<Record<string, EnvelopeEntry>> };

/** Whether `model` was measured over every thing its right hand can hold. */
const overEvery = (model: EnvelopeModel): model is EnvelopeModel & EnvelopeEntry => model.turnHeld !== undefined;

/** A reading in an envelope's asset, where it stands there, and whether it is over every thing the asset's bodies held. */
interface EnvelopeRead {
  readonly entry: EnvelopeEntry;
  readonly at: string;
  readonly every: boolean;
}

/**
 * What `model`, which stands at `at`, read with `carried` in the right hand: that thing's own reading, or the one over every thing
 * where it was not measured apart; null where the model has neither, so no hand reads what another held.
 */
function readWith(model: EnvelopeModel, at: string, carried: Carried | null): EnvelopeRead | null {
  const own = carried === null ? undefined : model.holds?.[carried];
  if (own) return { entry: own, at: `${at}/holds/${carried}`, every: false };
  return overEvery(model) ? { entry: model, at, every: true } : null;
}

/**
 * An envelope's asset, as `research/skills/locomotion/walk/walk-envelope.mjs` writes it: its speeds and ways (degrees
 * to the right of forward), the turns it tried, and each model's readings (`EnvelopeModel`).
 */
interface EnvelopeTable {
  readonly speeds: readonly number[];
  readonly ways: readonly number[];
  /** The rates it turned at, rad/s, slowest first. */
  readonly rates: readonly number[];
  /** What a turn at a speed and a rate was tried over, each with each: to each side, along the way or onto it, begun after each time. */
  readonly senses: readonly number[];
  readonly turnings: readonly string[];
  readonly afters: readonly number[];
  /** What its bodies held in the right hand, each in turn. */
  readonly holds: readonly string[];
  /** By the balance variation measured: its bodies' numbers and each model's readings. */
  readonly variations: EnvelopeVariations;
  /**
   * By the walk measured where it is not the balance's own (`walk/<variation>`, its gait's legs):
   * its readings by balance variation, on the grid above.
   */
  readonly walks?: Readonly<Record<string, { readonly variations: EnvelopeVariations }>>;
}

/** An envelope's readings by the balance variation measured: its bodies' numbers and each model's readings. */
type EnvelopeVariations = Readonly<Record<string, { readonly bodies: Bodies; readonly models: Readonly<Record<string, EnvelopeModel>> }>>;

/** The ways `WalkEnvelope.ways` names, by their degrees to the right of forward. */
const CARDINAL = { forward: 0, right: 90, back: 180, left: 270 } as const;

/** What a hand holds, as the assets name it: an item, or null for one no loadout names. */
interface Held {
  readonly hand: Side;
  readonly carried: Carried | null;
}

/** What each full hand of `spec` holds, or the right hand empty where neither holds anything. */
function eachHeld(spec: BodySpec): readonly [Held, ...Held[]] {
  const [first, ...rest] = SIDES.map((hand): Held => ({ hand, carried: carriedIn(spec, hand) }))
    .filter(({ carried }) => carried !== "empty");
  return first ? [first, ...rest] : [{ hand: "right", carried: "empty" }];
}

/** The envelope a reading of `table` says, `table` the asset `source` names. `what` walks, for an error. */
function envelopeOf(table: EnvelopeTable, source: SourceKey, { entry, at, every }: EnvelopeRead, what: string): WalkEnvelope {
  const { wayTrials, wayHeld, wayWent } = entry;
  const turnsTried = table.senses.length * table.turnings.length * table.afters.length * (every ? table.holds.length : 1);
  /** The rates enough of the turns at speed `i` held at (`TURN_HELD_SHARE`). */
  const ratesHeld = entry.turnHeld.map((counts, i) => counts.flatMap((count, j) => count === null ? [] : [derive("rad/s",
    "the rate, where enough of the turns tried at it held (TURN_HELD_SHARE), else none",
    [sourced(table.rates[j]!, "rad/s", source, `/rates/${j}`), sourced(count, "1", source, `${at}/turnHeld/${i}/${j}`)],
    (rate, held) => held >= TURN_HELD_SHARE * turnsTried ? rate : 0)]));
  const speeds = table.speeds.map((speed, i) => sourced(speed, "m/s", source, `/speeds/${i}`));
  const trials = wayTrials === undefined ? null : sourced(wayTrials, "1", source, `${at}/wayTrials`);
  const wayCounts = (degrees: number): readonly Quantity<number>[] => {
    const i = table.ways.indexOf(degrees);
    if (i < 0 || !wayHeld) throw new Error(`${what}'s envelope kept no walks ${degrees} degrees round`);
    return wayHeld[i]!.map((count, j) => count === null ? derive("1", "a speed the battery did not play through held none", [], () => 0)
      : sourced(count, "1", source, `${at}/wayHeld/${i}/${j}`));
  };
  // The pace the slowest walk that held went at each speed, no faster than asked: as asked where the reading kept none.
  const wayPaces = (degrees: number): readonly Quantity<number>[] => {
    const i = table.ways.indexOf(degrees);
    if (!wayWent) {
      const asked = "the speed asked: a reading measured before the asset kept the pace went";
      return speeds.map((speed) => derive("m/s", asked, [speed], (v) => v));
    }
    return wayWent[i]!.map((pace, j) => pace === null ? derive("m/s", "no walk held at this speed", [], () => 0)
      : derive("m/s", "the pace the slowest walk that held went, no faster than asked",
        [sourced(pace, "m/s", source, `${at}/wayWent/${i}/${j}`), speeds[j]!], (went, asked) => Math.min(went, asked)));
  };
  const way = (degrees: number): Quantity<number> => {
    if (trials === null || !wayHeld) {
      if (entry.walk === undefined) throw new Error(`${what}'s envelope has neither each way's walks nor one fastest walk`);
      return sourced(entry.walk, "m/s", source, `${at}/walk`);
    }
    const counts = wayCounts(degrees);
    const paces = wayPaces(degrees);
    return derive("m/s", "the pace went at the fastest speed at which every walk that way held (fastestEvery)",
      [trials, ...speeds, ...counts, ...paces],
      (n, ...values) => {
        const top = fastestEvery(values.slice(0, speeds.length), n, values.slice(speeds.length, 2 * speeds.length));
        const k = values.slice(0, speeds.length).indexOf(top);
        return k < 0 ? 0 : values[2 * speeds.length + k]!;
      });
  };
  return {
    ways: { forward: way(CARDINAL.forward), right: way(CARDINAL.right), back: way(CARDINAL.back), left: way(CARDINAL.left) },
    tried: trials === null || !wayHeld ? null : {
      speeds, trials,
      held: {
        forward: wayCounts(CARDINAL.forward),
        right: wayCounts(CARDINAL.right),
        back: wayCounts(CARDINAL.back),
        left: wayCounts(CARDINAL.left),
      },
      went: {
        forward: wayPaces(CARDINAL.forward),
        right: wayPaces(CARDINAL.right),
        back: wayPaces(CARDINAL.back),
        left: wayPaces(CARDINAL.left),
      },
    },
    turns: ratesHeld.map((_, i) => ({
      speed: sourced(table.speeds[i]!, "m/s", source, `/speeds/${i}`),
      turn: derive(
        "rad/s",
        "the fastest turn enough held at this speed or any faster one: a turn held at a walk is held at a slower one",
        ratesHeld.slice(i).flat(),
        (...turns) => Math.max(0, ...turns),
      ),
    })),
  };
}

/**
 * **The walk a body of `spec` holds** whose envelope it reads (`chosenVariation`), as an envelope's
 * asset keys it (`walk/<variation>`); undefined where it holds none, or several, and walks the
 * balance's own envelope.
 */
const walkOf = (spec: Pick<BodySpec, "skills">): string | undefined => {
  const variation = chosenVariation(spec, "walk", { kind: "walk" });
  return variation === undefined ? undefined : `walk/${variation}`;
};

/**
 * An envelope's asset as a lookup: the envelope of the body nearest a spec measured on the balance
 * variation asked (`balanceOf` the spec's where none is), walking the walk it holds where the asset
 * measured that walk on that variation (`walkOf`, `EnvelopeTable.walks`), and the balance's own
 * where not. What each hand holds (`eachHeld`) is read on the first of the variations the balance reads
 * (`readsOf`) that measured it (`readWith`), the left hand's mirrored, and the slower of the two holds with both
 * hands full; null where none measured one of them.
 */
function envelopes(table: EnvelopeTable, source: SourceKey, what: string): (spec: BodySpec, variation?: string) => WalkEnvelope | null {
  const lookup = (variations: EnvelopeVariations, root: string, of: string) =>
    new Map(Object.entries(variations).map(([variation, { bodies, models }]) => [variation,
      { root: `${root}/variations/${variation}`, bodies: byModel(bodies, models, `${what}'s envelope ${of}on ${variation}`) }]));
  const own = lookup(table.variations, "", "");
  const byWalk = new Map(Object.entries(table.walks ?? {}).map(([walk, { variations }]) =>
    [walk, lookup(variations, `/walks/${walk.replaceAll("~", "~0").replaceAll("/", "~1")}`, `walking ${walk} `)]));
  return (spec, variation = balanceOf(spec)) => {
    const walk = walkOf(spec);
    const measured = [...(walk === undefined ? [] : measuredOn(byWalk.get(walk), variation)), ...measuredOn(own, variation)];
    const envelopeHolding = ({ hand, carried }: Held): WalkEnvelope | null => {
      for (const { root, bodies } of measured) {
        const holding = bodies.flatMap(({ stature, mass, row: { key, row } }) => {
          const read = readWith(row, `${root}/models/${key}`, carried);
          return read ? [{ stature, mass, row: read }] : [];
        });
        const found = nearest(holding, spec);
        if (!found) continue;
        const envelope = envelopeOf(table, source, found, what);
        return hand === "right" ? envelope : mirroredEnvelope(envelope);
      }
      return null;
    };
    return eachHeld(spec).map(envelopeHolding).reduce((a, b) => a && b && slowerEnvelope(a, b));
  };
}

/**
 * **The balance's walk's envelope** for a body of `spec` on its balance variation, measured on the
 * body nearest it; null, none measured.
 */
export const walkEnvelope = envelopes(walkMeasured, "walk-envelope", "the balance");

/**
 * **The walk and run's envelope** for a body of `spec` on its balance variation, free to run,
 * measured on the body nearest it; null, none measured.
 */
export const runEnvelope = envelopes(runMeasured, "run-envelope", "the walk and run");

/**
 * A gait's stops as the asset keeps them: at each of its rates, the farthest past (null where
 * every trial fell) and how many fell, braked after `lag` s.
 */
interface Curve {
  readonly lag: number;
  readonly past: readonly (number | null)[];
  readonly fell: readonly number[]
}

/**
 * The stops asset: the rates every curve was braked at, m/s², and by the balance variation measured,
 * its bodies' numbers and each body's gaits' stops by what its right hand holds.
 */
interface StopsTable {
  readonly rates: readonly number[];
  readonly variations: Readonly<Record<string, {
    readonly bodies: Bodies;
    readonly models: Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, Curve>>>>>>;
  }>>;
}

/** Why `value` is no curve over `count` rates (`Curve`); null where it is one. */
function curveFault(value: unknown, count: number): string | null {
  if (!isRecord(value)) return "is not an object";
  if (!finite(value.lag) || value.lag < 0) return "has no lag of 0 s or more";
  if (!Array.isArray(value.past) || value.past.length !== count || !value.past.every((one) => one === null || finite(one))) {
    return `has no past for each of its ${count} rates`;
  }
  if (!Array.isArray(value.fell) || value.fell.length !== count || !value.fell.every((one) => Number.isInteger(one) && one >= 0)) {
    return `has no count fallen for each of its ${count} rates`;
  }
  return null;
}

/**
 * **The stops asset read** (`StopsTable`): its rates, slowest first and each above 0, and each
 * body's gaits by what it holds, each a curve over every rate (`Curve`). Throws on an asset of any other shape, naming where.
 */
function stopsTable(asset: unknown): StopsTable {
  // The asset checked, field by field; `asset` itself stays unknown, as it came, to be returned as the table it was checked to be.
  const value = asset;
  const bad = (where: string, why: string): never => { throw new Error(`the stops asset ${where} ${why}`); };
  if (!isRecord(value)) return bad("", "is not an object");
  const rates = value.rates;
  if (!Array.isArray(rates) || !rates.length || !rates.every((rate, i) => finite(rate) && rate > 0 && (i === 0 || rate > rates[i - 1])))
    return bad("rates", "are not rates above 0, slowest first");
  if (!isRecord(value.variations)) return bad("variations", "is not an object");
  for (const [variation, measured] of Object.entries(value.variations)) {
    if (!isRecord(measured) || !isRecord(measured.models)) return bad(`/variations/${variation}/models`, "is not an object");
    for (const [model, byCarried] of Object.entries(measured.models)) {
      if (!isRecord(byCarried)) return bad(`/variations/${variation}/models/${model}`, "is not an object");
      for (const [carried, byGait] of Object.entries(byCarried)) {
        if (!isRecord(byGait)) return bad(`/variations/${variation}/models/${model}/${carried}`, "is not an object");
        for (const [gait, one] of Object.entries(byGait)) {
          const fault = curveFault(one, rates.length);
          if (fault) return bad(`/variations/${variation}/models/${model}/${carried}/${gait}`, fault);
        }
      }
    }
  }
  return asset as StopsTable;
}

const STOPS = stopsTable(stopsMeasured);
const STOPPED = new Map(Object.entries(STOPS.variations).map(([variation, { bodies, models }]) =>
  [variation, byModel(bodies, models, `the stops asset on ${variation}`)]));

/** A curve as the speed rule reads it (`GaitStop`), at every speed: a rate at which any trial fell is never within a place. */
const stopOf = ({ lag, past, fell }: Curve): GaitStop => ({ below: Infinity, lag,
  rates: STOPS.rates.map((stopping, i) => ({ stopping, past: fell[i]! > 0 || past[i] === null ? Infinity : past[i]! })) });

/**
 * **How a body of `spec` stops walking by the legs `key` names** on its balance variation
 * (`balanceOf`), as measured on the body nearest it holding what `spec` holds (`eachHeld`), at every
 * speed: the later and longer stop of the two with both hands full. Null where that body, so armed,
 * was not measured walking by them on that variation.
 */
export function measuredStops(spec: BodySpec, key: string): readonly GaitStop[] | null {
  const row = nearest(measuredOn(STOPPED, balanceOf(spec))[0] ?? [], spec)?.row;
  const stops: GaitStop[] = [];
  for (const { carried } of eachHeld(spec)) {
    const one = carried === null ? undefined : row?.[carried]?.[key];
    if (!one) return null;
    stops.push(stopOf(one));
  }
  return deepFreeze([stops.reduce((a, b) => ({ below: Infinity, lag: Math.max(a.lag, b.lag),
    rates: a.rates.map(({ stopping, past }, i) => ({ stopping, past: Math.max(past, b.rates[i]!.past) })) }))]);
}

/** The carriages asset: each body it measured, as numbers, with how it stood in each carriage. */
type CarriagesTable = readonly (MeasuredBody & { readonly carriages: Readonly<Record<string, CarriageNumbers>> })[];

/** **The carriages asset read** (`CarriagesTable`); throws on one of any other shape. */
function carriagesTable(asset: unknown): CarriagesTable {
  const bodies = isRecord(asset) ? asset.bodies : undefined;
  const numbers = (one: unknown): boolean => isRecord(one) && ["stagger", "width", "height"].every((key) => finite(one[key]));
  if (!validBodies(bodies) || !bodies.every((body) => isRecord(body) && isRecord(body.carriages)
    && Object.values(body.carriages).every(numbers))) {
    throw new Error("the carriages asset is not bodies, each with its carriages' numbers");
  }
  return deepFreeze(bodies as CarriagesTable);
}

const CARRIAGED: readonly Measured<Readonly<Record<string, CarriageNumbers>>>[] =
  carriagesTable(carriagesMeasured).map(({ carriages, ...body }) => ({ ...body, row: carriages }));

/**
 * **How a body of `spec` stands in each carriage measured**, by the carriage's name, as measured on
 * the body nearest it; null where none was.
 */
export const measuredCarriages = (spec: BodySpec): Readonly<Record<string, CarriageNumbers>> | null => nearest(CARRIAGED, spec);

/** How a body of `spec` walking in the carriage `name` stands (`measuredCarriages`); null where none was measured. */
export const measuredCarriage = (name: string, spec: BodySpec): CarriageNumbers | null => measuredCarriages(spec)?.[name] ?? null;
