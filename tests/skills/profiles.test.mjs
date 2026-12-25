import "../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { resolveCharacter } from "../../src/core/bodies/models.ts";
import { readProfile } from "../../src/skills/framework/profile/reading.ts";
import { loadData } from "../../src/core/data/store.ts";
import { skillDigest } from "../../research/skills/profile-origin.mjs";
import { record } from "../../src/minds/option/predictions/by-hand.ts";
import { buildBout } from "../../src/app/node/evaluation.ts";
import { recipeOf } from "../../src/app/node/setup.ts";
import { reportNow } from "../../src/minds/seat/apart.ts";

/**
 * **A bout's first decisions read each strike's measured predictor**: a strike was measured at the
 * senses' reaction time (`Senses.reaction`), and a foe carried for less than that is shown as it
 * stood when the bout began. Read at how old that showing was, every strike was priced by hand
 * ("measured with senses 0.15 s late, read 0 s late") until the bout was 0.15 s old. A strike says
 * where its reading comes from (`Engagement.reads`), so the punch must say it is measured, with
 * nothing changed since, under the Mind its predictor was fitted on (the Tuned Warrior's forks).
 */
test("a bout's first decision prices a measured strike by its predictor", async () => {
  const recipe = recipeOf("?matchup=man,man&control=option-tuned,option-tuned&left.loadout=empty,empty&right.loadout=empty,empty", { left: {}, right: {} }, "open");
  const bout = await buildBout(recipe);
  try {
    bout.world.step(2); // the decision is made in the first step, and carried out and told of in the second
    const punch = reportNow(bout.duel.duelists.left.minded.report).engagement?.reads?.find((read) => read.what.startsWith("straight-punch"))?.source;
    assert.ok(punch, "the fixture's mind must have decided and said what its punch reads");
    assert.equal(punch.kind, "measured", "the punch is priced by its measured predictor at a bout's start");
    assert.deepEqual(punch.stale, [], "a strike read as stale for the age of what the senses show at a bout's start");
  } finally { bout.dispose(); }
});

/**
 * **A strike priced by hand reads its tries of its own limb** (`record`): a low kick its executor gave
 * up on before committing (`stalled`) is a try that landed nothing, so a foot that keeps failing
 * from where it stands is priced down, not retried from there forever; the other foot's record is
 * its own, and a try the mind let go (`cancelled`) is no try.
 */
test("a strike's record counts its own limb's tries its executor gave up on", () => {
  const none = { target: 0, block: 0, incidental: 0, world: 0 };
  const ended = (id, effector, kind, committed) => ({ id, action: "low-kick", effector, target: { kind: "body", id: "foe", region: { kind: "mark", mark: "middle" } },
    sequence: id, began: id, ended: id + .5, ending: { kind }, committed, observations: [], observed: 0,
    contacts: { counts: { prepare: none, commit: none, release: none }, loadedInCommit: false, blockedSegments: [], lastTarget: null } });
  const right = { name: "low-kick", effectors: ["foot.right"] }, left = { name: "low-kick", effectors: ["foot.left"] };
  const stalled = [1, 2, 3].map((id) => ended(id, "foot.right", "stalled", false));
  const fresh = record([], right);
  assert.ok(record(stalled, right).lands < fresh.lands, `three stalled tries lower the foot's record: ${record(stalled, right).lands} against ${fresh.lands}`);
  assert.deepEqual(record(stalled, left), record([], left), "the other foot's record is its own");
  assert.deepEqual(record([...stalled, ended(4, "foot.right", "cancelled", false)], right), record(stalled, right), "a try let go is no try");
});


/**
 * Aim-owned data changed without changing the skill digest.
 */
test("a skill's identity includes the selected aim's declared data", async () => {
  await loadData(["aim-audit-a", "aim-audit-b"], { "aim-audit-a": async () => ({ value: 1 }), "aim-audit-b": async () => ({ value: 2 }) });
  const spec = resolveCharacter({ model: "man" }).spec;
  const action = Object.freeze({ name: "audit", executor: "audit", effectors: ["hand.right"], aim: { kind: "audit-aim" } });
  const executors = [Object.freeze({ name: "audit", kind: "audit-executor" })];
  const lookup = key => ({ of(role) { return role === "aim" ? { reads: () => [key] } : {}; } });
  assert.notEqual(skillDigest(lookup("aim-audit-a"), spec, executors, action), skillDigest(lookup("aim-audit-b"), spec, executors, action));
});

/**
 * A failed zero-duration trial produced NaN instead of a failed finite rate.
 */
test("a zero-length failed profile trial has a finite failed rate", () => {
  const spec = resolveCharacter({ model: "man" }).spec;
  const start = { phase: "clear", range: 1 };
  const reading = readProfile({ measured: { body: spec.model, stature: spec.stature.value, skill: "s", hz: 120, reaction: null }, trials: [{ start, done: false, dealt: 0, taken: 0, seconds: 0, recovers: null, down: false }] }, spec);
  assert.equal(reading.rate(start, spec), 0);
  assert.equal(reading.expect(start, spec).done, 0);
  assert.equal(reading.peak("clear", spec), 0);
});
