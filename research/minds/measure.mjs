/**
 * **The measuring command**: given what is in hand, one
 * matchup, it plays its bouts, adds their rows to the fight record (`record.mjs`) and fits that
 * matchup's bodies' entries from the record's rows of it alone.
 *
 *   npm run measure -- <entrant> [<entrant>] [--protocol measuring] [--again] [--explore <share>] [--workers N] [--fits value,walks,ground,prior,falls,brings,goes] [--write]
 *
 * An entrant is the tournament's (`mind/body/left,right`: `option-tuned/man/empty,empty`); one
 * entrant is its mirror. It plays the tournament's `--protocol` (`measuring` unless named: draws no
 * reading is played on) with the first entrant on the left, and with two entrants each on each
 * side, on as many workers as the machine spares (`defaultLanes`). It plays only the bouts the
 * record has no row of, so a run stopped partway (by its PID) goes on where it stopped when run
 * again; `--again` plays them all again, the old rows counting for less (`weightsOf`). `--explore`
 * plays them as a play of their own that explores at that share of decisions (`record-worker.mjs`):
 * the record then holds what Options the Mind seldom takes bring. Its price is
 * said from its first chunk, before the rest.
 *
 * Then each fit (`FITS`), or each `--fits` names, is fitted to the matchup's rows and its held-out readings said. It refuses
 * to write (`--write`) a fit that moves what any other pairing of bodies reads, since those bodies
 * had no rows added (rule 2); a fit is written only to where the game reads it, and the commit and
 * the inventory say what it moved.
 *
 * It refuses to start without an entrant, and has no way to run on everything (rule 4).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { defaultLanes } from "../../scripts/lanes.mjs";
import { folderOf, keyOf, keysIn, playOf, playRecord, readingOf, rowsIn, weightsOf } from "./record.mjs";
import { fitValue, followed, HORIZONS, readValue } from "./value-fit.mjs";
import { fitWalks, readWalks, walksOf } from "./walk-fit.mjs";
import { fitTries, forkedTriesOf, readTries, triesOf } from "./ground-fit.mjs";
import { forkedWalksOf } from "./walk-fit.mjs";
import { runsOf } from "./runs.mjs";
import { fitPrior, priorRootsOf, readPrior } from "./prior-fit.mjs";
import { fallTriesOf, fitFalls, fitLandings, landingsOf, readFalls } from "./fall-fit.mjs";
import { bringsOf, fitBringsBoth, readBrings } from "./brings-fit.mjs";
import { fitGoes, goesOf, readGoes } from "./goes-fit.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const USAGE = "usage: npm run measure -- <entrant> [<entrant>] [--protocol measuring] [--again] [--explore <share>] [--workers N] [--fits value,walks] [--write]\n  an entrant is mind/body/left,right, as option-tuned/man/empty,empty";

const { values: flags, positionals } = parseArgs({ allowPositionals: true, options: {
  protocol: { type: "string", default: "measuring" }, again: { type: "boolean", default: false }, explore: { type: "string" }, workers: { type: "string" }, fits: { type: "string" }, write: { type: "boolean", default: false },
} });
if (positionals.length < 1 || positionals.length > 2) { console.error(USAGE); process.exit(1); }
const explore = flags.explore === undefined ? 0 : Number(flags.explore);
if (!(explore >= 0 && explore < 1)) { console.error(`--explore is a share of decisions, at least 0 and less than 1, not ${flags.explore}`); process.exit(1); }

await import("../../tests/harness/preload-data.mjs");
const { EVALUATIONS } = await import("../../src/app/node/evaluation.ts");
const { FEATURES, featuresOf } = await import("../../src/minds/option/predictions/value/fitted-value.ts");
const { digestOf, playedOnce } = await import("../skills/profile-origin.mjs");
const { treesAt } = await import("../../src/minds/option/predictions/value/boosted-trees.ts");
const { WALK_FEATURES, walkFeatures } = await import("../../src/minds/option/predictions/walk-times.ts");
const { drainOf, GAME_ENDS } = await import("../../src/game/arena/end-rule.ts");
const { PRIOR_FEATURES, PRIOR_TARGETS, priorFeatures, validActionPrior } = await import("../../src/minds/option/predictions/action-prior.ts");
const { FALL_FEATURES, fallFeatures, validFalls } = await import("../../src/minds/option/predictions/falls.ts");
const { BRINGS_FEATURES, bringsFeatures, validBrings } = await import("../../src/minds/option/predictions/brings.ts");
const { GOES_FEATURES, frameOf, goesFeatures, validGoes } = await import("../../src/minds/option/predictions/goes.ts");
const { OPTION_PRESETS } = await import("../../src/entrants/option/mind.ts");
const { bodyWords, sideBody } = await import("./bodies.mjs");
const { CLINCH } = await import("../../src/minds/option/predictions/by-hand.ts");
/** What the tournament's bouts drained of each side's life by a clock: they are played under the game's end rules. */
const drained = drainOf(GAME_ENDS);

