import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Vector3 } from "../../../src/core/math/vector.ts";
import { modelSpec } from "../../../src/core/bodies/models.ts";
import { rulebook } from "../../../src/combat/rulebook.ts";
import { again } from "../../../src/minds/option/choosers/again.ts";
import { strike } from "../../../src/minds/option/options/strike.ts";
import { BY_HAND, CLINCHED } from "../../../src/minds/option/predictions/by-hand.ts";
import { predictedFoe } from "../../../src/minds/option/predictions/exchange/foe.ts";
import { ProfileExchange } from "../../../src/minds/option/predictions/exchange/profile.ts";
import { STRIKE_OUTCOMES, strikeOutcomes, validStrikeOutcome } from "../../../src/minds/option/predictions/strike-outcome.ts";
import { situationAfter } from "../../../src/minds/option/situation/imagined.ts";
import { Perceiver } from "../../../src/minds/option/situation/percepts.ts";
import { reachMemory } from "../../../src/minds/option/situation/reach-memory.ts";
import { unpackedTrees } from "../../../src/core/data/heap-trees.ts";

/**
 * A fitted strike once said one place it left the body, 0.15 m from where a low kick began: no
 * share of them stayed, so a search counted no kick at a walk's end, and the Mind stood off a foe
 * lying down. No drill shows it: a drill orders its strike, and the pose fingerprint plays the
 * Minds in use, which do not read these fits.
 */
test("a search counts each fitted strike where a walk ends, the body at rest there or still walking in", () => {
  const spec = modelSpec("man"), reading = new Perceiver(new ProfileExchange({ foe: predictedFoe([], BY_HAND), pressure: null, guesses: BY_HAND }));
  const actions = { needs: () => [], readiness: () => ({ kind: "ready" }), around: null };
  const root = reading.at({ spec, hz: 120, delay: 0, rules: rulebook("arena"), reach: reachMemory(), risen: { state: { rising: null, tumbled: 0, regained: 0 } },
    focus: { id: "foe", spec, centre: new Vector3(0, 1, 1), velocity: new Vector3(), segments: new Map(), life: 1, down: false, time: 0 },
    sight: { actions, view: { down: false, ground: null, reading: { stamp: 1 }, head: new Vector3(0, 1.7, 0), legs: { centre: new Vector3(), velocity: new Vector3() },
      senses: { life: 1 }, time: 0.15 }, report: { legs: {}, ledger: [], actions: [] } } });
  const fits = Object.fromEntries(Object.entries(STRIKE_OUTCOMES).map(([skill, key]) =>
    [skill, unpackedTrees(JSON.parse(readFileSync(new URL(`../../../assets/minds/${key}.json`, import.meta.url), "utf8")))]));
  const search = { horizon: 20, lands: false, weight: () => 1, modelAt: ({ option, target }, at) => option.model(at, target),
    child: situationAfter, price: ({ dealt, taken }) => dealt - taken, leaf: (at, reach, { dealt, taken }) => dealt - taken };
  for (const [skill, fit] of Object.entries(fits)) {
    assert.ok(validStrikeOutcome(fit), `${skill}'s fit reads other features`);
    const limb = skill.startsWith("low-kick") ? "foot.right" : "hand.right";
    const option = strike({ action: { name: skill, executor: skill, effectors: [limb], regions: [{ kind: "mark", mark: "any" }] }, walk: null, throws: 1, guesses: BY_HAND, name: skill, foe: null, carried: false,
      measure: { spec, measured: null, act: null, falls: CLINCHED, fitted: strikeOutcomes(fits, spec)(skill, limb) } });
    for (const speed of [0, 1.2]) {
      const arrived = situationAfter(root, { velocity: { x: 0, z: speed } }, 1);
      assert.equal(option.model(arrived, 0)?.from.dealt.kind, "measured", `${skill} is not priced by its fit`);
      const worth = again(search, { option, target: 0 }, arrived, { dealt: 0, taken: 0, orders: 0, seconds: 1 });
      assert.ok(Number.isFinite(worth), `${skill} at ${speed} m/s is worth ${worth} at a walk's end`);
    }
  }
});
