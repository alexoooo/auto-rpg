import { deepFreeze } from "../../../core/state.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { nearestBody, type MeasuredBody, validBodies } from "../../../skills/framework/profile/measured-body.ts";
import { hypot } from "../../../core/math/real.ts";
import { remembered } from "../../../core/remembered.ts";
import type { Origin } from "../../../skills/framework/profile/profile.ts";
import type { Source } from "../../../skills/framework/profile/source.ts";
import type { OptionLifeCorrection } from "../contract/predictors.ts";
import type { Option } from "../contract/option.ts";
import type { TermSources } from "../contract/terms.ts";
import { graceAt } from "../situation/reach-memory.ts";
import { keyedForests, moveTrees, validKeyed, validTrees, type KeyedTrees, type Trees } from "./value/boosted-trees.ts";
import { FEATURES, featuresOf, stateOnly, stateSetOf, stateValueSource, readingAt, type Reading } from "./value/state-value.ts";

/**
 * What it reads of the Option, as its model prices it: its seconds, the life it deals and takes
 * (`Terms`), whether it is open, how far its likeliest end moves the body and how far from the
 * foe it leaves it (m; -1 where it names none). Never its kind or its name.
 */
const BRINGS_LINE = deepFreeze(["seconds", "dealt", "taken", "open", "moved", "endApart"]);

/**
 * What a measured bringing may read of the Option, by name: all of it (`priced`); none of its
 * price (`unpriced`), for the dealt and taken its model prices are made by the other predictors, so
 * a bringing fitted on them reads apart from its rows once they are refitted; or what its author
 * wrote alone (`authored`), for a walk's seconds are what walks measured (`walkArrivalTime`).
 */
export const LIFE_LINES = deepFreeze({
  priced: BRINGS_LINE,
  unpriced: ["seconds", "open", "moved", "endApart"],
  authored: ["open", "moved", "endApart"],
});

/** Which of the Option a measured bringing reads (`LIFE_LINES`). */
export type LifeLine = keyof typeof LIFE_LINES;

/** **Everything a measured bringing reads of the state feature set `set`** (`stateSetOf`), by name, in `optionLifeFeatures`' order. */
export const lifeFeaturesOf = remembered((set: readonly string[]): readonly string[] =>
  deepFreeze([...stateOnly(set), ...BRINGS_LINE]));

/** **Everything a measured bringing reading `line` of the Option reads of the state feature set `set`** (`LIFE_LINES`). */
export function lineLifeFeaturesOf(line: LifeLine): (set: readonly string[]) => readonly string[] {
  return line === "priced" ? lifeFeaturesOf : LINE_FEATURES[line];
}

/** Each line but the priced's features of a set, made once. */
const LINE_FEATURES = {
  unpriced: remembered((set: readonly string[]): readonly string[] => deepFreeze([...stateOnly(set), ...LIFE_LINES.unpriced])),
  authored: remembered((set: readonly string[]): readonly string[] => deepFreeze([...stateOnly(set), ...LIFE_LINES.authored])),
};

/**
 * **The state features and the Option's a measured bringing's `features` name** (`lineLifeFeaturesOf`
 * of a line of `LIFE_LINES`), or null.
 */
export function lifeReadsOf(features: unknown): { readonly state: readonly string[]; readonly line: readonly string[] } | null {
  for (const line of Object.keys(LIFE_LINES) as LifeLine[]) {
    const set = stateSetOf(features, lineLifeFeaturesOf(line));
    if (set) return { state: stateOnly(set), line: LIFE_LINES[line] };
  }
  return null;
}

/** **Everything a measured bringing reads of the man's state** (`lifeFeaturesOf`). */
export const OPTION_LIFE_FEATURES = lifeFeaturesOf(FEATURES);

/** An Option as a measured bringing reads it (`BRINGS_LINE`). */
interface BringsLine {
  readonly seconds: number;
  readonly dealt: number;
  readonly taken: number;
  readonly open: boolean;
  readonly where: { readonly x: number; readonly z: number } | null;
}

/** **The state `r` and the Option `line` as numbers** (`lifeFeaturesOf` the state feature set `set`). */
export function optionLifeFeatures(r: Reading, line: BringsLine, set: readonly string[] = FEATURES): number[] {
  return withLine(featuresOf(r, stateOnly(set)), r, line, stateOnly(set).length);
}

