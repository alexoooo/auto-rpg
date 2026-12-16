/**
 * **A skill's settings searched on one body**, for its record (`SkillRecord`,
 * `src/skills/framework/records.ts`): diagonal CMA (`cma.mjs`) over the settings that shape
 * its motion (`SEARCHES`), from the body's record where it has one and the Warrior's where not, the
 * rest held at the start's, each candidate played on its task's trials on that body, scored by their
 * mean and ranked as the confirmation keeps a best: by the score where it loses no more trials than
 * the start, the fewer lost first where it loses more. `--confirm` then plays the search's best and what it would replace on fresh trials
 * (other gaps, other seeds): the record the body plays now, or the search's start where the body
 * has none. The best is kept only where it scores above that there and loses no more trials; with
 * `--write`, what is kept is the body's row (`writeRecord`, `research/skills/skill-records.mjs`),
 * saying how it was made, and a record that is kept is left as it is. A best is written only once
 * its settings have been looked at (`requireLook`). A search whose settings are code (`lands`:
 * balance's run's) starts from that code (`start`), is confirmed against it, and writes nothing: its
 * kept best is landed in that code by hand.
 *
 * A search scores on what its skill is for. A way up is for rising, and its trials read the
 * seconds it takes. No strike is searched here: a strike's drill told none of its changes the way
 * its fights then did (the head punch's cell and every harder rung over 31 changes, the low
 * kick's over 12), so a candidate ranked on it is ranked on nothing its fights reward.
 *
 * - The sit-back: its record drives two ways up (`front-sit-back`, `sit-back`), so it is searched
 *   on the twin of both their table cells on the body, every loadout or `--loadout`'s (the way-up
 *   drill's fresh falls and bouts, `research/skills/recovery/way-up-trials.mjs`), each fall risen by the
 *   drills' Mind with the cell's way up first and every staged way up on the candidate
 *   (`stagedValue`), at 120 Hz, and confirmed on the cells' own falls at 120 and 480 Hz, the worse
 *   counting. The search moves its three stages' times; their postures are authored.
 *   A trial scores the cell's value negated: the way up's seconds an attempt, one not reaching
 *   where it goes at `ATTEMPT_CAP`; a fall not exercised scores nothing. A record it writes leaves
 *   the body's ways up's predictors stale for the game's Mind until they are fitted again from
 *   forks (`research/skills/predictors.mjs --write`); the table reads none.
 * - The roll: the same way, on the cells of the ways up its record (the body's step-up record,
 *   `record`) drives, `staged-roll` and `staged-down`. The search moves the joint angles the
 *   roll's four poses drive toward and each pose's time; the record's roll poses are the game's
 *   (`ROLL_POSES`) where it has none of its own, and a row it writes keeps how the rest was made.
 *   The step-up's loadout rows (the Warrior's) keep the times they set. Its profiles are stale
 *   after a write, as the sit-back's.
 *
 * A body with no record of its own starts from the Warrior's (`--source` names another body whose
 * record it starts from, its own or not), its lengths (`SEARCHES`' `lengths`, m) scaled by the
 * body's stature over the source's and its heights (`heights`, m) kept: a height is measured from
 * the ground to a target that is the same for every body, so the same height keeps the source's
 * clearance over it. `--until` ends the search once its best scores that
 * much, `--patience` once that many generations have not raised it (a plateau); with `--patience`
 * and no `--generations` the search has no other end, and runs for as long as it keeps improving.
 * Its out file says how it ended (`ended`: `plateau`, `until`, or `generations` where its count
 * ran out first), and `--resume` goes on from one. Each generation it prints its reading on
 * stderr (`{"reading": { judged, against, seconds }}`: its kept best's score on the worse of its
 * rates, what the start scores so, its seconds in all), by which the hub ends it before its plateau
 * (`hub/recipe.mjs`'s `STALL`). `--try` plays the start
 * alone on the search's trials, at the game's rate and its confirmation's finer ones, and saves it as a
 * search's result (no generation), for `--confirm`
 * to keep where it serves.
 *
 *   node research/skills/skill-search.mjs <skill> <model> --out <file.json> [--generations 10 | --patience <generations>] [--lambda 16] [--sigma 0.2] [--until <score>] [--workers N] [--seed 1] [--resume]
 *   node research/skills/skill-search.mjs <skill> <model> --out <file.json> --try
 *   ... --source <model>: the start carried over from that body's record
 *   ... --set '{"lift": 0.7}': the start with those settings in its place, for a search or a --try
 *   ... --loadout <left,right>: one loadout's cells of its row, for a search, a --try or a --confirm
 *   node research/skills/skill-search.mjs <skill> <model> --confirm <file.json> [--write [--from "<what the search started from>"]]
 *
 * Harness: Node on Rapier (`DEFAULT_ENGINE`), each command one step late, on the fall bed
 * (`buildFall`); searched at 120 Hz, its best checked at 480 Hz as it rises (`cmaSearch`'s `check`),
 * its confirmation 120 and 480 Hz.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { execSync } from "node:child_process";
import { isMainThread, parentPort, workerData } from "node:worker_threads";
import "../../tests/harness/preload-data.mjs";
import { ATTEMPT_CAP } from "../../src/evaluation/way-up/read.ts";
import { modelSpec } from "../../src/core/bodies/models.ts";
import { ROLL_POSES } from "../../src/skills/recovery/shared/staged/stages.ts";
import { cmaSearch, workerPool } from "../cma.mjs";
import { CONFIRM_RATES, cellOf, drillTrials, playTrial, subjectOf } from "../drill-trials.mjs";
import { moveValue } from "./locomotion/move-drill.mjs";
import { RECORD_WAYS, stagedValue, tuningOn, wayCells } from "./recovery/way-up-trials.mjs";
import { recordsOf, writeRecord } from "./skill-records.mjs";
import { lookedOf, requireLook } from "../look-gate.mjs";
import { BALANCE_BRAKING, BALANCE_CYCLE, BALANCE_RUN, BALANCE_STRIDE } from "../../src/skills/locomotion/run/index.ts";
import { defaultLanes } from "../../scripts/lanes.mjs";

/** A searched posture's anatomical channels, on either side for a bilateral or relative channel; a pose's time has none. */
const postureChannels = (key) => {
  const channel = key.split(": ")[1];
  return channel === "scale" ? [] : /\.(?:@|near|far) /.test(channel)
    ? ["left", "right"].map(side => channel.replace(/\.(?:@|near|far) /, `.${side} `)) : [channel];
};

