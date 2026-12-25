import "../harness/preload-data.mjs";
/** Skills a character leaves out or holds several of one role of: each choice the mind can still make, and each one it makes restored from memory. */
import test from "node:test";
import assert from "node:assert/strict";
import { HUMANOID_MODELS, resolveCharacter } from "../../src/core/bodies/models.ts";
import { MINDS, treeLookup, partLookup, GAME } from "../../src/app/catalog.ts";
import { skillsOf } from "../../src/minds/option/assembly/skills.ts";
import { optionsOf } from "../../src/minds/option/assembly/config.ts";
import { GUARD_OPTION, WALK_OPTION } from "../../src/minds/option/options/kinds.ts";
import { gaitsOf } from "../../src/minds/option/options/places.ts";
import { walker } from "../../src/minds/option/options/walk.ts";
import { CLINCHED } from "../../src/minds/option/predictions/by-hand.ts";
import { withLoadout } from "../../src/core/bodies/items/carried.ts";
import { legsOf, motorAndGuardOf, motorOf } from "../../src/skills/assembly/filled.ts";
import { guardConfigs } from "../../src/skills/assembly/guards.ts";
import { coreStand } from "../harness/core-stand.mjs";
import { stockBody } from "../../src/app/stock-body.ts";
import { rulebook } from "../../src/combat/rulebook.ts";
import { configuredAims } from "../../src/skills/assembly/action-config.ts";
import { makeSkills } from "../../src/skills/assembly/assembly.ts";
import { standIntent } from "../../src/skills/framework/intent.ts";
import { skillName } from "../../src/skills/framework/variations.ts";
import { saveState, loadState } from "../../src/core/state.ts";
import { describeMind } from "../../src/minds/catalog/catalog.ts";

/**
 * Removing a gait or recovery prevented startup, while club blow was absent from the
 * default repertoire. Check admission, the constructed gait list on humanoids and bodies on paws,
 * a Move with no gait, and the selected club blow; the complete
 * default repertoire hides these failures. A Move holding none of its gaits stands on idle legs.
 */
test("deselecting an optional skill leaves the remaining combat repertoire usable", async () => {
  const stock = withLoadout(resolveCharacter({ model: "man" }).spec, { left: "empty", right: "empty" });
  const base = { ...stock, skills: [...stock.skills, "staged-down/staged-down", "run/run"] };
  for (const dropped of ["staged-down/staged-down", "run/run"]) {
    const spec = { ...base, skills: base.skills.filter(name => name !== dropped) };
    assert.ok(spec.skills.length < base.skills.length, `the fixture must actually remove ${dropped}`);
    assert.equal(GAME.stageRefusal(spec, config, []), null, `${dropped}: remaining selected skills can start`);
    const made = skillsOf(parts, spec, optionsOf(config, parts));
    assert.ok(made.executors.some(one => one.kind === "straight-punch"), "an optional skill is not a requirement for the punch");
    if (dropped.startsWith("staged-down/")) assert.equal(made.techniques.some(one => one.kind === "staged-down"), false);
  }
  for (const model of ["man", "rat", "reptile"]) {
    const base = resolveCharacter({ model }).spec, role = model === "man" ? "gait" : "paw-gait";
    const gaits = parts.selected(role, base);
    for (const kept of gaits) {
      const spec = { ...base, skills: base.skills.filter(name => parts.any({ kind: name.split("/")[0] }).role !== role || name === skillName(kept)) };
      const stand = await coreStand(spec), actor = stockBody(stand.built, stand.world, { servoSeconds: .1, motor: motorOf(parts, parts.fitting("motor", spec)) });
      try {
        const selected = parts.fitting("locomotion", spec);
        assert.equal(typeof selected, "object", `${model}: one selected gait is enough`);
        const legs = legsOf(parts, actor.commanded, selected);
        assert.equal(legs.gaits.length, 1, `${model}: disabled gaits are not built or offered`);
        assert.equal(legs.limitsOf(legs.gaits[0]) !== null, true);
      } finally { actor.dispose(); stand.dispose(); }
    }
    if (role !== "gait") continue;
    const gaitless = { ...base, skills: base.skills.filter(name => parts.any({ kind: name.split("/")[0] }).role !== role) };
    const stand = await coreStand(gaitless), actor = stockBody(stand.built, stand.world, { servoSeconds: .1, motor: motorOf(parts, parts.fitting("motor", gaitless)) });
    try {
      const legs = legsOf(parts, actor.commanded, parts.fitting("locomotion", gaitless));
      assert.deepEqual(legs.gaits, [], "a Move holding no gait stands on idle legs");
      assert.equal(GAME.stageRefusal(gaitless, config, []), null);
    } finally { actor.dispose(); stand.dispose(); }
  }
  const club = withLoadout(base, { left: "buckler", right: "club" });
  const made = describeMind(GAME, club, config);
  assert.ok(made.executors.some(one => one.kind === "club-blow"), "the selected club blow is an available executor");
  assert.equal(made.components.find(one => one.role === "option" && one.config.kind === "strike-club-blow").path, null,
    "a generated choice has no fabricated path into the configured option list");
  assert.deepEqual(parts.selected("guard", club).map(one => one.kind), ["cover-guard", "lowered"],
    "one guard covers with what each hand holds, and guards that both apply do not exclude one another");
});

