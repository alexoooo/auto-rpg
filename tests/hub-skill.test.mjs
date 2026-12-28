import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { EventEmitter } from "node:events";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import "./harness/preload-data.mjs"; // the frontier names its fighters from the game's data, as the hub's server loads it
import { fighterId } from "../hub/fighter.mjs";
import { FIGHT_BOUTS, fightMatchups, fightReader, subjectsOf } from "../hub/fights.mjs";
import { watchLapses } from "../hub/lapses.mjs";
import { compareRises } from "../hub/rises.mjs";
import { nextOf, notWinning, orderRefusal, SAME_MOST, stagesOf, stopOf } from "../hub/recipe.mjs";
import { scheduler } from "../hub/schedule.mjs";
import { repository } from "../hub/code.mjs";
import { fielded } from "../hub/search.mjs";
import { HUB, skillWorkflow } from "../hub/skill.mjs";
import { addedRuns, firstRunsOf, landedOf, landedText, runsOf, runsText } from "../research/skills/fight-runs.mjs";
import { argumentOf, entrantsOf } from "../research/minds/entrants.mjs";
import { defaultLanes } from "../scripts/lanes.mjs";
import { MINDS } from "../src/app/catalog.ts";
import { characterNamed, modelCharacter, modelSpec } from "../src/core/bodies/models.ts";
import { pawsOf, withVariations } from "../src/core/bodies/spec/body.ts";
import { feetOf } from "../src/control/support.ts";
import { FeetReader } from "../src/evaluation/feet.ts";
import { FALL_CAP } from "../src/evaluation/fall.ts";
import { EVALUATIONS } from "../src/app/node/evaluation.ts";
import { CELL, COMPUTE_METHOD, FIGHT_HORIZON, mindOf } from "../src/app/hub/facts.ts";
import { frontierOf, ratingHistory, strongest } from "../src/app/hub/ratings.ts";
import { FIRST_RUNS, foretold, judge, saidOf, skillTasks } from "../src/app/hub/skill-task.ts";

// The turn by steps, the hands' balance and its rounds were played in fights, bouts or the Crypt with no task open, their moments never read.
// The walk's mend was refused the moments its own cause was counted in, its fights having to be read first. The turn by steps had won
// 58 of 100 bouts by kills, and was refused the Crypt because its strips looked like a crouched shuffle.
test("a variation that has not landed waits for the reading before the one asked, and a landed one does not", () => {
  const holding = (...skills) => ({ body: "man", physique: {}, attributes: {}, loadout: ["empty", "empty"], skills, mind: "option" });
  const rated = { type: "tried", at: "2026-01-01", by: "a", commit: "c", fighter: "f", configuration: holding("walk/square"), games: { g: [1, 0, 1] } };
  const own = characterNamed(modelCharacter("man")).skills, turn = holding("balance/thrown"), kinds = ["kept", "moments", "bouts", "crypt"];
  const said = (facts) => kinds.map((kind) => orderRefusal([rated, ...facts], [turn], kind));
  for (const kind of kinds) assert.equal(orderRefusal([rated], [holding(...own), holding("walk/square")], kind), null);
  // His quick stop was refused as never landed from the commit that gave him the next balance: he could not be played against his last self.
  for (const kind of kinds) assert.equal(orderRefusal([rated], [holding("balance/halting")], kind), null);
  assert.ok(said([]).every((why) => /no open task/.test(why)));
  const facts = [{ type: "skill-task", at: "2026-01-02", by: "a", task: "t", hub: HUB, body: "man", variation: "balance/thrown", cell: "balance", panel: ["f"] }];
  assert.deepEqual(said(facts).map((why) => why && /its drill measured and looked at comes before/.test(why)), [null, true, true, true]);
  facts.push({ type: "measured", at: "2026-01-03", task: "t", of: "baseline", commit: "c", code: "k", look: "l", trials: 1, passed: 1, down: 0, value: 1 },
    { type: "verdict", at: "2026-01-04", by: "b", task: "t", look: "l", looks: false, motion: false, note: "" });
  assert.deepEqual(said(facts).map((why) => why && /its moments of fights read comes before/.test(why)), [null, null, true, true]);
  facts.push({ type: "drilled", at: "2026-01-05", by: "a", fighter: "h", configuration: turn });
  assert.deepEqual(said(facts).map((why) => why && /whole bouts read comes before/.test(why)), [null, null, null, true]);
  facts.push({ type: "lapses", at: "2026-01-06", by: "a", fighter: "h", configurations: { h: turn } });
  assert.deepEqual(said(facts), [null, null, null, null]);
});

// The run's balance had its last change on its first day, was measured for a week and 18 machine hours more, and nothing asked whether to go on.
test("a task stops at a run of changes none better", () => {
  const facts = [{ type: "skill-task", at: "2026-01-02", by: "a", task: "t", hub: HUB, body: "man", variation: "run/balance", cell: "run", panel: ["f"] }];
  const state = () => skillTasks(facts).at(-1);
  const change = (k, judged) => facts.push({ type: "changed", at: `2026-01-03T00:${10 + k}`, by: "a", task: "t", commit: `c${k}`, note: `try ${k}` },
    { type: "judged", at: `2026-01-03T00:${10 + k}:30`, task: "t", commit: `c${k}`, ...judged });
  change(0, { kept: true, progress: "better" });
  for (let k = 1; k < SAME_MOST; k++) change(k, { kept: true, did: "same", progress: "same" });
  change(20, { kept: false, why: "the code moved past it" });
  assert.equal(stopOf(state()), null);
  change(21, { kept: true, did: "worse", progress: "same" });
  assert.deepEqual([stopOf(state()).why, stopOf(state()).tried.length], [`${SAME_MOST} changes in a row and none better`, SAME_MOST + 1]);
});

