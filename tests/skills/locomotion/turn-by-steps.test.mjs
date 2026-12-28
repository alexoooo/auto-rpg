import "../../harness/preload-data.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../../src/app/node/context.ts";
import { plantedHeading, turnedToward } from "../../../src/control/support.ts";
import { characterSkills } from "../../../src/core/bodies/models.ts";
import { Quaternion } from "../../../src/core/math/vector.ts";
import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { loneWorld } from "../../../src/evaluation/lone.ts";

const DEGREE = Math.PI / 180;
const toward = (degrees) => ({ x: Math.sin(degrees * DEGREE), z: Math.cos(degrees * DEGREE) });
/** `angle`, rad, by its shorter way round. */
const around = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const ordered = (degrees, pace, face) => ({ move: { kind: "direct", direction: toward(degrees) }, pace, face });

/** The empty-handed Warrior on `balance/<variation>` and a walk whose height is one, not reckoned from his pace, under `script`, `each` told of every step until it returns false. */
async function walked(variation, script, seconds, each) {
  const built = await loneWorld(CONTEXT).build({ kind: "lone", engine: DEFAULT_ENGINE, lone: {
    floorSize: 400, model: "man", skills: characterSkills("man", [`balance/${variation}`, "walk/staggered"]), mind: CONTEXT.catalog.minds["option-tuned"].config, script,
  } });
  assert.equal(built.refused, undefined);
  try {
    for (let step = 0; step < seconds * built.world.hz; step++) {
      built.world.step(1);
      each(built.body.body.commanded.view.balance, built, step);
    }
  } finally { built.dispose(); }
}

/**
 * Told a way a tenth of a degree past a half turn, the Warrior on `balance/stepwise` put each step off for the other foot's and stood
 * swapping them, each aimed round by its own side, his heading winding up ten whole turns; and two feet side by side read as facing
 * opposite ways from a heading a half turn off, so his pelvis was asked round at once. The drill draws its half turns up to 10
 * degrees off and reads only how long they take.
 */
test("a half turn keeps its foot and its side until the step lands", async () => {
  const turns = [-47 * DEGREE, 37 * DEGREE];
  const foot = (degrees) => {
    const half = degrees * DEGREE / 2;
    return { turns, segment: { rest: new Quaternion(), pose: { rotation: new Quaternion(0, Math.sin(half), 0, Math.cos(half)) } } };
  };
  for (const way of [179.9, 180, 180.1]) {
    const planted = around(plantedHeading([foot(1), foot(-1)], way * DEGREE));
    assert.ok(Math.abs(planted) <= 48 * DEGREE, `${way}: over feet facing forward the pelvis is asked ${planted / DEGREE}`);
    for (const from of [30, -30]) {
      const aimed = turnedToward(0, turns, way * DEGREE, from * DEGREE);
      assert.equal(Math.sign(around(aimed)), Math.sign(from), `${way}: aimed again from ${from}, the step changed its side`);
    }
    let last = null, swapped = 0, reversed = 0, steps = 0, faced = 0;
    await walked("stepwise", [{ at: .5, orders: ordered(0, .7, null) }, { at: 3, orders: ordered(way, .7, null) }], 6.5, ({ own, phase, facing }, _, step) => {
      if (step < 3.1 * 120) return;
      faced = facing;
      if (own?.facing === undefined) { last = null; return; }
      if (last === null) steps++;
      else {
        if (last.phase === "shift" && own.foot !== last.foot) swapped++;
        if (Math.sign(own.facing - last.facing) * last.side < 0 && Math.abs(own.facing - last.facing) > 90 * DEGREE) reversed++;
      }
      last = { phase, foot: own.foot, facing: own.facing, side: last?.side ?? Math.sign(own.facing) };
    });
    assert.ok(steps >= 5, `the case: ${steps} steps after the order`);
    assert.deepEqual({ way, swapped, reversed }, { way, swapped: 0, reversed: 0 });
    assert.ok(Math.cos(faced - way * DEGREE) > Math.cos(15 * DEGREE), `${way}: he came round, facing ${faced / DEGREE}`);
  }
});

/**
 * Taking every step that points against its walk, `balance/stepwise` also took those of a man who only walks back or aside, where
 * `balance/thrown` plans them again: a paired reading would lay that on his turns. No drill compares two balances step by step.
 */
test("a way he already faces is walked alike whether or not he turns by his steps", async () => {
  let putOff = 0;
  // Asked anew as he walks, and as his first step from a stand still shifts his weight, which is planned again.
  for (const [first, then, pace, at] of [[0, 180, .5, 2.5], [0, 90, .6, 2.5], [180, 90, .6, 2.5], [0, 180, .5, .52], [180, 0, .5, .52]]) {
    const script = [[.5, first], [at, then]].map(([from, way]) => ({ at: from, orders: ordered(way, pace, toward(0)) }));
    const [thrown, stepwise] = [[], []];
    for (const [variation, rows] of [["thrown", thrown], ["stepwise", stepwise]]) {
      await walked(variation, script, 4.5, ({ whose, phase, own }, built, step) => rows.push({
        whose, phase, asked: step === Math.floor(at * built.world.hz), parts: [...built.body.built.segments.values()]
          .map(({ pose: { position: p, rotation: q } }) => [p.x, p.y, p.z, q.x, q.y, q.z, q.w]),
      }));
    }
    assert.ok(thrown.every(({ whose }) => whose !== "recovery" && whose !== "catch"), `the case: ${first} then ${then} at ${at} is walked with no catch`);
    putOff += thrown.filter(({ phase, asked }) => asked && phase === "shift").length;
    assert.deepEqual(stepwise, thrown, `${first} then ${then} at ${at}`);
  }
  assert.ok(putOff > 0, "the case: a step was planned again");
});

/**
 * Turned as far as his hips let him whatever his speed, the Warrior on `balance/stepwise` faced across a walk his legs step only
 * forward: 15 of 144 turns out of a walk at 1.2 m/s went down, going 1.7 m/s across the facing his second step gave him, and both of
 * these did. `carried` across the facing is held to the pace his legs keep up aside, which the first walk here reads.
 */
test("a turn out of a brisk walk faces no way his legs cannot step at the speed he goes", async () => {
  let aside = 0;
  await walked("stepwise", [{ at: .5, orders: ordered(90, 1.2, toward(0)) }], 4, ({ pace }) => { aside = Math.hypot(...pace); });
  assert.ok(aside > .5 && aside < 1, `the case: walking aside is held to ${aside} m/s of the 1.2 asked`);
  for (const [at, way] of [[2.7, 90], [2.5, 270]]) {
    let across = 0, steps = 0, last = null, down = false;
    const script = [{ at: .5, orders: ordered(0, 1.2, null) }, { at, orders: ordered(way, 1.2, null) }];
    await walked("stepwise", script, at + 4, ({ own }, built, step) => {
      down ||= built.body.body.down;
      if (step < at * built.world.hz || !own?.carried || own.foot === last) return;
      last = own.foot;
      steps++;
      const [x, z] = own.carried;
      across = Math.max(across, Math.abs(x * Math.cos(own.facing) - z * Math.sin(own.facing)));
    });
    assert.ok(!down, `${way}: he went down`);
    assert.ok(steps >= 5, `the case: ${steps} steps after the order`);
    // The pace aside is found to .01 m/s and a facing to .01 rad.
    assert.ok(across <= aside + .02, `${way}: a step faced him across ${across} m/s, his legs step ${aside}`);
  }
});
