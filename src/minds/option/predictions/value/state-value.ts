import { deepFreeze } from "../../../../core/state.ts";
import { handSet } from "../../../../core/hand-set.ts";
import { hypot } from "../../../../core/math/real.ts";
import type { Followed, FollowedBy, Offered, Valued, ValuePredictor, ValueReader } from "../../contract/predictors.ts";
import { measuredFrom, type Source } from "../../../../skills/framework/profile/source.ts";
import { bodySide, nearestBody, validBodies, type MeasuredBody } from "../../../../skills/framework/profile/measured-body.ts";
import { remembered } from "../../../../core/remembered.ts";
import type { Situation } from "../../contract/situation.ts";
import { POSITIONS } from "../../../../control/ground-reading.ts";
import type { Terms } from "../../contract/terms.ts";
import { keyedForests, sharedTrees, validKeyed, validTrees, type KeyedTrees, type Trees } from "./boosted-trees.ts";
import type { Side } from "../../../../core/bodies/bilateral.ts";
import { asMeasured, frontOf, senseMeasured } from "../../../../core/bodies/front.ts";
import type { BodySpec } from "../../../../core/bodies/spec/body.ts";
import type { Origin, CarriageNumbers } from "../../../../skills/framework/profile/profile.ts";
import type { BodyShape } from "../../../../skills/perception/body-shape.ts";

/**
 * **What a state is read as for a value fitted to what followed it** (`featuresOf`): how the two
 * stand and move, what each is doing, their lives, the reach's grace, and the Options on offer
 * there as their models price one try (`Offered`). Plain numbers and names, so a research script
 * reads a recorded state as the leaf reads one (`research/minds/state-value.mjs`).
 */
export interface Reading {
  /** The foot the body keeps ahead (`frontOf`): what lies to either side is read as measured with the left one there (`asMeasured`). */
  readonly front: Side;
  readonly range: number;
  readonly apart: number;
  readonly down: boolean;
  readonly posture: string;
  readonly foePosture: string;
  readonly phase: string;
  readonly incoming: boolean;
  readonly ward: boolean;
  /** The seconds to contact, at most `LONGEST`. */
  readonly contact: number;
  readonly rising: boolean;
  readonly tumbled: number;
  readonly around: number;
  /** How far off the way the focus faces the body is (`Percepts.facing`). */
  readonly facing: number;
  readonly lead: number;
  readonly lateness: number;
  readonly life: number;
  readonly foeLife: number;
  /** The seconds before the focus's pressure reaches the body (`graceAt`), at most `LONGEST`. */
  readonly grace: number;
  /** Its carriage's stagger, width and height (`CarriageNumbers`), and the focus's; zeros where unknown. */
  readonly carriage: readonly [number, number, number];
  readonly foeCarriage: readonly [number, number, number];
  /**
   * How the focus stands and moves toward the body, for a body of any build (`BodyShape`): its lift,
   * tilt, spread along and across, the fastest its segments close and that segment's distance.
   */
  readonly foeShape: readonly [number, number, number, number, number, number];
  /** Whether the focus is down by its own body's rule, as anyone who sees it lying sees (`BodySense.down`). */
  readonly foeDown: boolean;
  /** Whether a blow coming is the focus's (`Percepts.contact`), not another foe's. */
  readonly focusIncoming: boolean;
  /** Over the ground: the body's velocity and the focus's, m/s; where each stands, m. */
  readonly velocity: readonly [number, number];
  readonly foeVelocity: readonly [number, number];
  readonly at: readonly [number, number];
  readonly foeAt: readonly [number, number];
  readonly offered: readonly Offered[];
}

/** The longest a reading's seconds are read, s: past it, as long; so a reading is finite throughout. */
const LONGEST = handSet({
  name: "LONGEST", sort: "own",
  says: "The longest a time is read as by the state value, s: a longer one reads as this long.",
  value: 5,
});

/** The farthest a distance is read as by the state value, m: past it, as far. */
const FARTHEST = handSet({
  name: "FARTHEST", sort: "own",
  says: "The farthest a distance is read as by the state value, m: a farther one reads as this far.",
  value: 8,
});

