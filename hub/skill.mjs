/**
 * **The skill workflow** (`hub/server.mjs` serves it): a body's skill variation made better on its
 * drill and in fights, one agent's change at a time, each measured and judged by the hub by its look
 * (`research/look.mjs`: its trials passed, down and their mean value on its table cell) and its fight
 * reading, the agent deciding what to keep. The recipe
 * it runs is `hub/recipe.mjs`'s; the code it measures, `hub/code.mjs`'s; its fight readings,
 * `hub/fights.mjs`'s; its finish, `hub/finish.mjs`'s.
 *
 * An agent works a task unattended, from its opening to its close (its `instruction`); the owner
 * may do any step of it on the page.
 *
 * - An agent or the owner opens a task (`POST /tasks { by, workflow: "skill", body, variation, cell, hours }`,
 *   `requirements: [...]`, what was asked of it in the words of whoever asked, one sentence each, and `loadout: [left, right]`
 *   where its fighters hold something) on a
 *   skill that is written or one that is not yet, saying how long it is to take (`hub/clock.mjs`); it takes no more changes once enough
 *   in a row were none better (`stopOf`); one task a body's variation is open at a time,
 *   across every hub whose record is pulled. Its panel is fixed then (`strongest`, written on its
 *   opening fact): the frontier's strongest fighters (one holding a variation being developed is
 *   not rated, `developing`, unless its body's own character holds it), which it is read on and
 *   against, in fights and in bouts, until it closes; or until the owner has it drawn again
 *   (`POST /tasks/<id>/panel { by: "owner" }`, a `panel` fact), as a task opened then would have
 *   it: its code is measured again against it, and its trial and finish run again. The owner may
 *   allow it a cost in fights for how it moves (`POST /tasks/<id>/trade { by: "owner", cost,
 *   note }`, a `trade` fact, `Trade`): its gate, mirror and trial ask only that it lose no more,
 *   and its finish that it also fall and stub less and look like the motion. Whoever holds it may set
 *   variations its bodies have beside its own on its cell (`POST /tasks/<id>/with { by, with:
 *   ["walk/staggered"] }`, a `with` fact, `Accompanying`): balance read on another walk, or a walk on
 *   another balance, its envelope and stops measured on it. Opened with a
 *   bar (`bar: { against, within, share }`, the owner's words for it its `note`: its fighters
 *   holding the skill beat that fighter of the record within so many seconds in so many of their
 *   bouts against it), the bar's opponent is on its panel, and its finish is met only where the
 *   bar is (`barOf`, `hub/finish.mjs`). An optional `maxUntouched` limits the mean falls with
 *   nothing touching per bout across holders at the finish, also fixed as the task opens.
 * - `measure`: the hub looks at the code checked out, and records it (`measured`, a `baseline`);
 *   a skill or cell not written yet is a look that fails, a baseline counting nothing, and its
 *   first change writes it. Beside its look it reads the skill in fights (`fights`, `fightReader`),
 *   so each change says what it does against a foe as it is made, not once installed, and how it
 *   moved there from its baseline, state by state (`pairedOver`): a change is judged on that first
 *   (`judge`), and the skill is trialled and installed only once its fights show it helps
 *   (`notWinning`); whether it fights better in bouts is its finish (`rate`).
 * - `look`: a code whose look played is looked at before it is changed (the skill recipe's step
 *   2): one that has not worked on it, or the owner, says whether its strips look like the motion that was asked for (its
 *   `requirements`, given word for word, not as whoever builds it puts them) and what
 *   they show (`POST /tasks/<id>/verdict { by, looks, note }`), which the hub writes as the look's
 *   `verdict.md` beside it and records as a fact; the look (its verdict, what it counted and its strips) stays in the
 *   working copy, never committed: Git holds code. Until a verdict says yes to the motion exactly as it stands (`unseen`, `hub/recipe.mjs`),
 *   the hub plays it in no fight, runs nothing that prices it and closes it only as not met; its fights are read once the yes is
 *   in (`readFights`), and the change that made it is judged again on them. A no is left to
 *   the next change. A `verdict.md` written before the task (an earlier task's) is no verdict of
 *   its own: each task's look is judged in it. A change's look is shown with the one before it, neither said to be the newer (`pair`), and
 *   `better` names the one that shows the motion better: a fault mended in a motion that is still bad is a no, and better.
 * - `probe`: whoever holds it, or the owner, has the hub look at the working tree as it stands,
 *   not committed, and reads it in fights, judging nothing (`probed`): what an authored change does,
 *   seen before it is made. A commit of nothing a look reads (`codeKey`) is not looked at again, and a change
 *   committed exactly as probed is measured by the probe's fight reading where it read one (`lookedAt`). Its look is kept apart from
 *   the looks that stand, in a folder of its own Git does not see (`probeDir`). With settings (`set`), it is the committed code's
 *   look with them set in its skill's research tuning, its trials kept as those settings' and never as the code's. To its cell it
 *   may play more sets of its trials' draws (`sets`), each set beside the same set of what it is set beside, and be set beside
 *   an earlier probe's kept trials in place of its baseline's (`beside`); what it kept says its own totals (`totalsOf`).
 * - `change`: an agent takes it, makes one change, commits it on main and reports
 *   `{ commit, note }` (`changed`). The hub looks again (`measured`, of the `change`) and judges it
 *   (`judge`, `judged`) against the code it changed and against the task's best code (`progress`),
 *   and so to `look`. It reverts nothing: the agent reads the judgement and keeps the change, reverts
 *   it (a commit of its own) or changes it on. What a change does not get past is the gates: a skill
 *   is run through its trial and installed only once its fights show it helps, and closed
 *   only once its finish is met. Its tuning, where it has a search, waits on neither.
 * - `tune` (the recipe's step 4), begun by the owner or whoever holds it on a code looked at
 *   that passes a trial, where the skill has a search (`SEARCHES`,
 *   `research/skills/skill-search.mjs`): the hub runs it to its plateau (`--patience 30`, or
 *   `generations` asked), on its queue, so nothing else of the hub's runs beside it, or until its
 *   readings end it (`STALL`); confirms its best against the record; and where the best is kept,
 *   looks at its settings (`look`). Its verdict, a yes or a no, writes the record (`--write`) and commits it
 *   as a change (`changed` by "search"), measured as any other and carrying that verdict: a look is
 *   read to find what to mend, and its no holds nothing back. A best whose strips are those of the look that stands is judged as that look
 *   was, no looker asked (`carryLook`), and so is any code's look that shows what was already judged (`carryKept`). A search stopped on the page, or by a failure, ends `tuned` `failed`; one cut off
 *   by the hub stopping goes on when the hub is asked to resume (`POST /resume`), never by its starting. A variation with no search has no tune stage, and its
 *   install waits on none.
 * - `run`, by whoever holds it or the owner: its mirror (`MIRROR`), its strongest fighter holding
 *   the skill against itself without it, and its trial (`TRIAL`), the finish on its panel's
 *   strongest fighter alone, and, past its development (its search ended, or with no search its trial met: the recipe's step 5), or at any time for those that price it, each of the recipe's
 *   install runs (`INSTALL`), in its order, on the hub's queue within a budget; what one writes is a
 *   change, measured as any other, and what one prints is its `ran` fact.
 * - `met`: each requirement shown met by the motion as it stands, by pictures or a video taken in the game and kept beside its look
 *   (`POST /tasks/<id>/met { by, requirement, evidence, note }`); one asked for since it opened is added (`POST /tasks/<id>/required`),
 *   and none is ever taken off. The hub keeps what is shown and asks for it again of a changed motion; whether it shows what
 *   it is said to is judged by whoever asked.
 * - `closed` by whoever may act on it,
 *   done (`met`) once its look says yes, every requirement is shown met, it is installed (every install run run, the last ones on the
 *   code it closes on) and its finish met, else not met with why (`note`), what was asked for and is missing said first (`unmet`).
 *
 * A task is the hub's that opened it (`hub`, its machine's name): another's shows here as its
 * record has it and is worked there, and may be closed here. A measurement is of the code (`codeKey`), so the hub's own
 * commits of its record move nothing; nor does a code the task has not read (a pull, another task's
 * change): it is read with the task's next change, or by itself where its holder asks (`POST /tasks/<id>/measure`), which a search or
 * a run waits for. Of 237 such moves measured of themselves, 51 machine hours, 201 were not told apart. Only
 * committed code is measured: the hub refuses while a file is changed and not committed, as a
 * measure begins and as it ends (`unclean`), and measures once the task is read with none. What is in
 * flight (who holds a task, an error, the job running) is this hub's alone; a task's step is worked
 * out from the record, so a hub started again knows where it was, and does nothing until asked.
 */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { dirname, extname, join, relative, resolve } from "node:path";
import { CELL } from "../src/app/hub/facts.ts";
import { barRefusal, strongest } from "../src/app/hub/ratings.ts";
import { accompaniedNow, beyondOf, DEAREST, feetTold, fightsNow, FIRST_RUNS, foretold, judge, pairedTask, readNow, saidOf, skillStep, skillTasks, told } from "../src/app/hub/skill-task.ts";
import { ALONE_FLOOR, hasActor, holdsNetwork, lookCode, lookDir } from "../research/look-gate.mjs";
import { SHAPES } from "../src/evaluation/shapes.ts";
import { isBodyModel } from "../src/core/bodies/models.ts";
import { FALL_CAP } from "../src/evaluation/fall.ts";
import { FEET, feetOver } from "../src/evaluation/feet.ts";
import { notCode, repository } from "./code.mjs";
import { designOf, effectsOf, PLACE, pointOf } from "./design.mjs";
import { FIGHTS, fightReader, inFights, inMoments, momentsReader, pairedOver, subjectsOf } from "./fights.mjs";
import { GAPS } from "./bout.mjs";
import { inFocus } from "./focus.mjs";
import { finish, mirror, mirrorRefusal } from "./finish.mjs";
import { pinRegression, readRegression } from "./regression.mjs";
import { dueOf, NO_HOURS, upOf } from "./clock.mjs";
import { BUDGET_HOURS, entrantOf, FINISH, INSTALL, installOf, instruction, metOf, nextOf, notWinning, ranOf, refereeing, RUNS, STALL, stagesOf, stopOf, stoppedBefore, toInstall, unmetOf, unmetRequirements, unseen } from "./recipe.mjs";
import { ended, errorLine, lastJson, ran } from "./runs.mjs";
import { wholeOf } from "./whole.mjs";

/** This hub's name in the record: its machine's. */
export const HUB = hostname();

/** Where a look begins: what it reads is what this reads, followed file by file. */
const LOOK = "research/look.mjs", RISES = "hub/rises.mjs", ENTANGLED = "hub/entangled.mjs";

/** What a requirement is shown met by: pictures and videos a browser opens. */
const EVIDENCE = Object.freeze([".png", ".jpg", ".jpeg", ".gif", ".webp", ".mp4", ".webm"]);
/** Whether `asked` is what was asked of a skill: a list of sentences, one at least. */
const asRequirements = (asked) => Array.isArray(asked) && asked.length > 0 && asked.every((one) => typeof one === "string" && one.trim());
const REQUIRED = "requirements: what was asked of the skill, in the words of whoever asked, one sentence each and one at least";

/** What a look counts where it could not play: nothing. */
const NOTHING = { trials: 0, passed: 0, down: 0, value: null };

/** A task's curriculum, its levels cheapest first, each a level a probe may go to: its cell, what its look plays and draws; the moments of its fights (`FIRST_RUNS`); its fights (`DEAREST`). */
const LEVELS = Object.freeze([CELL, FIRST_RUNS, DEAREST]);

/** The line a verdict says whether the motion looks right by. */
const LOOKS_LINE = "Looks like the motion:";

/** The fewest and the most sets of its trials' draws a probe plays (`sets`): one is a probe's own, and each is its look played once more. */
const SETS_LEAST = 2, SETS_MOST = 10;

/** The most probes one list asks (`POST /tasks/<id>/probes`), the answered ones kept to be read, and how often one waiting looks again, ms. */
const LIST_MOST = 32, LIST_KEPT = 64, LIST_EVERY = 10_000;

/** What `judge` says of a change against the code it changed, in words. */
const DID = { better: "better than the code it changed", same: "not told apart from the code it changed", worse: "worse than the code it changed" };
/**
 * What a change was told on (`judge`), in words: each level of its cell that told it (`drill`, trial by trial) and each
 * reading of the feet its task is judged on (`feet`, `JudgedOn.feet`) that moved past its error times `beyondOf` them, the
 * way each went: so a change better in its cell and worse in one reading its task names says both, not "worse" alone.
 */
const judgedBy = (drill, feet) => {
  const cell = (drill ?? []).filter((one) => told(one)).map((one) => `${one.level} ${one.moved > 0 ? "better" : "worse"}`);
  const judged = feet ? feet.said.filter((one) => one.name === "falls" || feet.on.includes(one.name)) : [];
  const beyond = feet ? beyondOf(new Set(["falls", ...feet.on]).size) : 2;
  const moved = judged.flatMap((one) => { const way = feetTold(one, beyond); return way ? [`${one.name} ${way > 0 ? "better" : "worse"}`] : []; });
  return cell.length || moved.length ? ` (${[...cell, ...moved].join(", ")})` : "";
};
/** A clock started now: called, the whole seconds since. */
const clock = () => { const from = Date.now(); return () => Math.round((Date.now() - from) / 1000); };
/** What each level of a drill said of a code against the one it is set beside, trial by trial (`drillSaid`), in words: the mean change of a trial's value, its error and over how many trials, and which way where it tells it (`told`); `against`, what it is set beside. */
const byTrial = (drill, against = "its baseline") => !drill?.length ? "" : `; trial by trial against ${against}, ${drill.map((one) => `${one.level} ${one.moved >= 0 ? "+" : ""}${one.moved} ± ${one.se} at ${one.trials}${told(one) ? one.moved > 0 ? ", better" : ", worse" : ""}`).join("; ")}`;
/** The gates of its drill a look's trials fell short of, each with how many (`short`, the look's), in words: a trial fails at the first it misses, and the stop's mends read 8/32 all night while 24 never reached it. */
const shortOf = (m) => m.short ? `; short of ${Object.entries(m.short).map(([gate, n]) => `${gate} ${n}`).join(", ")}` : "";
/** Where a look's feet went over its trials (`feet`, `feetOver`), each reading read, in words. */
const feetOf = (m) => m.feet && Object.values(m.feet).some(Boolean) ? `; feet ${Object.entries(m.feet).filter(([, x]) => x).map(([name, x]) => `${name} ${x.mean}`).join(", ")}` : "";
/** How a change's feet moved from its baseline's (or `against`'s), trial by trial (`feetSaid`), in words, each that told it past `beyond` times its error with which way (`beyondOf` the readings task `task` is judged on). */
const byFeet = (footing, task, against = "its baseline") => {
  const beyond = beyondOf(task.feet ? new Set(["falls", ...task.feet]).size : 1), way = (one) => feetTold(one, beyond);
  return !footing?.length ? "" : `; its feet against ${against}'s, past ${beyond} times its error, ${footing.map((one) => `${one.name} ${one.moved >= 0 ? "+" : ""}${one.moved} ± ${one.se} at ${one.trials}${way(one) ? way(one) > 0 ? ", better" : ", worse" : ""}`).join("; ")}`;
};
/** The settings a probe set (`set`, each by its place), in words; none, nothing. */
const withSet = (set) => set ? `with ${Object.entries(set).map(([place, value]) => `${place} ${JSON.stringify(value)}`).join(", ")} set, ` : "";
/** Where the trials of a probe with `set` are kept, after its code's key: by what it set, whatever order it named them in. */
const setKey = (set) => `-set-${createHash("sha1").update(JSON.stringify(Object.entries(set).sort())).digest("hex").slice(0, 8)}`;
/**
 * Where a probe's trials are kept, after `code`'s key: as its cell's where it is another than its task's, as its rate's where it is another
 * than the game's, and by what it set (`setKey`). With a pattern for `code`, the pattern of every such key (a probe's `beside`).
 */
const drillKey = (code, { cell = null, hz = null, set = null } = {}) => `${cell ? `${cell}-` : ""}${code}${hz === null ? "" : `-${hz}hz`}${set ? setKey(set) : ""}`;
/** Where set `k` of a probe's draws is kept, after its key (`drillKey`): its first set as the probe's own, so one played once is its first. */
const drawKey = (k) => k ? `-draws-${k}` : "";
/**
 * **A kept drill's own totals** (`kept`, what `keepEach` wrote of a look: each trial's feet, the mean of its draws', and how many
 * draws it played, once where it names none): each reading's mean over the trials that read it (`means`), and each count's sum
 * over its plays (`counts`), a count being a reading whole in every play, so whole in every trial once times its draws: `falls`
 * the plays that went down, `stopDown` those of them down in a stop, `unreached` the starts that never came to their pace. Null
 * where it kept no feet. A trial some of whose draws did not count reads no whole number, and its readings are then no counts.
 * With them, where it kept its trials draw by draw (`byDraw`), each trial that went down with the draws it went down in (`downs`):
 * the draw a trace names to read that fall (`trace.draws`).
 */
function totalsOf(kept) {
  const records = Object.values(kept?.feet ?? {}), draws = kept?.draws ?? 1, means = {}, sums = {};
  if (!records.length) return null;
  for (const name of new Set(records.flatMap(Object.keys))) {
    const read = records.map((one) => one[name]).filter((x) => typeof x === "number"), plays = read.map((x) => x * draws);
    if (!read.length) continue;
    means[name] = +(read.reduce((sum, x) => sum + x, 0) / read.length).toFixed(4);
    if (plays.every((x) => Math.abs(x - Math.round(x)) < 1e-6)) sums[name] = Math.round(plays.reduce((sum, x) => sum + x, 0));
  }
  const downs = Object.fromEntries(Object.entries(kept.byDraw ?? {}).filter(([, one]) => one.downDraws.length).map(([trial, one]) => [trial, one.downDraws]));
  return { trials: records.length, plays: records.length * draws, means, counts: sums, ...(Object.keys(downs).length ? { downs } : {}) };
}
/** A drill's counts over its plays (`totalsOf`), those above none, in words. */
const playsSaid = (totals) => { const some = Object.entries(totals?.counts ?? {}).filter(([, n]) => n > 0); return some.length ? `; over its ${totals.plays} plays, ${some.map(([name, n]) => `${name} ${n}`).join(", ")}` : ""; };
/** That nothing is kept of what a reading would be set beside (`unpaired`), in words. */
const unpairedSaid = (r, against) => r.unpaired ? `; nothing kept of ${against}'s there to set it beside` : "";
/**
 * What probe `f` of `task` read, in words: the settings it set, then its counts, its drill's counts over its plays, its trials and feet
 * beside its baseline's (or the probe's it named, `beside`), its moments; or why it failed. Played at sets of its draws (`bySet`), those
 * are over every set, and each set's own follow: its counts, and of its feet the readings its task is judged on.
 */
const probedSaid = (f, task) => {
  const against = f.beside ?? "its baseline", judged = (footing) => (footing ?? []).filter((one) => one.name === "falls" || task.feet?.includes(one.name));
  if (f.failed) return `${withSet(f.set)}failed, ${f.failed}`;
  return withSet(f.set) + (f.bySet ? `over its ${f.bySet.length} sets of draws, ` : "") + counts({ ...f.count, fights: f.fights }) + playsSaid(f.totals) + byTrial(f.drill, against) + byFeet(f.footing ?? [], task, against) + unpairedSaid(f, against) + inMoments(f.moments ?? null)
    + (f.bySet ?? []).map((one, k) => `; set ${k}, ${one.count.passed}/${one.count.trials} passed, ${one.count.down} down, value ${one.count.value}${playsSaid(one.totals)}${byTrial(one.drill, against)}${byFeet(judged(one.footing), task, against)}${unpairedSaid(one, against)}`).join("");
};
/** The counts of a probe's looks at each set of its draws as one's: their trials, those passed and down, summed, their mean value, the gates they fell short of, and the feet of every trial among them (`records`, `feetOver`). */
const countOver = (some, records) => {
  const sum = (of) => some.reduce((all, one) => all + of(one), 0), trials = sum((one) => one.trials), short = {};
  for (const one of some) for (const [gate, n] of Object.entries(one.short ?? {})) short[gate] = (short[gate] ?? 0) + n;
  return { trials, passed: sum((one) => one.passed), down: sum((one) => one.down), value: trials ? +(sum((one) => (one.value ?? 0) * one.trials) / trials).toFixed(4) : null,
    ...(Object.keys(short).length ? { short } : {}), ...(records.length ? { feet: feetOver(records) } : {}) };
};
/** A look's counts in words. */
const counts = (m) => m.failed ? "its look failed" : `${m.passed}/${m.trials} passed, ${m.down} down, value ${m.value}${shortOf(m)}${feetOf(m)}${m.actor ? `; with its actor, ${m.actor.passed}/${m.actor.trials} passed, ${m.actor.down} down, value ${m.actor.value}` : ""}${inFights(m.fights)}`;