/** A sit-back dimension's stage (`"up: scale"`) and the scale of its time `settings` give it. */
const sitBackTime = (settings, key) => settings.stages[key.split(": ")[0]]?.scale ?? 1;

/** `settings` with a dimension's stage's time scaled by `scale`. */
function sitBackTimed(settings, key, scale) {
  const stage = key.split(": ")[0];
  return { ...settings, stages: { ...settings.stages, [stage]: { ...settings.stages[stage], scale } } };
}

/** A roll dimension's stage and what it moves: a channel of the stage's pose, or `scale`, its time's. */
const rollKey = (key) => { const [stage, what] = key.split(": "); return { stage, what }; };

/** The value a step-up's `settings` give a roll dimension: their own, else the game's roll's (`ROLL_POSES`) and a time unscaled. */
function rollValue(settings, key) {
  const { stage, what } = rollKey(key);
  return what === "scale" ? settings.stages[`roll ${stage}`]?.scale ?? 1 : (settings.roll ?? ROLL_POSES)[stage][what] ?? 0;
}

/** `settings` with a roll dimension set to `value`: the roll's poses the game's where the settings have none of their own. */
function rollWith(settings, key, value) {
  const { stage, what } = rollKey(key);
  if (what === "scale") return { ...settings, stages: { ...settings.stages, [`roll ${stage}`]: { ...settings.stages[`roll ${stage}`], scale: value } } };
  const roll = settings.roll ?? ROLL_POSES;
  return { ...settings, roll: { ...roll, [stage]: { ...roll[stage], [what]: value } } };
}

/**
 * A staged record's trials on `model`: the drill's trials of the table's way-up cells of the ways
 * up `record` drives (`RECORD_WAYS`; `loadout`'s cells alone where given), their training twin's
 * (`twin`, the search's) or the cells' own (`cell`, the confirmation's).
 */
