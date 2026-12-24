import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import "./harness/preload-data.mjs"; // a fighter is checked and described from the game's data, as the hub's server loads it
import { fighterId } from "../hub/fighter.mjs";
import { fielded, frontierSearch, movesOf, playsAs, thompsonPick } from "../hub/search.mjs";
import { randomStream, seedOf } from "../src/core/math/random.ts";
import { GAME, MINDS, partLookup } from "../src/app/catalog.ts";
import { DATA_VERSIONS } from "../src/minds/catalog/versioned.ts";
import { optionsOf } from "../src/minds/option/assembly/config.ts";
import { renamedMind } from "../src/minds/catalog/renamed.ts";
import { frontierFor } from "../src/app/frontier.ts";
import { boutRefusal, boutSearch, COMPUTE_METHOD, mindOf, namedMind, tuningRefusal } from "../src/app/hub/facts.ts";
import { computeDither, computeIntervalsOf, computeOf, DATA_SINCE, describe, developing, ERA, fightersOf, frontierOf, groundsOf, guessedRating, listedOf, PANEL_SIZE, panelOf, pool, ratingIntervalsOf, ratingsOf, unread } from "../src/app/hub/ratings.ts";
import { partsOf, partValuesOf } from "../src/app/hub/parts.ts";
import { recipeOf } from "../src/app/node/setup.ts";
import { arenaAttributes } from "../src/game/arena/matchup.ts";

/** From when a play rates its fighter as it stands: the era, and the data in place since it was last replaced. */
const SINCE = ERA > DATA_SINCE ? ERA : DATA_SINCE;

const WARRIOR = fielded("man", ["empty", "empty"]);
/** The Warrior reading the data in place, not a version's. */
const IN_PLACE = { ...WARRIOR, mind: { ...mindOf(WARRIOR), data: undefined } };
/** `config` with its keys in the reverse order, every object of it. */
const reversed = (config) => config && typeof config === "object" && !Array.isArray(config)
  ? Object.fromEntries(Object.entries(config).reverse().map(([key, value]) => [key, reversed(value)])) : config;

// A: a fighter's mind given as its config played on a link that named only presets would replay the preset's bout, not its own.
test("a fighter of a Mind's own config is checked, named by its every setting and played again by its Arena link", () => {
  const preset = mindOf(WARRIOR), own = { ...preset, chooser: { ...preset.chooser, objective: { ...preset.chooser.objective, initiative: 0.45 } } };
  const fighter = { ...WARRIOR, mind: own };
  assert.equal(boutRefusal(fighter), null);
  assert.match(boutRefusal({ ...WARRIOR, mind: { kind: "no-such-mind" } }), /no kind of mind/);
  // Bouts asked of a tuned one waited their turn, then were refused in the hub server's own output alone.
  assert.equal(tuningRefusal(own), null);
  const tuned = { ...own, tuning: { parts: { legs: { kind: "move" } } } };
  assert.match(tuningRefusal(tuned), /research tuning/);
  // A drill's fighter tuned in its balance was played on a link that dropped the tuning, and read as the setting changing nothing.
  assert.throws(() => boutSearch({ ...fighter, mind: tuned }, WARRIOR, 4), /research tuning/);
  assert.equal(namedMind(reversed(preset)), WARRIOR.mind);
  assert.equal(namedMind(own), own);
  assert.equal(fighterId({ ...WARRIOR, mind: reversed(own) }), fighterId(fighter));
  assert.notEqual(fighterId(fighter), fighterId(WARRIOR));
  assert.match(describe(fighter), /· initiative 0\.45$/);
  assert.doesNotMatch(describe(fighter), /\+ /, "the weapons' skills the fielded Warrior holds are none of an empty-handed one's changes");
  const search = boutSearch(fighter, WARRIOR, 4), recipe = recipeOf(search, arenaAttributes(search), "open");
  assert.deepEqual(recipe.minds, { left: own, right: MINDS[WARRIOR.mind].config });
});

// Observed 2026-12-22: a fighter that named its Options was called by their whole JSON, 2202 characters, in every table and legend of the hub's page.
test("a fighter that names its Options is described by those it sets otherwise than its body's own, by one it leaves out and by none it only lists", () => {
  const own = optionsOf(mindOf(WARRIOR), partLookup), described = (options) => describe({ ...WARRIOR, mind: { ...mindOf(WARRIOR), options } }, { body: false });
  const head = own.findIndex((option) => option.skill?.variation === "head");
  assert.ok(head >= 0, "the Warrior's Options hold no head punch, and this test says nothing");
  const closer = own.with(head, { ...own[head], skill: { ...own[head].skill, from: "close" } });
  assert.match(described(closer), /^straight-punch\/head \(from close\)/);
  assert.match(described(own.toSpliced(head, 1)), /^− straight-punch\/head/);
  assert.equal(described(own), described(undefined), "naming the default's own Options is no difference");
});

// Observed 2026-12-22: one bout timed beside another run read a fighter at 9.5 times the no-op, some three times what its like read, and the mean put it off the frontier.
// Observed 2026-12-23: the first turn, played before its code was compiled, was the dearest of 12 readings in 14, and a rated fighter read 3.71 with it, 3.32 without: off the frontier.
test("a fighter's compute is the middle of every bout its readings timed once warm, so one timed beside other work does not move it", () => {
  const read = (compute, turns) => ({ type: "compute", at: new Date(Date.parse(SINCE) + 1000).toISOString(), fighter: "one", compute, ...turns ? { turns } : {}, method: COMPUTE_METHOD });
  assert.equal(computeOf([read(9.5), read(3.6, [4.8, 3.5, 3.7, 3.6])]).get("one"), 3.6 + (3.7 - 3.6) / 2);
});

