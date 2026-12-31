/**
 * **A skill task as the hub's record tells it** (`facts.ts`): what the hub says of a change
 * (`judge`, `saidOf`), what a reading foretold of the fights (`foretold`), each task's state
 * (`skillTasks`) and the step it is at (`skillStep`).
 */
import {
  CELL, FIGHT_HORIZON,
  type Changed, type Count, type FeetSaid, type FightRead, type FightReading, type HubEvent, type Measured, type Probed, type Said,
  type SkillEvent, type SkillTask,
  type Tuned, type Tuning, type Verdict,
} from "./facts.ts";
import { FEET, type FeetMeasure } from "../../evaluation/feet.ts";

/**
 * **What a change did**, its look `after` against the look of the code it changed `before`. The
 * hub says it; the agent decides what to keep. In its fights, what a skill is for, where both
 * were read in them (`against`: its fights against its baseline's state by state, `pairedOver`):
 * `worse` or `better` where they moved by more than twice their error. Where its fights do not
 * tell, on their own moments the same way (`first`, the change's `FIRST_RUNS` reading: the second
 * from each first run of the skill in its baseline's fights, read at half the fights' error): the
 * head punch's aim at the face read +0.0061 ± 0.0021 there and +0.0022 ± 0.0041 in its fights.
 * Where neither tells, `same`.
 *
 * A task opened to be judged on its feet (`SkillTask.feet`, `feet` here: the readings it names and how
 * each moved, `FeetSaid`) is judged on them first, and on its fights no less: `worse` where its fights
 * read worse by more than twice their error, or its falls or one of its readings moved the worse way
 * past their error times `beyondOf` the readings judged; `better` where none did and one of its
 * readings moved the better way so; else `same`. So a change that does nothing is called either
 * no more often over all its readings than one reading is at twice its error.
 *
 * Its cell's counts say nothing of it: a strike's drill told none of its changes the way its
 * fights then did. A look that plays nothing has no fights to be read in, so of it only whether
 * it plays is said: `better` where nothing played before (a skill not written yet) and it plays,
 * `worse` where it played and no longer does.
 */
export function judge(before: Count, after: Count, on: JudgedOn = {}): "better" | "same" | "worse" {
  const { against = null, first = null, feet = null } = on;
  if (feet) {
    const fought = against && Math.abs(against.mean) > 2 * against.se ? Math.sign(against.mean) : 0;
    const judged = feet.said.filter((one) => one.name === "falls" || feet.on.includes(one.name));
    const beyond = beyondOf(new Set(["falls", ...feet.on]).size);
    const named = judged.map((one) => feetTold(one, beyond));
    if (fought < 0 || named.includes(-1)) return "worse";
    return named.includes(1) ? "better" : "same";
  }
  if (against && Math.abs(against.mean) > 2 * against.se) return against.mean > 0 ? "better" : "worse";
  if (first && told(first)) return told(first) > 0 ? "better" : "worse";
  if (!before.trials !== !after.trials) return after.trials ? "better" : "worse";
  return "same";
}

/**
 * What `judge` reads of a change beside its counts: its fights against its baseline's, state by
 * state (`against`), and its first runs' reading (`first`).
 */
interface JudgedOn {
  readonly against?: { readonly mean: number; readonly se: number } | null;
  readonly first?: Said | null;
  /** The readings of the feet a task is judged on (`SkillTask.feet`) and how each moved (`FeetSaid`). */
  readonly feet?: { readonly on: readonly FeetMeasure[]; readonly said: readonly FeetSaid[] } | null;
}

/**
 * Which way a reading of the feet told a change went: better (1), worse (-1) or neither (0), past
 * `beyond` times its error (twice it, read alone), by which way it is better (`FEET`).
 */
export const feetTold = (said: FeetSaid, beyond = 2): -1 | 0 | 1 => {
  const way = Math.abs(said.moved) > beyond * said.se ? Math.sign(said.moved) : 0;
  return (FEET[said.name] === "lower" ? -way : way || 0) as -1 | 0 | 1;
};

