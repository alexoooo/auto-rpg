/**
 * **A strike, said whole** (`strike`): the part that carries it out (its kind, what it strikes with, its movement), its records,
 * and each way a mind may throw it (`StrikeThrow`). Every list that names strikes is read from the one list of these
 * (`STRIKES`, `src/skills/strikes/index.ts`): the executors, their data, a mind's Options, the drills and the table's cells.
 */
import type { DataLoaders } from "../../../core/data/store.ts";
import type { ConfigFor } from "../../../parts/lookup.ts";
import type { Region } from "../../framework/action.ts";
import type { ExecutorPart } from "../../framework/executor-part.ts";
import type { VariedConfig } from "../../framework/variations.ts";
import type { LimbRole } from "./strike-limbs.ts";

/**
 * **What a strike's figure reads of its hit** beside its value: a fist's speed over its last run in (`fist`), a foot's (`foot`),
 * a held blow's energy (`energy`), a point's closing speed (`point`), a bite's teeth's closing speed (`teeth`).
 */
export type HitFigure = "fist" | "foot" | "energy" | "point" | "teeth";

/** **How a throw is drilled**: its cell of the table. */
interface StrikeDrill {
  /** The cell's name. */
  readonly cell: string;
  /** The rungs of the Strike drill the cell reads. */
  readonly rungs: readonly string[];
  readonly hit: HitFigure;
  /** Whether it is read on empty hands alone, what the hands hold being nothing to it (a foot's). */
  readonly emptyHanded?: true;
}

/** **One way a mind may throw a strike of config `C`**: what its Option of it is made from, before a person changes it. */
export interface StrikeThrow<C = VariedConfig> {
  readonly label: string;
  /** The settings it is thrown with, its variation among them; none, each variation its body has that no other throw names. */
  readonly runs?: Omit<C, "kind" | "tuning">;
  readonly limbs: LimbRole;
  /** Where it is aimed, in order. */
  readonly regions: readonly Region[];
  readonly aim: ConfigFor<"aim">;
  readonly drill?: StrikeDrill;
  /** The drill opponent that throws it on a rhythm (`drill-<name>`), for a guard to be read against; none where absent. */
  readonly opponent?: string;
}

/** **A strike's definition**, its config `C` and the names of its throws `T`. */
export interface Strike<C extends VariedConfig = VariedConfig, T extends string = string> {
  readonly part: ExecutorPart<C>;
  /** Each variation's records, by its name (`<kind>/<variation>`). */
  readonly data: DataLoaders;
  /** Whether `settings` are a record's, whole and valid: what writes one asks. */
  readonly whole: (settings: object) => boolean;
  /** Each way it is thrown, by the name its Option goes by (`strike-<name>`), in the order a picker offers them. */
  readonly throws: Readonly<Record<T, StrikeThrow<C>>>;
}

/** `one` as a strike's definition, its kind and its throws' names kept in its type. */
export const strike = <C extends VariedConfig, T extends string>(one: Strike<C, T>): Strike<C, T> => Object.freeze(one);