/**
 * How much more the life an Option deals counts than the life it takes, where the state value
 * ranks the Options on offer by what each trades a second. The value was fitted with it at the
 * aggression the Mind then had, and it does not follow the aggression a player sets.
 */
const TRADE = handSet({
  name: "TRADE", sort: "own",
  says: "How much more the life an Option deals counts than the life it takes, where the state value ranks the Options on offer.",
  value: 2,
});

/** A state as it is read (`Reading`), its reach's grace (`graceAt`) and its Options' models read by the caller; null without a focus. */
export type ReadsState = (at: Situation, grace: number, offered: readonly Offered[]) => Reading | null;

/** **How a body of `spec` reads a state** (`Reading`). */
export const stateReader = (spec: BodySpec): ReadsState => {
  const front = frontOf(spec);
  return (at, grace, offered) => readingAt(front, at, { grace, offered });
};

function readingAt(front: Side, at: Situation, { grace, offered }: Pick<Reading, "grace" | "offered">): Reading | null {
  const focus = at.focus;
  if (!focus) return null;
  const carriage = (s: CarriageNumbers | null | undefined) => s ? [s.stagger, s.width, s.height] as const : [0, 0, 0] as const;
  const shapeOf = (s: BodyShape | null) =>
    s ? [s.lift, s.tilt, s.along, s.across, s.closing, Math.min(s.reach, FARTHEST)] as const : [0, 1, 0, 0, 0, FARTHEST] as const;
  return {
    front, range: at.range, apart: at.apart, down: at.down, posture: at.posture, foePosture: at.foePosture, phase: at.phase,
    incoming: !!at.incoming, ward: !!at.ward, contact: Math.min(at.contact, LONGEST), rising: !!at.rising,
    tumbled: at.tumbled, around: at.around, lead: at.lead, lateness: at.lateness,
    life: at.sight.view.senses.life, foeLife: focus.life, grace: Math.min(grace, LONGEST),
    carriage: carriage(at.carriages?.own), foeCarriage: carriage(at.carriages?.target),
    // Read only where asked (by the features, the record), so a Mind that reads neither pays nothing for them.
    get foeShape() { return shapeOf(at.foeShape); },
    get facing() { return at.facing; },
    foeDown: focus.down, focusIncoming: !!at.incoming && Number.isFinite(at.contact),
    velocity: [at.velocity.x, at.velocity.z], foeVelocity: [focus.velocity.x, focus.velocity.z],
    at: [at.where.x, at.where.z], foeAt: [focus.centre.x, focus.centre.z], offered,
  };
}

/** An Option's kind and its model at a state, as offered (`Offered`). */
export const offeredOf = (kind: string, open: boolean, terms: Terms): Offered =>
  ({ kind, open, duration: terms.duration, dealt: terms.dealt, taken: terms.taken });

const PHASES = ["clear", "striking", "down", "rising"];
const code = (list: readonly string[], value: string) => {
  const i = list.indexOf(value);
  return i < 0 ? list.length : i;
};
const finite = (x: number) => Number.isFinite(x) ? x : 0;

/**
 * **The features a state value reads**, by name, in `featuresOf`'s order: what its asset is checked
 * against. `regained`, the seconds in a way of the ground the game no longer has, is 0 of every
 * state: the assets fitted with it name it still.
 */
export const FEATURES = deepFreeze([
  "range", "apart", "closing", "across", "ownSpeed", "foeSpeed", "down", "posture", "foePosture", "phase", "striking",
  "incoming", "ward", "contact", "rising", "around", "life", "foeLife", "lead", "lateness",
  "ownStagger", "ownWidth", "ownHeight", "foeStagger", "foeWidth", "foeHeight",
  "bestRate", "bestStrikeDealt", "bestStrikeRate", "bestWalkRate", "offers", "strikeOffers", "openTakenMax", "runTakenMin", "runTakenMax",
  "bestStrikeDur", "bestRateDur", "tumbled", "regained", "grace",
]);

/**
 * The features of `FEATURES` that read an Option by its kind: a reader that reads none (the search-order
 * prior's, `priorStateOf`) leaves them out.
 */
