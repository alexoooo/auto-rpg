/**
 * **The skill recipe as the hub runs it** (`docs/recipes/skill.md`): its mirror (`MIRROR`), its trial (`TRIAL`), its install runs (`INSTALL`),
 * how long a run the hub starts goes on (`STALL`), what whoever takes a task is asked to do
 * (`instruction`), where a task stands in it (`stagesOf`), and what referees it (`REFEREE`).
 */
import { unlanded } from "../src/app/hub/ratings.ts";
import { pairedTask, readNow, skillTasks } from "../src/app/hub/skill-task.ts";
import { balanceOf } from "../src/skills/locomotion/shared/measured.ts";
import { modelSpec } from "../src/core/bodies/models.ts";
import { withVariations } from "../src/core/bodies/spec/body.ts";
import { FIGHT_GATE, FIGHTS } from "./fights.mjs";

/**
 * **The referee's files**: what measures, judges and runs a skill, its look, its fights, the forks
 * they are read from, the references an install compares with, and the hub itself. A skill's
 * change touches none (`result` refuses one that does): a session developing a skill that changes
 * how it is judged judges itself (the head punch's: five changes to the punch, more than forty to
 * the hub and its reading). A defect it finds there it reports on the task (`report`). A code move
 * of these alone is the measuring changed: its holder has the task measured again on it. Among them is what the hub's own modules read
 * their rules from: the record (`src/app/hub/`: `judge`), the look gate, the trials a look plays
 * and where their feet went (`research/drill-trials.mjs`, `src/evaluation/feet.ts`, which a bout's
 * lapses read too), the fight record, and the walk the code's key is made by.
 */
export const REFEREE = Object.freeze(["hub/", ".claude/", "tests/hub-", "src/app/hub/", "src/evaluation/feet.ts", "research/look.mjs",
  "research/look-gate.mjs", "research/drill-trials.mjs", "research/rollouts.mjs",
  "research/rollout-pool.mjs", "research/rollout-worker.mjs", "research/option-fork-hook.mjs", "research/minds/record.mjs", "research/minds/entrants.mjs", ...FIGHTS,
  "scripts/closure.mjs", "scripts/fingerprint.mjs", "scripts/inventory.mjs"]);

/** Whether `path` is one of the referee's files (`REFEREE`). */
export const refereeing = (path) => REFEREE.some((one) => path.startsWith(one));

/**
 * **How many seconds an agent is told to wait on the hub's turn** (`GET /tasks/<id>?wait=`): under
 * the two minutes a Claude Code shell command is given unless it asks for more, which ends a
 * longer wait with no answer. A turn not over by then is waited on again.
 */
export const WAIT = 100;

/**
 * **How long a run the hub starts goes on**: a run that prints readings (a line
 * `{"reading": { judged, against, seconds }}` on its stderr: the score its result is judged on so
 * far, null before one is read; what that score must beat; its seconds in all) is ended once
 * `STALL` readings in a row have not raised the higher of the two, or once its seconds pass its
 * budget (`BUDGET_HOURS` where none is asked). Its first reading prices it (`priced`).
 */
export const STALL = 12, BUDGET_HOURS = 4;

/**
 * **When a task stops**: at this many changes measured in a row with none of them better, or this many machine hours, where it
 * was opened with none of its own. Of the 15 tasks with a change reported before it, 5 would have stopped so: what they did after
 * took 57 machine hours and gave none of the 32 better changes; after five in a row it still gave 6 of them.
 */
export const SAME_MOST = 8, TASK_HOURS = 16;

/**
 * Why task state `s` takes no more changes, and what it learnt, or null: `{ why, best, tried }`, `tried` each change
 * measured since it was last opened, what it was and what was said of it. A change the code moved past was never
 * measured and counts for nothing, and neither does what a run of the hub's wrote or a move of the code no one reported.
 */
export function stopOf(s) {
  const since = s.facts.slice(s.facts.findLastIndex((f) => f.type === "reopened") + 1), changed = new Map(), tried = [];
  let same = 0, seconds = 0;
  for (const f of since) {
    seconds += f.seconds ?? 0;
    if (f.type === "changed") changed.set(f.commit, f);
    const change = f.type === "judged" && f.kept ? changed.get(f.commit) : null;
    if (!change || ["run", "moved"].includes(change.by)) continue;
    const did = f.did ?? "better";
    tried.push({ commit: f.commit, note: change.note, did });
    same = did === "better" || f.progress === "better" ? 0 : same + 1;
  }
  const most = s.task.hours ?? TASK_HOURS, hours = seconds / 3600;
  const why = same >= SAME_MOST ? `${same} changes in a row and none better` : hours >= most ? `${hours.toFixed(1)} machine hours spent of its ${most}` : null;
  return why && { why, best: s.best?.commit ?? null, tried };
}

/** Whether `events` hold the reading `name`: a set of crypt runs or of moments, or a fighter's bouts with their lapses. */
const readingOf = (events, name) => events.some((e) => (e.type === "crypt" || e.type === "moments") && e.set === name || e.type === "lapses" && e.fighter === name);

/**
 * Why a task on `body`'s `variation` does not open with the `worth`, `cause` and `hours` given (`Worth`, `Cause`), or null. One
 * that follows a stopped task (`stoppedBefore`) brings a count that task did not have.
 */
export function openingRefusal(events, { body, variation, worth, cause, hours }) {
  const said = (x) => typeof x === "string" && x.trim() !== "", unknown = (name) => !said(name) || !readingOf(events, name);
  const readings = "a reading of the record: a set of crypt runs or of moments, or a fighter whose bouts kept their lapses";
  if (!worth || !said(worth.goal) || !said(worth.unit) || !(Number.isFinite(worth.gained) && worth.gained > 0) || ![undefined, true].includes(worth.atMost))
    return "worth: { goal, gained, unit, atMost?, from }: the goal the skill serves and what the goal gained, above 0, with the skill faked; or, atMost true, all that its failures cost the goal";
  if (unknown(worth.from)) return `worth.from: ${readings}, not ${worth.from}`;
  if (!cause || !said(cause.what) || !Number.isInteger(cause.count) || !Number.isInteger(cause.of) || cause.count < 1 || cause.of < cause.count || !Array.isArray(cause.from) || !cause.from.length)
    return "cause: { what, count, of, from: [...] }: what fails, and how many of the failures looked at come of it";
  const strange = cause.from.find(unknown);
  if (strange !== undefined) return `cause.from: each ${readings}, not ${strange}`;
  if (hours !== undefined && !(Number.isFinite(hours) && hours > 0)) return `hours: the machine hours it may spend, or none for ${TASK_HOURS}`;
  const before = stoppedBefore(events, body, variation);
  if (before && cause.from.every((name) => before.task.cause?.from.includes(name)))
    return `${before.task.task} stopped on this skill, ${stopOf(before).why}: a task takes it over with a new count of the cause, from a reading that one did not have`;
  return null;
}

