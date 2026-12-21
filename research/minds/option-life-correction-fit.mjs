/**
 * **The measured bringing's fit** (`OptionLifeCorrectionFit`, `src/minds/option/predictions/option-life-correction.ts`), for the
 * measuring command (`measure.mjs`): of a record's rows, each root where a body, standing or
 * lying, ran an Option it weighed (`bringsOf`), and boosted trees fitted to how much life it dealt
 * by blows, and took, each second that Option ran on from there, read from the state, the Option's
 * own numbers (its price among them) and its kind (`fitBrings`).
 *
 * A root reads its Option as its line does (`LINE`, `record.mjs`): its seconds, dealt, taken, open,
 * and where its likeliest end leaves the body. It ran on from the root until it left the
 * selection's running set (`until`; others the selection took meanwhile running beside it), or
 * the first root of its side after it that reads the body down where it stood, or up where it lay,
 * and no longer than its seconds; a row played before the record kept `until` gives none; what
 * was dealt and taken meanwhile is `followed`'s, the drain aside. Each field's trees are fitted by
 * squared error of the life, a root counting by its seconds; a standing body and a lying one
 * together, the trees reading which (`lifeLaid`).
 */
import { binned, binsOf, boost, sharedArray } from "./boosted-trees.mjs";
import { scoreOf } from "./score.mjs";
import { followed } from "./value-fit.mjs";
import { LINE } from "./record.mjs";
import { COMPACT } from "./compact.mjs";

/** The trees: as many, as deep, at least so many roots a leaf, so shrunk, each on a share of the roots and of the features. */
const TREES = Object.freeze({ ...COMPACT, minLeaf: 400, lambda: 10, subsample: .5, colsample: .8 });
/** Where a recorded root's line holds each thing (`LINE`, `record.mjs`). */
const AT = Object.freeze(Object.fromEntries(LINE.map((name, k) => [name, k])));
/** The line's own price of `field` (`Terms.own`), not `optionLifeCorrection`' output; a line played before it was kept holds only the search's price, already `optionLifeCorrection`' since `6637a887c`. */
const own = (line, field) => line[field === "dealt" ? AT.ownDealt : AT.ownTaken] ?? line[AT[field]];
/** What is fitted: each a field of `followed` and the line's price of it. */
const FIELDS = Object.freeze(["dealt", "taken"]);
/**
 * **The roots of a record's `row`** where a body, standing or lying, ran an Option it weighed, each
 * `{ x, down, seconds, dealt, taken, priced: { dealt, taken }, kind, p }`: its features (`features`, the
 * game's `optionLifeFeatures`, of the root as `readingOf` gives it back), whether the body lay, the
 * seconds the Option ran on from it, the life dealt and taken meanwhile (`drained` the end rules' drain), its model's price
 * of those over as long, its kind (to say the readings by, never read), and where its play explored, the chance it
 * took the Option (`p`, `trace.mjs`).
 */
export function bringsOf(row, features, readingOf, drained) {
  const roots = [];
  for (const side of ["left", "right"]) {
    const mine = row.roots.filter((root) => root.side === side);
    for (let i = 0; i < mine.length; i++) {
      const root = mine[i];
      if (!root.ran || root.until === undefined) continue;
      const line = root.lines.find((l) => l[AT.option] === root.ran[0] && l[AT.target] === root.ran[1]);
      if (!line || !(line[AT.seconds] > 0)) continue;
      let until = Math.min(root.until, row.end);
      for (let j = i + 1; j < mine.length && mine[j].t < until; j++) if (mine[j].reading.down !== root.reading.down) { until = mine[j].t; break; }
      const seconds = Math.min(line[AT.seconds], until - root.t);
      if (!(seconds > 0)) continue;
      const where = line[AT.x] == null || line[AT.z] == null ? null : { x: line[AT.x], z: line[AT.z] }, share = seconds / line[AT.seconds];
      const after = followed(row.lives, row.end, side, root.t, seconds, drained);
      roots.push({ x: features(readingOf(root), { seconds: line[AT.seconds], dealt: own(line, "dealt"), taken: own(line, "taken"), open: line[AT.open] === 1, where }),
        down: root.reading.down, seconds, dealt: after.dealt, taken: after.taken, priced: { dealt: own(line, "dealt") * share, taken: own(line, "taken") * share }, kind: line[AT.kind],
        name: row.options[root.ran[0]], ...root.p !== undefined ? { p: root.p } : {} });
    }
  }
  return roots;
}