/** The share of a normal reading's tails past `z` of its error, both ways (Abramowitz and Stegun 7.1.26, to 1.5e-7). */
function tails(z: number): number {
  const x = z / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  return poly * Math.exp(-x * x);
}

/**
 * **How many of its errors each of `k` readings judged together must move** for the `k` to call a
 * change that does nothing either way no more often than one reading at twice its error does
 * (Šidák): 2 for one, 2.53 for four, 2.76 for eight.
 */
export function beyondOf(k: number): number {
  const share = 1 - (1 - tails(2)) ** (1 / Math.max(1, k));
  let low = 2;
  let high = 8;
  for (let step = 0; step < 60; step++) {
    const z = (low + high) / 2;
    if (tails(z) > share) low = z;
    else high = z;
  }
  return Math.round(high * 1000) / 1000;
}

/** Which way a reading tells a change went: up (1) or down (-1) where it moved past twice its error, else neither (0). */
export const told = (said: Said): -1 | 0 | 1 => Math.abs(said.moved) > 2 * said.se ? (said.moved > 0 ? 1 : -1) : 0;

/**
 * The level a fight reading's first runs are read as (`firstRunsOf`,
 * `research/skills/fight-runs.mjs`): each moment of a real fight where its baseline's Mind first
 * ran the skill, the second from there under the baseline and under the change, set side by side
 * as a drill's trials are. It is of forks its fights played, and costs nothing more; held to the
 * fights with every other level (`foretold`), it says whether those moments alone, the forks the
 * skill ran in and a second of each, would have read each change as the whole reading did.
 */
export const FIRST_RUNS = "its first runs in fights";

/** The dearest reading a change is given, which every cheaper one is held to (`foretold`). */
export const DEAREST = "its fights";

/**
 * **What each reading of a skill said of a change**, the cheapest first, of the skill as it
 * fights (with its learned actor where it runs one, `Count.actor`): on its cell, the share of its
 * trials passed with the error of two shares of that many trials, or, where the hub set the two
 * looks side by side trial by trial (the fact's `drill`), the mean change of a trial's value and
 * its error, which tells a change a share of 32 cannot; then its fights' first runs
 * (`FIRST_RUNS`, the fact's `drill` too); and last, where both were read in fights, its fights
 * against its baseline's state by state (`DEAREST`, the fact's `against`). A reading is cheap so
 * that a change can be tried on it in place of an hour of fights, which it is worth only as far
 * as it says what the fights then say (`foretold`).
 */
export function saidOf(before: Count, after: Count & { readonly fights?: FightReading; readonly drill?: readonly Said[] }): Said[] {
  const byTrial = (level: string) => (after.drill ?? []).find((one) => one.level === level);
  // The counts with the actor are compared only when both looks played it.
  // A look alone set beside a look with its actor tells nothing.
  const [was, now] = before.actor && after.actor ? [before.actor, after.actor] : [before, after];
  const { trials: m, passed: had } = was;
  const { trials: n, passed } = now;
  const p = passed / n;
  const q = had / m;
  const error = Math.sqrt(p * (1 - p) / n + q * (1 - q) / m);
  const cell = byTrial(CELL) ?? (n && m ? { level: CELL, moved: +(p - q).toFixed(4), se: +error.toFixed(4) } : null);
  const first = byTrial(FIRST_RUNS);
  const against = after.fights && "against" in after.fights ? after.fights.against : undefined;
  const fights = against ? [{ level: DEAREST, moved: against.mean, se: against.se }] : [];
  return [...(cell ? [cell] : []), ...(first ? [first] : []), ...fights];
}

/**
 * How one cheaper reading foretold a skill's fights, over the changes both read (`read`): at how
 * many both told the change the same way (`agreed`) and opposite ways (`opposed`), at how many
 * the fights told it and the reading did not (`missed`), and the reading did and the fights did
 * not (`alone`); at the rest neither told it.
 */
