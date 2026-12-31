import type { BodySpec } from "../../core/bodies/spec/body.ts";
import { remembered } from "../../core/remembered.ts";
import type { Rulebook } from "../../combat/rulebook.ts";
import type { PackageBody } from "./format.ts";

/** `value` copied without where its quantities came from (`Quantity.provenance`), what it holds twice held twice in the copy. */
function withoutOrigins(value: object): object {
  const made = new Map<object, object>();
  const copy = (one: unknown): unknown => {
    if (one === null || typeof one !== "object") return one;
    const known = made.get(one);
    if (known) return known;
    if (Array.isArray(one)) {
      const list: unknown[] = [];
      made.set(one, list);
      for (const item of one) list.push(copy(item));
      return Object.freeze(list);
    }
    const record: Record<string, unknown> = {};
    made.set(one, record);
    for (const [key, item] of Object.entries(one)) if (key !== "provenance") record[key] = copy(item);
    return Object.freeze(record);
  };
  return copy(value) as object;
}

/**
 * **A body's spec as an AI's file is given it**: without its skills, and without where each number came from, which is most of a
 * spec's size and which nothing reads once a body is made. The same object for the same spec.
 */
export const described = remembered((spec: BodySpec): PackageBody => {
  const { skills: _own, ...body } = spec;
  return withoutOrigins(body) as PackageBody;
});

/** A fight's rules as an AI's file is given them, without where each number came from. */
export const describedRules = remembered((rules: Rulebook): Rulebook => withoutOrigins(rules) as Rulebook);
