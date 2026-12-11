import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LoggedRuns } from "../hub/logged-runs.mjs";
import { BUDGET_HOURS } from "../hub/recipe.mjs";
import { askReplay } from "../hub/replays.mjs";
import { askStepTimes } from "../hub/step-times.mjs";

/** A repository of its own with one commit, and a worktree of it at `.tmp/trees/before` on that commit. */
function repositoryWithTree() {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), "hub-runs-")));
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  git("init", "-q");
  git("config", "user.email", "test@hub.invalid");
  git("config", "user.name", "test");
  git("config", "commit.gpgsign", "false");
  git("config", "core.autocrlf", "false");
  writeFileSync(join(root, "game.txt"), "the game\n");
  writeFileSync(join(root, ".gitignore"), ".tmp/\n");
  git("add", "-A");
  git("commit", "-qm", "start");
  git("worktree", "add", "-q", "--detach", ".tmp/trees/before");
  const head = git("rev-parse", "HEAD");
  return { root, git, tree: join(root, ".tmp/trees/before"), head, commit: head.slice(0, 9) };
}

/** A queue as the hub's server keeps one, with `settled()` to wait for every job on it. */
function hubQueue() {
  let queue = Promise.resolve();
  const settled = async () => {
    for (let seen; seen !== queue;) {
      seen = queue;
      await queue;
    }
  };
  return { settled, run: (job) => { queue = queue.then(job); } };
}

/**
 * The hub reads the step's time for a worker whose shell is refused the script, and no hub was
 * started to try the route, so nothing else runs this code. It would be wrong in ways its log
 * does not show: the code after played first or the code before played once leaves no noise band
 * to set the reading against; a file changed and not committed is timed as if it were the
 * commit named; and a script that never ends holds the hub's one queue, so no task is measured
 * again until the hub is restarted. The script is stood in by a child that prints where it was
 * played, and by one that never ends. No drill plays a route of the hub's.
 */
