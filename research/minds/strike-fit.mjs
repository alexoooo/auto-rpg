/**
 * **What a strike brings, fitted whole** (`StrikeOutcomeFit`, `src/minds/option/predictions/strike-outcome.ts`),
 * for the measuring command (`measure.mjs`): of a record's strikes of one skill (`strikesOf`,
 * `rows.mjs`), each carried through, boosted trees fitted to how long it ran and the life dealt and
 * taken meanwhile, from the two bodies and the stance it started in; the stance such strikes started
 * from by what came before, which a search reads at a state it imagines; and how they left the body.
 */
import { scoreOf } from "./score.mjs";
import { COMPACT } from "./compact.mjs";
import { binned, binsOf, weightedSquaredEach } from "./boosted-trees.mjs";
import { STRIKE_FEATURES } from "../../src/minds/option/predictions/strike-outcome.ts";

/** The trees: few cuts a feature, so the trees of a forest share them and cost their bytes once. */
const TREES = Object.freeze({ ...COMPACT, bins: 16, rate: .25, minLeaf: 40, lambda: 20, subsample: 1, colsample: 1 });
const F = STRIKE_FEATURES.length;
/** What each forest reads. */
export const OUTPUTS = Object.freeze(["seconds", "dealt", "taken"]);
const BEFORE = Object.freeze(["first", "same", "other"]);
/** The least strikes a start's stance is the mean of: with fewer, such a strike starts as a first one does. */
const LEAST = 100;

const meanOf = (rows, of) => {
  let sum = 0, mass = 0;
  for (const one of rows) { sum += one.weight * of(one); mass += one.weight; }
  return mass > 0 ? sum / mass : 0;
};

/** The line `along` and `across` take from the start's velocity (`Carried`), one share for the two: weighted least squares. */
function carriedBy(rows, along, across, velocity) {
  const means = [along, across, (one) => velocity(one)[0], (one) => velocity(one)[1]].map((of) => meanOf(rows, of));
  let shared = 0, spread = 0;
  for (const one of rows) {
    const [u, v] = velocity(one), du = u - means[2], dv = v - means[3];
    shared += one.weight * (du * (along(one) - means[0]) + dv * (across(one) - means[1]));
    spread += one.weight * (du * du + dv * dv);
  }
  const share = spread > 0 ? shared / spread : 0;
  return { along: means[0] - share * means[2], across: means[1] - share * means[3], share };
}

/** **The strikes of one skill fitted** (`strikesOf`, each with `held` and `weight`): the three forests, the starts and how they left the body. */
export async function fitStrikes(strikes, say = console.log, grow = {}) {
  const rows = strikes.filter((one) => !one.held), held = strikes.length - rows.length, n = rows.length;
  if (!n || !held) throw new Error(`a strike's fit needs strikes both fitted and held out: ${n} and ${held}`);
  const X = new Float64Array(n * F), options = { ...TREES, ...grow };
  rows.forEach((one, i) => X.set(one.x, i * F));
  const edges = binsOf(X, n, F, options.bins), B = binned(X, n, F, edges), all = Array.from({ length: n }, (_, i) => i);
  const forests = await weightedSquaredEach(B, F, edges, n, all, Float64Array.from(rows, (one) => one.weight),
    OUTPUTS.map((name) => Float64Array.from(rows, (one) => one[name])), options);
  const stance = STRIKE_FEATURES.indexOf("base.face"), startOf = (of) => Array.from({ length: F - stance }, (_, k) => meanOf(of, (one) => one.x[stance + k]));
  const by = Object.fromEntries(BEFORE.map((before) => [before, rows.filter((one) => one.before === before)]));
  const starts = Object.fromEntries(BEFORE.map((before) => [before, startOf(by[before].length >= LEAST ? by[before] : by.first)]));
  const ended = rows.filter((one) => one.moved), [along, across] = ["along", "across"].map((name) => STRIKE_FEATURES.indexOf(name));
  const velocity = (one) => [one.x[along], one.x[across]];
  const [moved, left] = ["moved", "left"].map((key) => carriedBy(ended, (one) => one[key][0], (one) => one[key][1], velocity));
  say(`${n} strikes fitted, ${held} held out; begun ${BEFORE.map((before) => `${by[before].length} ${before}`).join(", ")}`);
  return { forests: Object.fromEntries(OUTPUTS.map((name, k) => [name, forests[k]])), starts, moved, left,
    down: meanOf(ended, (one) => one.down ? 1 : 0), fitted: n, held };
}

/** `read`'s score, bias and calibration slope of the output `name` over `rows`, and its error over the mean's. */
function readOutput(rows, name, read) {
  const mean = meanOf(rows, (one) => one[name]), reads = new Map(rows.map((one) => [one, read(one)])), at = meanOf(rows, (one) => reads.get(one));
  const sum = (of) => rows.reduce((total, one) => total + one.weight * of(one), 0);
  const lost = sum((one) => (one[name] - reads.get(one)) ** 2), naive = sum((one) => (one[name] - mean) ** 2);
  const spread = sum((one) => (reads.get(one) - at) ** 2), slope = spread > 0 ? sum((one) => (reads.get(one) - at) * (one[name] - mean)) / spread : NaN;
  return { lost, naive, said: `${name} ${mean.toFixed(3)}, score ${(scoreOf(lost, naive) ?? 0).toFixed(3)}, bias ${(at - mean).toFixed(4)}, slope ${slope.toFixed(2)}` };
}

/**
 * **What a fitted strike reads of `strikes` held out** (`value` as an asset keeps it; `at(trees, x)`
 * reads one, `treesAt`), each output over its own mean, and apart by what came before, from the
 * stance each had and from its start (`starts`) as a search imagines it. Its `score` is the three
 * outputs' together, each over its own spread.
 */
export function readStrikes(value, strikes, at, say = console.log) {
  const held = strikes.filter((one) => one.held), stance = STRIKE_FEATURES.indexOf("base.face");
  if (!held.length) return { score: null, rows: 0 };
  const imagined = (one) => [...one.x.slice(0, stance), ...value.starts[one.before]];
  for (const before of BEFORE) {
    const rows = held.filter((one) => one.before === before);
    if (rows.length < 2) continue;
    for (const [how, x] of [["as it stood", (one) => one.x], ["as imagined", imagined]]) {
      say(`${before}, ${rows.length} held out, ${how}: ${OUTPUTS.map((name) => readOutput(rows, name, (one) => at(value[name], x(one))).said).join("; ")}`);
    }
  }
  const whole = OUTPUTS.map((name) => readOutput(held, name, (one) => at(value[name], one.x)));
  say(`all ${held.length} held out: ${whole.map((one) => one.said).join("; ")}`);
  return { score: scoreOf(whole.reduce((sum, { lost, naive }) => sum + (naive > 0 ? lost / naive : 0), 0), whole.length), rows: held.length };
}
