/**
 * **The skill workflow** (`hub/server.mjs` serves it): a body's skill variation made better on its
 * drill, one agent's change at a time, each kept or reverted by the hub by its look
 * (`research/look.mjs`: its trials passed, down and their mean value on its table cell).
 *
 * - The owner opens a task (`POST /tasks { by, workflow: "skill", body, variation, cell }`) on a
 *   skill that is written or one that is not yet; one task a body's variation is open at a time,
 *   across every hub whose record is pulled.
 * - `measure`: the hub looks at the code checked out, and records it (`measured`, a `baseline`);
 *   a skill or cell not written yet is a look that fails, a baseline counting nothing, and its
 *   first change writes it.
 * - `look`: a code whose look played is looked at before it is changed (the skill recipe's step
 *   2): whoever holds the task, or the owner, says whether its strips look like the motion and what
 *   they show (`POST /tasks/<id>/verdict { by, looks, note }`), which the hub writes as the look's
 *   `verdict.md` and commits. A no on a change kept reverts it; a no on the code as it stood leaves
 *   it to the next change. A `verdict.md` saying yes already is taken as the verdict.
 * - `change`: an agent takes it, makes one change, commits it on main and reports
 *   `{ commit, note }` (`changed`). The hub looks again (`measured`, of the `change`) and judges it
 *   against the code it changed (`judge`): kept, and so to `look`, or reverted by a commit of the
 *   hub's own (`judged`), and so back to `change`.
 * - `stuck` after `STUCK_AFTER` reverts in a row, until the owner reopens it; `closed` by the owner.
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
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { join, relative } from "node:path";
import { judge, skillStep, skillTasks, STUCK_AFTER } from "../src/app/hub-record.ts";
import { lookCode, lookDir } from "../research/look-gate.mjs";

/** This hub's name in the record: its machine's. */
export const HUB = hostname();

/** Whether `path` is no code a look reads: the hub's record, or a look kept. */
const notCode = (path) => path === "hub/log.jsonl" || path.startsWith("research/looks/");

/** What whoever takes skill task `id` is asked to do. */
const instruction = (id) => [
  "The aim: the skill passes more of its drill's trials, or as many at a higher mean value, with as many trials counted and none more down. "
    + "Read the skill recipe (docs/recipes/skill.md, step 3 above all) and the skill's plan in docs/plans/ before a change.",
  `1. GET /tasks/${id}. Go on only where its step is "look" or "change" and its holder null; at "measure" the hub is measuring.`,
  `2. POST /tasks/${id}/take { "by": <your name> }.`,
  `At "look": open the strips of the code as kept (its baseline's look, the task's strips) and read them against how a person does the motion. `
    + `POST /tasks/${id}/verdict { "by", "looks": true or false, "note": <what the frames show> }. A no on a change kept reverts it. Then GET the task again.`,
  "3. Read its facts: each change tried, its note, its counts against the code it changed, kept or reverted; and the strips of the code as kept (its baseline's look). "
    + "Make one change to the skill, one you can say in a sentence, and commit it on main alone: no hub file, no look, nothing left uncommitted.",
  `4. POST /tasks/${id}/result { "by", "commit": <its hash>, "note": <what it changes and why> }.`,
  "5. The hub looks at it and keeps it, or reverts it with a commit of its own. Read which from this task, its numbers as it gives them, never from memory, before the next.",
].join("\n");

/** A look's counts in words. */
const counts = (m) => m.failed ? "its look failed" : `${m.passed}/${m.trials} passed, ${m.down} down, value ${m.value}`;

/** What a look counts where it could not play: nothing. */
const NOTHING = { trials: 0, passed: 0, down: 0, value: null };

/** The line a verdict says whether the motion looks right by (`requireLook`, `research/look-gate.mjs`). */
const LOOKS_LINE = "Looks like the motion:";

/**
 * The skill workflow over the repository at `root`: the record read by `facts` and added to by
 * `record`, committed by `commitRecord`; its looks run one at a time on the hub's queue (`run`).
 */
