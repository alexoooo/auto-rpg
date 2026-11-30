import { deepFreeze } from "../../../core/state.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { type MeasuredBody, validBodies } from "../../../skills/framework/profile/measured-body.ts";
import { exp, hypot } from "../../../core/math/real.ts";
import type { Origin } from "../../../skills/framework/profile/profile.ts";
import { FEATURES, featuresOf, fittedOn, KIND_FEATURES, readingAt, type Reading } from "./value/fitted-value.ts";
import type { Offered } from "../contract/predictors.ts";
import type { Situation } from "../contract/situation.ts";
import { treesAt, validTrees, type Trees } from "./value/boosted-trees.ts";

/**
 * **An Option on offer as the action prior reads it**: what its model says of its first step, as
 * the search prices it (whether it is open, its seconds, the life it deals and takes, its price)
 * and where its likeliest end leaves the body (null where it says none). Never its kind or its
 * name, so a skill added today has a prior today (the measured-mind plan's mechanism 5).
 */
export interface PriorLine {
  readonly open: boolean;
  readonly seconds: number;
  readonly dealt: number;
  readonly taken: number;
  readonly price: number;
  readonly where: { readonly x: number; readonly z: number } | null;
}

/** **The state as the prior reads it**: the fitted value's features (`FEATURES`) that read no Option's kind. */
export const PRIOR_STATE = deepFreeze(FEATURES.filter((name) => !KIND_FEATURES.includes(name)));
const STATE_AT = PRIOR_STATE.map((name) => FEATURES.indexOf(name));

/**
 * **An Option on offer as numbers beside its state's** (`priorFeatures`): whether it is open, its
 * seconds, dealt, taken and price, its price less the best on offer, what it deals and takes a
 * second, how far its end leaves the body from where it stands and from the foe (-1 where its model
 * says no end), and how many Options are on offer.
 */
export const PRIOR_LINE = deepFreeze(["open", "seconds", "dealt", "taken", "price", "priceLessBest", "dealtRate", "takenRate", "moved", "endApart", "offers"]);

/** Every feature the prior reads, by name, in `priorFeatures`' order: what its asset is checked against. */
export const PRIOR_FEATURES = deepFreeze([...PRIOR_STATE, ...PRIOR_LINE]);

/** **The features of each of `lines` on offer at the state `reading`** (`PRIOR_FEATURES`), one row an Option. */
export function priorFeatures(reading: Reading, lines: readonly PriorLine[]): number[][] {
  const all = featuresOf(reading), state = STATE_AT.map((k) => all[k]!), best = Math.max(...lines.map((line) => line.price));
  const [x, z] = reading.at, [fx, fz] = reading.foeAt;
  return lines.map(({ open, seconds, dealt, taken, price, where }) => [...state,
    open ? 1 : 0, seconds, dealt, taken, price, price - best, seconds > 0 ? dealt / seconds : 0, seconds > 0 ? taken / seconds : 0,
    where ? hypot(where.x - x, where.z - z) : -1, where ? hypot(where.x - fx, where.z - fz) : -1, lines.length]);
}

/** **Each row's chance** under trees that score them (`priorFeatures`' rows): a softmax of the scores. */
export function priorChances(model: Trees, rows: readonly (readonly number[])[]): number[] {
  const scores = rows.map((row) => treesAt(model, row)), top = Math.max(...scores), raised = scores.map((s) => exp(s - top)), sum = raised.reduce((s, v) => s + v, 0);
  return raised.map((v) => v / sum);
}

/**
 * **The targets an action prior is fitted to**: where a search's runs went beyond each Option's
 * first (`runs`), and the Option the selection took (`took`).
 */
export const PRIOR_TARGETS = deepFreeze(["runs", "took"] as const);
export type PriorTarget = (typeof PRIOR_TARGETS)[number];

/**
 * **What a body does here, learned** (`assets/minds/action-prior.json`, fitted by
 * `research/minds/measure.mjs` from the fight record): for each target, boosted trees over
 * `PRIOR_FEATURES` scoring each Option on offer, its chance their softmax over the state's; the
 * bodies its bouts played (`MeasuredBody`) and where it came from.
 */
export interface ActionPrior {
  readonly origin: string;
  readonly from?: Origin;
  readonly bodies: readonly MeasuredBody[];
  readonly features: readonly string[];
  readonly targets: Readonly<Record<PriorTarget, Trees>>;
}

/** Whether `value` is an action prior over today's `PRIOR_FEATURES`, each target fitted. */
export const validActionPrior = (value: unknown): value is ActionPrior => {
  const v = value as ActionPrior | null;
  return !!v && typeof v === "object" && validBodies(v.bodies)
    && Array.isArray(v.features) && v.features.length === PRIOR_FEATURES.length && v.features.every((name, i) => name === PRIOR_FEATURES[i])
    && !!v.targets && PRIOR_TARGETS.every((target) => validTrees(v.targets[target]));
};

/**
 * **What a body does at a state, as a search asks it** (`TreeSearched.prior`): each of `lines`'
 * chance at `at`, read with the Options on offer as their models price one try (`offered`) and the
 * reach's grace `grace` (`readingAt`); null where it has no reading there (no focus).
 */
export type PriorAt = (at: Situation, grace: number, offered: readonly Offered[], lines: readonly PriorLine[]) => readonly number[] | null;

/**
 * **An action prior as a search asks it**, fitted to `target`, for the body `body` (found by its numbers, `nearestBody`): for a
 * search at `root`, its reader (`PriorAt`) where the body and the root's focus are both bodies it
 * was fitted on (`fittedOn`), else none. An error where `value` is no prior over today's features.
 */
export function actionPrior(value: unknown, target: PriorTarget, body: BodySpec): (root: Situation) => PriorAt | null {
  if (!validActionPrior(value)) throw new Error("action-prior: not a prior over today's features");
  const model = value.targets[target], bodies = value.bodies;
  const read: PriorAt = (at, grace, offered, lines) => {
    const reading = readingAt(at, grace, offered);
    return reading && priorChances(model, priorFeatures(reading, lines));
  };
  return (root) => fittedOn(bodies, body, root.focus) ? read : null;
}