/** The last task closed on `body`'s `variation`, where it had come to its stop, or null: a new one takes over its changes. */
export function stoppedBefore(events, body, variation) {
  const last = skillTasks(events).findLast((s) => s.closed && s.task.body === body && s.task.variation === variation);
  return last && stopOf(last) ? last : null;
}

/**
 * **The recipe's install runs** (its step 5), in its order: each a script the hub runs for a task
 * past its development (`stagesOf`; `POST /tasks/<id>/run { by, run }`), or one that prices it (`prices`: the Mind's
 * price of the skill fitted again on the code as it stands) at any time it is looked at, its
 * development too: a skill priced on its code of a change ago may lose for its price and not its
 * motion. On what the task names (`entrant`: the
 * Warrior holding its variation, the matchup its predictor is forked from; its `skill`, `body` and
 * `cell`), once each run of `after` has run, within a budget as any run of the hub's (`STALL`), and
 * never while it `refuses`. What a run writes comes back as a change, measured as any other; what
 * it prints is its `ran` fact's. A run that `rates` plays the task's finish (`hub/finish.mjs`), its
 * panel's `best` fighter alone or every one, and has run only once it is met. A run that `keeps` keeps the task's reference its first time
 * (`--json`) and compares with it after (`--compare`); its `moved` exit says cases moved, its
 * reading (`moved` on its fact), never its failure. A task closes only once every run has run, and
 * each `final` one, compared, on the code it closes on. What each `does` is said on the hub's page.
 * A run that prices the skill's own Option (`own`: its bank, forks, predictor and its reading)
 * is asked of no variation that makes none (balance, `installOf`); a run `of` skills is asked
 * only of their variations: balance's measure what a Mind prices travel by, its walk's and its run's
 * envelopes and its stops, on the variation and the task's body, and a walk's its envelope and its
 * stops, walking it on the balance the task's bodies hold (`balanceOf`, its `with` among them), each keeping every trial it
 * played in its file (`--trials`), read afterwards without playing again.
 */
/**
 * What a run of task `t` measures a walk on: a balance variation's task, the balance's own walk on
 * it; a walk's, that walk (`--legs`, its gait's name) on the balance its bodies hold (`balanceOf`): its
 * body's own, or the one it holds beside its own (`with`), where the walk's envelope and stops are kept
 * under that balance, as a body holding both reads them.
 */
const walkedOn = (t) => t.skill === "walk"
  ? ["--legs", t.variation, "--balance", balanceOf({ skills: withVariations(modelSpec(t.body).skills ?? [], t.with) })] : ["--balance", t.variation];

export const INSTALL = Object.freeze([
  { run: "fingerprint", after: [], prices: true, does: "What the game computes, a fight of every mind and a trial of every skill's drill: kept as the reference now, compared with it once installed.", keeps: true, final: true, moved: 2, args: (t) => ["scripts/fingerprint.mjs", t.kept ? "--compare" : "--json", t.file] },
  { run: "inventory", after: [], prices: true, does: "What each body's Mind reads to price a fight: kept as the reference now, compared with it once installed.", keeps: true, final: true, args: (t) => ["scripts/inventory.mjs", t.kept ? "--compare" : "--json", t.file] },
  { run: "envelope", after: ["fingerprint", "inventory"], prices: true, of: ["balance", "walk"], does: "The walk's envelope on the variation, measured on the task's body: how fast it walks each way and turns, which its Mind prices travel by.",
    args: (t) => ["research/skills/locomotion/walk/walk-envelope.mjs", ...walkedOn(t), "--models", t.body, "--add", "--trials", t.file] },
  { run: "run-envelope", after: ["envelope"], prices: true, of: ["balance"], does: "The walk and run's envelope on the variation, measured on the task's body, straight in calm and gusts, and turning.",
    args: (t) => ["research/skills/locomotion/walk/walk-envelope.mjs", "--legs", "run", "--gusts", "1:5:1,2,3,4", "--balance", t.variation,
      "--models", t.body, "--add", "--trials", t.file] },
  { run: "stops", after: ["envelope"], prices: true, of: ["balance", "walk"], does: "Each walk's stops on the variation, measured on the task's body: how far past a place it goes at each rate of braking.",
    args: (t) => ["research/skills/locomotion/walk/walk-stops.mjs", ...(t.skill === "walk" ? ["--gaits", t.variation] : []), ...walkedOn(t).slice(-2),
      "--models", t.body, "--write", "--trials", t.file] },
  { run: "bank", after: ["fingerprint", "inventory"], prices: true, own: true, does: "Bouts of the Warrior holding the skill against itself, their states saved to fork from.", args: (t) => ["research/minds/bank.mjs", t.entrant, "--every", "10"] },
  { run: "fork", after: ["bank"], prices: true, own: true, does: "Each banked state where the skill is on offer played on with it taken: what it brings.", args: (t) => ["research/minds/fork-bank.mjs", t.entrant, "--only", `^${t.skill} `] },
  { run: "fit", after: ["fork"], prices: true, own: true, does: "The skill's predictor fitted from its forks: the price the Mind gives it.",
    args: (t) => ["research/skills/predictors.mjs", "--write", "--entrant", t.entrant],
    refuses: (t, exported) => exported("research/skills/predictors.mjs", "PREDICTOR_BANKS").some((bank) => bank.includes(t.entrant)) ? null
      : `${t.entrant} is not in PREDICTOR_BANKS (research/skills/predictors.mjs): add it as a change` },
  { run: "read", after: ["fit"], prices: true, own: true, does: "How well the predictor foretells what the forks did.", args: (t) => ["research/skills/predictor-read.mjs", t.entrant] },
  { run: "table", after: ["fit", "run-envelope", "stops"], does: "The skill's table cells played again on the code as it stands.", final: true, args: (t) => ["scripts/evaluate.mjs", "table", "--body", t.body, "--skill", t.cell, "--fresh"] },
  // The finish: whether it fights better, read in the ratings (`hub/finish.mjs`), the task's last reading.
  { run: "rate", after: ["table"], final: true, rates: true,
    does: "The finish: each of its panel's fighters holding the skill against itself without it, in the same bouts against the panel's others. Met where they score better over all their bouts by more than twice its error, and, where the task has a bar, where those bouts meet it." },
]);

