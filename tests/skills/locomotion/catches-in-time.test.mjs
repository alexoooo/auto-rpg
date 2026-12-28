import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { nudged } from "../../../hub/nudged.mjs";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { recovering } from "../../../src/control/balance/state.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";

/** The seconds from a shove of 1.4 m/s at `angle` till the first catch of the man standing on `variation` is over. */
async function caught(variation, angle) {
  const built = await loneWorld(CONTEXT).build({
    kind: "lone",
    engine: DEFAULT_ENGINE,
    lone: {
      floorSize: 40,
      model: "man",
      skills: characterSkills("man", [`balance/${variation}`, "walk/turning"]),
      mind: CONTEXT.catalog.minds["option-tuned"].config,
      script: [{ at: 0, orders: { move: null, face: { x: 0, z: 1 } } }],
    },
  });
  assert.equal(built.refused, undefined);
  const { world, body: stood } = built;
  for (let i = 0; i < 1.5 * world.hz; i++) world.step(1);
  nudged(stood.body.built ?? stood.built, { speed: 1.4, angle });
  let catching = false;
  let steps = 0;
  for (; steps < world.hz; steps++) {
    world.step(1);
    const { underway } = stood.minded.state.mind.layers.motor.balance.step;
    const stepping = underway.phase !== "stand" && recovering(underway);
    if (catching && !stepping) break;
    catching ||= stepping;
  }
  const { hz } = world;
  built.dispose();
  return steps / hz;
}

/** `caught`'s mean over a shove from his left, his front, his right, and between. */
async function mean(variation) {
  const angles = [0, Math.PI / 2, Math.PI, 5 * Math.PI / 4];
  let sum = 0;
  for (const angle of angles) sum += await caught(variation, angle);
  return sum / angles.length;
}

/**
 * A catch was timed within half his hip's strength, as a step of his walk is: it took .36 s from a hard shove, the body falling on at 3.4 a
 * second, and the steps after chased it to his fall. No other test asks how soon a catch is down.
 */
test("shoved hard, his first catch is down within a third of a second", async () => {
  const slow = await mean("wheeling"), quick = await mean("catching");
  assert.ok(slow > 0.34, `the case: it is over in ${slow} s`);
  assert.ok(quick < 0.31, `it is over in ${quick} s`);
});
