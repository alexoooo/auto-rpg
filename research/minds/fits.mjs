/**
 * **The measuring command's fits** (`measure.mjs`): what is fitted from a matchup's record, each
 * saying what it does through the `say` it is given; the record's states each reads (`statesOf`);
 * and one fit run whole (`fitOne`), as each fit's worker runs it (`fit-worker.mjs`).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { playOf, readingOf, RECORD, rowsIn, weightsOf } from "./record.mjs";
import { fitValue, followed, HORIZONS, readValue } from "./value-fit.mjs";
import { fitWalks, forkedWalksOf, gaitOf, readWalks, walksOf } from "./walk-fit.mjs";
import { forkedFirst } from "./spans.mjs";
import { fitTries, forkedTriesOf, readTries, triesOf } from "./ground-fit.mjs";
import { runsOf } from "./runs.mjs";
import { fitPrior, priorRootsOf, readPrior } from "./prior-fit.mjs";
import { fallTriesOf, fitFalls, fitLandings, landingsOf, readFalls } from "./fall-fit.mjs";
import { bringsOf, downOf, fitBringsBoth, forkedBringsOf, readBrings } from "./brings-fit.mjs";
import { fitGoes, goesOf, readGoes } from "./goes-fit.mjs";
import { FEATURES, featuresOf } from "../../src/minds/option/predictions/value/fitted-value.ts";
import { playedOnce } from "../skills/profile-origin.mjs";
import { treesAt } from "../../src/minds/option/predictions/value/boosted-trees.ts";
import { WALK_FEATURES, walkFeatures } from "../../src/minds/option/predictions/walk-times.ts";
import { drainOf, GAME_ENDS } from "../../src/game/arena/end-rule.ts";
import { PRIOR_FEATURES, PRIOR_TARGETS, priorFeatures, validActionPrior } from "../../src/minds/option/predictions/action-prior.ts";
import { FALL_FEATURES, fallFeatures, validFalls } from "../../src/minds/option/predictions/falls.ts";
import { BRINGS_FEATURES, bringsFeatures, validBrings } from "../../src/minds/option/predictions/brings.ts";
import { GOES_FEATURES, frameOf, goesFeatures, validGoes } from "../../src/minds/option/predictions/goes.ts";
import { bodyWords, sideBody } from "./bodies.mjs";
import { CLINCH } from "../../src/minds/option/predictions/by-hand.ts";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
/** What the tournament's bouts drained of each side's life by a clock: they are played under the game's end rules. */
const drained = drainOf(GAME_ENDS);

/**
 * **What is fitted from the record**: each its name, the asset the game reads it from, how it is
 * fitted to the states of the record's matchups (`statesOf`), and what an asset reads of the same
 * states held out (`inPlace`, `label` naming the asset read: the asset in place unless given). A
 * fit is one model of every matchup it is given, each body reading it against any foe among its
 * bodies (`fittedOn`), so a new body needs bouts against its mirror and one other, never against
 * every body. The goings are read against a search that carries the foe `carry` s on.
 */
