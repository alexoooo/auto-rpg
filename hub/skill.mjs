/**
 * **The skill workflow** (`hub/server.mjs` serves it): a body's skill variation made better on its
 * drill, one agent's change at a time, each kept or reverted by the hub by its look
 * (`research/look.mjs`: its trials passed, down and their mean value on its table cell).
 *
 * An agent works a task unattended, from its opening to its close (its instruction, `instruction`);
 * the owner may do any step of it on the page.
 *
 * - An agent or the owner opens a task (`POST /tasks { by, workflow: "skill", body, variation, cell }`) on a
 *   skill that is written or one that is not yet; one task a body's variation is open at a time,
 *   across every hub whose record is pulled.
 * - `measure`: the hub looks at the code checked out, and records it (`measured`, a `baseline`);
 *   a skill or cell not written yet is a look that fails, a baseline counting nothing, and its
 *   first change writes it. Beside its look it reads the skill in fights (`fights`: the fighter
 *   its finish plays first against the fighters it plays it against (`fightMatchups`), each
 *   matchup's bank forked at its share of `FIGHT_STATES` states more: the fight for
 *   `FIGHT_HORIZON` s by the Mind holding the skill against by the Mind not holding it,
 *   `fight-reading.mjs`, read whole and against each opponent, `combinedFights`), so
 *   each change says what it does against a foe as it is made, not once installed, and how it
 *   moved there from its baseline, state by state (`pairedFights`). It judges nothing: what to do
 *   with it is the developing agent's, and whether the skill fights better is its finish (`rate`).
 * - `look`: a code whose look played is looked at before it is changed (the skill recipe's step
 *   2): whoever holds the task, or the owner, says whether its strips look like the motion and what
 *   they show (`POST /tasks/<id>/verdict { by, looks, note }`), which the hub writes as the look's
 *   `verdict.md` and commits with its `look.json`; its strips are never committed. A no on a change kept reverts it; a no on the code as it stood leaves
 *   it to the next change. A `verdict.md` saying yes already is taken as the verdict.
 * - `probe`: whoever holds it, or the owner, has the hub look at the working tree as it stands,
 *   not committed, judging nothing (`probed`): what an authored change does, seen before it is
 *   made. The code a look reads is `codeKey`'s (`keyOf`): what the look loads, followed, so a
 *   commit of nothing it reads is not looked at again, and a change committed exactly as probed is
 *   measured by the probe's look (`lookedAt`).
 * - `change`: an agent takes it, makes one change, commits it on main and reports
 *   `{ commit, note }` (`changed`). The hub looks again (`measured`, of the `change`) and judges it
 *   against the code it changed (`judge`): kept, and so to `look`, or reverted by a commit of the
 *   hub's own (`judged`), and so back to `change`. Once tuned (its search's best, judged by the
 *   search's own confirmation, and its installing), a change is held to the look gate alone: kept
 *   where it still passes a trial.
 * - `tune` (the recipe's step 4), begun by the owner or whoever holds it on a code that looks like
 *   the motion and passes a trial, where the skill has a search (`SEARCHES`,
 *   `research/skills/skill-search.mjs`): the hub runs it to its plateau (`--patience 30`, or
 *   `generations` asked), on its queue, so nothing else of the hub's runs beside it, or until its
 *   readings end it (`STALL`: priced at its first, ended where the score its result is judged on
 *   stops rising or its budget, `hours`, is spent); confirms its best against the record; and where the best is kept, looks at its settings (`look`). A yes on
 *   that look writes the record (`--write`) and commits it as a change (`changed` by "search"),
 *   judged as any other and carrying that yes; a no leaves the record as it was. A search stopped
 *   on the page, or by a failure, ends `tuned` `failed`; a hub started again resumes one running.
 * - `run` (the recipe's step 5), once tuned, by whoever holds it or the owner: each of the recipe's
 *   install runs (`INSTALL`: the reference fingerprint and inventory, the bank and its forks, the
 *   predictors fitted, read and priced, the table cells, its finish in the ratings (`rate`: whether
 *   it fights better), then fingerprint and inventory compared), in its order, on the hub's queue
 *   within a budget; what one writes is a change, measured as any other, and what one prints is its
 *   `ran` fact.
 * - `stuck` after `STUCK_AFTER` reverts in a row, until it is reopened; `closed` once installed
 *   (every install run run, the last ones on the code it closes on; the owner closes it at will),
 *   with its finish's reading (`met`: whether it fights better).
 *
 * A task is the hub's that opened it (`hub`, its machine's name): another's shows here as its
 * record has it and is worked there. A measurement is of the code (`codeKey`: every committed
 * file but the record and the looks), so the hub's own commits of its record move nothing; a
 * code the task has not read (a pull, another task's change) is measured before a change is taken,
 * and its counts beside the last show what the move did. Only committed code is measured: the hub
 * refuses while a file is changed and not committed. What is in flight (who holds a task, an
 * error) is this hub's alone; a task's step is worked out from the record, so a hub started again
 * goes on where it was.
 */
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { join, relative } from "node:path";
import { computeOf, entrantOf as fighterEntrant, FIGHT_HORIZON, frontierOf, judge, pool, ratingsOf, skillStep, skillTasks, STUCK_AFTER } from "../src/app/hub-record.ts";
import { lookCode, lookDir } from "../research/look-gate.mjs";
import { bankFor } from "../research/minds/record.mjs";
import { closureOf, CODE, importsOf, RUNTIME } from "../scripts/closure.mjs";

/** This hub's name in the record: its machine's. */
export const HUB = hostname();

/**
 * **How long a run the hub starts goes on**: a run that prints readings (a line
 * `{"reading": { judged, against, seconds }}` on its stderr: the score its result is judged on so
 * far, null before one is read; what that score must beat; its seconds in all) is ended once
 * `STALL` readings in a row have not raised the higher of the two, or once its seconds pass its
 * budget (`BUDGET_HOURS` where none is asked). Its first reading prices it (`priced`).
 */
export const STALL = 12, BUDGET_HOURS = 4;

/**
 * **The recipe's install runs** (its step 5, `docs/recipes/skill.md`), in its order: each a script
 * the hub runs for a task once it is tuned (`POST /tasks/<id>/run { by, run }`), on what the task
 * names (`entrant`: the Warrior holding its variation, the matchup its predictor is forked from;
 * its `skill`, `body` and `cell`), once each run of `after` has run, within a budget as any
 * run of the hub's (`STALL`), and never while it `refuses`. What a run writes comes back as a
 * change, measured as any other; what it prints is its `ran` fact's. A run that `keeps` keeps
 * the task's reference its first time (`--json`) and compares with it after (`--compare`); its
 * `moved` exit says cases moved, its reading (`moved` on its fact), never its failure. A task
 * closes only once every run has run, and each `final` one, compared, on the code it closes on.
 */
export const INSTALL = Object.freeze([
  { run: "fingerprint", after: [], keeps: true, final: true, moved: 2, args: (t) => ["scripts/fingerprint.mjs", t.kept ? "--compare" : "--json", t.file] },
  { run: "inventory", after: [], keeps: true, final: true, args: (t) => ["scripts/inventory.mjs", t.kept ? "--compare" : "--json", t.file] },
  { run: "bank", after: ["fingerprint", "inventory"], args: (t) => ["research/minds/bank.mjs", t.entrant, "--every", "10"] },
  { run: "fork", after: ["bank"], args: (t) => ["research/minds/fork-bank.mjs", t.entrant, "--only", `^${t.skill} `] },
  { run: "fit", after: ["fork"], args: () => ["research/skills/predictors.mjs", "--write"],
    refuses: (t, exported) => exported("research/skills/predictors.mjs", "PREDICTOR_BANKS").some((bank) => bank.includes(t.entrant)) ? null
      : `${t.entrant} is not in PREDICTOR_BANKS (research/skills/predictors.mjs): add it as a change` },
  { run: "read", after: ["fit"], args: (t) => ["research/skills/predictor-read.mjs", t.entrant] },
  { run: "brings", after: ["fit"], args: (t) => ["research/minds/measure.mjs", t.entrant, "--fits", "brings", "--write"] },
  { run: "table", after: ["brings"], final: true, args: (t) => ["scripts/evaluate.mjs", "table", "--body", t.body, "--skill", t.cell, "--fresh"] },
  // The finish: whether it fights better, read in the ratings (`rate`), the task's last reading.
  { run: "rate", after: ["table"], final: true, rates: true },
]);

/** The fighter a task's predictor is forked from: the Warrior on its body holding its variation. */
const entrantOf = (task) => `option-tuned/${task.body}/empty,empty+${task.variation}`;

