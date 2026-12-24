/**
 * **The measuring command's fits** (`measure.mjs`): what is fitted from a matchup's record, each
 * saying what it does through the `say` it is given; the record's states each reads (`statesOf`);
 * and one fit run whole (`fitOne`), as each fit's worker runs it (`fit-worker.mjs`).
 */
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import { workerJobPool, workerJobs } from "../worker-jobs.mjs";
import { defaultThreads } from "./boosted-trees.mjs";
import { defaultLanes } from "../../scripts/lanes.mjs";
import { bankFor, playOf, RECORD, rowsIn, weightsOf } from "./record.mjs";
import { codeOf, keptFile, keptRows } from "./rows-cache.mjs";
import { joinColumns, rowsOf, sameColumn, withColumns } from "./columns.mjs";
import { FORKED, HELD, HORIZONS, ITEMS, PRESSURE_HORIZONS, priorSet, stateSet } from "./rows.mjs";
import { fitValue, readValue, valueAsset } from "./value-fit.mjs";
import { fitWalks, waited, gaitOf, readWalks } from "./walk-fit.mjs";
import { forkedFirst } from "./spans.mjs";
import { fitTries, readTries } from "./ground-fit.mjs";
import { fitPrior, priorLaid, readPrior } from "./prior-fit.mjs";
import { fitFalls, fitLandings, readFalls } from "./fall-fit.mjs";
import { CLIP, downOf, fitBrings, lifeLaid, lifeLists, readBrings } from "./option-life-correction-fit.mjs";
import { fitGoes, readGoes } from "./foe-movement-fit.mjs";
import { fitStrikes, readStrikes } from "./strike-fit.mjs";
import { packedJoint } from "./joint-trees.mjs";
import { downRates, fitPressure, pressureAsset, readPressure } from "./pressure-fit.mjs";
import { phaseTrees } from "../../src/minds/option/predictions/exchange/pressure-model.ts";
import { stateOnly, stateValueModels } from "../../src/minds/option/predictions/value/state-value.ts";
import { playedOnce } from "../skills/profile-origin.mjs";
import { jointAt } from "../../src/core/data/joint-trees.ts";
import { treesAt } from "../../src/minds/option/predictions/value/boosted-trees.ts";
import { unpackedTrees } from "../../src/core/data/heap-trees.ts";
import { WALK_FEATURES, walkGaits } from "../../src/minds/option/predictions/walk-arrival-time.ts";
import { PRIOR_TARGETS, validSearchOrderPrior } from "../../src/minds/option/predictions/search-order-prior.ts";
import { FALL_FEATURES, validFallRate } from "../../src/minds/option/predictions/fall-rate.ts";
import { LIFE_LINES, lifeFeaturesOf, lifeTrees, lineLifeFeaturesOf, validOptionLifeCorrection } from "../../src/minds/option/predictions/option-life-correction.ts";
import { STRIKE_FEATURES, STRIKE_OUTCOMES, validStrikeOutcome } from "../../src/minds/option/predictions/strike-outcome.ts";
import { goingFeaturesOf, validFoeMovement } from "../../src/minds/option/predictions/foe-movement.ts";
import { bodyWords, sideBody } from "./bodies.mjs";
import { CLINCH } from "../../src/minds/option/predictions/by-hand.ts";
import { aboutOf, BUDGET, COMPACT, heldOutBest, keyed, keyMeans, near, nearAll, originOf, packed, rowSetOf, sizeOf } from "./compact.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

/**
 * **What is fitted from the record**: each its name, the asset the game reads it from, how it is
 * fitted to the states of the record's matchups (`statesOf`), and what an asset reads of the same
 * states held out (`inPlace`, `label` naming the asset read: the asset in place unless given). A
 * fit is one model of every matchup it is given, each body reading it against any foe among its
 * bodies (`fittedOn`), so a new body needs bouts against its mirror and one other, never against
 * every body. The goings are read against a search that carries the foe `carry` s on. A fit, its trees grown
 * as `grow` asks over its own, gives the asset of so many trees (`make(count)`) up to its `rounds`
 * (`COMPACT`'s where it names none), and where it makes
 * one the asset of its naive predictor, the one its score is read over (`scoreOf`), for a data
 * version to take where the fit reads no better (`hub/predictors.mjs`). One with `rows` gives the
 * rows it is fitted and scored on, each a plain object, for another booster to fit the same; one
 * with `identity` says what its trees read by what an Option is, and of Options never fitted on.
 * One with `laid` lays its rows out typed and shared (made once a record), and fits and reads
 * from them alone (`fitLaid`, given what the record says of itself, `aboutOf`; `readLaid`), so
 * its learning curves' settings are each fitted in a worker of its own at once (`curvesOf`).
 * `strikers`, where given, are the fighters whose strikes the strikes' fits read alone: those that
 * hold a skill as it is set now, where the record holds it set otherwise too.
 */
