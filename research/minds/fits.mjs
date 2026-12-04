/**
 * **The measuring command's fits** (`measure.mjs`): what is fitted from a matchup's record, each
 * saying what it does through the `say` it is given; the record's states each reads (`statesOf`);
 * and one fit run whole (`fitOne`), as each fit's worker runs it (`fit-worker.mjs`).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { playOf, readingOf, rowsIn, weightsOf } from "./record.mjs";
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
import { digestOf, playedOnce } from "../skills/profile-origin.mjs";
import { treesAt } from "../../src/minds/option/predictions/value/boosted-trees.ts";
import { WALK_FEATURES, walkFeatures } from "../../src/minds/option/predictions/walk-times.ts";
import { drainOf, GAME_ENDS } from "../../src/game/arena/end-rule.ts";
import { PRIOR_FEATURES, PRIOR_TARGETS, priorFeatures, validActionPrior } from "../../src/minds/option/predictions/action-prior.ts";
import { FALL_FEATURES, fallFeatures, validFalls } from "../../src/minds/option/predictions/falls.ts";
import { BRINGS_FEATURES, bringsFeatures, validBrings } from "../../src/minds/option/predictions/brings.ts";
import { GOES_FEATURES, frameOf, goesFeatures, validGoes } from "../../src/minds/option/predictions/goes.ts";
import { bodyWords, sideBody } from "./bodies.mjs";
import { CLINCH } from "../../src/minds/option/predictions/by-hand.ts";
import { OPTION_PRESETS } from "../../src/entrants/option/mind.ts";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
/** What the tournament's bouts drained of each side's life by a clock: they are played under the game's end rules. */
const drained = drainOf(GAME_ENDS);

/**
 * **What is fitted from the record**: each its name, the asset the game reads it from, how it is
 * fitted to a matchup's states, what the asset in place reads of the same states held out where it
 * reads them (`inPlace`), and what each pairing of bodies reads of it (`readings`: by "own
 * against foe", a digest of what is read), so a fit that moves another pairing is refused.
 *
 * These are the fits of the matchup of `entrants` (two, one twice for a mirror), its record in
 * `folder`, said as `matchup`; the goings read against a search that carries the foe `carry` s on.
 */
