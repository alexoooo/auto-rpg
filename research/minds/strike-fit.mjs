/**
 * **What a strike brings, fitted whole** (`StrikeOutcomeFit`, `src/minds/option/predictions/strike-outcome.ts`),
 * for the measuring command (`measure.mjs`): of a record's strikes of one skill (`strikesOf`,
 * `rows.mjs`), each carried through, one forest of trees fitted to how long it ran and the life dealt and
 * taken meanwhile (`growJoint`), from the two bodies and the stance it started in; the stance such strikes started
 * from by what came before, which a search reads at a state it imagines; and how they left the body.
 */
import { scoreOf } from "./score.mjs";
import { growJoint } from "./joint-trees.mjs";
import { STRIKE_ANSWERS, STRIKE_FEATURES } from "../../src/minds/option/predictions/strike-outcome.ts";

/** The trees: four levels deep, which read more of a punch than two or three in the same bytes, and past what the budget holds, so a fit stops where they read best held out within it (`heldOutBest`). */
export const TREES = Object.freeze({ rounds: 40, rate: .3, depth: 4, minLeaf: 40, lambda: 60, steps: 32 });
const F = STRIKE_FEATURES.length;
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

/** **The strikes of one skill fitted** (`strikesOf`, each with `held` and `weight`): the trees, the starts and how they left the body. */
export function fitStrikes(strikes, say = console.log, grow = {}) {
  const rows = strikes.filter((one) => !one.held), held = strikes.length - rows.length, n = rows.length;
  if (!n || !held) throw new Error(`a strike's fit needs strikes both fitted and held out: ${n} and ${held}`);
  const X = new Float64Array(n * F), options = { ...TREES, ...grow };
  rows.forEach((one, i) => X.set(one.x, i * F));
  const trees = growJoint(X, n, F, rows.map((one) => one.weight), STRIKE_ANSWERS.map((name) => rows.map((one) => one[name])), options);
  const stance = STRIKE_FEATURES.indexOf("base.face"), startOf = (of) => Array.from({ length: F - stance }, (_, k) => meanOf(of, (one) => one.x[stance + k]));
  const by = Object.fromEntries(BEFORE.map((before) => [before, rows.filter((one) => one.before === before)]));
  const starts = Object.fromEntries(BEFORE.map((before) => [before, startOf(by[before].length >= LEAST ? by[before] : by.first)]));
  const ended = rows.filter((one) => one.left), up = ended.filter((one) => !one.down), [along, across] = ["along", "across"].map((name) => STRIKE_FEATURES.indexOf(name));
  const velocity = (one) => [one.x[along], one.x[across]];
  const left = carriedBy(ended, (one) => one.left[0], (one) => one.left[1], velocity);
  const exit = { stays: meanOf(up, (one) => one.exit.stays), moved: meanOf(up.filter((one) => !one.exit.stays), (one) => one.exit.moved) };
  say(`${n} strikes fitted, ${held} held out; begun ${BEFORE.map((before) => `${by[before].length} ${before}`).join(", ")}`);
  return { trees, rounds: options.rounds, starts, exit, left,
    down: meanOf(ended, (one) => one.down ? 1 : 0), fitted: n, held };
}

/** How many times a life dealt weighs one taken where a fit is read as the fighters rated best weigh it (their chooser's `aggression`). */
const AGGRESSION = 5;

/**
 * What a fit is read on: each answer (`of` a strike's row, `at` in the answers read), the net a
 * choice between strikes should turn on, and what their fighters' choices turn on (`AGGRESSION`).
 */
const OUTPUTS = Object.freeze([...STRIKE_ANSWERS.map((name, k) => ({ name, of: (one) => one[name], at: (answers) => answers[k] })),
  { name: "net", of: (one) => one.dealt - one.taken, at: ([, dealt, taken]) => dealt - taken },
  { name: "weighed", of: (one) => AGGRESSION * one.dealt - one.taken, at: ([, dealt, taken]) => AGGRESSION * dealt - taken }]);

/** `read`'s score, bias and calibration slope of the output `name`, `of` each of `rows`, and its error over the mean's. */
function readOutput(rows, { name, of }, read) {
  const mean = meanOf(rows, of), reads = new Map(rows.map((one) => [one, read(one)])), at = meanOf(rows, (one) => reads.get(one));
  const sum = (of) => rows.reduce((total, one) => total + one.weight * of(one), 0);
  const lost = sum((one) => (of(one) - reads.get(one)) ** 2), naive = sum((one) => (of(one) - mean) ** 2);
  const spread = sum((one) => (reads.get(one) - at) ** 2), slope = spread > 0 ? sum((one) => (reads.get(one) - at) * (of(one) - mean)) / spread : NaN;
  return { lost, naive, said: `${name} ${mean.toFixed(3)}, score ${(scoreOf(lost, naive) ?? 0).toFixed(3)}, bias ${(at - mean).toFixed(4)}, slope ${slope.toFixed(2)}` };
}

/**
 * **What a fitted strike reads of `strikes` held out** (`value` as an asset keeps it; `at(trees, x)`
 * reads them, `jointAt`), each output (`OUTPUTS`) over its own mean, and apart by what came before, from the
 * stance each had and from its start (`starts`) as a search imagines it. Its `score` is the three
 * answers' together, each over its own spread.
 */
export function readStrikes(value, strikes, at, say = console.log) {
  const held = strikes.filter((one) => one.held), stance = STRIKE_FEATURES.indexOf("base.face");
  if (!held.length) return { score: null, rows: 0 };
  const imagined = (one) => [...one.x.slice(0, stance), ...value.starts[one.before]];
  for (const before of BEFORE) {
    const rows = held.filter((one) => one.before === before);
    if (rows.length < 2) continue;
    for (const [how, x] of [["as it stood", (one) => one.x], ["as imagined", imagined]]) {
      say(`${before}, ${rows.length} held out, ${how}: ${OUTPUTS.map((output) => readOutput(rows, output, (one) => output.at(at(value.trees, x(one)))).said).join("; ")}`);
    }
  }
  const whole = OUTPUTS.map((output) => readOutput(held, output, (one) => output.at(at(value.trees, one.x))));
  say(`all ${held.length} held out: ${whole.map((one) => one.said).join("; ")}`);
  const answers = whole.slice(0, STRIKE_ANSWERS.length);
  return { score: scoreOf(answers.reduce((sum, { lost, naive }) => sum + (naive > 0 ? lost / naive : 0), 0), answers.length), rows: held.length };
}