test("the hub reads the step's time before, after and before again, and ends a reading past its hours", async () => {
  const { root, git, tree, commit } = repositoryWithTree();
  try {
    const played = [];
    let endless = false;
    const node = (args, cwd) => {
      played.push([args, cwd]);
      const script = endless ? "setInterval(() => {}, 1000)" : "console.log('timed')";
      return spawn(process.execPath, ["-e", script], { cwd, stdio: ["ignore", "pipe", "pipe"] });
    };
    const queue = hubQueue();
    let clock = 0;
    const runs = new LoggedRuns({ root, node, queue: queue.run, now: () => `t${++clock}` });
    const args = ["--runs", "2"];
    const ask = { by: "worker", before: ".tmp/trees/before", after: ".", args };

    assert.deepEqual(askStepTimes(runs, { ...ask, before: "elsewhere" }), { status: 400, body: { error:
      "{ by, before, after, args, hours }: before and after two checkouts of this repository, each \".\" for the main one or a "
      + `worktree's path (., .tmp/trees/before); args the flags of research/step-time.mjs; hours up to ${BUDGET_HOURS}` } });
    writeFileSync(join(tree, "game.txt"), "the game, changed\n");
    assert.deepEqual(askStepTimes(runs, ask), { status: 400, body: { error:
      "game.txt in .tmp/trees/before changed and not committed: a time is read on committed code alone" } });
    git("-C", tree, "checkout", "-q", "--", "game.txt");
    assert.deepEqual(played, [], "a refused reading plays nothing");

    const answer = askStepTimes(runs, ask);
    const log = answer.body.timing.log;
    assert.match(log, /^\.tmp\/step-times\/[0-9a-f]{12}\.log$/);
    assert.deepEqual(answer, { status: 202, body: { timing: { ...ask, since: "t1", log }, then: "GET /step-times" } });
    await queue.settled();
    const script = "research/step-time.mjs";
    assert.deepEqual(played, [[[script, ...args], tree], [[script, ...args], root], [[script, ...args], tree]]);
    assert.equal(readFileSync(join(root, log), "utf8"), [
      "the step's time on the code before, the code after and the code before again: node research/step-time.mjs --runs 2",
      "", `before: .tmp/trees/before at ${commit}`, "timed", "", "exit 0",
      "", `after: . at ${commit}`, "timed", "", "exit 0",
      "", `before again: .tmp/trees/before at ${commit}`, "timed", "", "exit 0", "",
    ].join("\n"));

    // A reading whose script never ends, and a run asked behind it on the queue. Its hours are two
    // seconds: they begin as the run does, before Git is asked what each checkout stands on, and on
    // a busy machine a third of a second was spent there before the first script was played.
    endless = true;
    played.length = 0;
    const hours = 2 / 3600;
    const stuck = askStepTimes(runs, { ...ask, hours }).body.timing;
    const behind = runs.start("measures", { by: "worker" }, 1, (said) => said.say("measured"));
    await new Promise((done) => setTimeout(done, 50));
    assert.deepEqual([runs.running("step-times"), runs.running("measures")], [stuck, null], "one run at a time, in the order asked");
    await queue.settled();
    assert.deepEqual([runs.running("step-times"), runs.running("measures")], [null, null]);
    assert.deepEqual(played, [[[script, ...args], tree]], "a reading ended for its hours plays no more");
    assert.equal(readFileSync(join(root, stuck.log), "utf8"), [
      "the step's time on the code before, the code after and the code before again: node research/step-time.mjs --runs 2",
      "", `before: .tmp/trees/before at ${commit}`, "", `ended by the hub: past its ${hours} h`, "", "exit null", "",
    ].join("\n"));
    assert.equal(readFileSync(join(root, behind.log), "utf8"), "measured\n", "the run behind it is played once it is ended");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

/**
 * A refactor of an evaluation's readers is proved by its kept rows played again, and the
 * evaluation's own check of found rows compares digests alone, on a few rows. A digest is of the
 * case's trace, so a reader that reads the same trace otherwise keeps every digest and moves a
 * reading: the second row here. The route is the one check that would name it, an agent's shell
 * is refused the evaluation, and no hub was started to try the route, so nothing else runs this
 * code. The evaluation is stood in by a child that writes the rows it would. Played in the main
 * checkout it would write over the rows it is set against, which is the refusal asserted.
 */
test("the hub plays kept rows again in a worktree and names each that moved, and what of it moved", async () => {
  const { root, tree, head, commit } = repositoryWithTree();
  try {
    const origin = (from) => ({ commit: from, changed: false, date: "2026-12-10T00:00:00.000Z" });
    const row = (key, reading, digest, played, from = head) => (
      { subjects: ["man", "rat"], condition: { gap: 2 }, world: {}, key, reading, digest, played, fault: null, from: origin(from) });
    const kept = new Map([
      row("same", { hit: 1 }, "d1", 2), row("read", { hit: 1 }, "d2", 2), row("trace", { hit: 1 }, "d3", 2),
      row("stale", { hit: 1 }, "d5", 2),
    ].map((one) => [one.key, one]));
    const written = [
      row("same", { hit: 1 }, "d1", 2), row("read", { hit: 0 }, "d2", 2), row("trace", { hit: 1 }, "d3x", 2.5),
      row("new", { hit: 1 }, "d4", 2), row("stale", { hit: 0 }, "d5x", 2, "an-older-commit"),
    ];
    const played = [];
    const node = (args, cwd) => {
      played.push([args, cwd]);
      const write = "require('node:fs').writeFileSync(process.argv[1], process.argv[2]); console.log('played')";
      const wrote = JSON.stringify({ cases: written });
      return spawn(process.execPath, ["-e", write, args.at(-1), wrote], { cwd, stdio: ["ignore", "pipe", "pipe"] });
    };
    const queue = hubQueue();
    const runs = new LoggedRuns({ root, node, queue: queue.run, now: () => "t1" });
    const asked = [];
    const keptRows = (evaluation) => {
      asked.push(evaluation);
      return kept;
    };
    const ask = { by: "worker", tree: ".tmp/trees/before", evaluation: "strike", protocol: "still", subjects: ["man"], minutes: 30 };

    assert.deepEqual(askReplay(runs, keptRows, { ...ask, tree: "." }), { status: 400, body: { error:
      "{ by, tree, evaluation, protocol, subjects, minutes }: tree a worktree of this repository's (.tmp/trees/before), never the main "
      + "checkout, whose rows it is set against; evaluation and protocol as scripts/evaluate.mjs names them; subjects its names for them; "
      + `minutes its budget, up to ${BUDGET_HOURS * 60}` } });
    assert.deepEqual([played, asked], [[], []], "a refused replay reads and plays nothing");

    const answer = askReplay(runs, keptRows, ask);
    const log = answer.body.replaying.log;
    assert.match(log, /^\.tmp\/replays\/[0-9a-f]{12}\.log$/);
    assert.deepEqual(answer, { status: 202, body: { replaying: { ...ask, since: "t1", log }, then: "GET /replays" } });
    await queue.settled();
    const out = join(root, log.replace(/\.log$/, ".json"));
    const args = ["scripts/evaluate.mjs", "strike", "man", "--protocol", "still", "--fresh", "--budget", "30", "--json", out];
    assert.deepEqual([played, asked], [[[args, tree]], ["strike"]]);
    assert.equal(readFileSync(join(root, log), "utf8"), [
      `strike played again in .tmp/trees/before at ${commit}, against the 4 rows the main checkout keeps of it`,
      `node ${args.join(" ")}`, "", "played", "", "exit 0", "",
      "moved (reading): man v rat {\"gap\":2} read",
      "moved (played, digest): man v rat {\"gap\":2} trace",
      `rows played on ${commit}: 4; of them with a row kept in the main checkout: 3; of those moved: 2`,
      "rows found in the worktree from other code and not compared: 1",
      `the rows it played are in ${out}`, "",
    ].join("\n"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