// Observed 2026-12-23: a second reading of a fighter's compute played the first's three bouts again, so it agreed within 2% and the
// middle of the two was no nearer: of two fighters a sixth apart either may be the cheaper.
test("each further reading of a fighter's compute starts its bouts at gaps of their own", () => {
  const read = (fighter, method = COMPUTE_METHOD) => ({ type: "compute", at: SINCE, fighter, compute: 2, method });
  assert.equal(computeDither([], "one"), 0);
  assert.equal(computeDither([read("one"), read("two"), read("one"), read("one", "before")], "one"), .02);
});

// Observed 2026-12-23: one fighter at 2.55 beside its parent's 3.12 read as the cheaper, on three bouts each that differ as much by their course.
test("a compute's interval narrows with bouts of its own, not with the same ones read again", () => {
  const read = (turns, dither) => ({ type: "compute", at: SINCE, fighter: "one", compute: 3, turns: [4, ...turns], ...dither ? { dither } : {}, method: COMPUTE_METHOD });
  const width = (events) => { const [low, high] = computeIntervalsOf(events).get("one"); return high / low; };
  const first = read([2.8, 3.1, 3.4]), once = width([first]);
  assert.ok(once > 1.2 && once < 1.4, `${once} over three bouts a tenth apart`);
  assert.equal(width([first, first]), once);
  assert.equal(computeOf([first, first, read([3.5, 3.6, 3.7], .01)]).get("one"), 3.45, "a bout read twice weighs as one");
  assert.ok(width([first, read([2.8, 3.1, 3.4], .01)]) < once ** .8);
  assert.equal(computeIntervalsOf([{ ...first, turns: undefined }]).size, 0, "one bout says nothing of how far the next may be");
});

// Observed 2026-12-22: with the data in place replaced, the hub read the compute of 97 fighters whose plays were all set aside, some 70 minutes, before it played one bout.
test("the hub reads the compute of the fighters whose rating stands, and of none whose data was replaced since they played", () => {
  const at = (time, k) => new Date(Date.parse(time) + k * 1000).toISOString();
  const tried = (time, fighter, games) => ({ type: "tried", at: time, fighter, configuration: IN_PLACE, games });
  const facts = [tried(at(ERA, 1), "replaced", {}), tried(at(SINCE, 1), "read", {}),
    { type: "compute", at: at(SINCE, 2), fighter: "read", compute: 2, method: COMPUTE_METHOD }, tried(at(SINCE, 3), "unread", { read: [1, 1, 0] })];
  assert.deepEqual(unread(facts).map(([id]) => id), ["unread"]);
});

// B: the era: fitted over the whole record, fighters holding retired skills and Minds would stay rated and on the frontier.
test("ratings, compute and the frontier are fitted over the era's plays, the fighters before it kept by id", () => {
  const before = "2026-01-01T00:00:00.000Z", after = (k) => new Date(Date.parse(SINCE) + k * 1000).toISOString();
  const c = (skills) => ({ ...WARRIOR, skills });
  const facts = [
    { type: "tried", at: before, fighter: "old", configuration: c(["a"]), games: {} },
    { type: "compute", at: before, fighter: "old", compute: 0.5, method: COMPUTE_METHOD },
    { type: "compute", at: before, fighter: "new", compute: 9, method: COMPUTE_METHOD },
    { type: "tried", at: after(1), fighter: "new", configuration: c(["b"]), games: { old: [2, 0, 0] } },
    { type: "compute", at: after(2), fighter: "new", compute: 2, method: COMPUTE_METHOD },
    { type: "tried", at: after(3), fighter: "next", configuration: c(["c"]), games: { new: [1, 0, 1], old: [0, 0, 2] } },
    { type: "compute", at: after(4), fighter: "next", compute: 3, method: COMPUTE_METHOD },
  ];
  assert.deepEqual([...ratingsOf(facts).keys()].sort(), ["new", "next"]);
  assert.equal(ratingsOf(facts).get("new"), ratingsOf(facts).get("next"));
  // Each rating's interval holds it, over the same fighters.
  const intervals = ratingIntervalsOf(facts);
  assert.deepEqual([...intervals.keys()].sort(), ["new", "next"]);
  for (const [fighter, [low, high]] of intervals) assert.ok(low <= ratingsOf(facts).get(fighter) && ratingsOf(facts).get(fighter) <= high, fighter);
  assert.deepEqual(Object.fromEntries(computeOf(facts)), { new: 2, next: 3 });
  assert.deepEqual(frontierOf(facts).map((e) => e.fighter), ["new"]);
  assert.deepEqual([...pool(facts).fighters.keys()].sort(), ["new", "next", "old"]);
});

