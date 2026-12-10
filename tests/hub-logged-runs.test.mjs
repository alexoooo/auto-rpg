import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LoggedRuns } from "../hub/logged-runs.mjs";
import { BUDGET_HOURS } from "../hub/recipe.mjs";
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
  return { root, git, tree: join(root, ".tmp/trees/before"), commit: git("rev-parse", "HEAD").slice(0, 9) };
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

    // A reading whose script never ends, and a run asked behind it on the queue.
    endless = true;
    played.length = 0;
    const hours = 0.3 / 3600;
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