export function fitsOf(entrants, { folder, matchup, carry }) {
  const brings = bringsAsset(entrants);
  return [{
    key: "value",
    name: "the fitted value (assets/minds/fitted-value.json)",
    asset: "assets/minds/fitted-value.json",
    async fit(record, say) {
      const { models, fitted, held } = await fitValue(record.states, FEATURES.length, (line) => say(`  ${line}`));
      const origin = `research/minds/measure.mjs: ${fitted} states of ${matchup} on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${folder.split(/[\\/]/).pop()}), ${held} held out`;
      return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: FEATURES, horizons: HORIZONS, models };
    },
    inPlace(value, record, say) {
      if (JSON.stringify(value.horizons) !== JSON.stringify(HORIZONS)) return say(`  the asset in place reads other horizons (${value.horizons.join(", ")} s)`);
      if (![...record.pairings].some((pairing) => this.readings(value).has(pairing))) return say("  the asset in place reads none of these pairings");
      say(`  the asset in place (${value.origin}), on the same states:`);
      readValue(value.models, record.states, treesAt, (line) => say(`  ${line}`));
    },
    // A body reads it against a foe where both are among its bodies (`fittedOn`).
    readings: (value) => new Map(value.bodies.flatMap((own) => value.bodies.map((foe) => [`${bodyWords(own)} against ${bodyWords(foe)}`, digestOf(value.models)]))),
  }, {
    key: "walks",
    name: "the walk times (assets/minds/walk-times.json)",
    asset: "assets/minds/walk-times.json",
    fit(record, say) {
      const forked = forkedOf(entrants, (line) => forkedWalksOf(line, walkFeatures)), { gaits, fitted, held, forks, recorded } = fitWalks(record.walks, WALK_FEATURES.length, (line) => say(`  ${line}`), forked.rows);
      const origin = `research/minds/measure.mjs: ${fitted} states of ${matchup}'s walks to a window that arrived, ${held} held out: `
        + (forks ? `${forks} forked at the states of its bank made at ${forked.bank}, on the game at ${forked.game}, held to their end; ${recorded} beyond their span ` : `${recorded} `)
        + `from the record, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${folder.split(/[\\/]/).pop()})`;
      return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: WALK_FEATURES, gaits };
    },
    inPlace(value, record, say) {
      say(`  the asset in place (${value.origin}), on the same states:`);
      readWalks(value.gaits, forkedFirst(record.walks, forkedOf(entrants, (line) => forkedWalksOf(line, walkFeatures)).rows, WALK_FEATURES.length, gaitOf).states, treesAt, (line) => say(`  ${line}`));
    },
    // A body reads it against a foe where both are among its bodies (`fittedOn`).
    readings: (value) => new Map(value.bodies.flatMap((own) => value.bodies.map((foe) => [`${bodyWords(own)} against ${bodyWords(foe)}`, digestOf(value.gaits)]))),
  }, {
    key: "ground",
    name: "the ground tries (assets/minds/ground-tries.json)",
    asset: "assets/minds/ground-tries.json",
    fit(record, say) {
      const forked = forkedOf(entrants, forkedTriesOf), { ways, fitted, held, forks } = fitTries(record.tries, (line) => say(`  ${line}`), forked.rows);
      const origin = `research/minds/measure.mjs: ${fitted} tries on the ground of ${matchup}, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${folder.split(/[\\/]/).pop()}), ${held} held out`
        + (forks ? `; ${forks} of them forked at the states of its bank made at ${forked.bank}, on the game at ${forked.game}, where the record has too few` : "");
      return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], ways };
    },
    inPlace(value, record, say) {
      say(`  the asset in place (${value.origin}), on the same tries:`);
      readTries(value.ways, record.tries, (line) => say(`  ${line}`));
    },
    // A body reads it against a foe where both are among its bodies (`fittedOn`).
    readings: (value) => new Map(value.bodies.flatMap((own) => value.bodies.map((foe) => [`${bodyWords(own)} against ${bodyWords(foe)}`, digestOf(value.ways)]))),
  }, {
    key: "prior",
    name: "the action prior (assets/minds/action-prior.json)",
    asset: "assets/minds/action-prior.json",
    fit(record, say) {
      const { targets, fitted, held } = fitPrior(record.priors, PRIOR_FEATURES.length, PRIOR_FEATURES.indexOf("price"), PRIOR_TARGETS, (line) => say(`  ${line}`));
      const origin = `research/minds/measure.mjs: ${fitted} roots of ${matchup} fitted, by target, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${folder.split(/[\\/]/).pop()}), ${held} held out`;
      return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: PRIOR_FEATURES, targets };
    },
    inPlace(value, record, say) {
      if (!validActionPrior(value)) return say("  the asset in place reads other features");
      say(`  the asset in place (${value.origin}), on the same roots:`);
      readPrior(value.targets, record.priors, PRIOR_FEATURES.length, PRIOR_TARGETS, treesAt, (line) => say(`  ${line}`));
    },
    // A body reads it against a foe where both are among its bodies (`fittedOn`).
    // An asset in place that is no prior (a placeholder) is read by no pairing.
    readings: (value) => validActionPrior(value) ? new Map(value.bodies.flatMap((own) => value.bodies.map((foe) => [`${bodyWords(own)} against ${bodyWords(foe)}`, digestOf(value.targets)]))) : new Map(),
  }, {
    key: "falls",
    name: "the falls (assets/minds/falls.json)",
    asset: "assets/minds/falls.json",
    fit(record, say) {
      const { rate, fitted, held } = fitFalls(record.falls, FALL_FEATURES.length, { apart: FALL_FEATURES.indexOf("apart"), clinch: CLINCH }, (line) => say(`  ${line}`));
      const origin = `research/minds/measure.mjs: ${fitted} tries that walked or held of ${matchup}, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${folder.split(/[\\/]/).pop()}), ${held} held out`;
      const lands = fitLandings(record.landings, (line) => say(`  ${line}`));
      return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: FALL_FEATURES, rate, lands };
    },
    inPlace(value, record, say) {
      if (!validFalls(value)) return say("  the asset in place reads other features");
      say(`  the asset in place (${value.origin}), on the same tries:`);
      readFalls(value.rate, record.falls, treesAt, (line) => say(`  ${line}`));
    },
    // A body reads it against a foe where both are among its bodies (`fittedOn`); an asset in place that is no fall model, by none.
    readings: (value) => validFalls(value) ? new Map(value.bodies.flatMap((own) => value.bodies.map((foe) => [`${bodyWords(own)} against ${bodyWords(foe)}`, digestOf({ rate: value.rate, lands: value.lands })]))) : new Map(),
  }, {
    key: "brings",
    name: `what Options brought (${brings})`,
    asset: brings,
    fit(record, say) {
      const forked = forkedOf(entrants, (line) => forkedBringsOf(line, bringsFeatures, readingOf));
      const { dealt, taken, lying, fitted, held, forks, recorded } = fitBringsBoth(record.brings, BRINGS_FEATURES.length, (line) => say(`  ${line}`), forked.rows);
      const origin = `research/minds/measure.mjs: ${fitted} roots where a body, standing or lying, ran an Option of ${matchup}, ${held} held out: `
        + (forks ? `${forks} forked at the states of its bank made at ${forked.bank}, on the game at ${forked.game}, held to their end; ${recorded} beyond their span ` : `${recorded} `)
        + `from the record, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${folder.split(/[\\/]/).pop()})`;
      return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: BRINGS_FEATURES, reads: "the price's error", dealt, taken, lying };
    },
    inPlace(value, record, say) {
      if (!validBrings(value)) return say("  the asset in place reads other features, or the bringing itself");
      say(`  the asset in place (${value.origin}), on the same roots:`);
      readBrings(value, forkedFirst(record.brings, forkedOf(entrants, (line) => forkedBringsOf(line, bringsFeatures, readingOf)).rows, BRINGS_FEATURES.length, downOf).states, treesAt, (line) => say(`  ${line}`));
    },
    // A body reads it against a foe where both are among its bodies (`fittedOn`); an asset in place that is no measured bringing, by none.
    readings: (value) => validBrings(value) ? new Map(value.bodies.flatMap((own) => value.bodies.map((foe) => [`${bodyWords(own)} against ${bodyWords(foe)}`, digestOf({ dealt: value.dealt, taken: value.taken, lying: value.lying ?? null })]))) : new Map(),
  }, {
    key: "goes",
    name: "where foes went (assets/minds/goes.json)",
    asset: "assets/minds/goes.json",
    fit(record, say) {
      const { horizons, along, across, fitted, held } = fitGoes(record.goes, GOES_FEATURES.length, carry, (line) => say(`  ${line}`));
      const origin = `research/minds/measure.mjs: ${fitted} roots of ${matchup}, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${folder.split(/[\\/]/).pop()}), ${held} held out`;
      return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: GOES_FEATURES, horizons, along, across };
    },
    inPlace(value, record, say) {
      if (!validGoes(value)) return say("  the asset in place reads other features");
      say(`  the asset in place (${value.origin}), on the same roots:`);
      readGoes(value, record.goes, carry, treesAt, (line) => say(`  ${line}`));
    },
    // A body reads it against a foe where both are among its bodies (`fittedOn`); an asset in place that is no measured going, by none.
    readings: (value) => validGoes(value) ? new Map(value.bodies.flatMap((own) => value.bodies.map((foe) => [`${bodyWords(own)} against ${bodyWords(foe)}`, digestOf({ horizons: value.horizons, along: value.along, across: value.across })]))) : new Map(),
  }];
}

