/**
 * **The measuring command's fits** (`measure.mjs`): what is fitted from a matchup's record, each
 * saying what it does through the `say` it is given; the record's states each reads (`statesOf`);
 * and one fit run whole (`fitOne`), as each fit's worker runs it (`fit-worker.mjs`).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { playOf, readingOf, RECORD, rowsIn, weightsOf } from "./record.mjs";
import { fitValue, followed, HORIZONS, readValue, valueAsset } from "./value-fit.mjs";
import { fitWalks, forkedWalksOf, gaitOf, readWalks, walksOf } from "./walk-fit.mjs";
import { forkedFirst } from "./spans.mjs";
import { fitTries, forkedTriesOf, readTries, triesOf } from "./ground-fit.mjs";
import { runsOf } from "./runs.mjs";
import { fitPrior, priorRootsOf, readPrior } from "./prior-fit.mjs";
import { fallTriesOf, fitFalls, fitLandings, landingsOf, readFalls } from "./fall-fit.mjs";
import { bringsOf, downOf, fitBringsBoth, forkedBringsOf, identified, readBrings } from "./option-life-correction-fit.mjs";
import { fitGoes, goesOf, readGoes } from "./foe-movement-fit.mjs";
import { fitPressure, PRESSURE_HORIZONS, pressureAsset, readPressure, rowMomentsOf } from "./pressure-fit.mjs";
import { phaseTrees } from "../../src/minds/option/predictions/exchange/pressure-model.ts";
import { FEATURES, featuresOf, stateValueModels } from "../../src/minds/option/predictions/value/state-value.ts";
import { playedOnce } from "../skills/profile-origin.mjs";
import { treesAt } from "../../src/minds/option/predictions/value/boosted-trees.ts";
import { unpackedTrees } from "../../src/core/data/heap-trees.ts";
import { WALK_FEATURES, walkFeatures, walkGaits } from "../../src/minds/option/predictions/walk-arrival-time.ts";
import { drainOf, GAME_ENDS } from "../../src/game/arena/end-rule.ts";
import { PRIOR_FEATURES, PRIOR_TARGETS, priorFeatures, validSearchOrderPrior } from "../../src/minds/option/predictions/search-order-prior.ts";
import { FALL_FEATURES, fallFeatures, validFallRate } from "../../src/minds/option/predictions/fall-rate.ts";
import { lifeTrees, OPTION_LIFE_FEATURES, optionLifeFeatures, validOptionLifeCorrection } from "../../src/minds/option/predictions/option-life-correction.ts";
import { FOE_MOVEMENT_FEATURES, foeGoings, frameOf, foeMovementFeatures, validFoeMovement } from "../../src/minds/option/predictions/foe-movement.ts";
import { bodyWords, sideBody } from "./bodies.mjs";
import { CLINCH } from "../../src/minds/option/predictions/by-hand.ts";
import { scoreOf } from "./score.mjs";
import { BUDGET, COMPACT, heldOutBest, keyed, keyMeans, near, nearAll, originOf, packed, sizeOf } from "./compact.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
/** What the tournament's bouts drained of each side's life by a clock: they are played under the game's end rules. */
const drained = drainOf(GAME_ENDS);

/**
 * **What is fitted from the record**: each its name, the asset the game reads it from, how it is
 * fitted to the states of the record's matchups (`statesOf`), and what an asset reads of the same
 * states held out (`inPlace`, `label` naming the asset read: the asset in place unless given). A
 * fit is one model of every matchup it is given, each body reading it against any foe among its
 * bodies (`fittedOn`), so a new body needs bouts against its mirror and one other, never against
 * every body. The goings are read against a search that carries the foe `carry` s on. One marked
 * `unasked: false` is fitted only where it is named (`measure`'s `--fits`). A fit, its trees grown
 * as `grow` asks over its own, gives the asset of so many trees (`make(count)`), and where it makes
 * one the asset of its naive predictor, the one its score is read over (`scoreOf`), for a data
 * version to take where the fit reads no better (`hub/predictors.mjs`). One with `rows` gives the
 * rows it is fitted and scored on, each a plain object, for another booster to fit the same; one
 * with `identity` says what its trees read by what an Option is, and of Options never fitted on.
 */