interface Foretold {
  readonly level: string;
  readonly read: number;
  readonly agreed: number;
  readonly opposed: number;
  readonly missed: number;
  readonly alone: number;
}

/**
 * **How each cheaper reading of a skill foretold its fights**, over `changes`, each what its
 * readings said of it (`saidOf`), in the order they are first read: a reading that agrees with
 * the fights where both tell a change is one to try changes on; one that tells nothing where
 * fights do, or the other way, is not, and a change tried on it is tried on noise. The head
 * punch's cell and rungs were read at every change for days and nothing said whether they went
 * the way its fights did.
 */
export function foretold(changes: readonly (readonly Said[])[]): Foretold[] {
  const levels = new Map<string, { read: number; agreed: number; opposed: number; missed: number; alone: number }>();
  for (const said of changes) {
    const dearest = said.find((one) => one.level === DEAREST);
    if (!dearest) continue;
    for (const one of said) {
      if (one === dearest) continue;
      const row = levels.get(one.level) ?? levels.set(one.level, { read: 0, agreed: 0, opposed: 0, missed: 0, alone: 0 }).get(one.level)!;
      const cheap = told(one);
      const fights = told(dearest);
      row.read++;
      if (cheap && fights) row[cheap === fights ? "agreed" : "opposed"]++;
      else if (fights) row.missed++;
      else if (cheap) row.alone++;
    }
  }
  return [...levels].map(([level, row]) => ({ level, ...row }));
}

/**
 * Where a skill task is: the hub measuring, a look's verdict awaited, an agent's change awaited,
 * the skill's search running or its best being written, or closed. A task past
 * its changes or its hours (`stopOf`, `hub/recipe.mjs`) is at its change, and told to stop there.
 */
type SkillStep = "measure" | "look" | "change" | "tune" | "closed";

/** A code a task kept: its look, and the change that made it, where one did (none for the code as it stood). */
export interface Kept {
  readonly measured: Measured;
  readonly change: string | null;
}

/** A change measured: its measure and that of the code it changed. */
export interface Change {
  readonly before: Measured;
  readonly after: Measured;
}

/**
 * **A skill task as its facts leave it**: its facts, oldest first; the codes it kept, the last its
 * code now (`kept`; a revert of the hub's took one off); its best code (`best`: the first, then
 * each a change made progress to or a run of the hub's wrote); the latest verdict on each code; a change not judged yet; the
 * search running (`tuning`); its best looked at and awaiting a verdict, or judged and
 * awaiting its write (`candidate`; `approved`, what its verdict said, which holds no write back); what
 * was asked of it (`requirements`), as it opened and since;
 * when its panel was last drawn again (`drawn`, null where it is as it opened; its `task` holds the
 * panel it has now); when the variations its bodies have beside its own were last set
 * (`accompanied`, null where never; its `task` holds them); and whether it is closed, as one with
 * no panel is.
 */
interface SkillTaskState {
  readonly task: SkillTask;
  readonly facts: readonly SkillEvent[];
  readonly kept: readonly Kept[];
  /** Each change measured, in order, with the code it changed (`foretold`). */
  readonly changes: readonly Change[];
  readonly baseline: Measured | null;
  readonly best: Measured | null;
  readonly verdicts: ReadonlyMap<string, Verdict>;
  readonly pending: Changed | null;
  readonly tuning: Tuning | null;
  readonly candidate: Tuned | null;
  /**
   * What was said of its search's best's look: null where nothing yet, false where it was refused
   * (it stays the task's, not written, until a change or another search).
   */
  readonly approved: boolean | null;
  readonly drawn: string | null;
  readonly accompanied: string | null;
  readonly requirements: readonly string[];
  readonly closed: boolean;
}

const isSkillEvent = (e: HubEvent): e is SkillEvent =>
  e.type !== "tried" && e.type !== "compute" && e.type !== "limp" && e.type !== "lapses";