export function fitsOf({ carry, strikers }) {
  /** The strikes of `skill` a strike's fit reads: every fighter's, or, `strikers` given, those they threw. */
  const thrown = (record, skill) => record.strikes.filter((one) => one.skill === skill && (!strikers || strikers.includes(one.by)));
  return [{
    key: "state-value",
    name: "the state value (assets/minds/state-value.json)",
    asset: "assets/minds/state-value.json",
    // It reads the two bodies alone: a value that read the Options on offer changed with what a Mind holds, the bodies where they were.
    async fit(record, say, grow) {
      const features = stateOnly(stateSet()), fit = await fitValue(statesBy(record.states, features), features.length, (line) => say(`  ${line}`), grow);
      return { make: valueAsset(fit, originOf(aboutOf(record), "states", fit.fitted, fit.held), aboutOf(record).bodies, features) };
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (JSON.stringify(value.horizons) !== JSON.stringify(HORIZONS)) return say(`  the asset in place reads other horizons (${value.horizons.join(", ")} s)`);
      if (!value.features.every((name) => stateSet().includes(name))) return say("  the asset in place reads other features");
      say(`  ${label}, on the same states:`);
      return readValue(stateValueModels(value), statesBy(record.states, value.features), treesAt, (line) => say(`  ${line}`));
    },
  }, {
    key: "walk-arrival-time",
    name: "the walk arrival time (assets/minds/walk-arrival-time.json)",
    asset: "assets/minds/walk-arrival-time.json",
    async fit(record, say, grow) {
      const F = WALK_FEATURES.length;
      const { gaits, over, means, seconds, speed, fitted, held } = await fitWalks(waited(record.walks), F, (line) => say(`  ${line}`), record.forkedWalks, grow);
      const origin = originOf(aboutOf(record), "walks", fitted, held), bodies = aboutOf(record).bodies, keys = gaits.map((_, key) => key);
      const of = (forests) => ({ origin, bodies, features: WALK_FEATURES,
        gaits: Object.fromEntries(gaits.map((gait, key) => [gait, { over: nearAll(over[key]), key }])), ...forests });
      // Its naive predictor: each gait's mean seconds and speed over the walks it was fitted to.
      const naive = of({ seconds: { feature: F, keys, forest: keyMeans(F, keys, means.map(([one]) => one)) },
        speed: { feature: F, keys, forest: keyMeans(F, keys, means.map(([, one]) => one)) } });
      return { make: (count) => of({ seconds: keyed(seconds, F, keys, count), speed: keyed(speed, F, keys, count) }),
        naive: { ...naive, origin: `${origin}; each gait's mean alone` } };
    },
    // A gait the record walked none of keeps its trees before, their base alone: a fit replaces only what it read.
    keeps(was, made) {
      const before = walkGaits(unpackedTrees(was)), kept = Object.keys(before).filter((gait) => !(gait in made.gaits));
      return kept.length ? { ...made, origin: `${made.origin}; ${kept.join(", ")} kept at the base before`, gaits: { ...made.gaits,
        ...Object.fromEntries(kept.map((gait) => [gait, { over: before[gait].over, seconds: { base: near(before[gait].seconds.base), trees: [] },
          speed: { base: near(before[gait].speed.base), trees: [] } }])) } } : made;
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      say(`  ${label}, on the same states:`);
      return readWalks(walkGaits(value), forkedFirst(waited(record.walks), record.forkedWalks, WALK_FEATURES.length, gaitOf).states, treesAt, (line) => say(`  ${line}`));
    },
  }, {
    key: "ground-try-outcome",
    name: "the ground try outcome (assets/minds/ground-try-outcome.json)",
    asset: "assets/minds/ground-try-outcome.json",
    fit(record, say) {
      const { ways, fitted, held } = fitTries(record.tries, (line) => say(`  ${line}`), record.forkedTries);
      const asset = { origin: originOf(aboutOf(record), "tries", fitted, held), bodies: aboutOf(record).bodies, ways: nearAll(ways) };
      return { make: () => asset };
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      say(`  ${label}, on the same tries:`);
      return readTries(value.ways, record.tries, (line) => say(`  ${line}`));
    },
  }, {
    key: "search-order-prior",
    name: "the search-order prior (assets/minds/search-order-prior.json)",
    asset: "assets/minds/search-order-prior.json",
    laid: (record) => priorRoots(record),
    fitLaid(laid, about, say, grow, threads) {
      const { targets, fitted, held } = fitPrior(laid, priorSet().indexOf("price"), PRIOR_TARGETS, (line) => say(`  ${line}`), grow, threads);
      const origin = originOf(about, "roots", fitted, held);
      return { make: (count) => ({ origin, bodies: about.bodies, features: priorSet(),
        targets: Object.fromEntries(Object.entries(targets).map(([target, trees]) => [target, packed(trees, count)])) }) };
    },
    fit(record, say, grow) {
      return this.fitLaid(this.laid(record), aboutOf(record), say, grow);
    },
    // Each root: its lines' features, the line taken (null where none was), its weight and whether held out.
    rows(record) {
      const F = priorSet().length;
      return record.priors.flatMap((row) => {
        let at = 0;
        return [...row.sizes].map((size) => {
          const lines = Array.from({ length: size }, (_, k) => [...row.x.subarray((at + k) * F, (at + k + 1) * F)].map((one) => Number(one.toPrecision(7))));
          const took = [...row.targets.took.subarray(at, at + size)], picked = took.indexOf(1);
          at += size;
          return { features: priorSet(), lines, took: Number.isNaN(took[0]) ? null : picked, weight: row.weight, held: row.held };
        });
      });
    },
    readLaid(value, laid, say) {
      return readPrior(value.targets, laid, PRIOR_TARGETS, treesAt, (line) => say(`  ${line}`));
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (!validSearchOrderPrior(value)) return say("  the asset in place reads other features");
      say(`  ${label}, on the same roots:`);
      return this.readLaid(value, this.laid(record), say);
    },
  }, {
    key: "fall-rate",
    name: "the fall rate (assets/minds/fall-rate.json)",
    asset: "assets/minds/fall-rate.json",
    fit(record, say, grow) {
      const { rate, fitted, held } = fitFalls(record.falls, FALL_FEATURES.length, { apart: FALL_FEATURES.indexOf("apart"), clinch: CLINCH }, (line) => say(`  ${line}`), grow);
      const lands = nearAll(fitLandings(record.landings, (line) => say(`  ${line}`))), origin = originOf(aboutOf(record), "tries", fitted, held), bodies = aboutOf(record).bodies;
      return { make: (count) => ({ origin, bodies, features: FALL_FEATURES, rate: packed(rate, count), lands }) };
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (!validFallRate(value)) return say("  the asset in place reads other features");
      say(`  ${label}, on the same tries:`);
      return readFalls(value.rate, record.falls, treesAt, (line) => say(`  ${line}`));
    },
  }, {
    key: "option-life-correction",
    name: "the option life correction (assets/minds/option-life-correction.json)",
    asset: "assets/minds/option-life-correction.json",
    // What the Option is read by its kind and its own numbers, by its name too where `names`, and
    // the Options named in `without` held out whole (`identity`); read by `lists` where given; of
    // the Option, what `line` names (`LIFE_LINES`): its features those alone; an explored root's
    // chance multiplying its weight no more than `clip` (`CLIP`).
    laid(record, { names = false, without = new Set(), lists, line = "priced", clip = CLIP } = {}) {
      const kept = lifeLaids(record), key = JSON.stringify([names, [...without], lists ?? null, line, clip]);
      if (!kept.has(key)) {
        const { states } = lifeRoots(record), all = lifeFeaturesOf(stateSet()), at = lineLifeFeaturesOf(line)(stateSet()).map((name) => all.indexOf(name));
        const roots = line === "priced" ? states : states.map((one) => ({ ...one, x: at.map((k) => one.x[k]) }));
        kept.set(key, lifeLaid(roots, lists ?? lifeLists(roots, { names, without }), without, clip));
      }
      return kept.get(key);
    },
    fitLaid(laid, about, say, grow, threads) {
      const fit = fitBrings(laid, (line) => say(`  ${line}`), grow, threads), origin = originOf(about, "roots", fit.fitted, fit.held), { options, kinds } = fit;
      const features = lineLifeFeaturesOf(grow?.line ?? "priced")(stateSet());
      return { make: (count) => ({ origin, bodies: about.bodies, features, reads: "the life", kinds, ...options ? { options } : {},
        dealt: keyed(fit.dealt, fit.lying, [0, 1], count), taken: keyed(fit.taken, fit.lying, [0, 1], count) }) };
    },
    fit(record, say, grow, ways) {
      const { forks, beyond } = lifeRoots(record);
      say(`  ${forks} forked roots, ${beyond} of the record's beyond their span`);
      if (grow?.line !== undefined && !(grow.line in LIFE_LINES)) throw new Error(`grow.line ${grow.line}: ${Object.keys(LIFE_LINES).join(", ")}`);
      if (grow?.clip !== undefined && !(grow.clip >= 1)) throw new Error(`grow.clip ${grow.clip}: the most an explored root's chance multiplies its weight, 1 or more`);
      return this.fitLaid(this.laid(record, { ...ways, line: grow?.line ?? "priced", clip: grow?.clip ?? CLIP }), aboutOf(record), say, grow);
    },
    rows(record) {
      return lifeRoots(record).states.map((one) => ({ features: lifeFeaturesOf(stateSet()), x: [...one.x], name: one.name, kind: one.kind, down: one.down,
        seconds: one.seconds, dealt: one.dealt, taken: one.taken, priced: one.priced, weight: one.weight, held: one.held }));
    },
    // What the Option's name adds held out to its kind and its own numbers; and on every fifth Option
    // by name held out whole, what the trees read of an Option they never saw beside its price.
    identity(record, say) {
      const names = [...new Set(lifeRoots(record).states.map((one) => String(one.name)))].sort(), about = aboutOf(record);
      const without = new Set(names.filter((_, k) => k % 5 === 0)), made = (laid) => unpackedTrees(this.fitLaid(laid, about, () => {}).make(COMPACT.rounds));
      for (const named of [false, true]) {
        const laid = this.laid(record, { names: named }), apart = this.laid(record, { names: named, without });
        const held = this.readLaid(made(laid), laid, () => {}).score, whole = this.readLaid(made(apart), apart, () => {}, (k) => apart.whole[k] === 1);
        say(`  ${named ? "kind, name" : "kind"} and the Option's numbers: held out ${held?.toFixed(3)}; on ${without.size} of ${names.length} Options held out whole`
          + ` (${whole.rows} roots), the trees read ${whole.score?.toFixed(3)}, the price 0`);
      }
    },
    readLaid(value, laid, say, keep) {
      const { standing, lying } = lifeTrees(value);
      return readBrings({ ...standing, lying, reads: value.reads }, laid, treesAt, (line) => say(`  ${line}`), keep);
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (!validOptionLifeCorrection(value)) return say("  the asset in place reads other features, or the bringing itself");
      say(`  ${label}, on the same roots:`);
      const line = Object.keys(LIFE_LINES).find((one) => JSON.stringify(value.features) === JSON.stringify(lineLifeFeaturesOf(one)(stateSet()))) ?? "priced";
      return this.readLaid(value, this.laid(record, { lists: { kinds: value.kinds, options: value.options }, line }), say);
    },
  }, {
    key: "foe-movement",
    name: "the foe movement (assets/minds/foe-movement.json)",
    asset: "assets/minds/foe-movement.json",
    async fit(record, say, grow) {
      const F = goingFeaturesOf(stateSet()).length, { horizons, along, across, fitted, held } = await fitGoes(record.goes, F, (line) => say(`  ${line}`), grow);
      const origin = originOf(aboutOf(record), "roots", fitted, held), bodies = aboutOf(record).bodies;
      return { make: (count) => ({ origin, bodies, features: goingFeaturesOf(stateSet()), horizons,
        along: keyed(along, F, horizons, count), across: keyed(across, F, horizons, count) }) };
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (!validFoeMovement(value)) return say("  the asset in place reads other features");
      say(`  ${label}, on the same roots:`);
      return readGoes({ ...value, ...foeGoings(value) }, record.goes, carry, treesAt, (line) => say(`  ${line}`));
    },
  }, ...Object.entries(STRIKE_OUTCOMES).map(([skill, key]) => ({
    key,
    name: `what ${skill} brings (assets/minds/${key}.json)`,
    asset: `assets/minds/${key}.json`,
    async fit(record, say, grow) {
      const made = fitStrikes(thrown(record, skill), (line) => say(`  ${line}`), grow);
      const origin = originOf(aboutOf(record), "strikes", made.fitted, made.held), bodies = aboutOf(record).bodies;
      const { starts, exit, left, down } = nearAll({ starts: made.starts, exit: made.exit, left: made.left, down: made.down });
      return { rounds: made.rounds, make: (count) => ({ origin, bodies, features: STRIKE_FEATURES, trees: packedJoint(made.trees, count), starts, exit, left, down }) };
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (!validStrikeOutcome(value)) return say("  the asset in place reads other features");
      say(`  ${label}, on the same strikes:`);
      return readStrikes(value, thrown(record, skill), jointAt, (line) => say(`  ${line}`));
    },
    // Each strike: who threw it and after what, what the fit reads of it, and what it brought.
    rows(record) {
      return Array.from(thrown(record, skill), ({ by, before, held, weight, x, seconds, dealt, taken, down }) => ({ by, before, held, weight, x: Array.from(x), seconds, dealt, taken, down }));
    },
  })), {
    key: "foe-pressure",
    name: "the foe pressure (assets/minds/foe-pressure.json)",
    asset: "assets/minds/foe-pressure.json",
    async fit(record, say, grow) {
      const fit = await fitPressure(record.pressure, (line) => say(`  ${line}`), grow);
      return { make: pressureAsset(fit, originOf(aboutOf(record), "moments", fit.fitted, fit.held), aboutOf(record).bodies, downRates(record.exposures)) };
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (JSON.stringify(value.horizons) !== JSON.stringify(PRESSURE_HORIZONS)) return say(`  the asset in place reads other horizons (${value.horizons.join(", ")} s)`);
      say(`  ${label}, on the same moments:`);
      const trees = phaseTrees(value), phases = Object.fromEntries(Object.entries(value.phases).map(([phase, one]) => [phase, { ...one, models: trees[phase] }]));
      return readPressure(phases, record.pressure, treesAt, (line) => say(`  ${line}`));
    },
  }];
}

