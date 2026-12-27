import test from "node:test";
import assert from "node:assert/strict";
import { Quaternion, Vector3 } from "../../../src/core/math/vector.ts";
import { turnAboutToRef } from "../../../src/core/math/turn.ts";
import { modelSpec } from "../../../src/core/bodies/models.ts";
import { restOf } from "../../../src/core/bodies/read-motion.ts";
import { segmentOf } from "../../../src/core/bodies/spec/body.ts";
import { ProfileExchange } from "../../../src/minds/option/predictions/exchange/profile.ts";
import { offFacing } from "../../../src/minds/option/situation/percepts.ts";

/**
 * A walk's model turned the foe until its pelvis bone's own axis, which points backward, met the walker: every walk was priced as
 * ending behind the foe's back, and a low kick there 27 in 100 too high. The fits that read how far off the way it faces the walker is
 * are given that. No drill shows it: a drill orders its walk, and prices none.
 */
test("a foe walked to turns to face the walker", () => {
  const spec = modelSpec("man"), base = segmentOf(spec, spec.marks.base);
  const turned = new ProfileExchange({}).turned();
  for (const tilt of [-.05, 0, .05]) for (const heading of [-2.3, 0, .7, 3.1]) {
    const upright = turnAboutToRef(new Vector3(0, 1, 0), heading, new Quaternion()), lean = turnAboutToRef(new Vector3(0, 0, 1), tilt, new Quaternion());
    const rotation = upright.multiply(lean).multiply(restOf(base));
    const foe = { spec, centre: new Vector3(1, 1, -2), segments: new Map([[spec.marks.base, { rotation }]]) };
    for (const off of [-1.2, -.3, .3, 1.2]) {
      const x = 1 + Math.sin(heading + off), z = -2 + Math.cos(heading + off);
      assert.ok(Math.abs(offFacing(foe, x, z) - off) < 1e-6, `${off} rad off the way the foe faces reads ${offFacing(foe, x, z)}`);
      const partly = turned(foe, x, z, .1).facing;
      assert.ok(Math.abs(turned(foe, x, z, 100).facing) < 1e-12);
      assert.ok(Math.sign(partly) === Math.sign(off) && Math.abs(partly) < Math.abs(off), `turned a little, ${off} went to ${partly}`);
    }
  }
});