/**
 * **The forks of a bank state** (`runsOf`'s state of `fork-bank.mjs`'s rows), each as `bringsOf`
 * gives a record's root, by `features` (`optionLifeFeatures`) of its state as `readingOf` gives it
 * back: each fork that took its Option where its decision's search ran, read as that search's
 * first step priced it (an open one held to the horizon, its own model's dealt and taken before
 * `optionLifeCorrection`), over the seconds it ran, no longer than its price's; and the life dealt and taken
 * meanwhile, the bars' (the drain not in it).
 */
export function forkedBringsOf(line, features, readingOf) {
  return line.forks.flatMap((fork) => {
    const predicted = fork.predicted, searched = predicted?.searched, run = fork.run;
    if (!fork.chose?.taken || !predicted?.reading || !searched || !run || !(searched.duration > 0)) return [];
    const seconds = Math.min(run.seconds, searched.duration);
    if (!(seconds > 0)) return [];
    const dealt = searched.own?.dealt ?? searched.dealt, taken = searched.own?.taken ?? searched.taken, share = seconds / searched.duration;
    const end = searched.outcomes.reduce((a, b) => b.chance > a.chance ? b : a), where = end?.x == null ? null : { x: end.x, z: end.z }, reading = readingOf({ reading: predicted.reading });
    return [{ x: features(reading, { seconds: searched.duration, dealt, taken, open: predicted.open, where }), down: reading.down, seconds,
      dealt: run.dealt, taken: run.taken, priced: { dealt: dealt * share, taken: taken * share }, kind: predicted.kind, name: fork.name }];
  });
}

/** Whether a root (`bringsOf`) is a lying body's, the group `forkedFirst` reads it by. */
export const downOf = (one) => one.down;

/**
 * **`roots` (`bringsOf`, `forkedBringsOf`, each with `held` and `weight`) laid out as the trees read
 * them**, typed and shared between threads, so one fit's rows serve many at once: each root's
 * features, then what its Option is (its kind's place among `kinds`, and where `options` its
 * name's, -1 where not among them; nothing where `kinds` is none), then whether its body lay, 1, or
 * stood, 0 (at `lying`), `F` a root in `X`, binned once (`B` by `edges`); and its seconds, the life
 * it dealt and took (`life`), its price of those (`priced`), its weight, whether held out (the
 * Options named in `without` held out whole, `whole`), whether its body lay (`down`), and its
 * kind's place among `kindNames`, to say the readings by.
 */
export function lifeLaid(roots, { kinds, options } = {}, without = new Set()) {
  const n = roots.length, own = roots[0]?.x.length ?? 0, F = own + (kinds ? options ? 2 : 1 : 0) + 1, lying = F - 1;
  const kindNames = [...new Set(roots.map((one) => String(one.kind)))], X = sharedArray(Float32Array, n * F), kind = sharedArray(Int32Array, n);
  const seconds = sharedArray(Float64Array, n), weight = sharedArray(Float64Array, n), held = sharedArray(Uint8Array, n), whole = sharedArray(Uint8Array, n);
  const down = sharedArray(Uint8Array, n), life = {}, priced = {};
  for (const field of FIELDS) { life[field] = sharedArray(Float64Array, n); priced[field] = sharedArray(Float64Array, n); }
  roots.forEach((one, i) => {
    X.set(one.x, i * F);
    if (kinds) X[i * F + own] = kinds.indexOf(String(one.kind));
    if (kinds && options) X[i * F + own + 1] = options.indexOf(String(one.name));
    X[i * F + lying] = one.down ? 1 : 0;
    whole[i] = without.has(String(one.name)) ? 1 : 0;
    held[i] = one.held || whole[i] ? 1 : 0;
    down[i] = one.down ? 1 : 0;
    kind[i] = kindNames.indexOf(String(one.kind));
    seconds[i] = one.seconds;
    // A root of a play that explored weighs as the share of plays it stands for: its weight over the chance its Option was taken.
    weight[i] = one.weight / (one.p ?? 1);
    for (const field of FIELDS) { life[field][i] = one[field]; priced[field][i] = one.priced[field]; }
  });
  const edges = binsOf(X, n, F);
  return { n, F, lying, X, B: binned(X, n, F, edges), edges, seconds, weight, held, whole, down, kind, kindNames, life, priced,
    lists: { kinds, ...options ? { options } : {} } };
}