// B2: a bout is fixed by its recipe, so a rematch against the same fighter is the same bouts: counted again, 132 of them moved ratings and intervals with no new evidence.
test("two fighters' bouts count once, by their latest play, whichever of them was proposed", () => {
  const at = (k) => new Date(Date.parse(SINCE) + k * 1000).toISOString();
  const tried = (k, fighter, games) => ({ type: "tried", at: at(k), fighter, configuration: { ...WARRIOR, skills: [fighter] }, games });
  const facts = [tried(1, "a", {}), tried(2, "b", { a: [15, 1, 6] }), tried(3, "c", { a: [8, 0, 14], b: [4, 0, 18] }), tried(4, "d", { b: [12, 0, 10], c: [17, 0, 5] })];
  const read = (events) => ({ ratings: [...ratingsOf(events)], intervals: [...ratingIntervalsOf(events)], parts: partValuesOf(events) });
  assert.deepEqual(read([...facts, tried(5, "b", { a: [15, 1, 6] })]), read(facts), "a rematch");
  assert.deepEqual(read([...facts, tried(5, "a", { b: [6, 1, 15] })]), read(facts), "the same two, the other proposed");
  const changed = [facts[0], tried(2, "b", { a: [3, 0, 19] }), ...facts.slice(2)];
  assert.deepEqual(read([...facts, tried(5, "b", { a: [3, 0, 19] })]), read(changed), "on a changed game, the latest play's");
});

// D: a panel drawn at random spent two or three of six opponents on the no-op and reflex fighters a fighter of 1100 beats 20 to 2: one play read it ±100, and two versions of data 130 apart could not be told apart
test("a fighter whose strength is guessed plays those rated nearest it beside the grounds, the guess its own rating or its nearest configuration's", () => {
  const front = [["noop", 650], ["reflex", 780], ["a", 1000], ["b", 1090], ["c", 1120], ["d", 1150], ["e", 1180], ["f", 1300]].map(([fighter, rating]) => ({ fighter, rating }));
  assert.deepEqual(panelOf(front, "x", 4, 0, 1140, ["still", "noop"]), ["still", "noop", "c", "d"], "the grounds first, on the frontier or not");
  assert.deepEqual(panelOf(front, "still", 4, 0, 1140, ["still", "noop"]), ["noop", "c", "d", "e"], "a ground meets the others");
  assert.deepEqual(panelOf(front, "x", 4, 0, 1140), ["b", "c", "d", "e"]);
  assert.equal(panelOf(front, "x", 4).length, 4, "unguessed, drawn at random as it was");
  assert.deepEqual(panelOf(front.slice(0, 3), "x", 4, 0, 1140), ["noop", "reflex", "a"], "a frontier of no more than the panel, all of it");
  const after = (k) => new Date(Date.parse(SINCE) + k * 1000).toISOString(), c = (skills) => ({ ...WARRIOR, skills });
  const facts = [
    { type: "tried", at: after(1), fighter: "one", configuration: c(["a"]), games: { two: [9, 0, 1] } },
    { type: "tried", at: after(2), fighter: "two", configuration: c(["a", "b", "c"]), games: { one: [1, 0, 9] } },
  ];
  const ratings = ratingsOf(facts);
  assert.equal(guessedRating(facts, "two", c(["a", "b", "c"])), ratings.get("two"), "rated, its own");
  assert.equal(guessedRating(facts, "new", c(["a", "d"])), ratings.get("one"), "one setting from one, three from two");
  assert.equal(guessedRating(facts, "new", { ...c(["a"]), body: "rat" }), undefined, "none of its body rated");
});

// B: a skill task left open at a measure on a variation the game's own character holds kept the Warrior as the game fields him, and every fighter one change from him, off the frontier: the search ended after one fighter.
test("a variation the body's own character holds is not being developed, one it does not hold is", () => {
  const opened = (task, variation) => ({ type: "skill-task", task, body: "man", variation });
  const events = [opened("staggered", "walk/staggered"), opened("sprint", "run/sprint")];
  assert.ok(WARRIOR.skills.includes("walk/staggered") && !WARRIOR.skills.includes("run/sprint"));
  assert.deepEqual([...developing(events)], ["man run/sprint"]);
});

// Observed 2026-12-24: the Warrior's new default left 26 fighters of 147 rated: the pushed balance he held no more, its task never closed, took off every fighter holding it.
test("a variation the body's character held in the era and holds no more is not being developed", () => {
  assert.ok(!WARRIOR.skills.includes("balance/push"));
  assert.deepEqual([...developing([{ type: "skill-task", task: "push", body: "man", variation: "balance/push" }])], []);
});

// Observed 2026-12-24: with the new default on a data version, the plays of the old one, named by its preset alone, were read as the new one's.
test("a fighter named by its preset alone is rated apart where it played before the data was replaced, unless it reads none", () => {
  const before = new Date(Date.parse(DATA_SINCE) - 1000).toISOString(), preset = namedMind(mindOf(WARRIOR));
  const tried = (fighter, mind) => ({ type: "tried", at: before, fighter, configuration: { ...WARRIOR, mind }, games: {} });
  assert.equal(typeof preset, "string");
  assert.deepEqual([...ratingsOf([tried("fitted", preset), tried("target", "noop")]).keys()], [`fitted on the data before ${DATA_SINCE}`, "target"]);
});

/**
 * A made ratings workflow over `facts`, as the hub's: a fighter the game refuses recorded refused;
 * else played against `opponents` or the frontier's panel, two bouts each, each won once, and its
 * compute read, one more skill a tenth dearer. Where `hold` returns true it never answers, a hub stopped.
 */