/** `states` (`statesOf`), each read by `features` alone, a part of the set the record's rows were read by (`stateSet`). */
function statesBy(states, features) {
  const places = features.map((name) => stateSet().indexOf(name));
  return states.map((one) => ({ ...one, x: places.map((k) => one.x[k]) }));
}

/** **What `make` gives of each record**, made once a record and kept while it is. */
function perRecord(make) {
  const made = new WeakMap();
  return (record) => made.has(record) ? made.get(record) : made.set(record, make(record)).get(record);
}

/**
 * **The roots the life's trees read of `record`** (`forkedFirst`): its forks' (`forkedBringsOf`)
 * and its own beyond their span (`bringsOf`), and how many of each.
 */
const lifeRoots = perRecord((record) => {
  const { states, beyond } = forkedFirst(record.brings, record.forkedBrings, lifeFeaturesOf(stateSet()).length, downOf);
  return { states, forks: record.forkedBrings.length, beyond: beyond.length };
});

/** **Each way the life's roots of a record were laid out** (`lifeLaid`), by what they were laid out by. */
const lifeLaids = perRecord(() => new Map());

/** **`record`'s roots as the prior reads them** (`priorLaid`). */
const priorRoots = perRecord((record) => priorLaid(record.priors, priorSet().length, PRIOR_TARGETS));