/** Whether task state `s` ran `name` to its end (on `code`, compared, where asked: a `final` run as it closes). */
const ranOf = (s, name, code = null) => s.facts.some((f) => f.type === "ran" && f.run === name && !f.failed && !f.stopped
  && (code === null || (f.code === code && !f.reference)));

/**
 * **Where task state `s` stands in the recipe**, for the hub's page to draw: a stage each, in order,
 * of develop (measure, change, look), tune, install (each run of `INSTALL`) and close. A stage is
 * `now` (the task's step, or the job running, `doing`), `queued` (a job asked for), `done`,
 * `again` (a `final` run to run on the code as it stands), `failed` (its last run ended without
 * a reading), `next` (what it waits on is done) or `ahead`; with when its last fact was and the
 * first line of what that said.
 */
export function stagesOf(s, step, code, doing = null, queued = () => false) {
  const last = (test) => s.facts.findLast(test);
  const stage = (name, phase, state, fact, said) => ({ name, phase, state, at: fact?.at ?? null, said: String(said ?? "").split("\n")[0] });
  const tuned = last((f) => f.type === "tuned"), installing = !!tuned && step === "change";
  const develop = (name, fact, said) => stage(name, "develop", step === name && !installing ? "now" : fact || tuned ? "done" : "ahead", fact, said);
  const measured = last((f) => f.type === "measured" && f.of === "baseline"), looked = last((f) => f.type === "verdict" && f.looks);
  const stages = [
    develop("measure", measured, measured?.failed),
    develop("change", last((f) => f.type === "judged" && f.kept)),
    develop("look", looked, looked?.note),
    stage("tune", "tune", step === "tune" ? "now" : tuned ? "done" : "ahead", tuned, tuned?.failed),
    ...INSTALL.map((one) => {
      const ran = last((f) => f.type === "ran" && f.run === one.run), kind = `run ${one.run}`;
      const state = doing === kind ? "now" : queued(kind) ? "queued" : ranOf(s, one.run, one.final ? code : null) ? "done" : ranOf(s, one.run) ? "again"
        : ran ? "failed" : tuned && one.after.every((before) => ranOf(s, before)) ? "next" : "ahead";
      return stage(one.run, "install", state, ran, ran?.failed ?? ran?.stopped ?? ran?.said);
    }),
  ];
  const installed = stages.every((one) => one.phase !== "install" || one.state === "done"), closed = last((f) => f.type === "closed");
  const said = closed && "met" in closed ? (closed.met ? "met: it fights better" : "not met: it fights no better") : "";
  return [...stages, stage("close", "close", s.closed ? "done" : installed ? "next" : "ahead", s.closed ? closed : null, s.closed ? said : "")];
}

/** Where a run writes: the game's measured data. What else changes while it runs is not its writing. */
const WRITES = "assets/";

/** Where a look begins: what it reads is what this reads, followed file by file (`closureOf`). */
const LOOK = "research/look.mjs";
/** What a measure runs beside its look: the forks of a skill's fights and their reading (`fightsOnce`). */
const FIGHTS = ["research/minds/bank.mjs", "research/minds/fork-bank.mjs", "research/skills/fight-reading.mjs"];

/** Whether `path` is no code a look reads: the hub's record, or a look kept. */
const notCode = (path) => path === "hub/log.jsonl" || path.startsWith("research/looks/");

/** What whoever takes skill task `id` is asked to do. */
const instruction = (id) => [
  "The aim: the skill developed end to end, unattended, by the skill recipe (docs/recipes/skill.md) and its plan in docs/plans/: written, looked at, "
    + "passing its drill some of the time, tuned, installed; then the task closed. Nobody is asked anything on the way.",
  `1. GET /tasks/${id}. Its step says whose turn it is. At "measure" or "tune" the hub is working (a look about a minute, a search until its readings stop rising or its budget is spent, the hub ending it): GET it again later. `
    + `At "look" or "change", where its holder is null or you, POST /tasks/${id}/take { "by": <your name> }. At "stuck" stop, and report its facts. At "closed" it is done.`,
  `2. At "look": read the images its "strips" name (files under research/looks/, never committed: a strip is never added to git) against how a person does the motion. `
    + `POST /tasks/${id}/verdict { "by", "looks": true or false, "note": <what the frames show> }: its yes is the recipe's look gate (requireLook). A no on a change kept reverts it.`,
  `   Before a change is committed, POST /tasks/${id}/probe { "by" } has the hub look at the working tree as it stands, not committed, judging nothing: its look and counts are its "probed" fact. `
    + "Probe as often as a change needs; a change committed exactly as probed is measured by that look, not played again, and a commit of nothing a look reads (a document, a test) is not looked at.",
  `3. At "change": read its facts (each change tried, its note, its counts against the code it changed, kept or reverted, and its "fights": `
    + "how far ahead its side's bar was a few seconds on with the Mind holding it, at fight states where it is on offer against the fighters its finish plays, against with the Mind not holding it, whole and against each opponent, and how a change moved it from its baseline, state by state: a reading for you to act on, judging nothing), then make the change its state asks for, "
    + "one you can say in a sentence, committed on main alone: no hub file, no look, nothing left uncommitted.",
  "   - Not written yet (its look failed): the first change writes it, enough for its look to play: the variation, its Option, its table cell (the recipe's step 1).",
  "   - Passing none of its trials, or not looking like the motion: a change by hand (the recipe's step 3).",
  `   - Looking like the motion and passing a trial: where its "input.search" is null, a change adding it to SEARCHES (research/skills/skill-search.mjs); `
    + `then POST /tasks/${id}/tune { "by" } (the recipe's step 4: timings and gains, never its shape). Its best comes back at "look" as the look of its settings, and a yes writes it as a change.`,
  `   - Tuned (its search ended): installed by the hub's runs (the recipe's step 5), POST /tasks/${id}/run { "by", "run" } for each of ${INSTALL.map((one) => one.run).join(", ")} in that order, `
    + "then fingerprint and inventory again; the code a run needs (its entrant in PREDICTOR_BANKS) is a change like any other. What a run writes comes back as a change, "
    + "and what it prints is its \"ran\" fact: read it there, and put each reading in the next change's note.",
  `   - Installed (every run run, and the table, rate, fingerprint and inventory on the code as it stands): POST /tasks/${id}/close { "by" }. `
    + "It closes with its rate run's reading, whether the skill fights better (\"met\"): a fighter holding it scoring better than the fighter it was made from in the same bouts, against the opponents the skill meets. "
    + "Not met, it closes as the plan's finish ends a run: report each fighter's rating and compute, and go no further without the owner.",
  `4. POST /tasks/${id}/result { "by", "commit": <its hash>, "note": <what it changes and why> }.`,
  "5. The hub looks at it and keeps it, or reverts it with a commit of its own. Read which from this task, its numbers as it gives them, never from memory, then go back to 1.",
].join("\n");

/** A look's counts in words. */
/** A fight reading in words (`fight-reading.mjs`). */
const inFights = (f) => !f ? "" : f.failed ? `; in fights not read, ${f.failed}` : `; in fights, holding it, ${f.value} bar ahead after ${f.horizon} s against ${f.without} without (gap ${f.gap} ± ${f.se}, the fight changed at ${Math.round(f.moved * 100)}% of ${f.read} states, for the better at ${Math.round(f.beats * 100)}%${f.against ? `; ${f.against.mean >= 0 ? "+" : ""}${f.against.mean} ± ${f.against.se} against its baseline at ${f.against.states} of them` : ""}${f.opponents ? `; by opponent, ${Object.entries(f.opponents).map(([o, r]) => r.read ? `${o} ${r.gap >= 0 ? "+" : ""}${r.gap} ± ${r.se ?? "?"} at ${r.read}` : `${o} on offer at none of ${r.forked}`).join(", ")}` : ""})`;
const counts = (m) => m.failed ? "its look failed" : `${m.passed}/${m.trials} passed, ${m.down} down, value ${m.value}${inFights(m.fights)}`;

/**
 * How many fight states more a change is forked at, its skill added (`fork-bank.mjs --skill`), shared
 * among its matchups; under how many nudges; and how many of the measuring protocol's bouts a
 * matchup with no bank is banked on (`bank.mjs --bouts`), each from both sides.
 */
export const FIGHT_STATES = 200, FIGHT_NUDGES = 4, FIGHT_BOUTS = 6;