export function skillWorkflow({ root, facts, record, commitRecord, run, now }) {
  const gitRaw = (args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 }), git = (args) => gitRaw(args).trim();
  /** The code at `rev`: a hash of every committed file a look may read. */
  const codeKey = (rev = "HEAD") => createHash("sha1")
    .update(git(["ls-tree", "-r", "-z", rev]).split("\0").filter((line) => line && !notCode(line.split("\t")[1])).join("\n")).digest("hex").slice(0, 12);
  /** The files changed and not committed that a look would read. */
  // Untrimmed: a status line begins with its two columns, the first a space where nothing is staged.
  const uncommitted = () => gitRaw(["status", "--porcelain", "--untracked-files=no", "-z"]).split("\0").filter((line) => /^.. /.test(line)).map((line) => line.slice(3)).filter((path) => !notCode(path));
  const isAncestor = (rev, of) => { try { execFileSync("git", ["merge-base", "--is-ancestor", rev, of], { cwd: root }); return true; } catch { return false; } };

  /** Who holds each task here (an agent, or the hub measuring), and what last stopped its look. */
  const holders = new Map(), errors = new Map(), queued = new Set();
  const stateOf = (id) => skillTasks(facts()).find((s) => s.task.task === id) ?? null;
  const mine = (s) => s.task.hub === HUB;
  /** Where `s` is: here, against the code checked out; another hub's, as its record leaves it. */
  const stepOf = (s, code) => skillStep(s, mine(s) ? code : s.baseline?.code ?? "");

  /** The strips of a look kept (`research/looks/...`), by name. */
  const stripsOf = (look) => {
    const file = join(root, look, "look.json");
    return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).strips.map((s) => s.strip) : [];
  };

  const shown = (s, code = codeKey()) => {
    const { task: id, body, variation, cell, hub } = s.task;
    return { id, workflow: "skill", step: stepOf(s, code), holder: holders.get(id) ?? null, mine: mine(s), error: errors.get(id) ?? null,
      input: { instruction: instruction(id), body, variation, cell, hub, stuckAfter: STUCK_AFTER },
      facts: s.facts, baseline: s.baseline, strips: s.baseline?.look ? stripsOf(s.baseline.look).map((strip) => `${s.baseline.look}/${strip}`) : [], reverts: s.reverts };
  };

  /** Look at `body`'s `variation` on its `cell` as the code stands: where it is kept and its counts, or why it failed. */
  async function look(body, variation, cell) {
    const child = spawn(process.execPath, ["research/look.mjs", body, variation, "--cell", cell], { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    child.stdout.resume();
    child.stderr.on("data", (chunk) => { err += chunk; });
    const exit = await new Promise((done) => child.on("close", done));
    // Its error's own line (`Error: ...`), not the line of source a stack prints above it.
    if (exit !== 0) return { failed: err.split("\n").map((line) => line.trim()).find((line) => /^\w*Error\b.*:/.test(line)) ?? `exit ${exit}` };
    const dir = lookDir(body, variation, lookCode(variation)), file = join(dir, "look.json");
    if (!existsSync(file)) return { failed: `no look.json in ${relative(root, dir)}` };
    const read = JSON.parse(readFileSync(file, "utf8")), valued = Object.values(read.rungs).filter((r) => r.value !== null);
    // The mean value a trial: each rung's mean, weighed by its trials.
    const value = valued.length ? +(valued.reduce((sum, r) => sum + r.value * r.trials, 0) / valued.reduce((sum, r) => sum + r.trials, 0)).toFixed(4) : null;
    return { look: relative(root, dir).replaceAll("\\", "/"), count: { trials: read.trials, passed: read.passed, down: read.down, value } };
  }

  /** Revert `commit` with a commit of the hub's own saying why: its hash. */
  function revert(commit, message) {
    if (git(["diff", "--cached", "--name-only"])) throw new Error("changes are staged: the hub reverts nothing over them");
    try { git(["revert", "--no-commit", commit]); }
    catch (error) { try { git(["revert", "--abort"]); } catch { /* nothing begun */ } throw error; }
    git(["commit", "-q", "-m", message]);
    return git(["rev-parse", "HEAD"]);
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
      const looked = await look(body, variation, cell);
      if (looked.failed && !change) {
        record({ type: "measured", at: now(), task: id, of: "baseline", commit, code, look: null, failed: looked.failed, ...NOTHING });
        return void commitRecord(`${id} measured: its look failed, ${looked.failed}`);
      }
      if (looked.failed) {
        const reverted = revert(change.commit, `hub: revert ${change.commit.slice(0, 9)}, ${id}: its look failed\n\n${looked.failed}`);
        record({ type: "judged", at: now(), task: id, commit: change.commit, kept: false, reverted, why: `its look failed: ${looked.failed}` });
        return void commitRecord(`${id}: ${change.commit.slice(0, 9)} reverted, its look failed`);
      }
      const measured = { type: "measured", at: now(), task: id, of: change ? "change" : "baseline", commit, code, look: looked.look, ...looked.count };
      record(measured);
      if (!change) {
        // A verdict already written on this code (its look kept with it) is the look step done.
        const written = readFileSync(join(root, looked.look, "verdict.md"), "utf8");
        if (written.includes(`${LOOKS_LINE} yes`)) record({ type: "verdict", at: now(), by: "verdict.md", task: id, code, looks: true, note: `its verdict.md, written before: ${looked.look}/verdict.md` });
        return void commitRecord(`${id} measured: ${counts(measured)}`);
      }
      const was = `${counts(s.baseline)} → ${counts(measured)}`;
      if (judge(s.baseline, measured)) {
        record({ type: "judged", at: now(), task: id, commit: change.commit, kept: true });
        commitRecord(`${id}: ${change.commit.slice(0, 9)} kept, ${was}`);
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

  const answer = (status, body) => ({ status, body });
  const refuse = (status, error) => answer(status, { error });

  return {
    /** Every skill task, as this hub sees it. */
    list: () => { const code = codeKey(); return skillTasks(facts()).map((s) => shown(s, code)); },
    has: (id) => stateOf(id) !== null,
    get: (id) => answer(200, shown(stateOf(id))),

    /** Measure every task of this hub's waiting at `measure`: on start, so a hub started again goes on. */
    resume: () => { const code = codeKey(); for (const s of skillTasks(facts())) if (mine(s) && skillStep(s, code) === "measure") queue(s.task.task); },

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
      if (holder) return refuse(409, `${holder.by} holds it`);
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
     * A verdict on the code as kept, by whoever holds the task or the owner: written as its look's
     * `verdict.md` and committed; a no on a change kept reverts it.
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
      const { measured, change } = s.kept.at(-1), file = `${measured.look}/verdict.md`;
      // Reverted first: the hub reverts nothing over files staged.
      const reverted = !looks && change ? revert(change, `hub: revert ${change.slice(0, 9)}, ${id}: it does not look like the motion\n\n${note.trim()}`) : undefined;
      writeFileSync(join(root, file), [`# ${s.task.body}'s ${s.task.variation} at ${measured.look.split("/").at(-1)}`, "", `${LOOKS_LINE} ${looks ? "yes" : "no"}`, "",
        note.trim(), "", `By ${by}, through the hub's task ${id} (counted: ${counts(measured)}).`].join("\n") + "\n");
      record({ type: "verdict", at: now(), by, task: id, code: measured.code, looks, note: note.trim(), ...(reverted ? { reverted } : {}) });
      commitRecord(`${id}: ${looks ? "looks like the motion" : reverted ? `does not look like the motion, ${change.slice(0, 9)} reverted` : "does not look like the motion"}`, [file, `${measured.look}/look.json`]);
      holders.delete(id);
      return answer(200, shown(stateOf(id)));
    },

    /** The owner's: `reopened` a task stuck, or `closed` one. */
    end(id, by, type) {
      const s = stateOf(id);
      if (!mine(s)) return refuse(409, `it is ${s.task.hub}'s: ${type} there`);
      if (type === "reopened" && !s.closed && s.reverts < STUCK_AFTER) return refuse(409, "it is neither stuck nor closed");
      if (type === "closed" && s.closed) return refuse(409, "it is closed");
      record({ type, at: now(), by, task: id });
      commitRecord(`${id} ${type} by ${by}`);
      if (type === "reopened") queue(id);
      return answer(200, shown(stateOf(id)));
    },
  };
}