/**
 * **The asset what Options brought is written to for a matchup of `entrants`**: the one their
 * Minds read, by the predictors that price their Options (`MeasuredConfig.predictors`): what an
 * Option brings corrects its price. Refused where the two read different predictors.
 */
function bringsAsset(entrants) {
  const read = new Set(entrants.map((id) => OPTION_PRESETS[id.split("/")[0]]?.config.predictions?.predictors ?? "drills"));
  if (read.size > 1) throw new Error(`${entrants.join(" v ")}: the two read different predictors, so what their Options bring corrects different prices`);
  return read.has("forked") ? "assets/minds/brings-forked.json" : "assets/minds/brings.json";
}

/**
 * **One fit run whole**: `fit` (one of `fitsOf`'s) fitted to `record` (`statesOf`), after what the
 * asset in place reads of the same states; refused where it would move a pairing of bodies with no
 * rows in the record (rule 2), else written where `write`. It says what it does through `say`, and
 * gives whether it was refused.
 */
export async function fitOne(fit, record, { write, say }) {
  say(`\n${fit.name}:`);
  const path = join(ROOT, fit.asset), was = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
  if (was) fit.inPlace(was, record, say);
  say("  fitted to the record:");
  const made = await fit.fit(record, say), before = was ? fit.readings(was) : new Map(), after = fit.readings(made);
  const inHand = record.pairings;
  const moved = [...new Set([...before.keys(), ...after.keys()])].filter((pairing) => !inHand.has(pairing) && before.get(pairing) !== after.get(pairing)).sort();
  const changed = [...inHand].filter((pairing) => before.get(pairing) !== after.get(pairing));
  say(`  it moves ${changed.length ? changed.join(", ") : "nothing"} in hand`);
  if (moved.length) { say(`  refused: it would move ${moved.join(", ")}, which had no rows added (rule 2); nothing written`); return true; }
  if (!write) { say(`  not written (--write writes ${fit.asset})`); return false; }
  writeFileSync(path, JSON.stringify(made) + "\n");
  say(`  wrote ${fit.asset}: ${made.origin}`);
  return false;
}