/**
 * Whether two measures are of one skill on one game: the same look (the skill's code and records)
 * read in fights forked on the same game. Only what measures it differs between them.
 */
const sameSkill = (a: Measured, b: Measured): boolean => a.look !== null && a.look === b.look
  && !!a.fights && !!b.fights && "game" in a.fights && "game" in b.fights && a.fights.game === b.fights.game;

/**
 * A skill task as `skillTasks` builds it from its facts: its state so far, and the change measured
 * last and not judged yet (`after`).
 */
interface Building {
  task: SkillTask;
  facts: SkillEvent[];
  kept: Kept[];
  changes: Change[];
  verdicts: Map<string, Verdict>;
  pending: Changed | null;
  after: Measured | null;
  best: Measured | null;
  tuning: Tuning | null;
  candidate: Tuned | null;
  approved: boolean | null;
  drawn: string | null;
  accompanied: string | null;
  requirements: string[];
  closed: boolean;
}

/**
 * The fights `e` read of the code `t` stands on, where that code's measure left them waiting on its look, joined to that
 * measure wherever `t` holds it: they are its own, read later.
 */
function joinFights(t: Building, e: Probed): void {
  const kept = t.kept.at(-1);
  const waited = kept?.measured.fights;
  if (!kept || !waited || !("waits" in waited) || e.code !== kept.measured.code) return;
  if (!e.fights || "failed" in e.fights || "waits" in e.fights) return;
  const was = kept.measured;
  const measured = { ...was, fights: e.fights };
  t.kept[t.kept.length - 1] = { ...kept, measured };
  t.changes = t.changes.map((one) => one.after === was ? { ...one, after: measured } : one);
  if (t.best === was) t.best = measured;
}

/** Every skill task in the record, the oldest opened first. */
export function skillTasks(events: readonly HubEvent[]): SkillTaskState[] {
  const facts = events.filter(isSkillEvent).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const tasks = new Map<string, Building>();
  for (const e of facts) {
    if (e.type === "skill-task") {
      tasks.set(e.task, {
        task: e,
        facts: [e],
        kept: [],
        changes: [],
        verdicts: new Map(),
        pending: null,
        after: null,
        best: null,
        tuning: null,
        candidate: null,
        approved: null,
        drawn: null,
        accompanied: null,
        requirements: [...e.requirements ?? []],
        closed: false,
      });
      continue;
    }
    const t = tasks.get(e.task);
    if (!t) continue;
    t.facts.push(e);
    switch (e.type) {
      case "measured":
        if (e.of !== "baseline") {
          t.after = e;
          break;
        }
        t.kept.push({ measured: e, change: null });
        // The code first read, or read again (as fights are read again, or as what measures it
        // changed), is the best until a change makes progress on it.
        if (!t.best || t.best.code === e.code || sameSkill(t.best, e)) t.best = e;
        break;
      case "changed":
        t.pending = e;
        t.after = null;
        // A search's best is of the code it was searched on: written, or the code changed, it is no longer the task's.
        t.candidate = null;
        t.approved = null;
        break;
      case "judged": {
        // One whose fights waited on its look is judged again once they are read, and is kept already.
        const again = t.pending === null && t.kept.at(-1)?.change === e.commit;
        const after = again ? t.kept.at(-1)!.measured : t.after;
        if (!again && after && t.kept.length) t.changes.push({ before: t.kept.at(-1)!.measured, after });
        if (!again && e.kept && after) t.kept.push({ measured: after, change: e.commit });
        // A change making progress on the best is the best. Facts before `progress` were judged
        // against the code they changed.
        // A run's writing (a price fitted again, what each Option brings) is the hub's own and no
        // try to take back: every fighter's Mind reads it, so no reading before it is of the game
        // it leaves, and its measure is what the task makes progress on from there. And a code kept
        // that is the best's skill on the best's game (`sameSkill`) is the best measured as it is
        // measured now: nothing of it is to go back to.
        if (e.kept && after && (t.pending?.by === "run"
          || (e.progress ?? e.did ?? "better") === "better"
          || (t.best !== null && sameSkill(t.best, after)))) t.best = after;
        t.pending = null;
        break;
      }
      case "verdict":
        t.verdicts.set(e.look, e);
        if (e.candidate && t.candidate) t.approved = e.looks;
        if (e.reverted) t.kept.pop();
        break;
      case "tuning":
        t.tuning = e;
        t.candidate = null;
        t.approved = null;
        break;
      case "tuned":
        t.tuning = null;
        t.candidate = e.kept === "best" && e.look ? e : null;
        t.approved = null;
        break;
      case "panel":
        t.task = { ...t.task, panel: e.panel };
        t.drawn = e.at;
        break;
      case "regression":
        t.task = { ...t.task, regression: e };
        break;
      case "rising":
        t.task = { ...t.task, rising: e };
        break;
      case "rises": break;
      case "trade":
        t.task = { ...t.task, trade: e.cost };
        break;
      case "with":
        t.task = { ...t.task, with: e.with };
        t.accompanied = e.at;
        break;
      case "probed":
        joinFights(t, e);
        break;
      case "required":
        t.requirements.push(...e.requirements);
        break;
      case "priced": case "ran": case "met": case "reported": break;
      case "reopened":
        t.closed = false;
        if (e.due) t.task = { ...t.task, due: e.due };
        break;
      case "closed":
        t.closed = true;
        break;
      default: {
        const never: never = e;
        throw new Error(`no skill fact ${JSON.stringify(never)}`);
      }
    }
  }
  return [...tasks.values()].map(({ after: _, ...state }) => ({
    ...state,
    closed: state.closed || !state.task.panel,
    baseline: state.kept.at(-1)?.measured ?? null,
  }));
}

