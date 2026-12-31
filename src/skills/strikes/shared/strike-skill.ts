/**
 * **A strike as a part** (`strikeSkill`). A strike whose settings are its body's record says what
 * is its own: its kind, its picture, its variations and their records, its settings, what it
 * needs of a body and what it strikes with. What every such strike's part repeats is written here
 * once: its role, its keys, its fit, its faults, the data it reads and its place among the skills.
 */
import { SUPPORT_REFERENCE } from "../../../control/support-reference.ts";
import type { Mechanism } from "../../../combat/rulebook.ts";
import type { BodySpec, ItemType } from "../../../core/bodies/spec/body.ts";
import type { DataKey } from "../../../core/data/store.ts";
import type { ExecutorPart } from "../../framework/executor-part.ts";
import type { PartField } from "../../../parts/fields.ts";
import type { KeysOf } from "../../../parts/parts.ts";
import type { Tuned } from "../../framework/records.ts";
import { executorOf, makersOf, varied, variationReads, variationRecordFault, type ExecutorVariations, type Fits, type RecordedVariation,
  type Varied, type Variations } from "../../framework/variations.ts";

/**
 * **A family's settings**: every key a tuning may name (of any of its kinds, where `S` is several), whether some are valid and whether they
 * are whole, and what of them a body has no joint to push.
 */
export interface StrikeSettings<S> {
  readonly keys: readonly (S extends unknown ? keyof S & string : never)[];
  validPart(settings: Partial<S>): boolean;
  valid(settings: Partial<S>): settings is S;
  channelFault(spec: BodySpec, settings: Partial<S>): string | null;
  /** `settings`, the right hand's, as the left hand throws them. */
  mirrored(settings: S): S;
}

/**
 * **A strike's config**: its kind, its variation, and a research `tuning` over its body's record
 * (all of its settings where the body has none), which a link does not carry. The tuning may name
 * the network that steers it (`Tuned`).
 */
export interface StrikeConfig<K extends string, S> extends Varied, Tuned<S> {
  readonly kind: K;
}

/** What a strike's part makes of one of its variations: its executor's maker, of its config `C`. */
export type StrikeMaker<K extends string, S, C = StrikeConfig<K, S>> = ExecutorVariations<C>[string];

/** **What a strike says of itself** (`strikeSkill`), its config `C` with any setting of its own (`fields`). */
export interface Strike<K extends string, S, C extends StrikeConfig<K, S> = StrikeConfig<K, S>> {
  /** Its kind, which is its skill's name. */
  readonly kind: K;
  /** What a person reads it as. Its refusals name it in lower case. */
  readonly label: string;
  /** Its picture (`Part.icon`). */
  readonly icon: string;
  /** Its variations by name, each its maker and the records it reads (`RecordedVariation`). */
  readonly variations: Variations<RecordedVariation<StrikeMaker<K, S, C>>>;
  /** The data a config of it reads beside its variation's records; none where absent. */
  readonly reads?: (config: C) => readonly DataKey[];
  /** The settings of its own a person picks in the game, by key; none where absent. */
  readonly fields?: readonly PartField<C>[];
  /** Its settings: what a research tuning may name, and what makes one valid and whole. */
  readonly settings: StrikeSettings<S>;
  /** Whether a network may steer it. Where one may, a research tuning may name one (`network`). */
  readonly steered: boolean;
  /** What it needs of a body beside a record. Each is asked before the record is. */
  readonly fits: readonly Fits<C>[];
  /** The effectors it strikes with. */
  readonly effectors: readonly string[];
  /** What its blow meets a target with, as the rules read the contact (`ExecutorPart.meets`). */
  readonly meets: Mechanism;
  /** The type of item it is thrown with (`ExecutorPart.weapon`); absent, the body itself. */
  readonly weapon?: ItemType;
  /** Whether it strikes with `effector` of `spec`, as the body holds what it holds (`ExecutorPart.strikesWith`). */
  strikesWith(spec: BodySpec, config: C, effector: string): boolean;
}

/**
 * **`strike` as a part**: an executor among the strikes, thrown standing. A body runs the
 * variation its character has (`varied`). A body fits it that fits what the strike needs, then
 * has a record of that variation or a whole research tuning in its place (`variationRecordFault`),
 * then has every joint its tuning pushes. It reads its variation's records (`variationReads`)
 * and what it says a config reads beside them (`Strike.reads`).
 */
export function strikeSkill<K extends string, S, C extends StrikeConfig<K, S> = StrikeConfig<K, S>>(
  strike: Strike<K, S, C>,
): ExecutorPart<C> {
  const { kind, label, variations, settings } = strike;
  const named = label.toLowerCase();
  const fields = strike.fields ?? [];
  const records = variationReads(variations);
  const fits: readonly Fits<C>[] = [
    ...strike.fits,
    variationRecordFault(kind, named, variations, settings.valid),
    (spec, config) => config.tuning ? settings.channelFault(spec, config.tuning) : null,
  ];
  return {
    role: "executor", requires: [SUPPORT_REFERENCE], label, icon: strike.icon, defaults: { kind } as C,
    keys: { kind: true, variation: true, tuning: true, ...Object.fromEntries(fields.map(({ key }) => [key, true])) } as KeysOf<C>,
    tuning: strike.steered ? [...settings.keys, "network"] : settings.keys,
    fields, slots: [],
    ...varied({ skill: kind, label: named, variations: makersOf(variations), of: executorOf, fits }),
    faults: (config) => config.tuning === undefined || settings.validPart(config.tuning) ? [] : [`invalid ${named} tuning`],
    reads: (config) => [...records(config), ...strike.reads?.(config) ?? []],
    effectors: strike.effectors, aims: true, meets: strike.meets, ...(strike.weapon ? { weapon: strike.weapon } : {}),
    strikesWith: strike.strikesWith,
    asSkill: { group: "Strikes", ends: ["standing"] },
  };
}