function madeWorkflow(facts, clock, hold = () => false) {
  return (configuration, opponents, by) => {
    const fighter = fighterId(configuration), at = clock();
    if (hold(fighter)) return new Promise(() => {});
    const refused = boutRefusal(configuration);
    if (refused) { facts.push({ type: "tried", at, by, fighter, configuration, refused }); return Promise.resolve({ fighter, refused }); }
    const front = frontierOf(facts, () => ""), against = opponents ?? (front.length ? panelOf(front, fighter) : [...ratingsOf(facts).keys()]).filter((one) => one !== fighter);
    const games = Object.fromEntries(against.map((one) => [one, [1, 0, 1]]));
    facts.push({ type: "tried", at, by, fighter, configuration, games }, { type: "compute", at: clock(), fighter, compute: 1 + configuration.skills.length / 10, method: COMPUTE_METHOD });
    return Promise.resolve({ fighter, games });
  };
}

/** A clock from the era's start, a second a reading. */
const clockOf = () => { let k = 0; return () => new Date(Date.parse(SINCE) + 1000 * ++k).toISOString(); };

// B3: the frontier's strongest fighter read a data version kept on the hub's machine alone, and the Arena listed it: picked, the game refused it.
test("the Arena lists only the frontier fighters the game can play", () => {
  const listed = [WARRIOR, { ...WARRIOR, mind: { ...mindOf(WARRIOR), data: "00000000" } }, { ...WARRIOR, mind: "deleted-since" }, { ...WARRIOR, physique: { height: 2 } }]
    .map((configuration) => ({ fighter: fighterId(configuration), label: "", rating: 0, compute: 1, configuration }));
  assert.deepEqual(frontierFor("man", { left: "empty", right: "empty" }, listed).map((one) => one.fighter), [fighterId(WARRIOR)]);
});

// The game listed 19 fighters, five of them within 50 Elo of the strongest and one that does nothing; a fighter a clean-up retired would hide the playable one it beat (observed 2026-12-24).
test("the game lists the strongest it can play and, down from it, each over 50 under the last", () => {
  const at = (rate) => ({ ...WARRIOR, mind: { ...mindOf(WARRIOR), rate } }), noop = { ...WARRIOR, mind: "noop" }, gone = { ...WARRIOR, mind: "deleted-since" };
  const front = [[noop, 500], [at(5), 400], [at(10), 900], [gone, 1000], [at(20), 1340], [at(30), 1349], [at(40), 1390], [gone, 1430], [at(50), 1400]]
    .map(([configuration, rating], k) => ({ fighter: `${rating}`, label: "", rating, compute: 1.2 ** k, configuration }));
  const all = new Set(front.map((one) => one.fighter));
  assert.deepEqual(listedOf(front, all).map((one) => one.rating), [900, 1349, 1400]);
  assert.deepEqual(listedOf(front, new Set(["1400", "1349"])).map((one) => one.rating), [1349, 1400], "one that does not beat a foe that never attacks is not listed");
  const other = { ...front.at(-1), rating: 1399, configuration: { ...at(50), loadout: ["sword", "empty"] } };
  assert.deepEqual(listedOf([front.at(-1), other], all.add(other.fighter)).map((one) => one.rating), [1399, 1400], "each body and loadout apart");
});

// The list went from 1230 to 685 with nothing between once a fighter rated 1031 was a hair dearer than a stronger one (observed 2026-12-24).
test("the game lists fighters across the range they rate: a gap in the frontier is filled by the one nearest its middle", () => {
  const one = (rating, compute, rate) => ({ fighter: `${rating}`, label: "", rating, compute, configuration: { ...WARRIOR, mind: { ...mindOf(WARRIOR), rate } } });
  const strong = one(1276, 2.8, 5), weak = one(685, 2.2, 10), middling = one(1031, 2.9, 20), near = one(720, 3, 30);
  const listed = (...all) => listedOf(all, new Set(all.map((e) => e.fighter))).map((e) => e.rating);
  assert.deepEqual(listed(strong, weak, near, middling), [685, 1031, 1276]);
  assert.deepEqual(listed(strong, weak), [685, 1276]);
  assert.deepEqual(listed(strong, middling), [1276], "off the frontier and in no gap");
  const idle = { ...one(380, 1, 5), configuration: { ...WARRIOR, mind: "still" } };
  assert.deepEqual(listed(strong, middling, idle), [1031, 1276], "the range goes down to the one that never attacks, itself not listed");
});

// The game listed two fighters that never walked up to a foe that waits: each drew every bout with it, and neither the rating nor the list said so (observed 2026-12-24).
test("a fighter fights where it won most bouts against every opponent that never attacks", () => {
  const still = { ...WARRIOR, mind: "still" }, limp = { ...WARRIOR, mind: "noop" };
  const after = (k) => new Date(Date.parse(SINCE) + k * 1000).toISOString(), c = (rate) => ({ ...WARRIOR, mind: { ...mindOf(WARRIOR), rate } });
  const tried = (k, fighter, configuration, games) => ({ type: "tried", at: after(k), fighter, configuration, games });
  const facts = [tried(1, "still", still, {}), tried(2, "limp", limp, { still: [0, 0, 22] }), tried(3, "good", c(5), { still: [20, 0, 2], limp: [22, 0, 0] }),
    tried(4, "waits", c(10), { still: [0, 22, 0], limp: [22, 0, 0] }), tried(5, "unmet", c(20), { limp: [22, 0, 0] })];
  assert.deepEqual(groundsOf(facts).sort(), ["limp", "still"]);
  assert.deepEqual([...fightersOf(facts)], ["good"]);
});