/** Whether a fight reading is read as they are read now: at `FIGHT_HORIZON`. */
export const fightsNow = (fights: FightRead): boolean => fights.horizon === FIGHT_HORIZON;

/**
 * Whether a reading of `state`'s task made at `at` (a measure's, a probe's, a trial's or finish's)
 * is against the panel it has now: not one from before its panel was drawn again.
 */
export const readNow = (state: Pick<SkillTaskState, "drawn">, at: string): boolean => state.drawn === null || at >= state.drawn;

/**
 * Whether a look of `state`'s task made at `at` is of the variations its bodies have now: not one
 * from before they were set (`Accompanying`).
 */
export const accompaniedNow = (state: Pick<SkillTaskState, "accompanied">, at: string): boolean =>
  state.accompanied === null || at >= state.accompanied;

/**
 * Where `state` is: a task never measured, or with a change reported, is measured first, and a code whose look
 * played is looked at before it is changed. The code moving under it with no change of its own reported leaves it where it is.
 * A code whose look played and whose fights were not read as they are read now (`fightsNow`), or
 * against the panel it has now (`readNow`), is measured again, its look reused; one looked at before
 * the variations its bodies have beside its own were set (`accompaniedNow`) is looked at again.
 */
export function skillStep(state: SkillTaskState): SkillStep {
  if (state.closed) return "closed";
  if (state.pending) return "measure";
  if (state.tuning || (state.candidate && state.approved !== null)) return "tune";
  const fights = state.baseline?.fights;
  if (!state.baseline || !accompaniedNow(state, state.baseline.at)) return "measure";
  const readAgain = fights === undefined || !readNow(state, state.baseline.at)
    || (!("failed" in fights) && !("waits" in fights) && !fightsNow(fights));
  if (!pairedTask(state.task) && state.baseline.look !== null && readAgain) return "measure";
  if (state.candidate && state.approved === null) return "look";
  return state.baseline.look !== null && !state.verdicts.has(state.baseline.look) ? "look" : "change";
}

/** A task judged on paired whole bouts or falls measures just the motion automatically. */
export const pairedTask = (task: SkillTask): boolean => !!(task.regression || task.rising);