/**
 * **What the trees read an Option by** of `roots`, from those fitted (not held out, nor named in
 * `without`): its kind, and where `names` its name, each in the order of the life it traded a
 * second (`tradedOrder`).
 */
export function lifeLists(roots, { names = false, without = new Set() } = {}) {
  const fitted = roots.filter((one) => !one.held && !without.has(String(one.name)));
  return { kinds: tradedOrder(fitted, (one) => one.kind), ...names ? { options: tradedOrder(fitted, (one) => one.name) } : {} };
}

/** **Each of `roots`' `of`** (its name or kind), in the order of the life it traded a second (dealt less taken), weighed by `weight`, the least first. */
function tradedOrder(roots, of) {
  const sums = new Map();
  for (const one of roots) {
    const sum = sums.get(of(one)) ?? sums.set(of(one), { life: 0, mass: 0 }).get(of(one));
    sum.life += one.weight * (one.dealt - one.taken); sum.mass += one.weight * one.seconds;
  }
  return [...sums].sort(([, a], [, b]) => a.life / a.mass - b.life / b.mass).map(([one]) => String(one));
}

/** What a prediction `p(k)` of `field` reads of the roots `ks` of `laid` (`lifeLaid`): its mean against theirs, its mean error and its correlation with what followed. */
function readOf({ weight, life }, ks, field, p) {
  const y = life[field];
  let a = 0, b = 0, mass = 0;
  for (const k of ks) { const w = weight[k]; a += w * p(k); b += w * y[k]; mass += w; }
  a /= mass; b /= mass;
  let c = 0, pa = 0, pb = 0, e = 0;
  for (const k of ks) { const w = weight[k], dp = p(k) - a, dt = y[k] - b; c += w * dp * dt; pa += w * dp * dp; pb += w * dt * dt; e += w * Math.abs(p(k) - y[k]); }
  return `${a.toFixed(4)} against ${b.toFixed(4)}, mean error ${(e / mass).toFixed(4)}, correlation ${(c / Math.sqrt(pa * pb)).toFixed(3)}`;
}

/** The kinds the readings are said by, by their place among `kindNames`: every root's (null), then the commonest. */
const kindsOf = ({ kind }, ks) => { const n = new Map(); for (const k of ks) n.set(kind[k], (n.get(kind[k]) ?? 0) + 1); return [null, ...[...n].filter(([, c]) => c >= 200).sort((x, y) => y[1] - x[1]).map(([one]) => one)]; };

/** Say, of the roots `test` of `laid` (`lifeLaid`), each field's price and the life the trees read, `life(field, k)`, by kind. */
function sayReadings(laid, test, life, say) {
  for (const field of FIELDS) for (const kind of kindsOf(laid, test)) {
    const ks = kind === null ? test : test.filter((k) => laid.kind[k] === kind), name = `${field}, ${kind === null ? "every kind" : laid.kindNames[kind]}`;
    say(`  ${name}, as priced: ${readOf(laid, ks, field, (k) => laid.priced[field][k])}`);
    say(`  ${"".padEnd(name.length)}  the trees: ${readOf(laid, ks, field, (k) => life(field, k))}`);
  }
}

/**
 * **Fit the trees** to the roots `laid` (`lifeLaid`), as the game reads them: each field's life
 * over the Option's seconds the trees' rate, none less than none, by squared error of that life
 * against what followed, each root weighed by its `weight` (`readBrings` scores so); the trees
 * begin at the mean rate so weighed, its passes on `threads` threads. A root read at none whose
 * life was none is fitted; one read at none whose life was more is pulled up as though not held
 * at none. A standing body and a lying one are fitted together, the trees reading which at
 * `lying`. Says, of the roots held out, each field's price and the trees' reading against what
 * followed. Gives the trees of each field, what they read an Option by (`kinds`, `options`),
 * `lying` and the counts; `grow` over the trees' own (`TREES`). With `grow.byTime`, each root's
 * rate is weighed by its weight times its seconds, not their square: by its share of the time a
 * line of the search fills (`stepInto` adds each Option's life over its seconds to the horizon), so
 * a short Option's rate counts as much a second as a long one's. `grow.line` is the laid rows'
 * (`fits.mjs`, what of the Option they read, `LIFE_LINES`), not the trees'.
 */