/**
 * **One fit run whole**: `fit` (one of `fitsOf`'s) fitted to `record` (`statesOf`), after what the
 * asset in place reads of the same states, and written where `write`. Where the record holds more
 * than one matchup, the fit and the asset in place are each read on each matchup's states alone
 * (unless not `each`), so a fit that serves one matchup worse is seen there; what the asset in
 * place holds that the fit read none of is kept where the fit says how (`keeps`). It says what it
 * does through `say`, and gives what the asset in place read of the record's held-out states
 * (`inPlace`) and what the refit did (`refit`): each its lines said, and its `score` over the naive
 * predictor its fit names on those states and how many it read (`rows`, `scoreOf`), the refit
 * read on them as the asset in place is; where the fit makes a naive form (`naive`), its score too;
 * asked for `assets`, the refit and its naive form as an asset holds them (`keeps`).
 */
export async function fitOne(fit, record, { write, say, each = true, assets = false, grow = undefined }) {
  const lines = { inPlace: [], refit: [] }, into = (part) => (line) => { if (!HEADING.test(line)) lines[part].push(line.trim()); say(line); };
  say(`\n${fit.name}:`);
  const path = join(ROOT, fit.asset), was = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null, wasRead = unpackedTrees(was);
  const inPlace = (was && fit.inPlace(wasRead, record, into("inPlace"))) ?? { score: null, rows: 0 };
  say("  fitted to the record:");
  const kept = (one) => was && fit.keeps ? fit.keeps(was, one) : one, fitted = await fit.fit(record, into("refit"), grow);
  // Its trees stop where they read best held out, as many as the budget holds at most (`heldOutBest`).
  const best = heldOutBest((count) => kept(fitted.make(count)), fitted.rounds ?? COMPACT.rounds, (asset) => fit.inPlace(unpackedTrees(asset), record, () => {})?.score);
  const made = best.asset, size = sizeOf(made), madeRead = unpackedTrees(made);
  if (best.count > 0 && size > BUDGET) throw new Error(`${fit.key}: the fit takes ${size} bytes, past the ${BUDGET} an asset holds (compact.mjs)`);
  // The refit read as the asset in place is, on the same held-out rows, for its score beside the asset's.
  const refit = fit.inPlace(madeRead, record, into("refit"), `the fit as written (${best.count} trees a forest, ${size} bytes)`) ?? { score: null, rows: 0 };
  const plain = fitted.naive ? kept(fitted.naive) : null;
  const read = { inPlace: { ...inPlace, lines: lines.inPlace }, refit: { ...refit, trees: best.count, bytes: size, lines: lines.refit },
    ...plain ? { naive: fit.inPlace(unpackedTrees(plain), record, () => {}) ?? { score: null, rows: 0 } } : {},
    ...assets ? { assets: { refit: made, ...plain ? { naive: plain } : {} } } : {} };
  if (each && record.matchups.length > 1) for (const matchup of record.matchups) {
    say(`  on ${matchup.said} alone:`);
    const one = only(record, matchup.name);
    if (was) fit.inPlace(wasRead, one, say);
    fit.inPlace(madeRead, one, say, "the fit");
  }
  if (!write) { say(`  not written (--write writes ${fit.asset})`); return read; }
  writeFileSync(path, JSON.stringify(made) + "\n");
  say(`  wrote ${fit.asset}: ${made.origin}`);
  return read;
}

