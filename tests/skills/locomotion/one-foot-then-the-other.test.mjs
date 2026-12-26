import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";

/** The feet the empty-handed Warrior lifts on `balance/<variation>`, in order, walking ahead and from `back`, s, on asked straight back. */
async function lifted(variation, back) {
  const walk = (at, z) => ({ at, orders: { move: { kind: "direct", direction: { x: 0, z } }, pace: .7, face: 0 } });
  const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
    floorSize: 400, model: "man", skills: characterSkills("man", [`balance/${variation}`]), mind: CONTEXT.catalog.minds["option-tuned"].config,
    script: [walk(.5, 1), walk(back, -1)],
  } });
  assert.equal(built.refused, undefined);
  try {
    const { view } = built.body.body.commanded, feet = [];
    let up = null;
    for (let step = 0; step < 5 * built.world.hz; step++) {
      built.world.step(1);
      const { own, phase } = view.balance, now = phase === "swing" ? own?.foot ?? null : null;
      if (now && !up) feet.push(now);
      up = now;
    }
    assert.ok(view.legs.velocity.z < -.2, `asked back at ${back} s he goes ${view.legs.velocity.z.toFixed(2)} m/s`);
    return feet;
  } finally { built.dispose(); }
}

/**
 * A walk asked round as a foot landed put the next step off, and it was planned again for the other foot, the one just landed: over
 * 144 starts of the Crypt the Warrior stepped so from a stride .35 m wide or wider 161 times and fell within 2 s 56 times. The
 * walk's drill turns no walk round under way.
 */
test("a walk asked back the other way goes on from one foot to the other", async () => {
  for (const back of [2.1, 2.4, 2.6]) {
    const feet = await lifted("lifted", back), twice = feet.findIndex((foot, k) => foot === feet[k - 1]);
    assert.ok(feet.length > 8, `asked back at ${back} s he took ${feet.length} steps`);
    assert.equal(twice, -1, `asked back at ${back} s his ${feet[twice]} stepped twice running, steps ${twice} and ${twice + 1}`);
  }
});
