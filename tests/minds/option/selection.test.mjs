import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Selection } from "../../../src/minds/option/choosers/select-set.ts";
import { GUARD_RESOURCE, LEGS } from "../../../src/skills/framework/action.ts";
import { load } from "../../../research/option-fork-hook.mjs";
import { PLAIN_OPTION, READY } from "../../../src/minds/option/options/readiness.ts";
import { strike } from "../../../src/minds/option/options/strike.ts";
import { modelSpec } from "../../../src/core/bodies/models.ts";
import { BY_HAND } from "../../../src/minds/option/predictions/by-hand.ts";

const MAN = modelSpec("man");
const HAND = [{ kind: "effector", name: "hand.right" }];

/** An Option of `kind` that claims `claims` and always yields. */
const option = (kind, claims, rest = false) => ({
  ...PLAIN_OPTION, kind, state: {}, rest, open: rest, name: () => kind, status: () => "yields", begin() {}, end() {},
  entry: () => ({ readiness: READY, claims }),
});
const CHOICES = [option("punch", HAND), option("walk", LEGS), option("hold", LEGS, true), option("guard", [GUARD_RESOURCE], true)];

/** The kinds a selection runs where each choice is worth what `worths` gives its kind; one with none is off offer. */
function run(worths, deciding, chance = { margin: 0, seed: 1 }) {
  const appraise = ({ kind }) => kind in worths ? { name: kind, kind, worth: worths[kind], terms: null, moves: null, letGo: 0 } : null;
  const selection = new Selection({
    choices: CHOICES, appraise, deciding: { rethink: 1, keep: 0, ...deciding }, cue: { event: () => "" },
    chance, memory: {}, holding: null,
  });
  return selection.decide({ time: 0 }).set.map(({ option: { kind } }) => kind).sort();
}

/**
 * A fighter that priced its guard above its best punch threw the punch beside it all the same, in 99%
 * of 728 decisions of its bouts: a punch claims no resource a hold, a guard or a walk does. A drill
 * has one skill on offer and a bout shows only that punches are thrown, so neither tells the two apart.
 * Held to the same, a walk in worth less than the guard was refused, and the fighter stood out of reach
 * at its guard for 42% of the time both were up: a walk is weighed against the hold it takes the legs from.
 */
test("a chooser that runs only what is worth more than resting begins no punch worth less, and still walks in at its guard", () => {
  const above = { aboveRest: true };
  const poor = { punch: -1, walk: 2, hold: 0, guard: 1 };
  assert.deepEqual(run(poor, {}), ["guard", "punch", "walk"]);
  assert.deepEqual(run(poor, above), ["guard", "walk"], "beside a walk worth more than resting");
  assert.deepEqual(run({ ...poor, punch: 1 }, above), ["guard", "walk"], "resting keeps what is worth no more");
  assert.deepEqual(run({ ...poor, punch: 1.5 }, above), ["guard", "punch", "walk"]);
  assert.deepEqual(run({ punch: -1, walk: 0.5, hold: 0, guard: 1 }, above), ["guard", "walk"], "a walk worth less than the guard, more than the hold");
  assert.deepEqual(run({ punch: -1, walk: -0.5, hold: 0, guard: 1 }, above), ["guard", "hold"], "a walk worth less than the hold");
  assert.deepEqual(run({ punch: -1, walk: -2 }, above), ["punch", "walk"], "with no rest on offer nothing stands against a choice");
  // The first drawn by chance is held to the same: within the margin, the punch is among those drawn without it.
  const drawn = (deciding) => Array.from({ length: 20 }, (_, seed) => run(poor, deciding, { margin: 9, seed })).filter((set) => set.includes("punch"));
  assert.equal(drawn({}).length, 20, "the fixture's punch is worth nothing to the draw");
  assert.equal(drawn(above).length, 0);
});

/**
 * A fighter dropped 86% of its low kicks a tenth of a second into their wind-up, most for a walk priced
 * within its jitter of the kick, and those brought a fifth of a percent of life where a kick carried
 * through brought three. A drill orders its strike and never weighs it again, so none shows it.
 */
