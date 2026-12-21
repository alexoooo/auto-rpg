import { remembered } from "../../../core/remembered.ts";
import { deepFreeze } from "../../../core/state.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { type MeasuredBody, validBodies } from "../../../skills/framework/profile/measured-body.ts";
import { exp, hypot } from "../../../core/math/real.ts";
import type { Origin } from "../../../skills/framework/profile/profile.ts";
import { BODY_FEATURES, FEATURES, featuresOf, fittedOn, KIND_FEATURES, readingAt, stateSetOf, type Reading } from "./value/state-value.ts";
import type { Offered } from "../contract/predictors.ts";
import type { Situation } from "../contract/situation.ts";
import { treesAt, validTrees, type Trees } from "./value/boosted-trees.ts";

/**
 * **An Option on offer as the search-order prior reads it**: what its model says of its first step, as
 * the search prices it (whether it is open, its seconds, the life it deals and takes, its price)
 * and where its likeliest end leaves the body (null where it says none). Never its kind or its
 * name, so a skill added today has a prior today.
 */
interface PriorLine {
  readonly open: boolean;
  readonly seconds: number;
  readonly dealt: number;
  readonly taken: number;
  readonly price: number;
  readonly where: { readonly x: number; readonly z: number } | null;
}

/** **The state as the prior reads it**: the features of a state feature set (`stateSetOf`) that read no Option's kind. */
const priorStateOf = remembered((set: readonly string[]): readonly string[] =>
  deepFreeze(set.filter((name) => !KIND_FEATURES.includes(name))));

/** The state as the prior reads the man's (`priorStateOf`). */
export const PRIOR_STATE = priorStateOf(FEATURES);

/**
 * **An Option on offer as numbers beside its state's** (`priorFeatures`): whether it is open, its
 * seconds, dealt, taken and price, its price less the best on offer, what it deals and takes a
 * second, how far its end leaves the body from where it stands and from the foe (-1 where its model
 * says no end), and how many Options are on offer.
 */
const PRIOR_LINE = deepFreeze([
  "open", "seconds", "dealt", "taken", "price", "priceLessBest", "dealtRate", "takenRate", "moved", "endApart", "offers",
]);

/** **Every feature the prior reads of a state feature set `set`** (`stateSetOf`) and each Option, by name, in `priorFeatures`' order. */
const priorFeaturesOf = remembered((set: readonly string[]): readonly string[] => deepFreeze([...priorStateOf(set), ...PRIOR_LINE]));

/** Every feature the prior reads of the man's state (`priorFeaturesOf`). */
export const PRIOR_FEATURES = priorFeaturesOf(FEATURES);

/** Every feature the prior reads of a body's of any build (`priorFeaturesOf`). */
export const PRIOR_BODY_FEATURES = priorFeaturesOf(BODY_FEATURES);

/**
 * **What an Option on offer is as numbers** (`PRIOR_LINES`): whether it is open, its seconds, dealt,
 * taken and price, what it deals and takes a second, and how far its end leaves the body from where
 * it stands and from the foe (-1 where its model says no end).
 */
const LINE_NUMBERS = deepFreeze(["open", "seconds", "dealt", "taken", "price", "dealtRate", "takenRate", "moved", "endApart"]);

/**
 * **An Option on offer as numbers beside the others on offer** (`priorFeatures`): each of its
 * numbers, it less the most of it on offer, and it less their mean; its place by price, 0 the best;
 * and how many are on offer. None of the state's: a softmax over the Options on offer cancels what
 * each reads the same, so the state could act only through its splits with these.
 */
export const PRIOR_LINES = deepFreeze([
  ...LINE_NUMBERS.flatMap((name) => [name, `${name}LessMost`, `${name}LessMean`]), "priceRank", "offers",
]);

/**
 * **The features a prior's asset reads, as `priorFeatures` is asked them**, or null: each Option's
 * beside the others' (`PRIOR_LINES`), or a state feature set's beside each Option's (`priorFeaturesOf`).
 */
function priorSetOf(features: unknown): readonly string[] | null {
  const lines = Array.isArray(features) && features.length === PRIOR_LINES.length && features.every((name, i) => name === PRIOR_LINES[i]);
  if (lines) return PRIOR_LINES;
  const set = stateSetOf(features, priorFeaturesOf);
  return set && priorFeaturesOf(set);
}

/** The state features `features` (`priorFeaturesOf` a state feature set) read. */
const stateOf = remembered((features: readonly string[]): readonly string[] => priorStateOf(stateSetOf(features, priorFeaturesOf)!));