/**
 * Stage preference discarded lowered arms when cover was also selected. Construct the real Options
 * and skills, select each guard, check the actual commanded posture, and restore the chosen
 * controller through saved memory; a default fight can keep choosing cover and hide the exclusion.
 */
test("the mind can choose every enabled guard and restore the chosen posture", async () => {
  const spec = withLoadout(resolveCharacter({ model: "man" }).spec, { left: "empty", right: "empty" });
  const stand = await coreStand(spec), actor = stockBody(stand.built, stand.world, { servoSeconds: .1 });
  const guards = guardConfigs(parts, spec), given = { spec, parts, guards, walk: {}, legs: parts.fitting("locomotion", spec) };
  const options = GUARD_OPTION.make(GUARD_OPTION.defaults, given), now = { sight: { report: { legs: { heading: 0 } } }, ward: null };
  let skills;
  try {
    skills = makeSkills(actor.commanded, stand.world.clock, parts, { legs: given.legs, guards,
      navigation: parts.selected("navigation", spec)[0], executors: [], actions: [] }, configuredAims(parts, spec, [], rulebook("arena")));
    assert.deepEqual(options.map(option => option.step(now, 1 / 120).asked.skills?.guard), guards.map(skillName), "no stage removes a guard from the chooser");
    let saved, expected;
    for (const [i, option] of options.entries()) {
      const command = skills.command(actor.commanded.view, { ...standIntent(), ...option.step(now, 1 / 120).asked }, 1 / 120);
      const config = guards[i], posture = parts.of("guard", config).posture(spec, config);
      for (const [channel, angle] of Object.entries(posture)) assert.equal(command.posture[channel], angle, `${skillName(config)} drives ${channel}`);
      if (i === 0) { saved = saveState(skills.state); expected = posture; }
    }
    loadState(skills.state, saved);
    const restored = skills.command(actor.commanded.view, standIntent(), 1 / 120);
    for (const [channel, angle] of Object.entries(expected)) assert.equal(restored.posture[channel], angle, "restoring memory restores the actual guard");
    assert.throws(() => skills.command(actor.commanded.view, { ...standIntent(), skills: { guard: "rest/rest" } }, 1 / 120), /not selected/);
  } finally { skills?.release(actor.commanded.view, "replaced"); actor.dispose(); stand.dispose(); }
});

/**
 * Disabling cover left Fight without a fitted guard because the enabled lowered arms were
 * not counted. Check startup admission and construction's posture on each humanoid, retaining
 * every enabled guard and supplying no disabled replacement; ordinary fights retain cover and
 * cannot expose this selection failure.
 */
test("a character without cover can start with its enabled lowered arms", () => {
  for (const model of HUMANOID_MODELS) {
    const base = withLoadout(resolveCharacter({ model }).spec, { left: "empty", right: "empty" });
    const spec = { ...base, skills: base.skills.filter(name => !name.startsWith("cover-guard/")) };
    assert.deepEqual(guardConfigs(parts, spec), [{ kind: "lowered", variation: "lowered" }], `${model}: the enabled open guard is available`);
    assert.equal(GAME.stageRefusal(spec, config, ["attacks", "uses-held"]), null, `${model}: Fight admits the selected skills`);
    const guard = partLookup.of("guard", { kind: "lowered" });
    assert.deepEqual(motorAndGuardOf(parts, spec).posture, guard.posture(spec, guard.defaults), "the mind's restricted lookup constructs the admitted guard");
    assert.deepEqual(guardConfigs(parts, base).map(one => one.kind), ["cover-guard", "lowered"], "every enabled guard is available without a stage preference");
    const without = { ...spec, skills: spec.skills.filter(name => !name.startsWith("lowered/")) };
    assert.deepEqual(guardConfigs(parts, without), [], "disabled skills are not supplied instead");
  }
});

