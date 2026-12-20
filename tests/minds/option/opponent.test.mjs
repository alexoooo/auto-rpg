import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "../../../src/core/math/vector.ts";
import { modelSpec } from "../../../src/core/bodies/models.ts";
import { sensedSpec } from "../../../src/core/bodies/senses.ts";
import { rulebook } from "../../../src/combat/rulebook.ts";
import { dataOf } from "../../../src/core/data/store.ts";
import { measuredExchange, MEASURED_PREDICTIONS } from "../../../src/minds/option/predictions/part.ts";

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

// Removing an unequipped low front kick moved even Rogue versus Skeleton. A bout cannot isolate
// a change to the reader from changed opponent movement, so compare the same observations.
test("an unused strike predictor cannot change the independent opponent estimate", () => {
  const all = dataOf("strike-predictors"), without = all.filter(one => one.skill !== "low-kick/swing");
  assert.ok(without.length < all.length);
  const missed = [{ committed: true, target: { kind: "body" }, contacts: { counts: { commit: { target: 0 } } }, began: 0, ended: 1 }];
  for (const [mode, pressure] of [
    ["independent", null], ["independent", dataOf("foe-pressure")], ["observed", dataOf("observed-foe-pressure")],
  ]) {
    const read = strikes => measuredExchange(mode, strikes, pressure);
    const initial = estimates(read(all));
    assert.deepEqual(estimates(read(all)), initial);
    assert.deepEqual(estimates(read(without)), initial);
    assert.deepEqual(estimates(read([...all].reverse())), initial);
    assert.deepEqual(estimates(read([])), initial);
    assert.deepEqual(estimates(read(all), modelSpec("man").skills), initial);
    assert.deepEqual(estimates(read(all), [], missed), initial);
    if (pressure) assert.deepEqual(estimates(MEASURED_PREDICTIONS.make({ kind: "measured", pressure: mode }, modelSpec("man")).exchange), initial);
  }
  const { outcomes, exchange } = MEASURED_PREDICTIONS.make({ kind: "measured" }, modelSpec("man"));
  assert.deepEqual(estimates(exchange), estimates(measuredExchange("observed", without, dataOf("observed-foe-pressure"))));
  assert.ok(outcomes.act("strikes", { skill: "low-kick/swing", limb: all.find(one => one.skill === "low-kick/swing").limbs[0] }));
});