/**
 * **A fit's learning curves**: `fit` (one of `fitsOf`'s) fitted to `record` (`statesOf`) as each of
 * `settings` grows its trees (`grow`: depth, rate and rounds over its own), with no budget (each
 * `curveOf`), its held-out score read at each of `counts` no more than its rounds, and at its
 * rounds; each with the bytes its asset takes so (`sizeOf`). A fit with `laid` rows has its
 * settings fitted at once, each in a worker of its own (`curve-worker.mjs`, as many as the machine
 * has threads, the threads shared among them) over the same rows, shared, not copied; another's
 * one after another. Says each setting's line through `say`.
 */
export async function curvesOf(fit, record, settings, counts, say, { carry } = {}) {
  let reads;
  if (fit.laid) {
    const laid = fit.laid(record), about = aboutOf(record), lanes = Math.min(settings.length, defaultThreads()), most = largestArray(laid);
    if (most >= 2 ** 32) throw new Error(`${fit.key}'s rows hold an array of ${most} bytes: one posted to a worker past 4 GB arrives cut short (Node 24)`);
    const threads = Math.max(1, Math.floor(defaultThreads() / lanes));
    reads = await workerJobs(settings.map((grow) => ({ key: fit.key, carry, laid, about, grow, counts, threads })),
      { lanes, create: () => new Worker(new URL("./curve-worker.mjs", import.meta.url)) });
  } else {
    reads = [];
    for (const grow of settings) reads.push(await curveOf(fit, record, grow, counts));
  }
  return settings.map((grow, k) => {
    const read = reads[k];
    say(`  depth ${grow.depth}, rate ${grow.rate}: ${read.map((one) => `${one.count} ${one.score?.toFixed(3) ?? "-"}`).join(", ")}`
      + ` (${read.at(-1).bytes} bytes at ${read.at(-1).count})`);
    return { grow, read };
  });
}

