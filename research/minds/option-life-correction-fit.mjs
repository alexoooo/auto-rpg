/**
 * **The measured bringing's fit** (`OptionLifeCorrectionFit`, `src/minds/option/predictions/option-life-correction.ts`), for the
 * measuring command (`measure.mjs`): of a record's rows, each root where a body, standing or
 * lying, ran an Option it weighed (`bringsOf`), and boosted trees fitted to how much more life it
 * dealt by blows, and took, each second that Option ran on from there, than its model priced, read
 * from the state and the Option's price (`fitBrings`): from none, so where the record says nothing
 * the price stands.
 *
 * A root reads its Option as its line does (`LINE`, `record.mjs`): its seconds, dealt, taken, open,
 * and where its likeliest end leaves the body. It ran on from the root until it left the
 * selection's running set (`until`; others the selection took meanwhile running beside it), or
 * the first root of its side after it that reads the body down where it stood, or up where it lay,
 * and no longer than its seconds; a row played before the record kept `until` gives none; what
 * was dealt and taken meanwhile is `followed`'s, the drain aside. Each field's trees are fitted by
 * least squares on the rate less the price's, a root counting by its seconds; those of a standing
 * body and of a lying one apart (`fitBringsBoth`).
 */
import { binned, binsOf, boost } from "./boosted-trees.mjs";
import { scoreOf } from "./score.mjs";
import { followed } from "./value-fit.mjs";
import { LINE } from "./record.mjs";
import { forkedFirst } from "./spans.mjs";
import { COMPACT } from "./compact.mjs";

/** The trees: as many, as deep, at least so many roots a leaf, so shrunk, each on a share of the roots and of the features. */
const TREES = Object.freeze({ ...COMPACT, minLeaf: 400, lambda: 10, subsample: .5, colsample: .8 });
/** Where a recorded root's line holds each thing (`LINE`, `record.mjs`). */
const AT = Object.freeze(Object.fromEntries(LINE.map((name, k) => [name, k])));
/** The line's own price of `field` (`Terms.own`), not `optionLifeCorrection`' output; a line played before it was kept holds only the search's price, already `optionLifeCorrection`' since `6637a887c`. */
const own = (line, field) => line[field === "dealt" ? AT.ownDealt : AT.ownTaken] ?? line[AT[field]];
/** What is fitted: each a field of `followed` and the line's price of it. */
const FIELDS = Object.freeze(["dealt", "taken"]);
/** What root `one` (`bringsOf`) was priced to bring of `field` a second. */
const pricedRate = (one, field) => one.priced[field] / one.seconds;

/**
 * **The roots of a record's `row`** where a body, standing or lying, ran an Option it weighed, each
 * `{ x, down, seconds, dealt, taken, priced: { dealt, taken }, kind }`: its features (`features`, the
 * game's `optionLifeFeatures`, of the root as `readingOf` gives it back), whether the body lay, the
 * seconds the Option ran on from it, the life dealt and taken meanwhile (`drained` the end rules' drain), its model's price
 * of those over as long, and its kind (to say the readings by, never read).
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
        name: row.options[root.ran[0]] });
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

/** What a prediction `p(k)` of `field` reads of the roots `ks` of `roots`: its mean against theirs, its mean error and its correlation with what followed. */
function readOf(roots, ks, field, p) {
  let a = 0, b = 0, mass = 0;
  for (const k of ks) { const w = roots[k].weight; a += w * p(k); b += w * roots[k][field]; mass += w; }
  a /= mass; b /= mass;
  let c = 0, pa = 0, pb = 0, e = 0;
  for (const k of ks) { const w = roots[k].weight, dp = p(k) - a, dt = roots[k][field] - b; c += w * dp * dt; pa += w * dp * dp; pb += w * dt * dt; e += w * Math.abs(p(k) - roots[k][field]); }
  return `${a.toFixed(4)} against ${b.toFixed(4)}, mean error ${(e / mass).toFixed(4)}, correlation ${(c / Math.sqrt(pa * pb)).toFixed(3)}`;
}

/** The kinds the readings are said by: every root's, then the commonest. */
const kindsOf = (roots, ks) => { const n = new Map(); for (const k of ks) n.set(roots[k].kind, (n.get(roots[k].kind) ?? 0) + 1); return [null, ...[...n].filter(([, c]) => c >= 200).sort((x, y) => y[1] - x[1]).map(([kind]) => kind)]; };

/** Say, of the roots held out of `roots`, each field's price and the life the trees read, `life(field, k)`, by kind. */
function sayReadings(roots, test, life, say) {
  for (const field of FIELDS) for (const kind of kindsOf(roots, test)) {
    const ks = kind === null ? test : test.filter((k) => roots[k].kind === kind), name = `${field}, ${kind ?? "every kind"}`;
    say(`  ${name}, as priced: ${readOf(roots, ks, field, (k) => roots[k].priced[field])}`);
    say(`  ${"".padEnd(name.length)}  the trees: ${readOf(roots, ks, field, (k) => life(field, k))}`);
  }
}

/**
 * **Fit the trees** to `roots` (`bringsOf`, each with `held` and `weight`; `F` features a root, the
 * Option's price among them), as the game reads them: each field's life over the Option's seconds
 * the trees' rate, none less than none, by squared error of that life against what followed, each
 * root weighed by its `weight` (`readBrings` scores so); the trees begin at the mean rate so
 * weighed. A root read at none whose life was none is fitted; one read at none whose life was more
 * is pulled up as though not held at none. Says, of the roots held out, each field's price and the
 * trees' reading against what followed. Gives the trees of each field, and the counts; `grow` over
 * the trees' own (`TREES`).
 */
