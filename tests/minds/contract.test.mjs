import { BOUT_WORLD, buildBout, EVALUATIONS } from "../../src/app/node/evaluation.ts";
import { DEFAULT_ENGINE } from "../../src/core/physics/engines.ts";
import { recipeOf } from "../../src/app/node/setup.ts";
import { reportNow } from "../../src/minds/seat/apart.ts";
/** A fight and a Mind saved, loaded and played on. */
import test from "node:test";
import assert from "node:assert/strict";
import { CONTEXT } from "../../src/app/node/context.ts";
import { Quaternion, Vector3 } from "../../src/core/math/vector.ts";
import { modelSpec } from "../../src/core/bodies/models.ts";
import { withVariations } from "../../src/core/bodies/spec/body.ts";
import { embody } from "../../src/minds/seat/embodiment.ts";
import { loadState, saveState } from "../../src/core/state.ts";
import { freshEngine, coreStand } from "../harness/core-stand.mjs";
import { SERVO_SECONDS } from "../../src/control/body.ts";
import { createScriptedMind } from "../../src/minds/scripted-mind.ts";
import { standingSkills } from "../../src/app/standing-skills.ts";
import { standIntent } from "../../src/skills/framework/intent.ts";
import { stockMotor } from "../../src/app/registration/stock-motor.ts";
import { isOrdersEntry } from "../../src/game/arena/duel.ts";
import { MOVE_PART } from "../../src/skills/locomotion/move/index.ts";
import { optionsOf } from "../../src/minds/option/assembly/config.ts";
import { partLookup } from "../../src/app/catalog.ts";
import { covers } from "../../src/skills/framework/menu.ts";

/**
 * Detect extra or reordered force resets after loading into a fresh world, which alter Rapier's
 * saved modification flags despite matching body poses. Compare whole saved worlds across steps
 * with a nonzero force, an explicit zero ask and an untouched body; a skill drill does not
 * establish exact saved continuation.
 */
test("a fresh physics fork resets exactly the forces pending at its save", async () => {
  const engine = await freshEngine();
  const make = () => {
    const world = engine.createPhysics({ hz: 120, gravity: false });
    const bodies = [0, 3, 6].map((x, i) => world.addBody(
      { name: `box ${i}`, position: new Vector3(x, 2, 0), rotation: Quaternion.Identity() },
      [{ kind: "box", centre: [0, 0, 0], size: [1, 1, 1] }],
      { mass: 1, centre: [0, 0, 0], moments: [1, 1, 1], orientation: Quaternion.Identity() },
    ));
    return { world, bodies };
  };
  const original = make(), fork = make();
  try {
    original.world.step(1 / 120);
    original.bodies[1].applyForce(new Vector3(), original.bodies[1].pose.position);
    original.bodies[0].applyForce(new Vector3(2, 0, 0), original.bodies[0].pose.position);
    original.bodies[0].applyTorque(new Vector3(0, 1, 0));
    fork.world.load(original.world.save());
    assert.deepEqual(fork.world.save(), original.world.save());
    for (let i = 0; i < 3; i++) {
      original.world.step(1 / 120); fork.world.step(1 / 120);
      assert.deepEqual(fork.world.save(), original.world.save(), `continuation step ${i + 1}`);
    }
  } finally { original.world.dispose(); fork.world.dispose(); }
});

/**
 * Detect a driver's and its skills' memory saved only through a separate controller result. Load
 * the published Mind state into a fresh commanded mind and verify its driver continues from the
 * saved count; a whole-bout fork can hide the omission by saving a second memory root.
 */
test("a commanded Mind restores its driver's memory from its own state", async () => {
  const make = async () => {
    const stand = await coreStand(modelSpec("man"));
    const embodied = embody(stand.built, stand.world, own => createScriptedMind(own, { servoSeconds: SERVO_SECONDS, motor: stockMotor() }, stand.world));
    const memory = { decisions: 0 }, skills = standingSkills(embodied.made.mind.body);
    embodied.made.mind.drive({ state: { memory, skills: skills.state },
      decide() { memory.decisions++; return standIntent(0); },
      carry: (view, intent, dt) => skills.command(view, intent, dt) }, skills.release);
    return { stand, embodied, memory, dispose() { embodied.dispose(); stand.dispose(); } };
  };
  const original = await make(), fork = await make();
  try {
    original.stand.step(3);
    assert.equal(original.memory.decisions, 3, "the driver must decide before its state is saved");
    const saved = saveState(original.embodied.made.mind.state);
    loadState(fork.embodied.made.mind.state, saved);
    assert.deepEqual(fork.memory, original.memory);
    original.stand.step(); fork.stand.step();
    assert.deepEqual(fork.memory, original.memory);
    assert.equal(fork.memory.decisions, 4);
  } finally { original.dispose(); fork.dispose(); }
});

