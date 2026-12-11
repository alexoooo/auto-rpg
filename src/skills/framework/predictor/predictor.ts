/**
 * **A skill's predictor**: what a skill is expected to bring from a start, as a few weights fitted
 * offline to its drill's trials (`research/skills/predictors.mjs`), not the trials. One predictor
 * a skill, fitted over every body, limb and setting its trials were played at: where the start
 * is, how both bodies stand and the phase, the numbers of the body striking and the body struck,
 * and the Mind's settings are its inputs (`Inputs`), so a body, a posture or a setting no trial
 * began at is read along them rather than not at all, and nothing is found by a body's name.
 *
 * Each outcome (`QUANTITIES`) is a sum of weighed columns (`Predictor.columns`), each a product of
 * factors: a number of the start or its bodies, or one level of a category (`phase=clear`). Its
 * shape in the range is today's written form's, a quadratic, read in the range over the striker's
 * stature (`rho`) so a taller body reaches farther; straight in the start's velocity and in each
 * number; each category level moving it, and its slope and bend in the range.
 */
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { carriedNumbers, struckNumbers } from "../profile/numbers.ts";
import type { MeasuredBody } from "../profile/measured-body.ts";
import type { Settings } from "../profile/lookup.ts";

/** What a predictor answers of a start, each a trial's outcome (`Trial`), the exit's by its name (`Exit`). */
export const QUANTITIES = Object.freeze([
  "done", "dealt", "taken", "seconds", "recovers", "down",
  "exit.range", "exit.stays", "exit.moved", "exit.own", "exit.striking",
] as const);
export type Quantity = typeof QUANTITIES[number];

/** The prefix of an end's share (`Trial.end`): `ends.<posture>`, where its trials came to rest not done. */
export const END = "ends.";

/** The tables of acts a predictor is of: strikes, a body's ways up off the ground (`edges`) and its steps. */
export type ActTable = "strikes" | "edges" | "steps";

/**
 * **A skill's predictor, as its asset holds it.** The skill and the limbs its trials were thrown
 * with (none for a skill thrown with none); the bodies that threw it and those struck, as numbers;
 * the settings it was played at (`Settings`); the pairs of postures its trials began at, with how
 * many began at each; the span of its starts (`rho`, the range over the striker's stature, and
 * their velocity closing and across, each least and most; and their mean velocity); its columns, and each outcome's weight
 * on each, by the outcome's name (`QUANTITIES`, and each end's share, `END`); and how many trials
 * it was fitted to.
 */
export interface Predictor {
  readonly skill: string;
  readonly table: ActTable;
  readonly limbs: readonly string[];
  readonly bodies: readonly MeasuredBody[];
  readonly struck: readonly MeasuredBody[];
  readonly settings: readonly Settings[];
  readonly postures: readonly (readonly [string, string, number])[];
  readonly span: {
    readonly rho: readonly [number, number];
    readonly closing: readonly [number, number];
    readonly across: readonly [number, number];
    readonly mean: readonly [number, number];
  };
  readonly columns: readonly string[];
  readonly weights: Readonly<Record<string, readonly number[]>>;
  readonly trials: number;
}

/**
 * **A table of predictors**, as an asset holds one (`research/skills/predictors.mjs`): where they
 * were fitted from (the banks whose forks: each its matchup, the bank's commit and the game its
 * forks were on; and the skills no bank forked, kept as fitted before, with where that was), and
 * each skill's.
 */
export interface Predictors {
  readonly from: { readonly commit?: string; readonly date?: string;
    readonly banks: readonly { readonly matchup: string; readonly bank: string; readonly game: string | null }[];
    readonly kept?: { readonly skills: readonly string[]; readonly from: unknown } };
  readonly predictors: readonly Predictor[];
}

/** The numbers of a start's bodies and settings a predictor reads (`Inputs.numbers`), by name. */
export const NUMBERS = Object.freeze([
  "stature", "mass", "held.mass", "held.reach",
  "struck.stature", "struck.mass", "struck.held.mass", "struck.held.reach",
  "period", "reaction", "delay",
] as const);