/** The bytes of the largest typed array in `value`, through its arrays and objects. */
const largestArray = (value) => ArrayBuffer.isView(value) ? value.byteLength
  : value && typeof value === "object" ? Math.max(0, ...Object.values(value).map(largestArray)) : 0;

/**
 * **One setting's learning curve** (`curvesOf`): `fit` with its trees grown as `grow` asks, its
 * held-out score and its asset's bytes at each of `counts` no more than its rounds, and at its
 * rounds; of `record` (`statesOf`), or where `fit` has `laid` rows, of `laid` itself (what the
 * record says of itself `about`, its passes on `threads` threads).
 */
export async function curveOf(fit, record, grow, counts, { laid, about, threads } = {}) {
  const fitted = laid ? await fit.fitLaid(laid, about, () => {}, grow, threads) : await fit.fit(record, () => {}, grow);
  return [...new Set([...counts.filter((one) => one < grow.rounds), grow.rounds])].map((count) => {
    const asset = fitted.make(count), value = unpackedTrees(asset);
    return { count, score: (laid ? fit.readLaid(value, laid, () => {}) : fit.inPlace(value, record, () => {}))?.score ?? null, bytes: sizeOf(asset) };
  });
}

/** The line an asset's reading begins with, naming it (`inPlace`'s `label`): said, not read. */
const HEADING = /, on the same \w+:$/;