/** `x`, the state's `state` features, with the Option `line`'s after them in place of any there, those `names` names (`BRINGS_LINE`). */
function withLine(x: number[], r: Reading, line: BringsLine, state: number, names: readonly string[] = BRINGS_LINE): number[] {
  const end = line.where;
  x.length = state;
  if (names === BRINGS_LINE) {
    x.push(line.seconds, line.dealt, line.taken, line.open ? 1 : 0,
      end ? hypot(end.x - r.at[0], end.z - r.at[1]) : -1, end ? hypot(end.x - r.foeAt[0], end.z - r.foeAt[1]) : -1);
    return x;
  }
  const moved = end ? hypot(end.x - r.at[0], end.z - r.at[1]) : -1;
  const endApart = end ? hypot(end.x - r.foeAt[0], end.z - r.foeAt[1]) : -1;
  const values: Readonly<Record<string, number>> = {
    seconds: line.seconds, dealt: line.dealt, taken: line.taken, open: line.open ? 1 : 0, moved, endApart,
  };
  for (const name of names) x.push(values[name]!);
  return x;
}

/**
 * **What a body's Options brought while they ran** (`assets/minds/option-life-correction.json`, fitted by
 * `research/minds/measure.mjs` from the fight record): boosted trees over `OPTION_LIFE_FEATURES` reading
 * how much more life a standing body dealt by blows, and took, each second the Option it ran ran,
 * than the Option's model priced (`reads`), from none where the record says nothing; and the same
 * of a lying body (`lying`), fitted apart, where it has them; the bodies its bouts played
 * (`MeasuredBody`) and where it came from. An Option the record never saw run keeps its model's
 * price, so a Mind that plays by it plays the Option, and the record then holds what it brought.
 */
export interface OptionLifeCorrectionFit {
  readonly origin: string;
  readonly from?: Origin;
  readonly bodies: readonly MeasuredBody[];
  readonly features: readonly string[];
  /** What its trees read: the life an Option brings a second, or the error of its price's rate. */
  readonly reads: "the life" | "the price's error";
  /**
   * Where its trees read what the Option is: the kinds (`Option.kind`) it was fitted on, and where
   * they read names, the names (`Option.name` at its target), each a place read after the features.
   */
  readonly kinds?: readonly string[];
  readonly options?: readonly string[];
  /**
   * The life dealt's error: trees of a standing body, or one forest reading lying (1) or standing
   * (0) after the features (`KeyedTrees`).
   */
  readonly dealt: Trees | KeyedTrees;
  /** The life taken's error, as `dealt` is kept. */
  readonly taken: Trees | KeyedTrees;
  /** Where `dealt` and `taken` are a standing body's alone: a lying one's, fitted apart. */
  readonly lying?: LifeTrees;
}

/** One posture's trees of the life dealt's and taken's errors. */
interface LifeTrees {
  readonly dealt: Trees;
  readonly taken: Trees;
}

/** A standing body's trees, and a lying one's where it has them. */
interface PostureTrees {
  readonly standing: LifeTrees;
  readonly lying: LifeTrees | null;
}

/** **A standing body's trees and a lying one's** of `value` (`OptionLifeCorrectionFit`), its keyed forests read at each, made once. */
export const lifeTrees = remembered((value: OptionLifeCorrectionFit): PostureTrees => {
  const { dealt, taken } = value;
  if ("forest" in dealt && "forest" in taken) {
    const [standingDealt, lyingDealt] = keyedForests(dealt);
    const [standingTaken, lyingTaken] = keyedForests(taken);
    return { standing: { dealt: standingDealt!, taken: standingTaken! }, lying: { dealt: lyingDealt!, taken: lyingTaken! } };
  }
  return { standing: { dealt: dealt as Trees, taken: taken as Trees }, lying: value.lying ?? null };
});

/** Whether `trees` read a posture: trees of one, or a forest keyed by standing (0) and lying (1) after the `width` features. */
const validLife = (trees: Trees | KeyedTrees | undefined, width: number): boolean => !!trees && ("forest" in trees
  ? validKeyed(trees, 2) && trees.feature === width && trees.keys[0] === 0 && trees.keys[1] === 1
  : validTrees(trees));

/** Whether `names` are a list of names (`OptionLifeCorrectionFit.options`). */
const validNames = (names: readonly string[] | undefined): boolean =>
  Array.isArray(names) && names.every((name) => typeof name === "string");

