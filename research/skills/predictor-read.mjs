/**
 * **What a skill's readers read, against what happened** (the predictors plan's reading tool):
 * every reader of an act's outcomes (`READERS`: the skills' predictors the game reads, and the
 * profiles read by their nearest trials and by written forms, the readers the predictors replaced,
 * `written-forms.ts`) read where it was not fitted, by quantity.
 *
 *   node research/skills/predictor-read.mjs [--tables strikes,steps] [--skills kick/front,...] [--bodies man,...] [--by dealt] [--record] [--json <file>]
 *   node research/skills/predictor-read.mjs --forks <entrant> [--against <entrant>] [--bank <sha>] [--skills straight-punch/moving,...] [--by dealt] [--json <file>]
 *
 * - **Drill trials held out**: each table's trials in `FOLDS` folds by their place in their
 *   profile; each fold read by readers made of the rest alone (a predictor fitted again on them,
 *   `fitPredictor`, on every body's). Those read are of the bodies `--bodies` names (every one
 *   unless named); a trial whose striker held anything is left out, and so is one that struck a
 *   body no model has.
 * - **The fight record** (`--record`, the empty-handed man's mirror under `option-tuned`): each
 *   strike the Mind ran, read as the Mind reads it (its skill and limb as the body holds them,
 *   `strikesOf`, `strikeSkill`; at the range to its reach), against the foe's life that fell
 *   while it ran, until its side next took another Option (at most `RUN` s). No reader was
 *   fitted on the record, so every bout is held out.
 * - **A bank's forks held out** (`--forks`, the matchup's newest bank or the one at `--bank`,
 *   `fork-bank.mjs`; its foe the entrant's mirror unless `--against` names another): each skill's
 *   forks (`forkRowsOf`) in `FOLDS` folds by their state, each fold read by the predictor in
 *   place, by predictors fitted on the rest from forks, every Option forked and the Mind's picks
 *   alone, and by the rest's mean (`forks`); in place of the drill trials.
 *
 * A start past a reader's reach (`ProfileReading.reach`) is answered as it says: the blow does not
 * land (`MISSES`: none landed, none dealt), and nothing else of it.
 *
 * For each reader and quantity: how many it was asked, the share it answered, its mean error
 * (bias) and root mean square error, each with its standard error, and where a predictor and a
 * written form both answered, the predictor's mean squared error less the form's, with its
 * standard error (the bar's 3). One quantity (`--by`, the dealt unless named) is also said by range,
 * by the two postures, by phase and by body.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const { values: flags } = parseArgs({ options: { tables: { type: "string", default: "strikes,steps" }, skills: { type: "string" }, bodies: { type: "string" }, by: { type: "string", default: "dealt" }, record: { type: "boolean", default: false },
  forks: { type: "string" }, against: { type: "string" }, bank: { type: "string" }, json: { type: "string" } } });

await import("../../tests/harness/preload-data.mjs");
const { boutSides, fitPredictor, fitRows, forkLinesIn, forkRowsOf, PREDICTOR_TABLES } = await import("./predictors.mjs");
const { bankFor } = await import("../minds/record.mjs");
const { EVALUATIONS } = await import("../../src/app/node/evaluation.ts");
const { measuredOn } = await import("../../src/skills/framework/profile/lookup.ts");
const { predicted } = await import("../../src/skills/framework/outcomes.ts");
const { readProfile } = await import("../../src/skills/framework/profile/reading.ts");
const { profilesFor } = await import("../../src/skills/framework/profile/lookup.ts");
const { profileAgainst } = await import("../../src/skills/framework/profile/across.ts");
const { formReading } = await import("./written-forms.ts");
const { BODY_MODELS, modelSpec } = await import("../../src/core/bodies/models.ts");
const { struckNumbers, startVelocity } = await import("../../src/skills/framework/profile/numbers.ts");
const { EXIT_KEYS } = await import("../../src/skills/framework/profile/profile.ts");

/** How many folds a table's trials are held out in. */
const FOLDS = 5;
/** The longest a strike in the record is read as running, s. */
const RUN = 3;
/** The span of a range's bin, m. */
const BIN = .2;

/**
 * **An outcome model of `profiles` read by `readAs`** (`OutcomeModel`): an act's profiles as
 * measured where fresh, else stale (`profilesFor`), against the struck body's where one was
 * (`profileAgainst`).
 */
const profilesReadBy = (profiles, readAs) => ({
  act(table, asked) {
    const found = profilesFor(profiles, asked);
    return found && { stale: found.stale, reading: (struck, spec, postures) => { const profile = profileAgainst(found.read, struck); return profile ? readAs(profile, spec, postures) : null; } };
  },
});