export function fitsOf({ carry }) {
  return [{
    key: "value",
    name: "the fitted value (assets/minds/fitted-value.json)",
    asset: "assets/minds/fitted-value.json",
    async fit(record, say) {
      const { models, fitted, held } = await fitValue(record.states, FEATURES.length, (line) => say(`  ${line}`));
      const origin = `research/minds/measure.mjs: ${fitted} states of ${saidOf(record)} on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${record.matchups.map((one) => one.name).join(", ")}), ${held} held out`;
      return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: FEATURES, horizons: HORIZONS, models };
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (JSON.stringify(value.horizons) !== JSON.stringify(HORIZONS)) return say(`  the asset in place reads other horizons (${value.horizons.join(", ")} s)`);
      say(`  ${label}, on the same states:`);
      readValue(value.models, record.states, treesAt, (line) => say(`  ${line}`));
    },
  }, {
    key: "walks",
    name: "the walk times (assets/minds/walk-times.json)",
    asset: "assets/minds/walk-times.json",
    fit(record, say) {
      const forked = forkedOf(record.matchups, (line) => forkedWalksOf(line, walkFeatures)), { gaits, fitted, held, forks, recorded } = fitWalks(record.walks, WALK_FEATURES.length, (line) => say(`  ${line}`), forked.rows);
      const origin = `research/minds/measure.mjs: ${fitted} states of ${saidOf(record)}'s walks to a window that arrived, ${held} held out: `
        + (forks ? `${forks} forked at the states of its bank made at ${forked.bank}, on the game at ${forked.game}, held to their end; ${recorded} beyond their span ` : `${recorded} `)
        + `from the record, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${record.matchups.map((one) => one.name).join(", ")})`;
      return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: WALK_FEATURES, gaits };
    },
    // A gait the record walked none of keeps what was measured of it, its own origin with it: a fit replaces only what it read.
    keeps(was, made) {
      const kept = Object.entries(was.gaits).filter(([gait]) => !(gait in made.gaits)).map(([gait, one]) => [gait, { origin: was.origin, ...one }]);
      return kept.length ? { ...made, origin: `${made.origin}; ${kept.map(([gait]) => gait).join(", ")} kept as the asset before held it`,
        gaits: { ...made.gaits, ...Object.fromEntries(kept) } } : made;
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      say(`  ${label}, on the same states:`);
      readWalks(value.gaits, forkedFirst(record.walks, forkedOf(record.matchups, (line) => forkedWalksOf(line, walkFeatures)).rows, WALK_FEATURES.length, gaitOf).states, treesAt, (line) => say(`  ${line}`));
    },
  }, {
    key: "ground",
    name: "the ground tries (assets/minds/ground-tries.json)",
    asset: "assets/minds/ground-tries.json",
    fit(record, say) {
      const forked = forkedOf(record.matchups, forkedTriesOf), { ways, fitted, held, forks } = fitTries(record.tries, (line) => say(`  ${line}`), forked.rows);
      const origin = `research/minds/measure.mjs: ${fitted} tries on the ground of ${saidOf(record)}, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${record.matchups.map((one) => one.name).join(", ")}), ${held} held out`
        + (forks ? `; ${forks} of them forked at the states of its bank made at ${forked.bank}, on the game at ${forked.game}, where the record has too few` : "");
      return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], ways };
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      say(`  ${label}, on the same tries:`);
      readTries(value.ways, record.tries, (line) => say(`  ${line}`));
    },
  }, {
    key: "prior",
    name: "the action prior (assets/minds/action-prior.json)",
    asset: "assets/minds/action-prior.json",
    fit(record, say) {
      const { targets, fitted, held } = fitPrior(record.priors, PRIOR_FEATURES.length, PRIOR_FEATURES.indexOf("price"), PRIOR_TARGETS, (line) => say(`  ${line}`));
      const origin = `research/minds/measure.mjs: ${fitted} roots of ${saidOf(record)} fitted, by target, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${record.matchups.map((one) => one.name).join(", ")}), ${held} held out`;
      return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: PRIOR_FEATURES, targets };
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (!validActionPrior(value)) return say("  the asset in place reads other features");
      say(`  ${label}, on the same roots:`);
      readPrior(value.targets, record.priors, PRIOR_FEATURES.length, PRIOR_TARGETS, treesAt, (line) => say(`  ${line}`));
    },
  }, {
    key: "falls",
    name: "the falls (assets/minds/falls.json)",
    asset: "assets/minds/falls.json",
    fit(record, say) {
      const { rate, fitted, held } = fitFalls(record.falls, FALL_FEATURES.length, { apart: FALL_FEATURES.indexOf("apart"), clinch: CLINCH }, (line) => say(`  ${line}`));
      const origin = `research/minds/measure.mjs: ${fitted} tries that walked or held of ${saidOf(record)}, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${record.matchups.map((one) => one.name).join(", ")}), ${held} held out`;
      const lands = fitLandings(record.landings, (line) => say(`  ${line}`));
      return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: FALL_FEATURES, rate, lands };
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (!validFalls(value)) return say("  the asset in place reads other features");
      say(`  ${label}, on the same tries:`);
      readFalls(value.rate, record.falls, treesAt, (line) => say(`  ${line}`));
    },
  }, {
    key: "brings",
    name: "what Options brought (assets/minds/brings.json)",
    asset: "assets/minds/brings.json",
    fit(record, say) {
      const forked = forkedOf(record.matchups, (line) => forkedBringsOf(line, bringsFeatures, readingOf));
      const { dealt, taken, lying, fitted, held, forks, recorded } = fitBringsBoth(record.brings, BRINGS_FEATURES.length, (line) => say(`  ${line}`), forked.rows);
      const origin = `research/minds/measure.mjs: ${fitted} roots where a body, standing or lying, ran an Option of ${saidOf(record)}, ${held} held out: `
        + (forks ? `${forks} forked at the states of its bank made at ${forked.bank}, on the game at ${forked.game}, held to their end; ${recorded} beyond their span ` : `${recorded} `)
        + `from the record, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${record.matchups.map((one) => one.name).join(", ")})`;
      return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: BRINGS_FEATURES, reads: "the price's error", dealt, taken, lying };
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (!validBrings(value)) return say("  the asset in place reads other features, or the bringing itself");
      say(`  ${label}, on the same roots:`);
      readBrings(value, forkedFirst(record.brings, forkedOf(record.matchups, (line) => forkedBringsOf(line, bringsFeatures, readingOf)).rows, BRINGS_FEATURES.length, downOf).states, treesAt, (line) => say(`  ${line}`));
    },
  }, {
    key: "goes",
    name: "where foes went (assets/minds/goes.json)",
    asset: "assets/minds/goes.json",
    fit(record, say) {
      const { horizons, along, across, fitted, held } = fitGoes(record.goes, GOES_FEATURES.length, carry, (line) => say(`  ${line}`));
      const origin = `research/minds/measure.mjs: ${fitted} roots of ${saidOf(record)}, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${record.matchups.map((one) => one.name).join(", ")}), ${held} held out`;
      return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: GOES_FEATURES, horizons, along, across };
    },
    inPlace(value, record, say, label = `the asset in place (${value.origin})`) {
      if (!validGoes(value)) return say("  the asset in place reads other features");
      say(`  ${label}, on the same roots:`);
      readGoes(value, record.goes, carry, treesAt, (line) => say(`  ${line}`));
    },
  }];
}