/**
 * Detect replay admission rejecting valid configured gait names, including paw gaits and an
 * entrant-defined name, while stock gaits survive. Capability drills give live orders directly and
 * do not establish that saved orders pass the external recording validator.
 */
test("recorded orders accept configured gait names across JSON transport", () => {
  const spec = modelSpec("man"), stock = MOVE_PART.gaits(MOVE_PART.defaults, spec, partLookup);
  assert.ok(stock.length > 0, "the fixture needs a registered gait for its custom name");
  const config = { ...MOVE_PART.defaults, gaits: [...stock, { ...stock[0], name: "entrant-step" }], otherwise: "entrant-step" };
  assert.deepEqual(MOVE_PART.faults(config, partLookup), [], "the locomotion must admit the configured gait");
  const gaits = MOVE_PART.gaits(config, spec, partLookup);
  const tape = gaits.map(({ name }, step) => ({ step, side: "left", orders: { face: null, gait: name } }));
  const transported = JSON.parse(JSON.stringify(tape));
  assert.deepEqual(transported.filter(isOrdersEntry), tape);
  for (const gait of ["", null, 0]) assert.equal(isOrdersEntry({ step: 0, side: "left", orders: { face: null, gait } }), false);
});

/**
 * Reproduce a save refused by every build but the one that made it, which kept no bout's start
 * across a commit. Load one bout's save under another build's name into fresh bouts of its recipe:
 * one continues to the same whole save as the original; one whose saved mind is named as built
 * otherwise keeps that mind as built over the saved physics and the other side's saved report; a
 * body named so, and a mind named so in a bout that has stepped, refuse with the part named. A
 * fork on its own build never meets another build's save.
 */