const tournament = EVALUATIONS.tournament, cases = tournament.protocols[flags.protocol];
if (!cases) throw new Error(`the tournament has no protocol ${flags.protocol}: ${Object.keys(tournament.protocols).join(", ")}`);
const entrants = positionals.map((id) => {
  if (id.split("/").length !== 3) throw new Error(`${id} is no entrant\n${USAGE}`);
  const [one] = tournament.subjects([id]);
  return one;
});
/** How long the first entrant's search carries the foe on as he moves where his going is not measured, s (`Searched.carry`): what a measured going is read against. */
const CARRY = OPTION_PRESETS[entrants[0].id.split("/")[0]]?.config.chooser?.carry ?? 0;
const [a, b = a] = entrants, folder = folderOf([a.id, b.id]), matchup = a.id === b.id ? `${a.id}'s mirror` : `${a.id} against ${b.id}`;

/**
 * **What is fitted from the record**: each its name, the asset the game reads it from, how it is
 * fitted to a matchup's states, what the asset in place reads of the same states held out where it
 * reads them (`inPlace`), and what each pairing of bodies reads of it (`readings`: by "own
 * against foe", a digest of what is read), so a fit that moves another pairing is refused.
 */
const FITS = [{
  key: "value",
  name: "the fitted value (assets/minds/fitted-value.json)",
  asset: "assets/minds/fitted-value.json",
  fit(record) {
    const { models, fitted, held } = fitValue(record.states, FEATURES.length, (line) => console.log(`  ${line}`));
    const origin = `research/minds/measure.mjs: ${fitted} states of ${matchup} on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${folder.split(/[\\/]/).pop()}), ${held} held out`;
    return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: FEATURES, horizons: HORIZONS, models };
  },
  inPlace(value, record) {
    if (JSON.stringify(value.horizons) !== JSON.stringify(HORIZONS)) return console.log(`  the asset in place reads other horizons (${value.horizons.join(", ")} s)`);
    if (![...record.pairings].some((pairing) => this.readings(value).has(pairing))) return console.log("  the asset in place reads none of these pairings");
    console.log(`  the asset in place (${value.origin}), on the same states:`);
    readValue(value.models, record.states, treesAt, (line) => console.log(`  ${line}`));
  },
  // A body reads it against a foe where both are among its bodies (`fittedOn`).
  readings: (value) => new Map(value.bodies.flatMap((own) => value.bodies.map((foe) => [`${bodyWords(own)} against ${bodyWords(foe)}`, digestOf(value.models)]))),
}, {
  key: "walks",
  name: "the walk times (assets/minds/walk-times.json)",
  asset: "assets/minds/walk-times.json",
  fit(record) {
    const forked = forkedOf((line) => forkedWalksOf(line, walkFeatures)), { gaits, fitted, held, forks } = fitWalks(record.walks, WALK_FEATURES.length, (line) => console.log(`  ${line}`), forked.rows);
    const origin = `research/minds/measure.mjs: ${fitted} states of ${matchup}'s walks to a window that arrived, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${folder.split(/[\\/]/).pop()}), ${held} held out`
      + (forks ? `; ${forks} of them forked at the states of its bank made at ${forked.bank}, on the game at ${forked.game}, beyond the record's span` : "");
    return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: WALK_FEATURES, gaits };
  },
  inPlace(value, record) {
    console.log(`  the asset in place (${value.origin}), on the same states:`);
    readWalks(value.gaits, record.walks, treesAt, (line) => console.log(`  ${line}`));
  },
  // A body reads it against a foe where both are among its bodies (`fittedOn`).
  readings: (value) => new Map(value.bodies.flatMap((own) => value.bodies.map((foe) => [`${bodyWords(own)} against ${bodyWords(foe)}`, digestOf(value.gaits)]))),
}, {
  key: "ground",
  name: "the ground tries (assets/minds/ground-tries.json)",
  asset: "assets/minds/ground-tries.json",
  fit(record) {
    const forked = forkedOf(forkedTriesOf), { ways, fitted, held, forks } = fitTries(record.tries, (line) => console.log(`  ${line}`), forked.rows);
    const origin = `research/minds/measure.mjs: ${fitted} tries on the ground of ${matchup}, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${folder.split(/[\\/]/).pop()}), ${held} held out`
      + (forks ? `; ${forks} of them forked at the states of its bank made at ${forked.bank}, on the game at ${forked.game}, where the record has too few` : "");
    return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], ways };
  },
  inPlace(value, record) {
    console.log(`  the asset in place (${value.origin}), on the same tries:`);
    readTries(value.ways, record.tries, (line) => console.log(`  ${line}`));
  },
  // A body reads it against a foe where both are among its bodies (`fittedOn`).
  readings: (value) => new Map(value.bodies.flatMap((own) => value.bodies.map((foe) => [`${bodyWords(own)} against ${bodyWords(foe)}`, digestOf(value.ways)]))),
}, {
  key: "prior",
  name: "the action prior (assets/minds/action-prior.json)",
  asset: "assets/minds/action-prior.json",
  fit(record) {
    const { targets, fitted, held } = fitPrior(record.priors, PRIOR_FEATURES.length, PRIOR_FEATURES.indexOf("price"), PRIOR_TARGETS, (line) => console.log(`  ${line}`));
    const origin = `research/minds/measure.mjs: ${fitted} roots of ${matchup} fitted, by target, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${folder.split(/[\\/]/).pop()}), ${held} held out`;
    return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: PRIOR_FEATURES, targets };
  },
  inPlace(value, record) {
    if (!validActionPrior(value)) return console.log("  the asset in place reads other features");
    console.log(`  the asset in place (${value.origin}), on the same roots:`);
    readPrior(value.targets, record.priors, PRIOR_FEATURES.length, PRIOR_TARGETS, treesAt, (line) => console.log(`  ${line}`));
  },
  // A body reads it against a foe where both are among its bodies (`fittedOn`).
  // An asset in place that is no prior (a placeholder) is read by no pairing.
  readings: (value) => validActionPrior(value) ? new Map(value.bodies.flatMap((own) => value.bodies.map((foe) => [`${bodyWords(own)} against ${bodyWords(foe)}`, digestOf(value.targets)]))) : new Map(),
}, {
  key: "falls",
  name: "the falls (assets/minds/falls.json)",
  asset: "assets/minds/falls.json",
  fit(record) {
    const { rate, fitted, held } = fitFalls(record.falls, FALL_FEATURES.length, { apart: FALL_FEATURES.indexOf("apart"), clinch: CLINCH }, (line) => console.log(`  ${line}`));
    const origin = `research/minds/measure.mjs: ${fitted} tries that walked or held of ${matchup}, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${folder.split(/[\\/]/).pop()}), ${held} held out`;
    const lands = fitLandings(record.landings, (line) => console.log(`  ${line}`));
    return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: FALL_FEATURES, rate, lands };
  },
  inPlace(value, record) {
    if (!validFalls(value)) return console.log("  the asset in place reads other features");
    console.log(`  the asset in place (${value.origin}), on the same tries:`);
    readFalls(value.rate, record.falls, treesAt, (line) => console.log(`  ${line}`));
  },
  // A body reads it against a foe where both are among its bodies (`fittedOn`); an asset in place that is no fall model, by none.
  readings: (value) => validFalls(value) ? new Map(value.bodies.flatMap((own) => value.bodies.map((foe) => [`${bodyWords(own)} against ${bodyWords(foe)}`, digestOf({ rate: value.rate, lands: value.lands })]))) : new Map(),
}, {
  key: "brings",
  name: "what Options brought (assets/minds/brings.json)",
  asset: "assets/minds/brings.json",
  fit(record) {
    const { dealt, taken, lying, fitted, held } = fitBringsBoth(record.brings, BRINGS_FEATURES.length, (line) => console.log(`  ${line}`));
    const origin = `research/minds/measure.mjs: ${fitted} roots where a body, standing or lying, ran an Option of ${matchup}, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${folder.split(/[\\/]/).pop()}), ${held} held out`;
    return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: BRINGS_FEATURES, reads: "the price's error", dealt, taken, lying };
  },
  inPlace(value, record) {
    if (!validBrings(value)) return console.log("  the asset in place reads other features, or the bringing itself");
    console.log(`  the asset in place (${value.origin}), on the same roots:`);
    readBrings(value, record.brings, treesAt, (line) => console.log(`  ${line}`));
  },
  // A body reads it against a foe where both are among its bodies (`fittedOn`); an asset in place that is no measured bringing, by none.
  readings: (value) => validBrings(value) ? new Map(value.bodies.flatMap((own) => value.bodies.map((foe) => [`${bodyWords(own)} against ${bodyWords(foe)}`, digestOf({ dealt: value.dealt, taken: value.taken, lying: value.lying ?? null })]))) : new Map(),
}, {
  key: "goes",
  name: "where foes went (assets/minds/goes.json)",
  asset: "assets/minds/goes.json",
  fit(record) {
    const { horizons, along, across, fitted, held } = fitGoes(record.goes, GOES_FEATURES.length, CARRY, (line) => console.log(`  ${line}`));
    const origin = `research/minds/measure.mjs: ${fitted} roots of ${matchup}, on ${record.protocols.join(" and ")}, played at ${record.commits.join(" and ")} (.cache/record/${folder.split(/[\\/]/).pop()}), ${held} held out`;
    return { origin, from: { minds: record.played }, bodies: [...record.bodies.values()], features: GOES_FEATURES, horizons, along, across };
  },
  inPlace(value, record) {
    if (!validGoes(value)) return console.log("  the asset in place reads other features");
    console.log(`  the asset in place (${value.origin}), on the same roots:`);
    readGoes(value, record.goes, CARRY, treesAt, (line) => console.log(`  ${line}`));
  },
  // A body reads it against a foe where both are among its bodies (`fittedOn`); an asset in place that is no measured going, by none.
  readings: (value) => validGoes(value) ? new Map(value.bodies.flatMap((own) => value.bodies.map((foe) => [`${bodyWords(own)} against ${bodyWords(foe)}`, digestOf({ horizons: value.horizons, along: value.along, across: value.across })]))) : new Map(),
}];
const asked = flags.fits ? flags.fits.split(",") : FITS.map((fit) => fit.key), unknown = asked.filter((key) => !FITS.some((fit) => fit.key === key));
if (unknown.length) throw new Error(`no fit ${unknown.join(", ")}: ${FITS.map((fit) => fit.key).join(", ")}`);

