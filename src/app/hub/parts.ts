/**
 * **What each part of a fighter is worth** (the frontier plan's part-value model): a fighter's
 * strength as the sum of its parts' worth, fitted to every bout of the record's fighters at once,
 * and its compute as the product of its parts' costs. A part is a skill it holds, the kind of its
 * Mind, a setting of that Mind set otherwise than the body's default, its body, its loadout, a
 * physique or attribute it sets. Every bout tells of every part either side holds, so a part's worth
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
import { canonicalText, mindOf, type Configuration, type HubEvent } from "./facts.ts";
import { computeOf, fittedPool, leavesOf } from "./ratings.ts";

/** Elo a unit of log-odds. */
const ELO = 400 / Math.LN10;
/**
 * The prior's weight on each part's worth, in log-odds, and on its cost, in log compute: a part no
 * fighter tells apart stays near nothing rather than taking any value. Compute is read to a few per
 * cent, a bout's outcome is one of three, so the cost's prior is the lighter by as much.
 */
const PRIOR = 1, COST_PRIOR = 0.01;

/** The parts of configuration `c`, each a name: `kind: what`. */
export function partsOf(c: Configuration): string[] {
  const loadout = { left: c.loadout[0], right: c.loadout[1] } as Loadout;
  const mind = mindOf(c), base = defaultMind(c.body as BodyModel, loadout);
  const settings: string[] = [];
  if (mind && mind.kind === base.kind) {
    const from = leavesOf(base), to = leavesOf(mind);
    for (const path of new Set([...from.keys(), ...to.keys()])) {
      if (canonicalText(from.get(path)) !== canonicalText(to.get(path))) settings.push(`setting: ${path} ${to.has(path) ? canonicalText(to.get(path)) : "none"}`);
    }
  }
  return [
    `body: ${c.body}`, `holding: ${c.loadout.join(" and ")}`,
    ...Object.entries(c.physique).map(([key, value]) => `physique: ${key} ${value}`),
    ...Object.entries(c.attributes).map(([key, value]) => `attribute: ${key} ${value}`),
    `mind: ${mind?.kind ?? String(c.mind)}`, ...settings, ...c.skills.map((skill) => `skill: ${skill}`),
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
  const work = linearWork(n), e = new Float64Array(n), x = new Float64Array(n);
  return Array.from({ length: n }, (_, k) => { e.fill(0); e[k] = 1; solveLinearTo(work, A, e, n, x); return x[k]!; });
}

/**
 * **Each part's worth and cost, fitted to the record's fitted fighters and their bouts**
 * (`fittedPool`), the parts no two fighters differ in left out (no bout tells them), the largest
 * worth first.
 */
export function partValuesOf(events: readonly HubEvent[]): PartValue[] {
  const { fighters, games } = fittedPool(events);
  const held = new Map<string, string[]>([...fighters].map(([id, c]) => [id, partsOf(c)]));
  const count = new Map<string, number>();
  for (const parts of held.values()) for (const part of parts) count.set(part, (count.get(part) ?? 0) + 1);
  const names = [...count.keys()].filter((part) => count.get(part)! < fighters.size).sort(), n = names.length;
  if (n === 0) return [];
  const index = new Map(names.map((part, k) => [part, k]));
  const rowOf = (id: string) => held.get(id)!.flatMap((part) => index.has(part) ? [index.get(part)!] : []);

  // Strength: each pairing's games as one difference of parts, its wins and its whole.
  const pairs = games.filter((g) => held.has(g.a) && held.has(g.b)).map((g) => {
    const d = new Map<number, number>();
    for (const k of rowOf(g.a)) d.set(k, (d.get(k) ?? 0) + 1);
    for (const k of rowOf(g.b)) d.set(k, (d.get(k) ?? 0) - 1);
    return { d: [...d].filter(([, v]) => v !== 0), wins: g.won + g.drawn / 2, total: g.won + g.drawn + g.lost };
  });
  const w = new Float64Array(n), H = new Float64Array(n * n), g = new Float64Array(n), step = new Float64Array(n), work = linearWork(n);
  const curvature = () => {
    H.fill(0); g.fill(0);
    for (let k = 0; k < n; k++) { H[k * n + k] = PRIOR; g[k] = -PRIOR * w[k]!; }
    for (const { d, wins, total } of pairs) {
      const p = 1 / (1 + Math.exp(-d.reduce((sum, [k, v]) => sum + v * w[k]!, 0))), q = total * p * (1 - p);
      for (const [k, v] of d) {
        g[k] += v * (wins - total * p);
        for (const [l, u] of d) H[k * n + l] += q * v * u;
      }
    }
  };
  for (let iteration = 0; iteration < 50; iteration++) {
    curvature();
    solveLinearTo(work, H, g, n, step);
    let most = 0;
    for (let k = 0; k < n; k++) { w[k] += step[k]!; most = Math.max(most, Math.abs(step[k]!)); }
    if (most < 1e-9) break;
  }
  curvature();
  const worthVariance = inverseDiagonal(H, n);

  // Cost: log compute a line in the parts and a constant, the constant free of the prior.
  const compute = computeOf(events), read = [...fighters.keys()].filter((id) => compute.has(id) && compute.get(id)! > 0);
  const m = n + 1, A = new Float64Array(m * m), y = new Float64Array(m), b = new Float64Array(m);
  for (let k = 0; k < n; k++) A[k * m + k] = COST_PRIOR;
  for (const id of read) {
    const row = [...rowOf(id), n], target = Math.log(compute.get(id)!);
    for (const k of row) { y[k] += target; for (const l of row) A[k * m + l] += 1; }
  }
  let costVariance: number[] | null = null;
  if (read.length > 1) {
    solveLinearTo(linearWork(m), A, y, m, b);
    let residual = 0;
    for (const id of read) residual += (Math.log(compute.get(id)!) - [...rowOf(id), n].reduce((sum, k) => sum + b[k]!, 0)) ** 2;
    const sigma2 = residual / Math.max(1, read.length - 1);
    costVariance = inverseDiagonal(A, m).map((v) => v * sigma2);
  }
  const costed = new Set(read.flatMap(rowOf));
  return names.map((part, k) => ({
    part, held: count.get(part)!,
    worth: Math.round(w[k]! * ELO), worthError: Math.round(Math.sqrt(worthVariance[k]!) * ELO),
    cost: costVariance && costed.has(k) ? Math.round(Math.exp(b[k]!) * 100) / 100 : null,
    costError: costVariance && costed.has(k) ? Math.round(Math.sqrt(costVariance[k]!) * 100) / 100 : null,
  })).sort((a, b) => b.worth - a.worth);
}
