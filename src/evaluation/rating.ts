/**
 * **Bradley-Terry strengths on the Elo scale**, fitted to every game at once, so the order games
 * were played in counts for nothing. Computed with the core's own `exp` and `log`, so a table is
 * the same in Node and a page.
 */
import { exp } from "../core/math/real.ts";
import { draws } from "./stats.ts";

/** A game between entrants `i` and `j` by index: 1 for `i`'s win, 0 for its loss, a half for a draw. */
export interface Game {
  readonly i: number;
  readonly j: number;
  readonly score: number;
}

/** The natural logarithm of ten, to put a strength on the Elo scale. */
const LN10 = 2.302585092994046;

/** The most a strength moves in one step of the fit, in natural logarithms: a long step from far off could overshoot. */
const STRIDE = 2;
/**
 * The step, in natural logarithms, that leaves the fit arrived: each is about the last one squared,
 * so past it a rating moves by less than a millionth.
 */
const ARRIVED = 1e-5;

/**
 * Each entrant's rating, `mean + 400 log10 s`, the strengths' geometric mean held at 1, the chance
 * `i` beats `j` being `s_i / (s_i + s_j)`: the most likely strengths, by Newton's method on their
 * logarithms, which arrives in a few steps (`solve`). A game of an entrant against itself says
 * nothing of it and is left out. Each entrant is given half a game drawn, spread over every other,
 * so one that won or lost every game still has a finite strength; a drawn prior keeps the scores
 * equal to the games, so the fit has a solution. `from`, ratings near the answer, begins it there:
 * the same answer in fewer steps.
 */
export function bradleyTerry(
  count: number,
  games: readonly Game[],
  { mean = 1500, from = [] }: { mean?: number; from?: readonly number[] } = {},
): number[] {
  const n = count;
  if (n < 2) return new Array<number>(n).fill(mean);
  const wins = new Float64Array(n).fill(0.25);
  const played = new Float64Array(n * n).fill(0.5 / (n - 1));
  for (const { i, j, score } of games) {
    if (i === j) continue;
    wins[i] += score;
    wins[j] += 1 - score;
    played[i * n + j]++;
    played[j * n + i]++;
  }
  const strength = Float64Array.from({ length: n }, (_, i) => ((from[i] ?? mean) - mean) * LN10 / 400);
  const step = new Float64Array(n);
  const curve = new Float64Array(n * n);
  for (let moved = Infinity; moved > ARRIVED;) {
    // What each has won past what its strength says it would, and how fast that falls as strengths rise. The scores
    // say nothing of a rise shared by all, which the 1 added to every entry holds at none.
    const s = Array.from(strength, exp);
    step.set(wins);
    curve.fill(1);
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) {
      const met = played[i * n + j];
      const chance = s[i] / (s[i] + s[j]);
      const weight = met * chance * (1 - chance);
      step[i] -= met * chance;
      step[j] -= met * (1 - chance);
      curve[i * n + i] += weight;
      curve[j * n + j] += weight;
      curve[i * n + j] -= weight;
    }
    solve(curve, step, n);
    moved = step.reduce((most, x) => Math.max(most, Math.abs(x)), 0);
    const share = Math.min(1, STRIDE / moved);
    for (let i = 0; i < n; i++) strength[i] += share * step[i];
  }
  const centre = strength.reduce((t, x) => t + x, 0) / n;
  return Array.from(strength, (x) => mean + 400 * (x - centre) / LN10);
}

/**
 * Solve `a x = b` in place, `b` becoming `x`: `a` symmetric and positive definite, `n` by `n`, its
 * lower half read and overwritten (Cholesky's).
 */
function solve(a: Float64Array, b: Float64Array, n: number): void {
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let left = a[i * n + j];
      for (let k = 0; k < j; k++) left -= a[i * n + k] * a[j * n + k];
      a[i * n + j] = i === j ? Math.sqrt(left) : left / a[j * n + j];
    }
    for (let k = 0; k < i; k++) b[i] -= a[i * n + k] * b[k];
    b[i] /= a[i * n + i];
  }
  for (let i = n - 1; i >= 0; i--) {
    for (let k = i + 1; k < n; k++) b[i] -= a[k * n + i] * b[k];
    b[i] /= a[i * n + i];
  }
}

/**
 * Each entrant's `level` interval (95 % by default) of its `bradleyTerry` rating, from `resamples`
 * refits to the pairings drawn again with replacement: a pair's games stay together, as the pair
 * met. Seeded, so a table is the same each time it is read.
 */
export function ratingIntervals(
  count: number,
  games: readonly Game[],
  { mean = 1500, resamples = 200, level = 0.95, seed = 1 } = {},
): [number, number][] {
  const pairs = new Map<string, Game[]>();
  for (const game of games) {
    const key = game.i < game.j ? `${game.i},${game.j}` : `${game.j},${game.i}`;
    if (!pairs.has(key)) pairs.set(key, []);
    pairs.get(key)!.push(game);
  }
  const groups = [...pairs.values()];
  const from = bradleyTerry(count, games, { mean });
  const next = draws(seed);
  const ratings = Array.from({ length: count }, () => [] as number[]);
  for (let r = 0; r < resamples; r++) {
    const drawn: Game[] = [];
    for (let k = 0; k < groups.length; k++) drawn.push(...groups[Math.floor(next() * groups.length)]);
    bradleyTerry(count, drawn, { mean, from }).forEach((rating, i) => ratings[i].push(rating));
  }
  const tail = (1 - level) / 2;
  return ratings.map((each) => {
    const sorted = each.sort((a, b) => a - b);
    const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))];
    return [at(tail), at(1 - tail)];
  });
}

/** An entrant's rating, its 95 % interval, and its games. */
export interface Rated {
  readonly id: string;
  readonly rating: number;
  readonly interval: readonly [number, number];
  readonly bouts: number;
  readonly wins: number;
  readonly draws: number;
  readonly losses: number;
}

/** Each of `ids`' rating over `games` (by index into `ids`), with its interval and record, best first. */
export function ratingTable(ids: readonly string[], games: readonly Game[]): Rated[] {
  const ratings = bradleyTerry(ids.length, games);
  const intervals = ratingIntervals(ids.length, games);
  return ids.map((id, k) => {
    let wins = 0;
    let draws = 0;
    let losses = 0;
    for (const { i, j, score } of games) {
      if (i !== k && j !== k) continue;
      const mine = i === k ? score : 1 - score;
      if (mine === 1) wins++; else if (mine === 0) losses++; else draws++;
    }
    return { id, rating: ratings[k], interval: intervals[k], bouts: wins + draws + losses, wins, draws, losses };
  }).sort((a, b) => b.rating - a.rating);
}