/**
 * **A skill's fight readings against each opponent, as one** (`fight-reading.mjs`'s each, its
 * `opponent` named): their means and shares weighted by the states each read (one that read none,
 * the skill never on offer against it, weighs nothing), the gap's standard error of the weighted
 * mean (of those with one), each state's value named by its opponent, and
 * each opponent's own states read, gap and error, so what a change does against one is not lost in
 * the mean.
 */
export function combinedFights(all) {
  const reads = all.filter((r) => r.read > 0), n = reads.reduce((a, r) => a + r.read, 0), mean = (of) => reads.reduce((a, r) => a + r.read * of(r), 0) / n;
  if (!n) return { failed: `the skill was on offer at none of the states forked against ${all.map((r) => r.opponent).join(", ")}` };
  const round = (x) => Math.round(x * 1e4) / 1e4, erred = reads.filter((r) => Number.isFinite(r.se)), counted = erred.reduce((a, r) => a + r.read, 0);
  return { game: reads[0].game, horizon: reads[0].horizon, read: n, value: round(mean((r) => r.value)), without: round(mean((r) => r.without)),
    gap: round(mean((r) => r.gap)), se: round(Math.sqrt(erred.reduce((a, r) => a + (r.read * r.se) ** 2, 0)) / counted), beats: round(mean((r) => r.beats)),
    moved: round(mean((r) => r.moved)), opponents: Object.fromEntries(all.map((r) => [r.opponent, r.read ? { read: r.read, gap: r.gap, se: r.se, bank: r.bank } : { read: 0, forked: r.forked, bank: r.bank }])),
    states: Object.fromEntries(reads.flatMap((r) => Object.entries(r.states).map(([save, value]) => [`${r.opponent} ${save}`, value]))) };
}

/**
 * **A change's fights against its baseline's**, state by state over the states both read: the mean
 * change of the skill's value and its standard error, or null where they share too few.
 */
export function pairedFights(before, after) {
  const diffs = Object.keys(before ?? {}).filter((file) => file in (after ?? {})).map((file) => after[file] - before[file]);
  if (diffs.length < 10) return null;
  const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length, spread = diffs.reduce((a, d) => a + (d - mean) ** 2, 0) / (diffs.length - 1);
  const round = (x) => Math.round(x * 1e4) / 1e4;
  return { states: diffs.length, mean: round(mean), se: round(Math.sqrt(spread / diffs.length)) };
}

/** What a look counts where it could not play: nothing. */
const NOTHING = { trials: 0, passed: 0, down: 0, value: null };

/** The line a verdict says whether the motion looks right by (`requireLook`, `research/look-gate.mjs`). */
const LOOKS_LINE = "Looks like the motion:";

/** The JSON a script prints last on its own line. */
const lastJson = (text) => JSON.parse(text.trim().split("\n").reverse().find((line) => line.startsWith("{")) ?? "null");

/**
 * The skill workflow over the repository at `root`: the record read by `facts` and added to by
 * `record`, committed by `commitRecord`; its looks run one at a time on the hub's queue (`run`).
 * Its look (`look`: `npm run look`'s, by default), the scripts it runs (`node`: a child Node
 * process in `root`) and what a module of the code exports (`exported`) are given in place of the
 * real ones by its test, which plays neither.
 */
/**
 * A holder's bouts (`mine`) and its base's (`theirs`) against `opponents`, each of the holder's set
 * beside its base's at the same opponent, gap and side: the bouts paired, their tallies
 * (`[won, drawn, lost]`, `with` and `without`), and the mean difference a bout (a win one, a
 * draw a half) and its standard error.
 */
export function paired(mine = [], theirs = [], opponents = []) {
  const score = { won: 1, drawn: 0.5, lost: 0 }, at = (b) => `${b.opponent} ${b.gap} ${b.left}`;
  const base = new Map(theirs.map((b) => [at(b), b]));
  const pairs = mine.filter((b) => opponents.includes(b.opponent) && base.has(at(b))).map((b) => [b, base.get(at(b))]);
  const tally = (list) => ["won", "drawn", "lost"].map((o) => list.filter((b) => b.outcome === o).length);
  const d = pairs.map(([m, b]) => score[m.outcome] - score[b.outcome]), n = d.length, mean = n ? d.reduce((a, x) => a + x, 0) / n : 0;
  const se = n > 1 ? Math.sqrt(d.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1) / n) : null;
  const round = (x) => Math.round(x * 1000) / 1000;
  return { opponents, bouts: n, with: tally(pairs.map((p) => p[0])), without: tally(pairs.map((p) => p[1])), mean: round(mean), se: se === null ? null : round(se) };
}

