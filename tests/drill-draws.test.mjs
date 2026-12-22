import assert from "node:assert/strict";
import test from "node:test";
import { cellOf, drillTrials, playTrial, subjectOf } from "../research/drill-trials.mjs";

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
