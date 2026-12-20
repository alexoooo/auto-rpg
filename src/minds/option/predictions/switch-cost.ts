import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { nearestBody, type MeasuredBody, validBodies } from "../../../skills/framework/profile/measured-body.ts";
import type { SwitchCost } from "../contract/predictors.ts";

/**
 * What letting a running choice of a kind go cost, for those that had run at their target up to
 * `upTo` s (null: any longer), in life; and the states it was fitted on.
 */
export interface SwitchCostStep {
  readonly upTo: number | null;
  readonly cost: number;
  readonly states: number;
}

/** Each Option's kind's costs, by how long its choice had run at its target, and how they were made. */
interface KindCosts {
  readonly made: Readonly<Record<string, unknown>>;
  readonly kinds: Readonly<Record<string, readonly SwitchCostStep[]>>;
}

/**
 * **What letting a running Option go costs** (`assets/minds/switch-cost.json`, fitted by
 * `research/minds/switch-cost.mjs` from `research/minds/fork-switch.mjs`'s forks): for each
 * Option's kind, by how long its choice had run at its target, what keeping it measured over its
 * best rival where the selection valued the two alike, scaled to the selection's values; beside
 * them (`samePlace`), the same of a rival going to the same place (`Rival`); the bodies its forks
 * played, and how each was made.
 */
export interface SwitchCostFit extends KindCosts {
  readonly bodies: readonly MeasuredBody[];
  readonly samePlace?: KindCosts;
}

/** Whether `kinds` are each kind's costs: not negative, by how long it had run, rising, the last for any longer. */
const validKinds = (kinds: unknown): boolean => !!kinds && typeof kinds === "object"
  && Object.values(kinds).every((costs: readonly SwitchCostStep[]) =>
    Array.isArray(costs) && costs.length > 0 && costs.at(-1)!.upTo === null
    && costs.every((one, k) => one.cost >= 0 && one.states > 0
      && (one.upTo === null ? k === costs.length - 1 : one.upTo > 0 && (k === 0 || one.upTo > costs[k - 1]!.upTo!))));

/** Whether `value` is switch costs (`validKinds`, its own and any same place's). */
export const validSwitchCost = (value: unknown): value is SwitchCostFit => {
  const v = value as SwitchCostFit | null;
  return !!v && typeof v === "object" && validBodies(v.bodies) && validKinds(v.kinds)
    && (v.samePlace === undefined || validKinds(v.samePlace?.kinds));
};

/**
 * **Switch costs as the selection asks them** (`SwitchCost`), for the body `body`: none where no body
 * they were fitted on holds what this one holds; null for a kind they did not measure for that
 * rival.
 */
export function switchCost(value: SwitchCostFit, body: BodySpec): SwitchCost | null {
  if (!nearestBody(value.bodies, body)) return null;
  return (kind, ran, rival) => {
    const costs = (rival === "same place" ? value.samePlace?.kinds : value.kinds)?.[kind];
    return costs ? costs.find((one) => one.upTo === null || ran < one.upTo)!.cost : null;
  };
}
