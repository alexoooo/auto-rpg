/**
 * **What each part of a fighter is worth**: a fighter's
 * strength as the sum of its parts' worth, fitted to every bout of the record's fighters at once,
 * and its compute as the product of its parts' costs. A part is a skill it holds, the kind of its
 * Mind, a setting of that Mind set otherwise than the body's default, its body, its loadout, a
 * front foot, physique or attribute it sets. Every bout tells of every part either side holds, so a part's worth
 * is read from all the fighters that held it, not from one configuration's own bouts.
 *
 * Strength: P(a beats b) = 1 / (1 + 10^((s_b - s_a) / 400)), s the sum of the parts' worth in
 * Elo, fitted by Newton's method with a weak prior (`PRIOR`) of no worth, a draw half a win. A
 * part's error is read from the fit's curvature (its Laplace approximation). Compute: log compute a
 * line in the parts, by least squares with a lighter prior (`COST_PRIOR`), each part's cost a factor.
 */
import type { BodyModel } from "../../core/bodies/models.ts";
import type { Loadout } from "../../core/bodies/items/carried.ts";
import { linearWork, solveLinearTo } from "../../core/math/flat.ts";
import { defaultMind } from "../catalog.ts";
import { canonicalText, mindOf, sealedRefusal, type Configuration, type HubEvent } from "./facts.ts";
import { changedSettings, computeOf, fittedPool, leavesOf, optionsApart } from "./ratings.ts";

/** Elo a unit of log-odds. */
const ELO = 400 / Math.LN10;
/**
 * The prior's weight on each part's worth, in log-odds: a part no fighter tells apart stays near
 * nothing rather than taking any value.
 */
const PRIOR = 1;
/**
 * The prior's weight on each part's cost, in log compute: compute is read to a few per cent, a
 * bout's outcome is one of three, so it is the lighter by as much.
 */
const COST_PRIOR = 0.01;

/**
 * The settings of `c`'s Mind set otherwise than its body's default Mind, each a part, an Option's among them
 * (`optionsApart`); none where its Mind is of another kind.
 */
function settingsOf(c: Configuration): string[] {
  const loadout = { left: c.loadout[0], right: c.loadout[1] } as Loadout;
  const mind = mindOf(c);
  const base = defaultMind(c.body as BodyModel, loadout);
  if (!mind || mind.kind !== base.kind) return [];
  const own = optionsApart(mind);
  const to = leavesOf(own);
  return changedSettings(optionsApart(base), own).map((path) => `setting: ${path} ${to.has(path) ? canonicalText(to.get(path)) : "none"}`);
}

/** The parts of configuration `c`, each a name: `kind: what`. */
export function partsOf(c: Configuration): string[] {
  return [
    `body: ${c.body}`, `holding: ${c.loadout.join(" and ")}`, ...c.front ? [`front foot: ${c.front}`] : [],
    ...Object.entries(c.physique).map(([key, value]) => `physique: ${key} ${value}`),
    ...Object.entries(c.attributes).map(([key, value]) => `attribute: ${key} ${value}`),
    `mind: ${mindOf(c)?.kind ?? String(c.mind)}`, ...settingsOf(c), ...c.skills.map((skill) => `skill: ${skill}`),
  ];
}

/** A part's worth and cost, as fitted. */
export interface PartValue {
  readonly part: string;
  /** How many of the fitted fighters hold it. */
  readonly held: number;
  /** Its worth in Elo, and the standard error of it. */
  readonly worth: number;
  readonly worthError: number;
  /** Its compute as a factor (1, none), and the standard error of its log; null where no fighter holding it has compute read. */
  readonly cost: number | null;
  readonly costError: number | null;
}

/** `A` (n by n, rows end to end) solved against each unit vector: the diagonal of its inverse. */
function inverseDiagonal(A: Float64Array, n: number): number[] {
  const work = linearWork(n);
  const unit = new Float64Array(n);
  const x = new Float64Array(n);
  return Array.from({ length: n }, (_, k) => {
    unit.fill(0);
    unit[k] = 1;
    solveLinearTo(work, A, unit, n, x);
    return x[k]!;
  });
}

/** A pairing's games as the parts its two fighters differ in (`[part, +1 | -1]`), its wins, a draw half of one, and its games. */
interface Pairing {
  readonly differ: readonly (readonly [number, number])[];
  readonly wins: number;
  readonly total: number;
}