/**
 * The numbers of the start itself that vary through a reading, in the order a collapsed form holds
 * them (`Form`): none, `rho`, `rho2`, closing, across.
 */
export const VARYING = Object.freeze(["", "rho", "rho2", "closing", "across"] as const);

/**
 * The categories a start is read in, besides its numbers: the phase, how the two stand, the limb,
 * and which of the striker's limbs hold anything (`holdsOf`).
 */
export const CATEGORIES = Object.freeze(["phase", "own", "target", "limb", "holds"] as const);
export type Category = typeof CATEGORIES[number];

/**
 * **What a predictor is asked at, besides where the start is**: the body striking and the body
 * struck (null with none) and what each holds, the settings, and the categories but the phase
 * (`CATEGORIES`): how the two stand, the limb (none for a skill of none) and which limbs hold.
 */
export interface Inputs {
  readonly numbers: Readonly<Record<typeof NUMBERS[number], number>>;
  readonly own: string;
  readonly target: string;
  readonly limb: string | null;
  readonly holds: string;
}

/**
 * **Which limbs of a body carrying `carried` carry anything**, as a category's level: their names in
 * order, joined by `+`; `none` with none. A straight line in what is carried reads an empty hand as a
 * light item, which a way up is not.
 */
export const holdsOf = (carried: MeasuredBody["held"] | undefined): string => Object.keys(carried ?? {}).sort().join("+") || "none";

/** What a body holds as a predictor reads it: the mass of all it holds, kg, and the farthest any item reaches, m. */
export function carriedOf(carried: MeasuredBody["held"] | undefined): { readonly mass: number; readonly reach: number } {
  let mass = 0;
  let reach = 0;
  for (const item of Object.values(carried ?? {})) {
    mass += item.mass;
    reach = Math.max(reach, item.reach);
  }
  return { mass, reach };
}

/**
 * **The numbers a predictor reads** (`NUMBERS`) of a striker, a body struck (null with none) and
 * the settings, a delay in steps read in seconds at the world's rate.
 */
export function numbersOf(striker: MeasuredBody, struck: MeasuredBody | null, settings: Settings): Inputs["numbers"] {
  const own = carriedOf(striker.held);
  const its = carriedOf(struck?.held);
  return { stature: striker.stature, mass: striker.mass, "held.mass": own.mass, "held.reach": own.reach,
    "struck.stature": struck?.stature ?? 0, "struck.mass": struck?.mass ?? 0, "struck.held.mass": its.mass, "struck.held.reach": its.reach,
    period: 1 / (settings.rate ?? settings.hz), reaction: settings.reaction ?? 0, delay: (settings.delay ?? 0) / settings.hz };
}

/** **A body of `spec` as numbers a predictor reads** (`MeasuredBody`): its stature and mass as a trial writes them, and what it holds. */
export function bodyOf(spec: BodySpec): MeasuredBody {
  const { stature, mass } = struckNumbers(spec);
  const carried = carriedNumbers(spec);
  return carried ? { stature, mass, held: carried } : { stature, mass };
}

/**
 * **Whether a trial of `predictor`'s skill began with its striker in posture `own`.** A predictor
 * answers for any posture it is asked. For a posture no trial began in, it gives the answer of
 * the postures its trials did begin in. A caller that must not take that answer asks this first.
 */
export const begunIn = (predictor: Predictor, own: string): boolean => predictor.postures.some(([began]) => began === own);

/** One factor of a column: a varying number of the start (`VARYING`), a number of the inputs (`NUMBERS`), or a category's level. */
type Factor =
  | { readonly kind: "varying"; readonly at: number }
  | { readonly kind: "number"; readonly name: typeof NUMBERS[number] }
  | { readonly kind: "level"; readonly category: Category; readonly level: string };

/** **One factor of a column, by its name** (`Factor`); null where it names none a reading knows. */
export function factorOf(name: string): Factor | null {
  const varying = VARYING.indexOf(name as typeof VARYING[number]);
  if (varying > 0) return { kind: "varying", at: varying };
  if ((NUMBERS as readonly string[]).includes(name)) return { kind: "number", name: name as typeof NUMBERS[number] };
  const equals = name.indexOf("=");
  const category = name.slice(0, equals) as Category;
  return equals > 0 && CATEGORIES.includes(category) ? { kind: "level", category, level: name.slice(equals + 1) } : null;
}

