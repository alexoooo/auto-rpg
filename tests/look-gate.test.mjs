import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cmaSearch } from "../research/cma.mjs";

/** A look no one has made: the run at settings never looked at, so its look's code has no verdict. */
const UNLOOKED = Object.freeze({ body: "man", variation: "walk-run/walk-run", tuning: { "never looked at": true } });

/**
 * The run's actor was retrained (`979a07ec7`) with no look at the run on its code, its authored
 * part never read alone: the learning server started any environment. Start the server on an
 * environment naming no look, on one training a skill that says it trains none (`look: null`), and
 * on one whose look has no verdict, and verify each is refused
 * before a worker starts, naming what to do. No drill shows a run that should not have started.
 */
test("a training run starts only on a look at the movement it trains", () => {
  const dir = mkdtempSync(join(tmpdir(), "look-gate-"));
  const refusal = (environment) => {
    const file = join(dir, `${Object.keys(environment).join("-")}.json`), config = join(dir, `config-${Object.keys(environment).join("-")}.json`);
    writeFileSync(file, JSON.stringify(environment));
    writeFileSync(config, JSON.stringify({ environment: file, workers: 1, each: 1 }));
    const run = spawnSync(process.execPath, ["research/run-learning-server.mjs", config], { encoding: "utf8", input: "", timeout: 60_000 });
    assert.notEqual(run.status, 0, `the server ran on ${JSON.stringify(environment)}`);
    assert.equal(run.stdout.includes('"ready"'), false, "a refused run served no environment");
    return run.stderr;
  };
  assert.match(refusal({ kind: "cases" }), /names no look/);
  assert.match(refusal({ kind: "cases", look: null, subject: { preset: "option-ranked", gait: "run", steered: true } }), /trains a skill's learner, so it names the movement's look/);
  assert.match(refusal({ kind: "cases", look: UNLOOKED }), /no look at man's walk-run\/walk-run as its code is now: look at it first \(npm run look -- man walk-run\/walk-run/);
});

/** The same gate on a search (`cmaSearch`): one naming no look, or one whose look has no verdict, plays no candidate. */
test("a search starts only on a look at the movement it tunes", async () => {
  let played = 0;
  const score = async () => { played++; return { score: 0 }; };
  await assert.rejects(cmaSearch({ n: 1, start: [0.5], lambda: 2, generations: 1, score }), /names the movement it tunes/);
  await assert.rejects(cmaSearch({ n: 1, start: [0.5], lambda: 2, generations: 1, score, look: UNLOOKED }), /no look at man's walk-run\/walk-run as its code is now/);
  assert.equal(played, 0);
});