/** Each part's worth, log-odds, and its variance: Newton's method on the pairings' likelihood with the prior. */
function fitWorth(pairings: readonly Pairing[], n: number): { worth: Float64Array; variance: number[] } {
  const worth = new Float64Array(n);
  const curvature = new Float64Array(n * n);
  const slope = new Float64Array(n);
  const step = new Float64Array(n);
  const work = linearWork(n);
  const read = () => {
    curvature.fill(0);
    for (let k = 0; k < n; k++) {
      curvature[k * n + k] = PRIOR;
      slope[k] = -PRIOR * worth[k]!;
    }
    for (const { differ, wins, total } of pairings) {
      const p = 1 / (1 + Math.exp(-differ.reduce((sum, [k, v]) => sum + v * worth[k]!, 0)));
      const weight = total * p * (1 - p);
      for (const [k, v] of differ) {
        slope[k] += v * (wins - total * p);
        for (const [l, u] of differ) curvature[k * n + l] += weight * v * u;
      }
    }
  };
  for (let iteration = 0; iteration < 50; iteration++) {
    read();
    solveLinearTo(work, curvature, slope, n, step);
    let most = 0;
    for (let k = 0; k < n; k++) {
      worth[k] += step[k]!;
      most = Math.max(most, Math.abs(step[k]!));
    }
    if (most < 1e-9) break;
  }
  read();
  return { worth, variance: inverseDiagonal(curvature, n) };
}

/**
 * Each part's cost, log compute, and its variance, `rows` each fighter's parts with its log compute:
 * least squares with a constant free of the prior; null with fewer than two fighters read.
 */
function fitCost(
  rows: readonly { parts: readonly number[]; target: number }[], n: number,
): { cost: Float64Array; variance: number[] } | null {
  if (rows.length < 2) return null;
  const m = n + 1;
  const normal = new Float64Array(m * m);
  const right = new Float64Array(m);
  const cost = new Float64Array(m);
  for (let k = 0; k < n; k++) normal[k * m + k] = COST_PRIOR;
  for (const { parts, target } of rows) {
    const row = [...parts, n];
    for (const k of row) {
      right[k] += target;
      for (const l of row) normal[k * m + l] += 1;
    }
  }
  solveLinearTo(linearWork(m), normal, right, m, cost);
  let residual = 0;
  for (const { parts, target } of rows) residual += (target - [...parts, n].reduce((sum, k) => sum + cost[k]!, 0)) ** 2;
  const spread = residual / Math.max(1, rows.length - 1);
  return { cost, variance: inverseDiagonal(normal, m).map((v) => v * spread) };
}

/**
 * **Each part's worth and cost, fitted to the record's fitted fighters and their bouts**
 * (`fittedPool`), the parts no two fighters differ in left out (no bout tells them), the largest
 * worth first. A fighter whose parts nobody sees (`sealedRefusal`) is left out: it would read as one that lacks each of them.
 */
export function partValuesOf(events: readonly HubEvent[]): PartValue[] {
  const { fighters: fitted, games } = fittedPool(events);
  const fighters = new Map([...fitted].filter(([, c]) => !sealedRefusal(c)));
  const held = new Map<string, string[]>([...fighters].map(([id, c]) => [id, partsOf(c)]));
  const count = new Map<string, number>();
  for (const parts of held.values()) {
    for (const part of parts) count.set(part, (count.get(part) ?? 0) + 1);
  }
  const names = [...count.keys()].filter((part) => count.get(part)! < fighters.size).sort();
  if (names.length === 0) return [];
  const index = new Map(names.map((part, k) => [part, k]));
  const rowOf = (id: string) => held.get(id)!.flatMap((part) => index.has(part) ? [index.get(part)!] : []);

  const pairings = games.filter((game) => held.has(game.a) && held.has(game.b)).map((game): Pairing => {
    const differ = new Map<number, number>();
    for (const k of rowOf(game.a)) differ.set(k, (differ.get(k) ?? 0) + 1);
    for (const k of rowOf(game.b)) differ.set(k, (differ.get(k) ?? 0) - 1);
    const total = game.won + game.drawn + game.lost;
    return { differ: [...differ].filter(([, v]) => v !== 0), wins: game.won + game.drawn / 2, total };
  });
  const strength = fitWorth(pairings, names.length);

  const compute = computeOf(events);
  const read = [...fighters.keys()].filter((id) => compute.has(id) && compute.get(id)! > 0);
  const costs = fitCost(read.map((id) => ({ parts: rowOf(id), target: Math.log(compute.get(id)!) })), names.length);
  const costed = new Set(read.flatMap(rowOf));
  return names.map((part, k) => {
    const cost = costs && costed.has(k) ? costs : null;
    return {
      part, held: count.get(part)!,
      worth: Math.round(strength.worth[k]! * ELO), worthError: Math.round(Math.sqrt(strength.variance[k]!) * ELO),
      cost: cost ? Math.round(Math.exp(cost.cost[k]!) * 100) / 100 : null,
      costError: cost ? Math.round(Math.sqrt(cost.variance[k]!) * 100) / 100 : null,
    };
  }).sort((a, b) => b.worth - a.worth);
}