/**
 * **The trial**, run as an install run is, once its fight reading
 * shows it helps: the finish on its panel's strongest fighter alone, holding the skill against itself
 * without it in the same bouts (about 20 minutes, where a search takes hours), met unless it fights
 * worse there (`notWorse`): its 110 pairs see no gain under 0.15 a bout, so its fights' reading says
 * whether it helps and its bouts whether that holds. The skill is installed only once it is met. Its
 * tuning, where its variation has a search, waits on neither.
 */
export const TRIAL = Object.freeze({ run: "trial", after: [], rates: true, best: true, notWorse: true,
  does: "The finish on its panel's strongest fighter alone: holding the skill against itself without it, in the same bouts, met unless it fights worse there. The skill is installed only once it is met." });

/**
 * **The mirror**, the reading in whole bouts before its trial (`hub/finish.mjs`'s `mirror`): its
 * panel's strongest fighter holding the skill against itself without it, in one bout, at the bouts
 * asked (`bouts` on its call) or the trial's count. Half a trial's error at its cost, and less
 * at more bouts, so a change's gain in bouts is read here first; met unless it scores under a
 * half by more than twice its error. Run at any time its fights show it helps, again on any code,
 * each reading set beside the one before on another code.
 */
export const MIRROR = Object.freeze({ run: "mirror", after: [], rates: true, mirror: true,
  does: "Whole bouts before its trial: its panel's strongest fighter holding the skill against itself without it, in one bout, from both sides at many gaps. Half the trial's error at its cost, and less at more bouts asked." });

/**
 * Whether task state `s`'s variation makes no Option of the Mind (balance, under every walk and
 * blow), as its last fight reading found (`optionless`, `fork-bank.mjs`): it has no price of its
 * own to fit, and its fights are read at every state.
 */
export const optionlessOf = (s) => !!s.facts.findLast((f) => f.type === "measured" && f.fights && !f.fights.failed)?.fights.optionless;

/**
 * **The install runs task state `s` asks**, in their order: every one, but for a variation that
 * makes no Option (`optionlessOf`) those that price its own (`own`), and of a skill's (`of`) only
 * its variations', each of the rest waiting only on those it asks.
 */
export const installOf = (s) => {
  const skill = s.task.variation.split("/")[0], optionless = optionlessOf(s);
  const asked = INSTALL.filter((one) => !(optionless && one.own) && (!one.of || one.of.includes(skill))), named = new Set(asked.map((one) => one.run));
  return asked.map((one) => ({ ...one, after: one.after.filter((before) => named.has(before)) }));
};

/** The runs the hub runs for a task (`POST /tasks/<id>/run`): its mirror, its trial, then its install runs. */
export const RUNS = Object.freeze([MIRROR, TRIAL, ...INSTALL]);

/** The run whose reading a task closes on: its finish on every fighter. */
export const FINISH = INSTALL.find((one) => one.rates && one.final).run;

/**
 * The fighter a task's predictor is forked from: the Warrior on its body holding its variation, and
 * each it holds beside it (`with`): a walk's bank on the balance its envelope was walked on, where it
 * was the Warrior's own balance and not the one the walk is developed with.
 */
export const entrantOf = (task) => `option-tuned/${task.body}/empty,empty${[task.variation, ...task.with ?? []].map((one) => `+${one}`).join("")}`;

/** Whether run fact `f` of task state `s` stands: one that rates the skill on its panel (a trial, a finish) only where it was played against the panel the task has now (`readNow`). */
const played = (s, f) => !f.rated || readNow(s, f.at);

/**
 * Whether task state `s` ran `name` to its end (on `code`, compared, where asked: a `final` run as
 * it closes), its last such run met where it rates.
 */
export const ranOf = (s, name, code = null) => {
  const last = s.facts.findLast((f) => f.type === "ran" && f.run === name && !f.failed && !f.stopped && played(s, f) && (code === null || (f.code === code && !f.reference)));
  return !!last && (!last.rated || last.rated.met);
};

/** Whether task state `s`'s last run `name` that rates found the skill fighting no better. */
export const unmetOf = (s, name) => s.facts.findLast((f) => f.type === "ran" && f.run === name && f.rated && played(s, f))?.rated.met === false;

/** Whether one of `events` of `type`, since task state `s` opened, played its skill. */
const playedOf = (events, s, type) => events.some((f) => f.type === type && f.at >= s.task.at
  && [f.configuration, f.configurations?.[f.fighter]].some((c) => c?.body === s.task.body && c.skills.includes(s.task.variation)));

/**
 * **What a skill being developed is played on, the cheapest first**: `needs`, what is recorded of its task `s` before a request
 * may play it so (`has`), and how that is asked for (`by`). `kept`, kept moments of the Crypt played again, takes minutes: only an
 * open task comes before that.
 */
const ORDER = Object.freeze({
  kept: { needs: "its open task", by: (id) => `GET /tasks/${id}`, has: () => true },
  moments: { needs: "its drill measured and its look passed", by: (id) => `GET /tasks/${id} says its next step`,
    has: (s) => { const seen = s.verdicts.get(s.baseline?.look); return !!seen && (seen.looks || !!seen.motion); } },
  bouts: { needs: "its moments of fights read", by: (id) => `its measure (GET /tasks/${id}), or POST /drills`,
    has: (s, events) => s.facts.some((f) => f.type === "measured" && f.fights?.read > 0) || playedOf(events, s, "drilled") },
  crypt: { needs: "whole bouts read", by: (id) => `POST /tasks/${id}/run { by, run: "${MIRROR.run}" }, or POST /lapses`,
    has: (s, events) => s.facts.some((f) => f.type === "ran" && f.run === MIRROR.run && f.rated) || playedOf(events, s, "lapses") },
});