const wayUpTrials = (record) => (model, held, loadout) => {
  const cells = wayCells(RECORD_WAYS[record], model, loadout);
  if (cells.length === 0) throw new Error(`the table has no way-up cell of ${RECORD_WAYS[record].join(" or ")} on ${model}${loadout ? ` holding ${loadout}` : ""}`);
  return cells.flatMap((cell) => drillTrials(cell, held));
};

/**
 * One drill trial of a staged record's `settings` (the record `as` makes of them) at `hz`: the
 * cell's subject with every staged way up of its mind on the body's tuning with them
 * (`stagedValue`, `tuningOn`), scored as the cell values it, negated, as lower is better there; no
 * score for a fall not made or not exercised. It ends down where an attempt did not reach.
 */
const wayUpTrial = (as) => async (settings, trial, hz) => {
  const played = await playTrial(trial, stagedValue(subjectOf(trial).value, tuningOn(trial, as(settings))), { hz });
  return { score: played.value === null ? null : -played.value, outcome: played.outcome, down: played.value !== null && played.outcome !== "reached" };
};

/**
 * A dash's settings as its run gait's research tuning (`RunConfig.tuning`): the run's, the braking
 * cycle's, the walk's and the stride's, each a part of its own over balance's run's (`BALANCE_CYCLE`,
 * `BALANCE_BRAKING`, `BALANCE_RUN`, `BALANCE_STRIDE`) and the run's record. A dimension
 * `"<part>: <key>"` is that part's key.
 */
// A key's name is its setting's path in its part, a nested setting's dotted (`stride: catch.reach`).
const dashValue = (settings, key) => { const [part, name] = key.split(": "); return name.split(".").reduce((at, step) => at[step], settings[part]); };
const dashWith = (settings, key, value) => {
  const [part, name] = key.split(": "), [first, nested] = name.split(".");
  const set = nested === undefined ? value : { ...settings[part][first], [nested]: value };
  return { ...settings, [part]: { ...settings[part], [first]: set } };
};

/** What a dash that never came up to 4 m/s, or never stood again, is scored as, s: the pace held and the stop's bar, each over its whole. */
const DASH_MISSED = Object.freeze({ reach: 10, stop: 4 });
/** What a stub costs a dash's score, s: a tiebreak between candidates as quick, never worth a tenth of a second. */
const DASH_STUB = 0.02;

/** The dash's trials as `held`, its bodies' run balance's (`run/balance`), as a look gives a move drill's Mind its variation. */
const dashTrials = (model, held) => drillTrials(cellOf({ body: modelSpec(model).model, skill: "dash" }), held, "run/balance")
  .map((trial) => ({ ...trial, variations: ["run/balance"] }));

/**
 * One dash of balance's run with `settings` on its run gait (`moveValue`) at `hz`, read by its feet:
 * the seconds to 4 m/s and to still again, together, the stubs a tiebreak, negated as higher is
 * better; down where it fell, which the search ranks before its score (`rank`), so no speed is
 * bought with a fall, and none with the stop.
 */
async function dashTrial(settings, trial, hz) {
  const played = await playTrial(trial, moveValue(subjectOf(trial).value, { gaits: { run: settings } }), { hz, feet: true });
  const { reach4, stopSeconds, stubs, fellIn } = played.feet;
  const score = -((reach4 ?? DASH_MISSED.reach) + (stopSeconds ?? DASH_MISSED.stop)) - DASH_STUB * stubs;
  return { score, outcome: played.outcome, down: fellIn !== null && Object.keys(fellIn).length > 0 };
}

/** What a way-up search plays and confirms on, in words. */
const wayUpSaid = (held) => held === "twin" ? "on their cells' training twins (the way-up drill's fresh falls and bouts) at 120 Hz" : "on their cells' own falls at 120 and 480 Hz, the worse counting";

/**
 * **What each skill's search plays**: the settings it searches, each with its range (the rest the
 * start's), read from settings by `get` and put into them by `set` where they are not the
 * settings' own keys, and `settle`, what the settings must keep between them; the trials it
 * searches on and confirms on (`search`, `confirm`, as `trials` takes them and `said` words
 * them), a trial's score, the score of a trial that threw (`error`: the worst a trial scores),
 * and what its lost trials are called (`lost`); the rates its confirmation plays at, the worse
 * counting (`rates`; it searches at the game's, 120 Hz);
 * its settings that are lengths of the body (`lengths`, m), scaled to a body that starts from
 * another's, and heights over the ground toward the target (`heights`, m), kept, where it has
 * either; and the skill whose record its settings are (`record`), where they are not a record of
 * their own, and the variation it tunes as its look names it (`variation`), where its record's skill's own is not.
 */