// C: the frontier search, played on a made workflow: a search that proposed a configuration twice, from no frontier fighter, or before a joined fighter's second panel, or drew otherwise after a restart, would spend a night's bouts on nothing.
test("the frontier search proposes one change at a time from the frontier, plays a joined fighter again first, and goes on after a restart as it would have", async () => {
  const folder = mkdtempSync(join(tmpdir(), "hub-frontier-"));
  try {
    const run = async (file, proposals, hold) => {
      const facts = [], clock = clockOf();
      const search = frontierSearch({ file, facts: () => facts, plays: madeWorkflow(facts, clock, hold), now: clock });
      assert.equal(search.start({ by: "test", body: "man", loadout: ["empty", "empty"], proposals, seed: 7 }).status, 202);
      return { search, facts, clock };
    };
    const whole = await run(join(folder, "whole.json"), 14);
    await whole.search.settled();
    const shown = whole.search.shown(), proposed = shown.tried.filter((one) => one.kind === "proposal");
    assert.equal(shown.ended.why, "its budget: 14 proposals played");
    assert.equal(proposed.filter((one) => !one.refused).length, 14);
    assert.deepEqual([proposed[0].from, proposed[0].fighter], [null, fighterId(WARRIOR)]);
    assert.equal(new Set(shown.tried.filter((one) => one.kind === "proposal").map((one) => one.fighter)).size, proposed.length);
    const configurations = new Map(whole.facts.filter((e) => e.type === "tried").map((e) => [e.fighter, e.configuration]));
    for (const one of proposed.slice(1)) {
      const from = configurations.get(one.from), move = movesOf(from).find((m) => fighterId(m.configuration) === one.fighter);
      assert.equal(move?.change, one.change, `${one.fighter} is one change from ${one.from}`);
    }
    assert.ok(shown.tried.some((one) => one.kind === "again"), "a fighter was played again once the era held a panel it had not met");
    for (const again of shown.tried.filter((one) => one.kind === "again")) assert.equal(again.opponents?.length, PANEL_SIZE, `${again.fighter} played again against a whole fresh panel`);
    for (const again of shown.tried.filter((one) => one.kind === "again" && one.opponents)) {
      const first = whole.facts.find((e) => e.type === "tried" && e.fighter === again.fighter && e.games);
      assert.deepEqual(again.opponents.filter((one) => Object.hasOwn(first.games, one)), [], `${again.fighter}'s second panel is of fighters it had not met`);
    }

    // Stopped by a restart as its third proposal plays: a hub started again on its file goes on, played as the whole search was.
    const file = join(folder, "restarted.json"), third = proposed.filter((one) => !one.refused)[2].fighter;
    const stopped = await run(file, 14, (fighter) => fighter === third);
    while (!JSON.parse(readFileSync(file, "utf8")).playing) await new Promise((done) => setTimeout(done, 5));
    assert.equal(JSON.parse(readFileSync(file, "utf8")).playing.fighter, third);
    const again = frontierSearch({ file, facts: () => stopped.facts, plays: madeWorkflow(stopped.facts, stopped.clock), now: stopped.clock });
    assert.equal(again.resume(), true);
    await again.settled();
    assert.deepEqual(again.shown().tried.map((one) => [one.kind, one.fighter, one.refused !== undefined]), shown.tried.map((one) => [one.kind, one.fighter, one.refused !== undefined]));
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

// D: a frontier fighter of another kind of Mind (the no-op's, there to ground the ratings) chooses among none of the search's skills or settings: proposed from, its changes would be bouts spent on nothing.
test("the frontier search proposes only from fighters of the Mind the game fields", async () => {
  const folder = mkdtempSync(join(tmpdir(), "hub-frontier-"));
  try {
    const facts = [], clock = clockOf(), noop = { ...WARRIOR, mind: "noop" };
    facts.push({ type: "tried", at: clock(), by: "test", fighter: fighterId(WARRIOR), configuration: WARRIOR, games: {} },
      { type: "compute", at: clock(), fighter: fighterId(WARRIOR), compute: 2, method: COMPUTE_METHOD },
      { type: "tried", at: clock(), by: "test", fighter: fighterId(noop), configuration: noop, games: { [fighterId(WARRIOR)]: [0, 1, 1] } },
      { type: "compute", at: clock(), fighter: fighterId(noop), compute: 0.5, method: COMPUTE_METHOD });
    assert.ok(frontierOf(facts).some((e) => e.fighter === fighterId(noop)), "the no-op is on the frontier");
    const search = frontierSearch({ file: join(folder, "search.json"), facts: () => facts, plays: madeWorkflow(facts, clock), now: clock });
    assert.equal(search.start({ by: "test", body: "man", loadout: ["empty", "empty"], proposals: 6, seed: 3 }).status, 202);
    await search.settled();
    const proposed = search.shown().tried.filter((one) => one.kind === "proposal");
    assert.equal(proposed.filter((one) => !one.refused).length, 6, "a refused proposal costs no place in the budget");
    assert.deepEqual(proposed.filter((one) => one.from === fighterId(noop)), []);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

// D2: asked to search from a fighter, one that proposed from the rest of the frontier would spend a night's bouts away from the base chosen, and each frontier fighter's second play before them.
test("a search asked from a fighter proposes from it and what it finds, and plays no other again", async () => {
  const folder = mkdtempSync(join(tmpdir(), "hub-frontier-"));
  try {
    const facts = [], clock = clockOf(), ask = { by: "test", body: "man", loadout: ["empty", "empty"], seed: 5 };
    const searched = async (file, asked) => {
      const search = frontierSearch({ file: join(folder, file), facts: () => facts, plays: madeWorkflow(facts, clock), now: clock }), answer = search.start({ ...ask, ...asked });
      await search.settled();
      return { ...answer, tried: search.shown().tried ?? [] };
    };
    await searched("whole.json", { proposals: 12 });
    const on = new Set(frontierOf(facts).map((e) => e.fighter)), from = facts.find((e) => e.type === "tried" && e.games && !on.has(e.fighter)).fighter;
    const { tried } = await searched("from.json", { proposals: 8, from }), found = new Set([from, ...tried.filter((one) => one.joined).map((one) => one.fighter)]);
    const proposed = tried.filter((one) => one.kind === "proposal");
    assert.equal(proposed.filter((one) => !one.refused).length, 8);
    assert.equal(proposed[0].from, from, "from the fighter named, though it is not on the frontier");
    assert.deepEqual(tried.filter((one) => !found.has(one.kind === "again" ? one.fighter : one.from)), []);
    assert.equal((await searched("unknown.json", { proposals: 8, from: "option-000000" })).status, 400);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

// G: from the fighter rated best, on the newest data, a third of the search's picks were moves to the six versions its refits replaced, each drawn as wide as a new part.
test("a search moves a fighter only to data written since its own", () => {
  const at = (version) => ({ ...WARRIOR, mind: { ...mindOf(WARRIOR), data: version, predictions: { ...mindOf(WARRIOR).predictions, strikeOutcomes: "measured" } } });
  const moves = (c) => movesOf(c).filter((m) => m.change.startsWith("data ")).map((m) => mindOf(m.configuration).data), written = Object.keys(DATA_VERSIONS);
  for (const [k, version] of written.entries()) {
    const older = moves(at(version)).filter((to) => !written.slice(k + 1).includes(to));
    assert.deepEqual(older, [], `from ${version} only to one written after it`);
  }
  assert.ok(moves(IN_PLACE).length > 0, "a fighter on the data in place may read any");
});

// E: the part-value model: a part's worth must come from the bouts of every fighter holding it, or a skill held by many fighters reads nothing better than one held by one.
test("each part's worth is fitted from every bout of the fighters holding it, its cost from their compute", async () => {
  const clock = clockOf(), facts = [], skill = "rock-up/rock-up";
  // Eight fighters apart: holding the skill or not, the run and flatten held either way alike.
  const fighter = (k, holds) => ({ ...WARRIOR, skills: [...WARRIOR.skills.filter((s) => s !== "flatten/flatten" || k % 4 < 2), ...k % 2 ? ["run/run"] : [], ...holds ? [skill] : []] });
  const all = Array.from({ length: 8 }, (_, k) => fighter(k, k >= 4));
  for (const [k, c] of all.entries()) {
    const games = Object.fromEntries(all.slice(0, k).map((o, j) => [fighterId(o), (k >= 4) === (j >= 4) ? [5, 0, 5] : k >= 4 ? [8, 0, 2] : [2, 0, 8]]));
    facts.push({ type: "tried", at: clock(), by: "test", fighter: fighterId(c), configuration: c, games },
      { type: "compute", at: clock(), fighter: fighterId(c), compute: k >= 4 ? 3 : 2, method: COMPUTE_METHOD });
  }
  const parts = new Map(partValuesOf(facts).map((p) => [p.part, p]));
  const rock = parts.get(`skill: ${skill}`), run = parts.get("skill: run/run");
  assert.equal(rock.held, 4);
  assert.ok(rock.worth > 2 * rock.worthError, `its worth ${rock.worth} ± ${rock.worthError} told apart from none`);
  assert.ok(Math.abs(run.worth) < 2 * run.worthError + 1, `the run, held either side alike, ${run.worth} ± ${run.worthError}`);
  assert.ok(Math.abs(rock.cost - 1.5) < 0.1, `its cost ${rock.cost}, the 3 against 2 of its holders' compute`);
  assert.ok(!parts.has("body: man"), "a part every fighter holds is told by no bout");
});

// E: a Mind's Options were one part whole, so the punch timing that took a fighter from 1416 to 1634 was credited to a list no other fighter held.
test("each setting of an Option is a part of its own, the same in every fighter that sets it", () => {
  const mind = mindOf(WARRIOR), listed = optionsOf(mind, partLookup);
  const timed = (options) => ({ ...WARRIOR, mind: { ...mind, options: options.map((o) => o.kind === "strike-straight-punch" ? { ...o, skill: { ...o.skill, from: "close" } } : o) } });
  const settings = (c) => partsOf(c).filter((part) => part.startsWith("setting: options"));
  const timing = 'setting: options.strike-straight-punch straight-punch.skill.from "close"';
  assert.deepEqual(settings(timed(listed)), [timing]);
  const fewer = settings(timed(listed.filter((o) => o.kind !== "strike-low-swing")));
  assert.ok(fewer.includes(timing) && fewer.length > 1, "beside another Option left out, the same part");
  assert.deepEqual(settings({ ...WARRIOR, mind: { ...mind, options: listed } }), [], "the usual Options listed are no part");
});

// F: the predictors renamed (`renamedMind`): a fighter's id is its configuration's hash, so one written under the old names would be a fighter of no bouts, its rating lost, and every bout against it an opponent the record does not name.
test("a fighter written under the Mind's old setting names is read under today's, its id moved and its bouts counted for both sides", async () => {
  const { openRecord } = await import("../hub/record.mjs");
  const fielded = mindOf(WARRIOR), today = { ...fielded, chooser: { ...fielded.chooser, leaf: "state-value-by-when" } }, OLD = { walkArrivalTime: "walks" };
  const old = { ...today, chooser: { ...today.chooser, leaf: "fitted-when" },
    predictions: Object.fromEntries(Object.entries(today.predictions).map(([key, value]) => [OLD[key] ?? key, value])) };
  assert.notDeepEqual(Object.keys(old.predictions).sort(), Object.keys(today.predictions).sort(), "the fixture names no setting by its old name");
  const was = (rate) => ({ ...WARRIOR, mind: { ...old, rate } }), now = (rate) => ({ ...WARRIOR, mind: { ...today, rate } });
  const at = (k) => new Date(Date.parse(SINCE) + k * 1000).toISOString();
  const bout = (opponent, outcome) => ({ opponent, gap: 4, left: true, outcome, ending: "knockout", time: 30 });
  const [a, b] = [was(20), was(30)];
  const dir = mkdtempSync(join(tmpdir(), "hub-renamed-"));
  try {
    const written = openRecord(join(dir, "record.sqlite"));
    written.record(
      { type: "tried", at: at(1), fighter: fighterId(b), configuration: b, games: {} },
      { type: "tried", at: at(2), fighter: fighterId(a), configuration: a, games: { [fighterId(b)]: [2, 0, 0] },
        bouts: [bout(fighterId(b), "won"), bout(fighterId(b), "won")] },
    );
    written.close();
    const read = openRecord(join(dir, "record.sqlite")), facts = read.facts();
    assert.deepEqual(facts.map((f) => f.fighter), [fighterId(now(30)), fighterId(now(20))]);
    assert.deepEqual(facts.map((f) => f.configuration), [now(30), now(20)]);
    assert.deepEqual(facts[1].games, { [fighterId(now(30))]: [2, 0, 0] });
    assert.deepEqual(read.boutsOf(facts[1]).map((one) => one.opponent), [fighterId(now(30)), fighterId(now(30))]);
    const ratings = ratingsOf(facts);
    assert.deepEqual([...ratings.keys()].sort(), [fighterId(now(20)), fighterId(now(30))].sort());
    assert.ok(ratings.get(fighterId(now(20))) > ratings.get(fighterId(now(30))), "the bouts between them count for both, under their new ids");
    read.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Every bout's every step was kept for good as text: 14.7 GB of a record whose facts are 66 MB, copied whole at each start (observed 2026-12-24).
test("the hub's record keeps how every bout ended and the steps of the newest plays alone", async () => {
  const { DETAILED, openRecord } = await import("../hub/record.mjs");
  const dir = mkdtempSync(join(tmpdir(), "hub-detail-")), path = join(dir, "record.sqlite");
  const ended = (k) => ({ opponent: `foe-${k}`, gap: 4, left: true, outcome: "won", ending: "knockout", time: k }), lapses = (k) => [{ falls: [k] }, { falls: [] }];
  const plays = Array.from({ length: DETAILED + 2 }, (_, k) => ({ type: "lapses", at: `${k}`, bouts: [{ ...ended(k), lapses: lapses(k) }, ended(k)] }));
  try {
    const written = openRecord(path);
    for (const play of plays) written.record(play);
    written.record({ type: "tried", at: "last", bouts: [ended(0)] });
    written.close();
    const read = openRecord(path);
    read.facts().slice(0, -1).forEach((fact, k) => assert.deepEqual(read.boutsOf(fact), k < 2 ? [ended(k), ended(k)] : plays[k].bouts));
    assert.deepEqual(read.boutsOf(read.facts().at(-1)), [ended(0)]);
    read.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Observed 2026-12-24: the punches' small networks became their one: a fighter that asked for them by name would be refused, and its bouts lost to the fighter it now is.
test("a fighter that asked its punches for their small network is read as the one that steers by their network", () => {
  const mind = mindOf(WARRIOR), listed = optionsOf(mind, partLookup).filter((option) => option.skill?.kind === "straight-punch");
  assert.ok(listed.length > 0);
  const asking = { ...mind, options: listed.map((option) => ({ ...option, skill: { ...option.skill, steers: "small" } })) };
  assert.deepEqual(renamedMind(asking), { ...mind, options: listed });
});

// B: the frontier search gave its base a second balance; the game took the fighter, his bouts threw, none of his play was recorded and the search of 31 proposals ended at its third.
test("a fighter whose character has two variations of a skill that runs one, and names neither, is refused", () => {
  const twofold = movesOf(WARRIOR).filter((m) => m.change.startsWith("+ balance/"));
  assert.ok(twofold.length, "the search still tries it, to be told");
  for (const m of twofold) assert.match(boutRefusal(m.configuration), /has balance \w+ and \w+: name the one it runs/, m.change);
});

// G: the chooser is a Mind's largest setting; a search that never moves its kind leaves every fighter on one way of choosing and the frontier blind to the others.
test("the frontier search moves the Mind's chooser to each other kind offered, and moves a chooser's settings only where its kind takes them", () => {
  const moves = movesOf(WARRIOR);
  const kinds = moves.filter((m) => m.change.startsWith("chooser ")).map((m) => mindOf(m.configuration).chooser.kind).sort();
  assert.deepEqual(kinds, ["unsearched", "valued"], "the drills' ranked chooser is not offered");
  for (const m of moves.filter((one) => one.change.startsWith("chooser"))) assert.equal(boutRefusal(m.configuration), null, m.change);
  const valued = moves.find((m) => mindOf(m.configuration).chooser.kind === "valued");
  assert.deepEqual(mindOf(valued.configuration).chooser.objective, mindOf(WARRIOR).chooser.objective, "the settings both choosers take are kept");
  const unsearched = moves.find((m) => mindOf(m.configuration).chooser.kind === "unsearched").configuration;
  assert.match(describe(unsearched), /^Learned, no search|chooser unsearched/);
  assert.doesNotMatch(describe(unsearched), /leaf none|runs none/, "the tree's settings a chooser that searches nothing holds none of are no change of their own");
  assert.ok(!partsOf(unsearched).some((part) => part.startsWith("setting: chooser.leaf")), "nor a part of their own");
});

// Observed 2026-12-23: a fighter whose leaf is the state's value, given `ends`, played its base's 242 bouts again to the last digit.
test("the settings only the tail reads are moved only where the leaf is the tail", () => {
  const moved = (leaf) => movesOf({ ...WARRIOR, mind: { ...mindOf(WARRIOR), chooser: { kind: "tree", ...leaf ? { leaf } : {} } } })
    .map((m) => m.change.split(" ")[0]).filter((path) => path === "chooser.tail" || path === "chooser.ends");
  assert.deepEqual(moved(null), ["chooser.tail", "chooser.ends"]);
  assert.deepEqual(moved("state-value-by-when"), []);
});

// Observed 2026-12-23: a fighter who played as another stood on the frontier beside him and was the base of four of seven proposals, one of them a third fighter's double.
test("two fighters who play alike are one to the search: it proposes from one, and nothing that plays as either", async () => {
  const folder = mkdtempSync(join(tmpdir(), "hub-frontier-"));
  try {
    const having = (chooser) => ({ ...WARRIOR, mind: { ...mindOf(WARRIOR), chooser: { ...mindOf(WARRIOR).chooser, leaf: "state-value-by-when", ...chooser } } });
    const one = having({}), double = having({ ends: "landed" }), tail = having({ leaf: "tail", ends: "landed" });
    assert.equal(playsAs(double), playsAs(one));
    assert.notEqual(playsAs(tail), playsAs(having({ leaf: "tail" })), "the tail reads where its ends are priced");
    const facts = [], clock = clockOf(), low = { ...WARRIOR, mind: "noop" }, ids = [one, double].map(fighterId);
    for (const [c, compute, games] of [[low, 0.5, {}], [one, 2, { [fighterId(low)]: [20, 0, 2] }], [double, 1.9, { [fighterId(low)]: [18, 0, 4] }]]) {
      facts.push({ type: "tried", at: clock(), by: "test", fighter: fighterId(c), configuration: c, games },
        { type: "compute", at: clock(), fighter: fighterId(c), compute, method: COMPUTE_METHOD });
    }
    assert.deepEqual(frontierOf(facts).map((e) => e.fighter).filter((id) => ids.includes(id)).sort(), [...ids].sort(), "both stand on the frontier");
    const search = frontierSearch({ file: join(folder, "search.json"), facts: () => facts, plays: madeWorkflow(facts, clock), now: clock });
    assert.equal(search.start({ by: "test", body: "man", loadout: ["empty", "empty"], proposals: 12, seed: 3 }).status, 202);
    await search.settled();
    // The one change that parts them: `double` given the leaf that reads `ends` plays as nothing of `one`'s does.
    const alike = search.shown().tried.filter((entry) => !entry.change.startsWith("chooser.leaf"));
    assert.equal(new Set(alike.map((entry) => entry.from).filter((id) => ids.includes(id))).size, 1, "one of the two is proposed from");
    const played = new Map(facts.filter((e) => e.type === "tried").map((e) => [e.fighter, playsAs(e.configuration)]));
    assert.equal(new Set(played.values()).size, played.size - 1, "no other two play alike");
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

// H: Thompson sampling: a pick that played what is known to be bad, never tried what no fighter holds, or ignored compute would spend the bouts the part model saves.
test("a round of Thompson sampling plays what may be best: a part known bad never, one unknown often, a cheap one where compute is priced", () => {
  const values = [
    { part: "skill: bad", held: 10, worth: -300, worthError: 10, cost: 1, costError: 0.01 },
    { part: "skill: good", held: 10, worth: 50, worthError: 10, cost: 1, costError: 0.01 },
    { part: "skill: dear", held: 10, worth: 200, worthError: 10, cost: 4, costError: 0.01 },
  ];
  const candidates = [["skill: bad"], ["skill: good"], ["skill: dear"], ["skill: new"], ["body: man"]].map((parts) => ({ parts }));
  const known = new Set(["body: man", "skill: bad", "skill: good", "skill: dear"]);
  const counts = [0, 0, 0, 0, 0];
  for (let k = 0; k < 400; k++) counts[thompsonPick(candidates, values, known, randomStream(seedOf(1, `${k}`)))]++;
  assert.equal(counts[0], 0, "known bad");
  assert.ok(counts[3] > 40, `the unknown drawn widely: ${counts}`);
  assert.ok(counts[1] > 20 && counts[2] > 20, `good and dear each where the price of compute favours it: ${counts}`);
  assert.ok(counts[4] < counts[1], `a part every fighter holds is nothing: ${counts}`);
});
