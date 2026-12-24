import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { learningWorker } from "../research/learning-worker.mjs";
import { workerJobPool, workerJobs } from "../research/worker-jobs.mjs";
import { lanePool } from "../scripts/lanes.mjs";
import { Worker } from "node:worker_threads";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { BUILD_IDENTITY_FORM } from "../src/core/world/recording.ts";

/**
 * On uncommitted code each process made its own mark, so a worker's recordings carried another
 * build's identity and were refused. Start a process with no inherited identity and verify its
 * worker thread and child process read the one it made. The gate's runs are on committed code,
 * where every process makes the same mark.
 */
test("a build's identity is one for the process, its worker threads and the processes it starts", () => {
  // A process with no identity of its parent's makes one; with a build input not committed, each make differs.
  const module = JSON.stringify(pathToFileURL(fileURLToPath(new URL("../scripts/build-identity.mjs", import.meta.url))).href);
  const script = `
    import { BUILD_IDENTITY } from ${module};
    import { Worker } from "node:worker_threads";
    import { execFileSync } from "node:child_process";
    const thread = await new Promise((done, fail) => {
      const worker = new Worker('import { parentPort } from "node:worker_threads"; import { BUILD_IDENTITY } from ${module}; parentPort.postMessage(BUILD_IDENTITY);', { eval: true });
      worker.once("message", (value) => { void worker.terminate(); done(value); }); worker.once("error", fail);
    });
    const child = execFileSync(process.execPath, ["--input-type=module", "-e", 'import { BUILD_IDENTITY } from ${module}; console.log(BUILD_IDENTITY)'], { encoding: "utf8" }).trim();
    console.log(JSON.stringify({ main: BUILD_IDENTITY, thread, child }));`;
  const env = { ...process.env }; delete env.AUTO_RPG_BUILD_IDENTITY;
  const { main, thread, child } = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", script], { encoding: "utf8", env }).trim().split("\n").at(-1));
  assert.match(main, BUILD_IDENTITY_FORM);
  assert.deepEqual({ thread, child }, { thread: main, child: main });
});

/**
 * Reproduce a background environment failure discarded while no request waits; the next trainer
 * request must receive that failure. Skill outcomes do not establish worker error delivery.
 */
test("idle learning-worker errors survive until the next protocol request", async () => {
  const worker = new EventEmitter(); let posted = false; worker.postMessage = () => { posted = true; };
  const server = learningWorker(worker);
  worker.emit("message", { ready: true, observationSize: 1, actionSize: 1 }); await server.ask(null);
  worker.emit("message", { error: "idle failed between trainer requests" });
  assert.deepEqual(await server.ask({ op: "step", actions: [[0]] }), { error: "idle failed between trainer requests" });
  assert.equal(posted, false);
});

/**
 * Reproduce a rejected posture job leaving its worker message listener alive and preventing child
 * exit. The check asserts every owned worker is terminated before failure reaches the caller.
 * A run's results do not show a worker left alive, only a process that does not end.
 */
test("a reported research job failure closes every worker before rejecting", async () => {
  const workers = [];
  await assert.rejects(workerJobs([0, 1], { lanes: 2, create: () => {
    const worker = new Worker('const {parentPort}=require("node:worker_threads");parentPort.on("message",()=>parentPort.postMessage({error:"research job failed"}));', { eval: true });
    workers.push(worker); return worker;
  } }), /research job failed/);
  assert.equal(workers.length, 2);
  assert.ok(workers.every(worker => worker.threadId === -1));
});


/**
 * Closing a pool left queued promises pending and admitted subsequent work. A run closes its pool
 * once its work is done, so none closes it with work queued.
 */
test("closing research workers settles queued work and refuses work after close", async () => {
  const workers = [];
  const pool = workerJobPool({ lanes: 1, create: () => {
    const worker = new Worker('const {parentPort}=require("node:worker_threads");parentPort.on("message",()=>{});', { eval: true });
    workers.push(worker); return worker;
  } });
  const pending = assert.rejects(pool.run([0, 1]), /worker pool closed/);
  await pool.close(); await pending;
  assert.equal(workers.length, 1);
  assert.equal(workers[0].threadId, -1);
  await assert.rejects(pool.run([2]), /worker pool closed/);
});

/**
 * Every run took every lane of the machine whatever else ran: three measures and three probes of
 * the hub beside a fingerprint and a test run, each on 30 workers of some 200 MB, ran a 64 GB
 * machine out of memory and the hub was killed. Verify a lane two takers share goes to only one
 * until it is freed and then becomes available again. A run's results do not show how many
 * workers the machine held while it played. A taker waiting wrote and removed a file for each lane at
 * each look, until one was open in another program and a probe of 400 s was lost: verify it writes none.
 */
