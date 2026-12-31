/**
 * **The strikes** (`STRIKES`): every blow the game has, each a folder with its definition (`strike`) and a line here. What
 * names strikes elsewhere is read from this list: the executors (`STRIKE_PARTS`), the data (`STRIKE_DATA`), a mind's Options
 * of them (`STRIKE_OPTIONS`), the drills and the table's cells.
 */
import type { DataLoaders } from "../../core/data/store.ts";
import type { ExecutorPart } from "../framework/executor-part.ts";
import { BITE } from "./bite/index.ts";
import { CLUB_SWING } from "./club-swing/index.ts";
import { STRIKE_PREDICTORS_DATA } from "./data/registration.ts";
import { LOW_KICK } from "./low-kick/index.ts";
import type { Strike } from "./shared/strike.ts";
import { STRAIGHT_PUNCH } from "./straight-punch/index.ts";
import { SWORD } from "./sword/index.ts";
import { SWORD_THRUST } from "./sword-thrust/index.ts";

/** Every strike, in the order a picker offers them. */
const LIST = [STRAIGHT_PUNCH, CLUB_SWING, SWORD_THRUST, SWORD, LOW_KICK, BITE] as const;

/** One of the strikes listed. */
type Listed = (typeof LIST)[number];

/** The names of the throws of a strike `S`. */
type ThrowOf<S> = S extends { readonly throws: infer T } ? keyof T & string : never;

/** **The name of each way a strike is thrown** (`Strike.throws`). */
export type ThrowName = ThrowOf<Listed>;

/** **The strikes**, in the order a picker offers them. */
export const STRIKES: readonly Strike[] = Object.freeze([...LIST]);

/** Each strike's part by its kind. */
type StrikeParts = { readonly [S in Listed as S["part"]["defaults"]["kind"]]: S["part"] };

/** **Each strike's part, by its kind** (`ExecutorPart`). */
export const STRIKE_PARTS =
  Object.fromEntries(STRIKES.map(({ part }): [string, ExecutorPart] => [part.defaults.kind, part])) as StrikeParts;

/** **The strikes' data**: each one's records, and what each was measured to bring. */
export const STRIKE_DATA: DataLoaders = Object.freeze(Object.assign({}, ...STRIKES.map(({ data }) => data), STRIKE_PREDICTORS_DATA));