/** Each of `lines` at the state `reading` as `LINE_NUMBERS`. */
function lineNumbers(reading: Reading, lines: readonly PriorLine[]): number[][] {
  const [x, z] = reading.at;
  const [fx, fz] = reading.foeAt;
  return lines.map(({ open, seconds, dealt, taken, price, where }) => [open ? 1 : 0, seconds, dealt, taken, price,
    seconds > 0 ? dealt / seconds : 0, seconds > 0 ? taken / seconds : 0,
    where ? hypot(where.x - x, where.z - z) : -1, where ? hypot(where.x - fx, where.z - fz) : -1]);
}

/**
 * **The features of each of `lines` on offer at the state `reading`**, as `features` names them
 * (`PRIOR_FEATURES`, `PRIOR_BODY_FEATURES` or `PRIOR_LINES`), one row an Option.
 */
export function priorFeatures(reading: Reading, lines: readonly PriorLine[], features: readonly string[] = PRIOR_FEATURES): number[][] {
  const numbers = lineNumbers(reading, lines);
  if (features === PRIOR_LINES) {
    const most = LINE_NUMBERS.map((_, k) => Math.max(...numbers.map((one) => one[k]!)));
    const mean = LINE_NUMBERS.map((_, k) => numbers.reduce((sum, one) => sum + one[k]!, 0) / numbers.length);
    const price = LINE_NUMBERS.indexOf("price");
    return numbers.map((one) => [...one.flatMap((value, k) => [value, value - most[k]!, value - mean[k]!]),
      numbers.filter((other) => other[price]! > one[price]!).length, lines.length]);
  }
  const state = featuresOf(reading, stateOf(features));
  const best = Math.max(...lines.map((line) => line.price));
  return numbers.map(([open, seconds, dealt, taken, price, dealtRate, takenRate, moved, endApart]) => [...state,
    open!, seconds!, dealt!, taken!, price!, price! - best, dealtRate!, takenRate!, moved!, endApart!, lines.length]);
}

/** **Each row's chance** under trees that score them (`priorFeatures`' rows): a softmax of the scores. */
function priorChances(model: Trees, rows: readonly (readonly number[])[]): number[] {
  const scores = rows.map((row) => treesAt(model, row));
  const top = Math.max(...scores);
  const raised = scores.map((s) => exp(s - top));
  const sum = raised.reduce((s, v) => s + v, 0);
  return raised.map((v) => v / sum);
}

/** **The targets a search-order prior is fitted to**: the Option the selection took (`took`). */
export const PRIOR_TARGETS = deepFreeze(["took"] as const);
export type PriorTarget = (typeof PRIOR_TARGETS)[number];

/**
 * **What a body does here, learned** (`assets/minds/search-order-prior.json`, fitted by
 * `research/minds/measure.mjs` from the fight record): for each target, boosted trees over
 * its `features` (`PRIOR_FEATURES` or `PRIOR_LINES`) scoring each Option on offer, its chance their softmax over the state's; the
 * bodies its bouts played (`MeasuredBody`) and where it came from.
 */
export interface SearchOrderPriorFit {
  readonly origin: string;
  readonly from?: Origin;
  readonly bodies: readonly MeasuredBody[];
  readonly features: readonly string[];
  readonly targets: Readonly<Record<PriorTarget, Trees>>;
}

/** Whether `value` is a search-order prior over a feature set of today's (`priorSetOf`), each target fitted. */
export const validSearchOrderPrior = (value: unknown): value is SearchOrderPriorFit => {
  const v = value as SearchOrderPriorFit | null;
  return !!v && typeof v === "object" && validBodies(v.bodies)
    && priorSetOf(v.features) !== null
    && !!v.targets && PRIOR_TARGETS.every((target) => validTrees(v.targets[target]));
};

/**
 * **What a body does at a state, as a search asks it** (`TreeSearched.prior`): each of `lines`'
 * chance at `at`, read with the Options on offer as their models price one try (`offered`) and the
 * reach's grace `grace` (`readingAt`); null where it has no reading there (no focus).
 */
export type PriorAt = (at: Situation, grace: number, offered: readonly Offered[], lines: readonly PriorLine[]) => readonly number[] | null;

/**
 * **A search-order prior as a search asks it**, fitted to `target`, for the body `body` (found by its numbers, `nearestBody`): for a
 * search at `root`, its reader (`PriorAt`) where the body and the root's focus are both bodies it
 * was fitted on (`fittedOn`), else none. An error where `value` is no prior over today's features.
 */
export function searchOrderPrior(value: unknown, target: PriorTarget, body: BodySpec): (root: Situation) => PriorAt | null {
  if (!validSearchOrderPrior(value)) throw new Error("search-order-prior: not a prior over today's features");
  const model = value.targets[target];
  const bodies = value.bodies;
  const features = priorSetOf(value.features)!;
  const read: PriorAt = (at, grace, offered, lines) => {
    const reading = readingAt(at, grace, offered);
    return reading && priorChances(model, priorFeatures(reading, lines, features));
  };
  return (root) => fittedOn(bodies, body, root.focus) ? read : null;
}