export function fitBrings(roots, F, say = console.log, grow = {}) {
  const n = roots.length, X = new Float64Array(n * F);
  roots.forEach((one, i) => X.set(one.x, i * F));
  const train = [], test = [];
  roots.forEach((one, i) => (one.held ? test : train).push(i));
  if (!train.length || !test.length) throw new Error(`the bringing's fit needs roots both fitted and held out: ${train.length} and ${test.length}`);
  const edges = binsOf(X, n, F), B = binned(X, n, F, edges), made = {}, read = {};
  for (const field of FIELDS) {
    let life = 0, mass = 0;
    for (const i of train) { const one = roots[i]; life += one.weight * one.seconds * one[field]; mass += one.weight * one.seconds * one.seconds; }
    const trees = { ...TREES, ...grow, base: mass > 0 ? life / mass : 0 };
    const gradients = (z, g, h) => {
      for (const i of train) {
        const one = roots[i], w = one.weight * one.seconds * one.seconds, on = z[i] > 0 || one[field] > 0;
        g[i] = on ? w * (Math.max(0, z[i]) - one[field] / one.seconds) : 0; h[i] = on ? w : 0;
      }
    };
    const model = boost(B, F, edges, n, train, gradients, trees, (round, z) => { if (round + 1 === trees.rounds) read[field] = Float64Array.from(z); });
    made[field] = { base: trees.base, trees: model.trees };
  }
  say(`${train.length} roots fitted, ${test.length} held out; held out, over the seconds each Option ran on:`);
  sayReadings(roots, test, (field, k) => Math.max(0, read[field][k]) * roots[k].seconds, say);
  return { ...made, fitted: train.length, held: test.length };
}

/**
 * **Fit the trees of a standing body and a lying one together** (`fitBrings`), as the asset keeps
 * them: of `forked` (`forkedBringsOf`, as `recorded` are) and of `recorded` (`bringsOf`) those
 * beyond their span (`forkedFirst`), so an Option is read for what it brought held to its end, not
 * only while the Mind kept it. Each root reads its features (the Option's own numbers among them:
 * its seconds, its price, where it ends), then what the Option is (`identified`: its kind's place
 * among those fitted, and where `names` its name's too, each list in the order of the life each
 * traded a second, dealt less taken), then whether its body lay, 1, or stood, 0, at the feature
 * `lying`. The Options named in `without` are held out whole, none of their roots fitted nor their
 * names listed; `grow` over the trees' own. Gives the forests, the lists, `lying` and the counts.
 */
export function fitBringsBoth(recorded, F, say = console.log, forked = [], { grow = {}, without = new Set(), names = false } = {}) {
  const { states: all, beyond } = forkedFirst(recorded, forked, F, downOf), roots = all.map((one) => without.has(String(one.name)) ? { ...one, held: true } : one);
  say(`${forked.length} forked roots, ${beyond.length} of the record's beyond their span`);
  const fitted = roots.filter((one) => !one.held);
  const lists = { kinds: tradedOrder(fitted, (one) => one.kind), ...names ? { options: tradedOrder(fitted, (one) => one.name) } : {} };
  const lying = F + (names ? 2 : 1), both = fitBrings(identified(roots, lists).map((one) => ({ ...one, x: [...one.x, one.down ? 1 : 0] })), lying + 1, say, grow);
  return { dealt: both.dealt, taken: both.taken, ...lists, lying, fitted: both.fitted, held: both.held, forks: forked.length, recorded: beyond.length };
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

/**
 * **`roots` with what each Option is after its features**: its kind's place among `kinds`, and
 * where `options` its name's among them, -1 where not among them; `roots` as they are where
 * `kinds` is none.
 */
export const identified = (roots, { kinds, options }) => kinds
  ? roots.map((one) => ({ ...one, x: [...one.x, kinds.indexOf(String(one.kind)), ...options ? [options.indexOf(String(one.name))] : []] })) : roots;

/** Whether `value`'s trees were fitted on what `one`'s Option is: its kind, and its name where they read names. */
export const fittedOn = (value, one) => !value.kinds || value.kinds.includes(String(one.kind)) && (!value.options || value.options.includes(String(one.name)));

/**
 * **What a measured bringing already made reads of `roots` held out** (`value` as an asset keeps it; `at(trees, x)` reads one, `treesAt`), said as `fitBrings` says its own.
 * Read as it reads (`reads`): the life itself, or the price's error; a root whose Option it was not
 * fitted on (`fittedOn`) at its price, as the game reads it. It gives its `score`
 * (`scoreOf`): its squared error against the life each root's Option dealt
 * and took, weighed by each root's `weight` and summed, against the Option's own price's,
 * uncorrected (the Mind reads it as what an Option brings on average); and the roots it read (`rows`).
 */
export function readBrings(value, roots, at, say = console.log) {
  let model = 0, naive = 0, rows = 0;
  for (const down of [false, true]) {
    const trees = down ? value.lying : value, test = roots.flatMap((one, i) => one.held && one.down === down ? [i] : []);
    say(down ? "lying:" : "standing:");
    if (!trees) say("  none: it reads a lying body nothing");
    const lifeOf = (field, one) => !fittedOn(value, one) ? one.priced[field]
      : Math.max(0, (value.reads === "the life" ? 0 : pricedRate(one, field)) + at(trees[field], one.x)) * one.seconds;
    if (trees) sayReadings(roots, test, (field, k) => lifeOf(field, roots[k]), (line) => say(`  ${line}`));
    rows += test.length;
    for (const field of FIELDS) for (const k of test) {
      const one = roots[k], read = trees ? lifeOf(field, one) : one.priced[field];
      model += one.weight * (read - one[field]) ** 2; naive += one.weight * (one.priced[field] - one[field]) ** 2;
    }
  }
  return { score: scoreOf(model, naive), rows };
}