/** The readers compared: each made of a table's profiles of one skill (`profiles`) and, for a predictor, of the same trials fitted. */
const READERS = Object.freeze({
  nearest: (table, profiles) => profilesReadBy(profiles, readProfile),
  written: (table, profiles) => profilesReadBy(profiles, formReading),
  predicted: (table, profiles, skill) => predicted({ [table]: [fitPredictor(table, skill, profiles).predictor] }),
});

/** The quantities read: each from an expectation (`Expected`) and from a trial, in a share of a life where it is life; undefined where either records none. */
const QUANTITIES = Object.freeze([
  ["done", (e) => e.done, (t) => +t.done], ["dealt", (e) => e.dealt, (t, own, struck) => struck ? t.dealt / struck : undefined],
  ["taken", (e) => e.taken, (t, own) => t.taken / own], ["seconds", (e) => e.seconds, (t) => t.seconds],
  ["recovers", (e) => e.recovers, (t) => t.recovers ?? undefined], ["down", (e) => e.down, (t) => +t.down],
  ...EXIT_KEYS.map((key) => [`exit.${key}`, (e) => e.exit?.[key], (t) => t.exit?.[key]]),
]);

/** What a reading says of a start past its reach: the blow does not land. */
const MISSES = Object.freeze({ done: 0, dealt: 0 });

/** What `reading` (null with none) says of `start` against `struck`: its expectation, that it misses where the start is past its reach, else nothing. */
const answerOf = (reading, start, struck) => reading ? reading.expect(start, struck) ?? (start.range > reading.reach(start.phase) ? MISSES : null) : null;

/** Every model's spec, and the one a trial's struck numbers name; null where none does. */
const SPECS = new Map(BODY_MODELS.map((model) => [model, modelSpec(model)]));
const struckSpec = (numbers) => numbers ? [...SPECS.values()].find((spec) => { const at = struckNumbers(spec); return at.stature === numbers.stature && at.mass === numbers.mass; }) ?? null : null;

/** A running tally of errors: count, sum and sum of squares of the error, and of the squared error. */
const tally = () => ({ asked: 0, n: 0, e: 0, e2: 0, s2: 0, s4: 0 });
const add = (t, error) => { t.n++; t.e += error; t.e2 += error * error; t.s2 += error * error; t.s4 += error ** 4; };
/** A tally in words: answered of asked, bias ± its standard error, root mean square error, and the mean squared error ± its standard error. */
function said(t) {
  if (!t.n) return `0 of ${t.asked}`;
  const mean = t.e / t.n, sd = Math.sqrt(Math.max(0, t.e2 / t.n - mean * mean)), mse = t.s2 / t.n, sdSq = Math.sqrt(Math.max(0, t.s4 / t.n - mse * mse));
  return `${t.n}/${t.asked} bias ${mean.toFixed(4)}±${(sd / Math.sqrt(t.n)).toFixed(4)} rmse ${Math.sqrt(mse).toFixed(4)} mse ${mse.toFixed(5)}±${(sdSq / Math.sqrt(t.n)).toFixed(5)}`;
}

/** The tallies of one comparison, by reader, quantity and group ("all", a range's bin, a posture pair, a body), and each predictor-less-form paired difference by quantity. */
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

/** Each held-out trial of `table`'s `profiles`, read by every reader made of the rest of its folds. */
function drill(table, profiles, skills, out) {
  for (const skill of skills) {
    const own = profiles.filter((profile) => profile.measured.skill === skill);
    for (let fold = 0; fold < FOLDS; fold++) {
      const rest = own.map((profile) => ({ ...profile, trials: profile.trials.filter((_, i) => i % FOLDS !== fold) }));
      const models = Object.fromEntries(Object.entries(READERS).map(([name, make]) => [name, make(table, rest, skill)]));
      for (const profile of own) {
        if (flags.bodies && !flags.bodies.split(",").includes(profile.measured.body)) continue;
        const striker = SPECS.get(profile.measured.body), acts = Object.fromEntries(Object.entries(models).map(([name, model]) => [name, model.act(table, profile.measured)]));
        profile.trials.forEach((trial, i) => {
          if (i % FOLDS !== fold || trial.start.held?.own) return;
          const struck = struckSpec(trial.start.struck);
          if (trial.start.struck && !struck) return;
          const postures = trial.start.postures ?? { own: "standing", target: "standing" }, { held: _, ...start } = trial.start;
          const groups = ["all", `${skill} ${profile.measured.limb ?? ""}`.trim(), `range ${(Math.floor(start.range / BIN) * BIN).toFixed(1)}`, `postures ${postures.own}/${postures.target}`, `body ${profile.measured.body}`, `phase ${start.phase}`];
          const read = {};
          for (const [name, act] of Object.entries(acts)) read[name] = answerOf(act?.reading(struck, striker, postures) ?? null, start, struck);
          for (const [quantity, ofExpected, ofTrial] of QUANTITIES) {
            const actual = ofTrial(trial, striker.wounds.hp.value, struck?.wounds.hp.value);
            if (actual === undefined) continue;
            const errors = {};
            for (const [name, expected] of Object.entries(read)) {
              out.asked(name, quantity, groups);
              const value = expected ? ofExpected(expected) : undefined;
              if (value === undefined) continue;
              errors[name] = value - actual;
              out.read(name, quantity, groups, errors[name]);
            }
            if (errors.predicted !== undefined && errors.written !== undefined) out.pair(quantity, errors.predicted ** 2 - errors.written ** 2);
          }
        });
      }
    }
  }
}

