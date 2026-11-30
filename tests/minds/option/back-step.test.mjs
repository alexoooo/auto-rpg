import test from "node:test";
import assert from "node:assert/strict";
import "../../harness/preload-data.mjs";
import { modelSpec } from "../../../src/core/bodies/models.ts";
import { backStepping } from "../../../src/minds/option/options/back-step.ts";
import { MEASURED_PREDICTIONS } from "../../../src/minds/option/predictions/part.ts";

/**
 * The back step was left out of every Mind reading its skill's predictor: it was offered only
 * where its outcome model answered from profiles (`ActOutcomes.read`), and a predictor answers
 * from none. Nothing else shows it: the Mind plays on without it, and a match reads only worse.
 */
test("the back step is on offer to the man wherever his outcome model answers it", () => {
  const spec = modelSpec("man"), outcomes = MEASURED_PREDICTIONS.make({ kind: "measured", outcomes: "predicted" }).outcomes;
  assert.ok(outcomes.act("steps", { body: "man", stature: spec.stature.value, skill: "back-step", limb: null, hz: 120, reaction: null, rate: 20, delay: 1 }), "the fixture's model answers the back step");
  assert.equal(backStepping({ spec, outcomes, walk: null, hz: 120, rate: 20, delay: 1, falls: null }).length, 1);
});