// Of 34 tasks closed before tasks had clocks, 16 were open over a day and one 17 days, and nothing had said how long any was to take.
test("a skill task opens with the hours it is to take, and once they are up the hub closes it, whoever holds it, its own work ended first", async () => {
  const root = mkdtempSync(join(tmpdir(), "hub-clock-")), git = (...args) => execFileSync("git", args, { cwd: root });
  try {
    git("init", "-q");
    mkdirSync(join(root, "research"));
    writeFileSync(join(root, "research/look.mjs"), "export default 1;\n");
    git("add", "-A");
    git("-c", "user.email=test@hub.invalid", "-c", "user.name=test", "commit", "--no-gpg-sign", "-qm", "start");
    let at = "2026-01-02T00:00:00.000Z";
    const jobs = [], child = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter(), kill() {} });
    const facts = [{ type: "skill-task", at, by: "a", task: "t", hub: HUB, body: "man", variation: "walk/staggered", cell: "walk", panel: ["f"], due: "2026-01-02T06:00:00.000Z" }];
    const hub = skillWorkflow({ root, facts: () => facts, record: (e) => facts.push(e), commitRecord() {}, run: (job) => jobs.push(job), now: () => at, exported: () => ({}), node: () => child });
    assert.match(hub.open({ by: "a", body: "man", variation: "run/balance", cell: "run" }).body.error, /^hours:/);
    hub.get("t");
    const measuring = jobs.shift()();
    hub.overdue();
    at = "2026-01-02T06:00:00.000Z";
    hub.overdue();
    assert.equal(facts.length, 1, "neither before its time nor under the hub's own work");
    child.emit("close", 1);
    await measuring.catch(() => {});
    hub.overdue();
    hub.overdue();
    assert.deepEqual(facts.filter(({ type }) => type === "closed").map(({ by, met, note }) => [by, met, note]), [["hub", false, "its time was up at 2026-01-02T06:00:00.000Z"]]);
    assert.match(hub.end("t", { by: "a" }, "reopened").body.error, /^hours:/);
    hub.end("t", { by: "a", hours: 2 }, "reopened");
    hub.overdue();
    assert.deepEqual([skillTasks(facts)[0].closed, skillTasks(facts)[0].task.due], [false, "2026-01-02T08:00:00.000Z"]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

// On a bench a recovery was already moving when the referee first read a fall.
// Each drill alone passed the pose on to its own clock, so only pairing showed the lost time.
test("paired rises charge the whole recovery from a shared pose, including time before physical takeover", () => {
  const start = { down: "riser", pose: "same", start: 1, shoves: 1 };
  const rise = (takeover, change = {}) => ({ takeover, fall: { ...start, takeover, ...change }, stood: true,
    verified: 2, attempts: [{ technique: "rise", end: "done" }] });
  const pair = (name, after) => ({ name, before: rise(1.5), after });
  const read = compareRises([pair("early", rise(1.25)), pair("failed", { ...rise(1.25), stood: false, status: "failed" }),
    pair("extra push", rise(1.5, { shoves: 2 })), pair("other pose", rise(1.5, { pose: "other" })),
    pair("other tick", rise(1.5, { start: 1.25 })), pair("not down", { takeover: null, fall: null })], { skill: "rise", hz: 120 });
  assert.deepEqual(read.falls, [["early", 2.5, 2.25], ["failed", 2.5, "failed"]]);
  assert.deepEqual(read.different.map(reason => reason.split(":")[0]), ["extra push", "other pose", "other tick", "not down"]);
  assert.equal(read.after.seconds, (2.25 + FALL_CAP) / 2);
  assert.equal(read.delta.mean, read.after.seconds - read.before.seconds);
  assert.equal(read.met, false);
});

// A recovery on furniture changed whether the bed shoved again. A single drill's
// score cannot tell that the two risers faced different disturbances.
test("a shared fall keeps the time before handoff and cannot erase a physical fall", () => {
  const rise = (seconds, change = {}) => ({ takeover: 4, stood: true, verified: seconds,
    attempts: [{ technique: "rise", end: "done" }],
    fall: { down: "riser", start: 2, takeover: 4, pose: "loaded", shoves: 3, neutral: true, ...change } });
  const pair = { name: "shared", before: rise(9), after: rise(7) };
  const options = { skill: "rise", hz: 120 };
  const shared = compareRises([pair], options);
  assert.deepEqual(shared.falls, [["shared", 11, 9]]);
  assert.equal(shared.met, true);
  const absent = { neutral: false, neutralMissing: true };
  const missed = compareRises([pair, { name: "lost", before: rise(9, absent), after: rise(7, absent) }], options);
  assert.deepEqual(missed.different, ["lost: the neutral setup missed a physical fall"]);
  assert.equal(missed.met, false);
});

// The low swing became a Warrior default. Its control then had no entrant name and the hub
// dropped the entire matchup before banking it, even though a direct Arena bout could play it.
test("a skill task banks the control without its character's default strike", () => {
  const skills = characterNamed(modelCharacter("man")).skills;
  const variation = "low-kick/swing";
  assert.ok(skills.includes(variation));
  const base = skills.filter(name => name !== variation);
  const warrior = { body: "man", physique: {}, attributes: {}, loadout: ["empty", "empty"], mind: "option-tuned" };
  const facts = [base, skills].map((held, fighter) => ({
    type: "tried", fighter: String(fighter), configuration: { ...warrior, skills: held }, games: {},
  }));
  const task = { body: "man", variation, panel: ["0", "1"] };
  const matchups = fightMatchups(facts, task);
  assert.equal(matchups.length, 1);
  const { tournament } = EVALUATIONS;
  const seats = matchups[0].entrants.map(id => tournament.subjects([id])[0]);
  assert.notEqual(seats[0].id, seats[1].id);
  const cases = tournament.protocols.measuring;
  const { recipe } = cases.world(seats.map(seat => seat.value), cases.conditions[0], cases.engine, seats);
  assert.deepEqual(recipe.skills, { left: base });
  const [{ holder }] = subjectsOf(facts, task);
  assert.deepEqual([...withVariations(recipe.skills.left, [variation])].sort(), holder.skills);
});

// The search came to rate fighters with Minds of their own, no preset. No entrant's name gave one, so
// the low kick's and the moving punch's panels left out every one, the strongest there were, and drew
// a reflex and two no-ops (2026-12-22). They hold both strikes, which a panel's fighter could not.
test("a skill is read on the strongest fighter, its Mind its own, against itself without the skill", () => {
  const skills = characterNamed(modelCharacter("man")).skills, own = { ...MINDS["option-tuned"].config, rethink: 0.15 };
  const warrior = { body: "man", physique: {}, attributes: {}, loadout: ["empty", "empty"], skills, mind: own };
  const at = new Date().toISOString(), second = { ...warrior, mind: { ...own, rethink: 0.2 } }, noop = { ...warrior, mind: "noop" };
  const tried = (configuration, games) => ({ type: "tried", at, by: "owner", commit: "", fighter: fighterId(configuration), configuration, games });
  const read = (configuration, compute) => ({ type: "compute", at, fighter: fighterId(configuration), compute, noop: 1, method: COMPUTE_METHOD });
  const [best, dearer, still] = [warrior, second, noop].map(fighterId);
  const facts = [tried(noop, {}), tried(second, { [still]: [9, 0, 1] }), tried(warrior, { [still]: [10, 0, 0], [dearer]: [8, 0, 2] }), read(noop, 1), read(warrior, 3), read(second, 4)];
  assert.deepEqual(frontierOf(facts).map((one) => one.fighter), [still, best], "the second is weaker and dearer than the best");
  const panel = strongest(facts, "man");
  assert.deepEqual(panel, [best, dearer], "a frontier too short for a panel is drawn from again without those drawn, and one that never attacks is on none");
  const task = { body: "man", variation: "straight-punch/moving", panel }, [{ id, base, holder, keep }] = subjectsOf(facts, task);
  assert.deepEqual([id, holder, keep], [best, warrior, ["straight-punch/head"]], "it holds the punch already: it is the holder as it is, and goes on holding the other punch without it");
  assert.deepEqual(base.skills, skills.filter((name) => name !== "straight-punch/moving"));
  const folder = mkdtempSync(join(tmpdir(), "hub-entrants-"));
  try {
    const [{ given, entrants }] = fightMatchups(facts, task), { tournament } = EVALUATIONS;
    const seats = entrantsOf(tournament, given.map((one) => argumentOf(one, folder))), cases = tournament.protocols.measuring;
    assert.deepEqual(seats.map((one) => one.id), entrants, "the scripts know each by the name the hub finds its bank by");
    assert.equal(new Set(entrants).size, 2);
    const { recipe } = cases.world(seats.map((seat) => seat.value), cases.conditions[0], cases.engine, seats);
    assert.deepEqual([recipe.minds, recipe.loadouts.left, [...recipe.skills.left].sort()], [{ left: own, right: second.mind }, { left: "empty", right: "empty" }, [...base.skills].sort()],
      "the bank plays its own Mind without the punch");
    assert.deepEqual([...withVariations(recipe.skills.left, ["straight-punch/moving", ...keep])].sort(), [...skills].sort(), "and its forks give the punch back beside the other");
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

/**
 * Trimming Git's status lost an unstaged change. Later, unrelated edits discarded hours of
 * completed measures. A merged change to the game then left the superseded low kick measure
 * running for two hours. Only a committed change to what it reads should stop a running child.
 */
test("the hub sees unstaged dependencies and stops a running measure only on a committed code change", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "hub-skill-"));
  const git = (...args) => execFileSync("git", args, { cwd: root });
  try {
    git("init", "-q");
    mkdirSync(join(root, "research"));
    writeFileSync(join(root, "research/look.mjs"), 'import "../skill.mjs";\n');
    const skill = join(root, "skill.mjs");
    writeFileSync(skill, "export default 1;\n");
    writeFileSync(join(root, "README"), "before");
    git("add", "-A");
    const commit = message => git("-c", "user.email=test@hub.invalid", "-c", "user.name=test", "commit", "-a", "--no-gpg-sign", "-qm", message);
    commit("start");
    const repo = repository(root, ["research/look.mjs"]);
    const committed = repo.codeKey();
    const jobs = [], facts = [{ type: "skill-task", at: new Date().toISOString(), task: "t", body: "man", variation: "walk/staggered", cell: "walk", panel: [], hub: HUB }];
    const child = new EventEmitter(), stop = t.mock.fn(() => child.emit("close", null));
    t.mock.timers.enable({ apis: ["setInterval"] });
    const hub = skillWorkflow({ root, facts: () => facts, record: e => facts.push(e), run: job => jobs.push(job),
      now: () => new Date().toISOString(), exported: () => ({}),
      node: () => Object.assign(child, { stdout: new EventEmitter(), stderr: new EventEmitter(), kill: stop }) });
    hub.get("t");
    const running = jobs.shift()();
    assert.equal(child.listenerCount("close"), 1, "the measure has a running child");
    writeFileSync(skill, "export default 2;\n");
    assert.deepEqual(repo.uncommitted(), ["skill.mjs"]);
    assert.notEqual(repo.worktreeKey(), committed);
    t.mock.timers.tick(10_000);
    assert.equal(stop.mock.callCount(), 0);
    writeFileSync(skill, "export default 1;\n");
    writeFileSync(join(root, "README"), "after");
    assert.deepEqual(repo.uncommitted(), []);
    assert.equal(repo.worktreeKey(), committed);
    commit("documentation");
    t.mock.timers.tick(10_000);
    assert.equal(stop.mock.callCount(), 0);
    writeFileSync(skill, "export default 2;\n");
    commit("game change");
    t.mock.timers.tick(10_000);
    assert.equal(stop.mock.callCount(), 1);
    await running;
    assert.equal(jobs.length, 1, "the new code is queued once");
    assert.equal(facts.length, 1, "the stopped measure wrote no result");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

/**
 * Two data versions no fighter read, committed on 2026-12-22, had the punch's and the kick's looks
 * played again as code that moved, the machine idle beside one for two minutes. An asset in place,
 * which every fighter reads, is still code.
 */
test("a data version added is no change of code, an asset in place changed is one", () => {
  const root = mkdtempSync(join(tmpdir(), "hub-code-")), list = "src/minds/catalog/data-versions.ts", place = "assets/minds/walk.json";
  const git = (...args) => execFileSync("git", args, { cwd: root });
  const write = (path, text) => { mkdirSync(join(root, path, ".."), { recursive: true }); writeFileSync(join(root, path), text); };
  const loads = (...paths) => paths.map((path) => `export const at${path.length} = () => new URL("../../../${path}", import.meta.url);\n`).join("");
  const commit = () => { git("add", "-A"); git("-c", "user.email=test@hub.invalid", "-c", "user.name=test", "commit", "--no-gpg-sign", "-qm", "a commit"); };
  try {
    git("init", "-q");
    write("research/look.mjs", `import "../${list}";\nimport "../src/minds/catalog/data.ts";\n`);
    write("src/minds/catalog/data.ts", loads(place));
    write(place, "1");
    write(list, loads());
    commit();
    const repo = repository(root, ["research/look.mjs"]), before = repo.codeKey(), added = "assets/minds/versions/0a1b2c3d/walk.json";
    write(added, "2");
    write(list, loads(added));
    assert.deepEqual(repo.uncommitted(), []);
    assert.equal(repo.worktreeKey(), before);
    commit();
    assert.equal(repo.codeKey(), before);
    write(place, "2");
    assert.deepEqual(repo.uncommitted(), [place]);
    assert.notEqual(repo.worktreeKey(), before);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

/**
 * The run's sprint settings could be read on its cell only from a patched tree, so a candidate
 * could not be committed with its default unchanged and then measured (2026-12-19). A probe that
 * sets them plays the look with them, on committed code alone, keeps its trials apart from the
 * code's own, names them wherever it is kept, and is asked again with them by a hub that resumes.
 */
test("a probe with settings plays the committed code's look with them and is never kept as the code's own", async () => {
  const root = mkdtempSync(join(tmpdir(), "hub-set-"));
  const git = (...args) => execFileSync("git", args, { cwd: root });
  try {
    git("init", "-q");
    mkdirSync(join(root, "research"));
    writeFileSync(join(root, "research/look.mjs"), 'import "../skill.mjs";\n');
    writeFileSync(join(root, "skill.mjs"), "export default 1;\n");
    writeFileSync(join(root, ".gitignore"), ".tmp/\n");
    git("add", "-A");
    git("-c", "user.email=test@hub.invalid", "-c", "user.name=test", "commit", "--no-gpg-sign", "-qm", "start");
    const code = repository(root, ["research/look.mjs"]).codeKey(), at = () => new Date().toISOString();
    const facts = [{ type: "skill-task", at: at(), task: "t", body: "man", variation: "walk/staggered", cell: "walk", panel: [], hub: HUB },
      { type: "measured", at: at(), task: "t", of: "baseline", commit: "start", code, look: null, trials: 12, passed: 0, down: 0, value: 1 }];
    // Its baseline's trials as its measure kept them, and a look that plays nothing: each trial worth one more than the baseline's.
    const trials = (value) => Object.fromEntries(Array.from({ length: 12 }, (_, k) => [`twin ${k}`, value])), own = join(root, `.tmp/hub/t/drill-${code}.json`);
    mkdirSync(join(root, ".tmp/hub/t"), { recursive: true });
    writeFileSync(own, JSON.stringify({ [CELL]: trials(1), acted: false }));
    const looks = [], said = [];
    const look = async (body, variation, cell, given) => { looks.push({ cell, ...given }); return { look: given.into, home: given.into, code: "look", count: { trials: 12, passed: 0, down: 0, value: 2 }, each: { [CELL]: trials(2) } }; };
    const started = () => { const jobs = []; return { jobs, hub: skillWorkflow({ root, facts: () => facts, record: (e) => facts.push(e), commitRecord: (message) => said.push(message), run: (job) => jobs.push(job), now: at, exported: () => ({}), look,
      wait: async () => { await jobs.shift()?.(); } }) }; };
    const first = started(), set = { "skill.tuning.stride.retracts": 0.5, "skill.tuning.accel": 4 }, asked = { by: "owner", to: CELL, set };
    for (const wrong of [{ ...asked, set: [] }, { ...asked, set: {} }, { ...asked, set: { "aim.height": 1 } }, { ...asked, set: { "skill.tuning.accel": null } }, { ...asked, set: { "skill.tuning.stride": 1, "skill.tuning.stride.retracts": 0.5 } },
      { ...asked, design: [["skill.tuning.accel", 2, 4]] }, { by: "owner", set }])
      assert.equal(first.hub.probe("t", wrong).status, 400, `refused: ${JSON.stringify(wrong)}`);
    writeFileSync(join(root, "skill.mjs"), "export default 2;\n");
    assert.match(first.hub.probe("t", asked).body.error, /^skill[.]mjs changed and not committed/, "settings are set on committed code alone");
    writeFileSync(join(root, "skill.mjs"), "export default 1;\n");
    assert.equal(first.hub.probe("t", asked).status, 200);
    assert.deepEqual(Object.values(JSON.parse(readFileSync(join(root, ".tmp/hub/probes.json"), "utf8"))).map((one) => one.set), [set], "the probe asked is kept with its settings");
    // The first hub stops with its probe not played; the next, asked to resume, plays it.
    const next = started();
    next.hub.resume();
    assert.equal(next.jobs.length, 1, "the fixture reached its case: the probe is asked again");
    await next.jobs.shift()();
    assert.deepEqual(looks.map((one) => [one.cell, one.tuning]), [["walk", { stride: { retracts: 0.5 }, accel: 4 }]], "its look is played with the settings in its skill's research tuning");
    const probed = facts.at(-1), kept = readdirSync(join(root, ".tmp/hub/t")).filter((name) => name.startsWith(`drill-${code}-set-`));
    assert.deepEqual({ type: probed.type, to: probed.to, code: probed.code, set: probed.set, drill: probed.drill }, { type: "probed", to: CELL, code, set, drill: [{ level: CELL, moved: 1, se: 0, trials: 12 }] });
    assert.equal(kept.length, 1, "its trials are kept as its settings'");
    assert.deepEqual(JSON.parse(readFileSync(join(root, ".tmp/hub/t", kept[0]), "utf8")), { [CELL]: trials(2), acted: false, set });
    assert.deepEqual(JSON.parse(readFileSync(own, "utf8")), { [CELL]: trials(1), acted: false }, "and the code's own are left as they were");
    assert.match(said.at(-1), /with skill[.]tuning[.]stride[.]retracts 0[.]5, skill[.]tuning[.]accel 4 set, 0\/12 passed/);
    // Asked in a list, it is played and answered the same.
    assert.equal(next.hub.probes("t", { by: "owner", probes: [{ to: CELL, set }] }).status, 202);
    for (let turn = 0; turn < 100 && !next.hub.probesListed().probes[0].answer; turn++) await new Promise((done) => setImmediate(done));
    const [listed] = next.hub.probesListed().probes;
    assert.deepEqual([listed.asked.set, looks.length, listed.answer?.said.startsWith("with skill.tuning.stride.retracts 0.5, skill.tuning.accel 4 set, ")], [set, 2, true]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

/**
 * One set of the run's cell told no falls apart, and its deciding tables were five sets made by
 * patching the start nudge by hand, two settings set side by side by reading their files
 * (2026-12-19). A probe at sets of draws plays each set, keeps each as its own beside the same set
 * of what it is set beside (its baseline's, played where none is kept; an earlier probe's where it
 * names one, a set that probe never played saying so), and says its drill's totals in its answer.
 */
test("a probe at sets of draws keeps each set beside the same set of its baseline's or of the probe it names, and says its totals", async () => {
  const root = mkdtempSync(join(tmpdir(), "hub-sets-"));
  const git = (...args) => execFileSync("git", args, { cwd: root });
  try {
    git("init", "-q");
    mkdirSync(join(root, "research"));
    writeFileSync(join(root, "research/look.mjs"), "export default 1;\n");
    writeFileSync(join(root, ".gitignore"), ".tmp/\n");
    git("add", "-A");
    git("-c", "user.email=test@hub.invalid", "-c", "user.name=test", "commit", "--no-gpg-sign", "-qm", "start");
    const code = repository(root, ["research/look.mjs"]).codeKey(), at = () => new Date().toISOString(), dir = join(root, ".tmp/hub/t");
    const facts = [{ type: "skill-task", at: at(), task: "t", body: "man", variation: "walk/staggered", cell: "walk", panel: [], hub: HUB },
      { type: "measured", at: at(), task: "t", of: "baseline", commit: "start", code, look: null, trials: 12, passed: 0, down: 0, value: 0 }];
    // A look that plays nothing: each trial worth its "accel" setting and its set of draws, played five times, one of the five down in its stop.
    const each = (value) => ({ [CELL]: Object.fromEntries(Array.from({ length: 12 }, (_, k) => [`twin ${k}`, value])), draws: 5,
      feet: Object.fromEntries(Array.from({ length: 12 }, (_, k) => [`twin ${k}`, { falls: 0.2, stopDown: 0.2, unreached: 0, start: 1.5, fallen: null }])) });
    const kept = (key) => JSON.parse(readFileSync(join(dir, `drill-${key}.json`), "utf8")), means = { falls: 0.2, stopDown: 0.2, unreached: 0, start: 1.5 };
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `drill-${code}.json`), JSON.stringify({ ...each(0), acted: false }));
    writeFileSync(join(dir, `drill-${code}-480hz.json`), JSON.stringify({ ...each(0), acted: false }));
    const looks = [];
    const look = async (body, variation, cell, given) => {
      const value = (given.tuning?.accel ?? 0) + given.drawSet;
      looks.push([given.tuning?.accel ?? null, given.drawSet]);
      return { look: given.into, home: given.into, code: "look", count: { trials: 12, passed: 0, down: 0, value }, each: each(value) };
    };
    const started = () => { const jobs = []; return { jobs, hub: skillWorkflow({ root, facts: () => facts, record: (e) => facts.push(e), commitRecord: () => {}, run: (job) => jobs.push(job), now: at, exported: () => ({}), look,
      wait: async () => { await jobs.shift()?.(); } }) }; };
    const first = started(), four = { "skill.tuning.accel": 4 }, asked = { by: "owner", to: CELL, set: four, sets: 3 };
    for (const wrong of [{ ...asked, sets: 1 }, { ...asked, sets: 11 }, { ...asked, sets: 2.5 }, { ...asked, sets: "3" }, { by: "owner", sets: 3 }, { ...asked, beside: "none" }, { ...asked, beside: 5 },
      { ...asked, beside: `${code}-480hz` }, { ...asked, beside: code, hz: 480 }, { by: "owner", beside: code }])
      assert.equal(first.hub.probe("t", wrong).status, 400, `refused: ${JSON.stringify(wrong)}`);
    assert.equal(first.hub.probe("t", asked).status, 200);
    // The first hub stops with its probe not played; the next, asked to resume, plays it at its sets.
    const next = started(), probed = async (body) => { assert.equal(next.hub.probe("t", { by: "owner", to: CELL, ...body }).status, 200); await next.jobs.shift()(); return facts.at(-1); };
    next.hub.resume();
    assert.equal(next.jobs.length, 1, "the fixture reached its case: the probe is asked again");
    await next.jobs.shift()();
    assert.deepEqual(looks, [[4, 0], [null, 1], [4, 1], [null, 2], [4, 2]], "each set is played, and its baseline's with none set where none was kept");
    const over = facts.at(-1), by = (trials, moved) => [{ level: CELL, moved, se: 0, trials }];
    assert.deepEqual([kept(over.kept).set, kept(`${over.kept}-draws-2`).set, kept(`${code}-draws-2`)[CELL]["twin 0"]], [four, four, 2], "each set is kept as its own, its baseline's beside it");
    assert.deepEqual({ sets: over.sets, drill: over.drill, bySet: over.bySet.map((one) => one.drill), trials: over.count.trials, value: over.count.value, totals: over.totals },
      { sets: 3, drill: by(36, 4), bySet: [by(12, 4), by(12, 4), by(12, 4)], trials: 36, value: 5, totals: { trials: 36, plays: 180, means, counts: { falls: 36, stopDown: 36, unreached: 0 } } });
    // Beside an earlier probe's kept trials: the sets that probe played are paired, and the one it never played says so.
    const one = await probed({ set: { "skill.tuning.accel": 1 } });
    assert.deepEqual([one.drill, one.totals.plays, one.kept === over.kept], [by(12, 1), 60, false]);
    assert.equal(next.hub.probes("t", { by: "owner", probes: [{ to: CELL, set: four, sets: 2, beside: one.kept }] }).status, 202);
    for (let turn = 0; turn < 100 && !next.hub.probesListed().probes[0].answer; turn++) await new Promise((done) => setImmediate(done));
    const beside = facts.at(-1), { answer } = next.hub.probesListed().probes[0];
    assert.deepEqual(looks.slice(6), [[4, 0], [4, 1]], "its baseline's is not played for it");
    assert.deepEqual({ beside: beside.beside, drill: beside.drill, bySet: beside.bySet.map((set) => [set.drill ?? null, set.unpaired ?? false]) }, { beside: one.kept, drill: by(12, 3), bySet: [[by(12, 3), false], [null, true]] });
    assert.deepEqual({ kept: answer.kept, totals: answer.totals }, { kept: over.kept, totals: { trials: 24, plays: 120, means, counts: { falls: 24, stopDown: 24, unreached: 0 } } });
    assert.ok(answer.said.includes(`over its 2 sets of draws, 0/24 passed`) && answer.said.includes(`; over its 120 plays, falls 24, stopDown 24; trial by trial against ${one.kept}, its cell +3 ± 0 at 12`)
      && answer.said.endsWith(`; set 1, 0/12 passed, 0 down, value 5; over its 60 plays, falls 12, stopDown 12; nothing kept of ${one.kept}'s there to set it beside`), answer.said);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

/** A repository for the list's tests: a look that reads `skill.mjs`, committed, with a task `t` whose baseline is that code; its facts, and a hub over it (`started`). */
function listFixture(prefix) {
  const root = mkdtempSync(join(tmpdir(), prefix)), git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" });
  const commit = (message) => git("-c", "user.email=test@hub.invalid", "-c", "user.name=test", "commit", "-a", "--no-gpg-sign", "-qm", message);
  git("init", "-q");
  mkdirSync(join(root, "research"));
  writeFileSync(join(root, "research/look.mjs"), 'import "../skill.mjs";\n');
  writeFileSync(join(root, "skill.mjs"), "export default 1;\n");
  writeFileSync(join(root, ".gitignore"), ".tmp/\n");
  git("add", "-A");
  commit("start");
  const code = repository(root, ["research/look.mjs"]).codeKey(), at = () => new Date().toISOString();
  const facts = [{ type: "skill-task", at: at(), task: "t", body: "man", variation: "walk/staggered", cell: "walk", panel: [], hub: HUB },
    { type: "measured", at: at(), task: "t", of: "baseline", commit: git("rev-parse", "HEAD").trim(), code, look: null, trials: 12, passed: 0, down: 0, value: 1 }];
  const each = { [CELL]: Object.fromEntries(Array.from({ length: 12 }, (_, k) => [`twin ${k}`, 1])) };
  // A hub whose jobs the test runs by hand (`jobs`), a probe waiting a turn of the event loop; its look plays nothing unless one is given.
  const started = (given = {}) => {
    const jobs = [], looks = [];
    const look = async (body, variation, cell, asked) => { looks.push(asked); return { look: asked.into, home: asked.into, code: "look", count: { trials: 12, passed: 0, down: 0, value: 1 }, each }; };
    const hub = skillWorkflow({ root, facts: () => facts, record: (e) => facts.push(e), commitRecord: () => {}, run: (job) => jobs.push(job), now: at, exported: () => ({}), look,
      wait: () => new Promise((done) => setImmediate(done)), ...given });
    return { hub, jobs, looks };
  };
  /** Turns of the event loop, each running the jobs queued, until `done()` or a hundred are spent. */
  const until = async ({ jobs }, done) => {
    for (let turn = 0; turn < 100 && !done(); turn++) { while (jobs.length) await jobs.shift()().catch(() => {}); await new Promise((next) => setImmediate(next)); }
  };
  return { root, git, commit, code, facts, started, until };
}

// A probe asked on a task's own route in an earlier session was asked again by a resume and played beside the frontier search: it showed in no list, and nothing withdrew it (2026-12-19).
test("a probe asked on its task's route shows in the probes' list and is withdrawn while it waits", async () => {
  const fixture = listFixture("hub-withdraw-");
  try {
    const queued = [];
    const { hub } = fixture.started({ run: (job) => { const one = { job }; queued.push(one); return () => { queued.splice(queued.indexOf(one), 1); return true; }; } });
    const asked = hub.probe("t", { by: "owner", to: CELL });
    assert.equal(asked.status, 200, JSON.stringify(asked.body));
    assert.deepEqual(hub.probesListed().asked.map((one) => [one.task, one.by, one.state]), [["t", "owner", "waiting"]]);
    assert.equal(hub.withdraw("t", { by: "" }).status, 400);
    const withdrawn = hub.withdraw("t", { by: "owner" });
    assert.deepEqual([withdrawn.status, withdrawn.body.withdrawn.length, withdrawn.body.playing, queued.length], [200, 1, [], 0]);
    assert.deepEqual(hub.probesListed().asked, []);
    assert.deepEqual(JSON.parse(readFileSync(join(fixture.root, ".tmp/hub/probes.json"), "utf8")), {}, "a resume asks it no more");
  } finally { rmSync(fixture.root, { recursive: true, force: true }); }
});

// Six probes asked and the hub then resumed: the withdraw after it found none of the five waiting, and the one playing was queued to play again (2026-12-23).
test("a resume leaves the probes waiting and playing as they are, still withdrawn by name", async () => {
  const fixture = listFixture("hub-withdraw-resumed-");
  let end;
  try {
    const queued = [];
    const { hub } = fixture.started({ look: () => new Promise((_, stop) => { end = () => stop(new Error("ended")); }),
      run: (job) => { queued.push(job); return () => { queued.splice(queued.indexOf(job), 1); return true; }; } });
    for (const sets of [2, 3]) assert.equal(hub.probe("t", { by: "owner", to: CELL, sets }).status, 200);
    const playing = queued.shift()().catch(() => {});
    for (let turn = 0; turn < 100 && !end; turn++) await new Promise((next) => setImmediate(next));
    assert.ok(end, "the first plays");
    hub.resume();
    assert.deepEqual([queued.length, hub.probesListed().asked.map((one) => [one.asked.sets, one.state])], [1, [[2, "playing"], [3, "waiting"]]]);
    const { withdrawn, playing: left } = hub.withdraw("t", { by: "owner" }).body;
    assert.deepEqual([withdrawn.length, left.length, queued.length], [1, 1, 0]);
    end();
    await playing;
  } finally { rmSync(fixture.root, { recursive: true, force: true }); }
});

// The owner's word to draw the moving punch's panel again was refused while its measure waited its turn: it would have played an hour against two fighters that hardly fight (2026-12-23).
test("a task's panel is drawn again while its measure waits, and no second one is asked", async () => {
  const fixture = listFixture("hub-redraw-");
  try {
    const { hub, jobs } = fixture.started();
    writeFileSync(join(fixture.root, "skill.mjs"), "export default 2;\n");
    fixture.commit("the skill's code moves past its baseline");
    // Of itself the code moved asks nothing: 237 such measures took 51 machine hours, and 201 told nothing.
    assert.deepEqual([hub.get("t").body.step, jobs.length], ["change", 0]);
    assert.deepEqual([hub.measure("t", { by: "owner" }).body.step, jobs.length], ["measure", 1], "the fixture reached its case: its measure waits");
    const warrior = fielded("man", ["empty", "empty"]), mind = mindOf(warrior);
    for (const [k, aggression] of [1, 2].entries()) fixture.facts.push({ type: "tried", at: new Date().toISOString(), fighter: `f${k}`, games: k ? { f0: [6, 0, 4] } : {},
      configuration: { ...warrior, mind: { ...mind, chooser: { ...mind.chooser, objective: { ...mind.chooser.objective, aggression } } } } },
      { type: "compute", at: new Date().toISOString(), fighter: `f${k}`, compute: 2 - k / 2, method: COMPUTE_METHOD });
    const drawn = hub.redraw("t", { by: "owner" });
    assert.equal(drawn.status, 200, JSON.stringify(drawn.body));
    assert.deepEqual([fixture.facts.findLast((e) => e.type === "panel").panel.toSorted(), jobs.length], [["f0", "f1"], 1]);
  } finally { rmSync(fixture.root, { recursive: true, force: true }); }
});

// The front kick's task, opened by a hub no one runs now, stood open for two weeks after its skill left the game: only that hub could close it (2026-12-23).
test("a task another hub opened is closed here, and opened again only there", () => {
  const fixture = listFixture("hub-close-");
  try {
    fixture.facts[0].hub = "another";
    const { hub, jobs } = fixture.started();
    const closed = hub.end("t", { by: "guide", note: "its skill is gone" }, "closed");
    assert.deepEqual([closed.status, closed.body.step, fixture.facts.at(-1).met], [200, "closed", false], JSON.stringify(closed.body));
    assert.deepEqual([hub.end("t", { by: "guide" }, "reopened").status, jobs.length], [409, 0]);
  } finally { rmSync(fixture.root, { recursive: true, force: true }); }
});

// A withdraw found none of a worker's five probes posted as a list: they stood before the plays its work waited on, and nothing took them off (2026-12-22).
test("a listed probe is withdrawn while it waits, asked of the queue or not yet, and never plays", async () => {
  const fixture = listFixture("hub-withdraw-list-");
  try {
    const queued = [], file = () => JSON.parse(readFileSync(join(fixture.root, ".tmp/hub/probe-list.json"), "utf8"));
    const { hub, looks } = fixture.started({ run: (job) => { queued.push(job); return () => { queued.splice(queued.indexOf(job), 1); return true; }; } });
    assert.equal(hub.probes("t", { by: "owner", probes: [{ to: CELL, sets: 2 }, { to: CELL, sets: 3 }] }).status, 202);
    for (let turn = 0; turn < 100 && !queued.length; turn++) await new Promise((next) => setImmediate(next));
    assert.deepEqual([queued.length, file().map((one) => Boolean(one.at))], [1, [true, false]], "the fixture reached its case: one is asked of the queue, one is not yet");
    const withdrawn = hub.withdraw("t", { by: "owner" });
    assert.deepEqual([withdrawn.status, withdrawn.body.withdrawn.length, withdrawn.body.playing, queued.length], [200, 2, [], 0]);
    for (let turn = 0; turn < 20; turn++) await new Promise((next) => setImmediate(next));
    assert.deepEqual([queued.length, looks], [0, []], "neither is asked after it");
    assert.deepEqual(file().map((one) => one.answer), [{ refused: "withdrawn by owner" }, { refused: "withdrawn by owner" }], "each says who withdrew it, and a resume asks it no more");
  } finally { rmSync(fixture.root, { recursive: true, force: true }); }
});

/**
 * A worker's list of probes could not be held while the owner's run took the machine: it was stopped
 * by stopping the hub, which dropped the probe in play (2026-12-19). Paused, the probe in play ends
 * and is answered, the next waits and says why, a hub started again keeps the pause, and the list
 * plays on only when asked by name.
 */
test("a paused list of probes ends the probe in play, holds the next across a restart, and plays on when asked", async () => {
  const fixture = listFixture("hub-pause-");
  try {
    // The list is paused as its first probe's look plays.
    const pausing = fixture.started({ look: async (body, variation, cell, asked) => { assert.equal(pausing.hub.pauseList("owner").status, 200); return { look: asked.into, home: asked.into, code: "look", count: { trials: 12, passed: 0, down: 0, value: 1 }, each: null }; } });
    assert.equal(pausing.hub.pauseList("").status, 400);
    assert.equal(pausing.hub.resumeList("owner").status, 409, "a list that plays is not played on");
    assert.equal(pausing.hub.probes("t", { by: "owner", probes: [{ to: CELL }, { to: CELL, hz: 480 }] }).status, 202);
    await fixture.until(pausing, () => pausing.hub.probesListed().probes[0].answer);
    await fixture.until(pausing, () => false);
    const held = pausing.hub.probesListed();
    assert.equal(held.paused.by, "owner");
    assert.ok(held.probes[0].answer?.said, "the probe in play ended and is answered");
    assert.deepEqual([held.probes[1].answer, held.probes[1].state], [undefined, "waiting"]);
    assert.match(held.probes[1].why, /^the list is paused by owner since /);
    assert.equal(pausing.hub.pauseList("owner").status, 409);
    // The hub is started again and asked to go on: the list stays paused until it is played on by name.
    const next = fixture.started();
    next.hub.resume();
    await fixture.until(next, () => false);
    assert.deepEqual([next.hub.probesListed().paused.by, next.looks.length, next.hub.probesListed().probes[1].state], ["owner", 0, "waiting"]);
    assert.equal(next.hub.resumeList("owner").status, 200);
    await fixture.until(next, () => next.hub.probesListed().probes[1].answer);
    assert.deepEqual([next.hub.probesListed().paused, next.looks.map((one) => one.hz), !!next.hub.probesListed().probes[1].answer?.said], [null, [480], true]);
  } finally {
    rmSync(fixture.root, { recursive: true, force: true });
  }
});

/**
 * A hub started again held every listed probe for hours: the task stood at "measure", the measure
 * was refused for a file changed and not committed, and GET /probes showed each probe asked and
 * nothing more (2026-12-19). Each probe not answered says where it stands and why; a probe of a
 * worktree to its cell, which reads nothing of main's HEAD, is played beside the refused measure;
 * and the task says what it is measuring and since when.
 */
test("a listed probe says why it waits, the refused measure's files among it, and a worktree's probe does not wait on the measure", async () => {
  const fixture = listFixture("hub-waits-"), { root, git } = fixture, beside = `${root}-tree`;
  try {
    git("worktree", "add", "-q", "--detach", beside, "HEAD");
    const [tree] = repository(root, []).worktrees();
    // Main's code moves past the task's baseline, it is asked to be measured on it, and a file its look reads is changed and not committed: its measure is refused.
    writeFileSync(join(root, "skill.mjs"), "export default 2;\n");
    fixture.commit("a change");
    writeFileSync(join(root, "skill.mjs"), "export default 3;\n");
    // Its measure's look waits until the test lets it end (`release`).
    let release, measuring = false;
    const gate = new Promise((done) => { release = done; });
    const { hub, jobs, looks } = fixture.started({ look: async (body, variation, cell, asked) => {
      looks.push(asked);
      if (asked.into.includes("measure-")) { measuring = true; await gate; }
      return { look: asked.into, home: asked.into, code: "look", count: { trials: 12, passed: 0, down: 0, value: 1 }, each: null };
    } });
    const run = { jobs }, probes = () => hub.probesListed().probes;
    assert.equal(hub.measure("t", { by: "owner" }).status, 200);
    assert.equal(hub.probes("t", { by: "worker", probes: [{ to: CELL, tree }, { to: CELL }, { to: CELL, hz: 480 }] }).status, 202);
    assert.deepEqual([probes()[0].state, probes()[0].why], ["waiting", "it is asked, and waits its turn among the hub's probes"]);
    await fixture.until(run, () => probes()[0].answer);
    assert.deepEqual([looks.map((one) => one.tree), !!probes()[0].answer.said], [[tree], true], "the worktree's probe is played while the task stands at measure");
    await fixture.until(run, () => hub.get("t").body.error);
    assert.match(hub.get("t").body.error, /^not measured: skill[.]mjs changed and not committed/, "the fixture reached its case: the measure is refused");
    assert.equal(probes()[1].state, "waiting");
    assert.match(probes()[1].why, /^its task stands at "measure".*it is refused, not measured: skill[.]mjs changed and not committed/);
    assert.match(probes()[2].why, /^the list plays one probe at a time, and 1 asked before it is not answered; the first of them, t's, waits: its task stands at "measure".*not measured: skill[.]mjs changed and not committed/);
    // The change undone, the measure plays: the probe and the task say what is measured and since when.
    writeFileSync(join(root, "skill.mjs"), "export default 2;\n");
    let measure = null;
    for (let turn = 0; turn < 100 && !measure; turn++) { measure = jobs.shift()?.() ?? null; await new Promise((next) => setImmediate(next)); }
    assert.ok(measuring, "the fixture reached its case: the measure's look is playing");
    assert.match(probes()[1].why, /^its task is being measured, its look since /);
    assert.match(hub.get("t").body.measuringSaid, new RegExp(`^the hub is measuring ${git("rev-parse", "HEAD").trim().slice(0, 9)}, its look, since `));
    release();
    await measure;
    await fixture.until(run, () => probes()[2].answer);
    assert.deepEqual([probes().map((one) => !!one.answer?.said), probes().map((one) => one.state), hub.get("t").body.measuringSaid], [[true, true, true], [undefined, undefined, undefined], null]);
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(beside, { recursive: true, force: true });
  }
});

/**
 * A detached copy with a patch applied was probed as a tree for a week, and days of work stayed off
 * main, nothing of it committed (2026-12-19). A tree plays a commit of main's, unchanged: a clean
 * worktree at one is taken, one with a tracked file changed is refused, and so is one standing on
 * a commit made in it.
 */
test("a probe's tree is a worktree standing unchanged on a commit of main's", async () => {
  const fixture = listFixture("hub-tree-"), { root, git } = fixture, beside = `${root}-tree`;
  try {
    git("worktree", "add", "-q", "--detach", beside, "HEAD");
    const [tree] = repository(root, []).worktrees(), { hub, jobs, looks } = fixture.started(), asked = { by: "owner", to: CELL, tree };
    // Main moves on: the worktree stands on a commit before its HEAD.
    writeFileSync(join(root, "README"), "after");
    git("add", "README");
    fixture.commit("documentation");
    assert.equal(hub.probe("t", asked).status, 200, "a clean worktree at a commit of main's is taken");
    writeFileSync(join(beside, "skill.mjs"), "export default 2;\n");
    const changed = hub.probe("t", { ...asked, hz: 480 });
    assert.deepEqual([changed.status, /^skill[.]mjs changed and not committed in .*: a tree plays a commit of main's, unchanged: commit the change on main as a setting/.test(changed.body.error)], [400, true], changed.body.error);
    // The probe asked while it was clean is not played on it changed.
    await jobs.shift()();
    assert.deepEqual([looks.length, /^skill[.]mjs changed and not committed in /.test(fixture.facts.at(-1).failed)], [0, true]);
    execFileSync("git", ["-c", "user.email=test@hub.invalid", "-c", "user.name=test", "commit", "-a", "--no-gpg-sign", "-qm", "a trial"], { cwd: beside });
    const off = hub.probe("t", { ...asked, hz: 480 });
    assert.deepEqual([off.status, /stands on [0-9a-f]{9}, which is no commit of main's: a tree plays a commit of main's, unchanged/.test(off.body.error)], [400, true], off.body.error);
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(beside, { recursive: true, force: true });
  }
});

/**
 * A traced drill was asked on a worktree of a commit from before a trace was kept in a file: it
 * played its ten minutes of moments and was recorded undrilled (2026-12-24). It is refused as it is asked.
 */
test("a traced drill's tree is refused where its code keeps no trace in columns", () => {
  const { root, git, commit } = listFixture("hub-traced-"), beside = `${root}-tree`, drills = join(root, "hub/moments.mjs");
  try {
    mkdirSync(join(root, "hub"));
    writeFileSync(drills, "export default 1;\n");
    git("add", "hub");
    commit("a drill that prints its trace");
    git("worktree", "add", "-q", "--detach", beside, "HEAD");
    writeFileSync(drills, "export const traceColumns = 1;\n");
    commit("a drill that keeps its trace in columns");
    const repo = repository(root, []);
    assert.equal(repo.treeRefusal(beside), null, "a drill with no trace plays on it");
    assert.match(repo.treeRefusal(beside, true), /keeps no trace in columns: move it to a newer commit of main's$/);
    git("-C", beside, "checkout", "-q", "--detach", git("rev-parse", "HEAD").trim());
    assert.equal(repo.treeRefusal(beside, true), null);
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(beside, { recursive: true, force: true });
  }
});

/**
 * One draw of the run's five fell in a trial, its kept drill held the mean of the five (falls
 * 0.2), and its trace was of the trial's first draw, which stood (2026-12-19). A look's draws are
 * kept draw by draw, the probe's totals name each trial that went down with the draws it went
 * down in, and a trace that names a draw of a trial reaches the look with it.
 */
test("a probe names the draws its trials went down in, and its trace names the draw it reads", async () => {
  const fixture = listFixture("hub-draws-"), { root } = fixture;
  try {
    // A look that plays nothing, as the look script keeps one: twelve trials of five draws, the fourth trial down in its draw 3, in its stop.
    const names = Array.from({ length: 12 }, (_, k) => `twin ${k}`), fell = (name) => name === "twin 3", traces = [];
    const kept = { trials: 60, passed: 0, down: 1, draws: 5, better: "higher", strips: [], rungs: { twin: { trials: 60, value: 1, each: Object.fromEntries(names.map((name) => [name, 1])),
      feet: Object.fromEntries(names.map((name) => [name, { falls: fell(name) ? 0.2 : 0, stopDown: fell(name) ? 0.2 : 0, unreached: 0 }])),
      byDraw: Object.fromEntries(names.map((name) => [name, { downDraws: fell(name) ? [3] : [], falls: [0, 0, 0, fell(name) ? 1 : 0, 0], stopDown: [0, 0, 0, fell(name) ? 1 : 0, 0], unreached: [0, 0, 0, 0, 0] }])) } } };
    const node = (args) => {
      const child = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter(), pid: 1 }), flag = (name) => args[args.indexOf(name) + 1];
      if (args.includes("--trace")) traces.push(JSON.parse(readFileSync(flag("--trace"), "utf8")));
      mkdirSync(flag("--dir"), { recursive: true });
      writeFileSync(join(flag("--dir"), "look.json"), JSON.stringify(kept));
      setImmediate(() => child.emit("close", 0));
      return child;
    };
    const { hub, jobs } = fixture.started({ look: null, node }), trace = { trials: ["twin 3", "twin 4"], paths: ["world.time"], draws: { "twin 3": 3 } }, asked = { by: "owner", to: CELL, trace };
    for (const draws of [{ "twin 5": 0 }, { "twin 3": -1 }, { "twin 3": 1.5 }, { "twin 3": "3" }, [3], null])
      assert.equal(hub.probe("t", { ...asked, trace: { ...trace, draws } }).status, 400, `refused: ${JSON.stringify(draws)}`);
    assert.equal(hub.probe("t", asked).status, 200);
    await jobs.shift()();
    const probed = fixture.facts.at(-1), drill = JSON.parse(readFileSync(join(root, `.tmp/hub/t/drill-${probed.kept}.json`), "utf8"));
    assert.deepEqual(traces, [trace], "the look is given the draw to trace");
    assert.deepEqual([probed.totals.counts, probed.totals.downs], [{ falls: 1, stopDown: 1, unreached: 0 }, { "twin twin 3": [3] }]);
    assert.deepEqual(drill.byDraw["twin twin 3"], { downDraws: [3], falls: [0, 0, 0, 1, 0], stopDown: [0, 0, 0, 1, 0], unreached: [0, 0, 0, 0, 0] });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

/**
 * Windows refused to start `git rev-parse HEAD^{tree}` under the hub (exit 3221225794): the call
 * threw in the list's loop, the loop ended, and every probe asked after it stayed asked for good
 * with nothing at GET /probes to say so (2026-12-18). A git child that never starts is its probe's
 * answer in words, and the next probe is played.
 */
test("a git child that fails to start answers its listed probe, and the next is played", async () => {
  const fixture = listFixture("hub-unstarted-"), path = process.env.PATH;
  try {
    const run = fixture.started(), { hub } = run;
    // No git on the path as the first probe is asked: its child never starts.
    process.env.PATH = "";
    try { assert.equal(hub.probes("t", { by: "owner", probes: [{ to: CELL }, { to: CELL, hz: 480 }] }).status, 202); } finally { process.env.PATH = path; }
    await fixture.until(run, () => hub.probesListed().probes[1].answer);
    const [lost, next] = hub.probesListed().probes;
    assert.match(lost.answer.failed, /^git .* failed to start: ENOENT$/);
    assert.deepEqual([!!next.answer?.said, run.looks.map((one) => one.hz)], [true, [480]]);
  } finally {
    process.env.PATH = path;
    rmSync(fixture.root, { recursive: true, force: true });
  }
});

/**
 * The hub compared a measurement commit with its change's commit. A kept change then
 * disappeared from the next comparison. Replay the actual event order with distinct commits.
 */
test("each kept measurement becomes the next change's baseline", () => {
  const task = "t";
  const events = [
    { type: "skill-task", panel: ["foe"] },
    { type: "measured", of: "baseline", code: "a", commit: "start" },
    { type: "changed", commit: "edit" },
    { type: "measured", of: "change", code: "b", commit: "reading" },
    { type: "judged", kept: true, commit: "edit", did: "better" },
    { type: "changed", commit: "next" },
  ].map((event, i) => ({ ...event, task, at: new Date(i).toISOString() }));
  const [state] = skillTasks(events);
  assert.deepEqual(state.baseline, events[3]);
  assert.deepEqual(state.pending, events[5]);
  assert.deepEqual(state.changes, [{ before: events[1], after: events[3] }]);
});

// The head punch's aim at the face read +0.0061 ± 0.0021 over its fights' first runs and +0.0022 ± 0.0041 in its fights, and was said worse for its cell's 22 of 32 passed where 30 had (2026-12-07): a change is judged on its fights and, where they do not tell, on their first runs, never on its drill's counts, which told none of its 31 changes the way its fights then did.
test("a change is judged on its fights, then on their first runs, and never on its drill's counts", () => {
  const stood = { trials: 32, passed: 30, down: 0, value: 0.1275 }, aimed = { trials: 32, passed: 22, down: 0, value: 0.121 };
  const untold = { mean: 0.0022, se: 0.0041 }, ran = (moved) => ({ level: FIRST_RUNS, moved, se: 0.0021, trials: 2650 });
  assert.deepEqual([judge(stood, aimed, { against: untold, first: ran(0.0061) }), judge(aimed, stood, { against: untold, first: ran(-0.0061) }), judge(stood, aimed, { against: untold, first: ran(0.003) }),
    judge(stood, aimed, { against: { mean: -0.01, se: 0.0041 }, first: ran(0.0061) }), judge(stood, aimed), judge(aimed, stood)],
    ["better", "worse", "same", "worse", "same", "same"], "where its fights do not tell, their own first runs do; where neither tells, it is not told apart; its fights first where they tell; and its cell's counts say nothing either way");
});

// The head punch's drill was read at every change for days, and nothing said whether it went the way its fights then did: a change was tried on readings no one had held to the fights.
test("each cheaper reading of a change is held to what its fights said of it", () => {
  const fights = (mean, se) => ({ fights: { against: { states: 966, mean, se } } });
  const stood = { trials: 32, passed: 28, down: 0, value: 0.1275 }, chambered = { trials: 32, passed: 29, down: 0, value: 0.121 };
  const said = saidOf(stood, { ...chambered, ...fights(-0.0031, 0.0013) });
  assert.deepEqual(said, [{ level: "its cell", moved: 0.0313, se: 0.0779 }, { level: "its fights", moved: -0.0031, se: 0.0013 }],
    "its cell, a share's move and the error of two shares of 32 trials (one trial more of 32 tells nothing), then its fights against its baseline's, state by state");
  // A change its fights told and their first runs did not; one the first runs told as its fights did; one they told the other way; one they told alone; one not read in fights.
  const ran = (moved) => ({ drill: [{ level: FIRST_RUNS, moved, se: 0.003, trials: 1023 }] });
  const changes = [saidOf(stood, { ...chambered, ...ran(0.001), ...fights(-0.0031, 0.0013) }), saidOf(stood, { ...chambered, ...ran(0.0076), ...fights(0.012, 0.003) }), saidOf(stood, { ...chambered, ...ran(-0.0076), ...fights(0.012, 0.003) }),
    saidOf(stood, { ...chambered, ...ran(0.0076), ...fights(0.001, 0.003) }), saidOf(stood, { ...chambered, ...ran(0.0076) })];
  assert.deepEqual(changes[1].map((one) => one.level), ["its cell", FIRST_RUNS, "its fights"], "each reading of a change, the cheapest first, its fights last");
  assert.deepEqual(foretold(changes), [{ level: "its cell", read: 4, agreed: 0, opposed: 0, missed: 3, alone: 0 }, { level: FIRST_RUNS, read: 4, agreed: 1, opposed: 1, missed: 1, alone: 1 }],
    "over the changes read on it and in fights, one not read in fights counting for nothing; a cell passed nearly whole tells nothing where its fights tell");
  const trained = { trials: 32, passed: 20, down: 0, value: 0.2 };
  assert.deepEqual(saidOf({ ...stood, actor: trained }, { ...stood, actor: stood }), saidOf(trained, stood), "a skill that runs a learned actor is read as it fights, with its actor");
  assert.deepEqual(saidOf(stood, { trials: 0, passed: 0, down: 0, value: null }), [], "a look that did not play says nothing");
  const byTrial = { level: "its cell", moved: 0.012, se: 0.004, trials: 32 };
  assert.deepEqual(saidOf(stood, { ...chambered, drill: [byTrial] }), [byTrial], "its cell read trial by trial by the hub is read so, in place of its share's move: 29 of 32 against 28 tells nothing, the same trials side by side do");
  // The record's facts of before hold the rungs a look then climbed past its cell, in its counts and its drill.
  const climbed = { ladder: [{ rung: "moving", trials: 36, passed: 28, down: 0, value: 0 }] }, moving = { level: "moving", moved: 0.2, se: 0.01, trials: 36 };
  assert.deepEqual(saidOf({ ...stood, ...climbed }, { ...chambered, ...climbed, drill: [moving], ...fights(-0.0031, 0.0013) }), said, "and such a fact is read by its cell and its fights, as one that holds none");
});

// Its trial and its install runs cost hours of bouts: a skill gets them only once its fights show it helps.
test("a skill is trialled and installed only once its fights show it helps", () => {
  assert.match(notWinning({ read: 142, gap: 0.0057, se: 0.0079 }), /does not fight better yet/, "the head punch's reading, +0.006 ± 0.008: no");
  assert.equal(notWinning({ read: 240, gap: 0.0262, se: 0.0081 }), null, "a gap above twice its error: yes");
  assert.match(notWinning({ failed: "the skill was on offer at none of the states forked" }), /not read/, "a reading that failed: no");
  // The head punch's fingerprint, a run that prices it, was run with its trial not run yet (2026-12-07): its next said "run its trial", the agent's turn, a wait on it was answered at once, and another run could be posted over it.
  const stage = (name, phase, state) => ({ name, phase, state }), winning = { read: 240, gap: 0.0262, se: 0.0081 };
  assert.deepEqual(["now", "queued", "ahead"].map((state) => nextOf("t", "change", [stage("trial", "trial", "next"), stage("tune", "tune", "next"), stage("fingerprint", "install", state)], { holder: { by: "hub" }, fights: winning })).map((next) => [next.who, /its (\w+)/.exec(next.say)[1]]),
    [["hub", "fingerprint"], ["hub", "fingerprint"], ["you", "trial"]], "a run running or asked for is the hub's turn, whichever run is the first not done");  // Strides' trial crashed (exit 1) two days before its fights read worse: its next said run it again, and the run was refused for those fights.
  const losing = { read: 960, gap: -0.0106, se: 0.0025 }, crashed = { type: "ran", run: "trial", at: "t", failed: "exit 1" };
  const trialOf = (winning) => stagesOf({ task: { variation: "v" }, facts: [{ type: "verdict", at: "t" }, crashed] }, "change", "c", { winning }).find((one) => one.name === "trial").state;
  assert.deepEqual([trialOf(true), trialOf(false)], ["failed", "ahead"], "a trial that read nothing is run again only where a trial not yet run could be");
  assert.match(nextOf("t", "change", [stage("trial", "trial", "ahead")], { holder: { by: "w" }, fights: losing, trade: 0.05 }).say, /it fights worse/, "and its next is the change its fights ask for");
});

// The head punch's first task rated the fighters its finishes gave the punch to, ten of them, four the highest-rated (the record, 2026-12-05): the task opened after it was to be judged against fighters throwing the punch it was to develop.
// The low kick's panel twice drew a fighter with retired skills. Its Mind still existed and its
// rating still put it on the frontier, but it could neither enter the bank nor play a bout.
test("a holder is rated once its task closes done and a panel draws only playable fighters", () => {
  const at = new Date().toISOString(), warrior = { body: "man", physique: {}, attributes: {}, loadout: ["empty", "empty"], mind: "option-tuned" };
  const tried = (fighter, skills, games) => ({ type: "tried", at, by: "owner", commit: "", fighter, configuration: { ...warrior, skills }, games });
  const read = (fighter, compute) => ({ type: "compute", at, fighter, compute, noop: 1, method: COMPUTE_METHOD });
  // A variation the man's own character does not hold: one it holds is what the game fields, rated as it stands (`developing`).
  const base = characterNamed(modelCharacter("man")).skills, skills = [...base, "run/sprint"];
  const plays = [tried("foe", base, {}), tried("plain", base, { foe: [8, 0, 2] }),
    tried("holder", skills, { foe: [9, 0, 1], plain: [9, 0, 1] }), read("foe", 1), read("plain", 2), read("holder", 3)];
  const opened = { type: "skill-task", at, by: "agent", task: "t", hub: "hub", body: "man", variation: "run/sprint", cell: "run", panel: ["plain", "foe"] };
  const closed = (met) => ({ type: "closed", at, by: "agent", task: "t", met });
  assert.deepEqual(strongest(plays, "man"), ["holder", "plain", "foe"], "no task on its skill: a fighter like any other");
  assert.deepEqual(strongest([...plays, opened], "man"), ["plain", "foe"], "its skill's task open: it is the task's reading, on no panel");
  assert.deepEqual(strongest([...plays, opened, closed(false)], "man"), ["plain", "foe"], "closed not met: its skill does not work, and it is still none");
  assert.deepEqual(strongest([...plays, opened, closed(true)], "man"), ["holder", "plain", "foe"], "closed done: rated");
  assert.deepEqual(ratingHistory([...plays, opened]).filter((point) => point.fighter === "holder"), [], "nor has it a point on the ratings over time");
  const retired = withVariations(base, ["kick/front", "walk/quick-start", "balance/feet"]);
  const history = [...plays, tried("retired", retired, { foe: [1, 0, 9] }), read("retired", 0.5)];
  assert.ok(frontierOf(history).some(f => f.fighter === "retired"), "the retired fighter remains on the historical frontier");
  assert.deepEqual(strongest(history, "man"), ["holder", "plain", "foe"], "only playable fighters can be drawn");
});

// The hub was stopped as it banked the head punch's matchup against `carry-0.75` (2026-12-05): started again it found a bank there, of 7 of its 12 bouts, and forked that. And its five banks, 12 bouts each on a machine of 30 lanes, were played one after another: 20 minutes of a first measure, most of the lanes idle.
// And a probe of a tree not committed found it could read no fights from its bank's refusal ("a bank is of one commit"), then, the bank whole, from its forks' ("each fork names the game it was forked on").
test("a fight reading banks its matchups not banked whole, at once", async () => {
  const root = mkdtempSync(join(tmpdir(), "hub-banks-")), at = new Date().toISOString();
  try {
    const warrior = { body: "man", physique: {}, attributes: {}, loadout: ["empty", "empty"], skills: characterNamed(modelCharacter("man")).skills };
    const facts = ["option-tuned", "option-outcomes", "bare", "option-imitator-forked"].map((mind) => ({ type: "tried", at, by: "owner", commit: "", fighter: mind, configuration: { ...warrior, mind }, games: {} }));
    // A bank of each opponent's matchup, by its Mind: whole, stopped at 7 of its bouts, and none.
    const bank = ([, opponent]) => join(root, opponent.split("/")[0]);
    for (const [mind, bouts] of [["option-outcomes", 2 * FIGHT_BOUTS], ["bare", 7]]) {
      mkdirSync(join(root, mind));
      writeFileSync(join(root, mind, "bank.jsonl"), Array.from({ length: 3 * bouts }, (_, i) => `${JSON.stringify({ key: `bout ${i % bouts}` })}\n`).join(""));
    }
    const banks = [];
    let playing = 0, together = 0;
    const ranNode = async ([script, , opponent, ...flags]) => {
      if (script.endsWith("fork-bank.mjs")) return { exit: 0, out: JSON.stringify({ forked: { total: 10 } }), err: "" };
      if (script.endsWith("fight-reading.mjs")) return { exit: 0, out: JSON.stringify({ fights: { game: "game", horizon: FIGHT_HORIZON, read: 10, value: 0.1, without: 0, gap: 0.1, se: 0.01, beats: 0.5, moved: 0.9, states: {} } }), err: "" };
      banks.push([opponent.split("/")[0], flags.join(" ")]);
      together = Math.max(together, ++playing);
      await new Promise((done) => setImmediate(done));
      playing--;
      return { exit: 0, out: "", err: "" };
    };
    const task = { body: "man", variation: "straight-punch/head", panel: facts.map((f) => f.fighter) };
    const read = await fightReader({ facts: () => facts, ranNode, bank, changed: () => [] })(task);
    const lanes = Math.floor(defaultLanes() / 2) || 1;
    assert.deepEqual(banks, [["bare", `--every 10 --bouts ${FIGHT_BOUTS} --workers ${lanes}`], ["option-imitator-forked", `--every 10 --bouts ${FIGHT_BOUTS} --workers ${lanes}`]],
      "the bank stopped at 7 of its 12 bouts is played on, as is the one there is none of; the whole one is not; each on its share of the machine's lanes");
    assert.equal(together, 2, "both at once");
    assert.equal(read.read, 30, "and each of its three matchups is forked and read");
    // The matchup with no bank banked as the whole one was, fight for fight: two Minds that play the same there.
    mkdirSync(join(root, "option-imitator-forked"));
    writeFileSync(join(root, "option-imitator-forked", "bank.jsonl"), readFileSync(join(root, "option-outcomes", "bank.jsonl")));
    const once = await fightReader({ facts: () => facts, ranNode, bank, changed: () => [] })(task);
    assert.deepEqual([once.read, once.opponents["option-imitator-forked"]], [20, { read: 0, same: "option-outcomes", bank: "option-imitator-forked" }],
      "two opponents whose banks hold the same fights are one, read once: the head punch's reading counted 61 of its 249 states twice, carry-0.25's and carry-0.75's");
    banks.length = 0;
    const dirty = await fightReader({ facts: () => facts, ranNode, bank, changed: () => [" M assets/skill.json"] })(task);
    assert.deepEqual([banks, dirty.failed.includes("assets/skill.json changed and not committed")], [[], true],
      "a fight reading is of committed code: where the game is not committed it says so at once, and runs no bank");
    // A driver that reshaped every body's memory left each task's fights unread, its forks refusing every bank's saves, until its banks were made again.
    let refusals = 1;
    const refusing = async (args) => args[0].endsWith("fork-bank.mjs") && refusals-- > 0
      ? { exit: 1, out: "", err: "Error: that save's memory of left's body is built otherwise by this code; it was saved on git:abc\n" } : ranNode(args);
    const again = await fightReader({ facts: () => facts, ranNode: refusing, bank, changed: () => [] })(task);
    assert.deepEqual([[...new Set(banks.map(([opponent]) => opponent))].sort(), again.read], [["bare", "option-imitator-forked", "option-outcomes"], 20],
      "a fork that refuses its bank's saves as built otherwise banks every matchup again on the game in hand, and the reading is made again");
    refusals = 2;
    banks.length = 0;
    assert.match((await fightReader({ facts: () => facts, ranNode: refusing, bank, changed: () => [] })(task)).failed, /its forks against .*built otherwise/,
      "once: banked again and still refused, it says why");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// The back step's fight reading said it ran in none of its 3840 forks (fact 6182, 2026-12-23): its Option is named "back step", and was looked for as "back-step". No drill shows it: the count is the reader's.
test("a run is its skill's where its Option says the skill's name with spaces", () => {
  const line = { side: "left", without: [], free: [{ trial: 0, picks: [[0.5, "back step", "back step"], [2, "walk", "walk to back step's window"]], blows: [[0.8, "left", "head", "hand.right", 0.1]], end: { own: 1, foe: 1 } }] };
  const runs = runsOf([line], "back-step/retreat", 3);
  assert.deepEqual(runs.held, { "back step": { begun: 1, whole: 1, dealt: 0, taken: 0.1, dealt2: 0, net2: 0.01, first: { nothing: [1, 0] } } });
  assert.match(runsText(runs), /holding it, back step, 1 of 1 begun/);
});

// The head punch's fight reading said it "began the skill in 89%" of its forks and found a gap of 0.004 of a bar (2026-12-06, a2f989574), read as a punch thrown nine times in ten to no effect: the 89% counted
// each walk to its window, the punch was thrown in 36%, and what a throw did lay in the forks unread (0.036 of a bar dealt, against 0.050 by the trunk punch thrown beside it). Three hours of training were
// read on that gap, which a change to the throw moves by a third of its error. No drill shows it: it is of the fights' own forks.
test("a fight reading says what each run of the skill traded, beside the runs it stands in for", () => {
  const fork = (picks, blows) => ({ trial: 0, picks, blows, end: { own: 1, foe: 1 } });
  const line = { side: "left",
    free: [fork([[0, "walk", "run to low-kick/swing foot.right's window"], [0.5, "strike", "low-kick/swing foot.right (balance)"], [2.5, "strike", "low-kick/swing foot.left (balance)"]],
      [[0.2, "right", "thigh", "foot.left", 0.5], [0.9, "right", "head", "foot.right", 0.1], [1, "left", "upperTrunk", "hand.right", 0.04], [1.2, "right", "skull", "foot.right", 0.02], [1.6, "right", "head", "foot.right", 0.3]])],
    without: [fork([[0.5, "strike", "punch hand.left (balance)"]], [[0.8, "right", "upperTrunk", "hand.left", 0.2]])] };
  const runs = runsOf([line], "low-kick/swing", 3);
  assert.deepEqual(runs.held, { "low-kick/swing": { begun: 2, whole: 1, dealt: 0.12, taken: 0.04, dealt2: 0.0144, net2: 0.0064, first: { head: [1, 0.12] } } },
    "a run is the skill's own Option, not a walk to its window; read over the second from its pick, the blows of the limb it names and what its side took; one begun later than that from the end is begun, not read");
  assert.deepEqual(runs.without, { punch: { begun: 1, whole: 1, dealt: 0.2, taken: 0, dealt2: 0.04, net2: 0.04, first: { upperTrunk: [1, 0.2] } } }, "and the runs of its kind the Mind makes without it, the bar it has to clear");
  // The head punch ran in 1384 of its 3872 forks, and the arm that won it moved the 2488 others by nothing: each first run is one moment of a real fight, its state under its nudge, played by both codes.
  const later = { ...line, file: "b", free: [fork([[2.5, "strike", "low-kick/swing foot.left (balance)"]], [[2.6, "right", "head", "foot.left", 0.3]]), fork([[0, "walk", "run to low-kick/swing foot.right's window"]], [])] };
  const first = firstRunsOf([{ ...line, file: "a" }, later], "low-kick/swing", 3), [name] = Object.keys(first);
  assert.deepEqual([Object.keys(first).length, name, first[name]], [1, "a 0", 0.08],
    "each fork's first run of the skill with a second of the fork left, what its side dealt less what it took in that second: by its state and its trial; a fork that ran none, or ran it too late, has none");
  // A moment was named by the picks before its run too, and the head punch's lean, which moved when it was thrown, set 410 of 2070 beside the baseline's (2026-12-07): a change is read over its baseline's window, whatever it does there.
  const moved = { ...line, file: "a", free: [{ ...line.free[0], picks: [[0, "walk", "another walk"], [1.5, "strike", "low-kick/swing foot.right (balance)"]] }] };
  const never = { ...line, file: "a", free: [{ ...line.free[0], picks: [[0, "walk", "another walk"]] }] };
  assert.deepEqual([firstRunsOf([moved], "low-kick/swing", 3), firstRunsOf([moved], "low-kick/swing", 3, [{ ...line, file: "a" }]), firstRunsOf([never], "low-kick/swing", 3, [{ ...line, file: "a" }]), firstRunsOf([never], "low-kick/swing", 3)],
    [{ "a 0": 0.3 }, { "a 0": 0.08 }, { "a 0": 0.08 }, {}],
    "beside another reading, each fork is read over that reading's window: a code that ran the skill later, or not at all, is read over the second its baseline ran it in");
  // A moment's value is what both sides traded in a second, a tenth of a bar from one fork to the next: the head punch's wider window took its runs most on the head from 17% to 12% and those on nothing from 21% to 26%, five errors of a share where its value moved two and a half (2026-12-07).
  const struck = (blows) => ({ ...line, file: "a", free: [{ ...line.free[0], blows }] });
  const landed = landedOf([struck([[0.9, "right", "forearm.left", "foot.right", 0.03], [1, "left", "upperTrunk", "hand.right", 0.04]]), { ...struck([]), file: "b" }, { ...moved, file: "c" }], "low-kick/swing", 3, [{ ...line, file: "a" }, { ...line, file: "b" }, { ...line, file: "c" }]);
  assert.deepEqual(landed, { runs: 2, own: { dealt: 0.03, taken: 0.04, most: { forearm: [1, 0.03], nothing: [1, 0] } }, beside: { dealt: 0.24, taken: 0.08, most: { head: [2, 0.24] } } },
    "where the first runs landed beside their baseline's: of the forks both ran the skill in at the same moment, what the run's limb dealt and its side took, by the place that took most of it; a run begun at another moment is another throw, and is not set beside");
  assert.equal(landedText(addedRuns([landed, landed])), "of 4 runs begun at its baseline's moment, a run's limb dealt 0.0150 against 0.1200 and its side took 0.0200 against 0.0400; most of it on head 0% against 100%, forearm 50% against 0%, nothing 50% against 0%",
    "said a run, each beside its baseline's, and readings against several opponents add up");
  // A lone variation's Options omit its suffix, so the run reader missed every low kick (2026-12-06).
  const alone = { side: "left", file: "c", free: [fork([[0, "walk", "run to low-kick foot.right's window"], [0.5, "strike", "low-kick foot.right (balance)"]], [[0.9, "right", "thigh", "foot.right", 0.1]])], without: [] };
  assert.deepEqual([runsOf([alone], "low-kick/swing", 3).held["low-kick"].whole, Object.values(firstRunsOf([alone], "low-kick/swing", 3)), runsText(runsOf([alone], "low-kick/swing", 3)).includes("holding it, low-kick, 1 of 1 begun")], [1, [0.1], true],
    "a skill said alone, as a body holding one variation of it says it, is its own run");
  assert.ok(runsText(addedRuns([runs, runs])).includes("holding it, low-kick/swing, 2 of 4 begun: dealt 0.1200 ± 0.0000, took 0.0400, net +0.0800 ± 0.0000, first on head 100% (0.120); without it, punch, 2 of 2 begun: dealt 0.2000"),
    "readings against several opponents add up, and are said in bars a run");
});

/**
 * The low kick's looker said it does not look like the motion but is recognisably it. Its next look
 * drew the same strips, and the hub gave it the no alone (record 6010), so the task said "not
 * recognisably the motion" and its search was refused. A look carried so before is carried again.
 */
test("a look that shows strips already judged is given the whole verdict, the motion's too", () => {
  const { root, facts, started } = listFixture("hub-carried-");
  try {
    const drawn = (name) => {
      const look = `.tmp/looks/${name}`;
      mkdirSync(join(root, look), { recursive: true });
      writeFileSync(join(root, look, "strip-0.png"), "the same frames");
      writeFileSync(join(root, look, "look.json"), JSON.stringify({ strips: [{ strip: "strip-0.png", outcome: "landed" }], trials: 12 }));
      return look;
    };
    const [judged, same] = [drawn("judged"), drawn("same")], baseline = facts.pop(), at = baseline.at;
    facts.push({ ...baseline, look: judged }, { type: "verdict", at, by: "looker", task: "t", look: judged, looks: false, motion: true, note: "rough" },
      { ...baseline, look: same }, { type: "verdict", at, by: "hub", task: "t", look: same, looks: false, note: "the no alone" });
    const { hub } = started(), before = facts.length;
    hub.resume();
    hub.resume();
    const [{ by, look, looks, motion }, ...more] = facts.slice(before).filter((f) => f.type === "verdict");
    assert.deepEqual({ by, look, looks, motion, more }, { by: "hub", look: same, looks: false, motion: true, more: [] });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// A fault mended in a motion that still looked bad was looked at alone and told no, with nothing kept of whether the mend had made it better.
test("a change is looked at beside the look before it, and its verdict says which is better", () => {
  const { root, facts, started } = listFixture("hub-pair-");
  try {
    const drawn = (name) => {
      const look = `.tmp/looks/${name}`;
      mkdirSync(join(root, look), { recursive: true });
      writeFileSync(join(root, look, "strip-0.png"), `the frames of ${name}`);
      writeFileSync(join(root, look, "look.json"), JSON.stringify({ strips: [{ strip: "strip-0.png", outcome: "landed" }], trials: 12 }));
      return look;
    };
    const measured = { ...facts.pop(), fights: { waits: true }, look: drawn("b-first") }, { at, code } = measured;
    facts.push(measured, { type: "verdict", at, by: "looker", task: "t", look: measured.look, looks: false, motion: false, note: "bad" });
    const { hub } = started(), said = { by: "looker", looks: false, motion: false, note: "still bad" };
    assert.deepEqual(hub.get("t").body.pair, []);
    facts.push({ type: "changed", at, by: "a", task: "t", commit: "c", note: "a mend" }, { ...measured, of: "change", code, look: drawn("a-second") }, { type: "judged", at, task: "t", commit: "c", kept: true });
    assert.deepEqual(hub.get("t").body.pair.map(({ look }) => look), ["a-second", "b-first"]);
    assert.equal(hub.verdict("t", said).status, 400);
    assert.equal(hub.verdict("t", { ...said, better: "a-second" }).status, 200);
    assert.deepEqual([facts.at(-1).better, facts.at(-1).looks], ["a-second", false]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// Three measures reading fights held every worker's probe for an hour and a half, the probes counted among the hub's three jobs.
test("the workers' probes are counted apart from the hub's own jobs", async () => {
  const run = scheduler(2), started = [], ends = [];
  const job = (name) => () => { started.push(name); return new Promise((done) => ends.push(done)); };
  run(job("measure a"), "a");
  run(job("measure b"), "b");
  run(job("measure c"), "c");
  run(job("probe a"), "a probe", "probes");
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(started, ["measure a", "measure b", "probe a"], "two measures fill the jobs' pool, and a probe runs beside them in its own; the third measure waits");
  run(job("ratings"));
  ends.shift()();
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(started, ["measure a", "measure b", "probe a", "measure c"], "a measure that ends lets the next one in its pool start");
  for (const end of ends.splice(0)) end();
  await new Promise((done) => setImmediate(done));
  for (const end of ends.splice(0)) end();
  await new Promise((done) => setImmediate(done));
  assert.equal(started.at(-1), "ratings", "and a job of no lane still runs alone, once nothing else runs");
});

// A commit made while GET /measures was null threw away ten minutes of lapses: nothing said they were playing.
test("the queue says which jobs run now, and none once they end", async () => {
  const run = scheduler(2), ends = [], job = () => new Promise((done) => ends.push(done)), said = () => run.running().map(({ task, pool }) => [task, pool]);
  run(job, "a");
  run(job, "a probe", "probes");
  run(job);
  assert.deepEqual(said(), [["a", "jobs"], ["a probe", "probes"]], "the job of no lane waits");
  await new Promise((done) => setImmediate(done));
  for (const end of ends.splice(0)) end();
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(said(), [[null, "jobs"]]);
  for (const end of ends.splice(0)) end();
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(said(), []);
});

// A measure asked after six sets of lapses was thought next, and the machine stood idle for it: GET /measures says null for a run that waits.
test("the queue says which jobs wait, in the order asked and by what asked them", async () => {
  const run = scheduler(2), ends = [], job = () => new Promise((done) => ends.push(done)), said = () => run.waiting().map(({ task, what }) => [task, what]);
  run(job, "a");
  const withdraw = run(job, "a");
  run(job, undefined, "jobs", "measures");
  assert.deepEqual(said(), [["a", undefined], [null, "measures"]]);
  withdraw();
  assert.deepEqual(said(), [[null, "measures"]], "one withdrawn waits no more");
  await new Promise((done) => setImmediate(done));
  ends.shift()();
  await new Promise((done) => setImmediate(done));
  assert.deepEqual([said(), run.running().map(({ what }) => what)], [[], ["measures"]]);
  ends.shift()();
});

// A task's probe asked a minute after two jobs of no lane waited an hour and a quarter behind them, and a job asked could not be withdrawn.
test("a probe passes a job of no lane that waits, and a job withdrawn while it waits never runs", async () => {
  const run = scheduler(2), started = [], ends = [];
  const job = (name) => () => { started.push(name); return new Promise((done) => ends.push(done)); };
  run(job("measure a"), "a");
  run(job("rating one"));
  const withdraw = run(job("rating two"));
  run(job("measure b"), "b");
  run(job("probe a"), "a probe", "probes");
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(started, ["measure a", "probe a"], "the probe passes the rating waiting on the measure; the measure asked after them waits");
  assert.equal(withdraw(), true, "a job waiting is withdrawn");
  for (const end of ends.splice(0)) end();
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(started, ["measure a", "probe a", "rating one"], "then the rating runs alone");
  ends.shift()();
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(started, ["measure a", "probe a", "rating one", "measure b"], "and the one withdrawn never runs");
  for (const end of ends.splice(0)) end();
});

// A run probe asked while one job of no lane played and a second waited behind it waited forty minutes more: the second took its turn first.
test("a probe asked behind a waiting job of no lane runs before it once the one running ends", async () => {
  const run = scheduler(2), started = [], ends = [];
  const job = (name) => () => { started.push(name); return new Promise((done) => ends.push(done)); };
  run(job("rating one"));
  run(job("rating two"));
  run(job("probe a"), "a probe", "probes");
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(started, ["rating one"], "nothing runs beside a rating");
  ends.shift()();
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(started, ["rating one", "probe a"], "the probe runs next, though the second rating was asked before it");
  ends.shift()();
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(started, ["rating one", "probe a", "rating two"], "then the second rating");
  for (const end of ends.splice(0)) end();
});

// Four sets of lapses, no lane theirs, waited on one probe while half the machine stood idle.
test("a job of a lane and pool of its own plays beside a probe, one at a time, and never beside a job of no lane", async () => {
  const run = scheduler(3), started = [], ends = {};
  const job = (name) => () => { started.push(name); return new Promise((done) => { ends[name] = done; }); };
  const after = async (name) => { ends[name]?.(); await new Promise((done) => setImmediate(done)); return [...started]; };
  run(job("probe"), "a probe", "probes");
  run(job("lapses one"), "lapses", "lapses");
  run(job("lapses two"), "lapses", "lapses");
  run(job("compute"));
  assert.deepEqual(await after(), ["probe", "lapses one"], "the first set plays beside the probe; the second waits for it");
  assert.deepEqual(await after("lapses one"), ["probe", "lapses one", "lapses two"], "then the second, the probe still playing");
  assert.deepEqual(await after("probe"), ["probe", "lapses one", "lapses two"], "a reading of compute waits for the set");
  assert.deepEqual(await after("lapses two"), ["probe", "lapses one", "lapses two", "compute"], "and runs once nothing else does");
  ends.compute();
});

// Reading the Warrior's lapses against the Rat threw at its first touching paw. The other
// lapses fixture reads no contacts, so it never asked for a paw's missing sole corners.
test("the lapses reader counts paw landings and slides without a sole to measure", () => {
  for (const model of ["rat", "reptile"]) {
    const spec = modelSpec(model), paws = pawsOf(spec);
    assert.equal(paws.length, 4);
    const ends = Object.fromEntries(paws.map(({ segment }) => [segment, {
      middle: { x: 0, y: 0, z: 0 }, touching: false, asked: { force: { y: 0 } },
    }]));
    const balance = { centre: { x: 0, y: 0.2, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, facing: 0, phase: "stand", own: null, ends };
    const seen = { body: { spec, segments: new Map(), joints: new Map() }, balance, rotation: { x: 0, y: 0, z: 0, w: 1 },
      goal: null, down: false, doing: null };
    const reader = new FeetReader();
    reader.take(0, seen);
    for (const paw of Object.values(ends)) paw.touching = true;
    reader.take(0.1, seen);
    const name = paws[0].segment;
    ends[name].middle.x = 0.3;
    reader.take(0.2, seen);
    const { landings, lifts } = reader.read();
    assert.deepEqual(landings, [4, [[0.1, name, 0.3, 0.1, "stand", null, null, null, null, false, 0]]]);
    assert.deepEqual(lifts, []);
  }
});

// Seven of 106 falls kept from saves did not replay: each save was taken while he lay from a fall before, and a replay's reader counted his lying as a fall at its first step.
test("a body down as its lapses are first read lies on, a fall says when it last stood tall and upright, and a spell sunk, its seconds by how low it stood, each touch on it and each spell no catch stepped are kept", () => {
  const spec = modelSpec("man"), foot = (side) => feetOf(spec).find((one) => one.side === side).end.segment;
  const legs = { centre: { x: 0, y: 0.95, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, facing: 0, phase: "stand", own: null, ends: {} };
  const view = { down: true, standing: 0.95, root: { rotation: { x: 0, y: 0, z: 0, w: 1 } }, legs, balance: legs,
    segments: { [foot("left")]: { position: { x: 0.2, y: 0.05, z: 0 } }, [foot("right")]: { position: { x: -0.2, y: 0.05, z: 0 } } } };
  const other = { ...view, down: false, balance: { ...legs, centre: { x: 0, y: 0.95, z: 3 } } };
  other.legs = other.balance;
  const duelist = (id, seen) => ({ id, built: { spec }, pool: { total: 1 }, minded: { report: { engagement: null, ended: [] } }, body: { state: { mind: {} }, commanded: { view: seen } } });
  const duel = { duelists: { left: duelist("a", view), right: duelist("b", other) }, clock: 0, blows: [], verdict: null }, lapses = watchLapses(duel);
  const at = (time) => { duel.clock = time; lapses.take(); };
  at(0.1);
  view.down = false;
  at(0.2);
  at(2);
  // A fist meets its chest at 2.2 s.
  duel.blows.push({ time: 2.2, kind: "impact", energy: 12.345, sides: [{ fighter: "b", segment: "hand.right", damage: 0, wound: null }, { fighter: "a", segment: "upperTrunk", damage: 1, wound: { life: 0.1 } }] });
  // It sinks and leans from 2 s on, and is down at 2.5.
  legs.centre.y = 0.7;
  // Its capture point lies past where a catch steps, and balance lifts none.
  Object.assign(legs, { unheld: 0.05, whose: null });
  view.root.rotation = { x: 0.3, y: 0, z: 0, w: Math.sqrt(1 - 0.09) };
  at(2.3);
  view.down = true;
  at(2.5);
  const own = lapses.read()[0];
  assert.deepEqual(own.lay[0], [0.1, 0.2, null], "lying as it was first read: a spell, and no fall");
  assert.deepEqual(own.falls, [[2.5, true, null, 3, 0, 0.5, 0.5]], "its fall, touched, half a second after it last stood tall and upright");
  assert.deepEqual(own.sinks, [[2.3, null, 0.3, null, 0.4, 0, 0.68]], "it sank from 2.3 s, 0.3 m under its height, its feet 0.4 m apart and its centre over the line between them, and went down before it stood tall again");
  assert.deepEqual(own.stance, { 0.04: 1.9, 0.3: 0.3 }, "its seconds up by how far under its height it stood");
  assert.deepEqual(own.unheld, [[2.3, null, 0.05, null, "stand", null]], "its capture point past where a catch steps from 2.3 s, no step lifted, until it went down");
  assert.deepEqual(own.touches, [[2.2, "impact", "upperTrunk", "hand.right", 0.1, false, false, 12.35]], "the fist that met it");
});
