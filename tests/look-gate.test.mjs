import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cmaSearch } from "../research/cma.mjs";
import { readAlone, requireLooks, shareFault } from "../research/look-gate.mjs";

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

/**
 * The run's and the punch's actors were installed with no reading of what their authored parts
 * pass alone, so nothing said what training covered. An install keeping under two-thirds of its
 * actor's pass share alone is refused unless its authored work is listed open, and allowed at
 * two-thirds or once listed.
 */
test("an actor is installed only beside what its authored part passes alone", () => {
  assert.match(shareFault({ alone: 0.5, actor: 0.9 }, "walk-run/walk-run", false), /walk-run\/walk-run alone passes 0.50 of its drill, under two-thirds of its actor's 0.90/);
  assert.equal(shareFault({ alone: 0.5, actor: 0.9 }, "walk-run/walk-run", true), null);
  assert.equal(shareFault({ alone: 0.6, actor: 0.9 }, "walk-run/walk-run", false), null);
});

/**
 * The low front kick's strike profile and predictor were written (strike-profiles.mjs --write)
 * with no look at it on its code, so a skill never shown working was priced into every Mind. A
 * table of predictors fitting a variation with no look is refused before it is written
 * (`research/skills/predictors.mjs --write`); no drill shows a predictor that should not have been written.
 */
test("a skill's predictor is written only on a look at it", () => {
  assert.throws(() => requireLooks([{ body: "man", skill: "low-kick/never-looked-at" }]), /no look at man's low-kick\/never-looked-at as its code is now/);
});

/**
 * The head punch, which holds no learned actor, could not be given its first: the training gate
 * asked for a look played with the actor off, and a look says that only of a skill that holds one.
 * A look of a skill with no actor is of its authored part; one of a skill that holds an actor is
 * only where it was played alone.
 */
test("a skill that holds no actor is read alone by any look of it", () => {
  assert.equal(readAlone({ alone: false }, false), true);
  assert.equal(readAlone({ alone: false }, true), false);
  assert.equal(readAlone({ alone: true }, true), true);
});