/**
 * **One fit run whole**: `fit` (one of `fitsOf`'s) fitted to `record` (`statesOf`), after what the
 * asset in place reads of the same states, and written where `write`. Where the record holds more
 * than one matchup, the fit and the asset in place are each read on each matchup's states alone, so
 * a fit that serves one matchup worse is seen there; what the asset in place holds that the fit read
 * none of is kept where the fit says how (`keeps`). It says what it does through `say`.
 */
export async function fitOne(fit, record, { write, say }) {
  say(`\n${fit.name}:`);
  const path = join(ROOT, fit.asset), was = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
  if (was) fit.inPlace(was, record, say);
  say("  fitted to the record:");
  const made = await fit.fit(record, say);
  if (record.matchups.length > 1) for (const matchup of record.matchups) {
    say(`  on ${matchup.said} alone:`);
    const one = only(record, matchup.name);
    if (was) fit.inPlace(was, one, say);
    fit.inPlace(made, one, say, "the fit");
  }
  if (!write) return say(`  not written (--write writes ${fit.asset})`);
  const written = was && fit.keeps ? fit.keeps(was, made) : made;
  writeFileSync(path, JSON.stringify(written) + "\n");
  say(`  wrote ${fit.asset}: ${written.origin}`);
}

/** The matchups `record` holds, in words. */
const saidOf = (record) => record.matchups.map((one) => one.said).join(" and ");

/** What `statesOf` reads, each item of it marked with its matchup's folder. */
const READ = Object.freeze(["states", "walks", "tries", "priors", "falls", "landings", "brings", "goes"]);

/** `record` (`statesOf`) with only the matchup kept in the folder `name`. */
const only = (record, name) => ({ ...record, matchups: record.matchups.filter((one) => one.name === name),
  ...Object.fromEntries(READ.map((kind) => [kind, record[kind].filter((one) => one.matchup === name)])) });

/**
 * **The record's states for the fits** of `matchups` (each its entrants' `ids`, its folder's `name`
 * in the record and how it is `said`; `matchupsIn`): each root as the fitted value reads it, both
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
    const states = asked.includes("value") ? row.roots.map((root) => ({ x: featuresOf(readingOf(root)), after: HORIZONS.map((h) => followed(row.lives, row.end, root.side, root.t, h, drained)) })) : [];
    const falls = asked.includes("falls");
    rows.push({ matchup: matchup.name, key: row.key, date: row.date, play: playOf(row), bout: `${row.protocol}/${row.index}`, sides: row.sides, commit: row.commit, changed: row.changed, roots: row.roots.length, states,
      walks: asked.includes("walks") ? walksOf(row, walkFeatures) : [], tries: asked.includes("ground") ? triesOf(row) : [], priors: asked.includes("prior") ? priorRootsOf(row, priorFeatures, readingOf) : null,
      falls: falls ? fallTriesOf(row, fallFeatures, readingOf) : [], landings: falls ? landingsOf(row) : [], brings: asked.includes("brings") ? bringsOf(row, bringsFeatures, readingOf, drained) : [],
      goes: asked.includes("goes") ? goesOf(row, goesFeatures, frameOf, readingOf) : [] });
  }
  const states = [], walks = [], tries = [], priors = [], falls = [], landings = [], brings = [], goes = [], bodies = new Map(), bouts = new Set(), played = [], commits = new Set(), protocols = new Set();
  let held = 0, roots = 0;
  const weights = weightsOf(rows);
  for (const [i, row] of rows.entries()) {
    const weight = weights[i], out = HELD(row.bout), mark = { held: out, weight, matchup: row.matchup };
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
  }
  return { matchups, states, walks, tries, priors, falls, landings, brings, goes, bodies, bouts, held, roots, protocols: [...protocols].sort(), played: playedOnce(played), commits: [...commits] };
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