/**
 * Why `configurations` are not played on `kind` (`ORDER`) yet, or null: a variation one holds that has not landed (`unlanded`)
 * is played as its open task has got to, each cheaper reading recorded before a dearer one. Its task's own runs are ordered by
 * the task (`stagesOf`).
 */
export function orderRefusal(events, configurations, kind) {
  const steps = Object.keys(ORDER), asked = steps.slice(0, steps.indexOf(kind) + 1);
  for (const c of configurations) for (const variation of unlanded(events, c)) {
    const s = skillTasks(events).find((one) => !one.closed && one.task.body === c.body && one.task.variation === variation);
    const said = `${c.body}'s ${variation} has not landed`;
    if (!s) return `${said} and has no open task: POST /tasks { by, workflow: "skill", body, variation, cell, worth, cause } opens one`;
    const missing = asked.find((step) => !ORDER[step].has(s, events));
    if (missing) return `${said}, and ${ORDER[missing].needs} comes before its ${kind}: ${ORDER[missing].by(s.task.task)}`;
  }
  return null;
}

/**
 * Why a skill is not trialled or installed yet, its fight reading (`fights`, its code's measure's,
 * every one read at the states its gate decides at, `FIGHT_GATE`) not showing it helps: holding
 * it, the fight's gap ahead of not holding it above twice its error. Null where it shows so: its trial
 * and installing cost hours, spent only on a skill that wins. A task with a `trade` (`Trade`: a cost
 * in fights the owner allows for how it moves) asks only that it fight no worse there, its gap not
 * under none by more than twice its error: what it may cost is read in bouts, by its mirror, trial
 * and finish.
 */
export const notWinning = (fights, trade) => !fights ? "its fights are not read" : fights.failed ? `its fights are not read: ${fights.failed}`
  : trade !== undefined ? (fights.gap >= -2 * fights.se ? null : `it fights worse: holding it, the fight is ${fights.gap} ± ${fights.se} behind not holding it, at ${fights.read} states; its trade allows a cost in bouts, read by its mirror, not a loss here`)
  : fights.gap > 2 * fights.se ? null
  : `it does not fight better yet: holding it, the fight is ${fights.gap} ± ${fights.se} ahead of not holding it, at ${fights.read} states; develop it until that gap is above twice its error`;

/** What each stage of the recipe but the install runs does, for the hub's page. */
const DOES = {
  measure: "The hub plays the code as it stands: the skill's look (strips of it on its drill), its drill counted, and a fight reading: its panel's strongest fighter holding it against not holding it, forked at fight states against the panel's others where it is on offer.",
  change: "An agent commits one change; the hub measures it at once (its strips captured, to be looked at next) and says how it did against the code it changed and against the task's best, and the agent decides to keep it, revert it or change it on. A probe looks at the working tree before it is committed.",
  look: "An agent looks at the strips of the code as it stands and says whether they show the motion and what they show; what it faults is the agent's to mend, and a no holds nothing back: what measures better is kept.",
  tune: "A search tunes the skill's settings on its own trials (SEARCHES, research/skills/skill-search.mjs), hours of it, at any time its code has been looked at and passes a trial; its best comes back as a change to look at.",
  close: "The task is closed: done once every install run has run and its finish found it fighting better, or ended before that, recorded not met with why.",
};

/** The install runs task state `s` has still to run before it closes on `code`. */
export const toInstall = (s, code) => installOf(s).filter((one) => !ranOf(s, one.run, one.final ? code : null));

/**
 * **Where task state `s` stands in the recipe**, at `step` on `code`, for the hub's page to draw: a
 * stage each, in order, of develop (measure, look, change: a code read, its strips looked at, then
 * changed, each change read at once, its own strips looked at next), its mirror and its trial, tune where its
 * variation has a search (`search`, its name; one with none has no such stage), install (each
 * run of `INSTALL`) and close. Its development is over once its search has ended or, with no search, once its
 * trial is met: from there a step of "change" is its installing, and its runs that do not price it are next. A stage is `now` (the task's step, or the job running, `doing`), `queued` (a job asked
 * for), `done`, `again` (a `final` run to run on the code as it stands), `failed` (its last run ended
 * without a reading, or a run that rates found the skill fighting no better), `next` (what it waits on is done: for its trial and
 * a run that neither prices it nor rates it, its fights `winning` too) or `ahead`; with when its last fact was and
 * the first line of what that said.
 */