export const KIND_FEATURES = deepFreeze(["bestStrikeDealt", "bestStrikeRate", "bestWalkRate", "strikeOffers", "bestStrikeDur"]);

/**
 * The features of `FEATURES` that read the Options on offer (`Reading.offered`), those of
 * `KIND_FEATURES` among them: a reader of one Option at a time (a measured taken's, `TAKEN_STATE`)
 * leaves them out.
 */
const OFFER_FEATURES = deepFreeze([
  "bestRate", "bestStrikeDealt", "bestStrikeRate", "bestWalkRate", "offers", "strikeOffers", "openTakenMax", "runTakenMin", "runTakenMax",
  "bestStrikeDur", "bestRateDur",
]);

/**
 * The features of `FEATURES` that read the focus the man's way: its posture by the man's names, its
 * carriage by its two feet, what it does and when its blow lands by blows seen from the man's limbs,
 * a ward and a blow from any foe, and the grace before its pressure by its reaction attribute,
 * which no one sees.
 */
const MAN_READ = deepFreeze([
  "foePosture", "phase", "striking", "incoming", "ward", "contact", "foeStagger", "foeWidth", "foeHeight", "grace",
]);

/**
 * What a body of any build is read by in their place: whether the focus is down, how it stands and
 * moves toward the body (`BodyShape`), and whether a blow coming is the focus's.
 */
const BODY_READ = deepFreeze([
  "foeDown", "foeLift", "foeTilt", "foeSpreadAlong", "foeSpreadAcross", "foeClosing", "foeReach", "focusIncoming",
]);

/**
 * **The features a state value reads of a body of any build** (`featuresOf`): `FEATURES` less
 * those it reads the man's way (`MAN_READ`), with what it reads in their place (`BODY_READ`).
 */
export const BODY_FEATURES = deepFreeze([...FEATURES.filter((name) => !MAN_READ.includes(name)), ...BODY_READ]);

/** Whether `a` and `b` name the same features in the same order. */
const sameNames = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((name, i) => name === b[i]);

/**
 * **The state feature set (`STATE_SETS`) whose features, as `made` makes an asset's of it, are
 * `features`**, or null: what a fitted asset says it reads.
 */
export function stateSetOf(features: unknown, made = (set: readonly string[]): readonly string[] => set): readonly string[] | null {
  return Array.isArray(features) ? STATE_SETS.find((set) => sameNames(made(set), features)) ?? null : null;
}

/**
 * The features of `set` that read the state alone, not the Options on offer (`OFFER_FEATURES`):
 * what a fitted strike reads of it.
 */
export const stateOnly = remembered((set: readonly string[]): readonly string[] =>
  deepFreeze(set.filter((name) => !OFFER_FEATURES.includes(name))));

/**
 * The features of `set` with `facing` in the place of `around`. A fit names the one it learned: `around` is read off the axis of a
 * bone, half a turn from the way a man faces, and `facing` off the way the focus faces.
 */
export const byFacing = remembered((set: readonly string[]): readonly string[] =>
  deepFreeze(set.map((name) => name === "around" ? "facing" : name)));

/** The features of `FEATURES` that read the state alone (`stateOnly`). */
export const STATE_FEATURES = stateOnly(FEATURES);

/**
 * **The feature sets a fitted asset may read a state by** (`stateSetOf`): the man's, a body's of any
 * build, and either's that read the state alone (`stateOnly`), each by `around` or by `facing` (`byFacing`).
 */
const STATE_SETS: readonly (readonly string[])[] = [FEATURES, BODY_FEATURES, STATE_FEATURES, stateOnly(BODY_FEATURES)]
  .flatMap((set) => [set, byFacing(set)]);

/** Every feature `featuresOf` reads, by name, in its order: `FEATURES`, then `BODY_READ`, then `facing`. */
const READS = deepFreeze([...FEATURES, ...BODY_READ, "facing"]);

/** Where each of `set`'s features is among `READS`. */
const placesOf = remembered((set: readonly string[]): readonly number[] => set.map((name) => READS.indexOf(name)));