test("a strike carried through keeps its legs in its wind-up from a walk worth more, one that is not yields them", () => {
  const next = (carried) => {
    const action = { name: "low-kick", executor: "low-kick", effectors: ["foot.right"], regions: [{ kind: "mark", mark: "any" }] };
    const measure = { act: null, fitted: null, spec: null, measured: null, falls: null };
    const kick = strike({ action, walk: null, throws: 1, guesses: BY_HAND, name: "kick", foe: null, carried, measure });
    const actions = { needs: () => LEGS, readiness: () => READY };
    const now = (time, running) => ({ time, focus: { id: "foe", spec: MAN }, sight: { actions, view: { reading: { stamp: time } }, report: { actions: running } } });
    let walk = 1;
    const selection = new Selection({
      choices: [kick, option("walk", LEGS)], deciding: { rethink: 1, keep: 0 }, cue: { event: () => `${walk}` },
      appraise: ({ kind }) => ({ name: kind, kind, worth: kind === "walk" ? walk : 2, terms: null, moves: null, letGo: 0 }),
      chance: { margin: 0, seed: 1 }, memory: {}, holding: null,
    });
    const kinds = (at) => selection.decide(at).set.map(({ option: { kind } }) => kind);
    assert.deepEqual(kinds(now(0, [])), ["strike"]);
    kick.state.id = 1;
    walk = 3;
    return kinds(now(0.1, [{ id: 1, phase: "prepare", effector: "foot.right", target: { kind: "body" } }]));
  };
  assert.deepEqual(next(false), ["walk"]);
  assert.deepEqual(next(true), ["strike"]);
});

/**
 * In the Crypt a walk to one foot's kick was left for a walk to the other's as each second of its keep ran out, and back:
 * 1,409 s of 5,443 went so, 710 m walked for 1 m less to go. Every fight had its kicks and most were won, so none showed it.
 */
test("a walk on time keeps its target from one near alike, and one that falls behind lets it go", () => {
  const walk = { ...option("walk", LEGS), targets: ["left", "right"] };
  // Each second the walk not under way is priced a little better than the one that is.
  const targets = (pace) => {
    let on = 0;
    const appraise = (choice, _i, { time }, target) => ({ name: "walk", kind: "walk", worth: target === on ? 1 : 1.1, moves: null, letGo: 0,
      terms: { duration: 6 - pace * time } });
    const selection = new Selection({
      choices: [{ ...walk, begin(_now, target) { on = target; } }], appraise, deciding: { rethink: 0.1, keep: 1 }, cue: { event: () => "" },
      chance: { margin: 0, seed: 1 }, memory: {}, holding: null,
    });
    const ran = [];
    for (let k = 0; k <= 50; k++) ran.push(selection.decide({ time: k / 10 }).set[0].target);
    return ran.filter((target, k) => k && target !== ran[k - 1]).length;
  };
  assert.equal(targets(1), 0, "on time, walked to its end");
  assert.ok(targets(0) >= 3, "getting no nearer, left for the other as it falls a second behind");
});

/**
 * The hook that records and forks a Mind's decisions rewrites the selection by its text. A reworded line
 * of the selection stopped every bout the hub plays for its lapses, with types, tests and build passing.
 */
test("the option fork's hook finds each place it rewrites in the selection", async () => {
  const source = readFileSync(new URL("../../../src/minds/option/choosers/select-set.ts", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  const rewritten = await load("file:///src/minds/option/choosers/select-set.ts", {}, async () => ({ source }));
  for (const told of ["__optionDecision", "__optionSet", "__optionEnded"]) assert.ok(rewritten.source.includes(`globalThis.${told}`), told);
});

/**
 * A body holding two punches names their executors by variation, and a firm order naming their skill
 * was held against the executor's name: the step back's drill stood its attacker in reach with its
 * punch ready and ordered for 1.3 s, and it threw none in 16 trials. The drill read that as a foe
 * that had not come.
 */
test("a firm order for a skill is taken by the variation of it a body holds", () => {
  const action = { name: "straight-punch/moving", executor: "straight-punch/moving", effectors: ["hand.right"], regions: [{ kind: "mark", mark: "any" }] };
  const measure = { act: null, fitted: null, spec: null, measured: null, falls: null };
  const punch = strike({ action, skill: "straight-punch", walk: null, throws: 1, guesses: BY_HAND, name: "punch", foe: null, carried: false, measure });
  const actions = { needs: () => ["hand.right"], readiness: () => READY };
  const ordered = (skill, time) => punch.bound({ time, orders: { move: null, face: null, foe: "foe", skill, limb: "hand.right", firm: true },
    focus: { id: "foe", spec: MAN }, sight: { actions, view: { reading: { stamp: time } }, report: { actions: [] } } });
  assert.equal(ordered("straight-punch", 0), true);
  assert.equal(ordered("low-kick", 1), false);
});
