import { deepFreeze } from "../../../core/state.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { nearestBody, type MeasuredBody, validBodies } from "../../../skills/framework/profile/measured-body.ts";
import { hypot } from "../../../core/math/real.ts";
import { remembered } from "../../../core/remembered.ts";
import type { Origin } from "../../../skills/framework/profile/profile.ts";
import type { Source } from "../../../skills/framework/profile/source.ts";
import type { Situation } from "../contract/situation.ts";
import type { MeasuredBrings } from "../contract/predictors.ts";
import type { Terms, TermSources } from "../contract/terms.ts";
import { graceAt } from "../situation/reach-memory.ts";
import { treesAt, validTrees, type Trees } from "./value/boosted-trees.ts";
import { FEATURES, featuresOf, fittedSource, readingAt, STATE_FEATURES, type Reading } from "./value/fitted-value.ts";

/** Where each of the state's features (`STATE_FEATURES`) is among the fitted value's. */
const STATE_AT = STATE_FEATURES.map((name) => FEATURES.indexOf(name));

/**
 * What it reads of the Option, as its model prices it: its seconds, the life it deals and takes
 * (`Terms`), whether it is open, how far its likeliest end moves the body and how far from the
 * foe it leaves it (m; -1 where it names none). Never its kind or its name.
 */
export const BRINGS_LINE = deepFreeze(["seconds", "dealt", "taken", "open", "moved", "endApart"]);

/** **Everything a measured bringing reads**, by name, in `bringsFeatures`' order: what its asset is checked against. */
export const BRINGS_FEATURES = deepFreeze([...STATE_FEATURES, ...BRINGS_LINE]);

/** An Option as a measured bringing reads it (`BRINGS_LINE`). */
export interface BringsLine {
  readonly seconds: number;
  readonly dealt: number;
  readonly taken: number;
  readonly open: boolean;
  readonly where: { readonly x: number; readonly z: number } | null;
}

/** **The state `r` and the Option `line` as numbers** (`BRINGS_FEATURES`). */
export function bringsFeatures(r: Reading, line: BringsLine): number[] {
  const state = featuresOf(r), end = line.where;
  return [...STATE_AT.map((i) => state[i]!), line.seconds, line.dealt, line.taken, line.open ? 1 : 0,
    end ? hypot(end.x - r.at[0], end.z - r.at[1]) : -1, end ? hypot(end.x - r.foeAt[0], end.z - r.foeAt[1]) : -1];
}

/**
 * **What a body's Options brought while they ran** (`assets/minds/brings.json`, fitted by
 * `research/minds/measure.mjs` from the fight record): boosted trees over `BRINGS_FEATURES` reading
 * the life a standing body dealt by blows, and took, each second the Option it ran ran, and the same
 * of a lying body (`lying`), fitted apart, where it has them; the bodies its bouts played (`MeasuredBody`)
 * and where it came from.
 */
export interface Brings {
  readonly origin: string;
  readonly from?: Origin;
  readonly bodies: readonly MeasuredBody[];
  readonly features: readonly string[];
  readonly dealt: Trees;
  readonly taken: Trees;
  readonly lying?: { readonly dealt: Trees; readonly taken: Trees };
}

/** Whether `value` is a measured bringing over today's `BRINGS_FEATURES`. */
export const validBrings = (value: unknown): value is Brings => {
  const v = value as Brings | null;
  return !!v && typeof v === "object" && validBodies(v.bodies)
    && Array.isArray(v.features) && v.features.length === BRINGS_FEATURES.length && v.features.every((name, i) => name === BRINGS_FEATURES[i]) && validTrees(v.dealt) && validTrees(v.taken)
    && (v.lying === undefined || !!v.lying && validTrees(v.lying.dealt) && validTrees(v.lying.taken));
};

/**
 * **What a body's Options bring, as `value` measured it** (`MeasuredBrings`), for the body `body`
 * (found by its numbers, `nearestBody`): against a foe it was fitted on (`fittedSource`), standing, or lying where it was
 * fitted lying, what its trees read a second of the state and the Option's price, none less than
 * none, over the Option's seconds. Null for a body it was not fitted on.
 */
export function measuredBrings(value: Brings, body: BodySpec): MeasuredBrings | null {
  if (!nearestBody(value.bodies, body)) return null;
  const sourceOf = fittedSource(value.bodies, body);
  return {
    of(at, open, terms) {
      const trees = at.down ? value.lying : value;
      if (!trees || !sourceOf(at.focus)) return null;
      const reading = readingAt(at, graceAt(at), []);
      if (!reading) return null;
      const where = terms.outcomes.reduce((a, b) => b.chance > a.chance ? b : a).leaves.where ?? null;
      const x = bringsFeatures(reading, { seconds: terms.duration, dealt: terms.dealt, taken: terms.taken, open, where });
      return { dealt: Math.max(0, treesAt(trees.dealt, x)) * terms.duration, taken: Math.max(0, treesAt(trees.taken, x)) * terms.duration };
    },
    source: (at) => (at.down ? value.lying : value) ? sourceOf(at.focus) : null,
  };
}

/** `sources` with what is dealt and taken from `source` (`TermSources`); made once a pair. */
const measuredFrom = remembered((sources: TermSources) => remembered((source: Source): TermSources => Object.freeze({ ...sources, dealt: source, taken: () => source })));

/**
 * **What an Option, `open` or not, whose model prices it at `terms` from `at` brings, as `brings`
 * measured it** (`MeasuredBrings`): its model's price dealing and taking what was measured, its
 * own kept (`Terms.own`), where that reads it; `terms` itself where nothing measured does.
 */
export function brought(brings: MeasuredBrings, at: Situation, open: boolean, terms: Terms): Terms {
  const read = brings.of(at, open, terms), source = read && brings.source(at);
  return read && source ? { ...terms, dealt: read.dealt, taken: read.taken, from: measuredFrom(terms.from)(source), own: { dealt: terms.dealt, taken: terms.taken } } : terms;
}
