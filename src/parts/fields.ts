/** A value a field may take, as text, and its name on the page. */
type Option<V extends string> = readonly [value: V, name: string];

import type { PartLookup } from "./lookup.ts";

interface Field<C> {
  /** Its key in the config. */
  readonly key: string;
  readonly label: string;
  /** Its value in `config`, as text. */
  read(config: C): string;
  /** `config` with `text` for its value, among `parts`; null for text this field does not take. */
  write(config: C, text: string, parts: PartLookup): C | null;
  /**
   * What is wrong with its value in `config` on its own, a sentence a fault says after its key
   * (`treeValidation`); null where nothing is. What relates it to another setting is its part's
   * to say (`Part.faults`).
   */
  fault(config: C, parts: PartLookup): string | null;
}

/** A setting chosen from a list, which may be of the parts registered (`parts`). */
interface ChoiceField<C> extends Field<C> {
  readonly kind: "choice";
  options(parts: PartLookup): readonly Option<string>[];
}

/** A number from `least` to `most`, offered at `step`. */
interface NumberField<C> extends Field<C> {
  readonly kind: "number";
  readonly least: number;
  readonly most: number;
  readonly step: number;
  readonly unit: string;
}

/**
 * **A setting a person may change** on a part's config (`Edited.fields`): a player's field, never an
 * experiment's `tuning`. The mind editor shows it (`src/app/browser/ui/mind-editor.ts`), and a
 * tree's validation reads its check (`fault`).
 */
export type PartField<C> = ChoiceField<C> | NumberField<C> | (Field<C> & { readonly kind: "text" })
  | (Field<C> & { readonly kind: "json"; readonly editor?: string });

/**
 * **What the mind editor shows of a kind of part** (`Part`) beside its label and its slots: the
 * settings a person may change, and whether it is offered for a new selection.
 */
export interface Edited<C> {
  readonly fields: readonly PartField<C>[];
  /** False: omitted from new selections; existing configurations remain visible. */
  readonly offered?: false;
}

/** Whether a part is offered for a new selection. */
export const partOffered = (part: { readonly offered?: false }): boolean => part.offered !== false;

/**
 * **What a number setting may hold** where that is more than its editor offers: a test of the
 * value, and what it asks, as a fault says it.
 */
export interface Holds {
  test(value: number): boolean;
  readonly says: string;
}

/** A number more than none: a time, a rate or a count that cannot be zero. */
export const MORE_THAN_NONE: Holds = Object.freeze({
  test: (value: number) => Number.isFinite(value) && value > 0,
  says: "a finite number, more than none",
});

/** A number that is not negative. */
export const NOT_NEGATIVE: Holds = Object.freeze({
  test: (value: number) => Number.isFinite(value) && value >= 0,
  says: "a finite number, not negative",
});

/** A whole number, not negative: a count. */
export const COUNT: Holds = Object.freeze({
  test: (value: number) => Number.isSafeInteger(value) && value >= 0,
  says: "a whole number, not negative",
});

/** A whole number more than none. */
export const WHOLE: Holds = Object.freeze({
  test: (value: number) => Number.isSafeInteger(value) && value > 0,
  says: "a whole number, more than none",
});

/** A structured setting whose implementation validates its meaning; unknown editors use JSON. Its part checks it (`Part.faults`). */
export function json<C, K extends keyof C & string>(key: K, label: string, editor?: string): PartField<C> {
  return {
    kind: "json", key, label, ...(editor ? { editor } : {}), read: config => JSON.stringify(config[key] ?? null),
    write(config, text) {
      let value: unknown;
      try {
        value = JSON.parse(text);
      } catch {
        return null;
      }
      return { ...config, [key]: value };
    },
    fault: () => null,
  };
}

/** How a choice is read beside its options: the value an absent key means, and whether its options are all it may hold. */
interface ChoiceOptions {
  /** The value an absent key means: shown where it is absent, written as absent. None: the key is needed. */
  readonly preset?: string;
  /**
   * False where its options are not all a config may hold (a gait its config names besides the
   * stock ones): what it names is then its part's to check (`Part.faults`).
   */
  readonly checks?: false;
}

/** The string-valued field `key` of a config, from `options`. */
export function choice<C, K extends keyof C & string>(
  key: K,
  label: string,
  options: (parts: PartLookup) => readonly Option<C[K] & string>[],
  { preset, checks }: ChoiceOptions = {},
): ChoiceField<C> {
  const offered = (parts: PartLookup, text: unknown) => options(parts).some(([value]) => value === text);
  return {
    kind: "choice", key, label, options,
    read: (config) => String(config[key] ?? preset),
    write: (config, text, parts) => {
      if (!offered(parts, text)) return null;
      if (text !== preset) return { ...config, [key]: text };
      const { [key]: _, ...rest } = config;
      return rest as C;
    },
    fault: (config, parts) => {
      const value: unknown = config[key];
      if (checks === false || value === undefined && preset !== undefined || offered(parts, value)) return null;
      return `one of ${options(parts).map(([value]) => value).join(", ")}`;
    },
  };
}

