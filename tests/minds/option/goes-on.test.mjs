import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { boutWorld } from "../../../src/evaluation/bout.ts";

const EMPTY = { left: "empty", right: "empty" };

/** The walks to stand and back within .1 s, of two empty-handed Warriors in `seconds` of a fight. */
async function shortStands(seconds) {
  const mind = CONTEXT.defaultMind("man", EMPTY);
  const bouts = boutWorld(CONTEXT);
  const recipe = { left: "man", right: "man", gap: 3, minds: { left: mind, right: mind }, seed: 8303 };
  const built = await bouts.build({ kind: "bout", engine: undefined, recipe }, {});
  bouts.start(built, { tape: [] });
  const { world, duel } = built;
  /** Since when each stands after a walk, s; null, he walks or has not since he was last down. */
  const stood = { left: null, right: null };
  const walked = { left: false, right: false };
  let short = 0;
  while (world.time < seconds && !duel.over) {
    world.step(1);
    for (const side of ["left", "right"]) {
      const duelist = duel.duelists[side];
      const walk = duelist.minded.state.mind.layers.motor.standing?.walk;
      const walks = !!walk && (walk[0] !== 0 || walk[1] !== 0);
      if ((duelist.body ?? duelist.built.body).down) {
        stood[side] = null;
        walked[side] = false;
      } else if (walks) {
        if (stood[side] !== null && world.time - stood[side] < .1) short++;
        stood[side] = null;
        walked[side] = true;
      } else if (walked[side] && stood[side] === null) stood[side] = world.time;
    }
  }
  built.dispose();
  return short;
}

/**
 * A punch ready early, for what the two would close by its blow, sent its walk to where the blow would meet its target: there already, he
 * stopped, and with the blow under way he was sent on again. No drill shows it, his target standing in each.
 */
test("he walks on from one punch to the next", async () => {
  const stops = await shortStands(9);
  assert.ok(stops <= 8, `he stops and goes on ${stops} times`);
});