// Play: each condition with the first on the left, and the second there too where they differ.
const jobs = (a.id === b.id ? [[a, b]] : [[a, b], [b, a]]).flatMap(([left, right]) =>
  cases.conditions.map((_, index) => ({ key: keyOf(flags.protocol, index, left.id, right.id, explore), protocol: flags.protocol, index, entrants: [left, right], ...(explore > 0 ? { explore } : {}) })));
const kept = await keysIn(folder), toPlay = flags.again ? jobs : jobs.filter((job) => !kept.has(job.key));
console.log(`${matchup} on ${flags.protocol}: ${jobs.length} bouts, ${jobs.filter((job) => kept.has(job.key)).length} in the record, ${toPlay.length} to play`);
if (toPlay.length > 0) await playRecord(toPlay, { folder, lanes: flags.workers ? Number(flags.workers) : defaultLanes() });

// Fit.
const record = await statesOf(folder);
console.log(`the record: ${record.states.length} states of ${record.bouts.size} bouts, ${record.held} of them held out, the bodies ${[...record.bodies.keys()].join(" and ")}`);
if (record.held === 0 || record.held === record.bouts.size) { console.log("nothing fitted: a fit needs bouts both fitted and held out"); process.exit(0); }
let refused = false;
for (const fit of FITS.filter((fit) => asked.includes(fit.key))) {
  console.log(`\n${fit.name}:`);
  const path = join(ROOT, fit.asset), was = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
  if (was) fit.inPlace(was, record);
  console.log("  fitted to the record:");
  const made = fit.fit(record), before = was ? fit.readings(was) : new Map(), after = fit.readings(made);
  const inHand = record.pairings;
  const moved = [...new Set([...before.keys(), ...after.keys()])].filter((pairing) => !inHand.has(pairing) && before.get(pairing) !== after.get(pairing)).sort();
  const changed = [...inHand].filter((pairing) => before.get(pairing) !== after.get(pairing));
  console.log(`  it moves ${changed.length ? changed.join(", ") : "nothing"} in hand`);
  if (moved.length) { refused = true; console.log(`  refused: it would move ${moved.join(", ")}, which had no rows added (rule 2); nothing written`); continue; }
  if (!flags.write) { console.log(`  not written (--write writes ${fit.asset})`); continue; }
  writeFileSync(path, JSON.stringify(made) + "\n");
  console.log(`  wrote ${fit.asset}: ${made.origin}`);
}
process.exit(refused ? 1 : 0);

