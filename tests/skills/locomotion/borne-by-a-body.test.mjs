import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";

/**
 * A sole come down on a body lying was still in the air to the balance, which asked only the fixed ground what bears it: over 48 starts
 * of the Crypt the Warrior came down so 39 times and fell within 2 s 23 times, 3 in 100 on the ground. The drill that walks him off from
 * beside a body counts his landings on it and not whether he reads them.
 */
test("a sole that a body lying bears reads as down", async () => {
  for (const at of [[.4, .5], [.7, .6]]) {
    const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
      floorSize: 400, model: "man", skills: characterSkills("man", ["balance/thrown"]), mind: CONTEXT.catalog.minds["option-tuned"].config,
      lying: { model: "skeleton", at, heading: Math.PI / 2 },
      script: [{ at: 1, orders: { move: { kind: "direct", direction: { x: 0, z: 1 } }, pace: 1, face: 0 } }],
    } });
    assert.equal(built.refused, undefined);
    try {
      const { segments, physics } = built.body.built, lying = new Set([...built.lying.segments.values()].map(({ body }) => body));
      const unread = {};
      let borne = 0, longest = 0;
      for (let step = 0; step < 6 * built.world.hz; step++) {
        built.world.step(1);
        for (const [foot, { touching }] of Object.entries(built.body.body.commanded.view.balance.ends)) {
          const from = [...segments.values()].filter(({ spec }) => spec.name === foot || spec.parent === foot)
            .flatMap(({ body }) => physics.contactsOf(body)).filter(({ impulse, normal }) => impulse > 0 && normal[1] < -.5);
          if (!from.length || !from.every(({ other }) => lying.has(other))) { unread[foot] = 0; continue; }
          borne++;
          unread[foot] = touching ? 0 : (unread[foot] ?? 0) + 1;
          longest = Math.max(longest, unread[foot]);
        }
      }
      assert.ok(borne >= 20, `the case: a body at ${at} alone bore a sole for ${borne} steps`);
      // Read as the next command begins: one step late at each landing.
      assert.ok(longest <= 1, `a body at ${at} alone bore a sole for ${borne} steps, unread for ${longest} running`);
    } finally { built.dispose(); }
  }
});