/**
 * **The record's states for the fits** in `folder`: each root as the fitted value reads it, both
 * sides', with what followed it over each horizon, and each state of a walk that arrived
 * (`walksOf`), each try on the ground (`triesOf`), each root as the prior reads one (`priorRootsOf`),
 * and so on for each fit, each read only where `asked` names its fit; whether its bout is held out
 * (`HELD`), and its weight (`weightsOf`); with the bodies, the pairings of them that played (`own
 * against foe`, each way), the bouts, the Minds that played and how many roots the rows hold.
 */
export async function statesOf(folder, asked) {
  const rows = [];
  for await (const row of rowsIn(folder)) {
    const states = asked.includes("value") ? row.roots.map((root) => ({ x: featuresOf(readingOf(root)), after: HORIZONS.map((h) => followed(row.lives, row.end, root.side, root.t, h, drained)) })) : [];
    const falls = asked.includes("falls");
    rows.push({ key: row.key, date: row.date, play: playOf(row), bout: `${row.protocol}/${row.index}`, sides: row.sides, commit: row.commit, changed: row.changed, roots: row.roots.length, states,
      walks: asked.includes("walks") ? walksOf(row, walkFeatures) : [], tries: asked.includes("ground") ? triesOf(row) : [], priors: asked.includes("prior") ? priorRootsOf(row, priorFeatures, readingOf) : null,
      falls: falls ? fallTriesOf(row, fallFeatures, readingOf) : [], landings: falls ? landingsOf(row) : [], brings: asked.includes("brings") ? bringsOf(row, bringsFeatures, readingOf, drained) : [],
      goes: asked.includes("goes") ? goesOf(row, goesFeatures, frameOf, readingOf) : [] });
  }
  const states = [], walks = [], tries = [], priors = [], falls = [], landings = [], brings = [], goes = [], bodies = new Map(), pairings = new Set(), bouts = new Set(), played = [], commits = new Set(), protocols = new Set();
  let held = 0, roots = 0;
  const weights = weightsOf(rows);
  for (const [i, row] of rows.entries()) {
    const weight = weights[i], out = HELD(row.bout);
    for (const side of Object.values(row.sides)) { bodies.set(bodyWords(sideBody(side)), sideBody(side)); played.push(side.played); }
    const [left, right] = [row.sides.left, row.sides.right].map((side) => bodyWords(sideBody(side)));
    pairings.add(`${left} against ${right}`).add(`${right} against ${left}`);
    bouts.add(row.key); protocols.add(row.bout.split("/")[0]); commits.add(`${row.commit}${row.changed ? " with build inputs changed" : ""}`);
    if (out) held++;
    roots += row.roots;
    for (const state of row.states) states.push({ ...state, held: out, weight });
    for (const state of row.walks) walks.push({ ...state, held: out, weight });
    for (const one of row.tries) tries.push({ ...one, held: out, weight });
    if (row.priors) priors.push({ ...row.priors, held: out, weight });
    for (const one of row.falls) falls.push({ ...one, held: out, weight });
    for (const posture of row.landings) landings.push({ posture, held: out, weight });
    for (const one of row.brings) brings.push({ ...one, held: out, weight });
    for (const one of row.goes) goes.push({ ...one, held: out, weight });
  }
  return { states, walks, tries, priors, falls, landings, brings, goes, bodies, pairings, bouts, held, roots, protocols: [...protocols].sort(), played: playedOnce(played), commits: [...commits] };
}

/**
 * **What `read` finds in the newest bank's forks of the matchup of `a` and `b`** (`forkedTriesOf`, `forkedWalksOf`), of
 * the bank's own Options on every game it was forked on (`runsOf`, `fork-bank.mjs`'s settings),
 * under its nudges and under none (a bout's first decision as it stood, `--before`), each held out
 * as its bout is (`HELD`); none where the matchup has no bank or no forks.
 */
function forkedOf([a, b], read) {
  let byNudge;
  try { byNudge = [.5, 0].map((nudge) => runsOf([a.id, b.id], { game: "every" }, { cap: 6, until: 3, nudge })); } catch { return { rows: [] }; }
  const rows = byNudge.flatMap((states) => [...states.values()].flatMap((line) => read(line).map((one) => ({ ...one, held: HELD(line.key.split("/").slice(0, 2).join("/")), weight: 1 }))));
  return { rows, bank: byNudge[0].bank, game: byNudge[0].game };
}

/** The bouts held out of a fit: one condition in five, by a hash of its protocol and place, both side orders together. */
function HELD(bout) { let h = 0; for (const c of bout) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 5 === 0; }