export const SEARCHES = {
  // Its three stages' times; their postures are authored (the recipe's step 4: timings and gains, never shape).
  "sit-back": { dims: [["plant: scale", .5, 1.5], ["sit back: scale", .5, 1.5], ["up: scale", .5, 1.5]],
    get: sitBackTime, set: sitBackTimed, channels: postureChannels,
    trials: wayUpTrials("sit-back"), search: "twin", confirm: "cell", said: wayUpSaid,
    trial: wayUpTrial((sitBack) => ({ sitBack })), error: -ATTEMPT_CAP, lost: "falls with an attempt not reached", rates: CONFIRM_RATES,
    task: "the way-up cells of front-sit-back and sit-back" },
  // Every channel the game's roll poses drive (`ROLL_POSES`), within each body's range, and each stage's time.
  roll: { dims: [["wind: hip.far flexion", .4, 2], ["wind: hip.far abduction", 0, .55], ["wind: hip.near flexion", -.35, .8], ["wind: shoulder.near flexion", 1.4, 3],
      ["swing: hip.far flexion", .2, 1.8], ["swing: hip.far internal rotation", -.5, .64], ["swing: hip.near abduction", -.2, .55], ["swing: lumbar flexion", 0, .88],
      ["swing: shoulder.far flexion", .4, 2.6], ["swing: shoulder.near flexion", .2, 2.6], ["swing: shoulder.near abduction", .4, 3],
      ["over: hip.far flexion", .4, 2], ["over: hip.far abduction", 0, .55], ["over: shoulder.near flexion", 1.4, 3],
      ["flat: shoulder.near flexion", 1.4, 3], ["flat: shoulder.far internal rotation", -1.5, .4], ["flat: elbow.far flexion", .6, 2.4],
      ["wind: scale", .1, 1.2], ["swing: scale", .3, 2], ["over: scale", .3, 2.4], ["flat: scale", .3, 1.8]],
    get: rollValue, set: rollWith, channels: postureChannels, record: "step-up",
    trials: wayUpTrials("step-up"), search: "twin", confirm: "cell", said: wayUpSaid,
    trial: wayUpTrial((stepUp) => ({ stepUp })), error: -ATTEMPT_CAP, lost: "falls with an attempt not reached", rates: CONFIRM_RATES,
    task: "the way-up cells of staged-roll and staged-down" },
  // Balance's run on the dash: the run's lead and lean and its swing's feedback on its speed, the
  // braking cycle's period, rate, lean and its swings' clearance of the stance sole, the walk's pace
  // it hands over at, and the stride's lever and catches as it hands back; found together, as one
  // alone falls (its probes one at a time). Its start is balance's run as it stands (`BALANCE_CYCLE`,
  // `BALANCE_BRAKING`, `BALANCE_RUN`, `BALANCE_STRIDE` over the run's record); its best is landed in
  // those by hand.
  "run/balance": { dims: [["run: ahead", .6, 2.4], ["run: leanGain", .05, .6], ["run: leanMost", .15, .5], ["run: cv", .15, .45],
      ["braking: period", .85, 1.2], ["braking: brake", 3, 8], ["braking: lean", -.3, .1], ["braking: clear", .1, .2], ["walk: run", 1.5, 2.6],
      ["stride: recoveryLever", .3, 1], ["stride: catch.longest", 1, 1.8], ["stride: catch.effort", .5, 1], ["stride: catch.reach", 0, .2]],
    get: dashValue, set: dashWith, record: "run", variation: "run/balance", lands: "BALANCE_CYCLE, BALANCE_BRAKING, BALANCE_RUN and BALANCE_STRIDE, src/skills/locomotion/run/index.ts",
    start: (model) => {
      const { run, braking } = recordsOf("run")[modelSpec(model).model].settings;
      return { run: { cv: run.cv, ...BALANCE_CYCLE }, braking: { period: braking.period, brake: braking.brake, lean: braking.lean, ...BALANCE_BRAKING },
        walk: { run: BALANCE_RUN }, stride: BALANCE_STRIDE };
    },
    trials: dashTrials, search: "twin", confirm: "cell",
    said: (held) => held === "twin" ? "on the dash's training twin at 120 Hz" : "on the dash's own trials at 120 and 480 Hz, the worse counting",
    trial: dashTrial, error: -(DASH_MISSED.reach + DASH_MISSED.stop), lost: "falls", rates: CONFIRM_RATES,
    task: "the dash cell" },
};

