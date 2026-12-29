import assert from "node:assert/strict";
import test from "node:test";
import { loadState, saveState } from "../src/core/state.ts";
import { Vector3 } from "../src/core/math/vector.ts";
import { encodeExact, decodeExact } from "../src/app/apart/codec.ts";

/**
 * Reproduce saved-record discriminator and prototype-key loss. A data failure, read from the
 * result directly; a skill drill cannot establish it.
 */
test("saved user discriminators and prototype keys retain whole records and sharing", () => {
  const item = JSON.parse('{"~":"vector","at":[1,2,3],"label":"keep","__proto__":{"keep":true}}');
  item.self = item;
  const live = { item, alias: item, vector: new Vector3(1, 2, 3) };
  const saved = structuredClone(saveState(live));
  const fork = { item: {}, alias: {}, vector: new Vector3() };
  loadState(fork, saved);
  assert.deepEqual(fork.item, item);
  assert.equal(fork.item, fork.alias);
  assert.equal(fork.item.self, fork.item);
  assert.deepEqual(fork.vector, live.vector);
});

/**
 * Reproduce sparse arrays compacted by saving. A data failure a skill drill cannot establish.
 */
test("saving sparse arrays preserves absent indices and clears stale live elements", () => {
  const source = { values: [1, , 3] }, target = { values: [0, 2, 0, 4] };
  loadState(target, structuredClone(saveState(source)));
  assert.deepEqual(target, source);
  assert.equal(Object.hasOwn(target.values, 1), false);
});

/**
 * Reproduce absent array indices becoming present `null` elements in worker text; compare the
 * complete sparse array alongside real `undefined` entries and escaped user tags.
 */
test("worker text preserves user tags and own prototype keys alongside exact numbers", () => {
  const value = JSON.parse('{"__proto__":{"keep":true},"tags":[{"$n":"NaN"},{"$u":1},{"$f":{"offset":0,"length":2}},{"$o":[]}]}');
  value.numbers = [NaN, Infinity, -Infinity, -0, undefined];
  value.sparse = [1, , undefined, , 3];
  value.tags.push({ $a: { length: 0, entries: [] } });
  value.tags.push({ $r: 1 });
  value.again = value.tags;
  const read = decodeExact(encodeExact(value));
  assert.deepEqual(read, value);
  assert.equal(read.tags, read.again);
});

/**
 * Reproduce invalid character drafts throwing for overlapping or impossible geometry, finite
 * scaling factors overflowing or underflowing physical quantities, and mixed extremes collapsing a
 * hull. These admission failures happen before a world exists, so capability drills cannot
 * establish the returned refusal contract.
 */
test("external character settings return owner refusals for geometry and numeric limits", async () => {
  const { resolveCharacter, resolveCharacterChecked } = await import("../src/core/bodies/models.ts");
  const model = "man";
  assert.deepEqual(resolveCharacterChecked({ model, attributes: { size: -1 } }), { refused: "Size must be greater than zero." });
  assert.deepEqual(resolveCharacterChecked({ model, attributes: { weight: 1.5 } }), {
    refused: "Invalid man geometry: middleTrunk intersects upperArm.left; middleTrunk intersects upperArm.right",
  });
  const capsule = resolveCharacterChecked({ model, attributes: { weight: 100 } });
  assert.deepEqual(Object.keys(capsule), ["refused"]);
  assert.match(capsule.refused, /^no capsule .+ m long holds .+ m3$/);
  // One fixture for each scaling rule.
  for (const model of ["man", "rat"]) {
    const mass = model === "man" ? "the mass times the size cubed and the weight" : "mass times size cubed and weight";
    assert.deepEqual(resolveCharacterChecked({ model, attributes: { size: 1e308 } }), { refused: mass + " is outside finite numeric representation" });
    assert.deepEqual(resolveCharacterChecked({ model, attributes: { size: 1e-308 } }), { refused: mass + " underflows a positive physical quantity" });
  }
  assert.deepEqual(resolveCharacterChecked({ model, attributes: { size: 1e100, weight: 1e-300 } }), {
    refused: "Invalid man geometry: upperTrunk: the points lie in a plane and bound no volume",
  });
  const supported = { model, attributes: { size: 1.05, weight: 1.01, strength: 1.2, speed: .9, haste: 50 } };
  assert.deepEqual(resolveCharacterChecked(supported), resolveCharacter(supported));
});

/**
 * Reproduce explicit Option service tuning throwing for a wrong role and nested Move gait settings
 * bypassing validation. Check complete path-prefixed role, unknown-kind, value and malformed-shape
 * refusals, plus nested tuning removal; physical drills construct admitted settings and cannot
 * establish this configuration boundary.
 */
test("nested configured parts return whole role and value faults before graph traversal", async () => {
  const { GAME, MINDS } = await import("../src/app/catalog.ts");
  const tuned = legs => ({ ...MINDS["option-standard"].config, tuning: { parts: { legs } } });
  const move = legs => ({ kind: "move", gaits: [{ name: "square", label: "Square", legs }], otherwise: "square" });
  const cases = [
    ...[4, [], null].map(parts => [{ ...MINDS["option-standard"].config, tuning: { parts } }, ["tuning.parts: a record of service parts"]]),
    ...[4, [], null].map(tuning => [{ ...MINDS["option-standard"].config, tuning }, ["tuning: a record of research settings"]]),
    [tuned({ kind: "walk" }), ["tuning.parts.legs: a gait part cannot go where a locomotion part goes"]],
    [tuned({ kind: "missing" }), ['tuning.parts.legs: no part of kind "missing"']],
    [tuned(move({ kind: "run", tuning: { walk: { run: -1 } } })),
      ["tuning.parts.legs.gaits.0.legs: a walk and run's walk gives only the walk's settings, each finite, its run, turns and leg positive, timed to its haste to the power 0, 1/2 or 1"]],
    [tuned(move({ kind: "move" })), ["tuning.parts.legs.gaits.0.legs: a locomotion part cannot go where a gait part goes"]],
    [tuned(move({ kind: "missing" })), ['tuning.parts.legs.gaits.0.legs: no part of kind "missing"']],
    [tuned({ ...move({ kind: "walk" }), gaits: null }), ["tuning.parts.legs: gaits: a list of named gait parts"]],
    [tuned({ ...move({ kind: "walk" }), gaits: [null] }), ["tuning.parts.legs.gaits.0.legs: no part of kind undefined"]],
  ];
  for (const [config, faults] of cases) assert.deepEqual(GAME.treeFaults(config), faults);
  const configured = move({ kind: "run", tuning: { walk: { run: 1 } } });
  assert.deepEqual(GAME.treeFaults(tuned(configured)), [], "the valid nested configuration reaches the same admission path");
  assert.deepEqual(GAME.withoutTuning(configured), move({ kind: "run" }));
  assert.deepEqual(configured.gaits[0].legs.tuning, { walk: { run: 1 } }, "stripping owns its copy");
});

/**
 * The straight punch's Option holds the weights its aim picks a place on the trunk by, and they were
 * kept as research `tuning`, which a link drops: a Mind that named its Options punched elsewhere
 * once a link carried it, and the hub refused to play one.
 */
test("a part holds nothing by default that a link drops", async () => {
  const { GAME } = await import("../src/app/catalog.ts");
  const parts = Object.values(GAME.allParts()).filter((part) => part.defaults);
  assert.ok(parts.length > 50, `only ${parts.length} parts were read`);
  for (const { label, defaults } of parts) assert.deepEqual(GAME.withoutTuning(defaults), defaults, label);
});