/** Whether `set` names any of what `FEATURES` has not. */
const readsMore = remembered((set: readonly string[]): boolean => placesOf(set).some((k) => k >= FEATURES.length));

/**
 * **A reading as the numbers `set` names** (`FEATURES`, or `BODY_FEATURES`, or a part of either):
 * `FEATURES` as `numbersOf` reads them, and what a body of any build is read by (`BODY_READ`) and
 * `facing`, read only for a set that names one (`readsMore`): a reading recorded before them had none.
 */
export function featuresOf(r: Reading, set: readonly string[] = FEATURES): number[] {
  const numbers = numbersOf(r);
  if (set === FEATURES) return numbers;
  if (readsMore(set)) numbers.push(r.foeDown ? 1 : 0, ...r.foeShape, r.focusIncoming ? 1 : 0, senseMeasured(r.front) * r.facing);
  return placesOf(set).map((k) => numbers[k]!);
}

/**
 * **A reading as numbers** (`FEATURES`): the two's closing and crossing speeds along the line
 * between them, and of the Options on offer that run (not open) the best rate of 2 dealt less taken
 * a second, of any and of strikes and walks, the strike that deals most, and the least and most a run
 * one takes; ranges past 8 m read as 8.
 */
function numbersOf(r: Reading): number[] {
  const dx = r.foeAt[0] - r.at[0];
  const dz = r.foeAt[1] - r.at[1];
  const d = hypot(dx, dz) || 1;
  const ux = dx / d;
  const uz = dz / d;
  const rvx = r.velocity[0] - r.foeVelocity[0];
  const rvz = r.velocity[1] - r.foeVelocity[1];
  let bestRate = -Infinity;
  let bestRateDur = 0;
  let bestStrikeDealt = 0;
  let bestStrikeRate = -Infinity;
  let bestStrikeDur = 0;
  let bestWalkRate = -Infinity;
  let strikes = 0;
  let openTakenMax = 0;
  let runTakenMin = Infinity;
  let runTakenMax = 0;
  for (const { kind, open, duration, dealt, taken } of r.offered) {
    if (kind === "strike") strikes++;
    if (open) {
      openTakenMax = Math.max(openTakenMax, taken);
      continue;
    }
    if (!(duration > 0)) continue;
    const rate = (TRADE * dealt - taken) / duration;
    if (rate > bestRate) {
      bestRate = rate;
      bestRateDur = duration;
    }
    runTakenMin = Math.min(runTakenMin, taken);
    runTakenMax = Math.max(runTakenMax, taken);
    if (kind === "strike") {
      if (dealt > bestStrikeDealt) {
        bestStrikeDealt = dealt;
        bestStrikeDur = duration;
      }
      bestStrikeRate = Math.max(bestStrikeRate, rate);
    }
    if (kind === "walk") bestWalkRate = Math.max(bestWalkRate, rate);
  }
  return [
    Math.min(r.range, FARTHEST), Math.min(r.apart, FARTHEST), rvx * ux + rvz * uz, Math.abs(-rvx * uz + rvz * ux),
    hypot(...r.velocity), hypot(...r.foeVelocity),
    r.down ? 1 : 0, code(POSITIONS, asMeasured(r.front, r.posture)), code(POSITIONS, asMeasured(r.front, r.foePosture)),
    code(PHASES, r.phase), r.phase === "striking" ? 1 : 0,
    r.incoming ? 1 : 0, r.ward ? 1 : 0, r.contact, r.rising ? 1 : 0,
    senseMeasured(r.front) * r.around, r.life, r.foeLife, r.lead, r.lateness,
    ...r.carriage, ...r.foeCarriage,
    finite(bestRate), bestStrikeDealt, finite(bestStrikeRate), finite(bestWalkRate), r.offered.length, strikes, openTakenMax,
    finite(runTakenMin), runTakenMax,
    bestStrikeDur, bestRateDur, r.tumbled, 0, r.grace,
  ];
}