export function stagesOf(s, step, code, { doing = null, queued = () => false, winning = true, search = null } = {}) {
  const last = (test) => s.facts.findLast(test);
  const stage = (name, phase, state, fact, said) => ({ name, phase, state, does: DOES[name] ?? RUNS.find((one) => one.run === name)?.does ?? "", at: fact?.at ?? null, said: String(said ?? "").split("\n")[0] });
  // Tuned by a search that ended: one stopped or failed (`failed`) tuned nothing, and is said beside its stage, which is still to do.
  const searched = last((f) => f.type === "tuned"), tuned = last((f) => f.type === "tuned" && f.failed === undefined);
  const past = search ? !!tuned : ranOf(s, TRIAL.run), installing = past && step === "change";
  const develop = (name, fact, said) => stage(name, "develop", step === name && !installing ? "now" : fact || past ? "done" : "ahead", fact, said);
  const measured = last((f) => f.type === "measured" && f.of === "baseline"), looked = last((f) => f.type === "verdict");
  if (pairedTask(s.task)) return [develop("measure", s.baseline), develop("look", looked), develop("change", last(f => f.type === "changed"))];
  // A run's stage in `phase`, next once `ready`.
  const run = (one, phase, ready) => {
    // One played against a panel since drawn again is as not run, whatever it found.
    const ran = last((f) => f.type === "ran" && f.run === one.run && played(s, f)), kind = `run ${one.run}`;
    // A run that read nothing (`failed`, or rated over no bout: one recorded before a finish no fighter played was called failed) said nothing of the skill: it is run again once what stopped it is mended, not answered with a change.
    // It waits on what a run not yet run waits on: strides' trial that crashed two days before was "run it again" while its fights read worse, and the run was refused for them.
    const nothing = !!ran && (!!ran.failed || (!!ran.rated && !(ran.rated.pooled?.bouts > 0)));
    const state = doing === kind ? "now" : queued(kind) ? "queued" : one.rates && ran?.rated && !ran.rated.met && !nothing ? "failed"
      : ranOf(s, one.run, one.final ? code : null) ? "done" : ranOf(s, one.run) ? "again"
      : ran && (ready || !nothing) ? "failed" : ready ? "next" : "ahead";
    return { ...stage(one.run, phase, state, ran, ran?.failed ?? ran?.stopped ?? ran?.said), ...(nothing ? { broke: true } : {}) };
  };
  const stages = [
    develop("measure", measured, measured?.failed),
    develop("look", looked, looked?.note),
    develop("change", last((f) => f.type === "judged" && f.kept)),
    run(MIRROR, "trial", looked && winning),
    run(TRIAL, "trial", looked && winning),
    ...(search ? [stage("tune", "tune", step === "tune" ? "now" : tuned ? "done" : looked ? "next" : "ahead", tuned ?? searched, tuned ? "" : searched?.failed)] : []),
    ...installOf(s).map((one) => run(one, "install", (one.prices || past && winning) && one.after.every((before) => ranOf(s, before)))),
  ];
  const installed = stages.every((one) => one.phase !== "install" || one.state === "done"), closed = last((f) => f.type === "closed");
  const said = closed && "met" in closed ? (closed.met ? "met: it fights better" : `not met${closed.note ? `: ${closed.note}` : ": it fights no better"}`) : "";
  return [...stages, stage("close", "close", s.closed ? "done" : installed ? "next" : "ahead", s.closed ? closed : null, s.closed ? said : "")];
}

/**
 * **The one thing skill task `id` waits on now**, at `step`, its `stages` (`stagesOf`), its
 * `holder`, its code's `fights`, whether the hub is `probing` it, the hub's `error` on it, its `best` code where the code as it stands is not it, and whether its measure has been `asked` for (a task read by itself or taken has; one only listed has not): whose turn it is (`who`: the hub, the
 * one who works it, or none), what to do in a sentence (`say`) and the call that does it (`call`:
 * its method, path and body, `by` the caller), preceded by a take (`then` the call after it) where
 * no one holds it. The instruction says why; this says what, so an agent reads one line a turn.
 */
export function nextOf(id, step, stages, { holder = null, fights, trade, paired, error = null, probing = false, best = null, unready = null, asked = true, measuring = null, stopped = null, moved = null } = {}) {
  const post = (action, body = {}) => ({ method: "POST", path: `/tasks/${id}/${action}`, body: { by: "<you>", ...body } });
  const hub = (say) => ({ who: "hub", say: `${say}: GET /tasks/${id}?wait=${WAIT} returns once it moves`, call: null });
  // The hub reverts nothing, so a run of changes short of the best is said here, where the next one is chosen.
  const back = best ? `. The code as it stands made no progress on the task's best, ${best.commit.slice(0, 9)}${best.fights?.gap === undefined ? "" : ` (${best.fights.gap >= 0 ? "+" : ""}${best.fights.gap} ± ${best.fights.se} in fights)`}: `
    + "go back to that code first (git revert, reported as a change; a code measured before is not measured again), unless the change you make next needs this one under it, and then say in its note why" : "";
  const change = (why) => stopped ? { who: "you", say: `stop: ${stopped}, and ${why}. It takes no more changes: close it, its note what was learnt. A new count of the cause opens a task that takes over its changes and its best code`,
    call: post("close", { note: "<what was learnt, and why it ends here>" }) } : ({ who: "you", say: `${why}${back}. Make one change you can say in a sentence, commit it on main when no task is being measured or a measure has just begun (GET /tasks: a measure under way is begun again), and report it${moved ? `. Main's code has moved since ${moved.slice(0, 9)}, which this was measured on: where that may tell on the skill, have it measured first (POST /tasks/${id}/measure { "by" }), or it is read with your change` : ""}`,
    call: post("result", { commit: "<its hash>", note: "<what it changes and why>" }) });
  const yours = (next) => holder ? next : { ...next, say: `take it, then: ${next.say}`, call: post("take"), then: next.call };
  if (step === "closed") return { who: "none", say: "it is closed", call: null };
  if (paired && step === "measure" && !error)
    return asked ? hub("the hub measures the motion only") : { who: "you", say: `GET /tasks/${id} to measure its motion`, call: null };
  if (paired && probing) return hub("the hub is probing its motion");
  if (paired && step === "change") return { who: "you", say: paired, call: null };
  // A measure stopped is not waited on: it goes on only once what stopped it is mended and the task taken, which has the hub measure again (one stopped on a file not committed, once the task is read with none).
  if (step === "measure" && error) return { who: "you", say: `the hub's measure of the code as it stands stopped: ${error}. Mend what it names where that is yours (a file changed and not committed: the hub then measures as the task is read), `
    + "report it where it is the hub's, then take the task: its answer says the hub is measuring it, which it then is", call: post("take") };
  // A measure no one has asked for is not under way: the hub measures a task for whoever works it, not for being started or its tasks listed.
  if (step === "measure" && !asked) return { who: "you", say: `it waits on a measure, and no one has worked it since: GET /tasks/${id}?wait=${WAIT} has the hub measure it: its look, minutes, and once its motion has been ready to tune its fights too, about an hour where they are not read yet`, call: null };
  // A measure under way says what of it plays and since when, and one asked says it waits its turn: a reviewer read a task the hub was measuring as one waiting on its agent, and its agent read one waiting as measured, and committed into it.
  if (step === "measure" && measuring) return hub(`the hub is measuring the code as it stands, its ${measuring.on} since ${measuring.since}${measuring.on === "look" ? " (minutes; then its fights, about an hour where they are not read yet, once its motion has been ready to tune)" : " (about an hour)"}. A commit that moves its code now ends it, and it is measured again from the start`);
  if (step === "measure") return hub("the hub is to measure the code as it stands once its queue comes to it: its look, minutes, and once its motion has been ready to tune its fights too, about an hour where they are not read yet");
  if (step === "tune") return hub("the hub is tuning it");
  // A probe is the hub's turn at a step that is otherwise an agent's: a wait on it is held as a measure's is (forty asked within a minute, each answered at once).
  if (probing) return hub("the hub is probing the working tree as it stands, its look a few minutes, its fights where it is committed about an hour");
  if (step === "look") return { who: "you", say: "have one that has made no change to it, a fresh agent given only its strips and how a person does the motion, say whether they show it",
    call: { ...post("verdict"), body: { by: "<its looker's own name>", looks: "<true or false>", motion: "<where not: true or false, whether however rough it is recognisably the motion>", note: "<what the frames show>" } } };
  // A run running or asked for is the hub's turn whichever stage it is at: a run that prices the skill is run before its trial, the first stage not done (the head punch's fingerprint ran with its next saying "run its trial", yours, and a wait on it was answered at once, 2026-12-07).
  const busy = stages.find((one) => one.phase !== "develop" && (one.state === "now" || one.state === "queued"));
  if (busy) return hub(`the hub is running its ${busy.name}`);
  const lost = notWinning(fights, trade);
  // The first stage not done. A run to run again on the code as it stands waits until no other is left: each run that writes moves the code, and asks it again.
  const open = stages.filter((one) => one.phase !== "develop" && one.state !== "done");
  const at = open.find((one) => one.state !== "again" && one.phase !== "close") ?? open[0];
  if (!at || at.state === "ahead") return yours(change(unready ?? lost ?? "its look said no to the code as it stands"));
  if (at.state === "failed" && !at.broke && RUNS.find((one) => one.run === at.name)?.rates) return yours(change(`its ${at.name} says ${at.said}`));
  const first = { who: "you", say: `have it measured on main's code, which has moved since ${moved?.slice(0, 9)}, before its ${at.name}`, call: post("measure") };
  // Its search waits on an authored motion that works and is recognisably the motion (`unready`, why not): until then the next is a change to it by hand.
  if (at.name === "tune") return yours(unready ? change(unready) : moved ? first : { who: "you", say: "tune it, its search run by the hub", call: post("tune") });
  if (at.name === "close") return yours({ who: "you", say: "installed, its finish met: close it, done", call: post("close") });
  return yours(moved ? first : { who: "you", say: `${at.state === "failed" ? `its ${at.name} failed (${at.said}); fix what it needs and run it again` : `run its ${at.name}`}`, call: post("run", { run: at.name }) });
}

