import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { characterNamed, modelCharacter } from "../../../src/core/bodies/models.ts";
import { builtBout } from "../../../hub/bout.mjs";

// The reflex Mind named none of its two navigations, and with several enabled none works until one is named: every walk it
// asked for was dropped, and it drew 22 of 22 bouts with a foe that does nothing (2026-12-20). Its rating did not
// show it: the foes that came to it were fought.
test("the reflex walks up to a foe that stands still and hurts it, and the still one never attacks", async () => {
  const skills = characterNamed(modelCharacter("man")).skills;
  assert.equal(skills.filter((name) => name.includes("navigation/")).length, 2, "the case: two navigations to choose of");
  const fighter = { body: "man", physique: {}, attributes: {}, loadout: ["empty", "empty"], skills };
  const { world, duel, dispose } = await builtBout({ ...fighter, mind: "reflex" }, { ...fighter, mind: "still" }, 3);
  try {
    for (let step = 0; step < 120 * 12 && duel.life("right") === 1; step++) world.step();
    assert.ok(duel.life("right") < 1, "it reached the foe and hurt it in 12 s");
    assert.equal(duel.life("left"), 1, "the still one did not hurt it");
  } finally {
    dispose();
  }
});