export function fitBrings(laid, say = console.log, grow = {}, threads = undefined) {
  const { n, F, B, edges, held, weight, seconds, life } = laid, train = [], test = [];
  for (let i = 0; i < n; i++) (held[i] ? test : train).push(i);
  if (!train.length || !test.length) throw new Error(`the bringing's fit needs roots both fitted and held out: ${train.length} and ${test.length}`);
  const made = {}, read = {}, by = (i) => grow.byTime ? weight[i] * seconds[i] : weight[i] * seconds[i] * seconds[i];
  for (const field of FIELDS) {
    const y = life[field];
    let sum = 0, mass = 0;
    // The base, the rate so weighed: weight times seconds (by time) or its square, each of the life over its seconds.
    for (const i of train) { sum += (grow.byTime ? weight[i] : weight[i] * seconds[i]) * y[i]; mass += by(i); }
    const { byTime: _, line: __, ...grown } = grow, trees = { ...TREES, ...grown, base: mass > 0 ? sum / mass : 0 };
    const gradients = (z, g, h) => {
      for (const i of train) {
        const w = by(i), on = z[i] > 0 || y[i] > 0;
        g[i] = on ? w * (Math.max(0, z[i]) - y[i] / seconds[i]) : 0; h[i] = on ? w : 0;
      }
    };
    const model = boost(B, F, edges, n, train, gradients, trees, undefined, { threads });
    made[field] = { base: trees.base, trees: model.trees };
    read[field] = model.pred;
  }
  say(`${train.length} roots fitted, ${test.length} held out; held out, over the seconds each Option ran on:`);
  sayReadings(laid, test, (field, k) => Math.max(0, read[field][k]) * seconds[k], say);
  return { ...made, ...laid.lists, lying: laid.lying, fitted: train.length, held: test.length };
}

/**
 * **What a measured bringing already made reads of the roots `laid` held out** (`lifeLaid`, by
 * what `value` reads an Option by; `value` as an asset keeps it; `at(trees, x)` reads one,
 * `treesAt`), those `keep(k)` keeps, said as `fitBrings` says its own. Read as it reads (`reads`):
 * the life itself, or the price's error. It gives its `score` (`scoreOf`): its squared error
 * against the life each root's Option dealt and took, weighed by each root's `weight` and summed,
 * against the Option's own price's, uncorrected (the Mind reads it as what an Option brings on
 * average); the same of each rate's error weighed by its weight times its seconds (`byTime`), the
 * loss of the search's use (`stepInto`), which `fitBrings` fits with `grow.byTime`; and the roots
 * it read (`rows`).
 */
export function readBrings(value, laid, at, say = console.log, keep = () => true) {
  const { n, F, X, held, down, seconds, weight, life, priced } = laid;
  let model = 0, naive = 0, rows = 0, modelByTime = 0, naiveByTime = 0;
  for (const lies of [0, 1]) {
    const trees = lies ? value.lying : value, test = [];
    for (let k = 0; k < n; k++) if (held[k] && down[k] === lies && keep(k)) test.push(k);
    say(lies ? "lying:" : "standing:");
    if (!trees) say("  none: it reads a lying body nothing");
    const read = Object.fromEntries(FIELDS.map((field) => [field, new Float64Array(n)]));
    for (const field of FIELDS) for (const k of test) {
      read[field][k] = trees ? Math.max(0, (value.reads === "the life" ? 0 : priced[field][k] / seconds[k]) + at(trees[field], X.subarray(k * F, (k + 1) * F))) * seconds[k]
        : priced[field][k];
    }
    if (trees) sayReadings(laid, test, (field, k) => read[field][k], (line) => say(`  ${line}`));
    rows += test.length;
    for (const field of FIELDS) for (const k of test) {
      model += weight[k] * (read[field][k] - life[field][k]) ** 2; naive += weight[k] * (priced[field][k] - life[field][k]) ** 2;
      modelByTime += weight[k] * (read[field][k] - life[field][k]) ** 2 / seconds[k]; naiveByTime += weight[k] * (priced[field][k] - life[field][k]) ** 2 / seconds[k];
    }
  }
  const byTime = scoreOf(modelByTime, naiveByTime);
  say(`by time (each rate's squared error weighed by its seconds, as a line of the search adds it): ${byTime?.toFixed(3) ?? "none"}`);
  return { score: scoreOf(model, naive), rows, byTime };
}
