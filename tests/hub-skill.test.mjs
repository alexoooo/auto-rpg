import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import "./harness/preload-data.mjs"; // the frontier names its fighters from the game's data, as the hub's server loads it
import { FIGHT_BOUTS, fightReader } from "../hub/fights.mjs";
import { watchLapses } from "../hub/lapses.mjs";
import { nextOf, notWinning, RUNS, stagesOf, STALL } from "../hub/recipe.mjs";
import { scheduler } from "../hub/schedule.mjs";
import { skillWorkflow } from "../hub/skill.mjs";
import { addedRuns, firstRunsOf, landedOf, landedText, runsOf, runsText } from "../research/skills/fight-runs.mjs";
import { defaultLanes } from "../scripts/lanes.mjs";
import { characterNamed, modelCharacter, modelSpec } from "../src/core/bodies/models.ts";
import { feetOf } from "../src/control/support.ts";
import { COMPUTE_METHOD, FIGHT_HORIZON } from "../src/app/hub/facts.ts";
import { ratingHistory, strongest } from "../src/app/hub/ratings.ts";
import { FIRST_RUNS, foretold, judge, saidOf, skillStep, skillTasks } from "../src/app/hub/skill-task.ts";

/**
 * The hub's skill workflow carried a skill from nothing to closed only in pieces, each piece
 * played by hand on a second hub, and four of its defects were found that way, each after the
 * last was called done: a change kept did not become the code the next was made on (the record
 * compared the commit measured with the change's); a file left changed and not committed was never
 * seen (`git status` trimmed of its first column); a change its drill could not tell from the code
 * it changed (a search added) was reverted as not better; and a search's best, confirmed by its
 * own confirmation and said to look right, was reverted on its drill for one trial more down,
 * so a skill could not be tuned or installed. Each change was then looked at again where no file
 * a look reads moved, and an authored try could not be seen without committing it: here a probe
 * is looked at once, and a commit of nothing a look reads is not looked at; each change is read in
 * fights too, judging nothing. An agent then installed a skill by runs of its own
 * choosing, in its own order, and closed it: here it is installed by the hub's runs alone, refused
 * out of the recipe's order and refused its close until each has run. A search then ran seven hours past the readings that
 * answered it (its best never beat its start on the rate it is judged at): the search here reads
 * so, runs on until it is stopped, and the hub must end it and confirm what it has. One agent here works one task the whole way, as its
 * instruction says (written, looked at, worked, tuned, installed, closed), on a repository of its
 * own, the look and the search stood in by what they would count (`skill.json`), and the whole
 * record is asserted. No drill or match shows the workflow; a hub played by hand takes hours.
 */
