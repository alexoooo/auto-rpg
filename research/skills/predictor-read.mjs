/**
 * **What a skill's predictor reads, against what its forks did** (`research/skills/predictors.mjs`):
 * a bank's forks held out (`fork-bank.mjs`; the matchup's newest bank, or the one at `--bank`; its
 * foe the entrant's mirror unless `--against` names another), each skill's forks (`forkRowsOf`) in
 * `FOLDS` folds by their state, each fold read by the predictor in place, by predictors fitted on
 * the rest, every Option forked and the Mind's picks alone, and by the rest's mean (`forks`).
 *
 *   node research/skills/predictor-read.mjs <entrant> [--against <entrant>] [--bank <sha>] [--skills straight-punch/moving,...] [--by dealt] [--json <file>]
 *
 * For each reader and quantity: how many it was asked, the share it answered, its mean error
 * (bias) and root mean square error, each with its standard error, and each paired difference of
 * squared errors (forked less in place, picks less in place, forked less the mean), with its
 * standard error. One quantity (`--by`, the dealt unless named) is also said by limb, by whether
 * the Mind picked it, by range and by phase.
 */
import { writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { readData } from "../../scripts/data-file.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const { values: flags, positionals } = parseArgs({ allowPositionals: true, options: { skills: { type: "string" }, by: { type: "string", default: "dealt" },
  against: { type: "string" }, bank: { type: "string" }, json: { type: "string" } } });
if (positionals.length !== 1) throw new Error("name one entrant: node research/skills/predictor-read.mjs <entrant> [--against <entrant>] [--bank <sha>]");

await import("../../tests/harness/preload-data.mjs");
const { boutSides, fitRows, forkLinesIn, forkRowsOf, PREDICTOR_TABLES } = await import("./predictors.mjs");
const { bankFor } = await import("../minds/record.mjs");
const { EVALUATIONS } = await import("../../src/app/node/evaluation.ts");
const { measuredOn } = await import("../../src/skills/framework/profile/lookup.ts");
const { predicted } = await import("../../src/skills/framework/outcomes.ts");
const { asMeasured, frontOf, senseMeasured } = await import("../../src/core/bodies/front.ts");
const { EXIT_KEYS } = await import("../../src/skills/framework/profile/profile.ts");

/** How many folds the forks are held out in, by their state. */
const FOLDS = 5;
/** The width of a range's bin, m. */
const BIN = .2;

/** A running tally of errors: count, sum and sum of squares of the error, and of the squared error. */
const tally = () => ({ asked: 0, n: 0, e: 0, e2: 0, s2: 0, s4: 0 });
const add = (t, error) => { t.n++; t.e += error; t.e2 += error * error; t.s2 += error * error; t.s4 += error ** 4; };
/** A tally in words: answered of asked, bias ± its standard error, root mean square error, and the mean squared error ± its standard error. */
function said(t) {
  if (!t.n) return `0 of ${t.asked}`;
  const mean = t.e / t.n, sd = Math.sqrt(Math.max(0, t.e2 / t.n - mean * mean)), mse = t.s2 / t.n, sdSq = Math.sqrt(Math.max(0, t.s4 / t.n - mse * mse));
  return `${t.n}/${t.asked} bias ${mean.toFixed(4)}±${(sd / Math.sqrt(t.n)).toFixed(4)} rmse ${Math.sqrt(mse).toFixed(4)} mse ${mse.toFixed(5)}±${(sdSq / Math.sqrt(t.n)).toFixed(5)}`;
}

/** The tallies of one comparison, by reader, quantity and group ("all", a limb, a pick, a range's bin, a phase), and each paired difference by quantity and label. */
function board() {
  const tallies = new Map(), paired = new Map();
  const of = (map, key, make) => map.get(key) ?? map.set(key, make()).get(key);
  return {
    asked(reader, quantity, groups) { for (const group of groups) of(tallies, `${reader}|${quantity}|${group}`, tally).asked++; },
    read(reader, quantity, groups, error) { for (const group of groups) add(of(tallies, `${reader}|${quantity}|${group}`, tally), error); },
    pair(quantity, difference) { add(of(paired, quantity, tally), difference); },
    tallies, paired,
  };
}