const config = MINDS["option-standard"].config, parts = treeLookup(config);

/**
 * A Warrior with several gait variations stopped at startup when the picker could not
 * choose a variation. Add a second walk and the run and check that each is available.
 */
test("a character holding several variations of a walk builds each one's gait", async () => {
  const base = withLoadout(resolveCharacter({ model: "man" }).spec, { left: "empty", right: "empty" });
  const spec = { ...base, skills: [...base.skills, "walk/square", "run/run"] };
  const stand = await coreStand(spec), actor = stockBody(stand.built, stand.world, { servoSeconds: .1, motor: motorOf(parts, parts.fitting("motor", spec)) });
  try {
    const legs = legsOf(parts, actor.commanded, parts.fitting("locomotion", spec));
    for (const gait of ["square", "staggered", "run"]) assert.ok(legs.gaits.includes(gait), `${gait}: ${legs.gaits.join(", ")}`);
  } finally { actor.dispose(); stand.dispose(); }
});

/**
 * Each gait added a walk to every place, so a search weighed gaits times places and a body with one
 * more way to go thought less about each. A Warrior in the game holds one gait and shows none of it.
 */
test("a gait added gives no more walks, and a way is priced and gone by the gait its rule picks", async () => {
  const base = withLoadout(resolveCharacter({ model: "man" }).spec, { left: "empty", right: "empty" });
  const spec = { ...base, skills: [...base.skills, "walk/square", "run/run"] };
  const spot = { x: 0, z: 8, face: 0 }, sites = { all: [{ name: "there", spot: () => spot }], names: ["there"] };
  const given = body => ({ parts, spec: body, legs: parts.fitting("locomotion", body), sites, walk: walker(body, "speed", null), falls: CLINCHED });
  const walks = (body, config = {}) => WALK_OPTION.make({ kind: "walk-to", ...config }, given(body));
  assert.deepEqual(walks(base).map(option => option.targets), [sites.names]);
  assert.deepEqual(walks(spec).map(option => option.targets), [sites.names]);
  const stand = await coreStand(spec), actor = stockBody(stand.built, stand.world, { servoSeconds: .1, motor: motorOf(parts, parts.fitting("motor", spec)) });
  try {
    const legs = legsOf(parts, actor.commanded, parts.fitting("locomotion", spec));
    const names = gaitsOf(parts, parts.fitting("locomotion", spec), spec).map(gait => gait.name);
    const pressure = { edge: () => 0, atCarriage() { return this; } };
    const at = { where: { x: 0, z: 0, face: 0 }, velocity: { x: 0, z: 0 }, posture: "standing", stride: "stand", down: false, apart: 0, range: 0, grace: 0,
      focus: null, orders: null, predictions: { pressure, danger: { life: 0 } }, sight: { legs, report: { legs: { heading: 0 } }, view: actor.commanded.view } };
    const goes = (config, ask = {}) => {
      const [walk] = walks(spec, config), terms = walk.model(at, 0, ask);
      return terms.way === undefined ? "its one gait" : names[terms.way];
    };
    assert.equal(goes({}), "run", "a long way is quickest run");
    assert.equal(goes({ gait: "square" }), "its one gait", "a walk set to one gait has no other");
    // Worth more the longer it takes: the rule follows what the search says a price is worth, not the time.
    const slowest = { worth: (_at, terms) => terms.duration };
    assert.equal(goes({}, slowest), "run", "the quickest rule asks no worth");
    assert.notEqual(goes({ picks: "worth" }, slowest), "run", "the worth rule goes by the search's worth");
    assert.equal(goes({ picks: "worth" }, { worth: () => 0 }), "run", "of two worth the same, the sooner there");
    assert.equal(goes({ picks: "worth" }), "run", "with nothing searched, the soonest");
  } finally { actor.dispose(); stand.dispose(); }
});
