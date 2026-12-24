import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { characterNamed, modelCharacter } from "../../../src/core/bodies/models.ts";
import { defaultMind } from "../../../src/app/catalog.ts";
import { builtBout } from "../../../hub/bout.mjs";

const HANDS = { left: "empty", right: "empty" };
const skills = characterNamed(modelCharacter("man")).skills;
const fighter = { body: "man", physique: {}, attributes: {}, loadout: ["empty", "empty"], skills };

/** `mind` against the foe that stands and gets up and never attacks, 3 m apart: it reaches the foe and hurts it in 12 s, and the foe strikes at nothing. */
async function reaches(mind) {
  const { world, duel, dispose } = await builtBout({ ...fighter, mind }, { ...fighter, mind: "still" }, 3);
  try {
    let attacks = 0;
    for (let step = 0; step < 120 * 12 && duel.life("right") === 1; step++) {
      world.step();
      attacks += duel.duelists.right.minded.report?.actions?.filter((action) => action.target.kind === "body").length ?? 0;
    }
    assert.ok(duel.life("right") < 1, "it reached the foe and hurt it in 12 s");
    assert.equal(attacks, 0, "the still one never attacks");
  } finally {
    dispose();
  }
}

// The reflex Mind named none of its two navigations, and with several enabled none works until one is named: every walk it
// asked for was dropped, and it drew 22 of 22 bouts with a foe that does nothing (2026-12-20). Its rating did not
// show it: the foes that came to it were fought.
test("the reflex walks up to a foe that stands still and hurts it, and the still one never attacks", async () => {
  assert.equal(skills.filter((name) => name.includes("navigation/")).length, 2, "the case: two navigations to choose of");
  await reaches("reflex");
});

// The chooser before it priced Options by name and knew none of the walks made since: it stood at its guard before a foe that waits,
// 60 s unhurt on both sides (2026-12-24), and stayed on the game's list, its rating won on foes that came to it.
test("a Mind that chooses without a search walks up to a foe that stands still and hurts it", () =>
  reaches({ ...defaultMind("man", HANDS), chooser: { kind: "unsearched" } }));
