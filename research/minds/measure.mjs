/**
 * **The measuring command**: given what is in hand, one
 * matchup, it plays its bouts, adds their rows to the fight record (`record.mjs`), and fits the
 * Mind's assets on every matchup the record keeps of its Minds (`matchupsIn`), this one among them.
 *
 *   npm run measure -- <entrant> [<entrant>] [--protocol measuring] [--again] [--explore <share>] [--workers N] [--fits state-value,walk-arrival-time,ground-try-outcome,search-order-prior,fall-rate,option-life-correction,foe-movement] [--alone] [--write]
 *
 * An entrant is the tournament's (`mind/body/left,right`: `option-tuned/man/empty,empty`), its
 * character holding any variations it names after (`+straight-punch/head`, `variedSubjects`); one
 * entrant is its mirror. It plays the tournament's `--protocol` (`measuring` unless named: draws no
 * reading is played on) with the first entrant on the left, and with two entrants each on each
 * side, on as many workers as the machine spares (`defaultLanes`). It plays only the bouts the
 * record has no row of, so a run stopped partway (by its PID) goes on where it stopped when run
 * again; `--again` plays them all again, the old rows counting for less (`weightsOf`). `--explore`
 * plays them as a play of their own that explores at that share of decisions (`record-worker.mjs`):
 * the record then holds what Options the Mind seldom takes bring. Its price is
 * said from its first chunk, before the rest.
 *
 * Then each fit (`fitsOf`), or each `--fits` names, is fitted to those matchups' rows together, each
 * in a worker of its own and as many at once as the machine spares (`fit-worker.mjs`), and its
 * held-out readings said beside the asset in place's, on each matchup alone where there are more
 * than one. A fit is one model of every body it read, so a body needs bouts against its mirror and
 * one other, never against every body. `--alone` fits on this matchup's newest play alone, and on
 * its bank's forks only where the bank was made on that play's game: what its entrants do as they
 * are now, where older plays held other skills. A fit is written (`--write`) only to where the game reads
 * it, and the commit and the inventory say what it moved.
 *
 * It refuses to start without an entrant, and has no way to run on everything (rule 4).
 */
import { parseArgs } from "node:util";
import { defaultLanes, simulationWorker } from "../../scripts/lanes.mjs";
import { basename } from "node:path";
import { folderOf, keyOf, keysIn, matchupsIn, playRecord } from "./record.mjs";
import { workerJobs } from "../worker-jobs.mjs";

const USAGE = "usage: npm run measure -- <entrant> [<entrant>] [--protocol measuring] [--again] [--explore <share>] [--workers N] [--fits state-value,walk-arrival-time] [--alone] [--write]\n  an entrant is mind/body/left,right, as option-tuned/man/empty,empty";

const { values: flags, positionals } = parseArgs({ allowPositionals: true, options: {
  protocol: { type: "string", default: "measuring" }, again: { type: "boolean", default: false }, explore: { type: "string" }, workers: { type: "string" }, fits: { type: "string" }, alone: { type: "boolean", default: false }, write: { type: "boolean", default: false },
} });
if (positionals.length < 1 || positionals.length > 2) { console.error(USAGE); process.exit(1); }
const explore = flags.explore === undefined ? 0 : Number(flags.explore);
if (!(explore >= 0 && explore < 1)) { console.error(`--explore is a share of decisions, at least 0 and less than 1, not ${flags.explore}`); process.exit(1); }

await import("../../tests/harness/preload-data.mjs");
const { EVALUATIONS } = await import("../../src/app/node/evaluation.ts");
const { OPTION_PRESETS } = await import("../../src/entrants/option/mind.ts");
const { fitsOf, statesOf } = await import("./fits.mjs");

const tournament = EVALUATIONS.tournament, cases = tournament.protocols[flags.protocol];
if (!cases) throw new Error(`the tournament has no protocol ${flags.protocol}: ${Object.keys(tournament.protocols).join(", ")}`);
const entrants = positionals.map((id) => {
  // Its base, before any variations its character holds (`+skill/variation`, `variedSubjects`), is the tournament's.
  if (id.split("+")[0].split("/").length !== 3) throw new Error(`${id} is no entrant\n${USAGE}`);
  const [one] = tournament.subjects([id]);
  return one;
});
/** How long the first entrant's search carries the foe on as he moves where his going is not measured, s (`Searched.carry`): what a measured going is read against. */
const CARRY = OPTION_PRESETS[entrants[0].id.split("/")[0]]?.config.chooser?.carry ?? 0;
const [a, b = a] = entrants, folder = folderOf([a.id, b.id]), matchup = a.id === b.id ? `${a.id}'s mirror` : `${a.id} against ${b.id}`;

const FITS = fitsOf({ carry: CARRY });
const asked = flags.fits ? flags.fits.split(",") : FITS.filter((fit) => fit.unasked !== false).map((fit) => fit.key), unknown = asked.filter((key) => !FITS.some((fit) => fit.key === key));
if (unknown.length) throw new Error(`no fit ${unknown.join(", ")}: ${FITS.map((fit) => fit.key).join(", ")}`);

// Play: each condition with the first on the left, and the second there too where they differ.
const jobs = (a.id === b.id ? [[a, b]] : [[a, b], [b, a]]).flatMap(([left, right]) =>
  cases.conditions.map((_, index) => ({ key: keyOf(flags.protocol, index, left.id, right.id, explore), protocol: flags.protocol, index, entrants: [left, right], ...(explore > 0 ? { explore } : {}) })));
const kept = await keysIn(folder), toPlay = flags.again ? jobs : jobs.filter((job) => !kept.has(job.key));
console.log(`${matchup} on ${flags.protocol}: ${jobs.length} bouts, ${jobs.filter((job) => kept.has(job.key)).length} in the record, ${toPlay.length} to play`);
if (toPlay.length > 0) await playRecord(toPlay, { folder, lanes: flags.workers ? Number(flags.workers) : defaultLanes() });

// Fit: each fit in a worker (`fit-worker.mjs`), one at a time, each reading the record on the machine's lanes and growing its
// trees on its threads (`statesOf`, `boost`); fits at once each read it on every lane, 240 workers of the game, past the memory.
// The matchup played first, then every other the record keeps of the same Minds; with --alone, its newest play and nothing else.
const played = { ids: [a.id, b.id], name: basename(folder), ...flags.alone ? { said: `${matchup}'s newest play`, newest: true } : { said: matchup } };
const matchups = flags.alone ? [played] : [played, ...(await matchupsIn(new Set([a.id, b.id].map((id) => id.split("/")[0])))).filter((one) => one.name !== played.name)];
const record = await statesOf(matchups, []);
console.log(`the record: ${record.roots} states of ${record.bouts.size} bouts of ${matchups.map((one) => one.said).join(" and ")}, ${record.held} of them held out, the bodies ${[...record.bodies.keys()].join(" and ")}`);
if (record.held === 0 || record.held === record.bouts.size) { console.log("nothing fitted: a fit needs bouts both fitted and held out"); process.exit(0); }
const fitting = FITS.filter((fit) => asked.includes(fit.key));
const said = await workerJobs(fitting.map((fit) => ({ matchups, carry: CARRY, key: fit.key, write: flags.write })),
  { lanes: 1, create: (signal) => simulationWorker(new URL("./fit-worker.mjs", import.meta.url), { signal }) });
for (const { lines } of said) for (const line of lines) console.log(line);
process.exit(0);