test("an agent alone takes a skill from not written to installed through the hub", async () => {
  const root = mkdtempSync(join(tmpdir(), "hub-skill-"));
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  try {
    git("init", "-q");
    git("config", "user.email", "test@hub.invalid"); git("config", "user.name", "test"); git("config", "commit.gpgsign", "false");
    writeFileSync(join(root, "README"), "a skill\n");
    mkdirSync(join(root, "src")); mkdirSync(join(root, "research"));
    // The look reads its skill as the game does a data asset, so the hub's key follows it there.
    writeFileSync(join(root, "research/look.mjs"), 'import "../src/played.mjs";\nexport const skill = new URL("../src/skill.json", import.meta.url);\n');
    // A module the look plays, which an agent's edit beside a measure changes.
    writeFileSync(join(root, "src/played.mjs"), "export {};\n");
    writeFileSync(join(root, ".gitignore"), "strip-*.png\n");
    git("add", "-A"); git("commit", "-qm", "start");

    // The look: what `skill.json` (or the settings looked at) counts, in a folder of its counts, its verdict a template's no.
    let looks = 0, withActors = [], besides = [], cells = [], rates = [];
    const look = async (body, variation, cell, { tuning = null, into = null, withActor = true, beside = [], hz = null } = {}) => {
      looks++; withActors.push(withActor); besides.push(beside); cells.push(cell); rates.push(hz);
      const file = join(root, "src/skill.json");
      if (!tuning && !existsSync(file)) return { failed: "Error: low-kick/swing is not written" };
      // Its folder is named by what it counts and the variations held beside it, as `lookCode` names one.
      const count = tuning ?? JSON.parse(readFileSync(file, "utf8")), code = createHash("sha1").update(JSON.stringify(beside.length ? { count, beside } : count)).digest("hex").slice(0, 12);
      const home = `research/looks/${body}/${variation.replace("/", "-")}/${code}`, dir = into ?? home;
      mkdirSync(join(root, dir), { recursive: true });
      // Its one strip draws what it counts with its actor off, on the walk held: a learned actor moves no frame of it.
      const { actor: _, ...drawn } = count;
      writeFileSync(join(root, dir, "strip-0.png"), JSON.stringify(beside.length ? { drawn, beside } : drawn));
      writeFileSync(join(root, dir, "look.json"), JSON.stringify({ ...count, strips: [{ strip: "strip-0.png" }] }));
      if (!existsSync(join(root, dir, "verdict.md"))) writeFileSync(join(root, dir, "verdict.md"), "Looks like the motion: no\n");
      // Each trial's value, as a look keeps it: twelve of them, each the skill's value and a little of its own.
      return { look: dir, home, code, count, each: { "its cell": Object.fromEntries(Array.from({ length: 12 }, (_, k) => [`trial ${k}`, (count.value ?? 0) + k / 100])) } };
    };
    // The search: its best one trial more down than the code it tunes (its drill worse, its own confirmation better), written where asked; its readings never rising, and it never ending of itself.
    const best = { trials: 4, passed: 1, down: 1, value: 0.3 }, trained = { ...best, actor: "trained" }, found = (args) => args[1].endsWith("/actor") ? trained : best;
    const stalled = Array.from({ length: STALL + 1 }, (_, i) => JSON.stringify({ reading: { judged: null, against: 0.2, seconds: i } }) + "\n").join("");
    // The install runs: each says what it ran, the fit writes the predictors (an asset), and a reference is kept where asked.
    const node = (args) => {
      let out = "";
      if (!args[0].endsWith("skill-search.mjs")) {
        if (args[0].endsWith("predictors.mjs")) { mkdirSync(join(root, "assets"), { recursive: true }); writeFileSync(join(root, "assets/predictors.json"), "its predictors fitted\n"); }
        if (args.includes("--json")) writeFileSync(join(root, args[args.indexOf("--json") + 1]), "{}");
        // A fingerprint compared names cases moved by its own exit: its reading, never its failure.
        const exit = args[0].endsWith("fingerprint.mjs") && args.includes("--compare") ? 2 : 0;
        return spawn(process.execPath, ["-e", `process.stdout.write(${JSON.stringify(`ran ${args[0]}`)}); process.exitCode = ${exit}`]);
      }
      if (args.includes("--write")) writeFileSync(join(root, "src/skill.json"), JSON.stringify(found(args)));
      else if (args.includes("--confirm")) out = JSON.stringify({ kept: "best", best: { score: 0.3 }, base: { score: 0.2 }, against: "record" });
      else {
        const file = join(root, args[args.indexOf("--out") + 1]);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, JSON.stringify({ log: [{}], best: { score: 0.3, settings: found(args) } }));
        return spawn(process.execPath, ["-e", `process.stderr.write(${JSON.stringify(stalled)}); setInterval(() => {}, 1000)`]);
      }
      return spawn(process.execPath, ["-e", `process.stdout.write(${JSON.stringify(out)})`]);
    };

    let banks = [["option-tuned/man/empty,empty"]], searches = { "low-kick/swing": {}, "low-kick/swing/actor": {}, "low-kick/other": {} };
    const facts = [];
    // Its fights: what `skill.json` says it trades in fights (its `fights`, else its drill's value), at the same twelve states each time.
    // A first run's value is over a second of a fork, and whose second is the reading's it is set beside: here each game's windows read every code half a bar further than the game before's.
    let error = 0, unbanked = false, scribbled = false, fightsRead = 0;
    const windows = new Map(), over = (game) => windows.get(game) ?? windows.set(game, windows.size * 0.5).get(game);
    // What of a measure under way its task says it plays, as its fights are read.
    const during = [];
    const fights = async (task, beside) => {
      fightsRead++;
      during.push(hub.list().find((one) => one.id === task.task)?.measuring?.on ?? null);
      if (scribbled) writeFileSync(join(root, "src/played.mjs"), "// an agent's edit while it is measured\n");
      scribbled = false;
      const file = join(root, "src/skill.json");
      if (!existsSync(file)) return { failed: "Error: low-kick/swing is not written" };
      if (unbanked) return { failed: "a fight reading is of committed code: src/skill.json changed and not committed" };
      const { value, fights: traded = value } = JSON.parse(readFileSync(file, "utf8"));
      const states = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`state ${i}`, traded + (i % 2 ? 0.001 : -0.001)]));
      const game = git("rev-parse", "HEAD"), runs = (of) => Object.fromEntries(Object.keys(states).map((name) => [name, traded + over(of)]));
      return { game, horizon: FIGHT_HORIZON, read: 12, value: traded, without: 0, gap: traded, se: error, moved: 1, beats: 1, states, firstRuns: runs(game), ...(beside ? { besideRuns: runs(beside) } : {}), opponents: { foe: { read: 12, gap: traded, se: 0, bank: "" } } };
    };
    // Its fights' moments by themselves: of the twelve states its baseline's reading read (`of`), what `skill.json` on the tree, committed or not, says it trades in fights.
    const momentsOf = [], LANDED = { runs: 12, own: { dealt: 0.6, taken: 0.2, most: { head: [6, 0.6], nothing: [6, 0] } }, beside: { dealt: 0.3, taken: 0.2, most: { forearm: [12, 0.3] } } };
    const moments = async (task, of) => {
      momentsOf.push(of.read);
      const { value, fights: traded = value } = JSON.parse(readFileSync(join(root, "src/skill.json"), "utf8"));
      return { asked: 12, read: 12, same: 12, landed: LANDED, firstRuns: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`state ${i}`, traded + over(of.game)])) };
    };
    // The fighters on the frontier as the task opens (each rated, its compute read), its panel: a Warrior on its body, and a foe on another that beats it.
    const warrior = { body: "man", physique: {}, attributes: {}, loadout: ["empty", "empty"], skills: ["move/move"], mind: "option-tuned" };
    facts.push({ type: "tried", at: new Date().toISOString(), by: "owner", commit: "", fighter: "foe", configuration: { ...warrior, body: "woman" }, games: {} },
      { type: "tried", at: new Date().toISOString(), by: "owner", commit: "", fighter: "warrior", configuration: warrior, games: { foe: [2, 0, 8] } },
      { type: "compute", at: new Date().toISOString(), fighter: "warrior", compute: 2, noop: 1, method: COMPUTE_METHOD },
      { type: "compute", at: new Date().toISOString(), fighter: "foe", compute: 2, noop: 1, method: COMPUTE_METHOD });
    // The finish's fight: a fighter holding the skill wins eight of ten bouts against each opponent it is given; its base, the Warrior, loses those same bouts.
    const fought = [];
    const fight = async ({ configuration, by, opponents }) => {
      fought.push(configuration);
      const holding = configuration.skills.includes("low-kick/swing"), fighter = holding ? "holding" : "warrior";
      const bouts = opponents.flatMap((opponent) => Array.from({ length: 10 }, (_, i) =>
        ({ opponent, gap: 3 + i / 10, left: i % 2 === 0, outcome: holding === i < 8 ? "won" : "lost", ending: "damage", time: 10 })));
      const games = Object.fromEntries(opponents.map((o) => [o, holding ? [8, 0, 2] : [2, 0, 8]]));
      facts.push({ type: "tried", at: new Date().toISOString(), by, commit: "", fighter, configuration, games, bouts },
        { type: "compute", at: new Date().toISOString(), fighter, compute: 2, noop: 1, method: COMPUTE_METHOD });
      return { fighter, games, bouts };
    };
    // Its mirror's bouts: the fighter holding the skill wins six of each ten against the one other it is given, at the gaps asked from both sides; nothing of the record.
    const sparred = [];
    const spar = async (configuration, opponent, starts) => {
      sparred.push([configuration.skills, opponent.configuration.skills, starts]);
      const bouts = Array.from({ length: starts * 2 }, (_, i) => ({ opponent: opponent.id, gap: 3 + Math.floor(i / 2) / starts, left: i % 2 === 0, outcome: i % 10 < 6 ? "won" : "lost", ending: "damage", time: 10 }));
      return { games: { [opponent.id]: [bouts.length * 0.6, 0, bouts.length * 0.4] }, bouts };
    };
    let queue = Promise.resolve();
    const hub = skillWorkflow({
      root, facts: () => facts, record: (fact) => facts.push(fact), now: () => new Date().toISOString(), look, node,
      exported: (module, name) => name === "SEARCHES" ? searches : banks,
      commitRecord: (message, paths = []) => { if (paths.length) git("add", "-f", ...paths); git("commit", "-q", "--allow-empty", "-m", message); },
      run: (job) => { queue = queue.then(job); }, fight, spar, fights, moments, wait: () => new Promise((done) => setImmediate(done)),
    });
    const settled = async () => { for (let seen; seen !== queue;) { seen = queue; await queue; } };
    const ok = ({ status, body }) => { assert.equal(status, 200, JSON.stringify(body)); return body; };
    const agent = "agent";
    const id = ok(hub.open({ by: agent, body: "man", variation: "low-kick/swing", cell: "low-swing" })).id;
    const step = () => ok(hub.get(id)).step;
    // The one call its state asks for next, and the one after a take.
    const next = () => { const { call, then } = ok(hub.get(id)).next; return [call?.path.split("/").at(-1) ?? null, then?.path.split("/").at(-1) ?? null]; };
    const commit = (file, text, message) => { writeFileSync(join(root, file), text); git("add", file); git("commit", "-qm", message); return git("rev-parse", "HEAD"); };
    const change = async (file, text, note) => {
      ok(hub.take(id, agent));
      ok(hub.result(id, { by: agent, commit: commit(file, text, note), note }));
      await settled();
    };
    // A look is judged by one that has made no change to it: here a looker apart from the agent.
    const looker = "looker", verdict = async (note) => { ok(hub.verdict(id, { by: looker, looks: true, note })); await settled(); };
    // The agent's own revert of the last change, reported as a change like any other.
    const revert = async (note) => { ok(hub.take(id, agent)); git("revert", "--no-edit", facts.findLast((f) => f.type === "changed").commit); ok(hub.result(id, { by: agent, commit: git("rev-parse", "HEAD"), note })); await settled(); };
    const judged = () => { const { kept, did, progress } = facts.findLast((f) => f.type === "judged"); return { kept, did, progress }; };
    const skill = (passed, down, value) => JSON.stringify({ trials: 4, passed, down, value });

    hub.resume();
    await settled();
    assert.equal(step(), "change", "a skill not written yet is a baseline counting nothing, there to be written");
    assert.deepEqual(next(), ["take", "result"], "its next call says so: take it, then report a change");
    await change("src/skill.json", skill(1, 0, 0.1), "write it");
    // A learned actor trained on an authored motion since changed tells nothing of a change below its tune's gate, and played it doubled each of the run's probes.
    assert.ok(withActors.length && withActors.every((one) => one === false), "a skill below its tune's gate is looked at with its actor off alone");
    assert.match(hub.verdict(id, { by: agent, looks: true, note: "a kick" }).body.error, /agent has changed or probed it/,
      "its agent does not judge its own work: every verdict on the head punch was its agent's, and every one yes");
    assert.equal(step(), "look");
    await verdict("a kick");
    // Balance read on a walk its cell does not hold: its bodies hold the walk beside it, set by whoever holds the task.
    assert.match(hub.with(id, { by: agent, with: ["walk/staggered"] }).body.error, /take it first/, "what its cell is read on is set by whoever holds it");
    ok(hub.take(id, agent));
    assert.match(hub.with(id, { by: agent, with: ["low-kick/other"] }).body.error, /another skill/, "a variation of its own skill is no walk beside it: it is another variation of it");
    const [lookedBefore, foughtBefore] = [looks, fightsRead];
    ok(hub.with(id, { by: agent, with: ["walk/staggered"], note: "its balance on the staggered walk" }));
    await settled();
    assert.deepEqual([looks - lookedBefore, besides.at(-1), fightsRead - foughtBefore, step(), ok(hub.get(id)).input.with], [1, ["walk/staggered"], 0, "look", ["walk/staggered"]],
      "its code is looked at again with the walk beside it, a look of its own to judge; its fighters hold its variation alone, so its fights, an hour of them, are not read again");
    await verdict("a kick on the staggered walk");
    assert.equal(step(), "change", "and it is worked on from there, every look of it with the walk held");
    await change("src/skill.json", skill(1, 0, 0.05), "a worse one");
    assert.deepEqual([judged(), readFileSync(join(root, "src/skill.json"), "utf8")], [{ kept: true, did: "worse", progress: "worse" }, skill(1, 0, 0.05)],
      "the hub says a worse change is worse, and reverts nothing: what to keep is the agent's");
    const before = looks;
    await revert("the worse one reverted");
    assert.deepEqual([judged(), step()], [{ kept: true, did: undefined, progress: "same" }, "change"],
      "the agent's revert is better than the code it changed and the same as its best, whose look keeps its verdict");
    assert.equal(looks, before, "and is of a code measured before, not measured again: a fight reading is of committed code (the head punch's probes read none), so a try is committed to be read and a worse one taken out by a revert");
    // A look's folder is named by its skill's own code, so a change outside it plays into the folder of the look before it (here the same skill, written otherwise): the head punch's standing look held a later play's counts, read by its training's gate as the code's that stood.
    await change("src/skill.json", `${readFileSync(join(root, "src/skill.json"), "utf8")} `, "the same skill, written otherwise");
    const [played, forked] = [looks, facts.filter((f) => f.type === "measured" && !f.from).length];
    await revert("written as it was");
    assert.deepEqual([looks, facts.filter((f) => f.type === "measured" && !f.from).length], [played + 1, forked],
      "a code measured before whose look's folder another has played into since is looked at again, and its fights, an hour of them, are not read again");
    assert.equal(git("status", "--porcelain", "--", "research"), "", "and the hub leaves none of a look's files uncommitted for want of a verdict: the head punch's tree held 36 such looks");
    ok(hub.take(id, agent));
    writeFileSync(join(root, "src/skill.json"), JSON.stringify({ trials: 4, passed: 1, down: 0, value: 0.2, short: { "held speed": 3, "stop and settle": 1 } }));
    unbanked = true;
    assert.equal(ok(hub.probe(id, { by: agent })).next.who, "hub", "a probe is the hub's turn, so a wait on it is held: the head punch's agent asked forty times within a minute, each answered at once");
    // The owner: "starting the hub must not start any work". Each worker's queued probes were dropped at every restart and posted again by hand: one asked and not ended is kept, and asked again when the next hub is asked to resume.
    const askedAgain = [], recorded = [], committed = [];
    const restarted = skillWorkflow({ root, facts: () => facts, record: (fact) => recorded.push(fact), now: () => new Date().toISOString(), look, node, exported: () => banks, commitRecord: (message) => committed.push(message), run: (_, lane, pool) => askedAgain.push([lane, pool]), fight, spar, fights, moments });
    assert.deepEqual([askedAgain, recorded, committed], [[], [], []], "a hub started plays, records and commits nothing");
    assert.deepEqual(ok(restarted.resume()).queued, [`probe ${id}`], "asked to resume, it says what it queued");
    assert.deepEqual(askedAgain, [[`${id} probe`, "probes"]], "a probe asked before the hub stopped is asked again when the next is asked to resume");
    await settled();
    unbanked = false;
    assert.equal(facts.at(-1).count.passed, 1, "a probe counts the working tree as it stands");
    assert.deepEqual(JSON.parse(readFileSync(join(root, ".tmp/hub/probes.json"), "utf8")), {}, "and one that ended is kept no longer");
    // A trial fails at the first gate it misses: the run's stop was mended all night under "8/32 passed" while 24 of its trials never reached the stop.
    assert.match(git("log", "-1", "--format=%s"), /1\/4 passed, 0 down, value 0\.2; short of held speed 3, stop and settle 1/, "and its record says how many trials fell short of each gate its drill names");
    // The head punch's cell passed 28 of 32 or 29 at every change, and its harder rungs a few of six: counts that told none of the changes its fights told. The same trials' values, set side by side, are read as its fights are.
    const stood = skillTasks(facts).find((s) => s.task.task === id).baseline.value, moved = { level: "its cell", moved: +(0.2 - stood).toFixed(4), se: 0, trials: 12 };
    assert.deepEqual(facts.at(-1).drill, [moved], "and sets its trials beside its baseline's, each by its name: how far a trial's value moved, and its error");
    assert.equal(git("status", "--porcelain", "--", "src", "research"), "M src/skill.json",
      "and plays it apart from the looks kept, in a folder of its own that Git does not see: 32 of the 36 looks the head punch's tree held uncommitted were its probes', and one played into the folder of the look that stood");
    // Every try at the head punch was probed whole, seven minutes of look and forty of fights, whichever level it was meant to move (2026-12-06): a probe to a level of its curriculum plays up to it and reads no fights.
    assert.deepEqual(ok(hub.get(id)).input.curriculum, ["its cell", FIRST_RUNS, "its fights"], "a task names its curriculum, its levels easiest first, its fights' own moments before its fights");
    ok(hub.take(id, agent));
    assert.match(hub.probe(id, { by: agent, to: "its attic" }).body.error, /its curriculum has no level "its attic": "its cell", "its first runs in fights", "its fights"/, "a level its curriculum does not hold is refused, with those it does");
    assert.match(hub.probe(id, { by: agent, to: "its cell", tree: "elsewhere" }).body.error, /tree: a worktree of this repository's \(none\), probed to "its cell"/,
      "a probe of a worker's own tree is of a worktree of this repository's, to its cell: the worker of the run built its tables by hand, twice from a stale tree");
    assert.match(hub.probe(id, { by: agent, trace: { trials: ["trial 0"], paths: ["mind"] } }).body.error, /trace: probed to "its cell"/,
      "a trace plays named trials tick by tick, a probe to its cell's: a gate the strides' worker could not see without playing by hand");
    const readBefore = fightsRead;
    ok(hub.probe(id, { by: agent, to: "its cell" }));
    await settled();
    assert.deepEqual([facts.at(-1).to, "fights" in facts.at(-1), fightsRead - readBefore, facts.at(-1).drill], ["its cell", false, 0, [moved]],
      "probed to its cell, its fights are not read; its trials are set beside its baseline's as any probe's");
    // A change judged on one drill moves another: the man's start, judged on the swerves, stubs on the run cell if anywhere (2026-12-13), which its task could not read.
    ok(hub.take(id, agent));
    assert.match(hub.probe(id, { by: agent, to: "its cell", cell: "low-swing" }).body.error, /cell: another cell of the table's than its own \("low-swing"\), probed to "its cell"/,
      "a probe on a named cell is of another cell than its own, to its cell alone");
    ok(hub.probe(id, { by: agent, to: "its cell", cell: "run" }));
    await settled();
    assert.deepEqual([cells.at(-1), facts.at(-1).cell, "drill" in facts.at(-1)], ["run", "run", false],
      "probed on another cell, it is that cell's look, set beside nothing where its baseline's code was not probed there");
    // The run's search was judged at a confirmation's 480 Hz, where its dash fell 24 of 32 that fell none at the game's 120, and no probe could play it there.
    ok(hub.take(id, agent));
    assert.match(hub.probe(id, { by: agent, to: "its cell", hz: 13 }).body.error, /hz: the rate its cell's trials are played at, a whole number of steps a second from 60 to 960, probed to "its cell"/,
      "a probe's rate is a whole number of steps a second a world steps at, to its cell");
    ok(hub.probe(id, { by: agent, to: "its cell", hz: 480 }));
    await settled();
    assert.deepEqual([rates.at(-1), facts.at(-1).hz, "drill" in facts.at(-1)], [480, 480, false],
      "probed at another rate, its look is played at it, set beside nothing where its baseline's code was not probed at it");
    // A reading in fights is of committed code and most of an hour, so every try at the head punch was committed to be read (2026-12-07): probed to its first runs in fights, the moments of its baseline's fights are played by themselves on the tree as it stands.
    ok(hub.take(id, agent));
    ok(hub.probe(id, { by: agent, to: FIRST_RUNS }));
    await settled();
    assert.deepEqual([facts.at(-1).to, facts.at(-1).files.includes("src/skill.json"), momentsOf, facts.at(-1).moments, "fights" in facts.at(-1), fightsRead - readBefore, facts.at(-1).drill],
      [FIRST_RUNS, true, [12], { asked: 12, read: 12, same: 12, landed: LANDED }, false, 0, [moved, { ...moved, level: FIRST_RUNS }]],
      "probed to its first runs in fights, a tree not committed plays the moments its baseline's fights read, each set beside the baseline's same moment, and no fights are read");
    // The run's worker posted three trees' probes while the first waited, each answered taken, and the second and third never ran.
    const probedFacts = facts.filter((f) => f.type === "probed").length;
    ok(hub.take(id, agent));
    ok(hub.probe(id, { by: agent, to: "its cell" }));
    ok(hub.take(id, agent));
    ok(hub.probe(id, { by: agent, to: FIRST_RUNS }));
    await settled();
    assert.deepEqual(facts.filter((f) => f.type === "probed").slice(probedFacts).map((f) => f.to), ["its cell", FIRST_RUNS], "two probes asked otherwise, the second posted while the first waits, each run");
    git("stash");
    ok(hub.take(id, agent));
    assert.match(hub.probe(id, { by: agent, to: FIRST_RUNS }).body.error, /the working tree is its baseline's code/, "and its baseline's own code has no moments to set beside its own");
    git("stash", "pop");
    const probed = looks;
    ok(hub.take(id, agent));
    const landing = commit("src/skill.json", skill(1, 0, 0.2), "it lands");
    writeFileSync(join(root, "src/played.mjs"), "// left changed\n");
    assert.match(hub.result(id, { by: agent, commit: landing, note: "it lands" }).body.error, /src\/played.mjs changed and not committed/);
    git("checkout", "--", "src/played.mjs");
    // A file no look or fight plays (a document, the hub's own) is no measure's: a hub edit beside two fight readings threw both away at their end.
    writeFileSync(join(root, "README"), "left changed\n");
    ok(hub.result(id, { by: agent, commit: landing, note: "it lands" }));
    await settled();
    git("checkout", "--", "README");
    assert.equal(looks, probed + 1, "a change committed exactly as probed is looked at where its look is kept, a probe's being of a tree not committed and kept apart: three minutes of a measure's hour");
    assert.deepEqual(facts.findLast((f) => f.type === "measured").drill, [moved, { ...moved, level: FIRST_RUNS }],
      "a change measured is set beside its baseline trial by trial as its probe was, and so is each moment of its fights where the skill first ran, a level of its drill its fights played");
    assert.equal(facts.findLast((f) => f.type === "measured").fights.read, 12,
      "and its fights, which its probe could not read, are read by its measure: the head punch's reach change was measured by its probe's failed reading and judged worse on its drill alone");
    await verdict("a kick that lands");
    scribbled = true;
    const counted = facts.filter((f) => f.type === "measured").length;
    await change("src/skill.json", JSON.stringify({ trials: 4, passed: 1, down: 0, value: 0.2, fights: 0.1 }), "its drill the same, worse in fights");
    assert.deepEqual([facts.filter((f) => f.type === "measured").length - counted, /src\/played.mjs changed and not committed while it was measured/.test(ok(hub.get(id)).error)], [0, true],
      "a file changed while a measure played leaves nothing measured: what was played may not be the committed code");
    // The skeleton walk's committed look held a later code's play, its measure ended by a commit before its fights and never recorded.
    assert.equal(git("status", "--porcelain", "--", "research"), "", "and none of a look kept: its look was played apart, and moves into its folder only as its fact is recorded");
    // A reviewer read a task the hub was measuring as one waiting on its agent, and its agent read one waiting as measured and committed into it.
    assert.deepEqual([during.at(-1), ok(hub.get(id)).measuring], ["fights", null], "a task under measure says what of it plays, its fights here, and says none once it ends");
    await settled();
    assert.match(ok(hub.get(id)).error, /not measured: src\/played.mjs changed/, "read while the edit stands, it is tried and stopped again");
    git("checkout", "--", "src/played.mjs");
    // A day's tries at the push were each posted by a worker's own script, retried every 20 s on "take it first" and waited on by reading the hub's log: three waited silent on a refusal.
    assert.match(hub.probes(id, { by: agent, probes: [{ by: "another" }] }).body.error, /each as POST \S+ takes it without its by/, "a list's probes are its asker's");
    const listing = hub.probes(id, { by: agent, probes: [{ to: "its attic" }, { to: "its cell" }] });
    assert.equal(listing.status, 202, JSON.stringify(listing.body));
    ok(hub.get(id));
    await settled();
    assert.deepEqual([facts.filter((f) => f.type === "measured").length - counted, ok(hub.get(id)).error], [1, null],
      "and it is measured once the edit is undone and the task read, with no take: the head punch's measure, refused under its agent's probe, stood so with the tree clean until its agent was told to take it");
    for (let k = 0; hub.probesListed().some((one) => !one.answer); k++) { assert.ok(k < 1000, "a list asked ends"); await settled(); await new Promise((done) => setImmediate(done)); }
    const [attic, cellOnly] = hub.probesListed().slice(-2).map((one) => one.answer);
    assert.match(attic.refused, /its curriculum has no level "its attic"/, "asked as a list while the hub measures, each probe waits it out, and one it refuses is answered with its refusal");
    assert.deepEqual([cellOnly.at > facts.findLast((f) => f.type === "measured").at, /passed/.test(cellOnly.said), !!cellOnly.look], [true, true, true],
      "and the next is played after it, taken for its asker, and answered with its reading where GET /probes shows it");
    const { fights: read } = facts.findLast((f) => f.type === "measured");
    assert.deepEqual([read.value, read.against], [0.1, { states: 12, mean: -0.1, se: 0 }], "each change is read in fights, and how it moved from its baseline there, state by state");
    // The head punch's first change kept was read over its baseline's windows and those values kept as its own: the next probe set 1829 of its 2775 moments beside them, over other seconds where the two differed (2026-12-07).
    assert.deepEqual(facts.findLast((f) => f.type === "measured").drill.find((one) => one.level === FIRST_RUNS), { level: FIRST_RUNS, moved: -0.1, se: 0, trials: 12 },
      "a change kept is the next one's baseline over its own windows: the next is read over those, not over the windows the kept one was itself read by");
    assert.deepEqual(judged(), { kept: true, did: "worse", progress: "worse" }, "a change worse in fights by more than twice their error is worse, its drill the same");
    await revert("worse in fights: reverted");
    await change("src/skill.json", JSON.stringify({ trials: 4, passed: 1, down: 0, value: 0.1, fights: 0.3 }), "its drill worse, better in fights");
    assert.deepEqual(judged(), { kept: true, did: undefined, progress: "better" }, "one better in fights by that much is better though its drill drop: what a skill is for is winning");
    await verdict("the same kick");
    const unread = looks;
    await change("README", "its search added\n", "a change its drill cannot tell");
    assert.equal(looks, unread, "a commit of nothing a look reads is not looked at");
    assert.equal(step(), "change", "the same look keeps its verdict");
    ok(hub.take(id, agent));
    const judging = commit("research/look.mjs", readFileSync(join(root, "research/look.mjs"), "utf8") + "// read it kinder\n", "the look read kinder");
    assert.match(hub.result(id, { by: agent, commit: judging, note: "the look read kinder" }).body.error, /REFEREE/,
      "a skill's change changes nothing that judges it: the head punch's session changed the hub and its reading more than forty times and the punch five");
    git("reset", "-q", "--hard", "HEAD~1");
    ok(hub.report(id, { by: agent, note: "its look reads the punch too harshly" }));
    error = 1;
    commit("src/skill.json", JSON.stringify({ passed: 1, trials: 4, down: 0, value: 0.2, fights: 0.1 }), "committed with no result");
    assert.equal(step(), "measure");
    await settled();
    assert.equal(step(), "look", "a commit given no result is measured once its task is read, as its instruction says to wait");
    assert.deepEqual([facts.findLast((f) => f.type === "changed").by, judged()], ["moved", { kept: true, did: "worse", progress: "worse" }],
      "and judged as a change is, no one having said it was one: the head punch's code was measured 27 times as a baseline no one judged");
    await verdict("the same kick, committed with no result");
    ok(hub.take(id, agent));
    // The head punch's stroke read +0.0032 ± 0.0027 in fights, under its gate, and what it lacked was an actor: a tune of any kind was refused on the fight reading only its tuning could raise.
    assert.match(hub.tune(id, { by: agent, generations: 0 }).body.error, /generations: a count/, "a tune waits on no fight reading and no trial: one asked wrongly is refused for that alone");
    assert.match(hub.install(id, { by: agent, run: "trial" }).body.error, /does not fight better yet/, "a skill whose fights do not show it helps is not trialled");
    error = 0;
    ok(hub.probe(id, { by: agent }));
    await settled();
    ok(hub.take(id, agent));
    assert.deepEqual(next(), ["run", null], "fighting better, held: its trial is the next call");
    const stages = () => Object.fromEntries(ok(hub.get(id)).stages.map((one) => [one.name, one.state]));
    const install = async (name) => { ok(hub.take(id, agent)); ok(hub.install(id, { by: agent, run: name })); await settled(); };
    assert.match(hub.install(id, { by: agent, run: "table" }).body.error, /not tuned/, "nothing is installed before it is tuned but what prices it");
    // The owner, 2026-12-07, of the fighter against itself without the skill: "given that it's easier to see the effect there, perhaps that should be a cheaper tier of testing? i.e. we can have that to give us a faster answer, before we go on to the final trial."
    assert.equal(stages().mirror, "next", "its mirror is the first reading in whole bouts, before its trial");
    assert.match(hub.install(id, { by: agent, run: "mirror", bouts: 21 }).body.error, /an even count/, "a mirror is a bout from each side at each gap");
    assert.match(hub.install(id, { by: agent, run: "trial", bouts: 40 }).body.error, /its mirror's alone/, "and only a mirror is asked at a count of bouts");
    await install("mirror");
    const mirrored = () => facts.findLast((f) => f.type === "ran" && f.run === "mirror");
    assert.deepEqual([sparred, fought, mirrored().rated.met, mirrored().rated.pooled, mirrored().rated.mirror.tally, facts.filter((f) => f.type === "tried").length],
      [[[["low-kick/swing", "move/move"], ["move/move"], 110]], [], true, { bouts: 220, mean: 0.1, se: 0.033 }, [132, 0, 88], 2],
      "the Warrior holding the skill against itself without it, 110 gaps from both sides: each bout's score against a half, and no fighter of the record played");
    assert.equal(stages().mirror, "done");
    assert.equal(JSON.parse(readFileSync(join(root, mirrored().log), "utf8").split("\n")[1]).length, 220, "each bout it played is kept under its words, in its log: the record keeps its count");
    // A mirror on the same code is set beside none; one on another code says how far it moved since.
    facts.push({ ...mirrored(), code: "another", rated: { ...mirrored().rated, pooled: { bouts: 220, mean: 0.02, se: 0.034 } } });
    ok(hub.take(id, agent)); ok(hub.install(id, { by: agent, run: "mirror", bouts: 40 })); await settled();
    assert.deepEqual([sparred.at(-1)[2], mirrored().rated.pooled.bouts, mirrored().rated.mirror.since], [20, 40, { code: "another", mean: 0.08, se: 0.085 }], "asked at 40 bouts, and set beside its mirror on the code before");
    facts.splice(facts.findIndex((f) => f.code === "another"), 1);
    fought.length = 0;
    await install("trial");
    assert.deepEqual(fought.map((one) => one.skills), [["low-kick/swing", "move/move"], ["move/move"]],
      "the trial plays its panel's Warrior holding the skill, then the Warrior itself, against the same opponents");
    const trial = facts.findLast((f) => f.type === "ran" && f.run === "trial");
    facts.push({ ...trial, rated: { ...trial.rated, met: false } });
    ok(hub.take(id, agent));
    assert.equal(stages().trial, "failed");
    facts.pop();
    assert.equal(stages().tune, "next");
    // A variation with no search is installed with no tune: the head punch's task said "tune it" and held its table and its finish behind a search scored on a drill that told none of its 31 changes the way its fights did (2026-12-07).
    const searched = searches;
    searches = {};
    assert.deepEqual([ok(hub.get(id)).input.search, "tune" in stages(), /\btune[ds]?\b/.test(ok(hub.get(id)).input.instruction), ok(hub.get(id)).next.say, hub.install(id, { by: agent, run: "table" }).body.error],
      [null, false, false, "run its fingerprint", "brings first: the recipe's order"], "its trial met, its install runs are next and wait on no tune, and nothing asks for one");
    searches = searched;
    // A search waits on a look of the code as it stands saying, however rough, it is the motion: the push kick was searched for days with no one looking, its frames a body flinging itself back.
    ok(hub.verdict(id, { by: looker, looks: false, motion: false, note: "no kick at all" })); await settled(); ok(hub.take(id, agent));
    assert.match(hub.tune(id, { by: agent }).body.error, /not recognisably the motion/, "a search waits on a look of its code saying it is the motion, however rough");
    // A verdict on a look the task measured, named, is taken at any step: its-way's and strides' lookers' readings were refused and lost when a commit sent their tasks back to measure.
    const earlier = facts.find((f) => f.type === "measured" && f.look).look;
    assert.equal(hub.verdict(id, { by: looker, looks: false, motion: true, note: "x", look: "research/looks/none" }).status, 400, "a look it never measured is refused");
    ok(hub.verdict(id, { by: looker, looks: false, motion: true, note: "an earlier kick", look: earlier.split("/").at(-1) })); await settled(); ok(hub.take(id, agent));
    assert.equal(facts.findLast((f) => f.type === "verdict").look, earlier, "named by its id, and kept on the look it names");
    await verdict("a kick, to be tuned"); ok(hub.take(id, agent));
    ok(hub.tune(id, { by: agent }));
    await settled();
    assert.equal(step(), "look", "the search's best awaits a verdict on its look");
    // A look is read to find what to mend and its no holds nothing back (the owner, 2026-12-07): the head punch won 65.4% of its mirror's bouts on a look said not to show the motion, and no search, write or install of it could run.
    ok(hub.verdict(id, { by: looker, looks: false, motion: true, note: "its best, not a kick" }));
    await settled();
    assert.deepEqual([step(), readFileSync(join(root, "src/skill.json"), "utf8")], ["change", JSON.stringify(best)], "a best said not to look like the motion is written as one said to");
    assert.match(readFileSync(join(root, facts.findLast((f) => f.type === "measured").look, "verdict.md"), "utf8"), /Looks like the motion: no/,
      "the best written keeps the verdict on its settings in its own look's verdict.md");
    // Its second search, named under it: a tune of its own by name, its best, which moves no frame of its look, judged as the look that stands.
    assert.deepEqual(ok(hub.get(id)).input.searches, ["low-kick/swing", "low-kick/swing/actor"], "a variation's searches are its own and those named under it, in the order they run");
    assert.match(hub.tune(id, { by: "owner", search: "low-kick/other" }).body.error, /search: one of low-kick\/swing's \(low-kick\/swing, low-kick\/swing\/actor\)/, "a tune runs no other variation's search");
    ok(hub.tune(id, { by: "owner", search: "low-kick/swing/actor" }));
    await settled();
    assert.deepEqual(facts.filter((f) => f.type === "tuned").map((f) => f.search), ["low-kick/swing", "low-kick/swing/actor"], "each search's end names it");
    assert.deepEqual([step(), readFileSync(join(root, "src/skill.json"), "utf8")], ["change", JSON.stringify(trained)],
      "a best that shows the strips of the look that stands is judged as that look was and written, no looker asked: the head punch's training's best, its strips byte for byte "
        + "those said to look like the motion (a look draws its skill with its actor off), was shown to a fresh looker, refused, and never written, so its fights were never read");
    assert.deepEqual([facts.findLast((f) => f.type === "verdict" && f.candidate).by, facts.findLast((f) => f.type === "changed").by], ["hub", "search"], "the hub says so, and its write is its search's change");
    // A change that moves no frame of its look is judged as those frames were, and no looker is asked: the head punch's hold (06bdea465) drew the four strips said to look like the motion, the hub asked
    // a fresh looker of them, who said they do not (c5f6fa2f8), and its code was refused its next training on that no.
    await change("src/skill.json", JSON.stringify({ ...trained, actor: "posed" }), "its other arm posed: no frame of its look moved");
    assert.deepEqual([step(), ...(({ by, looks, look }) => [by, looks, look === facts.findLast((f) => f.type === "measured").look])(facts.findLast((f) => f.type === "verdict"))], ["change", "hub", false, true],
      "a look kept that shows the strips already judged is given the verdict that stands on them, by the hub");
    assert.match(hub.tune(id, { by: "owner", search: "low-kick/other" }).body.error, /search: one of/, "and its code is one a search may tune: refused for its search's name, not for its look");
    await change("src/skill.json", JSON.stringify({ trials: 4, passed: 1, down: 1, value: 0.25, fights: best.value }), "installed: its predictor fitted again, the same in fights");
    await verdict("installed, a kick");
    assert.match(hub.end(id, { by: agent }, "closed").body.error, /not done \(fingerprint, inventory, bank.*say why/, "a task closed before it is installed is not done, and says why");
    ok(hub.take(id, agent));
    assert.match(hub.install(id, { by: agent, run: "bank" }).body.error, /fingerprint, inventory first/, "the runs go in the recipe's order");
    for (const name of ["fingerprint", "inventory", "bank", "fork"]) await install(name);
    assert.deepEqual(stages(), { measure: "done", change: "done", look: "done", tune: "done", mirror: "done", trial: "done", fingerprint: "again", inventory: "again", bank: "done", fork: "done",
      fit: "next", read: "ahead", brings: "ahead", table: "ahead", rate: "ahead", close: "ahead" },
      "where it stands, for the page to draw: its reference fingerprint and inventory to run again on the code it closes on, the fit next");
    ok(hub.take(id, agent));
    assert.match(hub.install(id, { by: agent, run: "fit" }).body.error, /not in PREDICTOR_BANKS/, "a predictor is fitted only from its own bank");
    // Its bank holds the walk the kick is developed with (`with`): a walk's bank on the Warrior's own balance was another fighter's.
    banks = [...banks, ["option-tuned/man/empty,empty+low-kick/swing+walk/staggered"]];
    await change("banks", "its bank named\n", "its bank named in PREDICTOR_BANKS");
    ok(hub.take(id, agent)); ok(hub.install(id, { by: agent, run: "fit" }));
    writeFileSync(join(root, "src/played.mjs"), "// an agent's edit while it runs\n");
    await settled();
    assert.match(git("log", "-1", "--format=%s", "--", "assets/predictors.json"), /its fit run written/, "what a run writes is committed as a change");
    assert.equal(git("status", "--porcelain", "--untracked-files=no"), "M src/played.mjs", "an agent's edit made while it ran is not its writing: left as it is");
    git("checkout", "--", "src/played.mjs");
    assert.match(hub.take(id, agent).body.error, /not measured: src\/played.mjs changed/, "its writing is measured once the agent's edit is undone");
    await settled();
    assert.match(hub.end(id, { by: agent }, "closed").body.error, /not done \(fingerprint, inventory, read, brings, table, rate to run\)/);
    for (const name of ["read", "brings", "table", "rate", "fingerprint", "inventory"]) await install(name);
    assert.deepEqual(fought.slice(2).map((one) => one.skills), [["low-kick/swing", "move/move"], ["move/move"]],
      "the finish plays each of its panel's Warriors holding the skill, then the Warrior itself, against the same opponents");
    assert.deepEqual(facts.findLast((f) => f.type === "ran" && f.run === "rate").rated.fighters[0].against,
      { opponents: ["foe"], bouts: 10, with: [8, 0, 2], without: [2, 0, 8], mean: 0.6, se: 0.267, unmet: [] },
      "each of its bouts is set beside its base's at the same opponent, gap and side; its opponents are its panel's, fixed as it opened: the fighter its trial gave the skill to is not one "
        + "(the head punch's were drawn from the frontier at each reading, and changed under it three times)");
    assert.equal(facts.findLast((f) => f.type === "ran" && f.run === "rate").rated.met, true, "it fights better: better than its base in the same bouts by more than twice the standard error");
    const rated = facts.findLast((f) => f.type === "ran" && f.run === "rate");
    facts.push({ ...rated, rated: { ...rated.rated, met: false } });
    assert.match(hub.end(id, { by: agent }, "closed").body.error, /its finish not met/, "a skill that fights no better is not done");
    assert.equal(stages().rate, "failed", "and its finish shows as failed, not done");
    ok(hub.end(id, { by: agent, note: "its bouts are lost to the same counter whatever the kick" }, "closed"));
    assert.deepEqual([step(), facts.at(-1).met, facts.at(-1).note], ["closed", false, "its bouts are lost to the same counter whatever the kick"],
      "but ends where its agent says why, recorded not met: the head punch's could end only met, or by the owner's word for it");
    ok(hub.end(id, { by: "owner" }, "reopened"));
    await settled();
    facts.splice(facts.indexOf(facts.findLast((f) => f.type === "ran" && f.run === "rate")), 1);
    assert.deepEqual(next(), ["take", "close"], "installed and met, the next call closes it");
    ok(hub.end(id, { by: agent }, "closed"));
    assert.equal(facts.at(-1).met, true, "done: installed and its finish met");
    assert.deepEqual(next(), [null, null], "and closed, it asks nothing");
    assert.equal(step(), "closed");
    assert.ok(Object.values(stages()).every((state) => state === "done"), "closed, every stage done");
    assert.deepEqual(facts.filter((f) => f.type === "ran").map((f) => [f.run, !!f.reference]), [["mirror", false], ...RUNS.filter((one) => !one.of).map((one) => [one.run, !!one.keeps]), ["fingerprint", false], ["inventory", false]],
      "each run ran once in the recipe's order (none another skill's), its mirror a second time at the bouts asked, the first fingerprint and inventory its reference, then each compared with it");
    assert.equal(facts.filter((f) => f.type === "ran" && f.run === "fingerprint").at(-1).moved, true, "the fingerprint's cases moved are its reading, and the task closes on it");

    const said = (f) => [f.type, f.run ?? "", f.of ?? f.by ?? "", f.failed ? "failed" : "", f.kept === undefined ? "" : f.kept, f.did ?? "", f.reverted ? "reverted" : "", f.looks === undefined ? "" : f.looks]
      .filter((x) => x !== "").join(" ");
    assert.deepEqual(facts.filter((f) => f.type !== "tried" && f.type !== "compute").map(said), [
      "skill-task agent",
      "measured baseline failed",
      "changed agent", "measured change", "judged true",
      "verdict looker true",
      // Its fights waited on its motion until a looker said it is the motion: then the hub read them.
      "probed hub",
      // A walk held beside it: its code looked at again, and its look judged again.
      "with agent", "measured baseline", "verdict looker true",
      "changed agent", "measured change", "judged true worse",
      "changed agent", "measured change", "judged true",
      "changed agent", "measured change", "judged true same",
      "changed agent", "measured change", "judged true same",
      "probed agent", "probed agent", "probed agent", "probed agent", "probed agent", "probed agent", "probed agent",
      "changed agent", "measured change", "judged true",
      "verdict looker true",
      "changed agent", "measured change", "judged true worse",
      // A list's probe, asked while that change was measured, played once its measure ended.
      "probed agent",
      "changed agent", "measured change", "judged true",
      "changed agent", "measured change", "judged true",
      "verdict looker true",
      "changed agent", "measured change", "judged true same",
      "reported agent", "changed moved", "measured change", "judged true worse", "verdict looker true", "probed agent",
      "ran mirror agent", "ran mirror agent", "ran trial agent", "verdict looker false", "verdict looker false", "verdict looker true", "tuning agent", "priced", "tuned best", "verdict looker false",
      "changed search", "measured change", "judged true",
      "tuning owner", "priced", "tuned best", "verdict hub false",
      "changed search", "measured change", "judged true same",
      "changed agent", "measured change", "judged true same", "verdict hub false",
      "changed agent", "measured change", "judged true same",
      "verdict looker true",
      "ran fingerprint agent", "ran inventory agent", "ran bank agent", "ran fork agent",
      "changed agent", "measured change", "judged true same",
      "ran fit agent", "changed run", "measured change", "judged true same",
      "ran read agent", "ran brings agent", "ran table agent", "ran rate agent", "ran fingerprint agent", "ran inventory agent",
      "closed agent", "reopened owner", "closed agent",
    ]);
    assert.match(facts.find((f) => f.type === "tuned").stopped, new RegExp(`not raised in ${STALL} readings`), "the hub ended the search on its readings");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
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
test("a fighter holding a skill being developed is not rated until its task closes done", () => {
  const at = new Date().toISOString(), warrior = { body: "man", physique: {}, attributes: {}, loadout: ["empty", "empty"], mind: "option-tuned" };
  const tried = (fighter, skills, games) => ({ type: "tried", at, by: "owner", commit: "", fighter, configuration: { ...warrior, skills }, games });
  const read = (fighter, compute) => ({ type: "compute", at, fighter, compute, noop: 1, method: COMPUTE_METHOD });
  const plays = [tried("foe", ["move/move"], {}), tried("plain", ["move/move"], { foe: [8, 0, 2] }),
    tried("holder", ["move/move", "straight-punch/head"], { foe: [9, 0, 1], plain: [9, 0, 1] }), read("foe", 1), read("plain", 2), read("holder", 3)];
  const opened = { type: "skill-task", at, by: "agent", task: "t", hub: "hub", body: "man", variation: "straight-punch/head", cell: "punch", panel: ["plain", "foe"] };
  const closed = (met) => ({ type: "closed", at, by: "agent", task: "t", met });
  assert.deepEqual(strongest(plays, "man"), ["holder", "plain", "foe"], "no task on its skill: a fighter like any other");
  assert.deepEqual(strongest([...plays, opened], "man"), ["plain", "foe"], "its skill's task open: it is the task's reading, on no panel");
  assert.deepEqual(strongest([...plays, opened, closed(false)], "man"), ["plain", "foe"], "closed not met: its skill does not work, and it is still none");
  assert.deepEqual(strongest([...plays, opened, closed(true)], "man"), ["holder", "plain", "foe"], "closed done: rated");
  assert.deepEqual(ratingHistory([...plays, opened]).filter((point) => point.fighter === "holder"), [], "nor has it a point on the ratings over time");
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

// A task's probe asked a minute after two sets of lapses waited an hour and a quarter behind them, and a set asked could not be withdrawn.
test("a probe passes a job of no lane that waits, and a job withdrawn while it waits never runs", async () => {
  const run = scheduler(2), started = [], ends = [];
  const job = (name) => () => { started.push(name); return new Promise((done) => ends.push(done)); };
  run(job("measure a"), "a");
  run(job("lapses one"));
  const withdraw = run(job("lapses two"));
  run(job("measure b"), "b");
  run(job("probe a"), "a probe", "probes");
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(started, ["measure a", "probe a"], "the probe passes the lapses waiting on the measure; the measure asked after them waits");
  assert.equal(withdraw(), true, "a job waiting is withdrawn");
  for (const end of ends.splice(0)) end();
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(started, ["measure a", "probe a", "lapses one"], "then the lapses run alone");
  ends.shift()();
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(started, ["measure a", "probe a", "lapses one", "measure b"], "and the one withdrawn never runs");
  for (const end of ends.splice(0)) end();
});

// A run probe asked while one set of lapses played and a second waited behind it waited forty minutes more: the second set took its turn first.
test("a probe asked behind a waiting job of no lane runs before it once the one running ends", async () => {
  const run = scheduler(2), started = [], ends = [];
  const job = (name) => () => { started.push(name); return new Promise((done) => ends.push(done)); };
  run(job("lapses one"));
  run(job("lapses two"));
  run(job("probe a"), "a probe", "probes");
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(started, ["lapses one"], "nothing runs beside a set of lapses");
  ends.shift()();
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(started, ["lapses one", "probe a"], "the probe runs next, though the second set was asked before it");
  ends.shift()();
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(started, ["lapses one", "probe a", "lapses two"], "then the second set");
  for (const end of ends.splice(0)) end();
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

// Upright's mirror lost a fifth of what each moving punch dealt, and nothing a bout kept said how its striker stood as it threw.
test("each strike a bout keeps says how its striker stood as it began", () => {
  const spec = modelSpec("man"), foot = (side) => feetOf(spec).find((one) => one.side === side).end.segment;
  const stood = (z) => ({ centre: { x: 0, y: 0.95, z }, velocity: { x: 0, y: 0, z: 0 }, facing: 0, phase: "stand", own: null, ends: {} });
  const duelist = (id, z, legs = stood(z)) => ({ id, built: { spec }, pool: { total: 1 }, minded: { report: { engagement: null, ended: [] } },
    body: { state: { mind: {} }, commanded: { view: { down: false, root: { rotation: { x: 0, y: 0, z: 0, w: 1 } }, legs, balance: legs,
      segments: { [foot("left")]: { position: { x: 0.2, y: 0.05, z: z + 0.3 } }, [foot("right")]: { position: { x: -0.1, y: 0.05, z } } } } } } });
  const duel = { duelists: { left: duelist("a", 0), right: duelist("b", 3) }, clock: 0, blows: [], verdict: null }, lapses = watchLapses(duel);
  duel.clock = 0.1; lapses.take();
  // It sinks as it throws: what is kept is how it stood as the strike began.
  duel.duelists.left.body.commanded.view.balance.centre.y = 0.8;
  duel.clock = 0.3;
  duel.duelists.left.minded.report.ended = [{ sequence: 0, target: { kind: "body" }, began: 0.1, ended: 0.3, action: "straight-punch/moving", effector: "hand.right", ending: { kind: "landed" }, committed: true }];
  lapses.take();
  assert.deepEqual(lapses.read()[0].ends, [[0.1, "straight-punch/moving", "hand.right", "landed", true, 0, false, [0.3, 0.3, 0.9]]],
    "its feet's stagger and width toward its foe and its centre's height over them, as it began");
});
