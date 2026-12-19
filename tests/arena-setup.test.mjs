import test from "node:test";
import assert from "node:assert/strict";
import { applicationContext } from "../src/app/context.ts";
import { createMatchup } from "../src/game/arena/matchup.ts";
import { mindLinks } from "../src/minds/catalog/config-link.ts";
import { modelSpec } from "../src/core/bodies/models.ts";
import { dataOf } from "../src/core/data/store.ts";

/**
 * Reproduce screen menus and mind editors reading unloaded strike, recovery and bite data during
 * compatibility checks. Load the declared compatibility data, check human and jawed bodies, and
 * leave unrelated construction data unloaded in a fresh process without the Node preload;
 * capability drills preload the data and cannot expose this startup failure.
 */
test("Arena setup loads compatibility data before offering Option Mind", async () => {
  const context = applicationContext("setup-test"), { catalog } = context;
  const { readControls, linkedMind } = createMatchup(context), { mindFaults } = mindLinks(catalog);
  assert.throws(() => dataOf("straight-punch/moving"), /mind data "straight-punch\/moving" is not loaded/);
  await catalog.loadFitData();
  const search = "?control=option-standard&matchup=man,woman";
  assert.deepEqual(readControls(search), { left: "option-standard", right: "option-standard" });
  for (const [side, model] of [["left", "man"], ["right", "woman"]]) {
    const mind = linkedMind(search, side), spec = modelSpec(model);
    assert.deepEqual(mind, { config: catalog.minds["option-standard"].config, faults: [] });
    assert.deepEqual(mindFaults(mind.config, spec), []);
    assert.equal(catalog.kindsFor("executor", spec, mind.config).find(part => part.kind === "straight-punch").reason, null);
  }
  const reptile = modelSpec("reptile"), config = catalog.minds["option-standard"].config;
  assert.equal(catalog.kindsFor("aim", reptile, config).find(part => part.kind === "first-exposed").reason, null);
  assert.equal(catalog.kindsFor("executor", reptile, config).find(part => part.kind === "bite").reason, null);
  assert.throws(() => dataOf("straight-punch/moving"), /mind data "straight-punch\/moving" is not loaded/);
});
