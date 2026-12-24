import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "../../../src/core/math/vector.ts";
import { modelSpec } from "../../../src/core/bodies/models.ts";
import { sensedSpec } from "../../../src/core/bodies/senses.ts";
import { rulebook } from "../../../src/combat/rulebook.ts";
import { MEASURED_PREDICTIONS } from "../../../src/minds/option/predictions/part.ts";

const positions = ["back", "front", "left", "right", "crouch", "half-kneel", "kneeling", "fours", "sitting", "between"];
function estimates(exchange, hidden = [], ledger = []) {
  const answers = {};
  for (const [own, other] of [["man", "man"], ["man", "skeleton"], ["woman", "skeleton"]]) {
    const spec = modelSpec(own);
    const foe = sensedSpec({ ...modelSpec(other), skills: hidden });
    const vector = new Vector3();
    for (const down of [false, true]) for (const range of [.8, 1.6]) {
      const focus = { spec: foe, centre: new Vector3(0, 1, range), velocity: vector, segments: new Map(), down, id: "other" };
      const sight = { view: { down: false, head: vector, legs: { centre: vector, velocity: vector } }, report: { ledger, actions: [] } };
      const seen = { spec, hz: 120, rate: 10, delay: 0, rules: rulebook("arena"), sight, focus, blow: null };
      const pressure = exchange.pressure(seen), cost = exchange.down(seen);
      const now = { range, apart: range };
      const prefix = [own, other, down, range].join("/");
      answers[prefix + "/edge"] = pressure.edge(now);
      answers[prefix + "/latency"] = pressure.latency;
      answers[prefix + "/peak"] = pressure.peak;
      for (const seconds of [.5, 1.65, 3]) answers[prefix + "/" + seconds] = pressure.dealt(now, { apart: range, velocity: [0, 0], seconds, from: 0 });
      for (const position of positions) answers[prefix + "/" + position] = cost(position).rate;
      answers[prefix + "/danger"] = exchange.danger({ ...seen, blow: { limb: "hand.left", foe: focus, closing: 4 } }).life;
    }
  }
  return answers;
}

// A Mind once read a foe by the skills it could itself throw, so a new skill in the catalogue changed how
// every foe was priced. A bout cannot tell a changed reader from a changed foe, so the same observations are compared.
test("what a foe is expected to do does not follow from the skills it has or how its foe's strikes went", () => {
  const missed = [{ committed: true, target: { kind: "body" }, contacts: { counts: { commit: { target: 0 } } }, began: 0, ended: 1 }];
  for (const pressure of ["independent", "observed"]) {
    const { exchange } = MEASURED_PREDICTIONS.make({ kind: "measured", pressure }, modelSpec("man"));
    const initial = estimates(exchange);
    assert.deepEqual(estimates(exchange, modelSpec("man").skills), initial);
    assert.deepEqual(estimates(exchange, [], missed), initial);
  }
});