/** What whoever takes skill task `id` is asked to do, held to `bar` where it was opened with one (`Bar`), judged on its `feet` where it was opened to be (`SkillTask.feet`), tuned by `search` where its variation has one (its name). */
export const instruction = (id, { bar = null, maxUntouched, feet = null, search = null, runs = INSTALL } = {}) => [
  "The aim: the skill developed end to end, unattended, by the skill recipe (docs/recipes/skill.md) and its plan in docs/plans/: written, looked at, "
    + `passing its drill some of the time, ${search ? "tuned, " : ""}installed; then the task closed. Nobody is asked anything on the way.`,
  ...(bar ? [`Its bar, the owner's: its fighters holding the skill beat ${bar.against} within ${bar.within} s of the bout in at least ${Math.round(bar.share * 100)}% of their bouts against it. `
    + `${bar.against} is on its panel, so every measure reads the skill in fights against it apart (its "fights.opponents"), its trial says the bar's share on its strongest fighter's bouts, and its finish (rate) is met only where the bar is. `
    + `What is between the skill and its bar is read from those bouts (GET /bouts/<fighter>), each with the Arena link that plays it again.`] : []),
  ...(maxUntouched !== undefined ? [`The finish also requires at most ${maxUntouched} falls with nothing touching per bout across fighters holding the skill. The trial reports this rate.`] : []),
  ...(feet ? [`It is judged on its feet (src/evaluation/feet.ts): where its body's feet went in each of its cell's trials, read by the rules a bout's lapses are, set beside its baseline's trial by trial (each fact's "footing"; a look's "feet" over its trials). `
    + `A change is better where one of ${feet.join(", ")} moved the better way past its error times the many readings' bar (beyondOf: 2 for one, 2.53 for four), and worse where one of them or its falls moved the worse way so, or its fights read worse by twice their error: a probe to its cell reads its feet in minutes.`] : []),
  `1. GET /tasks/${id}: the task in brief, its "next" the one thing it waits on (whose turn, what to do, and the call that does it, "<you>" your name), worked out by the hub from its state; this instruction says why. `
    + `Its step says whose turn it is, and while the hub measures it its "measuringSaid" says which commit, what of it (its look, its fights) and since when. At "measure"${search ? ' or "tune"' : ""}, and while it probes or runs a run, the hub is working (a look a few minutes, its fights about an hour, each fact's \"seconds\" what it took${search ? "; a search until its readings stop rising or its budget is spent, the hub ending it" : ""}): GET /tasks/${id}?wait=${WAIT} returns once it moves, or after that many seconds, to be asked again. `
    + `At "look" or "change", where its holder is null or you, POST /tasks/${id}/take { "by": <your name> }. At "closed" it is done. It stops at ${SAME_MOST} changes measured in a row with none better, or once its machine hours are spent: "next" then says so, and its "stopped" gives every change tried and what was said of it.`,
  `2. At "look": its look is judged by one that has neither changed the skill nor probed it, the hub refusing a verdict by one that has: give a fresh agent (a sub-agent, its own name) only the images its "strips" name `
    + "(files under research/looks/, never committed), what each is a trial of (its \"shows\", word for word: a look draws the first trial of each way one came out, so each failure is seen, "
    + "and a strip of a way 2 of 32 came out is not how the skill goes) and how a person does the motion, nothing of what you changed or hope for, and have it read them against the motion and "
    + `POST /tasks/${id}/verdict { "by": <its name>, "looks": true or false, "motion": <where it does not look like it, true or false: whether, however rough, it is recognisably the motion>, "note": <what the frames show> }: its search and learned actor wait until a look says "motion" (or "looks") true. A verdict on a look the task measured whose code has since moved is posted with "look": <its id, the folder's last part>, at any step. What it faults is yours to mend, each fault a change of its own read on its fights' first runs; a no holds back no search, run or write: what measures better is kept.`,
  `   Before a change is committed, POST /tasks/${id}/probe { "by" } has the hub look at the working tree as it stands, not committed, judging nothing: its look and counts are its "probed" fact. Its cell's count is shown and decides nothing: a change is judged on its fights and, where they do not tell, on their first runs. Its curriculum is the task's "curriculum", its levels cheapest first, "its cell" to "its fights": POST /tasks/${id}/probe { "by", "to": <a level before its fights> } plays that level and nothing above, no fights, in minutes. "to": "its cell" is its look alone, its strips drawn and its cell's trials set beside the baseline's (its "drill"). With { "to": "its cell", "cell": <another cell of the table's> } it is that cell's look instead, its trials set beside the baseline's code's on that cell where one was probed (a worktree at the baseline's commit, "tree", probes it): what a change does on a drill the task is not judged on. A "tree" is a worktree of this repository's that plays a commit of main's, unchanged: no tracked file of it changed and not committed, and its commit main's HEAD or one before it; any other is refused, here and wherever the hub takes a tree (/lapses, /moments, /replays, /step-times). What is not yet on main is probed in the main tree as it stands, or committed on main as a setting with its default unmoved and probed with "set". Such a probe to its cell waits on no measure: it is played beside the hub's own work on the task, a measure of main's HEAD under way, waiting or refused. With { "to": "its cell", "hz": <steps a second> } its trials are played at that rate, a confirmation's 480 where a search is judged, set beside the baseline's code's at it where one was probed. With { "to": "its cell", "set": { <place>: <value>, ... } } it is the committed code's look with those settings set (a place in the skill's Option under its research tuning, "skill.tuning.<setting>", as a design names one and as a search's settings are looked at, up to 63, each a number, true, false or a word; a skill under every gait takes a move's, "skill.tuning.balance.<setting>"): a setting committed on main with its default unchanged is read by naming it, no tree patched. It plays the skill's authored part, no learned actor, and is refused while a file a look reads is changed and not committed; its trials are kept as those settings' and set beside the baseline's with none set (played first by the hub where the tree is the baseline's code and none is kept there), and its "probed" fact, its drill and GET /probes name what was set ("set"), so it is never read as the code's own; it goes with "cell", "hz", "trace" and "tree", and not with a design or its first runs in fights. With { "to": "its cell", "sets": <2 to 10> } its cell's trials are played at that many sets of their draws, the first the set a probe plays and each later one further draws of the same trials, no draw played twice (the look's --draw-set: each start moved on past the sets before; a cell whose trials are no lone body's fails it): one set of the run's told no falls apart where five did. Each set is kept as its own and set beside the same set of the baseline's code's where one was probed (a worktree at the baseline's commit, "tree", probed with the same "sets"; with settings set on the baseline's code the hub plays the baseline's sets itself), a set with none there saying so ("unpaired"); its "probed" fact and its answer are over every set, each set's trial a trial, and each set's own follow ("bySet"). With { "to": "its cell", "beside": <an earlier probe's "kept"> } its trials are set beside that probe's kept trials in place of the baseline's, set by set where both played sets: two settings, or two trees, told apart from each other. A probe's fact and its answer at GET /probes name what it kept ("kept": its trials are .tmp/hub/${id}/drill-<kept>.json); one that names no kept trials of this task, or those of another cell or rate than the probe's, is refused. "sets" and "beside" go with "set", "cell", "hz", "trace" and "tree", and not with a design or its first runs in fights. What a probe kept says its own totals ("totals", in its fact and its answer): the mean of each reading of its feet over its trials ("means") and each count summed over its plays ("counts": "falls" the plays that went down, "stopDown" those down in a stop, "unreached" the starts that never came to their pace), so its file is not read for them; and each trial that went down with the draws it went down in ("downs": { <trial>: [<draw>, ...] }, a draw counted from 0 within its set, the trial named with its set where sets were played), its kept trials holding each draw's own falls, stopDown and unreached ("byDraw"). With { "to": "its cell", "trace": { "trials": [<a trial's name>, ...], "paths": [<a dotted path of the case's state>, ...], "every": <steps> } } the trials named are traced tick by tick (its fact's "trace", a file), each in its first draw; "draws": { <one of those trials>: <a draw> } traces that draw of it instead, the one "downs" names to read a fall, in each set played, and a draw past its cell's draws fails the probe. "to": "its first runs in fights" is its look and its fights' own moments: each fork of its baseline's fights in which the Mind ran the skill, played again on the working tree, not committed, to a second past the baseline's first run of it, and what its side dealt less what it took over that second set beside the baseline's (that level of its "drill"; its "moments": forks "asked" and "read", and "same", those the tree came to that run in by the baseline's own picks: in the others it ran the skill at another time or not, and the second is read all the same). It is minutes where a fight reading is most of an hour, and reads a change as its fights do over the moments its baseline chose; what the skill brings where the tree runs it and the baseline did not, it does not read, its fights do. With { "design": [[<place>, <low>, <high>], ...] } on that probe (a place in the skill's Option: "skill.tuning.<setting>", "aim.<setting>"; up to 63), each moment is played with every setting named at its low or its high, in a balanced design, and what each setting's high is worth over its low is read from the one playing ("moments.design": "worth", in the settings' order, and its "mean" over the baseline), each at twice the error a probe of one change reads its one at: many settings in the minutes one took. The same design posted again on the same tree is played with its points drawn anew and read with its earlier playings as one ("playings"): two read each setting at 0.7 of one playing's error, four at half of it, the error of a change probed alone. It is played on the tree as it stands, the baseline's own code too. A setting that reads past twice its error among many is read again before it is believed: of twenty that do nothing, one will. Try a change on its first runs; commit it for its fights once they say it is worth them. Several probes at once (trees, cells, levels): POST /tasks/${id}/probes { "by", "probes": [<each as a probe's body, without its by>, ...] } plays them one at a time after any asked before, each of the main tree waiting out the hub's own measure and taken for you; GET /probes ("probes") answers each with its reading or its refusal, one that could not be played (a git or node child that failed to start) answered so in words and the next played. Until it is answered each says where it stands: "state": "playing" with "since", or "waiting" with "why" in words (the list paused; others asked before it, and what the first of them waits on; its task being measured, or at "measure" with what refuses that measure, the files changed and not committed named; the hub started again and not asked to go on). POST /probes/pause { "by" } pauses the list, the probe in play ending and the next waiting, across the hub's restarts, until POST /probes/resume { "by" }; GET /probes says it ("paused": by whom and since when, or null), and lists the probes asked on a task's own route and not ended ("asked": task, by, what, playing or waiting); POST /tasks/<id>/withdraw { "by" } withdraws that task's waiting there. `
    + "A reading in fights is of committed code (each fork names the game it was forked on), so a probe reads fights only where nothing of the game is left uncommitted: to read a try in fights, commit it and report it, "
    + "and where it reads worse, revert it and report that. A code measured before is not measured again, so the revert costs no measure. "
    + "Probe as often as a change needs; a change committed exactly as probed is measured by that look, not played again, and a commit of nothing a look reads (a document, a test) is not looked at. "
    + `Every reading in fights, a measure's or a probe's, is whole: the ${FIGHT_GATE} states its gate decides at, drawn in the same order for every code, so nothing reads a code at more of them.`,
  `3. At "change": read its facts (each change tried, its note, its counts against the code it changed, what the hub judged of it, and its "fights": `
    + "how far ahead its side's bar was a few seconds on with the Mind holding it, at fight states where it is on offer against its panel (its \"input.panel\": the frontier's strongest fighters as it opened, none holding it: a fighter holding a skill being developed is not rated until its task closes done, the same until it closes unless the owner has it drawn again; it is read on the strongest of its body, without the skill), against with the Mind not holding it, whole and against each opponent, and how a change moved it from the code it changed, state by state). "
    + "The hub judges each change (\"judged\": \"did\", against the code it changed: in fights first, worse or better by more than twice the error, and where they do not tell, on their first runs the same way, else not told apart; and \"progress\", against the task's best code, in fights) and reverts nothing: "
    + "you decide whether to keep it, revert it (git revert, reported as a change like any other) or change it on. "
    + `A change is measured with whatever else has landed on main since your last measure, its note naming each commit: POST /tasks/${id}/measure { "by" } reads that apart first, where it may tell on the skill, and a search or a run asks for it. `
    + `Then make the change its state asks for, one you can say in a sentence, committed on main alone: nothing that measures or judges the skill (${REFEREE.join(", ")}), no look, nothing left uncommitted. `
    + `What is wrong with the hub, its reading or its look is not yours to change: POST /tasks/${id}/report { "by", "note" } says it on the task, and you go on with the skill.`,
  "   - Not written yet (its look failed): the first change writes it, enough for its look to play: the variation, its Option, its table cell (the recipe's step 1).",
  "   - Passing none of its trials, or not looking like the motion: a change by hand (the recipe's step 3).",
  `   - Looking like the motion and passing a trial, but not fighting better (its fights' gap not above twice its error): a change that makes it win, read from where it loses, its fights' why (the recipe's step 3)${search ? ", or its tuning as below, which waits on nothing" : ""}; it is not trialled or installed until it does. `
    + `Where its why says the Mind begins it where it loses (its gap where it began below where it did not), its price may be its code of a change ago: the runs that price it (${INSTALL.filter((one) => one.prices).map((one) => one.run).join(", ")}) fit it again on the code as it stands, each when you choose, as below.`,
  `   - Looking like the motion, passing a trial and fighting better in its fight reading: POST /tasks/${id}/run { "by", "run": "mirror" }, its mirror, the reading in whole bouts before its trial: its panel's strongest fighter holding the skill against itself without it, in one bout, from both sides at many gaps, minutes; `
    + `its score over a half and its error are its "ran" fact's "rated.pooled", set beside its mirror before on another code. Run it again on any change whose first runs or fights say better, and at { "bouts": <an even count> } for a smaller error (its error is 0.5 over the root of its bouts). `
    + `Then POST /tasks/${id}/run { "by", "run": "trial" }, its trial: the finish on its panel's strongest fighter alone, holding the skill against itself not holding it in the same bouts against the panel's others, met unless it fights worse there. `
    + "Not met, the skill is developed again from its bouts (GET /bouts/<fighter>) and trialled again; nothing is installed until it is met.",
  ...(search ? [`   - To tune it, at any time its code has been looked at and passes a trial: POST /tasks/${id}/tune { "by" } has the hub run its search (${search}: the recipe's step 4, timings and gains, never its shape). `
    + `Its best comes back at "look" as the look of its settings, and its verdict, a yes or a no, writes it as a change. Where it has more than one ("input.searches", each named "<its variation>/<which>"), each is a tune of its own: { "by", "search": "<its name>" }.`] : []),
  `   - ${search ? "Tuned (its search ended)" : "Its trial met"}: installed by the hub's runs (the recipe's step 5), POST /tasks/${id}/run { "by", "run" } for each of ${runs.map((one) => one.run).join(", ")} in that order, `
    + "then fingerprint and inventory again; the code a run needs (its entrant in PREDICTOR_BANKS) is a change like any other. What a run writes comes back as a change, "
    + "and what it prints is its \"ran\" fact: read it there, and put each reading in the next change's note.",
  `   - Installed (every run run, and the table, rate, fingerprint and inventory on the code as it stands) and its rate run's reading met: POST /tasks/${id}/close { "by" }. `
    + "Met is the skill fighting better: the fighters holding it scoring better than the fighters they were made from over all their bouts, the same bouts, against the opponents the skill meets; and, where the task has a bar, the bar met on those bouts. "
    + "For a larger panel reading, give rate a starts count of distinct gaps spread over the league range. Pick it before playing. The run log holds both sides of each pair on that grid, scored once in place of the league grid. "
    + "Not met, the skill is not done: read the rate's fighters (each one's bouts against its base's, GET /bouts/<fighter> for each bout and the Arena link that plays it again), "
    + "make the change they ask for, and run the table, rate, fingerprint and inventory again on the code it makes.",
  `4. POST /tasks/${id}/result { "by", "commit": <its hash>, "note": <what it changes and why> }.`,
  "5. The hub measures it and says how it did. Read that from this task, its numbers as it gives them, never from memory, then go back to 1.",
].join("\n");