/** What `statesOf` reads, each item of it marked with its matchup's folder. */
const READ = Object.freeze([...ITEMS, "forkedWalks", "forkedTries", "forkedBrings"]);

/** `record` (`statesOf`) with only the matchup kept in the folder `name`. */
const only = (record, name) => ({ ...record, matchups: record.matchups.filter((one) => one.name === name),
  ...Object.fromEntries(READ.map((kind) => [kind, record[kind].filter((one) => one.matchup === name)])) });

/**
 * **The record's states for the fits** of `matchups` (each its entrants' `ids`, its folder's `name`
 * in the record and how it is `said`; `matchupsIn`): each root as the state value reads it, both
 * sides', with what followed it over each horizon, and each state of a walk that arrived
 * (`walksOf`), each try on the ground (`triesOf`), each root as the prior reads one (`priorRootsOf`),
 * and so on for each fit, each read only where `asked` names its fit, and each marked with its
 * matchup; whether its bout is held out (`HELD`), and its weight (`weightsOf`); with the bodies,
 * the bouts, the Minds that played and how many roots the rows hold; and the forks of each matchup's
 * bank each fit reads (`FORKED`). A matchup marked `newest` gives the rows of its newest play alone
 * (`playOf`). Each matchup's rows are kept as read (`keptRows`, by the code that reads them and
 * what is asked), and only those not kept are read, each matchup in a worker of its own
 * (`matchupRows`), as many at once as the machine has lanes; each said through `say` as it is read.
 * Only rows recorded by `before` (an ISO time) where given, so a refit read again reads the same
 * rows while bouts are recorded.
 */
