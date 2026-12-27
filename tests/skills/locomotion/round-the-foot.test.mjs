import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { askedWay, makeSwingBow, swingBowToRef, SWING_PEAK } from "../../../src/control/swing-path.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { Vector3 } from "../../../src/core/math/vector.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";

/** The box a swinging sole's middle keeps out of, m, half across and half along the bearing sole, which points along z at the origin. */
const BOX = [0.1712, 0.3174];
const at = (x, z) => new Vector3(x, 0, z);
/** The bow of a step from `from` to `to`, by its way or, `timed`, by its time. */
function bowed(from, to, timed) {
  const bow = makeSwingBow();
  swingBowToRef(at(...from), to, at(0, 0), at(0, .1), at(0, -.1), BOX[1], BOX[0], [1, 0], timed, at(0, 0), bow);
  return bow;
}

/**
 * Eased by a way that is itself eased by the time, the path of a foot stepping past the other's end bent metres aside in .3 s: 3.6, 3.3
 * and 2.1 m in these recoveries, of 144 runs of the crypt, for a foot standing a few centimetres outside the box or in its edge.
 */
test("a recovery past the other foot's end goes round it by centimetres, in the time its foot needs for that way", () => {
  for (const [from, to, seconds] of [
    [[.0601, .3741], [.171, -.2307], .2472], [[.0715, -.3315], [.1678, .319], .3], [[.1176, -.3894], [.0798, .3578], .2691],
  ]) {
    const byWay = bowed(from, to, null), byTime = bowed(from, to, { seconds });
    assert.ok(Math.hypot(...byWay.aside) > 2, `the case: by its way it bends ${Math.hypot(...byWay.aside)} m`);
    assert.ok(Math.hypot(...byTime.aside) < .7, `by its time it bends ${Math.hypot(...byTime.aside)} m`);
    const straight = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const asked = askedWay(at(...from), to, byTime, at(0, 0), at(0, 0), at(0, 0), at(0, 0));
    assert.ok(asked > straight && asked * SWING_PEAK / seconds ** 2 < 300, `it asks as much as ${asked} m straight, for ${straight}`);
  }
});

/**
 * A setting read by playing one side against the other from the same start must part them only where a path bends: one that moved a
 * straight step's path or time by a last digit would lay its own noise on the bend.
 */
test("a walk whose steps go straight is walked alike by either rule", async () => {
  const walked = async (variation) => {
    const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
      floorSize: 400, model: "man", skills: characterSkills("man", [`balance/${variation}`, "walk/staggered"]), mind: CONTEXT.catalog.minds["option-tuned"].config,
      script: [{ at: .5, orders: { move: { kind: "direct", direction: { x: 0, z: 1 } }, pace: 1, face: null } }],
    } });
    assert.equal(built.refused, undefined);
    const rows = [];
    try {
      for (let step = 0; step < 4 * built.world.hz; step++) {
        built.world.step(1);
        const { phase, own, swingBow } = built.body.body.commanded.view.balance;
        rows.push({ phase, seconds: own?.seconds, swingBow, parts: [...built.body.built.segments.values()]
          .map(({ pose: { position: p, rotation: q } }) => [p.x, p.y, p.z, q.x, q.y, q.z, q.w]) });
      }
    } finally { built.dispose(); }
    return rows;
  };
  const stepwise = await walked("stepwise");
  assert.ok(stepwise.filter(({ phase }, k) => k > 0 && phase === "swing" && stepwise[k - 1].phase !== "swing").length >= 5, "the case: he walks");
  assert.ok(stepwise.every(({ swingBow }) => swingBow === 0), "the case: no step of the walk bends");
  assert.deepEqual(await walked("stepsround"), stepwise);
});