/**
 * **Who holds each task, kept across the hub's restarts** in `file`: an agent's hold is written as
 * it is taken and let go, so a hub started again knows who was working what (a restart dropped one,
 * and its holder's next report was refused "take it first"). The hub's own holds, a job running,
 * end with the process that ran it and are not kept.
 */
function keptHolds(file) {
  let kept = {};
  try { kept = JSON.parse(readFileSync(file, "utf8")); } catch { /* none kept yet */ }
  const held = new Map(Object.entries(kept));
  const save = () => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(Object.fromEntries([...held].filter(([, one]) => one.by !== "hub")))); };
  return { get: (id) => held.get(id), set: (id, one) => { held.set(id, one); save(); }, delete: (id) => { const had = held.delete(id); if (had) save(); return had; } };
}

/**
 * **The probes asked and not yet ended, kept across the hub's restarts** in `file`, each by its job's
 * key with what it was asked: written as one is queued and as it ends, so a hub asked to resume (`resume`) asks
 * each again (a restart dropped every queued probe, and each worker posted its own again by hand).
 */
function keptProbes(file) {
  let kept = {};
  try { kept = JSON.parse(readFileSync(file, "utf8")); } catch { /* none kept yet */ }
  const asked = new Map(Object.entries(kept));
  const save = () => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(Object.fromEntries(asked))); };
  return { add: (key, one) => { asked.set(key, one); save(); }, delete: (key) => { if (asked.delete(key)) save(); }, entries: () => [...asked.entries()], };
}

/**
 * **Whether the list of probes is paused, kept across the hub's restarts** in `file`: by whom and since
 * when, written as it is paused and removed as it is played on (`pauseList`, `resumeList`); null, it plays.
 */
function keptPause(file) {
  let kept = null;
  try { kept = JSON.parse(readFileSync(file, "utf8")); } catch { /* not paused */ }
  const save = () => { if (kept === null) return void rmSync(file, { force: true }); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(kept)); };
  return { get: () => kept, set: (one) => { kept = one; save(); } };
}

/**
 * The skill workflow over the repository at `root`: the record read by `facts` and added to by
 * `record`, committed by `commitRecord`; its looks run one at a time on the hub's queue (`run`).
 * Its look (`look`: `npm run look`'s, by default), the scripts it runs (`node`: a child Node
 * process in `root`), what a module of the code exports (`exported`), a fighter played in the
 * ratings (`fight`), its bouts against one other kept by its asker alone (`spar`), a fight reading (`fights`) and its moments played by themselves (`moments`) are given in place
 * of the real ones by its test, which plays neither; and how a probe waiting in a list waits (`wait`).
 */