export function fitsOf({ carry }) {
  return [{
    key: "state-value",
    name: "the state value (assets/minds/state-value.json)",
    asset: "assets/minds/state-value.json",
    async fit(record, say, grow) {
      const fit = await fitValue(record.states, FEATURES.length, (line) => say(`  ${line}`), grow);
      return { make: valueAsset(fit, originOf(record, "states", fit.fitted, fit.held), bodiesOf(record)) };
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (JSON.stringify(value.horizons) !== JSON.stringify(HORIZONS)) return say(`  the asset in place reads other horizons (${value.horizons.join(", ")} s)`);
      say(`  ${label}, on the same states:`);
      return readValue(stateValueModels(value), record.states, treesAt, (line) => say(`  ${line}`));
    },
  }, {
    key: "walk-arrival-time",
    name: "the walk arrival time (assets/minds/walk-arrival-time.json)",
    asset: "assets/minds/walk-arrival-time.json",
    async fit(record, say, grow) {
      const forked = forkedOf(record.matchups, (line) => forkedWalksOf(line, walkFeatures)), F = WALK_FEATURES.length;
      const { gaits, over, means, seconds, speed, fitted, held } = await fitWalks(record.walks, F, (line) => say(`  ${line}`), forked.rows, grow);
      const origin = originOf(record, "walks", fitted, held), bodies = bodiesOf(record), keys = gaits.map((_, key) => key);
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
      return readWalks(walkGaits(value), forkedFirst(record.walks, forkedOf(record.matchups, (line) => forkedWalksOf(line, walkFeatures)).rows, WALK_FEATURES.length, gaitOf).states, treesAt, (line) => say(`  ${line}`));
    },
  }, {
    key: "ground-try-outcome",
    name: "the ground try outcome (assets/minds/ground-try-outcome.json)",
    asset: "assets/minds/ground-try-outcome.json",
    fit(record, say) {
      const { ways, fitted, held } = fitTries(record.tries, (line) => say(`  ${line}`), forkedOf(record.matchups, forkedTriesOf).rows);
      const asset = { origin: originOf(record, "tries", fitted, held), bodies: bodiesOf(record), ways: nearAll(ways) };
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
    fit(record, say, grow) {
      const { targets, fitted, held } = fitPrior(record.priors, PRIOR_FEATURES.length, PRIOR_FEATURES.indexOf("price"), PRIOR_TARGETS, (line) => say(`  ${line}`), grow);
      const origin = originOf(record, "roots", fitted, held), bodies = bodiesOf(record);
      return { make: (count) => ({ origin, bodies, features: PRIOR_FEATURES,
        targets: Object.fromEntries(Object.entries(targets).map(([target, trees]) => [target, packed(trees, count)])) }) };
    },
    // Each root: its lines' features, the line taken (null where none was), its weight and whether held out.
    rows(record) {
      const F = PRIOR_FEATURES.length;
      return record.priors.flatMap((row) => {
        let at = 0;
        return [...row.sizes].map((size) => {
          const lines = Array.from({ length: size }, (_, k) => [...row.x.subarray((at + k) * F, (at + k + 1) * F)]);
          const took = [...row.targets.took.subarray(at, at + size)], picked = took.indexOf(1);
          at += size;
          return { features: PRIOR_FEATURES, lines, took: Number.isNaN(took[0]) ? null : picked, weight: row.weight, held: row.held };
        });
      });
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (!validSearchOrderPrior(value)) return say("  the asset in place reads other features");
      say(`  ${label}, on the same roots:`);
      return readPrior(value.targets, record.priors, PRIOR_FEATURES.length, PRIOR_TARGETS, treesAt, (line) => say(`  ${line}`));
    },
  }, {
    key: "fall-rate",
    name: "the fall rate (assets/minds/fall-rate.json)",
    asset: "assets/minds/fall-rate.json",
    fit(record, say, grow) {
      const { rate, fitted, held } = fitFalls(record.falls, FALL_FEATURES.length, { apart: FALL_FEATURES.indexOf("apart"), clinch: CLINCH }, (line) => say(`  ${line}`), grow);
      const lands = nearAll(fitLandings(record.landings, (line) => say(`  ${line}`))), origin = originOf(record, "tries", fitted, held), bodies = bodiesOf(record);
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
    // What the Option is read by its kind and its own numbers; by its name too where `names` (`identity`).
    fit(record, say, grow, { names = false } = {}) {
      const forked = forkedOf(record.matchups, (line) => forkedBringsOf(line, optionLifeFeatures, readingOf));
      const fit = fitBringsBoth(record.brings, OPTION_LIFE_FEATURES.length, (line) => say(`  ${line}`), forked.rows, { grow, names });
      const origin = originOf(record, "roots", fit.fitted, fit.held), bodies = bodiesOf(record), { options, kinds } = fit;
      return { make: (count) => ({ origin, bodies, features: OPTION_LIFE_FEATURES, reads: "the life", kinds, ...options ? { options } : {},
        dealt: keyed(fit.dealt, fit.lying, [0, 1], count), taken: keyed(fit.taken, fit.lying, [0, 1], count) }) };
    },
    rows(record) {
      const forked = forkedOf(record.matchups, (line) => forkedBringsOf(line, optionLifeFeatures, readingOf));
      return forkedFirst(record.brings, forked.rows, OPTION_LIFE_FEATURES.length, downOf).states.map((one) => ({ features: OPTION_LIFE_FEATURES,
        x: [...one.x], name: one.name, kind: one.kind, down: one.down, seconds: one.seconds, dealt: one.dealt, taken: one.taken, priced: one.priced,
        weight: one.weight, held: one.held }));
    },
    // What the Option's name adds held out to its kind and its own numbers; and on every fifth Option
    // by name held out whole, what the trees read of an Option they never saw beside its price.
    identity(record, say) {
      const F = OPTION_LIFE_FEATURES.length, forked = forkedOf(record.matchups, (line) => forkedBringsOf(line, optionLifeFeatures, readingOf)).rows;
      const all = forkedFirst(record.brings, forked, F, downOf).states, names = [...new Set(all.map((one) => String(one.name)))].sort();
      const without = new Set(names.filter((_, k) => k % 5 === 0));
      for (const named of [false, true]) {
        const made = this.fit(record, () => {}, {}, { names: named }).make(COMPACT.rounds);
        const held = this.inPlace(unpackedTrees(made), record, () => {}, "")?.score;
        const fit = fitBringsBoth(record.brings, F, () => {}, forked, { without, names: named }), roots = identified(all, fit).filter((one) => without.has(String(one.name)));
        let trees = 0, price = 0;
        for (const one of roots) for (const field of ["dealt", "taken"]) {
          trees += one.weight * (Math.max(0, treesAt(fit[field], [...one.x, one.down ? 1 : 0])) * one.seconds - one[field]) ** 2;
          price += one.weight * (one.priced[field] - one[field]) ** 2;
        }
        say(`  ${named ? "kind, name" : "kind"} and the Option's numbers: held out ${held?.toFixed(3)}; on ${without.size} of ${names.length} Options held out whole`
          + ` (${roots.length} roots), the trees read ${scoreOf(trees, price)?.toFixed(3)}, the price 0`);
      }
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (!validOptionLifeCorrection(value)) return say("  the asset in place reads other features, or the bringing itself");
      say(`  ${label}, on the same roots:`);
      const { standing, lying } = lifeTrees(value), forked = forkedOf(record.matchups, (line) => forkedBringsOf(line, optionLifeFeatures, readingOf));
      const roots = identified(forkedFirst(record.brings, forked.rows, OPTION_LIFE_FEATURES.length, downOf).states, value);
      // An Option the trees were not fitted on is read at its price (`readBrings`), as the game reads it.
      return readBrings({ ...standing, lying, reads: value.reads }, roots, treesAt, (line) => say(`  ${line}`));
    },
  }, {
    key: "foe-movement",
    name: "the foe movement (assets/minds/foe-movement.json)",
    asset: "assets/minds/foe-movement.json",
    async fit(record, say, grow) {
      const F = FOE_MOVEMENT_FEATURES.length, { horizons, along, across, fitted, held } = await fitGoes(record.goes, F, (line) => say(`  ${line}`), grow);
      const origin = originOf(record, "roots", fitted, held), bodies = bodiesOf(record);
      return { make: (count) => ({ origin, bodies, features: FOE_MOVEMENT_FEATURES, horizons,
        along: keyed(along, F, horizons, count), across: keyed(across, F, horizons, count) }) };
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (!validFoeMovement(value)) return say("  the asset in place reads other features");
      say(`  ${label}, on the same roots:`);
      return readGoes({ ...value, ...foeGoings(value) }, record.goes, carry, treesAt, (line) => say(`  ${line}`));
    },
  }, {
    key: "foe-pressure",
    name: "the foe pressure (assets/minds/foe-pressure.json)",
    asset: "assets/minds/foe-pressure.json",
    // Fitted from the record only where asked: its asset is fitted from strike bouts' saves (`pressure-fit.mjs`).
    unasked: false,
    async fit(record, say, grow) {
      const fit = await fitPressure(record.pressure, (line) => say(`  ${line}`), grow);
      return { make: pressureAsset(fit, originOf(record, "moments", fit.fitted, fit.held), bodiesOf(record)) };
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (JSON.stringify(value.horizons) !== JSON.stringify(PRESSURE_HORIZONS)) return say(`  the asset in place reads other horizons (${value.horizons.join(", ")} s)`);
      say(`  ${label}, on the same moments:`);
      const trees = phaseTrees(value), phases = Object.fromEntries(Object.entries(value.phases).map(([phase, one]) => [phase, { ...one, models: trees[phase] }]));
      return readPressure(phases, record.pressure, treesAt, (line) => say(`  ${line}`));
    },
  }];
}

/** The bodies `record`'s bouts played (`statesOf`), each as numbers, as an asset keeps them. */
const bodiesOf = (record) => nearAll([...record.bodies.values()]);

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
export async function fitOne(fit, record, { write, say, each = true, assets = false }) {
  const lines = { inPlace: [], refit: [] }, into = (part) => (line) => { if (!HEADING.test(line)) lines[part].push(line.trim()); say(line); };
  say(`\n${fit.name}:`);
  const path = join(ROOT, fit.asset), was = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null, wasRead = unpackedTrees(was);
  const inPlace = (was && fit.inPlace(wasRead, record, into("inPlace"))) ?? { score: null, rows: 0 };
  say("  fitted to the record:");
  const kept = (one) => was && fit.keeps ? fit.keeps(was, one) : one, fitted = await fit.fit(record, into("refit"));
  // Its trees stop where they read best held out, as many as the budget holds at most (`heldOutBest`).
  const best = heldOutBest((count) => kept(fitted.make(count)), COMPACT.rounds, (asset) => fit.inPlace(unpackedTrees(asset), record, () => {})?.score);
  const made = best.asset, size = sizeOf(made), madeRead = unpackedTrees(made);
  if (size > BUDGET) throw new Error(`${fit.key}: the fit takes ${size} bytes, past the ${BUDGET} an asset holds (compact.mjs)`);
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
 * `settings` grows its trees (`grow`: depth, rate and rounds over its own), with no budget, its
 * held-out score read at each of `counts` no more than its rounds, and at its rounds; each with
 * the bytes its asset takes so (`sizeOf`). Says each setting's line through `say`.
 */
export async function curvesOf(fit, record, settings, counts, say) {
  const curves = [];
  for (const grow of settings) {
    const fitted = await fit.fit(record, () => {}, grow), read = [];
    for (const count of [...new Set([...counts.filter((one) => one < grow.rounds), grow.rounds])]) {
      const asset = fitted.make(count);
      read.push({ count, score: fit.inPlace(unpackedTrees(asset), record, () => {})?.score ?? null, bytes: sizeOf(asset) });
    }
    say(`  depth ${grow.depth}, rate ${grow.rate}: ${read.map((one) => `${one.count} ${one.score?.toFixed(3) ?? "-"}`).join(", ")}`
      + ` (${read.at(-1).bytes} bytes at ${read.at(-1).count})`);
    curves.push({ grow, read });
  }
  return curves;
}

/** The line an asset's reading begins with, naming it (`inPlace`'s `label`): said, not read. */
const HEADING = /, on the same \w+:$/;

/** What `statesOf` reads, each item of it marked with its matchup's folder. */
const READ = Object.freeze(["states", "walks", "tries", "priors", "falls", "landings", "brings", "goes", "pressure"]);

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
 * the bouts, the Minds that played and how many roots the rows hold. A matchup marked `newest` gives
 * the rows of its newest play alone (`playOf`).
 */
export async function statesOf(named, asked) {
  const rows = [], matchups = await Promise.all(named.map(newestOf));
  for (const matchup of matchups) for await (const row of rowsIn(join(RECORD, matchup.name))) {
    if (matchup.newest && playOf(row) !== matchup.play) continue;
    const states = asked.includes("state-value") ? row.roots.map((root) => ({ x: featuresOf(readingOf(root)), after: HORIZONS.map((h) => followed(row.lives, row.end, root.side, root.t, h, drained)) })) : [];
    const falls = asked.includes("fall-rate");
    rows.push({ matchup: matchup.name, key: row.key, date: row.date, play: playOf(row), bout: `${row.protocol}/${row.index}`, sides: row.sides, commit: row.commit, changed: row.changed, roots: row.roots.length, states,
      walks: asked.includes("walk-arrival-time") ? walksOf(row, walkFeatures) : [], tries: asked.includes("ground-try-outcome") ? triesOf(row) : [], priors: asked.includes("search-order-prior") ? priorRootsOf(row, priorFeatures, readingOf) : null,
      falls: falls ? fallTriesOf(row, fallFeatures, readingOf) : [], landings: falls ? landingsOf(row) : [], brings: asked.includes("option-life-correction") ? bringsOf(row, optionLifeFeatures, readingOf, drained) : [],
      goes: asked.includes("foe-movement") ? goesOf(row, foeMovementFeatures, frameOf, readingOf) : [],
      pressure: asked.includes("foe-pressure") ? rowMomentsOf(row, sideBody, followed, drained) : [] });
  }
  const states = [], walks = [], tries = [], priors = [], falls = [], landings = [], brings = [], goes = [], pressure = [], bodies = new Map(), bouts = new Set(), played = [], commits = new Set(), protocols = new Set();
  let held = 0, roots = 0;
  // Each matchup's rows weighed among themselves: `weightsOf` halves a play for each newer play of its own matchup.
  const weights = new Map(matchups.flatMap(({ name }) => {
    const of = rows.filter((row) => row.matchup === name), weighed = weightsOf(of);
    return of.map((row, i) => [row, weighed[i]]);
  }));
  for (const row of rows) {
    const weight = weights.get(row), out = HELD(row.bout), mark = { held: out, weight, matchup: row.matchup };
    for (const side of Object.values(row.sides)) { bodies.set(bodyWords(sideBody(side)), sideBody(side)); played.push(side.played); }
    bouts.add(row.key); protocols.add(row.bout.split("/")[0]); commits.add(`${row.commit}${row.changed ? " with build inputs changed" : ""}`);
    if (out) held++;
    roots += row.roots;
    for (const state of row.states) states.push({ ...state, ...mark });
    for (const state of row.walks) walks.push({ ...state, ...mark });
    for (const one of row.tries) tries.push({ ...one, ...mark });
    if (row.priors) priors.push({ ...row.priors, ...mark });
    for (const one of row.falls) falls.push({ ...one, ...mark });
    for (const posture of row.landings) landings.push({ posture, ...mark });
    for (const one of row.brings) brings.push({ ...one, ...mark });
    for (const one of row.goes) goes.push({ ...one, ...mark });
    for (const one of row.pressure) pressure.push({ ...one, ...mark });
  }
  return { matchups, states, walks, tries, priors, falls, landings, brings, goes, pressure, bodies, bouts, held, roots, protocols: [...protocols].sort(), played: playedOnce(played), commits: [...commits] };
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

/**
 * **What `read` finds in the newest bank's forks of each of `matchups`** (`forkedTriesOf`, `forkedWalksOf`), of
 * the bank's own Options on every game it was forked on (`runsOf`, `fork-bank.mjs`'s settings),
 * under its nudges and under none (a bout's first decision as it stood, `--before`), each held out
 * as its bout is (`HELD`) and marked with its matchup; none of a matchup with no bank or no forks. Of
 * one read at its newest play alone (`newest`), only the bank made on that play's game, forked on it.
 */
function forkedOf(matchups, read) {
  const found = matchups.filter((matchup) => !matchup.newest || matchup.game).flatMap((matchup) => {
    let byNudge;
    const of = matchup.newest ? { bank: matchup.game, game: matchup.game } : { game: "every" };
    try { byNudge = [.5, 0].map((nudge) => runsOf(matchup.ids, of, { cap: 6, until: 3, nudge })); } catch { return []; }
    const rows = byNudge.flatMap((states) => [...states.values()].flatMap((line) => read(line).map((one) => ({ ...one, held: HELD(line.key.split("/").slice(0, 2).join("/")), weight: 1, matchup: matchup.name }))));
    return [{ rows, bank: byNudge[0].bank, game: byNudge[0].game }];
  });
  return { rows: found.flatMap((one) => one.rows), bank: found.map((one) => one.bank).join(" and "), game: [...new Set(found.map((one) => one.game))].join(" and ") };
}

/** The bouts held out of a fit: one condition in five, by a hash of its protocol and place, both side orders together. */
function HELD(bout) { let h = 0; for (const c of bout) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 5 === 0; }