/**
 * **A value fitted to what followed a state** (`assets/minds/state-value.json`, made by
 * `research/minds/state-value.mjs`): for each of its horizons, s, boosted regression trees over
 * `FEATURES` that read the life a body dealt and the life it took over that many seconds after it,
 * each its own (`Followed`), so its objective prices them as it prices a path (`Trees`).
 */
export interface StateValueFit {
  readonly origin: string;
  /** The Minds that played the bouts it was fitted to (`Origin.minds`), where its tool wrote them. */
  readonly from?: Origin;
  /**
   * The bodies its bouts played, each as numbers (`MeasuredBody`): each body a state is between is
   * read as the nearest of them (`fittedOn`).
   */
  readonly bodies: readonly MeasuredBody[];
  readonly features: readonly string[];
  readonly horizons: readonly number[];
  /**
   * Its trees: each horizon's dealt and taken, or one forest of each reading the horizon as a
   * feature (`KeyedTrees`), read at each horizon (`stateValueModels`).
   */
  readonly models: readonly HorizonTrees[] | { readonly dealt: KeyedTrees; readonly taken: KeyedTrees };
}

/** One horizon's trees of the life dealt and the life taken. */
interface HorizonTrees {
  readonly dealt: Trees;
  readonly taken: Trees;
}

/** **Each horizon's trees** of `value` (`StateValueFit.models`), its keyed forests read at each horizon (`keyedForests`), made once. */
export const stateValueModels = remembered((value: StateValueFit): readonly HorizonTrees[] => {
  const { models } = value;
  if (!("dealt" in models)) return models;
  const taken = keyedForests(models.taken);
  return keyedForests(models.dealt).map((dealt, k) => ({ dealt, taken: taken[k]! }));
});

/**
 * **Whether a model fitted on `bodies`' bouts reads a search** for a body of `own` against
 * `focus`: each read as the body it was fitted on nearest it, however far (`nearestBody`). A body
 * holding what none of them held is read as none of them, and the model reads nothing of it.
 */
export const fittedOn = (bodies: readonly MeasuredBody[], own: BodySpec, focus: Situation["focus"]): boolean =>
  !!focus && nearestBody(bodies, own) !== null && nearestBody(bodies, focus.spec) !== null;

/**
 * **Where a reading of a model fitted on `bodies`' bouts comes from** for a body of `own` against
 * `focus`: measured for that pairing, each body found by its numbers among those it was fitted on
 * (`nearestBody`); null against a focus it reads nothing of (`fittedOn`). Made once a foe's body.
 */
export function stateValueSource(bodies: readonly MeasuredBody[], own: BodySpec): (focus: Situation["focus"]) => Source | null {
  const mine = nearestBody(bodies, own);
  const against = remembered((foe: BodySpec): Source | null => {
    const theirs = nearestBody(bodies, foe);
    return mine && theirs ? measuredFrom({ body: bodySide(mine, own), target: bodySide(theirs, foe), pairing: true }) : null;
  });
  return (focus) => focus ? against(focus.spec) : null;
}

/** Whether `value` is a state value over a feature set of today's (`stateSetOf`), its horizons rising, dealt and taken fitted at each. */
const validFitted = (value: unknown): value is StateValueFit => {
  const v = value as StateValueFit | null;
  return !!v && typeof v === "object" && validBodies(v.bodies)
    && stateSetOf(v.features) !== null
    && Array.isArray(v.horizons) && v.horizons.length > 0 && v.horizons.every((h, i) => Number.isFinite(h) && h > (v.horizons[i - 1] ?? 0))
    && validModels(v.models, v.horizons);
};

/** Whether `models` are a state value's trees at `horizons`: each horizon's, or forests keyed by them (`StateValueFit.models`). */
const validModels = (models: StateValueFit["models"] | undefined, horizons: readonly number[]): boolean => {
  if (!models || typeof models !== "object") return false;
  if ("dealt" in models) {
    return [models.dealt, models.taken].every((one) => validKeyed(one, horizons.length) && one.keys.every((key, k) => key === horizons[k]));
  }
  return models.length === horizons.length && models.every((m) => validTrees(m?.dealt) && validTrees(m?.taken));
};