/** The search's ranges intersected with every channel they drive on `model`, rounded inward to the decoded angles' precision. */
export function searchOn(skill, model) {
  const search = SEARCHES[skill];
  if (!search?.channels) return search;
  const spec = modelSpec(model), ranges = new Map(spec.joints.flatMap(joint => joint.dofs.map(dof =>
    [`${joint.name} ${dof.positive}`, [dof.min.value + dof.bind.value, dof.max.value + dof.bind.value]])));
  return { ...search, dims: search.dims.map(([key, lo, hi]) => {
    for (const channel of search.channels(key)) {
      const range = ranges.get(channel);
      if (!range) throw new Error(`${skill}'s ${key} asks ${channel}, which ${model} lacks`);
      lo = Math.max(lo, Math.ceil(range[0] * 1e4) / 1e4);
      hi = Math.min(hi, Math.floor(range[1] * 1e4) / 1e4);
    }
    if (lo > hi) throw new Error(`${skill}'s ${key} has no range on ${model}`);
    return [key, lo, hi];
  }) };
}

/**
 * The settings a search starts from on `model`: `source`'s record, else its body's, else the
 * Warrior's; carried from another body, its lengths scaled by the body's stature over the
 * source's, its heights kept.
 */
export function startOf(skill, model, source) {
  if (SEARCHES[skill].start) return SEARCHES[skill].start(model);
  const records = recordsOf(SEARCHES[skill].record ?? skill), spec = modelSpec(model), from = source ?? (records[spec.model] ? model : "man"), fromSpec = modelSpec(from);
  const start = structuredClone(records[fromSpec.model].settings);
  if (fromSpec.model === spec.model) return start;
  const scale = spec.stature.value / fromSpec.stature.value;
  for (const key of SEARCHES[skill].lengths ?? []) if (typeof start[key] === "number") start[key] = Number((start[key] * scale).toFixed(4));
  return start;
}

/** `settings` with the searched dimensions set from `u` in the unit cube, and what they must keep between them kept (`settle`). */
export function decode(search, start, u) {
  let out = { ...start };
  search.dims.forEach(([key, lo, hi], i) => {
    const value = Number((lo + (hi - lo) * Math.min(1, Math.max(0, u[i]))).toFixed(4));
    out = search.set ? search.set(out, key, value) : { ...out, [key]: value };
  });
  return search.settle?.(out) ?? out;
}

/** `text` written to `file` whole: beside it first, then moved over it, so a search cut off mid-write leaves the last whole one to resume. */
function save(file, text) {
  writeFileSync(`${file}.part`, text);
  renameSync(`${file}.part`, file);
}

/** The mean of `numbers` that are not null; null where none is. */
const meanOf = (numbers) => { const counted = numbers.filter((one) => one !== null && one !== undefined); return counted.length === 0 ? null : counted.reduce((sum, one) => sum + one, 0) / counted.length; };

/** Each of `trials` of `settings`, played on the pool at `hz` (the trial's world's own rate where not given): their mean score, of the trials that count, and how many were lost. */
async function scored(pool, settings, trials, hz) {
  // Each reading says which trial it is.
  const each = await Promise.all(trials.map(async (trial) => ({ trial, ...await pool.evaluate({ settings, trial, hz }) })));
  const error = each.find((r) => r.error);
  return { score: meanOf(each.map((r) => r.score)), falls: each.filter((r) => r.down).length, each, ...(error ? { error: error.error } : {}) };
}

/**
 * `settings` confirmed on `trials` at each of `rates` (one play at the world's own where none):
 * the worse of their scores, higher better, the one a record is kept on, and the most trials lost
 * at any.
 */
