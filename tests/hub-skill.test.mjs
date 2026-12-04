import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { skillWorkflow, STALL } from "../hub/skill.mjs";

/**
 * The hub's skill workflow carried a skill from nothing to closed only in pieces, each piece
 * played by hand on a second hub, and four of its defects were found that way, each after the
 * last was called done: a change kept did not become the code the next was made on (the record
 * compared the commit measured with the change's); a file left changed and not committed was never
 * seen (`git status` trimmed of its first column); a change its drill could not tell from the code
 * it changed (a search added) was reverted as not better; and a search's best, confirmed by its
 * own confirmation and said to look right, was reverted on its drill for one trial more down,
 * so a skill could not be tuned or installed. A search then ran seven hours past the readings that
 * answered it (its best never beat its start on the rate it is judged at): the search here reads
 * so, runs on until it is stopped, and the hub must end it and confirm what it has. One agent here works one task the whole way, as its
 * instruction says (written, looked at, worked, tuned, installed, closed), on a repository of its
 * own, the look and the search stood in by what they would count (`skill.json`), and the whole
 * record is asserted. No drill or match shows the workflow; a hub played by hand takes hours.
 */
test("an agent alone takes a skill from not written to installed through the hub", async () => {
  const root = mkdtempSync(join(tmpdir(), "hub-skill-"));
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  try {
    git("init", "-q");
    git("config", "user.email", "test@hub.invalid"); git("config", "user.name", "test"); git("config", "commit.gpgsign", "false");
    writeFileSync(join(root, "README"), "a skill\n");
    git("add", "-A"); git("commit", "-qm", "start");

    // The look: what `skill.json` (or the settings looked at) counts, in a folder of its counts, its verdict a template's no.
    const look = async (body, variation, cell, tuning = null) => {
      const file = join(root, "skill.json");
      if (!tuning && !existsSync(file)) return { failed: "Error: kick/front is not written" };
      const count = tuning ?? JSON.parse(readFileSync(file, "utf8")), code = createHash("sha1").update(JSON.stringify(count)).digest("hex").slice(0, 12);
      const dir = `research/looks/${body}/${variation.replace("/", "-")}/${code}`;
      mkdirSync(join(root, dir), { recursive: true });
      writeFileSync(join(root, dir, "look.json"), JSON.stringify({ ...count, strips: [] }));
      if (!existsSync(join(root, dir, "verdict.md"))) writeFileSync(join(root, dir, "verdict.md"), "Looks like the motion: no\n");
      return { look: dir, code, count };
    };
    // The search: its best one trial more down than the code it tunes (its drill worse, its own confirmation better), written where asked; its readings never rising, and it never ending of itself.
    const best = { trials: 4, passed: 1, down: 1, value: 0.3 };
    const stalled = Array.from({ length: STALL + 1 }, (_, i) => JSON.stringify({ reading: { judged: null, against: 0.2, seconds: i } }) + "\n").join("");
    const node = (args) => {
      let out = "";
      if (args.includes("--write")) writeFileSync(join(root, "skill.json"), JSON.stringify(best));
      else if (args.includes("--confirm")) out = JSON.stringify({ kept: "best", best: { score: 0.3 }, base: { score: 0.2 }, against: "record" });
      else {
        const file = join(root, args[args.indexOf("--out") + 1]);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, JSON.stringify({ log: [{}], best: { score: 0.3, settings: best } }));
        return spawn(process.execPath, ["-e", `process.stderr.write(${JSON.stringify(stalled)}); setInterval(() => {}, 1000)`]);
      }
      return spawn(process.execPath, ["-e", `process.stdout.write(${JSON.stringify(out)})`]);
    };

    const facts = [];
    let queue = Promise.resolve();
    const hub = skillWorkflow({
      root, facts: () => facts, record: (fact) => facts.push(fact), now: () => new Date().toISOString(), look, node, searches: () => ["kick/front"],
      commitRecord: (message, paths = []) => { if (paths.length) git("add", "-f", ...paths); git("commit", "-q", "--allow-empty", "-m", message); },
      run: (job) => { queue = queue.then(job); },
    });
    const settled = async () => { for (let seen; seen !== queue;) { seen = queue; await queue; } };
    const ok = ({ status, body }) => { assert.equal(status, 200, JSON.stringify(body)); return body; };
    const agent = "agent";
    const id = ok(hub.open({ by: agent, body: "man", variation: "kick/front", cell: "kick" })).id;
    const step = () => ok(hub.get(id)).step;
    const commit = (file, text, message) => { writeFileSync(join(root, file), text); git("add", file); git("commit", "-qm", message); return git("rev-parse", "HEAD"); };
    const change = async (file, text, note) => {
      ok(hub.take(id, agent));
      ok(hub.result(id, { by: agent, commit: commit(file, text, note), note }));
      await settled();
    };
    const verdict = async (note) => { ok(hub.take(id, agent)); ok(hub.verdict(id, { by: agent, looks: true, note })); await settled(); };
    const skill = (passed, down, value) => JSON.stringify({ trials: 4, passed, down, value });

    hub.resume();
    await settled();
    assert.equal(step(), "change", "a skill not written yet is a baseline counting nothing, there to be written");
    await change("skill.json", skill(0, 0, 0.1), "write it");
    assert.equal(step(), "look");
    await verdict("a kick");
    await change("skill.json", skill(0, 0, 0.05), "a worse one");
    assert.equal(readFileSync(join(root, "skill.json"), "utf8"), skill(0, 0, 0.1), "the worse change is reverted");
    ok(hub.take(id, agent));
    const landing = commit("skill.json", skill(1, 0, 0.2), "it lands");
    writeFileSync(join(root, "README"), "left changed\n");
    assert.match(hub.result(id, { by: agent, commit: landing, note: "it lands" }).body.error, /README changed and not committed/);
    git("checkout", "--", "README");
    ok(hub.result(id, { by: agent, commit: landing, note: "it lands" }));
    await settled();
    await verdict("a kick that lands");
    await change("README", "its search added\n", "a change its drill cannot tell");
    assert.equal(step(), "change", "the same look keeps its verdict");
    ok(hub.take(id, agent));
    ok(hub.tune(id, { by: agent }));
    await settled();
    assert.equal(step(), "look", "the search's best awaits a verdict on its look");
    await verdict("its best, a kick");
    assert.equal(readFileSync(join(root, "skill.json"), "utf8"), JSON.stringify(best), "the best is written");
    assert.equal(step(), "change");
    await change("skill.json", skill(1, 1, 0.25), "installed: its predictor fitted again");
    await verdict("installed, a kick");
    ok(hub.end(id, agent, "closed"));
    assert.equal(step(), "closed");

    const said = (f) => [f.type, f.of ?? f.by ?? "", f.failed ? "failed" : "", f.kept === undefined ? "" : f.kept, f.did ?? "", f.reverted ? "reverted" : "", f.looks === undefined ? "" : f.looks]
      .filter((x) => x !== "").join(" ");
    assert.deepEqual(facts.map(said), [
      "skill-task agent",
      "measured baseline failed",
      "changed agent", "measured change", "judged true",
      "verdict agent true",
      "changed agent", "measured change", "judged false reverted",
      "changed agent", "measured change", "judged true",
      "verdict agent true",
      "changed agent", "measured change", "judged true same",
      "tuning agent", "priced", "tuned best",
      "verdict agent true",
      "changed search", "measured change", "judged true held",
      "changed agent", "measured change", "judged true held",
      "verdict agent true",
      "closed agent",
    ]);
    assert.match(facts.find((f) => f.type === "tuned").stopped, new RegExp(`not raised in ${STALL} readings`), "the hub ended the search on its readings");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
