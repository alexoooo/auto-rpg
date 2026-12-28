import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { characterNamed, characterSkills, modelCharacter } from "../../../src/core/bodies/models.ts";
import { defaultMind } from "../../../src/app/catalog.ts";
import { Vector3 } from "../../../src/core/math/vector.ts";
import { builtBout } from "../../../hub/bout.mjs";

const HANDS = { left: "empty", right: "empty" };
const skills = characterNamed(modelCharacter("man")).skills;
const fighter = { body: "man", physique: {}, attributes: {}, loadout: ["empty", "empty"], skills };

/** `mind` against the foe that stands and gets up and never attacks, 3 m apart: it reaches the foe and hurts it within `seconds`, and the foe strikes at nothing. */
async function reaches(mind, seconds) {
  const { world, duel, dispose } = await builtBout({ ...fighter, mind }, { ...fighter, mind: "still" }, 3);
  try {
    let attacks = 0;
    for (let step = 0; step < 120 * seconds && duel.life("right") === 1; step++) {
      world.step();
      attacks += duel.duelists.right.minded.report?.actions?.filter((action) => action.target.kind === "body").length ?? 0;
    }
    assert.ok(duel.life("right") < 1, `it reached the foe and hurt it in ${seconds} s`);
    assert.equal(attacks, 0, "the still one never attacks");
  } finally {
    dispose();
  }
}

// The reflex Mind named none of the two navigators its body then held, and none worked until one was named: every walk it asked
// for was dropped, and it drew 22 of 22 bouts with a foe that does nothing (2026-12-20). Its rating did not
// show it: the foes that came to it were fought.
test("the reflex walks up to a foe that stands still and hurts it, and the still one never attacks", () =>
  reaches("option-ranked", 12));

// The chooser before it priced Options by name and knew none of the walks made since: it stood at its guard before a foe that waits,
// 60 s unhurt on both sides (2026-12-24), and stayed on the game's list, its rating won on foes that came to it.
// It draws what it does, and a walk that stops at once stops at each hold drawn: 5 to 13.5 s from 2 to 4 m, for 3 to 6.6 before.
test("a Mind that chooses without a search walks up to a foe that stands still and hurts it", () =>
  reaches({ ...defaultMind("man", HANDS), chooser: { kind: "unsearched" } }, 20));

/** How long `mind`, thrown down along (x, z) at 4 m/s beside a foe that does nothing, lies before it has stood a second, s; null where it has not in 20. */
async function liesFor(mind, x, z) {
  // The pose he is thrown from is one: from some, knee spring goes round between its stages and the reflex has no other way up.
  const thrown = { ...fighter, skills: characterSkills("man", ["walk/staggered", "balance/stepwise"]) };
  const { world, duel, dispose } = await builtBout({ ...thrown, mind: "noop" }, { ...thrown, mind }, 5);
  try {
    const { segments } = duel.duelists.right.built, head = segments.get("head").pose.position;
    while (world.time < .5) world.step();
    for (const { body, rigid, pose } of segments.values()) body.applyImpulse(new Vector3(x, 0, z).scale(4 * rigid.mass), pose.position.clone());
    let fell = null, stood = null;
    while (world.time < 20) {
      world.step();
      if (head.y < .5) fell ??= world.time;
      if (fell === null || head.y < 1.35) stood = null;
      else stood ??= world.time;
      if (stood !== null && world.time - stood >= 1) return stood - fell;
    }
    assert.ok(fell !== null, "the case: it is thrown down");
    return null;
  } finally {
    dispose();
  }
}

// Down, the reflex Mind asked for the first ground skill in its kit's order, which was always to brace: of 40 falls in a
// round of the hub it rose from none, and the opponent named for getting up never did (2026-12-24).
test("the still opponent and the reflex, thrown on the back, the front and a side, stand again in 12 s and stay up", async () => {
  for (const mind of ["still", "option-ranked"]) for (const [way, x, z] of [["back", 1, 0], ["front", -1, 0], ["side", 0, 1]]) {
    const lay = await liesFor(mind, x, z);
    assert.ok(lay !== null && lay < 12, `${mind}, thrown on its ${way}, lay ${lay} s`);
  }
});