/**
 * **The record's states for the fits** in `folder`: each root as the fitted value reads it, both
 * sides', with what followed it over each horizon, and each state of a walk that arrived
 * (`walksOf`), each try on the ground (`triesOf`) and, where the prior is fitted, each root as it reads one (`priorRootsOf`), whether its bout is held out (`HELD`), and its weight (`weightsOf`); with the bodies, the pairings of them that played
 * (`own against foe`, each way), the bouts and the Minds that played.
 */
async function statesOf(folder) {
  const rows = [];
  for await (const row of rowsIn(folder)) {
    const states = row.roots.map((root) => ({ x: featuresOf(readingOf(root)), after: HORIZONS.map((h) => followed(row.lives, row.end, root.side, root.t, h, drained)) }));
    rows.push({ key: row.key, date: row.date, play: playOf(row), bout: `${row.protocol}/${row.index}`, sides: row.sides, commit: row.commit, changed: row.changed, states, walks: walksOf(row, walkFeatures), tries: triesOf(row),
      priors: asked.includes("prior") ? priorRootsOf(row, priorFeatures, readingOf) : null, falls: fallTriesOf(row, fallFeatures, readingOf), landings: landingsOf(row), brings: asked.includes("brings") ? bringsOf(row, bringsFeatures, readingOf, drained) : [], goes: asked.includes("goes") ? goesOf(row, goesFeatures, frameOf, readingOf) : [] });
  }
  const states = [], walks = [], tries = [], priors = [], falls = [], landings = [], brings = [], goes = [], bodies = new Map(), pairings = new Set(), bouts = new Set(), played = [], commits = new Set(), protocols = new Set();
  let held = 0;
  const weights = weightsOf(rows);
  for (const [i, row] of rows.entries()) {
    const weight = weights[i], out = HELD(row.bout);
    for (const side of Object.values(row.sides)) { bodies.set(bodyWords(sideBody(side)), sideBody(side)); played.push(side.played); }
    const [left, right] = [row.sides.left, row.sides.right].map((side) => bodyWords(sideBody(side)));
    pairings.add(`${left} against ${right}`).add(`${right} against ${left}`);
    bouts.add(row.key); protocols.add(row.bout.split("/")[0]); commits.add(`${row.commit}${row.changed ? " with build inputs changed" : ""}`);
    if (out) held++;
    for (const state of row.states) states.push({ ...state, held: out, weight });
    for (const state of row.walks) walks.push({ ...state, held: out, weight });
    for (const one of row.tries) tries.push({ ...one, held: out, weight });
    if (row.priors) priors.push({ ...row.priors, held: out, weight });
    for (const one of row.falls) falls.push({ ...one, held: out, weight });
    for (const posture of row.landings) landings.push({ posture, held: out, weight });
    for (const one of row.brings) brings.push({ ...one, held: out, weight });
    for (const one of row.goes) goes.push({ ...one, held: out, weight });
  }
  return { states, walks, tries, priors, falls, landings, brings, goes, bodies, pairings, bouts, held, protocols: [...protocols].sort(), played: playedOnce(played), commits: [...commits] };
}

/**
 * **What `read` finds in the matchup's newest bank's forks** (`forkedTriesOf`, `forkedWalksOf`), of
 * the bank's own Options on every game it was forked on (`runsOf`, `fork-bank.mjs`'s settings),
 * under its nudges and under none (a bout's first decision as it stood, `--before`), each held out
 * as its bout is (`HELD`); none where the matchup has no bank or no forks.
 */
function forkedOf(read) {
  let byNudge;
  try { byNudge = [.5, 0].map((nudge) => runsOf([a.id, b.id], { game: "every" }, { cap: 6, until: 1, nudge })); } catch { return { rows: [] }; }
  const rows = byNudge.flatMap((states) => [...states.values()].flatMap((line) => read(line).map((one) => ({ ...one, held: HELD(line.key.split("/").slice(0, 2).join("/")), weight: 1 }))));
  return { rows, bank: byNudge[0].bank, game: byNudge[0].game };
}

/** The bouts held out of a fit: one condition in five, by a hash of its protocol and place, both side orders together. */
function HELD(bout) { let h = 0; for (const c of bout) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 5 === 0; }