/** The string-valued field `key` of a config that may leave it out, from `options`, or `none`, named as given, where it does. */
export function optionalChoice<C, K extends keyof C & string>(
  key: K,
  label: string,
  none: string,
  options: (parts: PartLookup) => readonly Option<NonNullable<C[K]> & string>[],
  { checks }: Pick<ChoiceOptions, "checks"> = {},
): ChoiceField<C> {
  const offered = (parts: PartLookup, text: unknown) => options(parts).some(([value]) => value === text);
  return {
    kind: "choice", key, label, options: (parts) => [["", none], ...options(parts)],
    read: (config) => config[key] === undefined ? "" : String(config[key]),
    write: (config, text, parts) => {
      if (text !== "") return offered(parts, text) ? { ...config, [key]: text } : null;
      const { [key]: _, ...rest } = config;
      return rest as C;
    },
    fault: (config, parts) => {
      const value: unknown = config[key];
      if (checks === false || value === undefined || offered(parts, value)) return null;
      return `${options(parts).map(([value]) => value).join(", ")} or none`;
    },
  };
}

/** How a number setting is offered and read: its range, step and unit, the value an absent key means, and what it may hold. */
interface NumberOptions {
  readonly least: number;
  readonly most: number;
  readonly step: number;
  readonly unit: string;
  /** The value an absent key means: shown where it is absent, written as absent. None: the key is needed. */
  readonly preset?: number;
  /** What a config may hold (`Holds`); none said, what the editor offers, from `least` to `most`. */
  readonly holds?: Holds;
}

/** What a number setting offered from `least` to `most` holds where it says nothing more (`NumberOptions.holds`). */
const offeredRange = ({ least, most, unit }: NumberOptions): Holds => ({
  test: (value) => Number.isFinite(value) && value >= least && value <= most,
  says: `a number from ${least} to ${most}${unit ? ` ${unit}` : ""}`,
});

/**
 * The numeric field `key` of a config, from `least` to `most`; given `preset`, the value an absent
 * key means, shown where it is absent and written as absent, so a config at it equals one without it.
 */
export function number<C, K extends keyof C & string>(key: K, label: string, given: NumberOptions): NumberField<C> {
  const { least, most, step, unit, preset } = given;
  const holds = given.holds ?? offeredRange(given);
  return {
    kind: "number", key, label, least, most, step, unit,
    read: (config) => String(config[key] ?? preset),
    write: (config, text) => {
      const value = text.trim() === "" ? NaN : Number(text);
      if (!(Number.isFinite(value) && value >= least && value <= most)) return null;
      if (value !== preset) return { ...config, [key]: value };
      const { [key]: _, ...rest } = config;
      return rest as C;
    },
    fault: (config) => {
      const value: unknown = config[key];
      if (value === undefined && preset !== undefined) return null;
      return typeof value === "number" && holds.test(value) ? null : holds.says;
    },
  };
}

/**
 * The rate field `key` of a config, Hz, shown and written as the time between, s, from `least`
 * to `most`, offered at `step`, shown to three figures (60 Hz as 0.0167 s). Absent, it shows empty;
 * empty text is refused, as a number field refuses it, so a typo the browser cannot read changes nothing.
 * What the rate may hold, Hz, is `holds`; an absent rate is the part's to read.
 */
export function period<C, K extends keyof C & string>(
  key: K,
  label: string,
  given: Omit<NumberOptions, "unit" | "preset">,
): NumberField<C> {
  const { least, most, step } = given;
  const holds = given.holds ?? offeredRange({ ...given, least: 1 / most, most: 1 / least, unit: "Hz" });
  return {
    kind: "number", key, label, least, most, step, unit: "s",
    read: (config) => config[key] === undefined ? "" : String(Number((1 / Number(config[key])).toPrecision(3))),
    write: (config, text) => {
      const value = text.trim() === "" ? NaN : Number(text);
      return Number.isFinite(value) && value >= least && value <= most ? { ...config, [key]: 1 / value } : null;
    },
    fault: (config) => {
      const value: unknown = config[key];
      if (value === undefined) return null;
      return typeof value === "number" && holds.test(value) ? null : holds.says;
    },
  };
}