async function confirmed(pool, settings, trials, rates) {
  const byRate = [];
  for (const hz of rates ?? [undefined]) byRate.push({ ...(hz === undefined ? {} : { hz }), ...await scored(pool, settings, trials, hz) });
  const worst = byRate.reduce((a, b) => b.score < a.score ? b : a);
  return { score: worst.score, falls: Math.max(...byRate.map((one) => one.falls)), byRate: byRate.map(({ each: _, ...one }) => one), each: worst.each,
    ...(byRate.find((one) => one.error) ? { error: byRate.find((one) => one.error).error } : {}) };
}

if (!isMainThread && workerData?.search) {
  const search = SEARCHES[workerData.skill];
  parentPort.on("message", async ({ id, x }) => {
    let r; try { r = await search.trial(x.settings, x.trial, x.hz ?? 120); } catch (error) { r = { score: search.error, down: true, error: String(error?.stack ?? error) }; }
    parentPort.postMessage({ id, r });
  });
} else if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values, positionals: [skill, model] } = parseArgs({ allowPositionals: true, options: { out: { type: "string" }, confirm: { type: "string" }, write: { type: "boolean" },
    from: { type: "string" }, generations: { type: "string" }, lambda: { type: "string" }, sigma: { type: "string" }, workers: { type: "string" }, seed: { type: "string" }, resume: { type: "boolean" },
    until: { type: "string" }, patience: { type: "string" }, try: { type: "boolean" }, loadout: { type: "string" }, set: { type: "string" }, source: { type: "string" } } });
  const search = searchOn(skill, model);
  if (!search || !model) throw new Error(`usage: <skill> <model>, skill one of ${Object.keys(SEARCHES).join(", ")}`);
  const recordName = search.record ?? skill;
  if (values.loadout !== undefined && !search.rates) throw new Error(`${skill}'s trials are not a table row's: --loadout is not theirs`);
  const workers = Number(values.workers ?? defaultLanes());
  const pool = workerPool(fileURLToPath(import.meta.url), { search: true, skill }, workers);
  const body = modelSpec(model).model, started = Date.now();
  // The movement the search tunes, as its look names it (`requireLook`).
  const looked = lookedOf(search.variation ?? recordName);
  if (values.confirm) {
    const found = JSON.parse(readFileSync(values.confirm, "utf8")), trials = search.trials(model, search.confirm, values.loadout ?? found.loadout);
    // What the best must beat: the record the body plays now, which a search resumed after an install no longer starts from; its start where the body has none.
    // A search whose settings are code (`lands`) is held against its start, the code as it stands.
    const recorded = recordsOf(recordName)[body], record = search.lands ? undefined : recorded?.settings, against = record ? "record" : "start";
    const base = await confirmed(pool, record ?? found.start, trials, search.rates), best = await confirmed(pool, found.best.settings, trials, search.rates);
    const kept = best.score > base.score && best.falls <= base.falls ? "best" : against;
    const report = { skill, body, ...(search.rates ? { rates: search.rates } : {}), trials: trials.length, on: search.confirm, ...(found.ended ? { ended: found.ended } : {}), against,
      base: { score: base.score, falls: base.falls, byRate: base.byRate, each: base.each }, best: { score: best.score, falls: best.falls, byRate: best.byRate, each: best.each }, kept,
      seconds: Math.round((Date.now() - started) / 1000) };
    console.log(JSON.stringify(report));
    // A trial that threw is a defect, not a lost trial: nothing is kept on it.
    const threw = base.error ?? best.error;
    if (threw) { await pool.terminate(); throw new Error(`a confirming trial threw, nothing is written: ${threw}`); }
    if (values.write && search.lands) console.log(`${skill}: its settings are code, not a record: land the kept settings in ${search.lands} by hand`);
    else if (values.write && kept === "record") console.log(`${recordName}: ${body}'s record is kept as it is, nothing written`);
    else if (values.write) {
      const commit = execSync("git rev-parse --short=8 HEAD").toString().trim(), settings = kept === "best" ? found.best.settings : found.start;
      // A best is written only once its settings have been looked at (`npm run look -- <body> <variation> --tuning <its settings>`).
      if (kept === "best") { try { requireLook({ body, variation: looked, tuning: settings, drill: true }); } catch (error) { await pool.terminate(); throw error; } }
      const fmt = (x) => x.toFixed(3);
      const made = `Searched on the ${body} at ${commit} (research/skills/skill-search.mjs): CMA over ${search.dims.map(([key]) => key).join(", ")} from ${values.from ?? found.from}, `
        + `${found.checkpoint?.generation ?? found.log.length} generations of ${found.lambda}, on ${search.task} ${search.said(search.search)}, ${found.trials} trials a candidate, ${found.seconds} s; `
        + `on fresh trials ${search.said(search.confirm)} the search's best scored ${fmt(best.score)} (${best.falls} ${search.lost}) and ${record ? "the record it replaces" : "its start"} ${fmt(base.score)} (${base.falls} ${search.lost}): `
        + (kept === "best" ? "the best is kept." : "the start is kept.");
      // A search of part of a record keeps how the rest of it was made.
      writeRecord(recordName, body, search.record && recorded ? `${recorded.made} Its ${skill}: ${made}` : made, settings);
      console.log(`${recordName}: ${body}'s row written`);
    }
    await pool.terminate();
    process.exit(0);
  }
  if (!values.out) throw new Error("--out <file.json>");
  mkdirSync(dirname(values.out), { recursive: true });
  const set = values.set ? JSON.parse(values.set) : null;
  const saved = values.resume && existsSync(values.out) ? JSON.parse(readFileSync(values.out, "utf8")) : null, resume = saved?.checkpoint, before = saved?.seconds ?? 0;
  if (saved && (saved.skill !== skill || saved.body !== body)) throw new Error(`${values.out} is a search of ${saved.skill} on ${saved.body}, not of ${skill} on ${body}`);
  const loadout = saved?.loadout ?? values.loadout, start = saved?.start ?? { ...startOf(skill, model, values.source), ...set }, trials = search.trials(model, search.search, loadout), lambda = Number(values.lambda ?? 16);
  // With a plateau to end on and no count given, the search runs until it ends on one.
  const generations = Number(values.generations ?? (values.patience === undefined ? 10 : Number.MAX_SAFE_INTEGER));
  const sourceBody = modelSpec(values.source ?? (recordsOf(recordName)[body] ? model : "man")).model;
  const from = saved?.from ?? (`the ${sourceBody}'s record${sourceBody === body ? "" : `, its lengths scaled by the body's stature${search.heights ? " and its heights kept" : ""}`}`
    + (set ? ` with ${Object.entries(set).map(([key, value]) => `${key} ${value}`).join(", ")}` : ""));
  if (values.try) {
    // Scored as the search scores, and at its confirmation's finer rates beside it.
    const r = await scored(pool, start, trials), rates = [];
    for (const hz of (search.rates ?? []).slice(1)) { const at = await scored(pool, start, trials, hz); rates.push({ hz, score: at.score, falls: at.falls }); }
    const seconds = Math.round((Date.now() - started) / 1000);
    save(values.out, JSON.stringify({ skill, body, ...(loadout ? { loadout } : {}), from, start, lambda: 0, trials: trials.length, dims: search.dims, log: [], seconds, best: { score: r.score, settings: start, falls: r.falls, each: r.each } }));
    console.log(JSON.stringify({ skill, body, start: { score: r.score, falls: r.falls }, rates, seconds }));
    await pool.terminate();
    process.exit(0);
  }
  const until = values.until === undefined ? Infinity : Number(values.until), patience = Number(values.patience ?? Infinity);
  const unit = search.dims.map(([key, lo, hi]) => Math.min(1, Math.max(0, ((search.get ? search.get(start, key) : start[key]) - lo) / (hi - lo))));
  let raised = resume?.best.g ?? 0, ended = null;
  // The trials the start loses here: the most a candidate may lose and be ranked by its score alone, as the confirmation keeps a best losing no more than the record.
  const begun = await scored(pool, start, trials), allowed = begun.falls;
  console.error(`${skill} on ${body}: ${trials.length} trials a candidate, ${lambda} candidates a generation, ${values.generations === undefined && values.patience !== undefined ? `until ${patience} generations raise nothing` : `${generations} generations`}, ${workers} workers, the start losing ${allowed}`);
  // Ranked as its confirmation keeps a best (`kept`): within the start's trials lost, by the score; past them, the fewer lost first, whatever it scores.
  const rank = (a, b) => Math.max(a.falls, allowed) - Math.max(b.falls, allowed) || b.score - a.score;
  // What a best must beat (its readings' `against`): the start on the worse of its rates, as its confirmation reads both; read once a search, kept in its file.
  let against = saved?.against;
  if (against === undefined) {
    let worse = { ...begun, score: begun.score ?? search.error };
    for (const hz of (search.rates ?? []).slice(1)) { const r = await scored(pool, start, trials, hz), at = { ...r, score: r.score ?? search.error }; if (rank(at, worse) > 0) worse = at; }
    against = worse.score;
  }
  /** What the search holds as its result: the best it keeps on the worse of its rates (`cmaSearch`'s `kept`), as its confirmation will read it. */
  const held = (kept) => ({ score: (kept.worse ?? kept.r).score, settings: decode(search, start, kept.u), falls: (kept.worse ?? kept.r).falls, each: kept.r.each, g: kept.g,
    ...(kept.worse ? { searched: { score: kept.r.score, falls: kept.r.falls } } : {}) });
  const { best, kept } = await cmaSearch({ look: { body, variation: looked }, n: search.dims.length, start: unit, sigma: Number(values.sigma ?? .2), lambda, generations, seed: Number(values.seed ?? 1), resume,
    // A candidate none of whose trials counts scores as one that threw.
    score: async (u) => { const r = await scored(pool, decode(search, start, u), trials); return { ...r, score: r.score ?? search.error }; },
    rank,
    // A best that has risen is read at its confirmation's finer rates too, in the background: one losing more trials there is told at once. Its reading is the worst of those rates, with its settings.
    check: search.rates?.length > 1 ? async (risen) => {
      const settings = decode(search, start, risen.u);
      let worst = null;
      for (const hz of search.rates.slice(1)) {
        const r = await scored(pool, settings, trials, hz), lost = r.falls - risen.r.falls, at = { ...r, score: r.score ?? search.error };
        console.error(JSON.stringify({ checked: risen.g, hz, score: +at.score.toFixed(4), falls: r.falls, searched: { score: +risen.score.toFixed(4), falls: risen.r.falls },
          ...(lost > 0 ? { fails: `${lost} more ${search.lost} at ${hz} Hz` } : {}), settings }));
        if (!worst || rank(at, worst) > 0) worst = at;
      }
      return worst;
    } : undefined,
    onGeneration(entry, { best, kept, checkpoint }) {
      // Each generation's best with its settings, so any generation's best can be probed again.
      const { u, ...read } = entry;
      console.error(JSON.stringify({ ...read, settings: decode(search, start, u), seconds: Math.round((Date.now() - started) / 1000) }));
      // Its reading, for whoever runs it to stop it by (`hub/recipe.mjs`'s `STALL`): what its result is judged on so far (none before a best is read at every rate), against what it must beat.
      console.error(JSON.stringify({ reading: { judged: search.rates?.length > 1 && !kept.worse ? null : held(kept).score, against, seconds: before + Math.round((Date.now() - started) / 1000) } }));
      raised = best.g ?? raised;
      // How the search ended, once it has: on its plateau, at `--until`'s score, or at its count of generations with neither reached.
      ended = best.score >= until ? "until" : entry.g - raised >= patience ? "plateau" : entry.g + 1 >= generations ? "generations" : null;
      save(values.out, JSON.stringify({ skill, body, ...(loadout ? { loadout } : {}), from, start, against, lambda, trials: trials.length, dims: search.dims, log: checkpoint.log,
        seconds: before + Math.round((Date.now() - started) / 1000), ...(ended ? { ended } : {}),
        best: held(kept), checkpoint }));
      if (ended) return false;
    } });
  // The last best is checked as the search ends, so what it keeps is written again once every check is in.
  const final = held(kept);
  save(values.out, JSON.stringify({ ...JSON.parse(readFileSync(values.out, "utf8")), best: final }));
  console.log(JSON.stringify({ skill, body, ended, best: final, risen: { score: best.score, g: best.g }, seconds: Math.round((Date.now() - started) / 1000) }));
  await pool.terminate();
  process.exit(0);
}
