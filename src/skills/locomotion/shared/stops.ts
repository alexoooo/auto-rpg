import measured from "../../../../assets/skills/locomotion/stops.json" with { type: "json" };
import { carriedIn } from "../../../core/bodies/items/carried.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { deepFreeze } from "../../../core/state.ts";
import type { GaitStop } from "../../framework/locomotion-part.ts";

/**
 * A gait's stops as the asset keeps them: at each of its rates, the farthest past (null where
 * every trial fell) and how many fell, braked after `lag` s.
 */
interface Curve {
  readonly lag: number;
  readonly past: readonly (number | null)[];
  readonly fell: readonly number[]
}

/** The asset: the rates every curve was braked at, m/s², and each body's gaits' stops by what its right hand holds. */
interface StopsTable {
  readonly rates: readonly number[];
  readonly models: Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, Curve>>>>>>;
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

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
export function stopsTable(asset: unknown): StopsTable {
  // The asset checked, field by field; `asset` itself stays unknown, as it came, to be returned as the table it was checked to be.
  const value = asset;
  const bad = (where: string, why: string): never => { throw new Error(`the stops asset ${where} ${why}`); };
  if (!isRecord(value)) return bad("", "is not an object");
  const rates = value.rates;
  if (!Array.isArray(rates) || !rates.length || !rates.every((rate, i) => finite(rate) && rate > 0 && (i === 0 || rate > rates[i - 1])))
    return bad("rates", "are not rates above 0, slowest first");
  if (!isRecord(value.models)) return bad("models", "is not an object");
  for (const [model, byCarried] of Object.entries(value.models)) {
    if (!isRecord(byCarried)) return bad(`/models/${model}`, "is not an object");
    for (const [carried, byGait] of Object.entries(byCarried)) {
      if (!isRecord(byGait)) return bad(`/models/${model}/${carried}`, "is not an object");
      for (const [gait, one] of Object.entries(byGait)) {
        const at = `/models/${model}/${carried}/${gait}`;
        const fault = curveFault(one, rates.length);
        if (fault) return bad(at, fault);
      }
    }
  }
  return asset as StopsTable;
}

const TABLE = stopsTable(measured);

/** A curve as the speed rule reads it (`GaitStop`), at every speed: a rate at which any trial fell is never within a place. */
const stopOf = ({ lag, past, fell }: Curve): GaitStop => ({ below: Infinity, lag,
  rates: TABLE.rates.map((stopping, i) => ({ stopping, past: fell[i]! > 0 || past[i] === null ? Infinity : past[i]! })) });

/**
 * **How `spec`'s body stops walking by the legs `key` names** (`assets/skills/locomotion/stops.json`,
 * `research/skills/locomotion/stance/stance-stops.mjs`), as measured holding what its right hand
 * carries (`carriedIn`), at every speed. Null where that body, so armed, was not measured walking by them.
 */
export function measuredStops(spec: BodySpec, key: string): readonly GaitStop[] | null {
  const carried = carriedIn(spec, "right");
  const one = carried === null ? undefined : TABLE.models[spec.model]?.[carried]?.[key];
  if (!one) return null;
  return deepFreeze([stopOf(one)]);
}