/** `out` in words: each quantity's whole tallies, its paired difference, and the quantity `--by` names by group. */
function say(title, out) {
  console.log(`\n== ${title}`);
  const keys = [...out.tallies.keys()].map((key) => key.split("|"));
  const quantities = [...new Set(keys.map(([, quantity]) => quantity))], readers = [...new Set(keys.map(([reader]) => reader))];
  for (const quantity of quantities) {
    console.log(`  ${quantity}`);
    for (const reader of readers) { const t = out.tallies.get(`${reader}|${quantity}|all`); if (t) console.log(`    ${reader.padEnd(9)} ${said(t)}`); }
    for (const [key, p] of out.paired) {
      const [of, label] = key.split("|");
      if (of !== quantity || !p.n) continue;
      const mean = p.e / p.n, sd = Math.sqrt(Math.max(0, p.e2 / p.n - mean * mean));
      console.log(`    ${label}, mse: ${mean.toFixed(5)}±${(sd / Math.sqrt(p.n)).toFixed(5)} over ${p.n}`);
    }
  }
  const by = flags.by, groups = [...new Set(keys.filter(([, quantity, group]) => quantity === by && group !== "all").map(([, , group]) => group))].sort();
  console.log(`  ${by} by group (rmse, answered/asked)`);
  for (const group of groups) console.log(`    ${group.padEnd(34)} ${readers.map((reader) => { const t = out.tallies.get(`${reader}|${by}|${group}`); return t ? `${reader} ${t.n ? Math.sqrt(t.s2 / t.n).toFixed(4) : "-"} ${t.n}/${t.asked}` : ""; }).join("  ")}`);
}

/**
 * **Each fork of a bank held out**, by the fold its state is in (`forkRowsOf`): read by the
 * predictor in place (the table's asset as the game reads it), by predictors fitted on the other
 * folds' forks, every Option forked (`forked`) and the Mind's picks alone (`picks`), and by the
 * other folds' mean (`mean`, `meanOf`). Each predictor is asked as its Option asks it: a strike at
 * the range to its reach, a step not past it.
 */
function forks() {
  const entrants = EVALUATIONS.tournament.subjects([positionals[0], ...flags.against ? [flags.against] : []]).map((one) => one.id);
  const folder = bankFor([entrants[0], entrants[1] ?? entrants[0]], flags.bank), lines = forkLinesIn(folder), sideOf = boutSides();
  const named = new Map();
  for (const line of lines) for (const fork of line.forks) { const act = sideOf(line).actOf(fork.name); if (act && fork.run) named.set(act.skill, act.table); }
  const skills = [...named].filter(([skill]) => !flags.skills || flags.skills.split(",").includes(skill));
  const boards = new Map();
  for (const [skill, table] of skills) {
    const out = board();
    boards.set(skill, out);
    const rows = forkRowsOf(lines, skill, sideOf), placed = readData(join(ROOT, PREDICTOR_TABLES.find((one) => one.table === table).to)).predictors;
    for (let fold = 0; fold < FOLDS; fold++) {
      const rest = rows.filter((row) => row.fold % FOLDS !== fold), picks = rest.filter((row) => row.picked);
      const readers = { "in place": predicted({ [table]: placed }), forked: predicted({ [table]: [fitRows(table, skill, rest).predictor] }), ...picks.length > 1 ? { picks: predicted({ [table]: [fitRows(table, skill, picks).predictor] }) } : {} };
      const asked = (row) => measuredOn(row.own, { skill, limb: row.levels.limb }, { ...row.settings, rate: row.settings.rate ?? row.settings.hz }), mean = meanOf(rest);
      for (const row of rows) {
        if (row.fold % FOLDS !== fold) continue;
        const postures = { own: row.levels.own, target: table === "edges" ? row.levels.target : asMeasured(frontOf(row.own), row.levels.target) }, phase = row.levels.phase, apart = row.values.rho * row.striker.stature;
        const groups = ["all", `${skill} ${row.levels.limb ?? ""}`.trim(), row.picked ? "picked" : "not picked", `range ${(Math.floor(apart / BIN) * BIN).toFixed(1)}`, `phase ${phase}`];
        const read = {};
        for (const [name, model] of Object.entries(readers)) {
          const against = row.struck ? row.foe : null, reading = model.act(table, asked(row))?.reading(against, row.own, postures) ?? null;
          const range = table === "strikes" && reading ? Math.min(apart, reading.reach(phase)) : apart;
          read[name] = reading ? reading.expect({ range, phase, ...row.struck ? { velocity: [row.values.closing, senseMeasured(frontOf(row.own)) * row.values.across] } : {} }, against) : null;
        }
        read.mean = mean;
        for (const [quantity, ofExpected] of FORK_QUANTITIES) {
          const outcome = quantity === "ends" ? (table === "edges" && (row.outcomes.done || row.end !== null) ? 0 : undefined) : row.outcomes[quantity];
          if (outcome === undefined) continue;
          const actual = quantity === "dealt" ? outcome / row.foe.wounds.hp.value : quantity === "taken" ? outcome / row.own.wounds.hp.value : outcome, errors = {};
          for (const [name, expected] of Object.entries(read)) {
            out.asked(name, quantity, groups);
            const value = expected ? ofExpected(expected, row) : undefined;
            if (value === undefined) continue;
            errors[name] = value - actual;
            out.read(name, quantity, groups, errors[name]);
          }
          for (const [name, than] of [["forked", "in place"], ["picks", "in place"], ["forked", "mean"]]) if (errors[name] !== undefined && errors[than] !== undefined) out.pair(`${quantity}|${name} less ${than}`, errors[name] ** 2 - errors[than] ** 2);
        }
      }
    }
  }
  return { bank: basename(folder), boards };
}