export async function statesOf(named, asked, say = () => {}, before = undefined) {
  const matchups = await Promise.all(named.map(newestOf)), code = codeOf();
  const pool = workerJobPool({ lanes: Math.max(1, Math.min(matchups.length, defaultLanes())), create: () => new Worker(new URL("./rows-worker.mjs", import.meta.url)) });
  let done = 0, read;
  try {
    // Each matchup's rows as kept (`keptRows`), only those not kept read, in a worker (`matchupRows`); its rows by `before` taken here, so all are kept.
    read = await Promise.all(matchups.map(async (matchup) => {
      const about = { code, asked: [...asked].sort(), state: process.env.AUTO_RPG_STATE_SET ?? null, prior: process.env.AUTO_RPG_PRIOR_SET ?? null,
        play: matchup.newest ? matchup.play : null };
      const got = await keptRows({ file: keptFile(about, matchup.name), folder: join(RECORD, matchup.name), stamp: bankStamp(matchup), read: async (how) => {
        const [one] = await pool.run([{ matchup, asked, ...how }]);
        return { rows: one.rows, counts: one.counts, forked: Object.fromEntries(FORKED.map((kind) => [kind, one[kind]])) };
      } });
      say(`  read ${matchup.name} (${++done} of ${matchups.length}): ${got.rows.length} rows, ${got.read} of them anew`);
      return { rows: before === undefined ? got.rows : got.rows.filter((row) => row.date <= before), ...got.forked };
    }));
  } finally {
    await pool.close();
  }
  const rows = read.flatMap((one) => one.rows), rowSet = rowSetOf(rows);
  say(`  ${rows.length} rows of ${matchups.length} matchups read (rows ${rowSet}); gathering them`);
  const forked = Object.fromEntries(FORKED.map((kind) => [kind, rowsOf(joinColumns(read.map((one) => one[kind])))]));
  const parts = Object.fromEntries(ITEMS.map((kind) => [kind, []])), bodies = new Map(), bouts = new Set(), played = [], commits = new Set(), protocols = new Set();
  let held = 0, roots = 0;
  // Each matchup's rows weighed among themselves: `weightsOf` halves a play for each newer play of its own matchup.
  const weights = new Map(matchups.flatMap(({ name }) => {
    const of = rows.filter((row) => row.matchup === name), weighed = weightsOf(of);
    return of.map((row, i) => [row, weighed[i]]);
  }));
  for (const row of rows) {
    const weight = weights.get(row), out = HELD(row.bout);
    for (const side of Object.values(row.sides)) { bodies.set(bodyWords(sideBody(side)), sideBody(side)); played.push(side.played); }
    bouts.add(row.key); protocols.add(row.bout.split("/")[0]); commits.add(`${row.commit}${row.changed ? " with build inputs changed" : ""}`);
    if (out) held++;
    roots += row.roots;
    for (const kind of ITEMS) {
      const { n } = row[kind];
      if (n > 0) parts[kind].push(withColumns(row[kind], { held: sameColumn(out, n), weight: sameColumn(weight, n), matchup: sameColumn(row.matchup, n) }));
    }
  }
  // Each kind's items, every row's end to end, as columns read as a list (`rowsOf`).
  const items = Object.fromEntries(ITEMS.map((kind) => [kind, rowsOf(joinColumns(parts[kind]))]));
  return { matchups, ...items, ...forked, bodies, bouts, rowSet, held, roots, protocols: [...protocols].sort(),
    played: playedOnce(played), commits: [...commits] };
}

/** Its bank's runs as they stand (`bankFor`), for its forks kept (`keptRows`): their file, size and time; null with none. */
function bankStamp(matchup) {
  if (matchup.newest && !matchup.game) return null;
  try {
    const file = join(bankFor([matchup.ids[0], matchup.ids[1] ?? matchup.ids[0]], matchup.newest ? matchup.game : undefined), "runs.jsonl");
    const { size, mtimeMs } = statSync(file);
    return `${file} ${size} ${mtimeMs}`;
  } catch {
    return null;
  }
}

/**
 * `matchup` as the fits read it: where it is marked `newest`, with the game its newest play was played
 * on (`playOf`; null where a build input differed), so only that play's rows are read and only a
 * bank made on that game is forked from.
 */
async function newestOf(matchup) {
  if (!matchup.newest) return matchup;
  let last = null;
  for await (const row of rowsIn(join(RECORD, matchup.name))) if (!last || row.date > last.date) last = { date: row.date, play: playOf(row) };
  const [game] = last ? JSON.parse(last.play) : [null];
  return { ...matchup, play: last?.play ?? null, game: game?.endsWith(" changed") ? null : game };
}