test("a machine's lane is held by one taker at a time", async () => {
  const folder = mkdtempSync(join(tmpdir(), "lanes-"));
  try {
    const lanes = lanePool({ folder, lanes: 1 }), first = await lanes.take();
    assert.equal(readFileSync(join(folder, "0"), "utf8"), String(process.pid));
    const waiting = new AbortController();
    const before = statSync(folder, { bigint: true }).mtimeNs;
    const taking = lanes.take(waiting.signal);
    assert.equal(statSync(folder, { bigint: true }).mtimeNs, before);
    waiting.abort();
    await assert.rejects(taking, { name: "AbortError" });
    first();
    const second = await lanes.take();
    second();
    assert.deepEqual(readdirSync(folder), []);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

/**
 * A bank's forks grew past the longest string a script holds (some 512 MB), and every fight
 * reading of it failed; its lines are now read from its bytes one at a time. Verify they are the
 * file's: empty lines passed over, the last line without its newline read, text past one byte a
 * character kept whole.
 */
test("a record's lines are read from its bytes, each whole", async () => {
  const { jsonLinesOf } = await import("../research/minds/record.mjs");
  const folder = mkdtempSync(join(tmpdir(), "lines-")), file = join(folder, "fights.jsonl");
  try {
    writeFileSync(file, '{"a":1}\n\n{"b":"côté — 足"}\n{"c":[2,3]}');
    assert.deepEqual([...jsonLinesOf(file)], [{ a: 1 }, { b: "côté — 足" }, { c: [2, 3] }]);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

/**
 * A data version put on main named the game anew, so a bank's forks from before it were read apart
 * from those after, and a rating's bouts were not found again, though no fighter there played
 * otherwise (observed 2026-12-22). Verify the game is named by the assets in place and by the code
 * that reads the versions, and by no version nor the list of them.
 */
test("a data version is none of the files a bank's game is named by", async () => {
  const { gameFilesNow } = await import("../research/minds/record.mjs");
  const files = [...gameFilesNow()];
  assert.ok(["src/minds/catalog/versioned.ts", "assets/minds/state-value.json"].every((file) => files.includes(file)));
  assert.deepEqual(files.filter((file) => /versions\/|data-versions/.test(file)), []);
});

/**
 * The hub's rated bouts write their decisions to the fight record, some 30 MB a rating, so it prunes
 * them by a budget for each body and loadout. Verify a group past its budget loses the pairings of a
 * fighter the game refuses first, then the oldest, and that another group and the measuring
 * command's matchups are left as they are.
 */
test("the hub's recorded pairings past their group's budget are deleted, the refused first, then the oldest", async () => {
  const { pruneRecord } = await import("../research/minds/record.mjs");
  const record = mkdtempSync(join(tmpdir(), "record-"));
  const matchup = (name, key, bytes, age) => {
    const file = join(record, name, "machine.jsonl.gz");
    mkdirSync(join(record, name));
    writeFileSync(file, Buffer.concat([gzipSync(`{"key":"${key}"}\n`), Buffer.alloc(bytes)]));
    utimesSync(file, age, age);
  };
  try {
    matchup("a_v_b", "hub/0/a v b", 1000, 100);
    matchup("a_v_c", "hub/0/a v c", 1000, 200);
    matchup("a_v_d", "hub/0/a v d", 1000, 300);
    matchup("a_v_old", "hub/0/a v old", 1000, 400);
    matchup("e_v_f", "hub/0/e v f", 1000, 50);
    matchup("measured", "measuring/0/option-tuned/man/empty,empty v option-tuned/man/empty,empty", 5000, 10);
    const deleted = await pruneRecord({ protocol: "hub", record, budget: 2500, groupOf: (ids) => ids.includes("e") ? "other" : "man", doomed: (ids) => ids.includes("old") });
    assert.deepEqual(deleted.sort(), ["a_v_b", "a_v_old"]);
    assert.deepEqual(readdirSync(record).sort(), ["a_v_c", "a_v_d", "e_v_f", "measured"]);
  } finally { rmSync(record, { recursive: true, force: true }); }
});

/**
 * A data version takes of each fit its compact refit where it reads better than naive, whatever the
 * retired asset in place reads: a refit that loses to a constant would price the game worse than
 * the constant does, so there its naive form is taken. Verify a refit above naive is taken even
 * below the asset, a naive form where the refit reads no better, and the asset only where the fit
 * makes no naive form.
 */
test("a data version takes a refit above naive, a naive form where the refit is no better, else the asset", async () => {
  const { chosen } = await import("../hub/predictors.mjs");
  assert.equal(chosen({ inPlace: { score: 0.1 }, refit: { score: 0.3 } }), "refit");
  assert.equal(chosen({ inPlace: { score: -9 }, refit: { score: -0.1 }, naive: { score: -0.01 } }), "naive");
  assert.equal(chosen({ inPlace: { score: -9 }, refit: { score: -0.1 } }), null);
  assert.equal(chosen({ inPlace: { score: 0.4 }, refit: { score: 0.3 }, naive: { score: 0 } }), "refit");
  assert.equal(chosen({ inPlace: { score: 0.4 }, refit: { score: -0.1 }, naive: { score: -0.2 } }), "naive");
  assert.equal(chosen({ inPlace: { score: null }, refit: { score: 0.2 } }), "refit");
});

/**
 * The game's list of data versions is written by the predictors run, never by hand, and a version
 * is named by its assets' content. Verify a version's assets are written under its name, the same
 * assets name the same version and are listed once, a second version is listed after the first, some
 * of a version's assets, or assets of versions apart, make the version they would written alone, a
 * key is named once, a content whose first eight digits hold no letter (15, below) is named by eight
 * that do, as an object lists a key of digits alone first, a hub that loaded the list before a
 * version was made is told which it has not read (it left a rated fighter off the frontier), and the
 * list in the game is the one the run writes, so the run's next write moves only its own lines.
 */
test("a data version is named by its assets, written under that name and listed after those before it", async () => {
  const { unread, versionOf, versionsText, writeVersion, VERSIONS } = await import("../hub/versions.mjs");
  const root = mkdtempSync(join(tmpdir(), "versions-")), list = join(root, "list.ts");
  try {
    const first = writeVersion([["walk-arrival-time", { a: 1 }], ["fall-rate", { b: 2 }]], root, list);
    assert.match(first, /^[0-9a-f]{8}$/);
    assert.equal(writeVersion([["fall-rate", { b: 2 }], ["walk-arrival-time", { a: 1 }]], root, list), first);
    const second = writeVersion([["fall-rate", { b: 3 }]], root, list);
    assert.notEqual(second, first);
    assert.deepEqual(JSON.parse(readFileSync(join(root, "assets/minds/versions", first, "walk-arrival-time.json"), "utf8")), { a: 1 });
    assert.equal(readFileSync(list, "utf8"), versionsText([`fall-rate@${first}`, `walk-arrival-time@${first}`, `fall-rate@${second}`]));
    const loaded = { [`fall-rate@${first}`]: 0, [`walk-arrival-time@${first}`]: 0 };
    assert.deepEqual(unread(loaded, list), [`fall-rate@${second}`]);
    assert.deepEqual(unread({ ...loaded, [`fall-rate@${second}`]: 0 }, list), []);
    const part = versionOf([`walk-arrival-time@${first}`], root, list);
    assert.equal(part, writeVersion([["walk-arrival-time", { a: 1 }]], root, list), "some of a version's assets: the version they make");
    const both = versionOf([`walk-arrival-time@${first}`, `fall-rate@${second}`], root, list);
    assert.equal(both, writeVersion([["walk-arrival-time", { a: 1 }], ["fall-rate", { b: 3 }]], root, list), "assets of versions apart: the version they make");
    assert.match(writeVersion([["fall-rate", { b: 15 }]], root, list), /[a-f]/);
    assert.throws(() => versionOf([`foe-movement@${first}`], root, list), /no asset foe-movement@/);
    assert.throws(() => versionOf([`fall-rate@${first}`, `fall-rate@${second}`], root, list), /fall-rate named twice/);
    const held = [...readFileSync(VERSIONS, "utf8").matchAll(/^ {2}"([a-z-]+@[0-9a-f]+)": \(\) =>$/gm)].map((match) => match[1]);
    assert.equal(readFileSync(VERSIONS, "utf8"), versionsText(held));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

/**
 * A data version too large to ship was rated once and then refused by every panel, since the game
 * lists only committed ones. Verify a local version is written apart and leaves the game's list
 * alone, may take a local version's assets where a listed one is refused them, and is read, after
 * every listed one, by a thread that asks for the local ones and by no other.
 */
test("a local data version is kept out of the game's list, and read only by a thread that asks for it", async () => {
  const { listLocal, refusedHereAlone, versionOf, versionsText, writeVersion } = await import("../hub/versions.mjs");
  const root = mkdtempSync(join(tmpdir(), "versions-")), list = join(root, "list.ts");
  const game = "../src/minds/catalog/data-versions.ts";
  try {
    writeFileSync(list, versionsText([]));
    const whole = writeVersion([["walk-arrival-time", { a: 1 }], ["fall-rate", { b: 2 }]], root, null);
    const part = versionOf([`fall-rate@${whole}`], root, null);
    assert.equal(readFileSync(list, "utf8"), versionsText([]), "the list is as it was");
    // The hub's cleanup deletes a deleted Mind's rows first: it took a local version's fighter for one, which the game refuses alike, and one on a version listed since the hub started.
    const since = writeVersion([["fall-rate", { b: 4 }]], root, list), alone = (held) => [whole, since, "00000000", undefined].map((version) => refusedHereAlone(version, held, root, list));
    assert.deepEqual(alone({}), [true, true, false, false]);
    assert.deepEqual(alone({ [`fall-rate@${since}`]: 0 }), [true, false, false, false], "one the hub has read is refused for some other reason");
    assert.throws(() => versionOf([`fall-rate@${whole}`], root, list), /no asset fall-rate@/, "a listed version takes no local asset");
    const listed = Object.keys((await import(game)).VERSION_DATA), hook = listLocal(root);
    try {
      const { VERSION_DATA } = await import(`${game}?local`);
      const versions = [[part, ["fall-rate"]], [whole, ["fall-rate", "walk-arrival-time"]]].sort(([a], [b]) => a < b ? -1 : 1);
      assert.deepEqual(Object.keys(VERSION_DATA), [...listed, ...versions.flatMap(([version, keys]) => keys.map((key) => `${key}@${version}`))]);
      assert.deepEqual(await VERSION_DATA[`walk-arrival-time@${whole}`](), { a: 1 });
      assert.ok(await VERSION_DATA[listed[0]](), "a listed version's asset is read as before");
      // As a traced bout's thread reads it, after the tracing hooks, which hand a module on as bytes: once, every listed version was lost there.
      const at = (path) => JSON.stringify(new URL(path, import.meta.url).href);
      const traced = await new Promise((done, fail) => {
        const worker = new Worker(`import { parentPort } from "node:worker_threads";
          await import(${at("../research/minds/trace-hooks.mjs")});
          (await import(${at("../hub/versions.mjs")})).listLocal(${JSON.stringify(root)});
          parentPort.postMessage(Object.keys((await import(${at(game)})).VERSION_DATA));`, { eval: true });
        worker.once("message", (value) => { void worker.terminate(); done(value); }); worker.once("error", fail);
      });
      assert.deepEqual(traced, Object.keys(VERSION_DATA));
    } finally { hook.deregister(); }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

/**
 * The option life correction is read by the Mind as what an Option brings on average, so it is
 * scored by squared error (the loss it is fitted by), not distance, and read as the game reads it:
 * the life its trees read, or the priced rate and their correction, none less than none, over the
 * Option's seconds. Verify the score of each is its weighted squared error against the price's,
 * clamped at none.
 */
test("the option life correction is scored by its squared error as the game reads it, life or correction, clamped at none", async () => {
  const { lifeLaid, readBrings } = await import("../research/minds/option-life-correction-fit.mjs");
  const root = (dealt, priced, weight) => ({ x: [0], down: false, held: true, kind: "a", seconds: 2, weight, dealt, taken: 0, priced: { dealt: priced, taken: 0 } });
  const roots = lifeLaid([root(4, 2, 1), root(0, 2, 3)]);
  const { score } = readBrings({ dealt: "up", taken: "none" }, roots, (trees) => trees === "up" ? 1 : -5, () => {});
  // Corrected: dealt (1 + 1) * 2 = 4 and 4; taken max(0, 0 - 5) * 2 = 0 and 0. Priced: 2 and 2, taken 0.
  assert.equal(score, 1 - (1 * 0 ** 2 + 3 * 4 ** 2) / (1 * 2 ** 2 + 3 * 2 ** 2));
  // Read as the life itself: dealt max(0, 1) * 2 = 2 and 2, taken max(0, -5) * 2 = 0.
  const life = readBrings({ reads: "the life", dealt: "up", taken: "none" }, roots, (trees) => trees === "up" ? 1 : -5, () => {});
  assert.equal(life.score, 1 - (1 * 2 ** 2 + 3 * 2 ** 2) / (1 * 2 ** 2 + 3 * 2 ** 2));
});

/**
 * The life an Option brings is read by what the Option is, its kind and its own numbers, so one the
 * record never saw is priced as one like it, never left unread: an unseen kind reads its numbers
 * with the kind at -1. Verify an Option of a kind the trees were fitted on, and one of a kind they
 * were not, each get a finite reading from the trees, its kind placed as the asset lists it.
 */
test("an Option the life trees never saw is read by its kind and its own numbers, an unseen kind at -1", async () => {
  const { optionPlaces } = await import("../src/minds/option/predictions/option-life-correction.ts");
  const { treesAt } = await import("../src/minds/option/predictions/value/boosted-trees.ts");
  const value = { reads: "the life", kinds: ["walk", "strike"] };
  const option = (kind, name) => ({ kind, name: () => name });
  assert.deepEqual(optionPlaces(value)(option("strike", "kick never seen"))(0), [1]);
  assert.deepEqual(optionPlaces(value)(option("cartwheel", "cartwheel"))(0), [-1]);
  assert.deepEqual(optionPlaces({ ...value, options: ["jab"] })(option("strike", "jab"))(0), [1, 0]);
  // Trees over [seconds, kind]: a strike reads more, an unseen kind as the least known.
  const trees = { base: 0.01, trees: [[[1, 0.5, 1, 2], [0.001], [0.02]]] };
  for (const kind of ["strike", "cartwheel"]) {
    const read = treesAt(trees, [1.2, ...optionPlaces(value)(option(kind, "never seen"))(0)]);
    assert.ok(Number.isFinite(read) && read > 0, `${kind} read ${read}`);
  }
});

/**
 * A trial of forests whose leaves hold several answers split some rows twice in one level, so its
 * trees two levels deep fitted worse than one-split ones, and a worse form was nearly taken for it.
 * Verify one such tree learns what no one split can (the first answer needs both features), that
 * the forest an asset keeps reads what was fitted on both sides of each cut, and that a leaf no
 * split reaches is read as the one grown there.
 */
test("a tree whose leaves hold several answers learns two features together, and is read from its bytes as it was grown", async () => {
  const { growJoint, packedJoint } = await import("../research/minds/joint-trees.mjs");
  const { jointAt } = await import("../src/core/data/joint-trees.ts");
  const { unpackedTrees } = await import("../src/core/data/heap-trees.ts");
  const X = [], ys = [[], []];
  for (let a = 0; a <= 20; a++) for (let b = 0; b <= 20; b++) {
    X.push(a, b, 7);
    ys[0].push(a > 10 && b > 10 ? 1 : 0);
    ys[1].push(a > 10 ? -2 : 1);
  }
  const n = ys[0].length, settings = { rounds: 1, rate: 1, depth: 2, minLeaf: 20, lambda: 0, steps: 32 };
  const model = growJoint(X, n, 3, Array(n).fill(3), ys, settings), { trees } = unpackedTrees({ trees: packedJoint(model) });
  for (let i = 0; i < n; i++) jointAt(trees, X.slice(3 * i, 3 * i + 3)).forEach((read, k) =>
    assert.ok(Math.abs(read - ys[k][i]) < 0.03, `answer ${k} at ${X.slice(3 * i, 3 * i + 2)}: ${read}, not ${ys[k][i]}`));
  assert.equal(packedJoint(model, 0).bytes, "");
  assert.deepEqual(jointAt(unpackedTrees(packedJoint(model, 0)), [20, 20, 7]).map((one) => Number(one.toFixed(2))), [0.23, -0.43], "no tree reads each answer's mean");
});

/**
 * A fitted asset holds at most a few KB (the owner: "at most the models should be a few KB"; "a
 * tree should be much less than 1KB"): each tree three levels deep in heap order as bytes, a split
 * a byte of its feature and one of its cut's place, a leaf 16 bits, 30 bytes a tree. Verify a
 * forest packed so reads what it read within its leaves' grain, at features on both sides of every
 * cut and with a leaf above the deepest level, and one kept in heap order as numbers reads so too;
 * a fit keeps the count of trees that reads best held out within the budget; a fit whose asset is
 * past the budget with no tree is refused; and an asset with no trees at all (a table, the ground's
 * tries) is kept whole within a budget of its own, and refused past it.
 */
test("a fitted asset keeps its trees in heap order as bytes, stops them where held out reads best, and is refused past its budget", async () => {
  const { BUDGET, heldOutBest, keyMeans, packed, sizeOf, TABLE_BUDGET } = await import("../research/minds/compact.mjs");
  const { treesAt } = await import("../src/minds/option/predictions/value/boosted-trees.ts");
  const { heapTrees, unpackedTrees } = await import("../src/core/data/heap-trees.ts");
  const { fitOne } = await import("../research/minds/fits.mjs");
  const forest = { base: 0.123456, trees: [
    [[2, 1.50001, 1, 2], [0, 0.3, 3, 4], [1, -0.2, 5, 6], [0.1], [0.37], [-0.21], [2, 2.5, 7, 8], [0.05], [0.9]],
    [[0, 0.1, 1, 2], [0.0111111], [-0.3]],
  ] };
  const near = { base: 0.123, trees: forest.trees };
  const bytes = packed(forest), grain = 2 * bytes.scale;
  assert.equal(Buffer.from(bytes.bytes, "base64").length, 2 * 30, "a tree three levels deep is 30 bytes");
  for (const a of [-1, 0.1, 0.2, 0.3, 1]) for (const b of [-1, -0.2, 0, 2]) for (const c of [0, 1.5, 2, 2.5, 3]) {
    assert.ok(Math.abs(treesAt(unpackedTrees(bytes), [a, b, c]) - treesAt(near, [a, b, c])) <= grain, `at ${a}, ${b}, ${c}`);
  }
  const heap = { base: 0.5, depth: 1, cuts: [[1]], heap: [0, 0, 0.25, 0.75] };
  assert.deepEqual([0, 2].map((a) => treesAt(heapTrees(heap), [a])), [0.75, 1.25]);
  assert.deepEqual(unpackedTrees({ keep: [1, 2], forest: bytes }).keep, [1, 2]);
  const plain = { a: [1, { b: 2 }] };
  assert.equal(unpackedTrees(plain), plain, "a value with no forest in heap order is given as it is");
  const means = unpackedTrees(keyMeans(4, [0, 1, 2], [0.5, 1.5, 2.5]));
  [0, 1, 2].forEach((key) => assert.ok(Math.abs(treesAt(means, [0, 0, 0, 0, key]) - [0.5, 1.5, 2.5][key]) < 1e-4));
  const big = { base: 0, trees: Array(400).fill(forest.trees[0]) }, make = (count) => ({ origin: "o", rate: packed(big, count) });
  const treesOf = (asset) => Buffer.from(asset.rate.bytes, "base64").length / 30;
  const best = heldOutBest(make, 400, (asset) => -Math.abs(treesOf(asset) - 12));
  assert.equal(best.count, 10, "read at counts five apart, the nearest the best");
  const most = heldOutBest(make, 400, treesOf);
  assert.ok(sizeOf(most.asset) <= BUDGET && most.count >= 80, `${most.count} trees of 30 bytes within the budget`);
  assert.throws(() => heldOutBest((count) => ({ origin: "o".repeat(BUDGET), rate: packed(big, count) }), 3, () => 0), /past the/);
  assert.equal(heldOutBest(() => ({ origin: "o".repeat(BUDGET) }), 3, () => 0).count, 0, "a table is kept whole");
  assert.throws(() => heldOutBest(() => ({ origin: "o".repeat(TABLE_BUDGET) }), 3, () => 0), /past the/);
  const fit = (asset) => ({ key: "probe", name: "a probe", asset: "assets/minds/no-such-probe.json",
    fit: () => ({ make: () => asset }), inPlace: () => ({ score: 0.5, rows: 1 }) });
  const quiet = { write: false, each: false, say: () => {} };
  assert.equal((await fitOne(fit({ origin: "o".repeat(BUDGET) }), { matchups: [] }, quiet)).refit.trees, 0);
  assert.equal((await fitOne(fit({ origin: "o" }), { matchups: [] }, quiet)).refit.score, 0.5);
});

/**
 * The foe pressure is read on the hub's rated bouts from their record rows, as it was fitted from
 * saved strike bouts. Verify a root is a moment of its side: the foe's body striking, the life the
 * side lost by each horizon, and none within the unsettled seconds after a fall or with no phase.
 */
test("a record row's roots are the foe pressure's moments, a fall's unsettled ones and the unsensed left out", async () => {
  const { exposuresOf, rowMomentsOf, PRESSURE_HORIZONS } = await import("../research/minds/rows.mjs"), { downRates } = await import("../research/minds/pressure-fit.mjs");
  const root = (side, t, posture, phase) => ({ side, t, reading: { posture, phase, apart: 1.5, at: [0, 0], foeAt: [1.5, 0], velocity: [0.5, 0], foeVelocity: [-1, 0.25] } });
  const row = { end: 40, lives: [[0, 1, 1], [5, 0.8, 1], [12, 0.7, 1], [30, 0, 1]], sides: { left: { body: "small" }, right: { body: "big" } },
    roots: [root("left", 1, "standing", "striking"), root("right", 1, "standing", "idle"), root("left", 2, "standing", null), root("left", 20, "lying", "striking"), root("left", 21, "lying", "striking")] };
  const followed = (lives, end, side, t, h) => { const at = (w) => lives.findLast(([c]) => c <= w); return { taken: side === "left" ? at(t)[1] - at(Math.min(t + h, end))[1] : 0 }; };
  const moments = rowMomentsOf(row, (side) => side.body, followed, () => 0);
  assert.deepEqual(moments.map((one) => [one.striker, one.struck, one.phase]), [["big", "small", "striking"], ["small", "big", "idle"]]);
  assert.equal(moments[0].lost[PRESSURE_HORIZONS.indexOf(10)], 0.19999999999999996);
  assert.deepEqual(moments[0].velocity, [1.5, 0.25], "closing at both bodies' speeds, crossing at the foe's");
  // 2026-12-22: a compact pressure with no cost of lying priced a second down by the foe's hardest strike, not by what was lost.
  const down = downRates(exposuresOf(row, followed, () => 0));
  assert.deepEqual(down, { lying: { seconds: 20, lost: 0.7, rate: 0.7 / 20 }, any: { seconds: 20, lost: 0.7, rate: 0.7 / 20 } });
});

/**
 * 2026-12-22: a kick was priced at 0.85 s and lived 1.39, its reading ended at its release, while it still held the legs and
 * trunk for 0.64 s and was hit most. Verify a kick is read until its foot is free, and a punch, whose limb the next takes, to its release.
 * 2026-12-22: a fighter threw 34 punches a bout and its outcomes were fitted to 5 of them, a strike begun beside a walk read as
 * no one's, the root naming the walk alone. Verify it is read as one the root names is, and a second straight after as its own.
 */
test("a kick's outcome is read until its foot is free, a punch's to its release", async () => {
  const { strikesOf } = await import("../research/minds/rows.mjs");
  const strike = (limb, name, chosen = [0, 0], again = false) => {
    const at = (t, phase, ran) => ({ side: "left", t, ran, until: t + 0.5, reading: { apart: 1, range: 1, at: [0, 0], foeAt: [1, 0], velocity: [0, 0], foeVelocity: [0, 0], around: 0,
      foeShape: [], foeDown: false, down: false, striker: { effectors: [], bases: [], live: phase ? [[limb, name, phase]] : [], last: null } } });
    const row = { end: 9, options: [`${name} ${limb}`, "guard"], lives: [[0, 1, 1], [0.8, 0.9, 1]], sides: { left: { entrant: "a" }, right: { entrant: "b" } },
      roots: [at(0, null, chosen), at(0.25, "commit", chosen), at(0.5, "release", [1, 0]), ...again ? [at(0.75, "commit", [1, 0])] : [], at(1, null, [1, 0])] };
    return strikesOf(row, (one) => one.reading, () => 0).map(({ by, seconds, taken }) => [by, seconds, Number(taken.toFixed(3))]);
  };
  assert.deepEqual(strike("foot.right", "low-kick"), [["a", 1, 0.1]]);
  assert.deepEqual(strike("hand.right", "straight-punch/moving"), [["a", 0.5, 0]]);
  assert.deepEqual(strike("hand.right", "straight-punch/moving", [1, 0]), [["a", 0.5, 0]]);
  assert.deepEqual(strike("hand.right", "straight-punch/moving", [1, 0], true), [["a", 0.5, 0], ["a", 0.5, 0.1]]);
});

/**
 * The walk times were fitted on walks to one strike's window that came to its strike with no other
 * window between, which are the quick ones: they priced a walk at 0.35 s where the fighter's next
 * strike came 1.6 s on (`option-c2781a`'s bouts of December 2026).
 */
test("a walk's seconds run until a strike is on offer, whichever window it went to between, one cut off by a fall counted", async () => {
  const { walksOf } = await import("../research/minds/rows.mjs"), { waited } = await import("../research/minds/walk-fit.mjs");
  const options = ["run to straight-punch hand.left's window", "run to low-kick foot.left's window"], line = (option, kind) => [option, 0, kind, 0, 0, 0, 0, 0, 0, 0, 1, 0];
  const root = (t, option, others = [], posture = "standing") => ({ side: "left", t, ran: [option, 0], lines: [line(option, "walk"), ...others],
    reading: { posture, foePosture: "standing", at: [0, 0], velocity: [.5, 0], foeVelocity: [0, 0] } });
  const roots = [root(0, 0), root(.5, 1), root(1.5, 1, [line(2, "strike")]), root(3, 0), root(4, 0, [], "lying")];
  const walks = walksOf({ options, roots, end: 9 }, () => ({ x: [1], ux: 1, uz: 0 }));
  assert.deepEqual(walks.map(({ seconds, arrived }) => [seconds, arrived]), [[1.5, true], [1, true], [1, false]]);
  assert.deepEqual(waited(walks.map((walk) => ({ ...walk, held: false }))).map(({ seconds }) => seconds), [1.5, 1, 2.75], "3.5 s walked over 2 arrivals is 1.75 s more");
});

/**
 * A root's Option on offer that one of its lines holds the same of is written as that line's place,
 * which cut a fight-record row by about a tenth. Verify every fit reads it back as the Option it was:
 * a place read as its line's kind to taken, an Option written whole read as written.
 */
test("a root's Option on offer kept as its line's place is read as the Option", async () => {
  const { readingOf } = await import("../research/minds/record.mjs");
  const lines = [[0, 0, "strike", 0, 0.4, 0.1, 0.02, 0.05, 3, 0.2, null, null, 0.1, 0.02], [1, 2, "walk", 1, 1.5, 0, 0.01, -0.01, 1, 0, 1.2, -0.3, 0, 0.01]];
  const read = readingOf({ reading: { offered: [1, ["guard", 0, 0.8, 0, 0], 0] }, lines });
  assert.deepEqual(read.offered, [{ kind: "walk", open: true, duration: 1.5, dealt: 0, taken: 0.01 }, { kind: "guard", open: false, duration: 0.8, dealt: 0, taken: 0 },
    { kind: "strike", open: false, duration: 0.4, dealt: 0.1, taken: 0.02 }]);
});

/**
 * The fits read the record while the hub plays bouts that append rows to it, a gzip member a row,
 * so a reader can meet a row half written; and one read stopped the predictors run that met it.
 * Verify a file read as its last row is still being appended gives every row once, and one whose
 * last row stays cut short fails naming the file.
 */
test("the record's rows are read whole while a row is appended, and a row cut short for good fails naming its file", async () => {
  const { rowsIn } = await import("../research/minds/record.mjs");
  const folder = mkdtempSync(join(tmpdir(), "rows-")), file = join(folder, "host.jsonl.gz");
  const member = (key) => gzipSync(JSON.stringify({ key }) + "\n"), last = member("c");
  try {
    writeFileSync(file, Buffer.concat([member("a"), member("b"), last.subarray(0, last.length - 6)]));
    const reading = (async () => { const keys = []; for await (const row of rowsIn(folder)) keys.push(row.key); return keys; })();
    setTimeout(() => writeFileSync(file, Buffer.concat([member("a"), member("b"), last])), 100);
    assert.deepEqual(await reading, ["a", "b", "c"]);
    writeFileSync(file, Buffer.concat([member("a"), last.subarray(0, last.length - 6)]));
    await assert.rejects(async () => { for await (const row of rowsIn(folder)) assert.ok(row); }, /host\.jsonl\.gz cannot be read through/);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

/**
 * The prior is fitted from its lines laid out in blocks (a shared array past 4 GB crosses to a
 * worker cut short), and read as its asset keeps it, in bytes. Verify a prior fitted where the
 * line taken is the one whose first feature is highest reads it held out, its trees and the asset
 * made of them alike, and a line read back is the line laid out.
 */
test("the search-order prior fitted from its laid-out lines reads the line taken, as trees and as its asset", async () => {
  const { priorLaid, fitPrior, readPrior } = await import("../research/minds/prior-fit.mjs");
  const { packed } = await import("../research/minds/compact.mjs");
  const { treesAt } = await import("../src/minds/option/predictions/value/boosted-trees.ts");
  const { unpackedTrees } = await import("../src/core/data/heap-trees.ts");
  let seed = 1;
  const draw = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296, rows = [];
  for (let r = 0; r < 400; r++) {
    const x = [], took = [], sizes = [];
    for (let g = 0; g < 20; g++) {
      const best = Math.floor(draw() * 4);
      for (let k = 0; k < 4; k++) { x.push(k === best ? 1 + draw() : draw(), draw()); took.push(k === best ? 1 : 0); }
      sizes.push(4);
    }
    rows.push({ x: Float32Array.from(x), sizes: Int32Array.from(sizes), targets: { took: Float32Array.from(took) }, weight: 1, held: r % 4 === 0 });
  }
  const laid = priorLaid(rows, 2, ["took"]);
  assert.deepEqual([...laid.X[0].subarray(0, 2)], [...rows[0].x.subarray(0, 2)]);
  const made = fitPrior(laid, 1, ["took"], () => {}, { rounds: 20, depth: 3, rate: .3, minLeaf: 20 }, 1);
  const trees = readPrior(made.targets, laid, ["took"], treesAt, () => {}).score;
  const asset = readPrior(unpackedTrees({ took: packed(made.targets.took) }), laid, ["took"], treesAt, () => {}).score;
  assert.ok(trees > 0.9 && Math.abs(asset - trees) < 1e-3, `the trees read ${trees}, the asset ${asset}`);
});

/**
 * The predictors read the rows the hub's rating bouts record, and a hub started without the switch
 * once recorded none, so its refits read stale bouts. Verify the hub traces unless told `0`, and
 * refuses any other word.
 */
test("the hub's rating bouts record their rows unless AUTO_RPG_HUB_TRACE is 0", async () => {
  const { hubTraces } = await import("../research/minds/record.mjs");
  assert.deepEqual([hubTraces(undefined), hubTraces("1"), hubTraces("0")], [true, true, false]);
  assert.throws(() => hubTraces("yes"), /1 or 0/);
});

/**
 * A refit read every matchup's rows again through the game's code, 2.5 to 3.5 minutes a fit; the
 * rows only grow, so what the fits read of them is kept (`keptRows`) and read on from where it was.
 * Verify the kept rows equal the rows read fresh to the bit (typed arrays, -0 and NaN among them):
 * read whole, kept where nothing changed, read on past the lines kept where a file grew, read
 * again whole where it shrank, the forks read again where the bank changed, and nothing kept with
 * no file to keep it in.
 */
test("a matchup's rows as the fits read them are kept, read on where its files grew and again where they shrank", async () => {
  const { keptRows } = await import("../research/minds/rows-cache.mjs");
  const { rowsIn } = await import("../research/minds/record.mjs");
  const { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } = await import("node:fs");
  const { gzipSync } = await import("node:zlib");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "kept-rows-")), folder = join(dir, "matchup"), file = join(dir, "kept", "matchup.v8");
  try {
    mkdirSync(folder);
    const rowsFile = join(folder, "machine.jsonl.gz"), row = (i) => gzipSync(JSON.stringify({ i, x: [i / 3, -0, i] }) + "\n");
    writeFileSync(rowsFile, Buffer.concat([0, 1, 2].map(row)));
    let reads = 0, forkReads = 0;
    const read = async ({ skip, forks }) => {
      reads++;
      const counts = {}, rows = [];
      for await (const one of rowsIn(folder, { skip, counts })) rows.push({ i: one.i, x: Float32Array.from(one.x), nan: NaN, back: one.x });
      if (forks) forkReads++;
      return { rows, counts, forked: { forkedWalks: [{ n: forkReads }] } };
    };
    const fresh = async () => (await read({ skip: {}, forks: true })).rows;
    const first = await keptRows({ file, folder, read });
    assert.equal(first.read, 3);
    assert.deepStrictEqual(first.rows, await fresh());
    reads = 0;
    const again = await keptRows({ file, folder, read });
    assert.deepStrictEqual([again.read, reads], [0, 0], "nothing changed: nothing read");
    assert.deepStrictEqual(again.rows, await fresh(), "kept to the bit");
    appendFileSync(rowsFile, Buffer.concat([3, 4].map(row)));
    const grown = await keptRows({ file, folder, read });
    assert.equal(grown.read, 2, "only the rows appended are read");
    assert.deepStrictEqual(grown.rows, await fresh());
    const forks = (await keptRows({ file, folder, stamp: "a new bank", read })).forked.forkedWalks[0].n;
    assert.ok(forks > 1, "a bank changed: its forks read again");
    writeFileSync(rowsFile, row(7));
    const shrunk = await keptRows({ file, folder, stamp: "a new bank", read });
    assert.deepStrictEqual([shrunk.read, shrunk.rows.map((one) => one.i)], [1, [7]], "a file shrunk: read again whole");
    assert.equal((await keptRows({ file: null, folder, read })).read, 1, "with no file, read every time");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

/**
 * The rows kept were keyed by the trees of src/ and research/minds/ at HEAD, so every commit to a
 * fit, however far from how a row is read, read every matchup again (3 to 4 minutes), and nothing
 * was kept while either had a change Git did not hold. Verify they are keyed by the files the rows'
 * worker loads alone, by their content: one it loads moves the key, one it does not keeps it
 * (committed or not), and in the repository that worker loads the game's features and how a row
 * is read (`rows.mjs`) but no fit, no boosting and no hub.
 */
test("the rows kept are keyed by what the rows' worker loads, and by nothing else", async () => {
  const { codeOf, ROWS_READ } = await import("../research/minds/rows-cache.mjs");
  const { closureOf, filesAt } = await import("../scripts/closure.mjs");
  const root = mkdtempSync(join(tmpdir(), "rows-code-"));
  try {
    writeFileSync(join(root, "entry.mjs"), 'import { a } from "./read.mjs";\nexport const b = a;\n');
    writeFileSync(join(root, "read.mjs"), "export const a = 1;\n");
    writeFileSync(join(root, "fit.mjs"), "export const c = 1;\n");
    const first = codeOf(root, "entry.mjs");
    assert.match(first, /^[0-9a-f]{16}$/);
    writeFileSync(join(root, "fit.mjs"), "export const c = 2;\n");
    assert.equal(codeOf(root, "entry.mjs"), first, "a module the worker does not load");
    writeFileSync(join(root, "read.mjs"), "export const a = 2;\n");
    assert.notEqual(codeOf(root, "entry.mjs"), first, "a module it loads");
    assert.equal(codeOf(root, "none.mjs"), null);
  } finally { rmSync(root, { recursive: true, force: true }); }
  const loaded = closureOf([ROWS_READ], filesAt(fileURLToPath(new URL("..", import.meta.url))));
  for (const file of ["research/minds/rows.mjs", "src/minds/option/predictions/option-life-correction.ts", "src/minds/option/predictions/value/state-value.ts"])
    assert.ok(loaded.has(file), `${file} is read by`);
  for (const file of ["research/minds/fits.mjs", "research/minds/option-life-correction-fit.mjs", "research/minds/boosted-trees.mjs", "research/minds/compact.mjs", "hub/server.mjs"])
    assert.ok(!loaded.has(file), `${file} is no part of how a row is read`);
});

/**
 * Millions of the fits' items as objects held 1.4 KB each, their columns 0.2 to 0.4 KB (a state
 * value's state). Verify items of every sort the fits read (numbers with -0 and NaN, flags, names,
 * lists of numbers and of objects, typed arrays, keys missing, null and undefined, a list of unlike
 * values) come back from their columns to the bit, whole, joined from parts with other keys, with a
 * column more, through V8's writing, and through the array methods a fit reads them by.
 */
test("the fits' items held as columns come back to the bit", async () => {
  const { columnsIn, columnsOf, joinColumns, keptColumns, rowsOf, sameColumn, valueAt, withColumns } = await import("../research/minds/columns.mjs");
  const { serialize, deserialize } = await import("node:v8");
  const items = [
    { x: [1 / 3, -0, NaN], name: "jab", down: true, after: [{ dealt: 0.1, taken: 0 }, { dealt: 0.2, taken: null }], lines: Float32Array.of(1.5, 2), to: null },
    { x: [2, 3, 4], name: "hook", down: false, after: [], lines: Float32Array.of(), to: { x: 1 }, only: "here", mixed: 1 },
    { x: [], name: undefined, down: false, after: [{ dealt: 5, taken: 6 }], lines: Float32Array.of(7), to: undefined, mixed: "a" },
  ];
  const back = (column) => Array.from({ length: column.n }, (_, i) => valueAt(column, i));
  assert.deepStrictEqual(back(columnsOf(items)), items);
  assert.deepStrictEqual(back(deserialize(serialize(columnsOf(items)))), items, "through V8's writing");
  const other = [{ x: [9], extra: "e", after: [{ dealt: 1, taken: 2 }] }];
  assert.deepStrictEqual(back(joinColumns([columnsOf(items), columnsOf([]), columnsOf(other)])), [...items, ...other], "joined");
  for (const value of [0.5, -0, true, "a", null, undefined]) assert.deepStrictEqual(sameColumn(value, 3), columnsOf([value, value, value]), String(value));
  assert.deepStrictEqual(back(joinColumns([columnsOf([{ x: [] }]), columnsOf([{ x: [1] }])])), [{ x: [] }, { x: [1] }], "a part of empty lists joined");
  const marked = withColumns(columnsOf(items), { held: columnsOf([true, false, true]), name: columnsOf(["a", "b", "c"]) });
  assert.deepStrictEqual(back(marked), items.map((one, i) => ({ ...one, held: i !== 1, name: "abc"[i] })));
  assert.deepStrictEqual(back(keptColumns(columnsOf(items), Uint8Array.of(1, 0, 1))), [items[0], items[2]], "those kept");
  assert.deepStrictEqual(back(keptColumns(columnsOf(items), Uint8Array.of(0, 1, 0))), [items[1]]);
  const rows = rowsOf(columnsOf(items));
  assert.ok(Array.isArray(rows));
  assert.deepStrictEqual([rows.length, rows[1], rows.at(-1), [...rows], rows.map((one) => one.name), rows.filter((one) => one.down)], [3, items[1], items[2], items, ["jab", "hook", undefined], [items[0]]]);
  const seen = [];
  rows.forEach((one, i) => seen.push(i));
  assert.deepStrictEqual([seen, rows.slice(1).length, rows.flatMap((one) => one.x).length, rows.some((one) => one.to === null)], [[0, 1, 2], 2, 6, true]);
  assert.equal(rows.reduce((sum, one) => sum + one.x.length, 0), 6);
  const column = columnsOf(items);
  assert.equal(columnsIn(rowsOf(column)), column, "a list read from columns gives them");
  assert.throws(() => { rows[0] = 1; }, /read only/);
});

/**
 * The fits read their items as columns (`rowsOf`) where they read objects. Verify the state value's
 * forests fitted to states read from columns equal those fitted to the same states as objects, to
 * the bit, and so read the same score held out.
 */
test("the state value fitted to its states as columns equals it fitted to them as objects", async () => {
  const { fitValue, readValue } = await import("../research/minds/value-fit.mjs");
  const { HORIZONS } = await import("../research/minds/rows.mjs");
  const { columnsOf, rowsOf } = await import("../research/minds/columns.mjs");
  const F = 4, states = Array.from({ length: 3000 }, (_, i) => {
    const x = Array.from({ length: F }, (_, f) => Math.sin(i * 1.7 + f * 3.1));
    return { x, after: HORIZONS.map((h) => ({ dealt: Math.max(0, x[0] + h / 20 + Math.cos(i) / 4), taken: Math.max(0, x[1] - x[2] / 2) })), held: i % 5 === 0, weight: 1 + (i % 3), matchup: "m" };
  });
  const quiet = () => {};
  const grow = { trees: 6 };
  const plain = await fitValue(states, F, quiet, grow), columned = await fitValue(rowsOf(columnsOf(states)), F, quiet, grow);
  assert.deepStrictEqual(columned, plain);
  const models = HORIZONS.map(() => ({ dealt: 1, taken: 2 })), at = (model, x) => model * x[0] - x[3];
  assert.deepStrictEqual(readValue(models, rowsOf(columnsOf(states)), at, quiet), readValue(models, states, at, quiet), "read the same");
});

/**
 * A fit whose rows' hessians are their weights (the option life correction's, its seconds squared)
 * shrank the leaves of short Options toward its base by a fixed `lambda`, reading their life a
 * third low. Verify `lambdaPerRow` counts `lambda` in rows: with every hessian the same (a power of
 * two, so their mean is it exactly), the trees equal those grown with `lambda` times it, to the bit.
 */
test("a boost's lambda per row is its lambda times the rows' mean hessian", async () => {
  const { binsOf, binned, boost } = await import("../research/minds/boosted-trees.mjs");
  const n = 2048, F = 3, X = Float64Array.from({ length: n * F }, (_, k) => Math.sin(k * 0.37)), y = Float64Array.from({ length: n }, (_, i) => X[i * F] + X[i * F + 1] / 2);
  const edges = binsOf(X, n, F), B = binned(X, n, F, edges), train = Array.from({ length: n }, (_, i) => i), c = 0.0625;
  const gradients = (z, g, h) => { for (const i of train) { g[i] = c * (z[i] - y[i]); h[i] = c; } };
  const grown = (options) => boost(B, F, edges, n, train, gradients, { rounds: 5, rate: .3, depth: 3, minLeaf: 20, subsample: 1, colsample: 1, base: 0, ...options }, undefined, { threads: 1 }).trees;
  assert.deepStrictEqual(grown({ lambda: 10, lambdaPerRow: true }), grown({ lambda: 10 * c }));
  assert.notDeepStrictEqual(grown({ lambda: 10, lambdaPerRow: true }), grown({ lambda: 10 }));
});

/**
 * A measured bringing fitted on the dealt and taken an Option's model prices reads apart from its
 * rows once the predictors that make those prices are refitted (45b32095's: 1155 alone, 1183 the
 * others alone, 1052 together), and a walk's seconds are what walks measured. Verify a bringing
 * may read the state and of the Option all of it, none of its price, or what its author wrote
 * alone: its features name the state and that line, and the game takes each as a bringing of the
 * same state set.
 */
test("a measured bringing may read the Option's own numbers alone, none of its price", async () => {
  const { lifeReadsOf, lineLifeFeaturesOf } = await import("../src/minds/option/predictions/option-life-correction.ts");
  const { FEATURES, stateOnly } = await import("../src/minds/option/predictions/value/state-value.ts");
  const read = (line) => lifeReadsOf(lineLifeFeaturesOf(line)(FEATURES));
  assert.deepEqual(read("unpriced"), { state: stateOnly(FEATURES), line: ["seconds", "open", "moved", "endApart"] });
  assert.deepEqual(read("authored").line, ["open", "moved", "endApart"]);
  assert.deepEqual(read("priced").line, ["seconds", "dealt", "taken", "open", "moved", "endApart"]);
  assert.equal(lifeReadsOf(["no", "such"]), null);
});

/**
 * A rated bout takes only the Mind's picks, so the fits never saw the Options it rarely takes and
 * read them by extrapolation; a data bout explores (`POST /explore`), each root holding the chance
 * its Option was taken (`p`). Verify the bringing's fit weighs a root by its weight over that
 * chance, that factor clipped (`CLIP`: a draw at 0.033 would weigh 30 times a kept pick, so a few
 * hundred draws would carry the fit), and one of a play that did not explore by its weight alone;
 * each root says whether its play explored, so a reading scores the rated plays' alone beside.
 */
test("a root of a play that explored weighs its weight over the chance its Option was taken, clipped", async () => {
  const { CLIP, lifeLaid } = await import("../research/minds/option-life-correction-fit.mjs");
  const root = (weight, p) => ({ x: [0], down: false, held: false, kind: "a", seconds: 1, weight, dealt: 0, taken: 0, priced: { dealt: 0, taken: 0 }, ...p ? { p } : {} });
  const roots = [root(0.5), root(0.5, 0.025), root(1, 0.92), root(1, 0.2)];
  assert.equal(CLIP, 10);
  assert.deepEqual([...lifeLaid(roots).weight], [0.5, 5, 1 / 0.92, 5]);
  assert.deepEqual([...lifeLaid(roots, {}, new Set(), Infinity).weight], [0.5, 20, 1 / 0.92, 5]);
  assert.deepEqual([...lifeLaid(roots).explored], [0, 1, 1, 1], "which roots' plays explored, so a reading can leave them out");
});

/**
 * The hub prunes its record past each group's budget, so refits by the same time read 2183, 2117,
 * 2029 and 1941 rows within 40 minutes and could not be told apart by what they said. Verify the
 * rows a reading read are named by their matchup, key and date in any order, a row read at another
 * date or another row names others, and an asset's origin says the name.
 */
test("the rows a refit read are named, and its asset's origin says the name", async () => {
  const { originOf, rowSetOf } = await import("../research/minds/compact.mjs");
  const a = { matchup: "x_v_y", key: "hub/0/x v y", date: "2026-12-21T10:00:00.000Z" }, b = { matchup: "x_v_y", key: "hub/1/x v y", date: "2026-12-21T10:00:01.000Z" };
  const named = rowSetOf([a, b]);
  assert.match(named, /^[0-9a-f]{8}$/);
  assert.equal(rowSetOf([b, a]), named);
  assert.notEqual(rowSetOf([a, { ...b, date: "2026-12-21T11:00:00.000Z" }]), named);
  assert.notEqual(rowSetOf([a]), named);
  assert.equal(originOf({ matchups: 1, protocols: ["hub"], rows: named, commit: "0123456789ab" }, "roots", 9, 2), `9 roots fitted, 2 held out, of 1 matchups (hub), rows ${named} to 012345678`);
});
