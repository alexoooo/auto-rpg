import type { Situation } from "../contract/situation.ts";
import type { Appraise } from "./select-set.ts";

/** Coefficients fitted by research/minds/fit-chooser.py to the state at a decision.
 * Each descriptor contributes a value in the same units as the teacher's root worth. */
export interface OptionValues {
  readonly numeric: readonly ("range" | "apart" | "around" | "lead" | "lateness")[];
  readonly knots: readonly number[];
  readonly categories: readonly (readonly ["posture" | "foePosture" | "phase", string])[];
  readonly weights: Readonly<Record<string, readonly number[]>>;
}

/** One state basis per decision and foe. Descriptors shared by offers are priced once there.
 * A novel Option retains its kind, claims, and any target for which the fit has observations. */
export function learnedValues(model: OptionValues): Appraise {
  const basis: number[] = [], prices = new Map<string, number>();
  let previous: Situation | null = null, time = NaN;
  const value = (key: string): number => {
    const known = prices.get(key);
    if (known !== undefined) return known;
    const weights = model.weights[key];
    let sum = 0;
    if (weights) for (let i = 0; i < basis.length; i++) sum += weights[i]! * basis[i]!;
    prices.set(key, sum);
    return sum;
  };
  return (option, _index, now, target, claims) => {
    if (previous !== now || time !== now.time) {
      previous = now;
      time = now.time;
      prices.clear();
      basis.length = 0;
      basis.push(1);
      for (const key of model.numeric) {
        const reading = now[key];
        basis.push(Number.isFinite(reading) ? reading : 0);
      }
      for (const knot of model.knots) basis.push(Math.max(0, basis[1]! - knot));
      for (const [key, category] of model.categories) basis.push(Number(now[key] === category));
    }
    const name = option.name(target);
    let worth = value("all") + value("kind/" + option.kind) + value("option/" + name) + value("aim/" + (option.targets[target] ?? ""));
    for (const claim of claims) worth += value("claim/" + claim.kind + "/" + claim.name);
    if (option.rest) worth += value("rest");
    if (option.open) worth += value("open");
    return { name, kind: option.kind, worth, terms: null, moves: null, letGo: 0 };
  };
}