/** The split tests shared by a state value's frozen horizon models. */
const horizonTrees = remembered((value: StateValueFit) => sharedTrees(stateValueModels(value).flatMap(m => [m.dealt, m.taken])));

/** **Each horizon's dealt and taken at features `x`**, by its place in `value`'s horizons, each read once. */
function horizonsAt(value: StateValueFit, x: readonly number[], from: number, end: number): (k: number) => Followed {
  const values = horizonTrees(value)(x, 2 * from, 2 * end);
  return k => ({ dealt: values[2 * (k - from)]!, taken: values[2 * (k - from) + 1]! });
}

/** The horizon at `k`'s dealt and taken (`horizonsAt`), by `share`. */
const fittedAt = (at: (k: number) => Followed, k: number, share: number): Followed => {
  const { dealt, taken } = at(k);
  return { dealt: share * dealt, taken: share * taken };
};

/**
 * **What `value` reads followed features `x` over `seconds`**: nothing over none; within its
 * first horizon that horizon's by the share of it; between two, the two weighed by where it falls;
 * past the last, the last's. Each horizon is read at `x` once by `at` (`horizonsAt`), shared by the
 * reads of one `x`.
 */
export function fittedOver(value: StateValueFit, x: readonly number[], seconds: number, at?: (k: number) => Followed): Followed {
  if (!(seconds > 0)) return { dealt: 0, taken: 0 };
  const { horizons } = value;
  const k = horizons.findIndex((h) => h >= seconds);
  at ??= k < 0 ? horizonsAt(value, x, horizons.length - 1, horizons.length) : horizonsAt(value, x, Math.max(0, k - 1), k + 1);
  if (k === 0) return fittedAt(at, 0, seconds / horizons[0]!);
  if (k < 0) return fittedAt(at, horizons.length - 1, 1);
  const a = horizons[k - 1]!;
  const b = horizons[k]!;
  const t = (seconds - a) / (b - a);
  const low = fittedAt(at, k - 1, 1 - t);
  const high = fittedAt(at, k, t);
  return { dealt: low.dealt + high.dealt, taken: low.taken + high.taken };
}

/**
 * **What `value` reads followed features `x` by each of its horizons short of `seconds`, and by
 * `seconds`** (`fittedOver`), rising: what it tells apart of when the life comes. None over none.
 */
function fittedBy(value: StateValueFit, x: readonly number[], seconds: number): FollowedBy[] {
  if (!(seconds > 0)) return [];
  const k = value.horizons.findIndex(h => h >= seconds);
  const read: FollowedBy[] = [];
  const at = horizonsAt(value, x, 0, k < 0 ? value.horizons.length : k + 1);
  for (const by of value.horizons) if (by < seconds) read.push({ by, ...fittedOver(value, x, by, at) });
  read.push({ by: seconds, ...fittedOver(value, x, seconds, at) });
  return read;
}

/**
 * **A state value as a search asks it** (`ValuePredictor`), for a body of `body`, found by its numbers (`fittedOn`):
 * `value` read at a state as its features (`stateReader`, `featuresOf`) over the seconds asked
 * (`fittedBy`). It has a reader for a search whose body and focus are both bodies it was
 * fitted on (`fittedOn`), and no reading of a state without a focus. An error where `value` is
 * no state value over today's features (`validFitted`).
 */
export function stateValue(value: unknown, body: BodySpec): ValuePredictor {
  if (!validFitted(value)) throw new Error("state-value: not a value over today's features");
  const set = stateSetOf(value.features)!;
  const offers = set.some((name) => OFFER_FEATURES.includes(name));
  const readingAt = stateReader(body);
  const read: ValueReader = (at, grace, offered, seconds) => {
    const reading = readingAt(at, grace, offered);
    return reading ? fittedBy(value, featuresOf(reading, set), seconds) : null;
  };
  const sourceOf = stateValueSource(value.bodies, body);
  /** What it gives a search whose readings come from `source`; made once a source. */
  const valued = remembered((source: Source): Valued => ({ read, source, offers }));
  return { from: (root) => {
    const source = sourceOf(root.focus);
    return source && valued(source);
  } };
}