test("a bout's save made on another build loads its bodies, and starts fresh a mind whose memory is built otherwise", async () => {
  const recipe = { ...recipeOf("?left.character=warrior&right.character=warrior&left.control=option-standard&right.control=option-standard&left.loadout=empty,empty&right.loadout=empty,empty", "open"),
    scripts: { left: { kind: "drill", after: 0 } } };
  const original = await buildBout(recipe), fork = await buildBout(recipe), woken = await buildBout(recipe);
  const report = (bout, side) => structuredClone(reportNow(bout.duel.duelists[side].minded.report));
  try {
    const built = report(woken, "left");
    original.world.step(2); // its first decision is made in the first step, and carried out and told of in the second
    const said = report(original, "left");
    assert.ok(said.engagement?.offers?.length && said.engagement.details?.length, "the saved report must include engagement details");
    const saved = original.duel.save(), elsewhere = { ...saved, identity: { ...saved.identity, build: `git:${"0".repeat(40)}` } };
    const otherwise = (part) => ({ ...elsewhere, shapes: { ...elsewhere.shapes, [part]: "built otherwise" } });
    assert.notDeepEqual(report(original, "left"), built, "the fixture's mind must have left the memory it was built with");
    assert.deepEqual(fork.duel.load(elsewhere), []);
    assert.deepEqual(report(fork, "left"), said, "restore the published report before another decision");
    assert.deepEqual(woken.duel.load(otherwise("left's mind")), ["left"]);
    assert.deepEqual(woken.duel.save().physics, saved.physics);
    assert.deepEqual(report(woken, "left"), built);
    assert.deepEqual(report(woken, "right"), report(original, "right"));
    assert.throws(() => woken.duel.load(otherwise("left's body")), /left's body is built otherwise.*saved on git:0{40}/);
    original.world.step(); fork.world.step(); woken.world.step();
    assert.deepEqual(fork.duel.save(), original.duel.save());
    assert.throws(() => fork.duel.load(otherwise("left's mind")), /left's mind is built otherwise.*has not stepped/);
  } finally { original.dispose(); fork.dispose(); woken.dispose(); }
});

/**
 * Reproduce a save refused by a bout whose character holds another skill, which kept a skill not
 * offered from being forked at a banked state (`fork-bank.mjs --skill`). Load one bout's save
 * into a bout of its recipe whose left character also holds the head punch: it loads, the left
 * mind starting fresh as its memory is built otherwise, the bodies and the right mind's report
 * the save's. A fork under its own skills never meets a save of others.
 *
 * Reproduce too a save whose mind was kept under another variation of a skill it holds, the two
 * keeping memories of one shape at rest (46c308901): forks of saves with the back step under way
 * handed it to the retreat, which read a stage the other never writes, and threw. Into a bout whose
 * left character retreats in place of the back step the save's left mind starts fresh as well.
 */
test("a bout's save loads under other skills, the mind that runs them starting fresh", async () => {
  const recipe = recipeOf("?left.character=warrior&right.character=warrior&left.control=option-standard&right.control=option-standard&left.loadout=empty,empty&right.loadout=empty,empty", "open");
  const own = modelSpec("man").skills, without = own.filter(skill => skill !== "straight-punch/head");
  assert.ok(without.length < own.length, "the fixture must add a skill on load");
  const original = await buildBout({ ...recipe, skills: { left: without } }), other = await buildBout(recipe);
  const retreating = withVariations(without, ["back-step/retreat"]);
  assert.deepEqual([retreating.length, retreating.filter((skill) => !without.includes(skill))], [without.length, ["back-step/retreat"]]);
  const replaced = await buildBout({ ...recipe, skills: { left: retreating } });
  const report = (bout, side) => structuredClone(reportNow(bout.duel.duelists[side].minded.report));
  try {
    original.world.step(2); // its first decision is made in the first step, and carried out and told of in the second
    assert.notDeepEqual(report(original, "right"), report(other, "right"));
    const saved = original.duel.save();
    assert.deepEqual(other.duel.load(saved), ["left"]);
    assert.deepEqual(other.duel.save().physics, saved.physics);
    assert.deepEqual(report(other, "right"), report(original, "right"));
    assert.deepEqual(replaced.duel.load(saved), ["left"]);
  } finally { original.dispose(); other.dispose(); replaced.dispose(); }
});

/**
 * Reproduce a drill of kept moments refused whole: each was saved with a step under way and played on under another variation of the
 * balance, whose mind started fresh, with no step under way. The variations of a part that only sets one control (`variationsSet`) read one
 * memory, so a save made under its character's own, in a step, loads into a bout under each of the others with no mind fresh and the save's
 * memory whole, and plays on past that step's landing.
 */
test("a bout's save loads under each variation that only sets a control, the step under way going on to its landing", async () => {
  const recipe = recipeOf("?left.character=warrior&right.character=warrior&left.control=option-standard&right.control=option-standard&left.loadout=empty,empty&right.loadout=empty,empty", "open");
  const own = modelSpec("man").skills, parts = Object.entries(CONTEXT.catalog.allParts()).filter(([, { variationsSet }]) => variationsSet);
  const others = parts.flatMap(([skill, { variations }]) => variations.map((name) => `${skill}/${name}`)).filter((name) => !own.includes(name));
  assert.deepEqual(parts.map(([skill]) => skill), ["balance"], "a part that comes to say so is played here in a motion of its own");
  const stepping = ({ duel }) => duel.duelists.left.body.commanded.view.balance.phase === "swing";
  const original = await buildBout(recipe);
  try {
    for (let step = 0; step < 240 && !stepping(original); step++) original.world.step();
    assert.ok(stepping(original), "the case: a step is under way");
    const saved = original.duel.save();
    for (const other of others) {
      const bout = await buildBout({ ...recipe, skills: { left: withVariations(own, [other]) } });
      try {
        assert.deepEqual(bout.duel.load(saved), [], other);
        assert.deepEqual(bout.duel.save().state, saved.state, other);
        let landed = null;
        for (let step = 0; step < 180; step++) {
          bout.world.step();
          if (landed === null && !stepping(bout)) landed = step;
        }
        assert.ok(landed !== null && landed < 60, `${other}: its step lands, at ${landed}`);
      } finally { bout.dispose(); }
    }
  } finally { original.dispose(); }
});

/**
 * Reproduce a save refused as another bout's recipe by a bout whose striker runs a tuning, which
 * kept a search's candidate from a start a fight was saved at. Load the opening save of a Strike
 * drill's still trial into a bout of that trial built under a tuned punch, unsteered as no trainer
 * steers it here (a tuning drops the record's network): it loads with no mind started fresh, and
 * 150 steps on its bodies are a fresh tuned bout's to the bit and not the untuned bout's (the
 * tuning first parts them at step 99, at 62 before the Warrior rested staggered); a bout of another
 * trial refuses the save. A save loaded only into its own recipe never meets a mind under other
 * settings.
 */
test("a bout's save loads under another tuning of its striker's punch, and plays on as a bout built under it", async () => {
  const cases = EVALUATIONS.strike.protocols.still, [subject] = EVALUATIONS.strike.subjects(["option-standard/straight-punch"]);
  const [condition, further] = cases.conditions.filter((one) => one.model === "man" && one.mark === "middle" && one.across === 0 && one.gap >= .9);
  const tuned = { ...subject.value, mind: { ...subject.value.mind, options: optionsOf(subject.value.mind, partLookup).map((option) =>
    option.skill?.kind !== "straight-punch" ? option : { ...option, skill: { ...option.skill, tuning: { hips: .2, steered: false } } }) } };
  const build = async (value, at) => {
    const world = cases.world([value], at, cases.engine ?? DEFAULT_ENGINE, [subject]), built = await BOUT_WORLD.build(world, {});
    BOUT_WORLD.start(built, world);
    return built;
  };
  const original = await build(subject.value, condition), under = await build(tuned, condition), fresh = await build(tuned, condition), elsewhere = await build(tuned, further);
  try {
    const saved = original.duel.save();
    assert.deepEqual(under.duel.load(saved), []);
    assert.throws(() => elsewhere.duel.load(saved), /different physical conditions or a different recipe/);
    for (const bout of [original, under, fresh]) bout.world.step(150);
    assert.deepEqual(under.duel.save().physics, fresh.duel.save().physics);
    assert.notDeepEqual(original.duel.save().physics, fresh.duel.save().physics, "the fixture's tuning must move the bodies");
  } finally { original.dispose(); under.dispose(); fresh.dispose(); elsewhere.dispose(); }
});

/**
 * Reproduce a strike option's reading of its limbs kept by the step's time alone, which a bout put
 * back to a save met again as stale: the aim was not asked, its hold was not made, and a start
 * made of a fight by putting it back parted from the fight. Save a `fights` trial at its first
 * step, play four steps, put the bout back and play two: its whole save is the one it made two
 * steps on the first time. A load into a fresh bout never meets a time twice.
 */
test("a bout put back to its own save plays on as it did from there before", async () => {
  const cases = EVALUATIONS.strike.protocols.fights, [subject] = EVALUATIONS.strike.subjects(["option-standard/straight-punch"]);
  const condition = cases.conditions.find((one) => one.model === "man" && one.mark === "middle" && one.hand === "left" && one.moment === 1 && one.gap === 3);
  const world = cases.world([subject.value], condition, cases.engine ?? DEFAULT_ENGINE, [subject]), bout = await BOUT_WORLD.build(world, {});
  try {
    BOUT_WORLD.start(bout, world);
    const saved = bout.duel.save();
    bout.world.step(2);
    const straight = bout.duel.save();
    bout.world.step(2);
    assert.deepEqual(bout.duel.load(saved), []);
    bout.world.step(2);
    assert.deepEqual(bout.duel.save(), straight);
  } finally { bout.dispose(); }
});

/**
 * On fd0a953b a menu read stored the openings it found, changing later decisions.
 * The first menu is harmless. Read through the next decisions, checking each read
 * before the following step can overwrite its effect.
 */
test("reading an offered strike does not change either Mind's memory", async () => {
  const recipe = recipeOf("?left.character=warrior&right.character=warrior&left.control=option-standard&right.control=option-standard&left.loadout=empty,sword&right.loadout=empty,sword", "open");
  const bout = await buildBout(recipe);
  try {
    const sides = Object.values(bout.duel.duelists);
    const memory = () => sides.map(side => saveState(side.minded.state));
    let offered = false;
    for (let i = 0; i < bout.world.hz / 10; i++) {
      bout.world.step();
      const before = memory();
      const menu = sides.flatMap(side => side.minded.report.menu());
      if (menu.some(entry => entry.foe !== null)) offered = true;
      // A menu asked for some choices is the whole menu with the others left out.
      for (const side of sides) {
        const whole = side.minded.report.menu();
        for (const { skill, limb, foe, region } of whole.filter(entry => entry.foe !== null)) {
          const asked = side.minded.report.menu({ skill, limb, foe, region });
          assert.deepEqual(asked, whole.filter(entry => entry.skill === skill && entry.limb === limb && entry.foe === foe && covers(entry.region, region)));
        }
      }
      assert.deepEqual(memory(), before);
    }
    assert.ok(offered, "the menus never offered a strike");
  } finally { bout.dispose(); }
});
