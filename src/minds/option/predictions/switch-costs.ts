import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { nearestBody, type MeasuredBody, validBodies } from "../../../skills/framework/profile/measured-body.ts";
import type { LetGo } from "../contract/predictors.ts";

/** What letting a running choice of a kind go cost, for those that had run at their target up to `upTo` s (null: any longer), in life; and the states it was fitted on. */
export interface SwitchCost {
  readonly upTo: number | null;
  readonly cost: number;
  readonly states: number;
}

/**
 * **What letting a running Option go costs** (`assets/minds/switch-costs.json`, fitted by
 * `research/minds/switch-costs.mjs` from `research/minds/fork-switch.mjs`'s forks): for each
 * Option's kind, by how long its choice had run at its target, what keeping it measured over its
 * best rival where the selection valued the two alike, scaled to the selection's values; the
 * bodies its forks played, and how it was made.
 */
export interface SwitchCosts {
  readonly made: Readonly<Record<string, unknown>>;
  readonly bodies: readonly MeasuredBody[];
  readonly kinds: Readonly<Record<string, readonly SwitchCost[]>>;
}

/** Whether `value` is switch costs: each kind's costs not negative, by how long it had run, rising, the last for any longer. */
export const validSwitchCosts = (value: unknown): value is SwitchCosts => {
  const v = value as SwitchCosts | null;
  return !!v && typeof v === "object" && validBodies(v.bodies) && !!v.kinds && typeof v.kinds === "object"
    && Object.values(v.kinds).every((costs) => Array.isArray(costs) && costs.length > 0 && costs.at(-1)!.upTo === null
      && costs.every((one, k) => one.cost >= 0 && one.states > 0 && (one.upTo === null ? k === costs.length - 1 : one.upTo > 0 && (k === 0 || one.upTo > costs[k - 1]!.upTo!))));
};

/** **Switch costs as the selection asks them** (`LetGo`), for the body `body`: none for a body they were not fitted on; null for a kind they did not measure. */
export function switchCosts(value: SwitchCosts, body: BodySpec): LetGo | null {
  if (!nearestBody(value.bodies, body)) return null;
  return (kind, ran) => {
    const costs = value.kinds[kind];
    return costs ? costs.find((one) => one.upTo === null || ran < one.upTo)!.cost : null;
  };
}