export function skillWorkflow({ root, facts, boutsOf, record, commitRecord, run, now, look = null, node = null, exported = null, fight = null, spar = null, fights = null, moments = null,
  wait = (ms) => new Promise((done) => setTimeout(done, ms)) }) {
  const repo = repository(root, [LOOK, ...FIGHTS]), { codeKey } = repo;
  const risingCode = repository(root, [RISES]), contactCode = repository(root, [ENTANGLED, RISES]);
  const store = { facts, boutsOf }, played = repository(root, ["hub/play.mjs"]);
  node ??= (args, cwd = root) => spawn(process.execPath, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
  const ranNode = (args, cwd = root) => ran(args, () => node(args, cwd));
  exported ??= repo.exported;
  look ??= lookOnce;
  moments ??= momentsReader({ facts, ranNode });

  /** What is in flight here: who holds each task (an agent, or the hub at work), what last stopped its measure, its measure queued, the jobs queued (each its `kind id`, by what it was asked) and the kind running, each search's process and who asked it stopped. */
  const probesAsked = keptProbes(join(root, ".tmp/hub/probes.json"));
  const holders = keptHolds(join(root, ".tmp/hub/holds.json")), errors = new Map(), waiting = new Set(), queued = new Set(), jobs = new Map(), running = new Map(), searching = new Map(), stopping = new Map();
  /** Each task's measure under way: what of it plays (`on`: its look, its fights), since when and of which commit, so none reads a measure for a task waiting on no one. */
  const underway = new Map();
  /**
   * Each job running, by its key, since when; what the last job of each key that threw said, until whoever waits on it reads it (`listed`);
   * and each job queued, what withdraws it while it waits (`scheduler`).
   */
  const began = new Map(), stopped = new Map(), withdrawals = new Map();
  const stateOf = (id) => skillTasks(facts()).find((s) => s.task.task === id) ?? null;
  const mine = (s) => s.task.hub === HUB;
  /** What a change, a probe or a search of a stopped task is refused with. */
  const atStop = (s) => `it stopped: ${stopOf(s).why}. Close it with what was learnt; a new task takes it over`;
  /** The tasks asked to be measured again on the code as it stands (`POST /tasks/<id>/measure`), until they are. */
  const again = new Set();
  /** Where `s` is. */
  const stepOf = (s) => again.has(s.task.task) ? "measure" : skillStep(s);
  /** Whether the code checked out is not the code `s` was last measured on: another task's change landed, or a pull. */
  const moved = (s, code = codeKey()) => !!s.baseline && s.baseline.code !== code;
  /** What a search or a run of `s` is refused with then: each decides on what its measure said. */
  const measureFirst = (s) => refuse(409, `main's code has moved since ${s.baseline.commit.slice(0, 9)}, which it was measured on: POST /tasks/${s.task.task}/measure { "by" } first`);
  /** `SEARCHES` at `code` (`research/skills/skill-search.mjs`): each search by its name, what of it is data. */
  const searchesAt = (code = codeKey()) => exported("research/skills/skill-search.mjs", "SEARCHES", code);
  /**
   * The searches of `variation` at `code`, by `SEARCHES`' names for them, in the order they are run: its own or, where it has
   * none, its skill's, then each named under it (`<variation>/<which>`).
   */
  const searchesOf = (variation, code = codeKey()) => {
    const named = Object.keys(searchesAt(code)), own = [variation, variation.split("/")[0]].find((name) => named.includes(name));
    return [...(own ? [own] : []), ...named.filter((name) => name.startsWith(`${variation}/`))];
  };
  /** The search of `variation` at `code` a tune runs where none is named: its first, or null where it has none. */
  const searchOf = (variation, code = codeKey()) => searchesOf(variation, code)[0] ?? null;
  /** Do `work` with the hub holding task `id`, let go when the last of its works ends (a probe may run beside its own task's measure or search). */
  const hubWorks = new Map();
  const asHub = async (id, work) => {
    hubWorks.set(id, (hubWorks.get(id) ?? 0) + 1);
    if (holders.get(id)?.by !== "hub") holders.set(id, { by: "hub", since: now() });
    try { return await work(); } finally {
      const left = hubWorks.get(id) - 1;
      if (left > 0) hubWorks.set(id, left); else { hubWorks.delete(id); holders.delete(id); }
    }
  };
  /** The kind of job task `id` has running, one other than a probe where it has one (a measure runs as no kind): null where none. */
  /** Whether a job `kind id` is queued, however asked. */
  const queuedJob = (label) => [...jobs.values()].includes(label);
  const doingOf = (id) => { const kinds = running.get(id) ?? []; return kinds.find((kind) => kind !== "probe") ?? kinds[0] ?? null; };

  /** Measure task `id` on the hub's queue, once however often asked. */
  function queue(id) {
    if (queued.has(id)) return;
    queued.add(id);
    run(() => measure(id), id);
  }
  /**
   * Run `job` for task `id` on the hub's queue, once however often asked the same (`kind`: a search, a write, a probe, a run; `asked`, what
   * tells one such job from another), as the kind running while it runs. A worker's three probes of three trees, posted while the first
   * waited, were each answered taken, and the second and third never ran. Its key, by which it is found while it waits (`jobs`), as it runs (`began`) and where it threw (`stopped`).
   */
  function queueJob(id, kind, job, { asked = "", kept = null } = {}) {
    const key = `${kind} ${id} ${asked}`;
    if (jobs.has(key)) return key;
    jobs.set(key, `${kind} ${id}`);
    if (kept) probesAsked.add(key, { id, ...kept });
    // A probe plays a worker's tree into a folder of its own and judges nothing, so it runs beside its own task's measure or search: the run's worker waited an hour behind its measure's fights for each probe.
    withdrawals.set(key, run(async () => {
      jobs.delete(key);
      withdrawals.delete(key);
      running.set(id, [...(running.get(id) ?? []), kind]);
      began.set(key, now());
      stopped.delete(key);
      // A task closed while its job waited begins nothing.
      try { if (!stateOf(id)?.closed) await job(id); } catch (error) { stopped.set(key, String(error.message ?? error)); throw error; } finally {
        began.delete(key);
        if (kept) probesAsked.delete(key);
        // One of its kind ends: the others of the same kind still run.
        const left = [...(running.get(id) ?? [])];
        left.splice(left.indexOf(kind), 1);
        if (left.length) running.set(id, left); else running.delete(id);
      }
    }, kind === "probe" ? `${id} probe` : id, kind === "probe" ? "probes" : "jobs"));
    return key;
  }

  /** Probe task `id` as asked (`asked`: what `probe` takes, each given or null, its tree a path) on the hub's queue, kept until it ends so a hub asked to resume asks it again (`keptProbes`): its job's key (`queueJob`). */
  /** The probes asked by a task's own route and not ended (`keptProbes`): each task, who asked, what, and whether it plays or waits. */
  const askedShown = () => probesAsked.entries().map(([key, { id, by, ...asked }]) => ({ task: id, by, asked, key,
    state: began.has(key) ? "playing" : "waiting", ...(began.has(key) ? { since: began.get(key) } : {}) }));

  const probeQueued = (id, by, asked) => queueJob(id, "probe", (task) => probe(task, by, asked),
    { asked: JSON.stringify([by, asked]), kept: { by, ...asked, tree: asked.tree === null ? null : relative(root, asked.tree).replaceAll("\\", "/") } });

  /**
   * **A verdict written as `look`'s `verdict.md`** (`LOOKS_LINE`): its title, whether it looks like the motion, what its frames show, and who said
   * so, with what was counted; never committed, the hub's record holding the verdict as a fact.
   */
  const writeVerdict = (s, look, title, { by, looks, note, fails = [], besides, counted }) => {
    const file = `${look}/verdict.md`;
    writeFileSync(join(root, file), [`# ${s.task.body}'s ${s.task.variation} at ${title}`, "", `${LOOKS_LINE} ${looks ? "yes" : "no"}`, "",
      ...fails.map((one) => `Asked for and not there: ${one}`), note.trim(), ...(besides ? ["", `Besides, holding nothing back: ${besides}`] : []), "", `By ${by}, through the hub's task ${s.task.task} (counted: ${counts(counted)}).`].join("\n") + "\n");
  };
  /** A look's id: its folder's last part. */
  const idOf = (look) => look.split("/").at(-1);
  /** The strips of a look kept (`research/looks/...`), by name. */
  const stripsOf = (look) => {
    const file = join(root, look, "look.json");
    return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).strips.map((s) => s.strip) : [];
  };
  /**
   * What each strip of a look kept is a trial of, in words: what its trial asked (its drill and its
   * case's terms, its seed aside), how it came out, and how many of the look's trials came out so.
   * A look draws the first trial of each way one came out, so each failure is seen
   * (`research/look.mjs`), and unsaid that reads as how the skill goes: the head punch landed 28
   * of 32, its four strips were one of those and three of the 4 that did not, and one looker said
   * yes and the next no to the same frames. And unsaid what a trial asked, a turn was judged as a
   * walk.
   */
  const showsOf = (look) => {
    const file = join(root, look, "look.json");
    if (!existsSync(file)) return [];
    const { strips, outcomes = {}, trials } = JSON.parse(readFileSync(file, "utf8"));
    const term = (v) => typeof v === "number" ? +v.toFixed(3) : v;
    const asked = (s) => !s.condition ? "" : ` of ${s.drill} asking ${Object.entries(s.condition).filter(([k, v]) => k !== "seed" && (typeof v !== "object" || v === null)).map(([k, v]) => `${k} ${term(v)}`).join(", ")}`;
    // Which of its frames are its travel, where its frames say (a gait's: `look.mjs`): balance walk's strip drew 9 of its 14 frames standing before and after its walk, read by its looker as the walk.
    const travel = (s) => { const at = (s.frames ?? []).flatMap((f, k) => f.stage?.endsWith(":travelling") ? [k + 1] : []); return at.length ? `; its frames ${at.join(", ")} of ${s.frames.length} told to travel, the others told to stand or down` : ""; };
    // Through what span of its trial, where a strip is drawn through one (`Strips.spans`, a fall): a dash's start and its stop.
    const span = (s) => !s.span ? "" : s.span.from === "fall" ? ", its last moments before it went down" : s.span.from === "start" ? `, the ${s.span.seconds} s from its order to travel` : `, the ${s.span.seconds} s from its order to stop`;
    return strips.map((s) => `${s.strip}: a trial${asked(s)}${span(s)} that came out "${s.outcome}", as ${outcomes[s.outcome] ?? "?"} of its ${trials} did${travel(s)}`);
  };
  /** A look's shape (`shape` in its look.json, `research/shapes.mjs`): each reading a person's motion has, its value and whether it is within a person's. Null where it reads none. */
  const shapeOf = (look) => {
    const file = join(root, look ?? "", "look.json");
    return look && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).shape ?? null : null;
  };
  /** How far a search has gone: its generations played and its best's score, from its file. */
  const progressOf = (out) => {
    const file = join(root, out);
    if (!existsSync(file)) return null;
    const read = JSON.parse(readFileSync(file, "utf8"));
    return { generations: read.log?.length ?? 0, best: read.best?.score ?? null, seconds: read.seconds ?? 0 };
  };

  /**
   * The task's best code where its agent is told to go back to it: another than the code as it stands, read against the panel the task has now, and not behind
   * it in fights (`fights`, the standing code's reading). A best that reads behind the code as it stands there
   * is nothing to go back to.
   */
  // And a best whose skill is the code's as it stands (the same look: its code and records) is nothing to go back to: what moved since is another's, on the one tree they share.
  // With a trade (`Trade`) a code is asked only to fight no worse than its cost, its progress the motion's (its look, its shape, its carriage): fights within it, or not read, pick no best to go back to (strides was asked to undo its lift and its steady gate for -0.0031 ± 0.0028).
  /** Why task state `s`'s authored motion is not yet tuned, null where it may be: it passes a trial, a fresh look of the code as it stands says it is recognisably the motion however rough, and its shape is within a person's where its look reads one (`shape`, look.json). A motion broken at its root is mended by hand, never searched. */
  const unreadyToTune = (s) => {
    if (!s.baseline) return "its code is not measured";
    if (s.baseline.passed < 1) return "it passes none of its trials: one that succeeds on none is not tuned";
    const said = s.facts.findLast((f) => f.type === "verdict" && f.look === s.baseline.look);
    if (!said || !(said.looks || said.motion)) return `${said ? "its last look said it is not recognisably the motion" : "no look of the code as it stands has been judged"}: a search and a learned actor wait until a fresh looker says that, however rough, it is the motion (its verdict's "motion"). Mend the authored motion by hand until then`;
    const shape = shapeOf(s.baseline.look);
    if (s.task.cell in SHAPES && shape === null) return `its look reads no shape of its ${s.task.cell} (one looked before shapes were read): it is looked again as its code changes. Mend the authored motion by hand until its shape is a person's`;
    const shaped = (shape ?? []).filter((one) => !one.met);
    if (shaped.length) return `its shape is not yet a person's: ${shaped.map((one) => `${one.name} ${one.value} where a person's is ${one.within.join(" to ")}`).join("; ")}. Mend the authored motion by hand until it is`;
    // A skill that runs a learned actor is searched over its actor, which waits on its authored part alone passing half its drill (`requireLook`): its-way's tune opened at 5 of 32 and its search refused at once.
    const { passed, trials } = s.baseline;
    return hasActor(s.task.body, s.task.variation) && passed < ALONE_FLOOR.value * trials
      ? `authored work first: ${passed} of ${trials} pass its drill alone, its actor off, and a search over its actor waits until half do (the skill recipe's training gate). Author its code toward its drill's passes, each trial's "short" in its look saying which of its drill's gates it fell short of` : null;
  };

  /**
   * Whether task state `s`'s motion has once been ready to tune: a looker said a look of it is the
   * motion, of a code that passed a trial, its shape within a person's where its cell reads one; or
   * it has been tuned (a search run). Its fights are read at every measure from then on, once its look says yes. A run
   * alone is not that: the balance walk's strides ran its trial before the gate was, and its
   * measures read an hour of fights on a motion no looker had passed.
   */
  const developed = (s) => s.facts.some((f) => f.type === "tuned") || s.facts.some((v) => {
    if (v.type !== "verdict" || !(v.looks || v.motion)) return false;
    const measured = s.facts.find((f) => f.type === "measured" && f.look === v.look), shape = measured ? shapeOf(v.look) : null;
    return !!measured && measured.passed >= 1 && !(s.task.cell in SHAPES && shape === null) && !(shape ?? []).some((one) => !one.met);
  });
  /** Why the fights of task state `s` are not read on the main tree's code, or null: no look says yes to its motion as it stands (`unseen`), or it was never ready to tune. */
  const unfought = (s) => unseen(s, root) ?? (developed(s) ? null : unreadyToTune(s));
  /**
   * Read task state `s`'s fights where they waited on its motion and wait no more (`unfought`): a
   * probe of the code as it stands, by the hub, with the main tree its baseline's code.
   */
  const readFights = (s) => {
    if (pairedTask(s.task)) return;
    const id = s.task.task;
    if (!mine(s) || s.closed || !s.baseline || unfought(s) || fightsOn(s) || queuedJob(`probe ${id}`) || running.has(id) || stepOf(s) === "measure" || repo.worktreeKey() !== s.baseline.code) return;
    queueJob(id, "probe", (task) => probe(task, "hub"));
  };

  /** Task `id` as it stands after a verdict, its fights read where the verdict let them be (`readFights`). */
  const answered = (id) => { readFights(stateOf(id)); return answer(200, shown(stateOf(id))); };

  const backTo = (s, fights, lost) => s.task.trade !== undefined && !(fights && !fights.failed && lost) ? null : s.best && s.best.code !== s.baseline?.code && s.best.look !== s.baseline?.look && readNow(s, s.best.at) && accompaniedNow(s, s.best.at) && !(fights?.gap > s.best.fights?.gap) ? s.best : null;

  /** Task state `s` as the hub shows it on `code`: its step, who holds it, its input, facts, look, its code's fight reading (`fightsOn`, the one its gate decides on), how each cheaper reading of its changes foretold their fights (`foretold`) and stages. */
  const shown = (s, code = codeKey()) => {
    const { task: id, body, variation, cell, hub, maxUntouched } = s.task, offered = s.candidate, looked = offered?.look ?? s.baseline?.look ?? null, step = stepOf(s), fights = fightsOn(s), whole = wholeOf(facts(), s, codeKey), lost = notWinning(fights, s.task.trade, whole);
    const held = s.closed ? null : unseen(s, root), unmet = unmetRequirements(s);
    const pair = step === "look" ? pairOf(s).map((look) => ({ look: idOf(look), strips: stripsOf(look).map((strip) => `${look}/${strip}`), shows: showsOf(look) })) : [];
    const { regression, rising } = s.task, search = s.closed || pairedTask(s.task) ? null : searchOf(variation, code);
    const paired = rising ? `POST /tasks/${id}/rises for paired training falls. After an independent look says yes to the motion, confirm on committed code with { by, confirm: true }. GET /tasks/${id}/rises for both readings.` : regression && `Take and report a fix as usual. After a look says yes to the motion, POST /lapses for ${regression.fighter} against ${regression.against} at ${regression.starts} starts on clean main. GET /tasks/${id}/regression for the paired result before close.`;
    const stages = stagesOf(s, step, code, { doing: doingOf(id), queued: (kind) => queuedJob(`${kind} ${id}`), winning: !lost, seen: !held, search });
    const measuring = underway.get(id) ?? null, stopped = stopOf(s), before = s.task.follows ? stateOf(s.task.follows) : null;
    // What it is measuring and since when, in words: read until now from `measuring.on` by whoever knew to.
    const measuringSaid = measuring ? `the hub is measuring ${measuring.commit.slice(0, 9)}, its ${measuring.on}, since ${measuring.since}` : null;
    return { id, workflow: "skill", step, holder: holders.get(id) ?? null, mine: mine(s), error: errors.get(id) ?? null, measuring, measuringSaid,
      next: mine(s) ? nextOf(id, step, stages, { pair: pair.map(({ look }) => look), paired, holder: holders.get(id) ?? null, measuring, lost, error: errors.get(id) ?? null, probing: !!running.get(id)?.includes("probe") || queuedJob(`probe ${id}`), best: backTo(s, fights, lost), held, requirements: s.requirements, unmet, unready: unreadyToTune(s), stopped: stopped?.why, moved: moved(s, code) ? s.baseline.commit : null, asked: queued.has(id) || holders.get(id)?.by === "hub" }) : { who: "none", say: `it is ${s.task.hub}'s: worked there`, call: null },
      input: { regression, rising, instruction: paired ?? instruction(id, { requirements: s.requirements, bar: s.task.bar, maxUntouched, feet: s.task.feet, search, runs: installOf(s) }), body, variation, cell, hub, due: s.task.due ?? null, worth: s.task.worth ?? null, cause: s.task.cause ?? null, curriculum: paired ? [CELL] : LEVELS, panel: s.task.panel ?? null, bar: s.task.bar ?? null, maxUntouched, feet: s.task.feet ?? null, trade: s.task.trade ?? null, with: s.task.with ?? [], search, searches: s.closed || paired ? [] : searchesOf(variation, code) },
      // What is not there yet comes first.
      requirements: s.requirements.map((one) => ({ requirement: one, met: metOf(s, one) })).sort((a, b) => !!a.met - !!b.met), held,
      stopped, follows: before && { task: before.task.task, cause: before.task.cause ?? null, ...stopOf(before) },
      facts: s.facts, baseline: s.baseline, fights: fights ?? null, whole, foretold: foretold(s.changes.map(({ before, after }) => saidOf(before, after))), candidate: offered, tuning: s.tuning ? { ...s.tuning, progress: progressOf(s.tuning.out) } : null,
      looked, strips: looked ? stripsOf(looked).map((strip) => `${looked}/${strip}`) : [], shows: looked ? showsOf(looked) : [],
      pair, stages };
  };

  /**
   * Each trial's value a look kept on its cell (`each` in `look.json` or `actor.json`), every one
   * named, and turned so that higher is better (`better`). Null where the look kept none (one
   * played before they were kept).
   */
  const eachOf = (read) => {
    const turned = (each) => Object.fromEntries(Object.entries(each).map(([name, value]) => [name, read.better === "lower" ? -value : value]));
    const cell = Object.fromEntries(Object.entries(read.rungs ?? {}).flatMap(([protocol, rung]) => Object.entries(turned(rung.each ?? {})).map(([name, value]) => [`${protocol} ${name}`, value])));
    // And where its actor's feet went in each (`feet` by its name in each rung), set beside another code's by `feetSaid`; and how many times it played each (`draws`, where more than once), by which its counts are summed (`totalsOf`).
    const named = (of) => Object.fromEntries(Object.entries(read.rungs ?? {}).flatMap(([protocol, rung]) => Object.entries(rung[of] ?? {}).map(([name, one]) => [`${protocol} ${name}`, one])));
    // And draw by draw (`byDraw` by its name in each rung): the draws of each it went down in (`downDraws`) and its counts in each draw, a mean over its draws naming none.
    const feet = named("feet"), byDraw = named("byDraw");
    return Object.keys(cell).length || Object.keys(feet).length ? { [CELL]: cell, ...(Object.keys(feet).length ? { feet } : {}), ...(Object.keys(byDraw).length ? { byDraw } : {}), ...(read.draws ? { draws: read.draws } : {}) } : null;
  };

  /** What a look kept (`look.json`, or `actor.json`: the same trials with the skill's learned actor) counts: its trials, those passed and down, and their mean value, with what they traded and how their blows met the mark. */
  const countOf = (read) => {
    const valued = Object.values(read.rungs).filter((r) => r.value !== null);
    // The mean value a trial: each rung's mean, weighed by its trials.
    const value = valued.length ? +(valued.reduce((sum, r) => sum + r.value * r.trials, 0) / valued.reduce((sum, r) => sum + r.trials, 0)).toFixed(4) : null;
    // What each outcome's trials traded and how their blows met the mark, where the look says: kept in the fact, which is of its code, as the look's folder is not (a measure of code outside the skill's own plays into the folder of the look before it).
    const blows = ({ trades, hits }) => ({ ...(trades ? { trades } : {}), ...(hits ? { hits } : {}) });
    return { trials: read.trials, passed: read.passed, down: read.down, value, ...(read.short ? { short: read.short } : {}), ...blows(read), ...(read.feet ? { feet: read.feet } : {}) };
  };

  /**
   * Look at `body`'s `variation` on its `cell` as the code stands: where it is kept (`into`, where it is not the skill's own look folder, `home`) and its counts, or why it failed.
   * With them, each of its cell's trials' value (`each`, `eachOf`), of the skill as it fights.
   * A skill that runs a learned actor is looked at with its actor off, what its authored part does
   * (`research/look.mjs`), and that is what is counted and judged; the same trials are then played
   * with its actor and counted beside them (`actor`), what it does as it fights. The head punch's
   * record given a network probed the same to the digit as without one, the network never run.
   * Played with `tuning` (a search's settings, a probe's `set`) where given, from the worktree `tree`, tracing the
   * trials `trace` names, with its actor (`withActor`) where it has one, and with its bodies having
   * `beside` it (the task's `with`) and holding `loadout` (the task's), empty hands where none is given, and at set `drawSet` of its trials' draws (the look's `--draw-set`; a probe's `sets`).
   */
  async function lookOnce(body, variation, cell, { tuning = null, into = null, tree = root, trace = null, withActor = true, beside = [], hz = null, drawSet = 0, play = ranNode, loadout = null } = {}) {
    const file = tuning === null ? null : join(root, ".tmp", "hub", `look-${Date.now()}.json`);
    if (file) { mkdirSync(join(root, ".tmp", "hub"), { recursive: true }); writeFileSync(file, JSON.stringify(tuning)); }
    const args = ["research/look.mjs", body, variation, "--cell", cell, ...(file ? ["--tuning", file] : []), ...(into ? ["--dir", join(root, into)] : []), ...(trace ? ["--trace", trace] : []), ...(beside.length ? ["--with", beside.join(",")] : []), ...(loadout ? ["--loadout", loadout.join(",")] : []),
      ...(hz === null ? [] : ["--hz", String(hz)]), ...(drawSet ? ["--draw-set", String(drawSet)] : [])];
    const ran = await play(args, tree);
    if (ran.exit !== 0) return { failed: errorLine(ran) };
    const code = lookCode(variation, { tuning, hz: hz ?? undefined, beside, root: tree }), home = lookDir(body, variation, code), dir = into ? join(root, into) : home, kept = join(dir, "look.json"), acted = join(dir, "actor.json");
    const where = { look: relative(root, dir).replaceAll("\\", "/"), home: relative(root, home).replaceAll("\\", "/") };
    if (!existsSync(kept)) return { failed: `no look.json in ${relative(root, dir)}` };
    const read = JSON.parse(readFileSync(kept, "utf8")), count = countOf(read);
    if (!withActor || !(tuning === null ? hasActor(body, variation) : holdsNetwork(tuning))) return { ...where, code, count, each: eachOf(read) };
    const steered = await play([...args, "--actor"], tree);
    if (steered.exit !== 0) return { failed: `with its actor, ${errorLine(steered)}` };
    if (!existsSync(acted)) return { failed: `no actor.json in ${relative(root, dir)}` };
    // Its trials' values are of the skill as it fights, with its actor.
    const steeredRead = JSON.parse(readFileSync(acted, "utf8"));
    return { ...where, code, count: { ...count, actor: countOf(steeredRead) }, each: eachOf(steeredRead) };
  }

  /**
   * What task state `s` already read of `code`, not read again: its last measure's of that code
   * (its baseline's where a change moved nothing a look reads; an earlier one's where a change is
   * reverted to it, so a try that read worse costs its own measure and not a second to take it
   * out), or the fight reading of a probe of the working tree since committed whole (`probed`);
   * where it came from in `from`. Null where nothing was. Its look and counts come with it only
   * where its folder still holds that code's play: a folder is named by the skill's own code
   * (`lookCode`), so a measure of code outside it plays into the folder of the look before it,
   * and the head punch's standing look held a later play's counts, read as the code's that stood.
   * A probe's look is of a tree not committed and is kept apart (`probeDir`), so it is no look to
   * stand. Its fight reading comes where it read something: one that failed is read again (a
   * probe's, of a tree not committed, was taken as its commit's measure, and the change judged on
   * its drill alone).
   */
  function lookedAt(s, code) {
    const current = (f, at) => f && !f.failed && fightsNow(f) && readNow(s, at) ? f : undefined;
    // The code whose play a look's folder holds: that of the last fact that played into it.
    const holds = (look) => s.facts.findLast((f) => (f.type === "measured" || f.type === "probed") && !f.failed && f.look === look)?.code;
    const measure = s.facts.findLast((f) => f.type === "measured" && f.code === code && f.look);
    let measured = null;
    if (measure) {
      // What it moved from the code it changed then (`against`) is not this change's.
      const { trials, passed, down, value, short, feet, fights: { against: _, ...fought } = {} } = measure;
      const stands = existsSync(join(root, measure.look, "look.json")) && holds(measure.look) === code && accompaniedNow(s, measure.at);
      measured = { ...(stands ? { look: measure.look, count: { trials, passed, down, value, ...(short ? { short } : {}), ...(feet ? { feet } : {}) } } : {}), fights: current(fought, measure.at),
        from: measure.at === s.baseline?.at ? "its baseline: nothing a look reads moved" : `its measure at ${measure.at}: this code was measured then` };
    }
    const probe = s.facts.findLast((f) => f.type === "probed" && f.code === code && !f.failed), fought = current(probe?.fights, probe?.at);
    // A measure whose fights waited on its motion, read since by a probe of its code (`readFights`): that probe's.
    if (measure) return { ...measured, ...(measured.fights ? {} : fought ? { fights: fought } : {}) };
    return fought ? { fights: fought, from: `its fights, its probe's at ${probe.at}` } : null;
  }
  /** Where a probe of task `id` on `code` keeps its look: beside its runs, a folder of its own, so no look that stands is played over and Git sees none of it. */
  const probeDir = (id, code) => `.tmp/hub/${id}/probe-${code}`;
  /** Where a measure of task `id` on `code` plays its look, until its fact is recorded (`keptLook`). */
  const measureDir = (id, code) => `.tmp/hub/${id}/measure-${code}`;
  /**
   * The look a measure played apart (`measureDir`) moved into its own folder (`home`) as its fact is
   * recorded, the folder's verdict kept: its place, where the fact says it is. A measure ended before
   * its fact leaves the look kept as it was: the skeleton walk's, committed, held a later code's play
   * that its measure, ended by a commit before its fights, never recorded.
   */
  const keptLook = (looked) => {
    if (!looked.home || looked.look === looked.home) return looked.look;
    const from = join(root, looked.look), to = join(root, looked.home);
    mkdirSync(to, { recursive: true });
    for (const name of readdirSync(from)) if (name !== "verdict.md" || !existsSync(join(to, name))) writeFileSync(join(to, name), readFileSync(join(from, name)));
    rmSync(from, { recursive: true, force: true });
    return looked.home;
  };

  /**
   * Task state `s`'s fight reading of the code it stands on: the latest current one, its measure's or
   * a probe's of a working tree whose code is that code (one read again where its measure's failed).
   */
  function fightsOn(s) {
    if (pairedTask(s.task)) return;
    const readings = [s.baseline, ...s.facts.filter((f) => f.type === "probed" && !f.failed && f.code === s.baseline?.code)];
    return readings.filter((f) => f?.fights && readNow(s, f.at) && (f.fights.failed || fightsNow(f.fights))).sort((a, b) => a.at.localeCompare(b.at)).at(-1)?.fights ?? (s.baseline?.fights?.waits ? undefined : s.baseline?.fights);
  }

  /** Where the fight reading of task `id` on `code` keeps each state's value: beside its runs. */
  const fightsFile = (id, code) => `.tmp/hub/${id}/fights-${code}.json`;
  /** Each state's value of a measured fact's fight reading, where it is kept on this machine. */
  const statesOf = (m) => { const file = m?.fights?.read || m?.fights?.waits ? join(root, fightsFile(m.task, m.code)) : null; return file && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null; };
  /** `task`'s fight reading on `code` (`fights`): its summary, each state's value kept apart (`fightsFile`), each first run's over its own windows as a level of its drill (`FIRST_RUNS`, `keepEach`), and over the windows of the reading on game `beside` (its baseline's) where one is given (`keepBeside`). */
  async function fightsAt(task, code, beside, play = ranNode) {
    const read = await (fights ?? fightReader({ facts, ranNode: play }))(task, beside);
    if (read.failed) return read;
    const { states, firstRuns, besideRuns, ...summary } = read;
    mkdirSync(join(root, ".tmp", "hub", task.task), { recursive: true });
    writeFileSync(join(root, fightsFile(task.task, code)), JSON.stringify(states));
    if (Object.keys(firstRuns ?? {}).length) keepEach(task.task, code, { [FIRST_RUNS]: firstRuns });
    if (beside) keepBeside(task.task, code, beside, besideRuns ?? {});
    return summary;
  }

  /**
   * The moments of `task`'s fights played by themselves on `code` (`moments`), those the fight
   * reading `of` read (its baseline's): each fork's value over that reading's windows kept as a
   * fight reading beside it keeps its own (`keepBeside`), how many were played, read and come
   * to by the baseline's own picks, and where the runs begun at the baseline's moment landed.
   * Given a `design` (its settings, each `[path, low, high]`; `hub/design.mjs`), each moment is
   * played under one of its points and nothing is kept as the code's (the playing itself is,
   * each moment's point, value and nearest pass, in the file its reading names, with the order
   * its points were drawn in, `draw`): what each setting's high is worth over its low, read from
   * every moment's value beside the baseline's own (`was`, its first runs by name), is its
   * reading's `design`. A design played before on this code, the same settings at the same
   * values over the same game's moments, is read with it as one (`playedOf`): each playing
   * draws its points anew, so a design asked again halves what its settings' errors were by its
   * fourth playing.
   */
  async function momentsAt(task, code, of, design = null, was = null) {
    const dir = join(root, ".tmp", "hub", task.task), stamp = Date.now(), before = design ? playedOf(dir, code, of.game, design) : [];
    const made = design && designOf(design, stamp), file = made && join(dir, `points-${stamp}.json`), kept = `.tmp/hub/${task.task}/design-${stamp}.json`;
    if (made) { mkdirSync(dir, { recursive: true }); writeFileSync(file, JSON.stringify(made.points)); }
    const read = await moments(task, of, file);
    if (file) rmSync(file, { force: true });
    if (read.failed) return read;
    const { firstRuns, points, passes, ...summary } = read;
    if (!made) { keepBeside(task.task, code, of.game, firstRuns, passes); return summary; }
    const said = effectsOf([...before, { sides: made.sides, assigned: points ?? {}, values: firstRuns }], was ?? {});
    writeFileSync(join(root, kept), JSON.stringify({ code, game: of.game, dims: design, draw: stamp, points: points ?? {}, firstRuns, passes }));
    return said ? { ...summary, design: { dims: design, ...said, kept } } : { failed: "its design's moments are too few to read its settings from" };
  }
  /** The playings kept in `dir` of the design `dims` on `code` over `game`'s moments (`momentsAt`'s files), each as `effectsOf` reads one: its points in the order it drew them (`draw`; none kept, the order made). */
  const playedOf = (dir, code, game, dims) => !existsSync(dir) ? [] : readdirSync(dir).filter((name) => /^design-[0-9]+[.]json$/.test(name)).sort()
    .map((name) => JSON.parse(readFileSync(join(dir, name), "utf8"))).filter((one) => one.code === code && one.game === game && JSON.stringify(one.dims) === JSON.stringify(dims))
    .map((one) => ({ sides: designOf(one.dims, one.draw ?? 0).sides, assigned: one.points, values: one.firstRuns }));
  /** Where task `id`'s `code` keeps each trial's value, level by level: its look's (`eachOf`) and its fights' first runs (`FIRST_RUNS`), beside its runs, as its fights' states are (`fightsFile`). */
  const drillFile = (id, code) => `.tmp/hub/${id}/drill-${code}.json`;
  /** The levels task `id`'s `code` keeps (`drillFile`), or null. */
  const keptEach = (id, code) => { const file = join(root, drillFile(id, code)); return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null; };
  /** Task `id`'s `code` keeps `levels`, each trial's value by its name, with the levels it holds. */
  function keepEach(id, code, levels) {
    mkdirSync(join(root, ".tmp", "hub", id), { recursive: true });
    writeFileSync(join(root, drillFile(id, code)), JSON.stringify({ ...keptEach(id, code), ...levels }));
  }
  /**
   * Where task `id`'s `code` keeps its fights' first runs read over another reading's windows,
   * with that reading's game: its baseline's, which it is set beside. A code's own level
   * (`drillFile`) is over its own windows, what a later change is set beside: the head punch's
   * first change kept, read over its baseline's windows, was kept as its own, and the next probe
   * set 1829 of its 2775 moments beside it, each over another second where the two differed
   * (2026-12-07). With them, where its probe read them, each of those runs' nearest pass to the
   * foe's head (`passes`, `passesOf`).
   */
  const besideFile = (id, code) => `.tmp/hub/${id}/beside-${code}.json`;
  const keptBeside = (id, code) => { const file = join(root, besideFile(id, code)); return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null; };
  function keepBeside(id, code, game, runs, passes = undefined) {
    mkdirSync(join(root, ".tmp", "hub", id), { recursive: true });
    writeFileSync(join(root, besideFile(id, code)), JSON.stringify({ game, runs, passes }));
  }
  /**
   * **What its cell's trials and its fights' first runs say of task `id`'s `code` against `before`'s** (a measured
   * fact; none, nothing), trial by trial over those both codes played (`pairedOver`): the mean
   * change of a trial's value, higher the better, and its error. What a look just played (`looked`)
   * is kept first (`keepEach`). Its fights' first runs are those it keeps over the windows of
   * `before`'s fight reading (`beside`, that reading's game; `keptBeside`), set beside
   * `before`'s own. A count of trials passed tells two codes apart only by whole
   * trials of 32; the same trials set side by side tell a change a tenth of that. None where
   * either look kept no trial's value.
   */
  function drillSaid(id, code, looked, before, beside = null) {
    // Its cell's trials kept with whether its actor played them (`acted`; one kept before that, as its skill holds one), so a look alone is never set beside one with its actor.
    if (looked.each) keepEach(id, code, { ...looked.each, acted: !!looked.count?.actor });
    const over = keptBeside(id, code);
    return trialsBeside(id, before && before.code !== code ? keptEach(id, before.code) : null, keptEach(id, code), beside !== null && over?.game === beside ? over.runs : null);
  }
  /** What `drillSaid` says, of what two codes of task `id` kept (`was`, `now`: `keptEach`'s, or several sets' as one, `keptOver`), and of `now`'s fights' first runs over `was`'s windows (`runs`; null, none). */
  function trialsBeside(id, was, now, runs = null) {
    const task = stateOf(id)?.task, holds = !!task && hasActor(task.body, task.variation);
    const alike = !!was && !!now && (was.acted ?? holds) === (now.acted ?? holds);
    const mine = (level) => level !== FIRST_RUNS ? (alike ? now[level] : null) : runs;
    return !was || !now ? [] : [CELL, FIRST_RUNS].flatMap((level) => { const paired = pairedOver(was[level], mine(level)); return paired ? [{ level, moved: paired.mean, se: paired.se, trials: paired.states }] : []; });
  }
  /**
   * What task `id` keeps under each of `keys` (a probe's sets of draws, in their order) as one drill's: its cell's trials, their
   * feet and their draws, each named with its set, so two probes' are set side by side set by set, every trial of every set a trial. Null where it keeps none.
   */
  function keptOver(id, keys) {
    const each = keys.map((key) => keptEach(id, key)), first = each.find(Boolean);
    const named = (level) => Object.fromEntries(each.flatMap((one, k) => Object.entries(one?.[level] ?? {}).map(([name, value]) => [`set ${k} ${name}`, value])));
    return first ? { [CELL]: named(CELL), feet: named("feet"), ...(each.some((one) => one?.byDraw) ? { byDraw: named("byDraw") } : {}), ...("acted" in first ? { acted: first.acted } : {}), ...(first.draws ? { draws: first.draws } : {}) } : null;
  }

  /**
   * **How task `id`'s `code`'s feet moved from `before`'s** (a measured fact; none, nothing), each
   * reading of `FEET` trial by trial over the trials both looks read it in (`pairedOver`): the mean
   * change and its error. Read from what `drillSaid` kept of each (`keepEach`), and only where both
   * looks played their actors alike. None where either kept no trial's feet.
   */
  function feetSaid(id, code, before) {
    return feetBeside(id, before && before.code !== code ? keptEach(id, before.code) : null, keptEach(id, code));
  }
  /** What `feetSaid` says, of what two codes of task `id` kept (`was`, `now`: `keptEach`'s, or several sets' as one, `keptOver`). */
  function feetBeside(id, was, now) {
    const task = stateOf(id)?.task, holds = !!task && hasActor(task.body, task.variation);
    if (!was?.feet || !now?.feet || (was.acted ?? holds) !== (now.acted ?? holds)) return [];
    const of = (trials, name) => Object.fromEntries(Object.entries(trials).filter(([, one]) => typeof one[name] === "number").map(([trial, one]) => [trial, one[name]]));
    return Object.keys(FEET).flatMap((name) => { const paired = pairedOver(of(was.feet, name), of(now.feet, name)); return paired ? [{ name, moved: paired.mean, se: paired.se, trials: paired.states }] : []; });
  }

  /**
   * Probe task `id`: look at the working tree as it stands, what is not committed among it, and read
   * it in fights where its game is committed (`fightReader`), judging nothing (`probed`). Its look
   * is kept apart (`probeDir`), so it draws over no look a looker judges. Probed to its cell
   * (`to`, of `LEVELS`), it is its look alone, its cell's trials set beside its baseline's
   * (`drillSaid`). Probed to its first runs in fights (`FIRST_RUNS`), the moments of its
   * baseline's fights are played by themselves on the tree besides (`momentsAt`), committed or
   * not: what its fights say of a change to what the skill does, of the forks it ran in alone, in
   * minutes; with a `design`, each moment under one of its points, many settings read from the one
   * playing. Either reads no fights. Probed on another cell of the table (`cell`), to its cell
   * alone, its trials are kept as that cell's (`drillKey`) and set beside its baseline's code's on
   * that cell where one was probed: what a change does on a drill the task is not judged on, the
   * run cell's stubs of a change judged on the swerves. Probed with settings (`set`, each a place
   * under its skill's research tuning with its value; `pointOf`), to its cell alone, its look is
   * played with that tuning (`lookOnce`'s, as a search's settings are looked at: its authored part,
   * a tuning naming no network playing no learned actor) on committed code only, a tree with a
   * file a look reads changed and not committed failing it: a setting committed with its default
   * unchanged, read by naming it. Its trials are kept as those settings' (`setKey`, with what was
   * set), never as its code's, and set beside its baseline's with none set, which it plays first
   * where the tree is its baseline's code and none is kept there; its fact names them. Probed at
   * `sets` of its trials' draws, to its cell alone, its look is played once at each (`lookOnce`'s
   * `drawSet`), each set kept as its own (`drawKey`) and set beside the same set of what it is set
   * beside, one with none kept there saying so (`unpaired`); its fact holds each set's reading
   * (`bySet`) and, as its own, the reading over every set, each set's trial a trial (`keptOver`):
   * one set of the run's told no falls apart, five did. Probed `beside` an earlier probe's kept
   * trials (its fact's `kept`, a `drillKey`), those stand where its baseline's would. What it kept
   * is named by its fact (`kept`) with its own totals (`totalsOf`). Probed in a worktree (`tree`),
   * it plays one standing unchanged on a commit of main's and no other (`treeRefusal`). A trace
   * that names a draw of a trial (`trace.draws`) traces that draw of it in each set played, its first where it names none.
   */
  async function probe(id, by, { to = null, design = null, tree = null, trace = null, cell: named = null, hz = null, set = null, sets = null, beside = null } = {}) {
    const s = stateOf(id);
    if (!s || !mine(s)) return;
    const at = tree ? repository(tree, [LOOK, ...FIGHTS]) : repo, { body, variation } = s.task, cell = named ?? s.task.cell, code = at.worktreeKey(), files = at.changed(), seconds = clock();
    // Another cell's, at another rate than the game's or with settings set, its trials are kept as that cell's, rate's and settings' (`own`), and set beside the probe's it names or its baseline's code's on that cell at that rate with none set (`base`).
    const own = drillKey(code, { cell: named, hz, set }), base = beside ?? (s.baseline ? drillKey(s.baseline.code, { cell: named, hz }) : null), apart = named !== null || hz !== null || set !== null;
    if (pairedTask(s.task)) to = CELL;
    const short = to === CELL || to === FIRST_RUNS;
    await asHub(id, async () => {
      // A trace is played, never a look that stands: its trials traced tick by tick, kept beside the probe's look (`trace.json`), each set of its draws' beside that set's.
      const traceFile = trace ? join(root, ".tmp", "hub", id, `trace-${Date.now()}.json`) : null, dir = probeDir(id, own);
      if (traceFile) { mkdirSync(dirname(traceFile), { recursive: true }); writeFileSync(traceFile, JSON.stringify(trace)); }
      // A skill below its tune's gate is looked at alone, its learned actor not played: one trained on an authored motion since changed tells nothing of the change, and played it doubled each probe of the run's (the owner, 2026-12-10: "stop wasting time on running something that can't help us").
      const lookAt = (key, k, given) => look(body, variation, cell, { ...given, into: probeDir(id, `${key}${drawKey(k)}`), tree: tree ?? root, withActor: !unreadyToTune(s), beside: s.task.with ?? [], loadout: s.task.loadout, hz, drawSet: k });
      const dirty = set ? at.uncommitted() : [], stands = s.baseline?.code === code && !trace && !apart ? lookedAt(s, code) : null, lookeds = [];
      // A worktree changed or moved off main's commits since it was asked is not played (`treeRefusal`).
      const off = tree ? repo.treeRefusal(tree) : null;
      for (let k = 0; k < (sets ?? 1) && !lookeds.at(-1)?.failed; k++) {
        if (off) { lookeds.push({ failed: off }); continue; }
        if (dirty.length) { lookeds.push({ failed: `${dirty.join(", ")} changed and not committed: settings are set on committed code alone` }); continue; }
        // Settings set on its baseline's code: its baseline's own at this set, none set, is this tree's, played first where none is kept.
        if (set && beside === null && s.baseline?.code === code && !keptEach(id, `${base}${drawKey(k)}`)) {
          const its = await lookAt(base, k, { tuning: null, trace: null });
          if (!its.failed) drillSaid(id, `${base}${drawKey(k)}`, its, null);
        }
        lookeds.push(k === 0 && stands?.look ? stands : await lookAt(own, k, { tuning: set ? pointOf(Object.entries(set)).skill.tuning : null, trace: traceFile }));
      }
      const looked = lookeds[0], lost = lookeds.findIndex((one) => one.failed), lookFailed = lost < 0 ? undefined : `${sets === null ? "" : `set ${lost} of its draws, `}${lookeds[lost].failed}`;
      // Nothing of it is played in fights before a look says yes to its motion as this tree has it (`unseen`).
      const held = lookFailed || to === CELL ? null : unseen(s, tree ?? root), waited = s.baseline?.code === code && s.baseline.fights?.waits ? s.changes.findLast((one) => one.after === s.baseline)?.before ?? null : null;
      const fought = lookFailed || short ? null : held ? { waits: held } : await fightsAt(s.task, code, waited ? waited.fights?.game ?? null : s.baseline?.code === code ? null : fightsOn(s)?.game ?? null);
      const played = lookFailed || to !== FIRST_RUNS ? null : held ? { failed: held } : await momentsAt(s.task, code, fightsOn(s), design, design && keptEach(id, s.baseline.code)?.[FIRST_RUNS]);
      const failed = lookFailed ?? played?.failed ?? (at.worktreeKey() !== code ? "the working tree changed while it was looked at" : null), game = named ? null : fightsOn(s)?.game ?? null;
      // Each set's reading: its look, its trials and feet beside the same set of what it is set beside, its own totals, and whether nothing is kept there to set it beside.
      const keys = (key) => lookeds.map((_, k) => `${key}${drawKey(k)}`), readings = failed ? [] : lookeds.map((one, k) => {
        const key = keys(own)[k], before = base === null ? null : { code: keys(base)[k] };
        const drill = drillSaid(id, key, one, before, game), footing = feetSaid(id, key, before), totals = totalsOf(keptEach(id, key));
        if (set) keepEach(id, key, { set });
        return { look: one.look, count: one.count, ...(drill.length ? { drill } : {}), ...(footing.length ? { footing } : {}), ...(totals ? { totals } : {}), ...(to === CELL && before && before.code !== key && !keptEach(id, before.code) ? { unpaired: true } : {}) };
      });
      // Over its sets: every set's trials as one drill's (`keptOver`), counted, totalled and set beside the same sets of what it is set beside.
      const over = () => {
        const now = keptOver(id, keys(own)), was = base === null || base === own ? null : keptOver(id, keys(base)), drill = trialsBeside(id, was, now), footing = feetBeside(id, was, now), totals = totalsOf(now);
        return { look: looked.look, count: countOver(readings.map((one) => one.count), Object.values(now?.feet ?? {})), ...(drill.length ? { drill } : {}), ...(footing.length ? { footing } : {}), ...(totals ? { totals } : {}), bySet: readings };
      };
      const fact = { type: "probed", at: now(), by, task: id, code, ...(named ? { cell: named } : {}), ...(hz === null ? {} : { hz }), ...(set ? { set } : {}), ...(sets === null ? {} : { sets }), ...(beside === null ? {} : { beside }), ...(tree ? { tree: relative(root, tree).replaceAll("\\", "/") } : {}), ...(trace && !looked.failed ? { trace: `${dir}/trace.json`, ...(looked.count?.actor ? { actorTrace: `${dir}/actor-trace.json` } : {}) } : {}), files, ...(short ? { to } : {}), seconds: seconds(),
        ...(failed ? { failed } : { ...(sets === null ? readings[0] : over()), ...(keptEach(id, own) ? { kept: own } : {}), ...(played ? { moments: played } : {}), ...(short ? {} : { fights: fought }) }) };
      record(fact);
      commitRecord(`${id}: probed by ${by}${short ? ` to ${to}` : ""}${named ? ` on its ${named} cell` : ""}${tree ? ` in ${fact.tree}` : ""}${files.length ? ` (${files.length} files not committed)` : ""}: ${probedSaid(fact, s.task)}`);
      if (waited) judgedAgain(id);
    });
  }

  /**
   * What the hub says of code `after` of `task` against the code it changed (`before`) and against the task's best (`best`), each a measured
   * fact: how it did where not better, and its progress. A task opened to be judged on its feet (`SkillTask.feet`) is judged on them and its fights both.
   */
  function judgedOf(task, { after, before, best }) {
    const on = (other) => after.fights?.read ? pairedOver(statesOf(other), statesOf(after)) : null, feetOn = (said) => task.feet ? { on: task.feet, said } : null;
    const did = judge(before, after, { against: on(before), first: after.drill?.find((one) => one.level === FIRST_RUNS) ?? null, feet: feetOn(after.footing ?? []) });
    const progress = best === before ? did : judge(best, after, { against: on(best), feet: feetOn(feetSaid(task.task, after.code, best)) });
    return { ...(did === "better" ? {} : { did }), progress };
  }

  /** The last change of task `id` judged again, its fights read once its look said yes to it: judged first without them. */
  function judgedAgain(id) {
    const s = stateOf(id), change = s.changes.at(-1);
    if (change?.after !== s.baseline || !s.baseline.fights?.read) return;
    const { before, after } = change, drill = drillSaid(id, after.code, {}, before, before.fights?.game ?? null);
    const said = judgedOf(s.task, { after: { ...after, drill }, before, best: s.best && s.best !== after ? s.best : before }), { commit } = s.facts.findLast((f) => f.type === "judged");
    record({ type: "judged", at: now(), task: id, commit, kept: true, ...said });
    commitRecord(`${id}: ${commit.slice(0, 9)} judged again, its fights read: ${DID[said.did ?? "better"]}`);
  }

  /**
   * Whether task `id`'s measure is not of committed code: a file a look would read is changed and
   * not committed, as it begins or (`played`) as it ends, what was played then read from a tree no
   * commit names. Said as its error, and what it waits on is that file alone: the task read with
   * none measures it (`get`), as a take does. The head punch's measure, refused under an agent's
   * probe, stood so with the tree clean until its agent was told to take it.
   */
  const unclean = (id, played = false) => {
    const dirty = repo.uncommitted();
    if (!dirty.length) return void waiting.delete(id) ?? false;
    waiting.add(id);
    errors.set(id, `not measured: ${dirty.join(", ")} changed and not committed${played ? " while it was measured, so what was played is not the committed code" : ""}; commit or undo it: the hub measures it when the task is next read`);
    return true;
  };

  /** Measure task `id` where it is at `measure`, and judge a change waiting. */
  async function measure(id) {
    queued.delete(id);
    const s = stateOf(id);
    if (!s || !mine(s) || stepOf(s) !== "measure") return;
    if (unclean(id)) return;
    errors.delete(id);
    await asHub(id, async () => {
      try { await measured(s); }
      catch (error) { errors.set(id, String(error.message ?? error)); throw error; }
      finally { underway.delete(id); }
    });
  }

  /**
   * Task state `s` measured on the code as it stands: its baseline, or its change judged against it.
   * One measured before, with no change reported, is asked for (`again`): a new baseline, judging nothing.
   * Main's code moved past a change before it was measured is read with it: the hub plays one tree.
   */
  async function measured(s) {
    const { task: id, body, variation, cell } = s.task, commit = repo.head(), code = codeKey(commit), seconds = clock(), change = s.pending;
    // Watch only this automatic measure's children. Parallel banks share the stop, and all
    // children close before moved() queues the new code. Probes and searches run separately.
    const children = new Set();
    let watch, superseded = null;
    const check = () => {
      try {
        const head = repo.head();
        if (head === commit || codeKey(head) === code) return;
        superseded = head;
        for (const child of children) child.kill();
      } catch (error) { console.error(`Checking ${id}'s code: ${error.message}`); }
    };
    const play = async (args, cwd = root) => {
      if (superseded) return { exit: 1, out: "", err: "the code moved" };
      const child = node(args, cwd);
      if (!children.size) watch = setInterval(check, 10_000);
      children.add(child);
      try { return await ended(child); }
      finally { children.delete(child); if (!children.size) clearInterval(watch); }
    };
    underway.set(id, { on: "look", since: now(), commit });
    const read = lookedAt(s, code), looked = read?.look ? read : { ...await look(body, variation, cell, { play, into: measureDir(id, code), withActor: !unreadyToTune(s), beside: s.task.with ?? [], loadout: s.task.loadout }), ...(read?.fights ? { fights: read.fights, from: read.from } : {}) };
    // A commit landed as it was measured (another task's change, on the one tree they share): what was played is no longer the code, and a fight reading begun on it reads the new game against the old bank and fails. Measured again from the start, nothing recorded of it.
    const moved = () => {
      const to = superseded ?? "HEAD";
      if (codeKey(to) === code) return false;
      // The commits that moved it, each whose code is not the one before's, and what they moved: a record commit landing after them moves nothing, and was named in their place (a report on the upright balance, taken by its worker for the cause).
      const revs = repo.git(["rev-list", "--reverse", `${commit}..${to}`]).split(/\s+/).filter(Boolean);
      let was = code;
      const by = revs.filter((rev) => { const key = codeKey(rev), moves = key !== was; was = key; return moves; }).map((rev) => rev.slice(0, 9));
      errors.set(id, `the code moved as it was measured (${by.join(", ") || repo.head().slice(0, 9)}: ${repo.moved(commit, to).join(", ")}): measured again`);
      queue(id);
      return true;
    };
    if (moved()) return;
    if (looked.failed && !change) {
      record({ type: "measured", at: now(), task: id, of: "baseline", commit, code, look: null, failed: looked.failed, seconds: seconds(), ...NOTHING });
      again.delete(id);
      return void commitRecord(`${id} measured: its look failed, ${looked.failed}`);
    }
    // Its fights wait on its motion (`unfought`): until a look says yes to it, a measure is its look alone, minutes where its fights are an hour; they are read once one does (`readFights`).
    const skip = looked.failed || pairedTask(s.task);
    const waits = skip || looked.fights ? null : unfought(s);
    if (!skip && !waits && !looked.fights) underway.set(id, { on: "fights", since: now(), commit });
    const fought = skip ? undefined : waits ? { waits } : looked.fights ?? await fightsAt(s.task, code, change ? fightsOn(s)?.game ?? null : null, play);
    if (moved() || unclean(id, true)) return;
    // Its fights against another code's, state by state, where both were read.
    const pairedWith = (other) => fought && !fought.failed && !fought.waits ? pairedOver(statesOf(other), statesOf({ task: id, code, fights: fought })) : null;
    const against = change ? pairedWith(s.baseline) : null, drill = looked.failed ? [] : drillSaid(id, code, looked, change ? s.baseline : null, fightsOn(s)?.game ?? null);
    const footing = looked.failed || !change ? [] : feetSaid(id, code, s.baseline);
    const fact = looked.failed ? { type: "measured", at: now(), task: id, of: "change", commit, code, look: null, failed: looked.failed, seconds: seconds(), ...NOTHING }
      : { type: "measured", at: now(), task: id, of: change ? "change" : "baseline", commit, code, look: keptLook(looked), ...looked.count, ...(drill.length ? { drill } : {}), ...(footing.length ? { footing } : {}), fights: against ? { ...fought, against } : fought, ...(looked.from ? { from: looked.from } : {}), seconds: seconds() };
    record(fact);
    again.delete(id);
    if (!change) {
      commitRecord(`${id} measured: ${counts(fact)}`);
      return void carryKept(id);
    }
    // What the hub says of it, against the code it changed and against the task's best code; the agent decides what to keep.
    const was = `${counts(s.baseline)} → ${counts(fact)}${byTrial(drill)}${byFeet(footing, s.task)}`, judged = judgedOf(s.task, { after: fact, before: s.baseline, best: s.best ?? s.baseline }), { did = "better", progress } = judged;
    record({ type: "judged", at: now(), task: id, commit: change.commit, kept: true, ...judged });
    // A search's best written is the settings already looked at: what was said of them is its look's verdict.
    const said = change.by === "search" && !s.verdicts.has(fact.look) ? s.facts.findLast((f) => f.type === "verdict" && f.candidate) : null;
    const carried = said ? { by: "search", looks: said.looks, ...roughOf(said), note: `its settings, looked at before they were written: ${change.note}` } : null;
    if (carried) record({ type: "verdict", at: now(), task: id, look: fact.look, ...carried, ...shownBy(fact.look) });
    if (carried) writeVerdict(s, fact.look, fact.look.split("/").at(-1), { ...carried, counted: fact });
    commitRecord(`${id}: ${change.commit.slice(0, 9)} measured, ${DID[did]}${judgedBy(drill, s.task.feet ? { on: s.task.feet, said: footing } : null)}, ${progress === "better" ? "its best now" : "no progress on its best"}: ${was}`);
    carryKept(id);
  }

  /**
   * Run a script of the repository's to its end, task `id`'s to stop while it runs: its exit, what
   * it printed, and why it failed. Given `hours`, its readings are watched: its first
   * prices it (`priced`), and the hub ends it where they say so (`stopped`, why: `STALL` in a row not raised, or its budget spent).
   */
  async function script(id, args, hours = null) {
    const child = node(args);
    searching.set(id, child);
    let readings = 0, mark = -Infinity, since = 0, stopped = null;
    const watch = (text) => {
      if (stopped || !text.startsWith('{"reading"')) return;
      const { judged, against, seconds } = JSON.parse(text).reading;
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
    const ran = await ended(child, hours === null ? null : watch);
    searching.delete(id);
    return { ...ran, stopped, failed: ran.exit === 0 || stopped ? null : stopping.has(id) ? `stopped by ${stopping.get(id)}` : errorLine(ran) };
  }

  /** End task `id`'s search with `fact` (`tuned`), committed. */
  const tuned = (id, out, fact, said) => { stopping.delete(id); record({ type: "tuned", at: now(), task: id, search: searchRun(stateOf(id)), out, ...fact }); commitRecord(`${id}: its search ${said}`); };
  /** The search task state `s` is running, or whose best it holds: the one its tune named (a best held from before a tune named one is its variation's first). */
  const searchRun = (s) => s.tuning?.search ?? s.candidate?.search ?? searchOf(s.task.variation);

  /** What a look shows whoever judges it: its strips' bytes in the order it names them, as one hash. Null where it drew none or one is gone. */
  const framesOf = (look) => {
    const strips = stripsOf(look).map((name) => join(root, look, name));
    return strips.length && strips.every((file) => existsSync(file)) ? strips.reduce((hash, file) => hash.update(readFileSync(file)), createHash("sha1")).digest("hex") : null;
  };

  /**
   * The two looks a change of task state `s` is judged from: its own and the last before it whose strips are kept and show otherwise, in
   * the order of their names, so neither is known for the newer. Empty where there is none before.
   */
  const pairOf = (s) => {
    const looked = s.candidate?.look ?? s.baseline?.look, shown = looked ? framesOf(looked) : null;
    if (shown === null) return [];
    const before = s.kept.map(({ measured }) => measured.look).findLast((look) => look && look !== looked && ![null, shown].includes(framesOf(look)));
    return before ? [before, looked].sort() : [];
  };

  /** What a verdict was of, kept with it (`Verdict.frames`); nothing where its look drew no strips. */
  const shownBy = (look) => { const frames = framesOf(look); return frames ? { frames } : {}; };

  /** The verdict that stands on the frames `look` shows in task state `s`'s record: the one standing on the look they were first judged at (its last; `look`'s own where it was the first), the owner's last on them before any other; null where it shows none or none was judged. */
  const firstOn = (s, look) => {
    const frames = framesOf(look), on = frames === null ? [] : s.facts.filter((f) => f.type === "verdict" && (f.frames ?? framesOf(f.look)) === frames);
    return on.findLast((f) => f.by === "owner") ?? (on.length ? s.verdicts.get(on[0].look) : null);
  };

  /** What the hub says where it gives a look the verdict `first`, the one standing on the same frames, and of the one that said otherwise since (`other`). */
  const carriedNote = (first, other) => `Its strips are byte for byte those of ${first.look}, which ${first.by} said ${first.looks ? "look" : "do not look"} like the motion: ${first.note}`
    + (other ? `\n\nShown the same strips, ${other.by} said they ${other.looks ? "do" : "do not"}: ${other.note}` : "");

  /** What a verdict said besides its yes or no, to carry with it: whether the motion is recognisable however rough, what asked for is not there, and what else is wrong; each only where it said. */
  const roughOf = ({ motion, fails, besides }) => ({ ...(typeof motion === "boolean" ? { motion } : {}), ...(fails ? { fails } : {}), ...(besides ? { besides } : {}) });

  /**
   * **A look that shows what was already judged is judged as it was**: where the strips of the
   * look of the code kept are byte for byte those first judged at another look, the hub gives it
   * the verdict that stands there (`firstOn`), a yes or a no, and no looker is asked; where one
   * has said otherwise of this look since, that one stands and the hub says so. Whether it did. A
   * verdict is of what was shown, and asking again of the same frames is a coin: the head punch's
   * four strips were said to look like the motion, then shown twice more unchanged to fresh
   * lookers (after a training, and after a change that moved no frame) and refused both times,
   * the second leaving its code refused its next training. It stands until the strips change.
   */
  function carryKept(id) {
    const s = stateOf(id);
    if (!s || !mine(s) || !s.baseline?.look) return false;
    const { measured } = s.kept.at(-1), look = measured.look, first = firstOn(s, look), has = s.verdicts.get(look);
    if (!first || first.look === look || (has?.looks === first.looks && has.motion === first.motion)) return false;
    const note = carriedNote(first, has?.by === "hub" ? null : has);
    writeVerdict(s, look, look.split("/").at(-1), { by: "hub", looks: first.looks, note, ...roughOf(first), counted: measured });
    record({ type: "verdict", at: now(), by: "hub", task: id, look, looks: first.looks, ...roughOf(first), note, ...shownBy(look) });
    commitRecord(`${id}: its look shows the strips of ${first.look.split("/").at(-1)}, said ${first.looks ? "" : "not "}to look like the motion`);
    return true;
  }

  /**
   * **A search's best that shows what was already judged is judged as it was** (`carryKept`'s
   * rule, on a best not yet written): where
   * the strips of its look are byte for byte those first judged at another look,
   * the hub says so of the best (a `verdict` of the hub's, on the
   * candidate) and writes it, asking no looker. Whether it did.
   * A verdict is of what was shown, and those strips were judged. A look draws its skill with
   * its learned actor off, so a best that changes its actor alone shows the standing look's
   * strips: the head punch's, three hours trained, was shown to a fresh looker as
   * four strips byte-identical to those said to look like the motion, was said not to, and was not
   * written, so what it does in fights was never read.
   */
  function carryLook(id) {
    const s = stateOf(id), step = s && mine(s) ? stepOf(s) : null;
    if (!s?.candidate || (step !== "look" && step !== "change")) return false;
    const { look: looked, lookCode: code, counted } = s.candidate, first = firstOn(s, looked);
    if (!first || first.look === looked || s.approved === first.looks) return false;
    const note = carriedNote(first, s.approved === null ? null : s.verdicts.get(looked)), looks = first.looks;
    writeVerdict(s, looked, `${code}, its search's best`, { by: "hub", looks, note, counted });
    record({ type: "verdict", at: now(), by: "hub", task: id, look: looked, looks, ...roughOf(first), note, candidate: true, ...shownBy(looked) });
    commitRecord(`${id}: its search's best shows the strips of ${first.look.split("/").at(-1)}, said ${looks ? "" : "not "}to look like the motion: to be written`);
    queueJob(id, "write", writeBest);
    return true;
  }

  /** Run task `id`'s search (resumed where its file is), confirm its best against the record, and look at the best where it is kept: judged as the look that stands where it shows the same (`carryLook`). */
  async function runSearch(id) {
    const s = stateOf(id);
    if (!s?.tuning || !mine(s)) return;
    const { body, variation, cell } = s.task, { out, search, generations, hours = BUDGET_HOURS } = s.tuning;
    await asHub(id, async () => {
      const searched = await script(id, ["research/skills/skill-search.mjs", search, body, "--out", out,
        ...(generations ? ["--generations", String(generations)] : ["--patience", "30"]), ...(existsSync(join(root, out)) ? ["--resume"] : [])], hours);
      // Ended by the hub on its readings, a search is confirmed as one ended on its plateau.
      const stopped = searched.stopped ? { stopped: searched.stopped } : {};
      if (searched.failed) return void tuned(id, out, { failed: searched.failed }, `failed: ${searched.failed}`);
      const confirmed = await script(id, ["research/skills/skill-search.mjs", search, body, "--confirm", out]), report = confirmed.failed ? null : lastJson(confirmed.out);
      if (!report) return void tuned(id, out, { failed: confirmed.failed ?? "its confirmation said nothing" }, `failed its confirmation: ${confirmed.failed}`);
      const score = { best: report.best.score, base: report.base.score, against: report.against };
      if (report.kept !== "best") return void tuned(id, out, { kept: report.kept, score, ...stopped }, `kept the ${report.kept}: its best ${score.best} against ${score.base}`);
      const settings = JSON.parse(readFileSync(join(root, out), "utf8")).best.settings, looked = await look(body, variation, cell, { tuning: settings, beside: s.task.with ?? [], loadout: s.task.loadout });
      if (looked.failed) return void tuned(id, out, { failed: `its best's look failed: ${looked.failed}` }, "failed its best's look");
      tuned(id, out, { kept: "best", score, look: looked.look, lookCode: looked.code, counted: looked.count, ...stopped }, `kept its best, ${score.best} against the ${score.against}'s ${score.base}: its look awaits a verdict`);
    });
    carryLook(id);
  }

  /** Commit `files` a job of task `id` wrote, `what` it is, with `message`; record it as a change `by` the job, its `note`; and measure it. */
  function changedBy(id, by, what, files, message, note) {
    const commit = repo.commit(files, message);
    record({ type: "changed", at: now(), by, task: id, commit, note });
    commitRecord(`${id}: ${what} ${commit.slice(0, 9)} to measure`);
    queue(id);
  }

  /** Write task `id`'s search's best, its look judged, and commit the record as a change to measure. */
  async function writeBest(id) {
    const s = stateOf(id);
    if (!s?.candidate || s.approved === null || !mine(s)) return;
    const { body } = s.task, { out, score, look: looked } = s.candidate, search = searchRun(s);
    await asHub(id, async () => {
      const written = await script(id, ["research/skills/skill-search.mjs", search, body, "--confirm", out, "--write"]), files = repo.uncommitted();
      if (written.failed || !files.length) return void tuned(id, out, { failed: written.failed ?? "its confirmation kept the record: nothing written" }, "wrote nothing");
      const said = `${score.best} against the ${score.against}'s ${score.base} on fresh trials; its look ${looked}`;
      changedBy(id, "search", "its search's best", files, `hub: ${id}: its search's best written\n\n${out}: ${said}.`, `its search's best (${out}), ${said}`);
    });
  }

  /**
   * Run task `id`'s run `step` (`RUNS`), asked by `by` within `hours`: what it printed
   * kept as its `ran` fact (its last lines, the whole in its log), and what it wrote committed as a
   * change to measure; what a run that failed or was stopped wrote is put back. What it wrote is what
   * changed under `WRITES`: anything else changed meanwhile is an agent's, left as it is.
   */
  async function runInstall(id, step, by, hours, size) {
    const s = stateOf(id);
    if (!s || !mine(s)) return;
    if (step.rates) return rate(id, step, by, size);
    const { body, variation, cell } = s.task, dir = `.tmp/hub/${id}`, file = `${dir}/${step.run}.json`, kept = existsSync(join(root, file));
    const [skill, named] = variation.split("/");
    const args = step.args({ entrant: entrantOf(s.task), skill, variation: named, body, cell, file, kept, with: s.task.with ?? [] });
    await asHub(id, async () => {
      mkdirSync(join(root, dir), { recursive: true });
      const code = codeKey(), seconds = clock(), ran = await script(id, args, hours), files = repo.written(), log = `${dir}/${step.run}-${Date.now().toString(36)}.log`;
      writeFileSync(join(root, log), `${ran.out}\n${ran.err}`);
      // A compare's moved cases are its reading (its `moved` exit), not its failure.
      const moved = step.moved !== undefined && ran.exit === step.moved, failed = moved ? null : ran.failed;
      const ended = failed ? { failed } : ran.stopped ? { stopped: ran.stopped } : moved ? { moved: true } : {};
      if (files.length && (failed || ran.stopped)) repo.unwrite();
      record({ type: "ran", at: now(), by, task: id, run: step.run, code, args, log, seconds: seconds(), said: ran.out.trim().split("\n").slice(-40).join("\n").slice(-4000),
        ...(step.keeps && !kept ? { reference: true } : {}), ...ended });
      commitRecord(`${id}: its ${step.run} run ${ended.failed ? `failed: ${ended.failed}` : ended.stopped ? `stopped: ${ended.stopped}` : moved ? "done, cases moved" : "done"}`);
      if (!files.length || failed || ran.stopped) return;
      const command = ["node", ...args].join(" ");
      changedBy(id, "run", `its ${step.run} run's writing`, files, `hub: ${id}: its ${step.run} run written\n\n${command}`, `its ${step.run} run's writing (${files.join(", ")}): ${command}`);
    });
  }

  /**
   * Task `id`'s finish (`finish`) at the gaps asked (`starts`), or its mirror (`mirror`) at the `bouts` asked, set beside its last on another code against the panel it has now, asked by `by`: its reading kept as its `ran` fact (`rated`), its words in its log, and under them each bout a mirror or expanded finish played (the league bouts are its fighters', in the record);
   * beside it, the fight reading it was asked on (`fightsOn`, its gap, error and states), so what a gap in fights comes to in bouts is read from the record.
   */
  async function rate(id, step, by, { bouts, starts }) {
    const s = stateOf(id), code = codeKey(), dir = `.tmp/hub/${id}`, seconds = clock();
    await asHub(id, async () => {
      const reading = fightsOn(s), fights = reading && !reading.failed ? { gap: reading.gap, se: reading.se, read: reading.read } : null;
      const last = step.mirror ? s.facts.findLast((f) => f.type === "ran" && f.run === step.run && f.code !== code && f.rated?.pooled?.se && readNow(s, f.at)) : null;
      const { rated, said, played } = step.mirror ? await mirror({ s, facts, spar, bouts, before: last && { code: last.code, ...last.rated.pooled } })
        : await finish({ s, facts, fight, starts, commit: repo.head(), by: `hub, ${id}'s ${step.run}`, best: !!step.best, notWorse: !!step.notWorse,
          looks: !!s.baseline?.look && s.facts.findLast((f) => f.type === "verdict" && !f.candidate && f.look === s.baseline.look)?.looks === true });
      mkdirSync(join(root, dir), { recursive: true });
      const log = `${dir}/${step.run}-${Date.now().toString(36)}.log`;
      writeFileSync(join(root, log), `${said}\n${played ? `${JSON.stringify(played)}\n` : ""}`);
      // A finish none of whose fighters played read nothing of the skill (a trial whose one fighter's bouts failed to start, read as "not met" over 0 pairs): it failed, and is run again.
      const none = !step.mirror && !(rated.fighters ?? []).some((one) => one.against);
      const failed = none ? `no fighter played: ${rated.fighters.map((one) => `${one.fighter} ${one.failed ?? `the same fights as ${one.same}`}`).join("; ")}` : null;
      record({ type: "ran", at: now(), by, task: id, run: step.run, code, args: [], log, seconds: seconds(), said, rated: { ...rated, fights }, ...(failed ? { failed } : {}) });
      commitRecord(`${id}: its ${step.run} run ${failed ? `failed: ${failed}` : `done, ${said.split("\n")[0]}`}`);
    });
  }

  const answer = (status, body) => ({ status, body });
  const refuse = (status, error) => answer(status, { error });
  /** The refusal of `by` acting on task state `s` (`what` it is, as the refusal says it), or null: another hub's, held by another, or not taken by an agent. */
  const refusedTo = (s, by, what) => {
    const holder = holders.get(s.task.task);
    if (!mine(s)) return refuse(409, `it is ${s.task.hub}'s: ${what} there`);
    if (holder && holder.by !== by) return refuse(409, `${holder.by} holds it`);
    return !holder && by !== "owner" ? refuse(409, "take it first") : null;
  };
  /**
   * Whether `by` has worked on task state `s`'s skill: reported a change to it, held it as its code
   * moved with no change reported (`held`), or probed a try at it. One that has does not judge its
   * look.
   */
  const workedOn = (s, by) => s.facts.some((f) => (f.type === "changed" && (f.by === by || f.held === by)) || ((f.type === "probed" || f.type === "rising" || f.type === "rises") && f.by === by));
  /** The refusal of a budget `hours` that is none, or null. */
  const refusedHours = (hours) => hours === undefined || (Number.isFinite(hours) && hours > 0) ? null : refuse(400, "hours: its budget, or none for the hub's");

  /**
   * **The probes asked as a list** (`POST /tasks/<id>/probes`), played one at a time in the order asked,
   * each answered where `GET /probes` shows it: its reading (its probed fact's, `probedSaid`, with what it kept, `kept`, and its totals) or its
   * refusal. One waits out the hub's own work on its task (a measure), taken for its asker as the
   * hub lets go, where one posted alone is refused "take it first". Kept in `.tmp/hub/probe-list.json`,
   * and played on when the next hub is asked to resume; paused and played on by name (`pauseList`, `resumeList`). A day's tries were each posted by a script of
   * the worker's own, retried every 20 s and waited on by reading the hub's log: three waited silent
   * on a refusal, and two chains of them crossed on one tree.
   */
  const listFile = join(root, ".tmp/hub/probe-list.json");
  const probeList = existsSync(listFile) ? JSON.parse(readFileSync(listFile, "utf8")) : [];
  /** Kept: every probe not answered, and the newest answered. */
  const saveList = () => {
    const answered = probeList.filter((one) => one.answer), old = new Set(answered.slice(0, Math.max(0, answered.length - LIST_KEPT)));
    probeList.splice(0, probeList.length, ...probeList.filter((one) => !old.has(one)));
    mkdirSync(dirname(listFile), { recursive: true });
    writeFileSync(listFile, JSON.stringify(probeList, null, 1));
  };
  /** Whether the list is paused (`keptPause`): by whom and since when. */
  const paused = keptPause(join(root, ".tmp/hub/probe-list-paused.json"));
  let listing = false;
  /**
   * Play the list's probes not answered, one at a time, until none is left or the list is paused: the one in play
   * ends, and the next is not taken until it is played on (`resumeList`). One whose asking or waiting throws
   * is answered with what was thrown, and the next is played: a git child that never started threw the list's
   * loop away, and every probe asked after it stayed asked for good.
   */
  async function playList() {
    if (listing) return;
    listing = true;
    try {
      for (let one; !paused.get() && (one = probeList.find((each) => !each.answer));) {
        const answered = await listed(one).catch((error) => ({ failed: String(error.message ?? error) }));
        if (answered === null) break;
        one.answer = answered;
        saveList();
      }
    } finally { listing = false; }
  }
  /**
   * Probe `one` of the list, once its task's hub lets go of it, and its answer once it ends; null where the list
   * is paused before it is asked. It is asked for its asker, so one of a worktree to its cell, which waits on nothing
   * of the hub's, goes beside the hub's work whoever asked it (`askProbe`); a refusal the hub's work does not explain is its answer at once.
   */
  async function listed(one) {
    const { task: id, by, asked } = one;
    while (!one.at) {
      if (one.answer) return one.answer;
      if (paused.get()) return null;
      const s = stateOf(id);
      if (!s) return { refused: "no such task" };
      const holder = holders.get(id), step = stepOf(s), hubs = holder?.by === "hub" || step === "measure";
      const taken = !hubs && !holder ? (holders.set(id, { by, since: now() }), true) : false;
      const got = askProbe(id, { by, ...asked }, { listed: true });
      if (got.status === 200) { one.at = now(); one.key = got.body.key; saveList(); break; }
      if (taken) holders.delete(id);
      if (!hubs || got.status !== 409) return { refused: got.body.error };
      if (step === "measure") queue(id);
      await wait(LIST_EVERY);
    }
    // Asked: its answer is the probe of it that the record holds once it ends.
    while (queuedJob(`probe ${id}`) || running.get(id)?.includes("probe")) await wait(LIST_EVERY);
    if (one.answer) return one.answer;
    const tree = asked.tree === undefined ? undefined : relative(root, resolve(root, String(asked.tree))).replaceAll("\\", "/");
    const fact = facts().findLast((f) => f.type === "probed" && f.task === id && f.by === by && f.at >= one.at && f.tree === tree);
    const s = stateOf(id), threw = stopped.get(one.key);
    stopped.delete(one.key);
    return !fact ? { failed: `it ended with no probe recorded: ${threw ?? "the hub's log says why"}` } : { at: fact.at, ...(fact.look ? { look: fact.look } : {}), ...(fact.kept ? { kept: fact.kept } : {}), said: probedSaid(fact, s.task), ...(fact.totals ? { totals: fact.totals } : {}) };
  }

  /**
   * Why the hub's own work on task `id` holds back a probe of the list not yet asked, in words, or null: its measure
   * under way, another job of the hub's, or its step "measure" with what its measure last said (`errors`: refused,
   * the files changed and not committed that refuse it, `unclean`). A hub started again held every listed probe for
   * hours behind a measure refused so, and /probes said nothing of it.
   */
  const heldBack = (id) => {
    const s = stateOf(id), measuring = underway.get(id), doing = doingOf(id);
    if (!s) return null;
    if (measuring) return `its task is being measured, its ${measuring.on} since ${measuring.since}: it is asked as the measure ends`;
    if (holders.get(id)?.by === "hub") return `the hub is working on its task${doing ? ` (its ${doing})` : ""}: it is asked as the hub lets go`;
    if (stepOf(s) !== "measure") return null;
    const last = errors.get(id);
    return `its task stands at "measure", and a probe of the main tree waits on that measure: `
      + (!last ? "it is asked of the hub's queue" : waiting.has(id) ? `it is refused, ${last}` : `it last stopped, ${last}`);
  };
  /**
   * Where probe `one` of the list, not answered, stands: `playing` and since when, or `waiting` and why in words: the
   * list paused, the hub started again and not asked to go on, others of the list before it (with what the first of
   * them waits on), the hub's work on its task (`heldBack`), or its turn among the hub's probes.
   */
  const standing = (one) => {
    const since = began.get(one.key), pause = paused.get(), ahead = probeList.filter((each) => !each.answer), waits = (why) => ({ state: "waiting", why });
    if (since) return { state: "playing", since };
    if (one.at) return waits(jobs.has(one.key) ? "it is asked, and waits its turn among the hub's probes"
      : listing ? "it has ended: its answer is read within seconds" : "it was asked before the hub was started again: POST /resume { \"by\" } has the hub ask it again and play the list on");
    if (pause) return waits(`the list is paused by ${pause.by} since ${pause.since}: POST /probes/resume { "by" } plays it on`);
    if (!listing) return waits("the hub was started again and plays nothing until asked: POST /resume { \"by\" } plays the list on");
    if (one !== ahead[0]) {
      const before = ahead.indexOf(one), first = standing(ahead[0]);
      return waits(`the list plays one probe at a time, and ${before} asked before it ${before === 1 ? "is" : "are"} not answered; the first of them, ${ahead[0].task}'s, `
        + (first.state === "playing" ? `is playing since ${first.since}` : `waits: ${first.why}`));
    }
    return waits(heldBack(one.task) ?? "it is being asked");
  };
  /** Probe `one` of the list as `GET /probes` shows it: what was asked and its answer, or where it stands (`standing`); what it waits on unread (a git child that never started), that said as why it waits. */
  const shownListed = (one) => {
    const { key: _, ...shown } = one;
    if (one.answer) return shown;
    try { return { ...shown, ...standing(one) }; } catch (error) { return { ...shown, state: "waiting", why: String(error.message ?? error) }; }
  };

  /** A paired rise needs two ways up on the same falls. It uses no fight panel. */
  function risePlan(task, by, request) {
    const { control = null, isolated = false, trials, confirm } = request;
    const ways = exported(RISES, "ways", risingCode.worktreeKey());
    if (!isBodyModel(task.body) || task.regression || task.bar || task.feet || task.maxUntouched !== undefined
      || task.trade !== undefined || task.with?.length || task.variation.split("/")[0] !== task.cell || !ways.includes(task.cell))
      return refuse(409, "Use a registered way up on its own cell without other gates");
    if (trials !== undefined || typeof isolated !== "boolean" || isolated && !control)
      return refuse(400, "First fix the comparison. An isolated pair needs a named control");
    if (confirm || control !== null && (control === task.cell || !ways.includes(control)))
      return refuse(400, "First fix the control, optionally naming another registered way up to rank first");
    return answer(200, { type: "rising", task: task.task, at: now(), by, control, ...(isolated ? { isolated } : {}) });
  }

  /** A held-out reading belongs to the measured, committed motion alone. */
  const riseRefusal = (s, code) => {
    if (code !== risingCode.codeKey() || repo.worktreeKey() !== codeKey()) return "Commit the code before confirming";
    if (stepOf(s) !== "change" || moved(s)) return "Its code as it stands is not measured and looked at";
    return unseen(s, root);
  };
  const confirmedRise = (s, code) => s.facts.findLast(e => e.type === "rises" && e.confirm && e.code === code && e.result);
  const riseGate = s => {
    const code = risingCode.worktreeKey(), refused = riseRefusal(s, code), result = confirmedRise(s, code)?.result;
    if (refused) return { met: false, reasons: [refused] };
    if (!result) return { met: false, reasons: ["Confirm the current code on the held-out falls"] };
    return { met: result.met, reasons: result.rates.flatMap(r => r.reasons.map(reason => `${r.hz} Hz: ${reason}`)) };
  };

  async function playRises(s, { by, code, confirm, hz, trace, source }) {
    const { task: id, body, variation, rising: { control, isolated } } = s.task;
    await asHub(id, async () => {
      const commit = repo.head(), seconds = clock();
      const runner = source ? ENTANGLED : RISES;
      const ran = await script(id, [runner, JSON.stringify({ body, variation, control, isolated, confirm, hz, trace, source })]);
      const moved = (source ? contactCode : risingCode).worktreeKey() !== code || confirm && risingCode.codeKey() !== code;
      const result = ran.failed || moved ? null : lastJson(ran.out);
      const failed = moved ? "The code changed during the reading" : ran.failed ?? "No rise reading";
      record({ type: "rises", at: now(), task: id, by, code, commit, confirm, seconds: seconds(),
        ...(trace ? { trace } : {}), ...(!result ? { failed } : trace ? {} : { result }) });
      const what = source ? "traced entangled" : trace ? "traced training" : confirm ? "paired held-out" : "paired training";
      commitRecord(`${id}: ${what} falls${result ? "" : `, ${failed}`}`);
    });
  }

  /**
   * Ask a probe of the working tree for whoever holds the task or the owner: a look at it as it stands, judging nothing (`probed`), to the level `to` of
   * its curriculum where given (`LEVELS`), else its look and its fights. Its refusal, or 200 with its job's key (`queueJob`). Asked by the list (`listed`), it is asked for its asker.
   */
  function askProbe(id, { by, to, design, tree, trace, cell, hz, set, sets, beside: against }, { listed = false } = {}) {
    // A worktree probed to its cell runs beside the hub's own work on its task (its measure or search): it plays nothing the hub reads and judges nothing, on its lane apart (`queueJob`), and it waits on no measure, its code a commit of main's whatever main's HEAD is. The run's worker was refused each probe for the hour its measure held the task.
    // And while its measure waits its turn or is refused, the task at "measure": the run's worker was refused "take it first" there, and a measure may not be taken; and one its asker holds there: a hub started again held each listed probe of a worktree at that step, hours behind a measure the main tree's changes refused.
    // It is asked by one who has worked on the skill or holds it, by the owner, or by the list for its asker; never past another's hold.
    const s = stateOf(id), holder = s ? holders.get(id) : undefined;
    if (s && pairedTask(s.task)) {
      to ??= CELL;
      if (to !== CELL) return refuse(400, "A paired task probes its cell only");
    }
    const hubs = !!s && (holder?.by === "hub" || ((!holder || holder.by === by) && stepOf(s) === "measure"));
    const beside = hubs && tree !== undefined && to === CELL && (listed || by === "owner" || holder?.by === by || workedOn(s, by));
    const refused = beside ? (mine(s) ? null : refuse(409, `it is ${s.task.hub}'s: probed there`)) : refusedTo(s, by, "probed");
    if (refused) return refused;
    if (stopOf(s)) return refuse(409, atStop(s));
    const step = stepOf(s);
    if (!beside && step !== "change" && step !== "look") return refuse(409, `it is ${step}: a probe is of the code as it is worked on`);
    if (to !== undefined && !LEVELS.includes(to)) return refuse(400, `its curriculum has no level "${to}": ${LEVELS.map((level) => `"${level}"`).join(", ")}`);
    // Settings set (`set`), to its cell alone: each a place under its skill's research tuning, what its look is given (`probe`), none within another's. Its first runs in fights take a design's points, each moment under one of many, and keep what they read as the code's: one point played on every moment, kept apart, is not theirs to play.
    const places = set && typeof set === "object" && !Array.isArray(set) ? Object.keys(set) : [];
    if (set !== undefined && (to !== CELL || design !== undefined || !places.length || places.length > 63 || !places.every((place) => PLACE.test(place) && place.startsWith("skill.tuning.")
      && (Number.isFinite(set[place]) || typeof set[place] === "boolean" || typeof set[place] === "string") && !places.some((other) => other.startsWith(`${place}.`)))))
      return refuse(400, `set: probed to "${CELL}" and with no design, up to 63 settings, each its place in the skill's Option under its research tuning ("skill.tuning.<setting>", none within another's) with the number, true, false or word set there`);
    const held = to === FIRST_RUNS ? unseen(s, root) : null;
    if (held) return refuse(409, `${held}. Its first runs are fights: a yes on its look comes before them`);
    if (to === FIRST_RUNS && !fightsOn(s)?.read) return refuse(409, "its baseline read no fights: the moments it would play are those fights'");
    if (design !== undefined && (to !== FIRST_RUNS || !Array.isArray(design) || !design.length || design.length > 63 || !design.every((one) => Array.isArray(one) && one.length === 3 && typeof one[0] === "string" && PLACE.test(one[0]) && Number.isFinite(one[1]) && Number.isFinite(one[2]) && one[1] !== one[2])))
      return refuse(400, `design: with "to": "${FIRST_RUNS}", up to 63 settings, each [its place in the skill's Option ("skill.tuning.<setting>", "aim.<setting>"), its low, its high]`);
    if (to === FIRST_RUNS && design === undefined && repo.worktreeKey() === s.baseline.code) return refuse(409, "the working tree is its baseline's code: its moments are its baseline's own, with none to set them beside");
    // A worktree of this repository's, standing unchanged on a commit of main's (`treeRefusal`): its cell's trials played there, set beside its baseline's, with nothing of the main tree touched.
    const trees = repo.worktrees();
    const inTree = tree === undefined ? null : trees.find((one) => one === resolve(root, String(tree))) ?? null;
    if (tree !== undefined && (!inTree || to !== CELL)) return refuse(400, `tree: a worktree of this repository's (${trees.map((one) => relative(root, one).replaceAll("\\", "/")).join(", ") || "none"}), probed to "${CELL}"`);
    const off = inTree ? repo.treeRefusal(inTree) : null;
    if (off) return refuse(400, off);
    // Settings are set on committed code: no file its look reads changed and not committed in the main tree, where it is played there.
    const dirty = set === undefined || inTree ? [] : repo.uncommitted();
    if (dirty.length) return refuse(400, `${dirty.join(", ")} changed and not committed: settings are set on committed code alone`);
    // A trace: up to 64 of its cell's trials by name, each step's value (every `every`th) at up to forty dotted paths of the case's state (`playTrial`'s `trace`). What a gate did tick by tick, read without playing by hand; and a reading over every trial the cell's own values do not hold.
    const words = (x, most) => Array.isArray(x) && x.length > 0 && x.length <= most && x.every((one) => typeof one === "string" && one.length > 0 && one.length <= 200);
    // And which draw of a trial it traces (`trace.draws`, by the trial's name; its first where it names none): a whole number from 0, which the look holds under its cell's draws.
    const drawn = (x) => x === undefined || (x !== null && typeof x === "object" && !Array.isArray(x) && Object.entries(x).every(([trial, draw]) => trace.trials.includes(trial) && Number.isInteger(draw) && draw >= 0));
    if (trace !== undefined && (to !== CELL || trace === null || typeof trace !== "object" || !words(trace.trials, 64) || !words(trace.paths, 40) || (trace.every !== undefined && !(Number.isInteger(trace.every) && trace.every >= 1)) || !drawn(trace.draws)))
      return refuse(400, `trace: probed to "${CELL}", { trials: [up to 64 of its trials' names], paths: [up to 40 dotted paths of a case's state: world, script, body, mind, senses], every: <each how many steps, 1 where none>, draws: { <one of those trials>: <which of its draws is traced, from 0 to under its cell's draws; its first where none> } }; its trace.json holds the names that state holds, to find a path by`);
    // Another cell of the table's, to its cell alone (`probe`'s `named`): a cell no look knows fails as the look does.
    if (cell !== undefined && (typeof cell !== "string" || !/^[a-z][a-z0-9-]*$/.test(cell) || cell === s.task.cell || to !== CELL))
      return refuse(400, `cell: another cell of the table's than its own ("${s.task.cell}"), probed to "${CELL}"`);
    // At another rate than the game's (`hz`, the look's `--hz`), to its cell alone: what a confirmation's finer rate does to it.
    if (hz !== undefined && (!Number.isInteger(hz) || hz < 60 || hz > 960 || to !== CELL))
      return refuse(400, `hz: the rate its cell's trials are played at, a whole number of steps a second from 60 to 960, probed to "${CELL}"`);
    // At more sets of its trials' draws (`sets`, the look's `--draw-set`), to its cell alone: its first set is the one a probe plays, each later one further draws of the same trials.
    if (sets !== undefined && (!Number.isInteger(sets) || sets < SETS_LEAST || sets > SETS_MOST || to !== CELL || design !== undefined))
      return refuse(400, `sets: how many sets of its cell's trials' draws are played, a whole number from ${SETS_LEAST} to ${SETS_MOST}, probed to "${CELL}" and with no design`);
    // Beside an earlier probe's kept trials (`beside`, that probe's `kept`), to its cell alone: a drill this task keeps, of this probe's cell and rate (`drillKey`'s every key there, with any settings).
    if (against !== undefined && (to !== CELL || design !== undefined || typeof against !== "string" || !new RegExp(`^${drillKey("[0-9a-f]+", { cell: cell ?? null, hz: hz ?? null })}(-set-[0-9a-f]+)?$`).test(against) || !keptEach(id, against)))
      return refuse(400, `beside: the "kept" of an earlier probe of this task to "${CELL}", on this probe's cell and at its rate (its trials, .tmp/hub/${id}/drill-<kept>.json), probed to "${CELL}" and with no design`);
    if (!beside) holders.delete(id);
    return answer(200, { key: probeQueued(id, by, { to: to ?? null, design: design ?? null, tree: inTree, trace: trace ?? null, cell: cell ?? null, hz: hz ?? null, set: set ?? null, sets: sets ?? null, beside: against ?? null }) });
  }

  const workflow = {
    /** Every skill task, as this hub sees it (`shown`); a closed one by what it was and its facts alone, as reading the code to place it takes seconds. */
    list: () => {
      const all = skillTasks(facts()), code = all.some((s) => !s.closed) ? codeKey() : null;
      return all.map((s) => {
        if (!s.closed) return shown(s, code);
        const { task: id, body, variation, cell, hub } = s.task;
        return { id, workflow: "skill", step: "closed", holder: holders.get(id) ?? null, mine: mine(s), error: errors.get(id) ?? null, input: { body, variation, cell, hub }, facts: s.facts };
      });
    },
    has: (id) => stateOf(id) !== null,
    /** A task as it stands, for a page to show: nothing asked for or queued by reading it. */
    seen: (id) => { const s = stateOf(id); return s.closed ? shown(s, s.baseline?.code ?? "") : shown(s); },
    /** A task as it stands; read at "measure", the measure it waits on is queued (as `take` does), unless the last one stopped on an error other than a file not committed (`unclean`). */
    get: (id) => {
      const s = stateOf(id);
      if (mine(s) && (!errors.has(id) || waiting.has(id)) && stepOf(s) === "measure") queue(id);
      else readFights(s);
      return answer(200, shown(stateOf(id)));
    },

    /**
     * **Go on where the hub stopped**, asked by name (`POST /resume`), never by its starting: a
     * hub started plays, writes and commits nothing (the owner: "starting the hub must not start
     * any work"). It asks again each probe asked and not ended (`keptProbes`) that neither waits nor plays, carries a verdict
     * to a look that shows strips already judged (`carryKept`, `carryLook`), goes on with a search
     * or a write under way, and reads the fights of a task ready to tune (`readFights`). A task
     * whose code has moved is not measured by it: its measure is about an hour, and waits until
     * someone works the task (it is read by itself, `get`, or taken). The jobs it queued.
     */
    resume: () => {
      for (const [key, { id, by, ...asked }] of probesAsked.entries()) {
        if (jobs.has(key) || began.has(key)) continue;
        probesAsked.delete(key);
        probeQueued(id, by, { ...asked, tree: asked.tree === null ? null : resolve(root, asked.tree) });
      }
      const code = codeKey();
      for (const s of skillTasks(facts())) {
        if (!mine(s) || carryLook(s.task.task)) continue;
        carryKept(s.task.task);
        const step = stepOf(s);
        if (step === "tune" && s.tuning) queueJob(s.task.task, "search", runSearch);
        else if (step === "tune") queueJob(s.task.task, "write", writeBest);
        else readFights(s);
      }
      void playList();
      return answer(200, { queued: [...jobs.values()], ...(probeList.some((one) => !one.answer) ? { listed: probeList.filter((one) => !one.answer).length } : {}) });
    },

    /**
     * Open a task on `body`'s `variation`, read on its table cell `cell` (any cell of the table's, the
     * drill it is judged on); held to `bar` where one is given (`Bar`), its `note` saying on whose
     * word, in their words: a bar is the owner's; judged on its `feet` where they are named (`SkillTask.feet`); its
     * `requirements` what was asked of it, in the words of whoever asked.
     */
    open({ by, body, variation, cell, loadout, hours, requirements, bar, maxUntouched, note, feet, regression, rising }) {
      if (![body, variation, cell].every((x) => typeof x === "string" && x) || !variation.includes("/"))
        return refuse(400, "a skill task needs { by, workflow: \"skill\", body, variation: \"skill/variation\", cell }: npm run look's arguments");
      if (!asRequirements(requirements)) return refuse(400, `${REQUIRED}. It closes done only once each is shown met in the game`);
      if (loadout !== undefined && !(Array.isArray(loadout) && inFocus({ body, loadout }))) return refuse(400, "loadout: what its fighters hold, [left, right], of a fighter of hub/focus.json");
      const open = skillTasks(facts()).find((s) => !s.closed && s.task.body === body && s.task.variation === variation);
      if (open) return refuse(409, `${open.task.task} is open on ${body}'s ${variation}, on ${open.task.hub}`);
      const at = now(), due = dueOf(at, hours);
      if (!due) return refuse(400, NO_HOURS);
      const before = stoppedBefore(facts(), body, variation);
      if (bar != null) {
        const number = (x) => typeof x === "number" && Number.isFinite(x);
        if (typeof bar !== "object" || typeof bar.against !== "string" || !number(bar.within) || bar.within <= 0 || !number(bar.share) || bar.share <= 0 || bar.share > 1 || Object.keys(bar).length !== 3)
          return refuse(400, "a bar is { against: <a fighter of the record>, within: <seconds of the bout>, share: <of its bouts against it, above 0 to 1> }");
        const unfit = barRefusal(facts(), bar.against, variation);
        if (unfit) return refuse(400, `a bar's opponent is a fighter the task can be read against: ${unfit}`);
      }
      if (maxUntouched !== undefined && (!Number.isFinite(maxUntouched) || maxUntouched < 0))
        return refuse(400, "maxUntouched must be a nonnegative number of falls with nothing touching per holder bout");
      if ((bar || maxUntouched !== undefined) && (typeof note !== "string" || !note.trim()))
        return refuse(400, "give the owner's words for the bar or fall limit in note");
      if (feet != null && (!Array.isArray(feet) || !feet.length || feet.some((name) => !Object.hasOwn(FEET, name))))
        return refuse(400, `a task judged on its feet names the readings it is judged on: { feet: [...] }, of ${Object.keys(FEET).join(", ")}`);
      const id = `${body}-${variation.replace("/", "-")}-${Date.now().toString(36)}`;
      // Its panel is read with it open: from here a fighter holding its variation is not rated (`developing`).
      const opening = { type: "skill-task", at, by, task: id, hub: HUB, body, variation, cell, ...(loadout ? { loadout } : {}), requirements: requirements.map((one) => one.trim()), due, ...(before ? { follows: before.task.task } : {}) };
      if (rising != null && (typeof rising !== "object" || Array.isArray(rising))) return refuse(400, "Give rising as an object");
      const plan = rising && risePlan({ ...opening, bar, maxUntouched, feet, regression }, by, rising);
      if (plan && plan.status !== 200) return plan;
      const panel = plan ? [] : strongest([...facts(), opening], body, bar?.against, inFocus);
      if (!plan && !subjectsOf(facts(), { ...opening, panel, bar }).length)
        return refuse(409, `no fighter on ${body} is on the frontier beside another to fight: a skill is read on one with it and without it, against the frontier's strongest; propose them in the ratings task first`);
      const task = { ...opening, panel, ...(feet ? { feet } : {}), ...(bar ? { bar: { against: bar.against, within: bar.within, share: bar.share } } : {}),
        ...(maxUntouched !== undefined ? { maxUntouched } : {}), ...(bar || maxUntouched !== undefined ? { note: note.trim() } : {}) };
      const repair = regression && pinRegression(store, played, task, { ...regression, by, note }, now());
      if (repair?.error) return refuse(400, repair.error);
      record(task);
      if (plan) record(plan.body);
      if (repair) record(repair);
      commitRecord(`${id} opened: ${body}'s ${variation} on its ${cell} cell`
        + (plan ? ", judged on paired rises" : `, judged on and against ${panel.join(", ")}`)
        + (feet ? `; judged on its feet (${feet.join(", ")}) and its fights` : "")
        + (maxUntouched !== undefined ? `; at most ${maxUntouched} falls with nothing touching per holder bout` : "")
        + (bar ? `; its bar, ${bar.against} beaten within ${bar.within} s in ${Math.round(bar.share * 100)}% of its bouts against it` : ""));
      queue(id);
      return answer(200, shown(stateOf(id)));
    },

    /** Pin a repair on an open task, or read it without queuing any work. A pending change
     * left by an interrupted measure is still measured on the next task read. */
    regression(id, request) {
      const s = stateOf(id);
      if (!request) return s.task.regression ? answer(200, readRegression(store, played, repo, s)) : refuse(409, "No regression pinned");
      if (!mine(s) || s.closed || pairedTask(s.task) || s.tuning || s.candidate || queued.has(id) || hubWorks.has(id)
        || [...jobs.values()].some(job => job.endsWith(` ${id}`)))
        return refuse(409, "Pin once on an open task here with no hub job running or queued");
      const repair = pinRegression(store, played, s.task, request, now());
      if (repair.error) return refuse(400, repair.error);
      record(repair);
      commitRecord(`${id}: paired regression against ${repair.commit.slice(0, 9)}`);
      return answer(200, shown(stateOf(id)));
    },

    entangled(id, request) { return workflow.rises(id, request, true); },

    /** First POST fixes the old ranking on a registered way up. Later POSTs play
     * the training twins or confirm once per code. A GET never starts work. */
    rises(id, request, contact = false) {
      const s = stateOf(id), { rising } = s.task;
      const busy = queuedJob(`rises ${id}`) || running.get(id)?.includes("rises") === true;
      if (!request) {
        if (!rising) return refuse(409, "No paired rise task");
        const trace = s.facts.findLast(e => e.type === "rises" && e.trace && e.trace.dir.includes("/entangled-") === contact);
        if (contact) {
          const file = trace && join(root, trace.trace.dir, "trace.json");
          const summary = file && !trace.failed && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).summary : null;
          return answer(200, { rising, busy, trace, summary });
        }
        const last = confirm => s.facts.findLast(e => e.type === "rises" && !e.trace && e.confirm === confirm);
        return answer(200, { rising, busy, training: last(false), confirmation: last(true), trace,
          ...s.closed ? { met: s.facts.findLast(e => e.type === "closed").met } : riseGate(s) });
      }
      const { by, confirm = false, hz } = request;
      if (hz !== undefined && (!rising || confirm || contact && request.shoves === undefined || ![120, 480].includes(hz)))
        return refuse(400, "Choose 120 or 480 Hz for training, training traces or paired shoves only");
      let { trials } = request, source;
      if (contact && !rising?.control) return refuse(409, "Use a paired rise task with a named control");
      if (contact && request.shoves !== undefined) {
        const { shoves, opponent = s.task.body } = request;
        if (confirm || ["fighter", "against", "gap", "left", "legs", "after", "commit", "trials", "paired"].some(k => k in request)
          || !isBodyModel(opponent) || !Array.isArray(shoves) || !shoves.length || shoves.length > 4
          || shoves.length !== new Set(shoves).size || shoves.some(n => ![1, 2, 3, 4].includes(n)))
          return refuse(400, "Choose distinct shoves from 1 to 4 and optionally an opponent body, without a recorded start");
        source = { fighter: s.task.body, opponent, left: true, legs: true, after: 0, shoves };
        trials = shoves.map(n => `shove ${n} vs ${opponent}`);
      } else if (contact) {
        const { fighter, against, gap, left, legs = false, after = 0, commit } = request;
        if (confirm || trials !== undefined || request.paired !== undefined || typeof fighter !== "string" || typeof against !== "string"
          || !Number.isFinite(gap) || typeof left !== "boolean" || typeof legs !== "boolean" || !Number.isFinite(after) || after < 0
          || commit !== undefined && (typeof commit !== "string" || !/^[0-9a-f]{7,40}$/.test(commit)))
          return refuse(400, "Give fighter, against, gap and left from a saved bout, optionally legs, after and commit");
        const play = facts().findLast(e => e.type === "lapses" && e.fighter === fighter && e.opponents.includes(against)
          && !e.tree && !e.changed?.length && !e.dither && (!commit || e.commit.startsWith(commit))
          && e.configurations?.[fighter]?.body === s.task.body && e.configurations?.[against]
          && boutsOf(e)?.some(b => b.opponent === against && b.gap === gap && b.left === left));
        if (!play) return refuse(404, "No matching undithered main-game lapses bout for this body");
        source = { fighter: play.configurations[fighter], opponent: play.configurations[against], gap, left, legs, after,
          commit: play.commit, at: play.at };
        trials = [`${fighter} vs ${against} ${gap} ${left ? "left" : "right"} after ${after}${legs ? " legs" : ""}`];
      }
      if (trials === undefined && ["every", "seconds", "strips", "paired"].some(k => k in request))
        return refuse(400, "Give trials for a short training trace");
      if (!mine(s) || s.closed || s.tuning || s.candidate || queued.has(id) || hubWorks.has(id)
        || [...jobs.values()].some(job => job.endsWith(` ${id}`)))
        return refuse(409, "Use an open task here with no hub job running or queued");
      if (holders.get(id) || by !== s.task.by && by !== rising?.by) {
        const refused = refusedTo(s, by, "read");
        if (refused) return refused;
      }
      if (!rising) {
        const plan = risePlan(s.task, by, request);
        if (plan.status !== 200) return plan;
        const { control, isolated } = plan.body;
        record(plan.body);
        commitRecord(`${id}: judge the whole rise against ${isolated ? control + " alone" : control ? control + " first" : "the previous route"}`);
        return plan;
      }
      const reader = contact ? contactCode : risingCode, code = reader.worktreeKey();
      if (typeof confirm !== "boolean" || request.control !== undefined || request.isolated !== undefined)
        return refuse(400, "The comparison is fixed. Request a training run, a trace or confirmation");
      let trace;
      if (trials !== undefined) {
        const { every = 0.1, seconds = 6, strips = false, paired = contact } = request;
        if (confirm || !Array.isArray(trials) || !trials.length || trials.length > 4 || trials.length !== new Set(trials).size
          || trials.some(t => typeof t !== "string" || !t.trim()) || ![0.05, 0.1].includes(every)
          || !Number.isFinite(seconds) || seconds <= 0 || seconds > FALL_CAP
          || typeof strips !== "boolean" || typeof paired !== "boolean" || paired && !rising.control)
          return refuse(400, `Trace 1–4 training trials by name, every 0.05 or 0.1 s, up to ${FALL_CAP} seconds. Paired traces need a named control`);
        if (code !== reader.codeKey()) return refuse(409, "Commit the code before tracing");
        trace = { dir: `.tmp/hub/${id}/${contact ? "entangled" : "rise"}-${Date.now().toString(36)}`, trials, every, seconds, strips, paired };
      }
      if (confirm) {
        const why = riseRefusal(s, code);
        if (why) return refuse(409, why);
        const kept = confirmedRise(s, code);
        if (kept) return answer(200, kept);
      }
      holders.delete(id);
      queueJob(id, "rises", () => playRises(s, { by, code, confirm, hz, trace, source }));
      return answer(202, { code, confirm, hz, trace, then: `GET /tasks/${id}/${contact ? "entangled" : "rises"}` });
    },

    take(id, by) {
      const s = stateOf(id), holder = holders.get(id);
      if (!mine(s)) return refuse(409, `it is ${s.task.hub}'s: taken there`);
      // Taken again by its holder: an agent started again goes on where it was.
      if (holder && holder.by !== by) return refuse(409, `${holder.by} holds it`);
      const step = stepOf(s);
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
      if (stopOf(s)) return refuse(409, atStop(s));
      let sha;
      try { sha = repo.git(["rev-parse", "--verify", `${commit}^{commit}`]); } catch { return refuse(400, `no commit ${commit}`); }
      const parents = repo.git(["rev-list", "--parents", "-n", "1", sha]).split(" ").slice(1), touched = repo.git(["diff-tree", "--no-commit-id", "--name-only", "-r", "-z", sha]).split("\0").filter(Boolean);
      if (parents.length !== 1) return refuse(400, "one commit, not a merge");
      if (!repo.isAncestor(sha, "HEAD")) return refuse(400, `${sha.slice(0, 9)} is not on the branch checked out here`);
      // Made on the code measured, or on a commit since it: the others' commits since then, before it and after, are named with it, as its measure reads them too.
      const from = codeKey(parents[0]) === s.baseline.code ? parents[0] : repo.isAncestor(s.baseline.commit, parents[0]) ? s.baseline.commit : null;
      if (!from) return refuse(400, `its parent is not the code the hub measured (${s.baseline.commit.slice(0, 9)}) nor a commit since it: make it on that`);
      const since = repo.git(["rev-list", `${from}..HEAD`]).split(/\s+/).filter((one) => one && one !== sha);
      // What it changes is what differs from the code measured: a file it puts back as it was there (one its own earlier commit since touched) it does not change.
      const net = new Set(repo.git(["diff", "--name-only", "-z", s.baseline.commit, sha]).split("\0").filter(Boolean)), changes = touched.filter((file) => net.has(file));
      if (!changes.length || changes.some(notCode)) return refuse(400, "a change changes code, and no hub file or look");
      if (changes.some(refereeing)) return refuse(400, `a skill's change changes nothing that measures or judges it (REFEREE, hub/recipe.mjs): ${changes.filter(refereeing).join(", ")}. A defect there is reported on the task: POST /tasks/${id}/report { "by", "note" }`);
      const dirty = repo.uncommitted();
      if (dirty.length) return refuse(400, `${dirty.join(", ")} changed and not committed: the hub measures committed code alone`);
      const besides = since.length ? ` (read with ${since.length} other commit${since.length === 1 ? "" : "s"} since the code measured: ${since.map((one) => one.slice(0, 9)).join(", ")})` : "";
      record({ type: "changed", at: now(), by, task: id, commit: sha, note: note.trim() + besides });
      commitRecord(`${id}: ${by}'s ${sha.slice(0, 9)} to measure`);
      holders.delete(id);
      queue(id);
      return answer(200, shown(stateOf(id)));
    },

    /**
     * A verdict on the code as kept, or at its look on a search's best, by one that has not worked
     * on the task's skill (`workedOn`), held or not: written as its look's `verdict.md` and
     * committed. A no names which requirement the motion fails (`fails`); what else is wrong with it (`besides`) is kept and holds nothing back.
     * A no is the agent's to act on, and holds its fights, its runs and its close as done back (`unseen`); one on a search's best, a yes or a no,
     * writes it.
     */
    verdict(id, { by, looks, motion, better, fails, besides, note, look }) {
      const s = stateOf(id);
      if (!s) return refuse(404, "no such task");
      if (!mine(s)) return refuse(409, `it is ${s.task.hub}'s: looked at there`);
      // Every verdict on the head punch was its own agent's on its own work, and every one was yes.
      if (workedOn(s, by)) return refuse(409, `${by} has changed or probed it: its look is judged by one that has not, `
        + "a fresh agent given only its strips, how a person does the motion and what was asked of it, its own name its by");
      if (!s.requirements.length) return refuse(409, `nothing says what was asked of it, so nothing says what to look for: POST /tasks/${id}/required { "by", "requirements" } first`);
      const asked = s.requirements.map((one) => JSON.stringify(one)).join(", ");
      if (typeof looks !== "boolean") return refuse(400, `say whether whoever asked for this would know it as what they asked for (${asked}): { looks: true or false }`);
      if (!looks && !(Array.isArray(fails) && fails.length && fails.every((one) => s.requirements.includes(one))))
        return refuse(400, `a no names what was asked for and is not there, word for word: { fails: [one or more of ${asked}] }. Anything else wrong with it goes in { besides }, and is no reason for a no`);
      if (besides !== undefined && typeof besides !== "string") return refuse(400, "besides: what else is wrong with it, in words");
      if (!looks && typeof motion !== "boolean") return refuse(400, "say whether, however rough, it is recognisably the motion: { motion: true or false }");
      const pair = look === undefined && stepOf(s) === "look" ? pairOf(s).map(idOf) : [];
      if (pair.length && better !== null && !pair.includes(better)) return refuse(400, `say which of the two looks of its "pair" shows the motion better: { better: "${pair.join('" or "')}", or null for neither }`);
      const rough = { ...(looks ? {} : { motion, fails }), ...(besides?.trim() ? { besides: besides.trim() } : {}), ...(pair.length ? { pair, better } : {}) };
      if (typeof note !== "string" || !note.trim()) return refuse(400, "say what the frames show: { note }");
      // A verdict on a look the task measured, named (`look`), at any step: its looker's reading of strips a commit since sent back to measure was refused and lost (its-way's 476f3d1753a9, strides' a08e48b8c450). It stands on that look's frames; a search waits on one of the code as it stands.
      if (look !== undefined) {
        // Named by its folder or by its id alone, as the record's words name a look.
        const measured = s.facts.findLast((f) => f.type === "measured" && f.look && (f.look === look || f.look.split("/").at(-1) === look));
        if (!measured) return refuse(400, `look: one of the looks ${id} measured, by its id or its folder, not ${look}`);
        const named = measured.look;
        writeVerdict(s, named, named.split("/").at(-1), { by, looks, note, ...rough, counted: measured });
        record({ type: "verdict", at: now(), by, task: id, look: named, looks, ...rough, note: note.trim(), ...shownBy(named) });
        commitRecord(`${id}: ${named.split("/").at(-1)} ${looks ? "looks like the motion" : "does not look like the motion"}`);
        return answered(id);
      }
      const step = stepOf(s);
      if (step !== "look" && step !== "change") return refuse(409, `it is ${step}: a verdict is on a code measured and kept, or on a look it measured, named by its id: { look }`);
      if (step === "look" && s.candidate) {
        const { look: looked, lookCode: code, counted } = s.candidate;
        writeVerdict(s, looked, `${code}, its search's best`, { by, looks, note, ...rough, counted });
        record({ type: "verdict", at: now(), by, task: id, look: looked, looks, ...rough, note: note.trim(), candidate: true, ...shownBy(looked) });
        commitRecord(`${id}: its search's best ${looks ? "looks" : "does not look"} like the motion, to be written`);
        holders.delete(id);
        queueJob(id, "write", writeBest);
        return answered(id);
      }
      if (!s.baseline?.look) return refuse(409, "its look failed: there is nothing to look at");
      const { measured } = s.kept.at(-1);
      writeVerdict(s, measured.look, measured.look.split("/").at(-1), { by, looks, note, ...rough, counted: measured });
      record({ type: "verdict", at: now(), by, task: id, look: measured.look, looks, ...rough, note: note.trim(), ...shownBy(measured.look) });
      commitRecord(`${id}: ${looks ? "looks like the motion" : "does not look like the motion"}`);
      holders.delete(id);
      return answered(id);
    },

    /** What was asked of the skill since its task opened, added to its `requirements` by anyone, in the words of whoever asked. */
    required(id, { by, requirements }) {
      const s = stateOf(id);
      if (s.closed) return refuse(409, "it is closed");
      if (!asRequirements(requirements)) return refuse(400, REQUIRED);
      const asked = requirements.map((one) => one.trim()).filter((one) => !s.requirements.includes(one));
      if (!asked.length) return refuse(409, "it is asked for already");
      record({ type: "required", at: now(), by, task: id, requirements: asked });
      commitRecord(`${id}: asked of it too: ${asked.join("; ")}`);
      return answer(200, shown(stateOf(id)));
    },

    /** One of its requirements shown met by its motion as it stands: `evidence`, pictures or videos taken in the game, copied beside its look, and what they show (`note`). */
    met(id, { by, requirement, evidence, note }) {
      const s = stateOf(id);
      if (!mine(s)) return refuse(409, `it is ${s.task.hub}'s: shown there`);
      if (s.closed) return refuse(409, "it is closed");
      if (!s.requirements.includes(requirement)) return refuse(400, `requirement: one of its own, word for word: ${s.requirements.map((one) => JSON.stringify(one)).join(", ") || "it has none yet"}`);
      const held = moved(s) ? "its code as it stands is not measured" : unseen(s, root);
      if (held) return refuse(409, `${held}. A yes on its look comes before what it is asked is shown met`);
      const files = Array.isArray(evidence) ? evidence.map((one) => resolve(root, String(one))) : [];
      const wrong = files.filter((file) => !EVIDENCE.includes(extname(file).toLowerCase()) || !existsSync(file) || !statSync(file).size);
      if (!files.length || wrong.length) return refuse(400, `evidence: pictures or videos taken in the game (${EVIDENCE.join(", ")}), each a file that is there${wrong.length ? `, not ${wrong.join(", ")}` : ""}`);
      if (typeof note !== "string" || !note.trim()) return refuse(400, "say what they show of it: { note }");
      const { look } = s.baseline, stamp = Date.now().toString(36), kept = files.map((file, k) => `${look}/met-${stamp}-${k}${extname(file).toLowerCase()}`);
      files.forEach((file, k) => copyFileSync(file, join(root, kept[k])));
      record({ type: "met", at: now(), by, task: id, requirement, look, evidence: kept, note: note.trim() });
      commitRecord(`${id}: shown met by ${by}: ${requirement}`);
      return answer(200, shown(stateOf(id)));
    },

    /** Tune the skill: its search begun on the code kept (`search` one of its variation's by name, its first where none is named), by the owner or whoever holds it (`generations` a count in place of its plateau, `hours` its budget in place of `BUDGET_HOURS`). */
    tune(id, { by, search: named, generations, hours }) {
      const s = stateOf(id);
      if (pairedTask(s.task)) return refuse(409, "A paired task uses its own check");
      const searches = searchesOf(s.task.variation), search = named ?? searches[0] ?? null, refused = refusedTo(s, by, "tuned");
      if (refused) return refused;
      const step = stepOf(s);
      if (stopOf(s)) return refuse(409, atStop(s));
      if (moved(s)) return measureFirst(s);
      if (step !== "change") return refuse(409, `it is ${step}: a search begins on a code kept and looked at`);
      if (!search) return refuse(409, `${s.task.variation} has no search: one is added to SEARCHES (research/skills/skill-search.mjs) as a change`);
      if (!searches.includes(search)) return refuse(400, `search: one of ${s.task.variation}'s (${searches.join(", ")}), or none for its first`);
      const unready = unreadyToTune(s);
      if (unready) return refuse(409, unready);
      if (generations !== undefined && !(Number.isInteger(generations) && generations > 0)) return refuse(400, "generations: a count, or none for its plateau");
      if (refusedHours(hours)) return refusedHours(hours);
      const out = `.tmp/hub/${id}/search-${Date.now().toString(36)}.json`;
      record({ type: "tuning", at: now(), by, task: id, code: s.baseline.code, search, out, ...(generations ? { generations } : {}), ...(hours ? { hours } : {}) });
      commitRecord(`${id}: its search (${search}) begun by ${by}${generations ? `, ${generations} generations` : ", to its plateau"}, within ${hours ?? BUDGET_HOURS} h`);
      holders.delete(id);
      queueJob(id, "search", runSearch);
      return answer(200, shown(stateOf(id)));
    },

    /** Run a task's mirror (at `bouts` where asked) or its trial, or an install run of a task whose search has ended where its variation has one, or one that prices it (`RUNS`), by whoever holds it or the owner, in the recipe's order, within `hours` in place of `BUDGET_HOURS`. */
    install(id, { by, run: name, hours, bouts, starts }) {
      const s = stateOf(id);
      if (pairedTask(s.task)) return refuse(409, "A paired task uses its own check");
      const asked = [...RUNS.filter((one) => !INSTALL.includes(one)), ...installOf(s)], step = asked.find((one) => one.run === name), refused = refusedTo(s, by, "installed");
      if (refused) return refused;
      if (!step && RUNS.some((one) => one.run === name)) return refuse(409, `${name} is not asked of ${s.task.variation}: ${INSTALL.find((one) => one.run === name)?.of ? `it is ${INSTALL.find((one) => one.run === name).of.join(" and ")}'s` : "it makes no Option of the Mind, so it has no price of its own"}`);
      if (!step) return refuse(400, `run: one of ${asked.map((one) => one.run).join(", ")}`);
      const at = stepOf(s);
      if (at !== "change") return refuse(409, `it is ${at}: a run is on a code kept and looked at`);
      if (moved(s)) return measureFirst(s);
      const held = unseen(s, root);
      if (held) return refuse(409, `${held}. A yes on its look comes before every run`);
      if (INSTALL.some((one) => one.run === step.run) && !step.prices && searchOf(s.task.variation) && !s.facts.some((f) => f.type === "tuned")) return refuse(409, "it is not tuned: its search ends before it is installed (the recipe's step 4)");
      if (step.mirror ? mirrorRefusal(bouts) : bouts !== undefined) return refuse(400, step.mirror ? mirrorRefusal(bouts) : "bouts: its mirror's alone");
      if (starts !== undefined && (name !== FINISH || !Number.isInteger(starts) || starts <= GAPS.length || starts > 1 + 1000 * (GAPS.at(-1) - GAPS[0]))) {
        return refuse(400, "starts: only the finish may request a larger grid than the league, at most one gap per millimetre");
      }
      // Its mirror is how whole bouts are asked for where its fights cannot tell, so it waits on nothing they say.
      const lost = step.prices || step.mirror ? null : notWinning(fightsOn(s), s.task.trade, wholeOf(facts(), s, codeKey));
      if (lost) return refuse(409, lost);
      const missing = step.after.filter((before) => !ranOf(s, before)), unmet = missing.filter((before) => unmetOf(s, before));
      if (unmet.length) return refuse(409, `its ${unmet.join(", ")} found it fighting no better than the fighter it was made from: develop it until it does, then run ${unmet.join(", ")} again`);
      if (missing.length) return refuse(409, `${missing.join(", ")} first: the recipe's order`);
      const why = step.refuses?.({ entrant: entrantOf(s.task) }, exported);
      if (why) return refuse(409, why);
      const dirty = repo.uncommitted();
      if (dirty.length) return refuse(400, `${dirty.join(", ")} changed and not committed: a run is on committed code alone`);
      if (refusedHours(hours)) return refusedHours(hours);
      holders.delete(id);
      queueJob(id, `run ${name}`, (task) => runInstall(task, step, by, hours ?? BUDGET_HOURS, { bouts, starts }));
      return answer(200, shown(stateOf(id)));
    },

    /** Measure the task again on the code as it stands, for whoever holds it or the owner: a baseline anew, where another's change it is to be read without has landed. */
    measure(id, { by }) {
      const s = stateOf(id), refused = refusedTo(s, by, "measured"), step = stepOf(s);
      if (refused) return refused;
      if (step !== "change" && step !== "look") return refuse(409, `it is ${step}`);
      if (!moved(s)) return refuse(409, "it was measured on this code");
      again.add(id);
      errors.delete(id);
      holders.delete(id);
      queue(id);
      return answer(200, shown(stateOf(id)));
    },

    /** Probe the working tree for whoever holds the task or the owner (`askProbe`): the task as it then stands, or its refusal. */
    probe(id, asked) {
      const got = askProbe(id, asked);
      return got.status === 200 ? answer(200, shown(stateOf(id))) : got;
    },

    /** Probes of task `id` asked as a list (`probes`: each a probe's body without its `by`), played one at a time after those asked before (`playList`). */
    probes(id, { by, probes }) {
      const s = stateOf(id);
      if (!mine(s)) return refuse(409, `it is ${s.task.hub}'s: probed there`);
      if (!Array.isArray(probes) || !probes.length || probes.length > LIST_MOST || !probes.every((one) => one && typeof one === "object" && !Array.isArray(one) && !("by" in one)))
        return refuse(400, `probes: up to ${LIST_MOST} probes, each as POST /tasks/${id}/probe takes it without its by: { to, cell, tree, trace, design, hz, set, sets, beside }`);
      const since = now();
      probeList.push(...probes.map((asked) => ({ task: id, by, asked, since })));
      saveList();
      void playList();
      return answer(202, { probes: probeList.filter((one) => !one.answer).map(shownListed), then: "GET /probes" });
    },

    /** The probes asked as lists (`probes`): those not answered, in the order they are played, each with where it stands (`standing`), and the newest answered, each with its answer; and whether the list is paused (`paused`: by whom and since when, or null). */
    probesListed: () => ({ paused: paused.get(), probes: probeList.map(shownListed), asked: askedShown() }),

    /**
     * Withdraw task `id`'s probes still waiting (`POST /tasks/<id>/withdraw`), those asked by its own route (`POST /tasks/<id>/probe`)
     * and those of the list (`probes`), each of these answered with who withdrew it: both are kept across restarts, so a probe asked in
     * an earlier session was asked again by a resume and played beside a search.
     */
    withdraw(id, { by }) {
      if (typeof by !== "string" || !by.trim()) return refuse(400, "say who withdraws them: { by }");
      const withdrawn = [], playing = [];
      for (const [key, one] of probesAsked.entries()) {
        if (one.id !== id) continue;
        if (began.has(key)) { playing.push(key); continue; }
        withdrawals.get(key)?.();
        withdrawals.delete(key);
        jobs.delete(key);
        probesAsked.delete(key);
        withdrawn.push(key);
      }
      for (const one of probeList) {
        if (one.task !== id || one.answer) continue;
        const key = one.key ?? `probe ${id} ${JSON.stringify([one.by, one.asked])}`;
        if (began.has(key)) continue;
        one.answer = { refused: `withdrawn by ${by}` };
        if (!withdrawn.includes(key)) withdrawn.push(key);
      }
      saveList();
      return answer(200, { withdrawn, playing });
    },

    /** Pause the list of probes, asked by `by` (`POST /probes/pause`): the probe in play ends and is answered, and the next waits, across the hub's restarts, until the list is played on. */
    pauseList(by) {
      if (typeof by !== "string" || !by.trim()) return refuse(400, "say who pauses it: { by }");
      if (paused.get()) return refuse(409, `it is paused, by ${paused.get().by} since ${paused.get().since}`);
      paused.set({ by, since: now() });
      return answer(200, workflow.probesListed());
    },

    /** Play the paused list of probes on, asked by `by` (`POST /probes/resume`). */
    resumeList(by) {
      if (typeof by !== "string" || !by.trim()) return refuse(400, "say who plays it on: { by }");
      if (!paused.get()) return refuse(409, "it is not paused");
      paused.set(null);
      void playList();
      return answer(200, workflow.probesListed());
    },

    /** Stop task `id`'s search or run where it is running: it ends failed, its file kept. */
    stop(id, by) {
      const child = searching.get(id);
      if (!child) return refuse(409, "no search of it is running here");
      stopping.set(id, by);
      child.kill();
      return answer(200, shown(stateOf(id)));
    },

    /** A defect of the hub's that whoever holds task `id` (or the owner) found, reported as a fact on it (`reported`), for whoever keeps the hub; its skill's work goes on. */
    report(id, { by, note }) {
      // A note alone (a defect of the hub, or a correction to a change's own report), it changes nothing measured: taken whoever holds the task, the hub's own measure too (a change refused as it was measured was named so).
      const s = stateOf(id);
      if (!s) return refuse(404, "no such task");
      if (!mine(s)) return refuse(409, `it is ${s.task.hub}'s: reported there`);
      if (typeof by !== "string" || !by.trim()) return refuse(400, "say who reports it: { by }");
      if (typeof note !== "string" || !note.trim()) return refuse(400, "say what is wrong and where: { note }");
      record({ type: "reported", at: now(), by, task: id, note: note.trim() });
      commitRecord(`${id}: ${by} reports: ${note.trim().split("\n")[0]}`);
      return answer(200, shown(stateOf(id)));
    },

    /**
     * Task `id`'s panel drawn again as a task opened now would have it (`strongest`), at the owner's
     * word alone: a panel is fixed so that a change can be set beside the code it changed, and one
     * drawn again at will would be chosen. Its code is then measured again against it. Fighters
     * named with it (`limp`) are recorded as not fighting back, on no panel from then on.
     */
    redraw(id, { by, note, limp = [] }) {
      const s = stateOf(id);
      if (pairedTask(s.task)) return refuse(409, "A paired task has fixed opponents");
      if (!mine(s)) return refuse(409, `it is ${s.task.hub}'s: drawn there`);
      if (by !== "owner") return refuse(409, "a task's panel is drawn again at the owner's word alone: it is fixed as the task opens");
      if (s.closed) return refuse(409, "it is closed");
      // A measure of it that waits is no work begun: it reads the panel as it begins (`measure`).
      if (holders.get(id)?.by === "hub" || [...jobs.values()].some((job) => job.endsWith(` ${id}`)) || s.pending || s.tuning) return refuse(409, "the hub is working on it: once it is done");
      // Those said with it not to fight back (`limp`) are on no panel from here on, this one's first.
      const said = typeof note === "string" && note.trim() ? { note: note.trim() } : {}, at = now();
      if (!Array.isArray(limp) || limp.some((fighter) => !facts().some((e) => e.type === "tried" && e.fighter === fighter))) return refuse(400, "limp: the fighters of the record that do not fight back, or none");
      const marked = limp.map((fighter) => ({ type: "limp", at, by, fighter, ...said })), known = [...facts(), ...marked];
      const { body, variation, bar } = s.task;
      const unfit = bar && barRefusal(known, bar.against, variation);
      if (unfit) return refuse(409, unfit);
      const panel = strongest(known, body, bar?.against, inFocus);
      if (panel.join() === s.task.panel.join()) return refuse(409, "its panel is as a task opened now would have it");
      if (!subjectsOf(known, { body, variation, panel, bar: s.task.bar }).length) return refuse(409, `no fighter of ${body} on the frontier with another to fight`);
      for (const fact of marked) record(fact);
      record({ type: "panel", at, by, task: id, panel, was: s.task.panel, ...said });
      commitRecord(`${id}: its panel drawn again, judged on and against ${panel.join(", ")} (was ${s.task.panel.join(", ")})${limp.length ? `; said not to fight back, on no panel from here on, ${limp.join(", ")}` : ""}`);
      holders.delete(id);
      queue(id);
      return answer(200, shown(stateOf(id)));
    },

    /**
     * The variations task `id`'s bodies have beside its own on its cell set (`Accompanying`), by whoever
     * holds it or the owner: `with`, each `skill/variation` of another skill than its own and of
     * each other (none, its cell's own), balance read on a walk its variation does not name. Its
     * code is measured again, looked at with them; its fights stand.
     */
    with(id, { by, with: beside, note }) {
      const s = stateOf(id), refused = refusedTo(s, by, "set");
      if (pairedTask(s.task)) return refuse(409, "A paired task has fixed fighters");
      if (refused) return refused;
      if (s.closed) return refuse(409, "it is closed");
      if (queued.has(id) || [...jobs.values()].some((job) => job.endsWith(` ${id}`)) || s.pending || s.tuning) return refuse(409, "the hub is working on it: once it is done");
      const skills = [s.task.variation, ...(Array.isArray(beside) ? beside : [])].map((one) => typeof one === "string" && /^[\w-]+\/[\w-]+$/.test(one) ? one.split("/")[0] : null);
      if (!Array.isArray(beside) || skills.includes(null) || new Set(skills).size < skills.length)
        return refuse(400, "with: the variations its bodies hold beside its own, each \"skill/variation\" of another skill than its own and of each other; [] for its cell's own");
      const said = typeof note === "string" && note.trim() ? { note: note.trim() } : {};
      record({ type: "with", at: now(), by, task: id, with: beside, ...said });
      commitRecord(`${id}: its bodies have ${beside.length ? beside.join(", ") : "nothing"} beside ${s.task.variation}: measured again`);
      holders.delete(id);
      queue(id);
      return answer(200, shown(stateOf(id)));
    },

    /**
     * Task `id`'s trade set at the owner's word alone (`Trade`): `cost`, the share of a bout its
     * skill may lose in fights for how it moves, from its next mirror, trial and finish on.
     */
    trade(id, { by, cost, note }) {
      const s = stateOf(id);
      if (pairedTask(s.task)) return refuse(409, "A paired task has fixed conditions");
      if (!mine(s)) return refuse(409, `it is ${s.task.hub}'s: set there`);
      if (by !== "owner") return refuse(409, "what a skill may cost in fights for how it moves is the owner's word alone");
      if (s.closed) return refuse(409, "it is closed");
      if (typeof cost !== "number" || !(cost >= 0 && cost < 0.5)) return refuse(400, "cost: the share of a bout it may lose, from 0 to under a half");
      const said = typeof note === "string" && note.trim() ? { note: note.trim() } : {};
      record({ type: "trade", at: now(), by, task: id, cost, ...said });
      commitRecord(`${id}: its trade set, ${cost} a bout in fights for how it moves`);
      return answer(200, shown(stateOf(id)));
    },

    /**
     * `reopened` a task closed, or `closed` one, by anyone but one that holds it not: done
     * (`met`) where its look says yes, each of its requirements is shown met, every install run is run and its finish met, else not
     * met, with why (`note`) and what was asked of it and is not shown met (`unmet`).
     */
    end(id, { by, note, hours }, type) {
      const s = stateOf(id), at = now(), due = type === "reopened" ? dueOf(at, hours) : undefined;
      // An end starts no work, so any hub that has the record closes any task; one opened again is measured by its own.
      if (type === "reopened" && !mine(s)) return refuse(409, `it is ${s.task.hub}'s: reopened there`);
      const holder = holders.get(id);
      if (holder && holder.by !== by) return refuse(409, `${holder.by} holds it`);
      if (type === "reopened" && !s.closed) return refuse(409, "it is not closed");
      if (due === null) return refuse(400, NO_HOURS);
      if (type === "reopened" && !s.task.panel) return refuse(409, "it was opened before a task's opponents were fixed as it opens: open a new task on its variation");
      if (type === "closed" && s.closed) return refuse(409, "it is closed");
      const regression = type === "closed" && s.task.regression ? readRegression(store, played, repo, s) : undefined;
      const gate = type === "closed" && s.task.rising ? riseGate(s) : regression;
      const left = type === "closed" && !gate ? toInstall(s, codeKey()) : [], why = typeof note === "string" ? note.trim() : "";
      const unmet = type === "closed" ? unmetRequirements(s) : [], held = type === "closed" ? unseen(s, root) : null;
      const lacks = [...unmet.map((one) => `not shown met: ${one}`), ...(type === "closed" && !s.requirements.length ? ["nothing says what was asked of it (POST /tasks/<id>/required)"] : []), ...(held ? [held] : []),
        ...(gate && !gate.met ? gate.reasons : []), ...(left.length ? [`${left.map((one) => one.run).join(", ")} to run${left.some((one) => unmetOf(s, one.run)) ? ", its finish not met" : ""}`] : [])];
      if (lacks.length && !why) return refuse(400, `not done. ${lacks.join(". ")}. Closed so, it is recorded not met; say why it ends here: { note }`);
      const rated = type === "closed" ? s.facts.findLast((f) => f.type === "ran" && f.run === FINISH && f.rated)?.rated : undefined;
      const met = type === "closed" ? !lacks.length : undefined;
      holders.delete(id);
      record({ type, at, by, task: id, ...(due ? { due } : {}), ...(met === undefined ? {} : { met }), ...(regression ? { regression } : {}), ...(unmet.length ? { unmet } : {}), ...(why ? { note: why } : {}) });
      const done = s.task.rising ? "paired rises met" : regression ? "paired regression met" : `done, it fights better (the record ${rated?.record?.rating})`;
      commitRecord(`${id} ${type} by ${by}${met === undefined ? "" : met ? `: ${done}` : `, not met${unmet.length ? `; asked for and not shown: ${unmet.join("; ")}` : ""}: ${why.split("\n")[0]}`}`);
      if (type === "reopened") queue(id);
      return answer(200, shown(stateOf(id)));
    },

    /** Close each open task of this hub's whose time is up (`upOf`). One the hub is at work on is closed as that work ends, its search or run stopped. */
    overdue() {
      for (const s of skillTasks(facts())) {
        const id = s.task.task, note = !s.closed && mine(s) ? upOf(s.task.due, now()) : null;
        if (!note) continue;
        if (hubWorks.has(id)) { if (searching.has(id)) workflow.stop(id, "hub"); continue; }
        holders.delete(id);
        workflow.end(id, { by: "hub", note }, "closed");
      }
    },
  };
  return workflow;
}