/** Each strike the empty-handed man's mirror ran in the fight record, read by every reader made of the strikes' whole table, against the foe's life that fell while it ran. */
async function record(out) {
  const { rowsIn, RECORD, readingOf } = await import("../minds/record.mjs");
  const { followed } = await import("../minds/value-fit.mjs");
  const { drainOf, GAME_ENDS } = await import("../../src/game/arena/end-rule.ts");
  const { strikesOf } = await import("./strikes/strike-keys.mjs");
  const { strikeSkill } = await import("../../src/skills/framework/profile/lookup.ts");
  const { OPTION_PRESETS } = await import("../../src/entrants/option/mind.ts");
  const drained = drainOf(GAME_ENDS), man = modelSpec("man"), mind = OPTION_PRESETS["option-tuned"].config, { executors, actions } = strikesOf(man, mind);
  const skillOf = new Map(actions.map((action) => [action.name, strikeSkill(man, executors, action)]));
  const profiles = JSON.parse(readFileSync(join(ROOT, PREDICTOR_TABLES[0].from), "utf8")).profiles;
  const models = Object.fromEntries(Object.entries(READERS).map(([name, make]) => [name, (skill) => make("strikes", profiles.filter((profile) => profile.measured.skill === skill), skill)]));
  const made = new Map(), modelOf = (name, skill) => made.get(`${name} ${skill}`) ?? made.set(`${name} ${skill}`, models[name](skill)).get(`${name} ${skill}`);
  let rows = 0;
  for await (const row of rowsIn(join(RECORD, "option-lean_man_empty_empty_v_option-lean_man_empty_empty"))) {
    rows++;
    for (const side of ["left", "right"]) {
      const mine = row.roots.filter((root) => root.side === side);
      mine.forEach((root, i) => {
        if (!root.ran) return;
        const line = root.lines.find((l) => l[0] === root.ran[0] && l[1] === root.ran[1]), name = row.options[root.ran[0]];
        if (!line || line[2] !== "strike") return;
        const [action, limb] = name.split(" "), skill = skillOf.get(action);
        if (!skill) return;
        let until = row.end;
        for (let j = i + 1; j < mine.length; j++) if (!mine[j].ran || mine[j].ran[0] !== root.ran[0]) { until = mine[j].t; break; }
        const dealt = followed(row.lives, row.end, side, root.t, Math.min(RUN, until - root.t), drained).dealt, r = readingOf(root);
        const asked = { body: "man", stature: man.stature.value, skill, limb, hz: 120, reaction: null, rate: 20, delay: 1 };
        const velocity = startVelocity({ x: r.foeAt[0] - r.at[0], z: r.foeAt[1] - r.at[1] }, { x: r.velocity[0] - r.foeVelocity[0], z: r.velocity[1] - r.foeVelocity[1] });
        const stance = r.stance.some((x) => x !== 0) && r.foeStance.some((x) => x !== 0) ? { own: { stagger: r.stance[0], width: r.stance[1], height: r.stance[2] }, target: { stagger: r.foeStance[0], width: r.foeStance[1], height: r.foeStance[2] } } : undefined;
        const postures = { own: "standing", target: r.foePosture }, groups = ["all", `${skill} ${limb}`, `range ${(Math.floor(r.apart / BIN) * BIN).toFixed(1)}`, `postures standing/${r.foePosture}`, `phase ${r.phase}`];
        const errors = {};
        for (const reader of Object.keys(READERS)) {
          out.asked(reader, "dealt", groups);
          const reading = modelOf(reader, skill).act("strikes", asked)?.reading(man, man, postures);
          const expected = reading?.expect({ range: Math.min(r.apart, reading.reach(r.phase)), phase: r.phase, velocity, ...(stance ? { stance } : {}) }, man);
          if (!expected) continue;
          errors[reader] = expected.dealt - dealt;
          out.read(reader, "dealt", groups, errors[reader]);
        }
        if (errors.predicted !== undefined && errors.written !== undefined) out.pair("dealt", errors.predicted ** 2 - errors.written ** 2);
      });
    }
  }
  return rows;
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
      const [of, label = "predicted less written"] = key.split("|");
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
  const entrants = EVALUATIONS.tournament.subjects([flags.forks, ...flags.against ? [flags.against] : []]).map((one) => one.id);
  const folder = bankFor([entrants[0], entrants[1] ?? entrants[0]], flags.bank), lines = forkLinesIn(folder), sideOf = boutSides();
  const named = new Map();
  for (const line of lines) for (const fork of line.forks) { const act = sideOf(line).actOf(fork.name); if (act && fork.run) named.set(act.skill, act.table); }
  const skills = [...named].filter(([skill]) => !flags.skills || flags.skills.split(",").includes(skill));
  const boards = new Map();
  for (const [skill, table] of skills) {
    const out = board();
    boards.set(skill, out);
    const rows = forkRowsOf(lines, skill, sideOf), placed = JSON.parse(readFileSync(join(ROOT, PREDICTOR_TABLES.find((one) => one.table === table).to), "utf8")).predictors;
    for (let fold = 0; fold < FOLDS; fold++) {
      const rest = rows.filter((row) => row.fold % FOLDS !== fold), picks = rest.filter((row) => row.picked);
      const readers = { "in place": predicted({ [table]: placed }), forked: predicted({ [table]: [fitRows(table, skill, rest).predictor] }), ...picks.length > 1 ? { picks: predicted({ [table]: [fitRows(table, skill, picks).predictor] }) } : {} };
      const asked = (row) => measuredOn(row.own, { skill, limb: row.levels.limb }, { ...row.settings, rate: row.settings.rate ?? row.settings.hz }), mean = meanOf(rest);
      for (const row of rows) {
        if (row.fold % FOLDS !== fold) continue;
        const postures = { own: row.levels.own, target: row.levels.target }, phase = row.levels.phase, apart = row.values.rho * row.striker.stature;
        const groups = ["all", `${skill} ${row.levels.limb ?? ""}`.trim(), row.picked ? "picked" : "not picked", `range ${(Math.floor(apart / BIN) * BIN).toFixed(1)}`, `phase ${phase}`];
        const read = {};
        for (const [name, model] of Object.entries(readers)) {
          const against = row.struck ? row.foe : null, reading = model.act(table, asked(row))?.reading(against, row.own, postures) ?? null;
          const range = table === "strikes" && reading ? Math.min(apart, reading.reach(phase)) : apart;
          read[name] = reading ? reading.expect({ range, phase, ...row.struck ? { velocity: [row.values.closing, row.values.across] } : {} }, against) : null;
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

const results = {};
if (flags.forks) {
  const { bank, boards } = forks();
  for (const [skill, out] of boards) {
    say(`${skill}: the forks of the bank at ${bank}, held out by state, ${FOLDS} folds`, out);
    results[skill] = Object.fromEntries([...out.tallies].map(([key, t]) => [key, t]));
  }
}
for (const table of flags.forks ? [] : flags.tables.split(",")) {
  const asked = PREDICTOR_TABLES.find((one) => one.table === table), profiles = JSON.parse(readFileSync(join(ROOT, asked.from), "utf8")).profiles;
  const skills = flags.skills ? flags.skills.split(",").filter((skill) => profiles.some((profile) => profile.measured.skill === skill)) : [...new Set(profiles.map((profile) => profile.measured.skill))];
  const out = board();
  drill(table, profiles, skills, out);
  say(`${table}: drill trials held out, ${FOLDS} folds`, out);
  results[table] = Object.fromEntries([...out.tallies].map(([key, t]) => [key, t]));
}
if (flags.record) {
  const out = board(), rows = await record(out);
  say(`the fight record: the empty-handed man's mirror, ${rows} bouts, each strike it ran`, out);
  results.record = Object.fromEntries([...out.tallies].map(([key, t]) => [key, t]));
}
if (flags.json) writeFileSync(flags.json, `${JSON.stringify(results)}\n`);
