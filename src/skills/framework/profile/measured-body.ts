/**
 * **A body as what was measured of it is found**: by its numbers
 * alone, never a name, so a body made tomorrow reads what the bodies nearest it measured.
 */
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { remembered } from "../../../core/remembered.ts";
import { carriedNumbers, struckNumbers } from "./numbers.ts";
import { HELD_KEYS, HELD_SPANS, STRUCK_SPANS } from "./nearest.ts";
import type { BodyCarried } from "./profile.ts";
import { gapIn, type Side } from "./source.ts";

/**
 * **A body as numbers**: its stature, m, and mass, kg, as a struck body's are (`struckNumbers`),
 * and what it holds (`carriedNumbers`; absent, carrying nothing).
 */
export interface MeasuredBody {
  readonly stature: number;
  readonly mass: number;
  readonly held?: BodyCarried;
}

/** **`spec` as numbers** (`MeasuredBody`); found once a spec. */
export const measuredBody = remembered((spec: BodySpec): MeasuredBody => {
  const { stature, mass } = struckNumbers(spec);
  const carried = carriedNumbers(spec);
  return Object.freeze(carried ? { stature, mass, held: carried } : { stature, mass });
});

/** Whether `body` is a body as numbers (`MeasuredBody`), as an asset writes one. */
function validMeasuredBody(body: unknown): body is MeasuredBody {
  const b = body as MeasuredBody | null;
  const finite = (x: unknown): boolean => typeof x === "number" && Number.isFinite(x);
  return !!b && typeof b === "object" && finite(b.stature) && finite(b.mass)
    && (b.held === undefined || (!!b.held && typeof b.held === "object"
      && Object.values(b.held).every((item) => !!item && typeof item.type === "string" && finite(item.mass) && finite(item.reach))));
}

/** Whether `bodies` are bodies as numbers (`MeasuredBody`), as a fitted asset lists those it was fitted on. */
export const validBodies = (bodies: unknown): bodies is readonly MeasuredBody[] => Array.isArray(bodies) && bodies.every(validMeasuredBody);

/**
 * **How far apart what two bodies hold is**, in spans (`HELD_SPANS`): the farthest of each item's mass and reach, none where neither
 * holds anything. Infinite where they do not hold items of the same type in the same hands: a sword is never read as a club, nor a
 * weapon as an empty hand.
 */
export function heldApart(a: BodyCarried = {}, b: BodyCarried = {}): number {
  const segments = Object.keys(a);
  if (segments.length !== Object.keys(b).length || segments.some((segment) => a[segment]!.type !== b[segment]?.type)) return Infinity;
  return Math.max(0, ...segments.flatMap((segment) =>
    HELD_KEYS.map((key) => Math.abs(a[segment]![key] - b[segment]![key]) / HELD_SPANS[key])));
}

/**
 * **How far apart two bodies are**, in spans (`STRUCK_SPANS`): the farthest of their stature, their mass and what they
 * hold (`heldApart`).
 */
const bodiesApart = (a: MeasuredBody, b: MeasuredBody): number => Math.max(Math.abs(a.stature - b.stature) / STRUCK_SPANS.stature,
  Math.abs(a.mass - b.mass) / STRUCK_SPANS.mass, heldApart(a.held, b.held));

/**
 * **Of the bodies `measured`, the one a body of `spec` reads**: the nearest it (`bodiesApart`),
 * however far, the first of those as near; null where none holds items of the same types in the same hands. Where `holding`
 * is false, what the body holds is set aside, for a reading of what holding does not change.
 */
export function nearestBody<B extends MeasuredBody>(measured: readonly B[], spec: BodySpec, holding = true): B | null {
  const { held: _held, ...bare } = measuredBody(spec);
  const asked = holding ? measuredBody(spec) : bare;
  let found: B | null = null;
  let least = Infinity;
  for (const body of measured) {
    const far = bodiesApart(body, asked);
    if (far < least) {
      found = body;
      least = far;
    }
  }
  return found;
}

/** **A body in words**, as a reading says whose rows it read: `a body of 1.77 m and 79 kg`. */
const bodyWords = (body: MeasuredBody): string => `a body of ${body.stature} m and ${body.mass} kg`;

/**
 * **Rows measured on `measured`, as a side of a reading of a body of `spec`** (`Side`): found by
 * numbers, its own where they are the same, each number apart a gap; those of what it holds told where both hold alike (`heldApart`).
 */
export function bodySide(measured: MeasuredBody, spec: BodySpec): Side {
  const now = measuredBody(spec);
  const held = heldApart(measured.held, now.held) < Infinity ? Object.entries(measured.held ?? {}) : [];
  const gaps = [
    gapIn("stature, m", measured.stature, now.stature, STRUCK_SPANS.stature),
    gapIn("mass, kg", measured.mass, now.mass, STRUCK_SPANS.mass),
    ...held.flatMap(([segment, item]) => HELD_KEYS.map((key) =>
      gapIn(`${key} held at ${segment}, ${key === "mass" ? "kg" : "m"}`, item[key], now.held![segment]![key], HELD_SPANS[key]))),
  ].filter((gap) => gap !== null);
  return { own: gaps.length === 0, of: bodyWords(measured), by: "numbers", gaps };
}