export function skillWorkflow({ root, facts, record, commitRecord, run, now, look = null, node = null, exported = null, fight = null, fights = null, opponentsOf = () => [] }) {
  const gitRaw = (args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 }), git = (args) => gitRaw(args).trim();
  /** The blobs of the tree at `rev`, by path. */
  const blobsOf = (rev) => new Map(git(["ls-tree", "-r", "-z", rev]).split("\0").filter(Boolean)
    .map((line) => { const [meta, path] = line.split("\t"); return [path, meta.split(" ")[2]]; }));
  /** Each blob's text read from Git, kept: a tree's modules read in one call where it has some not read. */
  const texts = new Map(), readings = new Map();
  const readBlobs = (blobs) => {
    const missing = [...new Set([...blobs].filter(([path, blob]) => CODE.test(path) && !texts.has(blob)).map(([, blob]) => blob))];
    if (!missing.length) return;
    const out = execFileSync("git", ["cat-file", "--batch"], { cwd: root, input: missing.join("\n") + "\n", maxBuffer: 1 << 30 });
    for (let at = 0; at < out.length;) {
      const end = out.indexOf(10, at), [blob, , size] = out.subarray(at, end).toString().split(" ");
      texts.set(blob, out.subarray(end + 1, end + 1 + Number(size)).toString("utf8"));
      at = end + 1 + Number(size) + 1;
    }
  };
  /**
   * A hash of the files of `blobs` a measure reads: the closure (`closureOf`: the modules, the data
   * and the workers they load) of its look (`LOOK`) and of its fights (`FIGHTS`), and what every run
   * plays (`RUNTIME`), so a commit of nothing among them (a document, a test, the hub, a page of the
   * game no look plays) leaves the code where it was, and nothing is measured again.
   */
  const keyOf = (blobs) => {
    readBlobs(blobs);
    const readOf = (path) => {
      const blob = blobs.get(path);
      if (blob === undefined) return null;
      if (!CODE.test(path)) return {};
      const key = `${path} ${blob}`;
      if (!readings.has(key)) readings.set(key, importsOf(path, texts.get(blob)));
      return readings.get(key);
    };
    const entries = [LOOK, ...FIGHTS].filter((path) => blobs.has(path)), read = entries.length ? closureOf(entries, readOf) : new Set();
    return createHash("sha1").update([...blobs.keys()].filter((path) => read.has(path) || RUNTIME(path)).sort()
      .map((path) => `${path} ${blobs.get(path)}`).join("\n")).digest("hex").slice(0, 12);
  };
  const keys = new Map();
  /** The code at `rev`: what a look reads there (`keyOf`), worked out once a tree. */
  const codeKey = (rev = "HEAD") => {
    const tree = git(["rev-parse", `${rev}^{tree}`]);
    if (!keys.has(tree)) keys.set(tree, keyOf(blobsOf(rev)));
    return keys.get(tree);
  };
  /** The code as the working tree stands, what is not committed among it: the key it has once committed whole. */
  const worktreeKey = () => {
    const blobs = blobsOf("HEAD");
    // Untrimmed: a status line begins with its two columns.
    for (const line of gitRaw(["status", "--porcelain", "-z", "--untracked-files=all"]).split("\0").filter((one) => /^.. /.test(one))) {
      const path = line.slice(3);
      if (!existsSync(join(root, path))) { blobs.delete(path); continue; }
      const blob = git(["hash-object", "--", path]);
      blobs.set(path, blob);
      if (CODE.test(path)) texts.set(blob, readFileSync(join(root, path), "utf8"));
    }
    return keyOf(blobs);
  };
  /** The files changed and not committed that a look would read. */
  // Untrimmed: a status line begins with its two columns, the first a space where nothing is staged.
  const uncommitted = () => gitRaw(["status", "--porcelain", "--untracked-files=no", "-z"]).split("\0").filter((line) => /^.. /.test(line)).map((line) => line.slice(3)).filter((path) => !notCode(path));
  /** What a run wrote: each file under `WRITES` changed or new. */
  const written = () => gitRaw(["status", "--porcelain", "--untracked-files=all", "-z", "--", WRITES]).split("\0").filter((line) => /^.. /.test(line)).map((line) => line.slice(3));
  /**
   * What `module` exports as `name` as the code `code` stands, its functions left out, read by a
   * child Node once a code: a search or a bank added as a change is seen without the hub started again.
   */
  const exportedAt = new Map();
  exported ??= (module, name, code = codeKey()) => {
    const key = `${code} ${module} ${name}`;
    if (!exportedAt.has(key)) exportedAt.set(key, JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e",
      `const m = await import(${JSON.stringify(`./${module}`)}); process.stdout.write(JSON.stringify(m[${JSON.stringify(name)}]));`], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 })));
    return exportedAt.get(key);
  };
  /** The search of `variation` at `code` (`SEARCHES`' name for it: the variation's own, or its skill's), or null where it has none. */
  const searchOf = (variation, code = codeKey()) => {
    const named = Object.keys(exported("research/skills/skill-search.mjs", "SEARCHES", code));
    return [variation, variation.split("/")[0]].find((name) => named.includes(name)) ?? null;
  };
  const isAncestor = (rev, of) => { try { execFileSync("git", ["merge-base", "--is-ancestor", rev, of], { cwd: root }); return true; } catch { return false; } };

  /** Who holds each task here (an agent, or the hub measuring), and what last stopped its look. */
  const holders = new Map(), errors = new Map(), queued = new Set();
  const stateOf = (id) => skillTasks(facts()).find((s) => s.task.task === id) ?? null;
  const mine = (s) => s.task.hub === HUB;
  /** Where `s` is: here, against the code checked out; another hub's, as its record leaves it. */
  const stepOf = (s, code) => skillStep(s, mine(s) ? code : s.baseline?.code ?? "");

  /**
   * **A verdict written as `look`'s `verdict.md`**, the line the look gate reads (`LOOKS_LINE`,
   * `requireLook`): its title, whether it looks like the motion, what its frames show, and who said
   * so, with what was counted. The files to commit with the record: it and its `look.json`.
   */
  const writeVerdict = (s, look, title, { by, looks, note, counted }) => {
    const file = `${look}/verdict.md`;
    writeFileSync(join(root, file), [`# ${s.task.body}'s ${s.task.variation} at ${title}`, "", `${LOOKS_LINE} ${looks ? "yes" : "no"}`, "",
      note.trim(), "", `By ${by}, through the hub's task ${s.task.task} (counted: ${counts(counted)}).`].join("\n") + "\n");
    return [file, `${look}/look.json`];
  };

  /** The strips of a look kept (`research/looks/...`), by name. */
  const stripsOf = (look) => {
    const file = join(root, look, "look.json");
    return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).strips.map((s) => s.strip) : [];
  };

  /** How far a search has gone: its generations played and its best's score, from its file. */
  const progressOf = (out) => {
    const file = join(root, out);
    if (!existsSync(file)) return null;
    const read = JSON.parse(readFileSync(file, "utf8"));
    return { generations: read.log?.length ?? 0, best: read.best?.score ?? null, seconds: read.seconds ?? 0 };
  };

  const shown = (s, code = codeKey()) => {
    const { task: id, body, variation, cell, hub } = s.task, looked = s.candidate?.look ?? s.baseline?.look ?? null;
    return { id, workflow: "skill", step: stepOf(s, code), holder: holders.get(id) ?? null, mine: mine(s), error: errors.get(id) ?? null,
      input: { instruction: instruction(id), body, variation, cell, hub, stuckAfter: STUCK_AFTER, search: searchOf(variation, code) },
      facts: s.facts, baseline: s.baseline, candidate: s.candidate, tuning: s.tuning ? { ...s.tuning, progress: progressOf(s.tuning.out) } : null,
      looked, strips: looked ? stripsOf(looked).map((strip) => `${looked}/${strip}`) : [], reverts: s.reverts,
      stages: stagesOf(s, stepOf(s, code), code, running.get(id) ?? null, (kind) => jobs.has(`${kind} ${id}`)) };
  };

  /** Look at `body`'s `variation` on its `cell` as the code stands: where it is kept and its counts, or why it failed. */
  async function lookOnce(body, variation, cell, tuning = null) {
    const file = tuning === null ? null : join(root, ".tmp", "hub", `look-${Date.now()}.json`);
    if (file) { mkdirSync(join(root, ".tmp", "hub"), { recursive: true }); writeFileSync(file, JSON.stringify(tuning)); }
    const child = spawn(process.execPath, ["research/look.mjs", body, variation, "--cell", cell, ...(file ? ["--tuning", file] : [])], { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    child.stdout.resume();
    child.stderr.on("data", (chunk) => { err += chunk; });
    const exit = await new Promise((done) => child.on("close", done));
    // Its error's own line (`Error: ...`), not the line of source a stack prints above it.
    if (exit !== 0) return { failed: err.split("\n").map((line) => line.trim()).find((line) => /^\w*Error\b.*:/.test(line)) ?? `exit ${exit}` };
    const code = lookCode(variation, tuning), dir = lookDir(body, variation, code), kept = join(dir, "look.json");
    if (!existsSync(kept)) return { failed: `no look.json in ${relative(root, dir)}` };
    const read = JSON.parse(readFileSync(kept, "utf8")), valued = Object.values(read.rungs).filter((r) => r.value !== null);
    // The mean value a trial: each rung's mean, weighed by its trials.
    const value = valued.length ? +(valued.reduce((sum, r) => sum + r.value * r.trials, 0) / valued.reduce((sum, r) => sum + r.trials, 0)).toFixed(4) : null;
    return { look: relative(root, dir).replaceAll("\\", "/"), code, count: { trials: read.trials, passed: read.passed, down: read.down, value } };
  }

  /** A Node run's exit and what it printed, run to its end. */
  const ranNode = async (args) => {
    const child = node(args);
    let out = "", err = "";
    child.stdout.on("data", (chunk) => { out += chunk; });
    child.stderr.on("data", (chunk) => { err += chunk; });
    const exit = await new Promise((done) => child.on("close", done));
    return { exit, out, err };
  };
  const errorOf = (ran) => ran.err.split("\n").map((line) => line.trim()).find((line) => /^\w*Error\b.*:/.test(line)) ?? `exit ${ran.exit}`;
  /**
   * **The matchups `body`'s `variation` is read in fights in**: its finish's (`rate`) first
   * fighter, the frontier's best on the body not holding it (the record it is to beat), against each
   * fighter the hub plays that fighter against, the variation added (`opponentsOf`), each as an
   * entrant (`fighterEntrant`), one no entrant names left out; with no frontier on the body, its Warrior's
   * mirror. The fighter is named without the variation, which its forks add.
   */
  function fightMatchups(body, variation) {
    const best = frontierOf(facts()).filter((f) => f.configuration.body === body && !f.configuration.skills.includes(variation)).sort((a, b) => b.rating - a.rating)[0];
    const fighter = best && fighterEntrant(best.configuration);
    if (!fighter) return [{ opponent: "its mirror", entrants: [`option-tuned/${body}/empty,empty`] }];
    return opponentsOf({ ...best.configuration, skills: [...best.configuration.skills, variation].sort() })
      .flatMap((o) => { const named = o.configuration && fighterEntrant(o.configuration); return named ? [{ opponent: o.id, entrants: [fighter, named] }] : []; });
  }
  /** Whether a matchup has a bank to fork (`bankFor`). */
  const banked = (entrants) => { try { bankFor([entrants[0], entrants[1] ?? entrants[0]]); return true; } catch { return false; } };
  /**
   * **What `body`'s `variation` does in fights as the code stands**: in each of its matchups
   * (`fightMatchups`), banked on `FIGHT_BOUTS` bouts where it has no bank, the bank forked at its
   * share of `FIGHT_STATES` states more, the variation added to its first fighter, then read
   * (`fight-reading.mjs`); the readings as one (`combinedFights`), or why there is none.
   */
  async function fightsOnce(body, variation) {
    const matchups = fightMatchups(body, variation), states = Math.ceil(FIGHT_STATES / Math.max(1, matchups.length)), reads = [];
    if (!matchups.length) return { failed: "no opponent of its finish's fighter is named as an entrant" };
    for (const { opponent, entrants } of matchups) {
      if (!banked(entrants)) {
        const bank = await ranNode(["research/minds/bank.mjs", ...entrants, "--every", "10", "--bouts", String(FIGHT_BOUTS)]);
        if (bank.exit !== 0) return { failed: `its bank against ${opponent}: ${errorOf(bank)}` };
      }
      const forked = await ranNode(["research/minds/fork-bank.mjs", ...entrants, "--skill", variation, "--states", String(states), "--nudges", String(FIGHT_NUDGES), "--horizon", String(FIGHT_HORIZON)]);
      if (forked.exit !== 0) return { failed: `its forks against ${opponent}: ${errorOf(forked)}` };
      const read = await ranNode(["research/skills/fight-reading.mjs", ...entrants, "--skill", variation, "--horizon", String(FIGHT_HORIZON)]);
      if (read.exit !== 0) return { failed: `its reading against ${opponent}: ${errorOf(read)}` };
      reads.push({ opponent, ...JSON.parse(read.out.trim().split("\n").at(-1)).fights });
    }
    return combinedFights(reads);
  }

  look ??= lookOnce;
  fights ??= fightsOnce;
  node ??= (args) => spawn(process.execPath, args, { cwd: root, stdio: ["ignore", "pipe", "pipe"] });

  /** Revert `commit` with a commit of the hub's own saying why: its hash. */
  function revert(commit, message) {
    if (git(["diff", "--cached", "--name-only"])) throw new Error("changes are staged: the hub reverts nothing over them");
    try { git(["revert", "--no-commit", commit]); }
    catch (error) { try { git(["revert", "--abort"]); } catch { /* nothing begun */ } throw error; }
    git(["commit", "-q", "-m", message]);
    return git(["rev-parse", "HEAD"]);
  }

  /**
   * A look task state `s` already played on `code`, not played again: its baseline's (a change no look
   * reads), or a probe's of the working tree since committed whole (`probed`); where it came from in
   * `from`. Null where none was.
   */
  function lookedAt(s, code) {
    const { trials, passed, down, value, fights: fought } = s.baseline ?? {};
    if (s.baseline?.code === code && s.baseline.look) return { look: s.baseline.look, count: { trials, passed, down, value }, fights: fought?.horizon === FIGHT_HORIZON ? fought : undefined, from: "its baseline: nothing a look reads moved" };
    const probe = s.facts.findLast((f) => f.type === "probed" && f.code === code && !f.failed);
    return probe && existsSync(join(root, probe.look, "look.json")) ? { look: probe.look, count: probe.count, from: `its probe at ${probe.at}` } : null;
  }

  /** Where the fight reading of task `id` on `code` keeps each state's value: beside its runs. */
  const fightsFile = (id, code) => `.tmp/hub/${id}/fights-${code}.json`;
  /** Each state's value of a measured fact's fight reading, where it is kept on this machine. */
  const statesOf = (m) => { const file = m?.fights?.read ? join(root, fightsFile(m.task, m.code)) : null; return file && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null; };
  /** Task `id`'s fight reading on `code` (`fights`): its summary, each state's value kept apart (`fightsFile`). */
  async function fightsAt(id, code, body, variation) {
    const read = await fights(body, variation);
    if (read.failed) return read;
    const { states, ...summary } = read;
    mkdirSync(join(root, ".tmp", "hub", id), { recursive: true });
    writeFileSync(join(root, fightsFile(id, code)), JSON.stringify(states));
    return summary;
  }

  /** Probe task `id`: look at the working tree as it stands, what is not committed among it, judging nothing (`probed`). */
  async function probe(id, by) {
    const s = stateOf(id);
    if (!s || !mine(s)) return;
    const { body, variation, cell } = s.task, code = worktreeKey(), files = gitRaw(["status", "--porcelain", "-z", "--untracked-files=all"]).split("\0").filter((one) => /^.. /.test(one)).map((one) => one.slice(3));
    holders.set(id, { by: "hub", since: now() });
    try {
      const looked = s.baseline?.code === code && s.baseline.look ? lookedAt(s, code) : await look(body, variation, cell);
      const failed = looked.failed ?? (worktreeKey() !== code ? "the working tree changed while it was looked at" : null);
      record({ type: "probed", at: now(), by, task: id, code, files, ...(failed ? { failed } : { look: looked.look, count: looked.count }) });
      commitRecord(`${id}: probed by ${by}${files.length ? ` (${files.length} files not committed)` : ""}: ${failed ? `failed, ${failed}` : counts(looked.count)}`);
    } finally { holders.delete(id); }
  }

  /** Measure task `id` where it is at `measure`, and judge a change waiting. */
  async function measure(id) {
    queued.delete(id);
    const s = stateOf(id);
    if (!s || !mine(s) || skillStep(s, codeKey()) !== "measure") return;
    const dirty = uncommitted();
    if (dirty.length) return void errors.set(id, `not measured: ${dirty.join(", ")} changed and not committed; commit or undo it, then take the task again`);
    errors.delete(id);
    const { body, variation, cell } = s.task, change = s.pending, code = codeKey(), commit = git(["rev-parse", "HEAD"]);
    holders.set(id, { by: "hub", since: now() });
    try {
      if (change && codeKey(change.commit) !== code) {
        record({ type: "judged", at: now(), task: id, commit: change.commit, kept: false, why: "the code moved past it before it was measured: it is left in, and the code is measured again" });
        commitRecord(`${id}: ${change.commit.slice(0, 9)} not judged, the code moved past it`);
        return void queue(id);
      }
      const looked = lookedAt(s, code) ?? await look(body, variation, cell);
      if (looked.failed && !change) {
        record({ type: "measured", at: now(), task: id, of: "baseline", commit, code, look: null, failed: looked.failed, ...NOTHING });
        return void commitRecord(`${id} measured: its look failed, ${looked.failed}`);
      }
      if (looked.failed) {
        const reverted = revert(change.commit, `hub: revert ${change.commit.slice(0, 9)}, ${id}: its look failed\n\n${looked.failed}`);
        record({ type: "judged", at: now(), task: id, commit: change.commit, kept: false, reverted, why: `its look failed: ${looked.failed}` });
        return void commitRecord(`${id}: ${change.commit.slice(0, 9)} reverted, its look failed`);
      }
      const fought = looked.fights ?? await fightsAt(id, code, body, variation);
      const against = change && fought && !fought.failed ? pairedFights(statesOf(s.baseline), statesOf({ task: id, code, fights: fought })) : null;
      const measured = { type: "measured", at: now(), task: id, of: change ? "change" : "baseline", commit, code, look: looked.look, ...looked.count, fights: against ? { ...fought, against } : fought, ...(looked.from ? { from: looked.from } : {}) };
      record(measured);
      if (!change) {
        // A verdict already written on this code (its look kept with it) is the look step done.
        const written = readFileSync(join(root, looked.look, "verdict.md"), "utf8");
        if (!s.verdicts.has(looked.look) && written.includes(`${LOOKS_LINE} yes`)) record({ type: "verdict", at: now(), by: "verdict.md", task: id, look: looked.look, looks: true, note: `its verdict.md, written before: ${looked.look}/verdict.md` });
        return void commitRecord(`${id} measured: ${counts(measured)}`);
      }
      const was = `${counts(s.baseline)} → ${counts(measured)}`;
      const did = judge(s.baseline, measured, s.tuned);
      if (did !== "worse") {
        record({ type: "judged", at: now(), task: id, commit: change.commit, kept: true, ...(did === "better" ? {} : { did }) });
        // A search's best written is the settings already looked at and said to look like the motion: its look's verdict.md says so, as the look gate reads it (`requireLook`).
        const carried = change.by === "search" && !s.verdicts.has(measured.look) ? { by: "search", looks: true, note: `its settings, looked at before they were written: ${change.note}` } : null;
        if (carried) record({ type: "verdict", at: now(), task: id, look: measured.look, ...carried });
        commitRecord(`${id}: ${change.commit.slice(0, 9)} kept${did === "same" ? ", its drill the same" : did === "held" ? ", still passing after tuning" : ""}, ${was}`,
          carried ? writeVerdict(s, measured.look, measured.look.split("/").at(-1), { ...carried, counted: measured }) : []);
      } else {
        const reverted = revert(change.commit, `hub: revert ${change.commit.slice(0, 9)}, ${id}: ${was}`);
        record({ type: "judged", at: now(), task: id, commit: change.commit, kept: false, reverted });
        commitRecord(`${id}: ${change.commit.slice(0, 9)} reverted, ${was}`);
      }
    } catch (error) {
      errors.set(id, String(error.message ?? error));
      throw error;
    } finally { holders.delete(id); }
  }

  /** Measure task `id` on the hub's queue, once however often asked. */
  function queue(id) {
    if (queued.has(id)) return;
    queued.add(id);
    run(() => measure(id));
  }

  /** The search running for each task here, and who asked it stopped. */
  const searching = new Map(), stopping = new Map();

  /**
   * Run a script of the repository's to its end, task `id`'s to stop while it runs: its exit, what
   * it printed, and its error's own line. Given `hours`, its readings are watched (`STALL`): its
   * first prices it (`priced`), and the hub ends it where they say so (`stopped`, why).
   */
  async function script(id, args, hours = null) {
    const child = node(args);
    searching.set(id, child);
    let out = "", err = "", line = 0, readings = 0, mark = -Infinity, since = 0, stopped = null;
    const watched = ({ judged, against, seconds }) => {
      if (readings++ === 0) {
        record({ type: "priced", at: now(), task: id, seconds, hours });
        commitRecord(`${id}: its run priced, ${Math.round(seconds / 60)} min its first reading, ${hours} h its budget`);
      }
      const level = Math.max(judged ?? -Infinity, against ?? -Infinity);
      if (level > mark) { mark = level; since = 0; } else since++;
      stopped = since >= STALL ? `its judged score ${mark.toFixed(4)} not raised in ${STALL} readings`
        : seconds >= hours * 3600 ? `its budget of ${hours} h spent` : null;
      if (stopped) child.kill();
    };
    child.stdout.on("data", (chunk) => { out += chunk; });
    child.stderr.on("data", (chunk) => {
      err += chunk;
      for (let end; hours !== null && (end = err.indexOf("\n", line)) >= 0; line = end + 1) {
        const text = err.slice(line, end).trim();
        if (!stopped && text.startsWith('{"reading"')) watched(JSON.parse(text).reading);
      }
    });
    const exit = await new Promise((done) => child.on("close", done));
    searching.delete(id);
    const said = err.split("\n").map((line) => line.trim()).find((line) => /^\w*Error\b.*:/.test(line)) ?? `exit ${exit}`;
    return { exit, out, err, stopped, failed: exit === 0 || stopped ? null : stopping.has(id) ? `stopped by ${stopping.get(id)}` : said };
  }

  /** End task `id`'s search with `fact` (`tuned`), committed. */
  const tuned = (id, out, fact, said) => { stopping.delete(id); record({ type: "tuned", at: now(), task: id, out, ...fact }); commitRecord(`${id}: its search ${said}`); };

  /** Run task `id`'s search (resumed where its file is), confirm its best against the record, and look at the best where it is kept. */
  async function runSearch(id) {
    const s = stateOf(id);
    if (!s?.tuning || !mine(s)) return;
    const { body, variation, cell } = s.task, { out, search, generations, hours = BUDGET_HOURS } = s.tuning;
    holders.set(id, { by: "hub", since: now() });
    try {
      const searched = await script(id, ["research/skills/skill-search.mjs", search, body, "--out", out,
        ...(generations ? ["--generations", String(generations)] : ["--patience", "30"]), ...(existsSync(join(root, out)) ? ["--resume"] : [])], hours);
      // Ended by the hub on its readings, a search is confirmed as one ended on its plateau.
      const stopped = searched.stopped ? { stopped: searched.stopped } : {};
      if (searched.failed) return void tuned(id, out, { failed: searched.failed }, `failed: ${searched.failed}`);
      const confirmed = await script(id, ["research/skills/skill-search.mjs", search, body, "--confirm", out]), report = confirmed.failed ? null : lastJson(confirmed.out);
      if (!report) return void tuned(id, out, { failed: confirmed.failed ?? "its confirmation said nothing" }, `failed its confirmation: ${confirmed.failed}`);
      const score = { best: report.best.score, base: report.base.score, against: report.against };
      if (report.kept !== "best") return void tuned(id, out, { kept: report.kept, score, ...stopped }, `kept the ${report.kept}: its best ${score.best} against ${score.base}`);
      const settings = JSON.parse(readFileSync(join(root, out), "utf8")).best.settings, looked = await look(body, variation, cell, settings);
      if (looked.failed) return void tuned(id, out, { failed: `its best's look failed: ${looked.failed}` }, "failed its best's look");
      tuned(id, out, { kept: "best", score, look: looked.look, lookCode: looked.code, counted: looked.count, ...stopped }, `kept its best, ${score.best} against the ${score.against}'s ${score.base}: its look awaits a verdict`);
    } finally { holders.delete(id); }
  }

  /** Write task `id`'s search's best (a yes on its look), and commit the record as a change to measure. */
  async function writeBest(id) {
    const s = stateOf(id);
    if (!s?.candidate || !s.approved || !mine(s)) return;
    const { body } = s.task, { out, score, look: looked } = s.candidate, search = searchOf(s.task.variation);
    holders.set(id, { by: "hub", since: now() });
    try {
      const written = await script(id, ["research/skills/skill-search.mjs", search, body, "--confirm", out, "--write"]), files = uncommitted();
      if (written.failed || !files.length) return void tuned(id, out, { failed: written.failed ?? "its confirmation kept the record: nothing written" }, "wrote nothing");
      git(["add", "--", ...files]);
      git(["commit", "-q", "-m", `hub: ${id}: its search's best written\n\n${out}: ${score.best} against the ${score.against}'s ${score.base} on fresh trials; its look ${looked}.`]);
      const commit = git(["rev-parse", "HEAD"]);
      record({ type: "changed", at: now(), by: "search", task: id, commit, note: `its search's best (${out}), ${score.best} against the ${score.against}'s ${score.base} on fresh trials; its look ${looked}` });
      commitRecord(`${id}: its search's best ${commit.slice(0, 9)} to measure`);
      queue(id);
    } finally { holders.delete(id); }
  }

  /**
   * Run task `id`'s install run `step` (`INSTALL`), asked by `by` within `hours`: what it printed
   * kept as its `ran` fact (its last lines, the whole in its log), and what it wrote committed as a
   * change to measure; what a run that failed or was stopped wrote is put back. What it wrote is what
   * changed under `WRITES`: anything else changed meanwhile is an agent's, left as it is.
   */
  async function runInstall(id, step, by, hours) {
    const s = stateOf(id);
    if (!s || !mine(s)) return;
    if (step.rates) return rate(id, by);
    const { body, variation, cell } = s.task, dir = `.tmp/hub/${id}`, file = `${dir}/${step.run}.json`, kept = existsSync(join(root, file));
    const args = step.args({ entrant: entrantOf(s.task), skill: variation.split("/")[0], body, cell, file, kept });
    holders.set(id, { by: "hub", since: now() });
    try {
      mkdirSync(join(root, dir), { recursive: true });
      const code = codeKey(), ran = await script(id, args, hours), files = written(), log = `${dir}/${step.run}-${Date.now().toString(36)}.log`;
      writeFileSync(join(root, log), `${ran.out}\n${ran.err}`);
      // A compare's moved cases are its reading (its `moved` exit), not its failure.
      const moved = step.moved !== undefined && ran.exit === step.moved, failed = moved ? null : ran.failed;
      const ended = failed ? { failed } : ran.stopped ? { stopped: ran.stopped } : moved ? { moved: true } : {};
      if (files.length && (failed || ran.stopped)) { git(["checkout", "HEAD", "--", WRITES]); git(["clean", "-fdq", "--", WRITES]); }
      record({ type: "ran", at: now(), by, task: id, run: step.run, code, args, log, said: ran.out.trim().split("\n").slice(-40).join("\n").slice(-4000),
        ...(step.keeps && !kept ? { reference: true } : {}), ...ended });
      commitRecord(`${id}: its ${step.run} run ${ended.failed ? `failed: ${ended.failed}` : ended.stopped ? `stopped: ${ended.stopped}` : moved ? "done, cases moved" : "done"}`);
      if (!files.length || failed || ran.stopped) return;
      git(["add", "--", ...files]);
      git(["commit", "-q", "-m", `hub: ${id}: its ${step.run} run written\n\n${["node", ...args].join(" ")}`]);
      const commit = git(["rev-parse", "HEAD"]);
      record({ type: "changed", at: now(), by: "run", task: id, commit, note: `its ${step.run} run's writing (${files.join(", ")}): ${["node", ...args].join(" ")}` });
      commitRecord(`${id}: its ${step.run} run's writing ${commit.slice(0, 9)} to measure`);
      queue(id);
    } finally { holders.delete(id); }
  }

  /**
   * **The finish** (`rate`): whether the skill fights better. Each fighter of the frontier of the
   * task's body (`frontierOf`) not holding its variation, the variation added, is played against
   * the frontier as a proposal is (`fight`), one at a time; then the fighter it was made from (its
   * base) is played against the same opponents, on the same game, but those the skill does not meet:
   * the base itself, and those the task's last fight reading found it never on offer against (a body
   * lying limp, which a head punch has nothing to do with). A bout is fixed by its recipe, so each of
   * the holder's bouts is set beside its base's at the same opponent, gap and side (`paired`), and
   * it is met where a holder scores better there (a win one, a draw a half) by more than twice the
   * standard error of the mean difference. Each fighter's rating and compute are read beside it, as
   * the frontier has them. Its `ran` fact holds the reading (`rated`: met, the record, each
   * fighter's rating, compute and bouts against its base's), and the task closes with it (`met`).
   */
  async function rate(id, by) {
    const s = stateOf(id);
    const { body, variation } = s.task, code = codeKey(), commit = git(["rev-parse", "HEAD"]), dir = `.tmp/hub/${id}`;
    const holds = (configuration) => configuration?.skills.includes(variation);
    holders.set(id, { by: "hub", since: now() });
    try {
      const from = frontierOf(facts()).filter((f) => f.configuration.body === body && !holds(f.configuration));
      // The opponents the skill does not meet: those the task's last fight reading found it never on offer against.
      const unmet = new Set(Object.entries(s.facts.findLast((f) => f.type === "measured" && f.fights?.opponents)?.fights.opponents ?? {}).filter(([, r]) => r.read === 0).map(([o]) => o));
      const played = [];
      for (const f of from) {
        const configuration = { ...f.configuration, skills: [...f.configuration.skills, variation].sort() };
        const tried = await fight({ configuration, by: `hub, ${id}'s finish`, commit });
        if (!tried.games) {
          played.push({ from: f.fighter, fighter: tried.fighter, failed: tried.refused ?? tried.failed ?? "no games" });
          continue;
        }
        const opponents = Object.keys(tried.games).filter((o) => o !== f.fighter && !unmet.has(o));
        const base = opponents.length ? await fight({ configuration: f.configuration, by: `hub, ${id}'s finish, its base`, commit, opponents }) : {};
        played.push({ from: f.fighter, fighter: tried.fighter, against: { ...paired(tried.bouts, base.bouts, opponents), unmet: Object.keys(tried.games).filter((o) => unmet.has(o)) } });
      }
      const ratings = ratingsOf(facts()), computes = computeOf(facts()), fighters_ = pool(facts()).fighters;
      const [best, rating] = [...ratings].filter(([one]) => !holds(fighters_.get(one))).sort((a, b) => b[1] - a[1])[0] ?? [null, null];
      const record_ = { fighter: best, rating };
      const fighters = played.map((one) => ({ ...one, rating: ratings.get(one.fighter) ?? null, compute: computes.get(one.fighter) ?? null }));
      const met = fighters.some((one) => one.against?.se != null && one.against.mean > 2 * one.against.se);
      const said = [`${met ? "met" : "not met"}: the record ${record_.fighter} at ${record_.rating}`,
        ...fighters.map((one) => `${one.fighter} (${one.from} with ${variation}): ${one.failed ? `failed, ${one.failed}` : `${one.against.with.join("-")} against its base's ${one.against.without.join("-")} in the same ${one.against.bouts} bouts, ${one.against.mean >= 0 ? "+" : ""}${one.against.mean} ± ${one.against.se} a bout, at ${one.against.opponents.join(", ") || "no opponent"}${one.against.unmet.length ? ` (${one.against.unmet.join(", ")} left out, never on offer)` : ""}; rated ${one.rating}, compute ${one.compute?.toFixed(2) ?? "not read"}`}`)].join("\n");
      mkdirSync(join(root, dir), { recursive: true });
      const log = `${dir}/rate-${Date.now().toString(36)}.log`;
      writeFileSync(join(root, log), `${said}\n`);
      record({ type: "ran", at: now(), by, task: id, run: "rate", code, args: [], log, said, rated: { met, record: record_, fighters } });
      commitRecord(`${id}: its rate run done: ${met ? "it fights better" : "it fights no better"} (the record ${record_.rating})`);
    } finally { holders.delete(id); }
  }

  /** Run `job` for task `id` on the hub's queue, once however often asked (`kind`: a search, a write, a run); the kind of each task's job running (`running`). */
  const jobs = new Set(), running = new Map();
  function queueJob(id, kind, job) {
    const key = `${kind} ${id}`;
    if (jobs.has(key)) return;
    jobs.add(key);
    run(async () => {
      jobs.delete(key);
      running.set(id, kind);
      try { await job(id); } finally { running.delete(id); }
    });
  }

  const answer = (status, body) => ({ status, body });
  const refuse = (status, error) => answer(status, { error });

  return {
    /** Every skill task, as this hub sees it. */
    list: () => { const code = codeKey(); return skillTasks(facts()).map((s) => shown(s, code)); },
    has: (id) => stateOf(id) !== null,
    /** A task as it stands; read at "measure", the measure it waits on is queued (as `take` does), unless the last one stopped on an error. */
    get: (id) => {
      const s = stateOf(id);
      if (mine(s) && !errors.has(id) && skillStep(s, codeKey()) === "measure") queue(id);
      return answer(200, shown(s));
    },

    /** Go on with every task of this hub's where the hub has work: on start, so a hub started again goes on where it was. */
    resume: () => {
      const code = codeKey();
      for (const s of skillTasks(facts())) {
        if (!mine(s)) continue;
        const step = skillStep(s, code);
        if (step === "measure") queue(s.task.task);
        else if (step === "tune" && s.tuning) queueJob(s.task.task, "search", runSearch);
        else if (step === "tune") queueJob(s.task.task, "write", writeBest);
      }
    },

    /** Open a task on `body`'s `variation`, read on its table cell `cell`. */
    open({ by, body, variation, cell }) {
      if (![body, variation, cell].every((x) => typeof x === "string" && x) || !variation.includes("/"))
        return refuse(400, "a skill task needs { by, workflow: \"skill\", body, variation: \"skill/variation\", cell }: npm run look's arguments");
      const open = skillTasks(facts()).find((s) => !s.closed && s.task.body === body && s.task.variation === variation);
      if (open) return refuse(409, `${open.task.task} is open on ${body}'s ${variation}, on ${open.task.hub}`);
      const id = `${body}-${variation.replace("/", "-")}-${Date.now().toString(36)}`;
      record({ type: "skill-task", at: now(), by, task: id, hub: HUB, body, variation, cell });
      commitRecord(`${id} opened: ${body}'s ${variation} on its ${cell} cell`);
      queue(id);
      return answer(200, shown(stateOf(id)));
    },

    take(id, by) {
      const s = stateOf(id), holder = holders.get(id);
      if (!mine(s)) return refuse(409, `it is ${s.task.hub}'s: taken there`);
      // Taken again by its holder: an agent started again goes on where it was.
      if (holder && holder.by !== by) return refuse(409, `${holder.by} holds it`);
      const step = skillStep(s, codeKey());
      if (step === "measure") { queue(id); return refuse(409, `the hub is measuring it${errors.has(id) ? `; it last stopped: ${errors.get(id)}` : ""}`); }
      if (step !== "change" && step !== "look") return refuse(409, `it is ${step}`);
      holders.set(id, { by, since: now() });
      return answer(200, shown(s));
    },

    /** An agent's change: one commit on the code the hub measured, the code as it stands. */
    result(id, { by, commit, note }) {
      const s = stateOf(id);
      if (holders.get(id)?.by !== by) return refuse(409, "take it first");
      if (typeof note !== "string" || !note.trim()) return refuse(400, "say what the change is and why: { note }");
      let sha;
      try { sha = git(["rev-parse", "--verify", `${commit}^{commit}`]); } catch { return refuse(400, `no commit ${commit}`); }
      const parents = git(["rev-list", "--parents", "-n", "1", sha]).split(" ").slice(1), touched = git(["diff-tree", "--no-commit-id", "--name-only", "-r", "-z", sha]).split("\0").filter(Boolean);
      if (parents.length !== 1) return refuse(400, "one commit, not a merge");
      if (!isAncestor(sha, "HEAD")) return refuse(400, `${sha.slice(0, 9)} is not on the branch checked out here`);
      if (!touched.length || touched.some(notCode)) return refuse(400, "a change changes code, and no hub file or look");
      if (codeKey(parents[0]) !== s.baseline.code) return refuse(400, `its parent is not the code the hub measured (${s.baseline.commit.slice(0, 9)}): make it on that`);
      if (codeKey(sha) !== codeKey()) return refuse(400, "the code has moved past it: one commit, the last of the code");
      const dirty = uncommitted();
      if (dirty.length) return refuse(400, `${dirty.join(", ")} changed and not committed: the hub measures committed code alone`);
      record({ type: "changed", at: now(), by, task: id, commit: sha, note: note.trim() });
      commitRecord(`${id}: ${by}'s ${sha.slice(0, 9)} to measure`);
      holders.delete(id);
      queue(id);
      return answer(200, shown(stateOf(id)));
    },

    /**
     * A verdict on the code as kept, or at its look on a search's best, by whoever holds the task
     * or the owner: written as its look's `verdict.md` and committed. A no on a change kept reverts
     * it; a yes on a search's best writes it.
     */
    verdict(id, { by, looks, note }) {
      const s = stateOf(id), holder = holders.get(id);
      if (!mine(s)) return refuse(409, `it is ${s.task.hub}'s: looked at there`);
      if (holder && holder.by !== by) return refuse(409, `${holder.by} holds it`);
      if (!holder && by !== "owner") return refuse(409, "take it first");
      const step = skillStep(s, codeKey());
      if (step !== "look" && step !== "change") return refuse(409, `it is ${step}: a verdict is on a code measured and kept`);
      if (typeof looks !== "boolean") return refuse(400, "say whether it looks like the motion: { looks: true or false }");
      if (typeof note !== "string" || !note.trim()) return refuse(400, "say what the frames show: { note }");
      if (step === "look" && s.candidate) {
        const { look: looked, lookCode: code, counted } = s.candidate, files = writeVerdict(s, looked, `${code}, its search's best`, { by, looks, note, counted });
        record({ type: "verdict", at: now(), by, task: id, look: looked, looks, note: note.trim(), candidate: true });
        commitRecord(`${id}: its search's best ${looks ? "looks like the motion, to be written" : "does not look like the motion"}`, files);
        holders.delete(id);
        if (looks) queueJob(id, "write", writeBest);
        return answer(200, shown(stateOf(id)));
      }
      if (!s.baseline?.look) return refuse(409, "its look failed: there is nothing to look at");
      const { measured, change } = s.kept.at(-1);
      // Reverted first: the hub reverts nothing over files staged.
      const reverted = !looks && change ? revert(change, `hub: revert ${change.slice(0, 9)}, ${id}: it does not look like the motion\n\n${note.trim()}`) : undefined;
      const files = writeVerdict(s, measured.look, measured.look.split("/").at(-1), { by, looks, note, counted: measured });
      record({ type: "verdict", at: now(), by, task: id, look: measured.look, looks, note: note.trim(), ...(reverted ? { reverted } : {}) });
      commitRecord(`${id}: ${looks ? "looks like the motion" : reverted ? `does not look like the motion, ${change.slice(0, 9)} reverted` : "does not look like the motion"}`, files);
      holders.delete(id);
      return answer(200, shown(stateOf(id)));
    },

    /** Tune the skill: its search begun on the code kept, by the owner or whoever holds it (`generations` a count in place of its plateau, `hours` its budget in place of `BUDGET_HOURS`). */
    tune(id, { by, generations, hours }) {
      const s = stateOf(id), holder = holders.get(id), search = searchOf(s.task.variation);
      if (!mine(s)) return refuse(409, `it is ${s.task.hub}'s: tuned there`);
      if (holder && holder.by !== by) return refuse(409, `${holder.by} holds it`);
      if (!holder && by !== "owner") return refuse(409, "take it first");
      const step = skillStep(s, codeKey());
      if (step !== "change") return refuse(409, `it is ${step}: a search begins on a code kept and looked at`);
      if (!search) return refuse(409, `${s.task.variation} has no search: one is added to SEARCHES (research/skills/skill-search.mjs) as a change`);
      if (s.verdicts.get(s.baseline.look)?.looks !== true) return refuse(409, "its code does not look like the motion: a search tunes only what does (the recipe's look gate)");
      if (s.baseline.passed < 1) return refuse(409, "it passes none of its trials: one that succeeds on none is not tuned");
      if (generations !== undefined && !(Number.isInteger(generations) && generations > 0)) return refuse(400, "generations: a count, or none for its plateau");
      if (hours !== undefined && !(Number.isFinite(hours) && hours > 0)) return refuse(400, "hours: its budget, or none for the hub's");
      const out = `.tmp/hub/${id}/search-${Date.now().toString(36)}.json`;
      record({ type: "tuning", at: now(), by, task: id, code: s.baseline.code, search, out, ...(generations ? { generations } : {}), ...(hours ? { hours } : {}) });
      commitRecord(`${id}: its search begun by ${by}${generations ? `, ${generations} generations` : ", to its plateau"}, within ${hours ?? BUDGET_HOURS} h`);
      holders.delete(id);
      queueJob(id, "search", runSearch);
      return answer(200, shown(stateOf(id)));
    },

    /** Run an install run of a task tuned (`INSTALL`), by whoever holds it or the owner, in the recipe's order, within `hours` in place of `BUDGET_HOURS`. */
    install(id, { by, run: name, hours }) {
      const s = stateOf(id), holder = holders.get(id), step = INSTALL.find((one) => one.run === name);
      if (!mine(s)) return refuse(409, `it is ${s.task.hub}'s: installed there`);
      if (holder && holder.by !== by) return refuse(409, `${holder.by} holds it`);
      if (!holder && by !== "owner") return refuse(409, "take it first");
      if (!step) return refuse(400, `run: one of ${INSTALL.map((one) => one.run).join(", ")}`);
      const at = skillStep(s, codeKey());
      if (at !== "change") return refuse(409, `it is ${at}: a run is on a code kept and looked at`);
      if (!s.facts.some((f) => f.type === "tuned")) return refuse(409, "it is not tuned: its search ends before it is installed (the recipe's step 4)");
      const missing = step.after.filter((before) => !ranOf(s, before));
      if (missing.length) return refuse(409, `${missing.join(", ")} first: the recipe's order`);
      const why = step.refuses?.({ entrant: entrantOf(s.task) }, exported);
      if (why) return refuse(409, why);
      const dirty = uncommitted();
      if (dirty.length) return refuse(400, `${dirty.join(", ")} changed and not committed: a run is on committed code alone`);
      if (hours !== undefined && !(Number.isFinite(hours) && hours > 0)) return refuse(400, "hours: its budget, or none for the hub's");
      holders.delete(id);
      queueJob(id, `run ${name}`, (task) => runInstall(task, step, by, hours ?? BUDGET_HOURS));
      return answer(200, shown(stateOf(id)));
    },

    /** Probe the working tree for whoever holds the task or the owner: a look at it as it stands, judging nothing (`probed`). */
    probe(id, { by }) {
      const s = stateOf(id), holder = holders.get(id);
      if (!mine(s)) return refuse(409, `it is ${s.task.hub}'s: probed there`);
      if (holder && holder.by !== by) return refuse(409, `${holder.by} holds it`);
      if (!holder && by !== "owner") return refuse(409, "take it first");
      const step = skillStep(s, codeKey());
      if (step !== "change" && step !== "look") return refuse(409, `it is ${step}: a probe is of the code as it is worked on`);
      holders.delete(id);
      queueJob(id, "probe", (task) => probe(task, by));
      return answer(200, shown(stateOf(id)));
    },

    /** Stop task `id`'s search or run where it is running: it ends failed, its file kept. */
    stop(id, by) {
      const child = searching.get(id);
      if (!child) return refuse(409, "no search of it is running here");
      stopping.set(id, by);
      child.kill();
      return answer(200, shown(stateOf(id)));
    },

    /** `reopened` a task stuck, or `closed` one. */
    end(id, by, type) {
      const s = stateOf(id);
      if (!mine(s)) return refuse(409, `it is ${s.task.hub}'s: ${type} there`);
      if (type === "reopened" && !s.closed && s.reverts < STUCK_AFTER) return refuse(409, "it is neither stuck nor closed");
      if (type === "closed" && s.closed) return refuse(409, "it is closed");
      if (type === "closed" && by !== "owner") {
        const code = codeKey(), left = INSTALL.filter((one) => !ranOf(s, one.run, one.final ? code : null)).map((one) => one.run);
        if (left.length) return refuse(409, `not installed: ${left.join(", ")} to run${left.some((name) => INSTALL.find((one) => one.run === name).final) ? " (the last ones on the code as it stands)" : ""}`);
      }
      const rated = type === "closed" ? s.facts.findLast((f) => f.type === "ran" && f.rated)?.rated : undefined;
      record({ type, at: now(), by, task: id, ...(rated ? { met: rated.met } : {}) });
      commitRecord(`${id} ${type} by ${by}${rated ? `: it fights ${rated.met ? "better" : "no better"} (the record ${rated.record.rating})` : ""}`);
      if (type === "reopened") queue(id);
      return answer(200, shown(stateOf(id)));
    },
  };
}
