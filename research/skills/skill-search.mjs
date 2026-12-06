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
 * saying how it was made, and a record that is kept is left as it is. A best is written only once a
 * look at its settings says it still looks like the motion (`requireLook`).
 *
 * - The bite: the table's cells of the body's bite row (`rowOf`, `research/drill-trials.mjs`;
 *   `--loadout` one cell), played on the Strike drill's `sparring-bite` rung, searched on its
 *   training twin at 120 Hz and confirmed on the cells' own cases at 120 and 480 Hz, the worse
 *   counting ([the skill recipe](../../docs/recipes/skill.md#research-scores-on-its-drill): research
 *   scores on its drill). A candidate is the cell's subject, the drills' Option Mind, its bite so
 *   tuned (`withTuning`); a trial scores its value as the cell values it, a blow short of the bar
 *   graded below it (`searchScore`), and the confirmation keeps a record on the value. The rung is
 *   the head at the legs of a foe fighting back, where a bite that holds on is struck over (a
 *   profile's rung, which the Mind prices the bite by).
 * - The front kick (`kick/front`): the same way, on the cells of the body's kick row, the trials
 *   its variation is offered (`offered`: its base rung), played with the body running it. Its
 *   timings and gains alone are searched; its poses are authored.
 * - The head punch (`straight-punch/head`): the same way, on the cells of the body's punch row, the
 *   trials it is offered (its high mark), played with the body running it; its window, its drive
 *   past the head and its timings alone, its stroke and its trunk authored.
 * - The head punch's actor (`straight-punch/head/actor`): not a search but a training over its
 *   record held fixed (`trainActor`), run, read, resumed, confirmed and written as a search is: the
 *   trunk punch's actor retrained on its environment's half of the same twins, each policy kept
 *   played on the other half, its best confirmed against the record on its cells' own cases, and
 *   written as the record's network (its install's check said in `made`).
 * - The low front kick (`low-kick/front`): the same way, on the cells of the body's low kick row, the
 *   trials it is offered, played as the bite is on a profile's rung, `sparring-laid` (a foe laid
 *   down fighting back, which sits up as it would), its twin searched and its own cases confirmed;
 *   its window nearer; its timings and gains alone.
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
 * (`hub/skill.mjs`'s `STALL`). `--try` plays the start
 * alone on the search's trials, at the game's rate and its confirmation's finer ones, and saves it as a
 * search's result (no generation), for `--confirm`
 * to keep where it serves.
 *
 *   node research/skills/skill-search.mjs <skill> <model> --out <file.json> [--generations 10 | --patience <generations>] [--lambda 16] [--sigma 0.2] [--until <score>] [--workers N] [--seed 1] [--resume]
 *   node research/skills/skill-search.mjs <skill> <model> --out <file.json> --try
 *   ... --source <model>: the start carried over from that body's record
 *   ... --set '{"lift": 0.7}': the start with those settings in its place, for a search or a --try
 *   ... --loadout <left,right>: one loadout's cells of its row, for a search, a --try or a --confirm
 *   ... --target <model>: of a strike's trials, those at that body alone (its condition's `target`), for a search, a --try or a --confirm
 *   node research/skills/skill-search.mjs <skill> <model> --confirm <file.json> [--write [--from "<what the search started from>"]]
 *   node research/skills/skill-search.mjs straight-punch/head/actor <model> --out <file.json> [--resume]: a training, its run in <file.json>.run/
 *
 * Harness: Node on Rapier (`DEFAULT_ENGINE`), each command one step late. A strike: the bout
 * world (`playCase`); the sit-back and the roll: the fall bed (`buildFall`); each searched at
 * 120 Hz, its best checked at 480 Hz as it rises (`cmaSearch`'s `check`), its confirmation 120 and
 * 480 Hz.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { execSync, spawn } from "node:child_process";
import { isMainThread, parentPort, workerData } from "node:worker_threads";
import "../../tests/harness/preload-data.mjs";
import { ATTEMPT_CAP } from "../../src/evaluation/way-up/read.ts";
import { modelSpec } from "../../src/core/bodies/models.ts";
import { ROLL_POSES } from "../../src/skills/recovery/shared/staged/stages.ts";
import { cmaSearch, workerPool } from "../cma.mjs";
import { CONFIRM_RATES, drillTrials, offered, playTrial, rowOf, searchScore, subjectOf, withTuning } from "../drill-trials.mjs";
import { RECORD_WAYS, stagedValue, tuningOn, wayCells } from "./recovery/way-up-trials.mjs";
import { recordsOf, writeRecord } from "./skill-records.mjs";
import { lookedOf, requireLook } from "../look-gate.mjs";
import { heldOut } from "../case-learning-environment.mjs";
import { defaultLanes } from "../../scripts/lanes.mjs";

/** The cell's subject of `trial`, its body running `variation` of its skill where given (`skill/variation`) over its own. */
const runningOf = (trial, variation) => {
  const value = subjectOf(trial).value;
  return variation === undefined ? value : { ...value, variations: (value.variations ?? []).filter((one) => !one.startsWith(`${variation.split("/")[0]}/`)).concat(variation) };
};

/**
 * A strike's trials on `model`: the drill's trials of each cell of the body's row of `skill`
 * (`rowOf`; `loadout`'s cell alone where given), its training twin's (`twin`, the search's) or the
 * cell's own (`cell`, the confirmation's). Given `rung`, the trials are that rung's (and its
 * twin's) on the same bodies and loadouts, judged as the cells judge. Given `variation`, they are
 * those its bodies are offered holding it (`drillTrials`' `variation`: a mark only it is thrown
 * at) and it is offered (`offered`), played with the body running it.
 */
const strikeTrials = (skill, { rung, variation } = {}) => (model, held, loadout) => rowOf({ body: model, skill, ...(loadout ? { loadout } : {}) })
  .flatMap((cell) => drillTrials(rung ? { ...cell, readings: cell.readings.map((reading) => ({ ...reading, protocol: rung })) } : cell, held, variation ?? null))
  .filter((trial) => variation === undefined || offered(trial, runningOf(trial, variation)));

/**
 * One drill trial of a strike's whole `settings` at `hz`, running `variation` where given: the
 * cell's subject with its skill so tuned (`withTuning`), scored for the search (`searchScore`: the
 * cell's value, a blow short of the bar graded below it), its value as the cell values it beside the score.
 */
const strikeTrialOf = (variation) => async (settings, trial, hz) => {
  const played = await playTrial(trial, withTuning(runningOf(trial, variation), settings), { hz });
  return { score: searchScore(trial, played), value: played.value, outcome: played.outcome, down: !!played.reading.down };
};
const strikeTrial = strikeTrialOf(undefined);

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
 * another's, and heights over the ground toward the target (`heights`, m), kept; and the skill
 * whose record its settings are (`record`), where they are not a record of their own. One that
 * names `train` trains a learned actor over that record in place of a search (`trainActor`): its
 * environment, the network it starts from and the layout it steers by, the decisions its critic
 * trains alone, in all and between the policies kept, and the episode infos its train.log averages
 * (`keywords`: each must end every episode, as the trainer's monitor reads it, or it throws).
 */
export const SEARCHES = {
  bite: { dims: [["open", .4, .7], ["contactAt", .3, .9], ["biteAlign", .005, .04], ["biteShift", .02, .09], ["biteEntry", .002, .02],
      ["prepare", .12, .4], ["snap", .06, .2], ["closeRate", 2, 8], ["contactSeconds", .1, 1]],
    trials: strikeTrials("bite", { rung: "sparring-bite" }), search: "twin", confirm: "cell",
    said: (held) => held === "twin" ? "on sparring-bite's training twin at 120 Hz" : "on sparring-bite's own cases at 120 and 480 Hz, the worse counting",
    trial: strikeTrial, error: -3, lost: "falls", rates: CONFIRM_RATES,
    lengths: ["biteAlign", "biteShift", "biteEntry"], heights: [],
    task: "the Strike drill's sparring-bite rung (the head at the legs of a foe fighting back, from starts drawn at random), valued as the body's bite row values its trials" },
  // The front kick's timings and gains: its stages' times, its paths' response, the push through, the set-down's drive back and its window (shares of the leg's reach). Its poses are authored, never searched.
  "kick/front": { dims: [["chamberSeconds", .1, .35], ["extendSeconds", .06, .25], ["retractSeconds", .08, .3], ["pathSeconds", .01, .08],
      ["transferSeconds", .1, .35], ["follow", 0, .2], ["alongNear", .62, .83], ["alongFar", .78, 1.04]],
    // alongFar kept past alongNear.
    settle: (settings) => settings.alongFar <= settings.alongNear + .1 ? { ...settings, alongFar: Number((settings.alongNear + .1).toFixed(4)) } : settings,
    trials: strikeTrials("kick", { variation: "kick/front" }), search: "twin", confirm: "cell",
    said: (held) => held === "twin" ? "on its cells' training twins at 120 Hz" : "on its cells' own cases at 120 and 480 Hz, the worse counting",
    trial: strikeTrialOf("kick/front"), error: -3, lost: "falls", rates: CONFIRM_RATES, lengths: [], heights: [],
    task: "the kick's row on the Strike drill, the trials the front kick is offered (its base rung)" },
  // The low front kick's: the front kick's timings and gains, its window nearer, at a body lying.
  "low-kick/front": { dims: [["chamberSeconds", .1, .35], ["extendSeconds", .06, .25], ["retractSeconds", .08, .3], ["pathSeconds", .01, .08],
      ["transferSeconds", .1, .35], ["follow", 0, .2], ["alongNear", .25, .6], ["alongFar", .45, .9]],
    // alongFar kept past alongNear.
    settle: (settings) => settings.alongFar <= settings.alongNear + .1 ? { ...settings, alongFar: Number((settings.alongNear + .1).toFixed(4)) } : settings,
    trials: strikeTrials("low-kick", { rung: "sparring-laid", variation: "low-kick/front" }), search: "twin", confirm: "cell",
    said: (held) => held === "twin" ? "on sparring-laid's training twin at 120 Hz" : "on sparring-laid's own cases at 120 and 480 Hz, the worse counting",
    trial: strikeTrialOf("low-kick/front"), error: -3, lost: "falls", rates: CONFIRM_RATES, lengths: [], heights: [],
    task: "the Strike drill's sparring-laid rung (each foot at a foe laid down fighting back, from starts drawn at random), valued as the body's low kick row values its trials, the trials the low front kick is offered" },
  // The head punch's timings and gains: its window (its reach, a share of the arm's, and its band, m), how far past the head it drives (m), how long it holds on a touch and runs without one (s). Its stroke and its trunk's lean and rise are authored, never searched.
  "straight-punch/head": { dims: [["reach", .6, .95], ["band", .08, .3], ["through", 0, .3], ["follow", 0, .15], ["longest", .25, .5]],
    trials: strikeTrials("punch", { variation: "straight-punch/head" }), search: "twin", confirm: "cell",
    said: (held) => held === "twin" ? "on its cells' training twins at 120 Hz" : "on its cells' own cases at 120 and 480 Hz, the worse counting",
    trial: strikeTrialOf("straight-punch/head"), error: -3, lost: "falls", rates: CONFIRM_RATES, lengths: ["band", "through"], heights: [],
    task: "the punch's row on the Strike drill, the trials the head punch is offered (its high mark)" },
  // The head punch's learned actor over its settings, held fixed: trained from the trunk punch's (`moving`'s, which steers by the same layout) on its environment's half of its cells' twins, each checkpoint played on the other half.
  "straight-punch/head/actor": { record: "straight-punch/head", dims: [],
    train: { environment: "research/skills/strikes/straight-punch/environments/head.json", start: "assets/skills/strikes/straight-punch/moving.json",
      layout: "assets/skills/strikes/straight-punch/moving.layout.json", criticFirst: 250_000, steps: 5_000_000, keep: 1_000_000, keywords: "decisions" },
    trials: strikeTrials("punch", { variation: "straight-punch/head" }), search: "twin", confirm: "cell",
    said: (held) => held === "twin" ? "on its cells' training twins held out of its training at 120 Hz" : "on its cells' own cases at 120 and 480 Hz, the worse counting",
    trial: strikeTrialOf("straight-punch/head"), error: -3, lost: "falls", rates: CONFIRM_RATES, lengths: [], heights: [],
    task: "the punch's row on the Strike drill, the trials the head punch is offered (its high mark)" },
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

/**
 * Each of `trials` of `settings`, played on the pool at `hz` (the trial's world's own rate where
 * not given): their mean score, and their mean value as the cell values it where a trial reads one
 * (a strike's), of the trials that count.
 */
async function scored(pool, settings, trials, hz) {
  // Each reading says which trial it is.
  const each = await Promise.all(trials.map(async (trial) => ({ trial, ...await pool.evaluate({ settings, trial, hz }) })));
  const error = each.find((r) => r.error);
  return { score: meanOf(each.map((r) => r.score)), value: meanOf(each.map((r) => r.value)), falls: each.filter((r) => r.felled || r.down).length, each, ...(error ? { error: error.error } : {}) };
}

/**
 * `settings` confirmed on `trials` at each of `rates` (one play at the world's own where none):
 * at each, the trials' value where they read one, else their score; the worse of them, higher
 * better, the one a record is kept on, and the most trials lost at any.
 */
async function confirmed(pool, settings, trials, rates) {
  const byRate = [];
  for (const hz of rates ?? [undefined]) byRate.push({ ...(hz === undefined ? {} : { hz }), ...await scored(pool, settings, trials, hz) });
  const at = (one) => one.value ?? one.score, worst = byRate.reduce((a, b) => at(b) < at(a) ? b : a);
  return { score: at(worst), falls: Math.max(...byRate.map((one) => one.falls)), byRate: byRate.map(({ each: _, ...one }) => one), each: worst.each,
    ...(byRate.find((one) => one.error) ? { error: byRate.find((one) => one.error).error } : {}) };
}

/** The trainer's Python (`research/run-train.py`'s venv). */
const PYTHON = process.platform === "win32" ? ".tools/ai-lab-venv/Scripts/python.exe" : ".tools/ai-lab-venv/bin/python";

/** The network as the core reads it (`Network`) from a policy the trainer writes, or a record's: the actor, with its observation transform and action clamp where it has them. */
const networkOf = ({ actions, layers, normalization, actionLimit }) =>
  ({ actions, layers, ...(normalization ? { normalization } : {}), ...(actionLimit === undefined ? {} : { actionLimit }) });

/** Each policy the trainer has kept in `dir` (`policy-<decisions>.json`), by its decisions, fewest first. */
const keptPolicies = (dir) => existsSync(dir) ? readdirSync(dir).map((name) => /^policy-(\d+)\.json$/.exec(name)).filter(Boolean)
  .map((match) => ({ decisions: Number(match[1]), file: join(dir, match[0]) })).sort((a, b) => a.decisions - b.decisions) : [];

/** Kill `pid` and every process under it. */
const killTree = (pid) => { try { if (process.platform === "win32") execSync(`taskkill /PID ${pid} /T /F`, { stdio: "ignore" }); else process.kill(-pid, "SIGKILL"); } catch { /* already ended */ } };

/**
 * **A skill's learned actor trained on one body** (`search.train`), as a search runs: the trainer
 * (`research/run-train.py`, PPO) on its environment (`train.environment`, the half of its cells'
 * twins it keeps by `heldOut`), from `train.start`'s network on the body steered by `train.layout`,
 * its critic trained alone `train.criticFirst` decisions, for `train.steps` decisions in all, a
 * policy kept every `train.keep` (the recipe's training); its run in `<out>.run/` beside the file,
 * from which `resume` goes on. Each policy kept is played on the other half of those twins (the
 * development cases, none a training episode's start) with the body's record's settings, steered
 * by it, valued as the cells value them; the best is ranked as a search's (within the start's
 * falls by the value, past them the fewer falls first) and held as `best.settings`, the record's
 * settings with its network, and each is read on stderr as a search's (`judged` the best's value,
 * `against` the start's on the same cases). A trainer left running when this process is ended is
 * ended with it (a watcher of its stdin, in its own process).
 */
async function trainActor({ search, skill, model, body, recordName, out, resume, pool, started }) {
  const train = search.train, dir = `${out}.run`, record = recordsOf(recordName)[body];
  if (!record) throw new Error(`${body} has no ${recordName} record to train an actor over`);
  const saved = resume && existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : null, before = saved?.seconds ?? 0;
  if (saved && (saved.skill !== skill || saved.body !== body)) throw new Error(`${out} is a training of ${saved.skill} on ${saved.body}, not of ${skill} on ${body}`);
  const trials = search.trials(model, search.search).filter((trial) => heldOut(trial.condition));
  if (trials.length < 8) throw new Error(`${skill} on ${body}: ${trials.length} development cases held out of its training, under the 8 a phase the recipe asks`);
  const start = saved?.start ?? record.settings, steeredBy = (network) => ({ ...start, steered: true, network });
  const seed = networkOf(JSON.parse(readFileSync(train.start, "utf8"))[body]?.network ?? {});
  if (!seed.layers) throw new Error(`${train.start} holds no network on ${body} to start from`);
  const valued = async (settings) => { const r = await scored(pool, settings, trials); return { ...r, score: r.value ?? r.score ?? search.error }; };
  const begun = saved ? null : await valued(steeredBy(seed)), against = saved?.against ?? begun.score, allowed = saved?.allowed ?? begun.falls;
  const rank = (a, b) => Math.max(a.falls, allowed) - Math.max(b.falls, allowed) || b.score - a.score;
  const log = saved?.log ?? [];
  let best = saved?.best ?? { score: begun.score, falls: begun.falls, decisions: 0, settings: steeredBy(seed), each: begun.each };
  const from = `${train.start}'s network on the ${body}`;
  const saveRun = (ended) => save(out, JSON.stringify({ skill, body, from, start, against, allowed, trials: trials.length, train, log, seconds: before + Math.round((Date.now() - started) / 1000), ...(ended ? { ended } : {}), best }));
  saveRun(null);
  mkdirSync(dir, { recursive: true });
  const config = join(dir, "config.json"), done = keptPolicies(dir).at(-1)?.decisions ?? 0;
  writeFileSync(config, JSON.stringify({ environment: train.environment, workers: defaultLanes(), each: 4, seed: 1 }));
  const resuming = existsSync(join(dir, "model.zip"));
  const args = ["research/run-train.py", "--config", config, "--output", dir, "--keep", String(train.keep), "--steps", String(Math.max(train.keep, train.steps - done)), "--keywords", train.keywords,
    ...(resuming ? ["--resume"] : ["--start", train.start, "--start-layout", train.layout, "--critic-first", String(train.criticFirst)])];
  console.error(`${skill} on ${body}: ${trials.length} development cases a policy, ${resuming ? `resumed at ${done}` : `from ${from}`}, ${train.steps} decisions, a policy kept every ${train.keep}, the start valued ${against.toFixed(4)} losing ${allowed}`);
  const trainer = spawn(PYTHON, args, { stdio: ["ignore", 2, 2], detached: process.platform !== "win32" });
  // Its watcher: its stdin closes as this process ends, however it is ended, and it ends the trainer's tree.
  const watcher = spawn(process.execPath, ["-e", `process.stdin.resume(); process.stdin.on("end", () => { try { require("child_process").execSync(process.platform === "win32" ? "taskkill /PID ${trainer.pid} /T /F" : "kill -9 -${trainer.pid}", { stdio: "ignore" }); } catch {} process.exit(0); });`],
    { stdio: ["pipe", "ignore", "ignore"], detached: true });
  watcher.unref();
  let exited = null;
  trainer.on("exit", (code) => { exited = code ?? 1; });
  const read = new Set(log.map((one) => one.decisions));
  /** Each policy kept and not yet played, played and logged; the best kept so far, saved and read. */
  const playKept = async () => {
    for (const { decisions, file } of keptPolicies(dir)) {
      if (read.has(decisions)) continue;
      let policy; try { policy = JSON.parse(readFileSync(file, "utf8")); } catch { return; }
      const settings = steeredBy(networkOf(policy)), r = await valued(settings);
      read.add(decisions); log.push({ decisions, score: r.score, falls: r.falls });
      if (rank({ score: r.score, falls: r.falls }, best) < 0) best = { score: r.score, falls: r.falls, decisions, settings, each: r.each };
      console.error(JSON.stringify({ decisions, score: +r.score.toFixed(4), falls: r.falls, best: { decisions: best.decisions, score: +best.score.toFixed(4), falls: best.falls } }));
      console.error(JSON.stringify({ reading: { judged: best.score, against, seconds: before + Math.round((Date.now() - started) / 1000) } }));
      saveRun(null);
    }
  };
  while (exited === null) { await playKept(); await new Promise((done) => setTimeout(done, 30_000)); }
  await playKept();
  killTree(trainer.pid); watcher.stdin.end();
  if (exited !== 0) throw new Error(`the trainer ended with ${exited}: ${dir}/train.log`);
  saveRun("steps");
  console.log(JSON.stringify({ skill, body, ended: "steps", best: { score: best.score, falls: best.falls, decisions: best.decisions }, against, seconds: before + Math.round((Date.now() - started) / 1000) }));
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
    until: { type: "string" }, patience: { type: "string" }, try: { type: "boolean" }, loadout: { type: "string" }, target: { type: "string" }, set: { type: "string" }, source: { type: "string" } } });
  const search = searchOn(skill, model);
  if (!search || !model) throw new Error(`usage: <skill> <model>, skill one of ${Object.keys(SEARCHES).join(", ")}`);
  const recordName = search.record ?? skill;
  if (values.loadout !== undefined && !search.rates) throw new Error(`${skill}'s trials are not a table row's: --loadout is not theirs`);
  /** Of `trials`, those at the body `target` alone where one is given (`--target`). */
  const atTarget = (trials, target) => {
    if (target === undefined) return trials;
    const kept = trials.filter((trial) => trial.condition.target === target);
    if (kept.length === 0) throw new Error(`${skill} has no trial at ${target}`);
    return kept;
  };
  const workers = Number(values.workers ?? defaultLanes());
  const pool = workerPool(fileURLToPath(import.meta.url), { search: true, skill }, workers);
  const body = modelSpec(model).model, started = Date.now();
  // The movement the search tunes, as its look names it (`requireLook`).
  const looked = lookedOf(recordName);
  if (values.confirm) {
    const found = JSON.parse(readFileSync(values.confirm, "utf8")), trials = atTarget(search.trials(model, search.confirm, values.loadout ?? found.loadout), values.target ?? found.target);
    // What the best must beat: the record the body plays now, which a search resumed after an install no longer starts from; its start where the body has none.
    const recorded = recordsOf(recordName)[body], record = recorded?.settings, against = record ? "record" : "start";
    const base = await confirmed(pool, record ?? found.start, trials, search.rates), best = await confirmed(pool, found.best.settings, trials, search.rates);
    const kept = best.score > base.score && best.falls <= base.falls ? "best" : against;
    const report = { skill, body, ...(search.rates ? { rates: search.rates } : {}), trials: trials.length, on: search.confirm, ...(found.ended ? { ended: found.ended } : {}), against,
      base: { score: base.score, falls: base.falls, byRate: base.byRate, each: base.each }, best: { score: best.score, falls: best.falls, byRate: best.byRate, each: best.each }, kept,
      seconds: Math.round((Date.now() - started) / 1000) };
    console.log(JSON.stringify(report));
    // A trial that threw is a defect, not a lost trial: nothing is kept on it.
    const threw = base.error ?? best.error;
    if (threw) { await pool.terminate(); throw new Error(`a confirming trial threw, nothing is written: ${threw}`); }
    if (values.write && kept === "record") console.log(`${recordName}: ${body}'s record is kept as it is, nothing written`);
    else if (values.write) {
      const commit = execSync("git rev-parse --short=8 HEAD").toString().trim(), settings = kept === "best" ? found.best.settings : found.start;
      // A best is written only once its look says it still looks like the motion (`npm run look -- <body> <variation> --tuning <its settings>`).
      if (kept === "best") { try { requireLook({ body, variation: looked, tuning: settings }); } catch (error) { await pool.terminate(); throw error; } }
      const fmt = (x) => x.toFixed(3);
      const made = (search.train
        ? `Trained on the ${body} at ${commit} (research/skills/skill-search.mjs, research/run-train.py): its actor from ${found.from}, on ${search.train.environment}, `
          + `${found.log.at(-1)?.decisions ?? 0} decisions, each policy kept played on ${search.task} ${search.said(search.search)}, ${found.trials} cases, the best at ${found.best.decisions} decisions, ${found.seconds} s; `
        : `Searched on the ${body} at ${commit} (research/skills/skill-search.mjs): CMA over ${search.dims.map(([key]) => key).join(", ")} from ${values.from ?? found.from}, `
          + `${found.checkpoint?.generation ?? found.log.length} generations of ${found.lambda}, on ${search.task} ${search.said(search.search)}, ${found.trials} trials a candidate, ${found.seconds} s; `)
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
  if (search.train) {
    // A training is no CMA: `--generations`, `--patience` and the rest of a search's flags are not its.
    await trainActor({ search, skill, model, body, recordName, out: values.out, resume: values.resume, pool, started });
    await pool.terminate();
    process.exit(0);
  }
  const set = values.set ? JSON.parse(values.set) : null;
  const saved = values.resume && existsSync(values.out) ? JSON.parse(readFileSync(values.out, "utf8")) : null, resume = saved?.checkpoint, before = saved?.seconds ?? 0;
  if (saved && (saved.skill !== skill || saved.body !== body)) throw new Error(`${values.out} is a search of ${saved.skill} on ${saved.body}, not of ${skill} on ${body}`);
  const loadout = saved?.loadout ?? values.loadout, target = saved?.target ?? values.target, start = saved?.start ?? { ...startOf(skill, model, values.source), ...set }, trials = atTarget(search.trials(model, search.search, loadout), target), lambda = Number(values.lambda ?? 16);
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
    save(values.out, JSON.stringify({ skill, body, ...(loadout ? { loadout } : {}), ...(target ? { target } : {}), from, start, lambda: 0, trials: trials.length, dims: search.dims, log: [], seconds, best: { score: r.score, settings: start, falls: r.falls, each: r.each } }));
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
      console.error(JSON.stringify({ ...entry, seconds: Math.round((Date.now() - started) / 1000) }));
      // Its reading, for whoever runs it to stop it by (`hub/skill.mjs`'s `STALL`): what its result is judged on so far (none before a best is read at every rate), against what it must beat.
      console.error(JSON.stringify({ reading: { judged: search.rates?.length > 1 && !kept.worse ? null : held(kept).score, against, seconds: before + Math.round((Date.now() - started) / 1000) } }));
      raised = best.g ?? raised;
      // How the search ended, once it has: on its plateau, at `--until`'s score, or at its count of generations with neither reached.
      ended = best.score >= until ? "until" : entry.g - raised >= patience ? "plateau" : entry.g + 1 >= generations ? "generations" : null;
      save(values.out, JSON.stringify({ skill, body, ...(loadout ? { loadout } : {}), ...(target ? { target } : {}), from, start, against, lambda, trials: trials.length, dims: search.dims, log: checkpoint.log,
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