/**
 * **A column's factors**, its name split at its spaces (`factorOf`); none for the constant. A
 * column of an unknown factor is refused where its asset is read (`validPredictors`).
 */
export function factorsOf(column: string): readonly Factor[] {
  return column === "" ? [] : column.split(" ").map((name) => {
    const factor = factorOf(name);
    if (!factor) throw new Error(`a predictor's column names no factor "${name}"`);
    return factor;
  });
}

/**
 * **A predictor's outcomes as a few numbers of the start**, its inputs and phase given: each
 * outcome's weights on the varying numbers (`VARYING`: none, `rho`, `rho2`, closing, across).
 */
export type Form = ReadonlyMap<string, Float64Array>;

/** **The value of `form`'s outcome `weights` at a start**, its range over the striker's stature `rho`. */
export const formAt = (weights: Float64Array, rho: number, closing: number, across: number): number =>
  weights[0]! + weights[1]! * rho + weights[2]! * rho * rho + weights[3]! * closing + weights[4]! * across;

/** **`predictor`'s outcomes collapsed at `inputs` and `phase`** (`Form`): every column but the varying numbers read once. */
export function formOf(predictor: Predictor, inputs: Inputs, phase: string): Form {
  const levels: Readonly<Record<Category, string | null>> = {
    phase,
    own: inputs.own,
    target: inputs.target,
    limb: inputs.limb,
    holds: inputs.holds,
  };
  const columns = predictor.columns.map((column) => {
    let value = 1;
    let at = 0;
    for (const factor of factorsOf(column)) {
      if (factor.kind === "varying") at = factor.at;
      else if (factor.kind === "number") value *= inputs.numbers[factor.name];
      else value *= levels[factor.category] === factor.level ? 1 : 0;
    }
    return { value, at };
  });
  return new Map(Object.entries(predictor.weights).map(([name, weights]) => {
    const form = new Float64Array(VARYING.length);
    columns.forEach(({ value, at }, k) => { form[at]! += weights[k]! * value; });
    return [name, form];
  }));
}

const finite = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const texts = (x: unknown): boolean => Array.isArray(x) && x.every((one) => typeof one === "string");
const body = (x: unknown): boolean => {
  const b = x as MeasuredBody | null;
  return !!b && finite(b.stature) && finite(b.mass);
};
/**
 * Whether `x` is the postures a predictor's trials began at (`Predictor.postures`): at least one
 * entry, each the striker's posture, the target's, and how many trials began so.
 */
const begun = (x: unknown): boolean => Array.isArray(x) && x.length > 0 && x.every((one: unknown) => {
  if (!Array.isArray(one)) return false;
  const [own, target, count, ...more] = one as readonly unknown[];
  return typeof own === "string" && typeof target === "string" && finite(count) && more.length === 0;
});

/**
 * Whether `value` is a table's predictors (`Predictors.predictors`), each of whose columns names
 * factors a reading knows, whose weights are one a column, and whose trials began at one pair of
 * postures or more (`begunIn` reads them).
 */
export function validPredictors(value: unknown): value is readonly Predictor[] {
  return Array.isArray(value) && value.every((p: Predictor) => !!p && typeof p.skill === "string"
    && (p.table === "strikes" || p.table === "edges" || p.table === "steps") && texts(p.limbs) && texts(p.columns)
    && Array.isArray(p.bodies) && p.bodies.every(body) && Array.isArray(p.struck) && p.struck.every(body) && Array.isArray(p.settings)
    && begun(p.postures) && !!p.span
    && [p.span.rho, p.span.closing, p.span.across, p.span.mean]
      .every((pair) => Array.isArray(pair) && pair.length === 2 && pair.every(finite))
    && p.columns.every((column: string) => column === "" || column.split(" ").every((name: string) => factorOf(name) !== null))
    && !!p.weights && Object.values(p.weights).every((w) => Array.isArray(w) && w.length === p.columns.length && w.every(finite)));
}
