import assert from "node:assert/strict";
import test from "node:test";
import { cellOf, drillTrials, playTrial, subjectOf } from "../research/drill-trials.mjs";
import { rungsOf } from "../research/look.mjs";
import { moveValue } from "../research/skills/locomotion/move-drill.mjs";

/**
 * A probe of the low kick at sets of its trials' draws played none of them: its trials are bouts, and a draw moved a lone
 * body's start alone (facts 6022, 6026 and 6033 of the hub's record). The hub's own tests stand a look in for the real one,
 * so none played a draw of a strike's trial.
 */
test("a draw of a strike's trial starts its striker a nudge along and its foe where it was", async () => {
  const trial = drillTrials(cellOf({ body: "man", skill: "low-swing", loadout: "empty,empty" }), "twin")[0];
  // Where the two stand is read as the bout is built, which is as far as it is played.
  const built = new Error("the bout is built"), starts = [];
  for (const nudge of [0, 1e-3]) {
    await assert.rejects(playTrial(trial, subjectOf(trial).value, { nudge, prepare: ({ duel }) => {
      starts.push([duel.duelists.left, duel.duelists.right].map((one) => one.body.commanded.view.root.position.x));
      throw built;
    } }), built);
  }
  const [[mine, foe], [moved, still]] = starts;
  assert.ok(Math.abs(moved - mine - 1e-3) < 1e-6, `the striker moved ${moved - mine} m`);
  assert.equal(still, foe);
});

/**
 * Mending the balance took the back step's drill from 5 falls in 21 trials to 1, and the hub read the two codes as the same
 * (facts 6061 and 6067): a trial no punch was thrown at has no value, and was left out of the falls too, so a fall mended
 * left the reading and the mean of those left stayed 1.
 */
test("a trial of no value counts among those that stood or fell", () => {
  const trials = ["a", "b", "c"].map((name) => ({ name, protocol: "drilled" }));
  const stood = { value: null, down: false, feet: { stubs: 2 } }, fell = { value: 1, down: true, passed: false, feet: { stubs: 0 } };
  const { drilled } = rungsOf(trials, [[stood], [fell], [stood]], ["standing"]);
  assert.deepEqual([drilled.trials, drilled.value, drilled.down, drilled.each], [1, 1, 1, { b: 1 }]);
  assert.deepEqual(drilled.feet, { a: { stubs: 2, falls: 0 }, b: { stubs: 0, falls: 1 }, c: { stubs: 2, falls: 0 } });
  assert.deepEqual(drilled.byDraw.a.falls, [0]);
  assert.equal(rungsOf(trials, [[stood], [stood], [stood]], ["standing"]).drilled.value, null);
});

/**
 * Five probes of the balance's `tipped` (facts 6144 to 6154 of the hub's record) named it beside the move's settings, not
 * under `balance`: the name was dropped, 640 trials played the default, and the setting read as one that never acts.
 */
test("a move drill refuses a setting it would not give the body", async () => {
  const trial = drillTrials(cellOf({ body: "man", skill: "walk", loadout: "empty,empty" }), "twin")[0], { value } = subjectOf(trial);
  assert.throws(() => moveValue(value, { tipped: .1 }), /not tipped/);
  await assert.rejects(async () => playTrial(trial, moveValue(value, { balance: { tiped: .1 } }), {}), /tiped/);
});