/** Whether `value` is a measured bringing over a feature set of today's (`lifeFeaturesOf`, `stateSetOf`). */
export const validOptionLifeCorrection = (value: unknown): value is OptionLifeCorrectionFit => {
  const v = value as OptionLifeCorrectionFit | null;
  const width = (v?.features?.length ?? 0) + (v?.kinds ? 1 : 0) + (v?.options ? 1 : 0);
  return !!v && typeof v === "object" && validBodies(v.bodies) && (v.reads === "the price's error" || v.reads === "the life")
    && (v.kinds === undefined || validNames(v.kinds)) && (v.options === undefined || !!v.kinds && validNames(v.options))
    && lifeReadsOf(v.features) !== null && validLife(v.dealt, width) && validLife(v.taken, width)
    && (v.lying === undefined || !!v.lying && validTrees(v.lying.dealt) && validTrees(v.lying.taken));
};

/**
 * **What a body's Options bring, as `value` measured it** (`OptionLifeCorrection`), for the body `body`
 * (found by its numbers, `nearestBody`): against a foe it was fitted on (`stateValueSource`), standing, or lying where it was
 * fitted lying, what its trees read a second of the state, the Option's price and what the Option
 * is where they read it (`OptionLifeCorrectionFit.kinds`) over the Option's seconds: the life
 * itself, or the price corrected by it (`reads`), none less than none. An Option they were not
 * fitted on is read by what it is: its own numbers, and its kind at -1 where they never saw it.
 * Null where no body it was fitted on holds what this one holds.
 */
export function optionLifeCorrection(value: OptionLifeCorrectionFit, body: BodySpec): OptionLifeCorrection | null {
  if (!nearestBody(value.bodies, body)) return null;
  const sourceOf = stateValueSource(value.bodies, body);
  const { state, line: names } = lifeReadsOf(value.features)!;
  return (at) => {
    const model = at.down ? lifeTrees(value).lying : lifeTrees(value).standing;
    const source = sourceOf(at.focus);
    if (!model || !source) return null;
    const reading = readingAt(at, graceAt(at), []);
    if (!reading) return null;
    const features = featuresOf(reading, state);
    const predict = damageReader(model)(state.length);
    const life = value.reads === "the life";
    return (terms, option, target) => {
      if (terms.whole) return terms;
      const open = option.open;
      // With no opposing strike in this posture there is no exchange to project
      // over a hold. Use the Option's own terms, including any blow in flight.
      if (open && at.predictions.pressure.edge(at) === 0) return terms;
      const where = terms.outcomes.reduce((a, b) => b.chance > a.chance ? b : a).leaves.where ?? null;
      const priced = { seconds: terms.duration, dealt: terms.dealt, taken: terms.taken, open, where };
      const x = withLine(features, reading, priced, state.length, names);
      if (value.kinds) x.push(...optionPlaces(value)(option)(target));
      const [dealt, taken] = predict(x);
      return {
        ...terms,
        dealt: life ? Math.max(0, dealt) * terms.duration : Math.max(0, terms.dealt + dealt * terms.duration),
        taken: life ? Math.max(0, taken) * terms.duration : Math.max(0, terms.taken + taken * terms.duration),
        from: measuredFrom(terms.from)(source),
        own: { dealt: terms.dealt, taken: terms.taken },
      };
    };
  };
}

/**
 * **What an Option is, as `value`'s trees read it**: its kind's place among the kinds they were
 * fitted on, and where they read names its name's at each target, -1 where not among them; found
 * once an Option and target.
 */
export const optionPlaces = remembered((value: OptionLifeCorrectionFit) => remembered((option: Option) =>
  remembered((target: number): readonly number[] =>
    [value.kinds!.indexOf(option.kind), ...value.options ? [value.options.indexOf(option.name(target))] : []])));

/** A worker can reuse the reader while the frozen damage models live, including on Replay; its first `shared` features the state's. */
const damageReader = remembered((model: LifeTrees) => remembered((shared: number) =>
  moveTrees([model.dealt, model.taken], shared)));

/** `sources` with what is dealt and taken from `source` (`TermSources`); made once a pair. */
const measuredFrom = remembered((sources: TermSources) =>
  remembered((source: Source): TermSources => Object.freeze({ ...sources, dealt: source, taken: () => source })));