/** **What `rows` bring on the mean** (`Expected`'s quantities): what a reader that reads nothing of a start would say, the bar a predictor's reading is to clear. */
function meanOf(rows) {
  const mean = (name) => { const having = rows.filter((row) => row.outcomes[name] !== undefined); return having.length ? having.reduce((sum, row) => sum + row.outcomes[name], 0) / having.length : undefined; };
  const ends = new Map();
  for (const row of rows) if (row.end !== null) ends.set(row.end, (ends.get(row.end) ?? 0) + 1 / rows.length);
  const share = (name, of) => { const having = rows.filter((row) => row.outcomes[name] !== undefined); return having.length ? having.reduce((sum, row) => sum + row.outcomes[name] / of(row).wounds.hp.value, 0) / having.length : undefined; };
  return { done: mean("done"), dealt: share("dealt", (row) => row.foe), taken: share("taken", (row) => row.own), seconds: mean("seconds"), down: mean("down"),
    exit: Object.fromEntries(EXIT_KEYS.map((key) => [key, mean(`exit.${key}`)])), ends: [...ends].map(([at, share]) => ({ at, share })) };
}

/**
 * **How far `expected` missed where `row` came to rest**, as a root of its Brier score: over being done
 * and each end it reads (`Expected.ends`) and the row's own, each share less 1 where the row came
 * there, else 0, squared and summed; read only of a ground technique's row that was done or came
 * to rest. Its error is
 * none where every share fell on where it came, and its bias says nothing.
 */
function endsMissed(expected, row) {
  if (!expected.ends) return undefined;
  const shares = new Map([["done", expected.done], ...expected.ends.map(({ at, share }) => [at, share])]), came = row.outcomes.done ? "done" : row.end;
  if (!shares.has(came)) shares.set(came, 0);
  let brier = 0;
  for (const [at, share] of shares) brier += (share - (at === came ? 1 : 0)) ** 2;
  return Math.sqrt(brier);
}

/** The quantities a fork is read in, each from an expectation (`Expected`); a fork's life its share of a life, as an expectation's. */
const FORK_QUANTITIES = Object.freeze([["done", (e) => e.done], ["dealt", (e) => e.dealt], ["taken", (e) => e.taken], ["seconds", (e) => e.seconds], ["down", (e) => e.down],
  ...EXIT_KEYS.map((key) => [`exit.${key}`, (e) => e.exit?.[key]]), ["ends", endsMissed]]);

const results = {}, { bank, boards } = forks();
for (const [skill, out] of boards) {
  say(`${skill}: the forks of the bank at ${bank}, held out by state, ${FOLDS} folds`, out);
  results[skill] = Object.fromEntries([...out.tallies].map(([key, t]) => [key, t]));
}
if (flags.json) writeFileSync(flags.json, `${JSON.stringify(results)}
`);
