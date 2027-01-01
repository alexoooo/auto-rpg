/**
 * **The hub's bouts** (`hub/server.mjs` starts it): one fighter against its opponents, read as JSON
 * on stdin, `{ fighter, opponents: [{ id, configuration }] }`. It prints one JSON line:
 * `{ refused: "<why>" }` where the game refuses the fighter (`modelRefusal`, the Arena's own check
 * of a body, its skills and its mind); else, given opponents, `{ games: { <opponent id>: [won,
 * drawn, lost] } }` and each bout, `bouts: [Bout]` (`src/app/hub/facts.ts`), each with its lapses (`hub/lapses.mjs`: the fighter's, then its opponent's), the fighter's bouts against each, at every gap of the league's and from both sides,
 * or, asked for a count of `starts`, at that many gaps spread evenly over them (`gapsOf`, `hub/bout.mjs`: a reading asked at more bouts than the league plays, a skill's mirror),
 * each moved by `dither` m where one is given (one play of several of the same code, `DITHERS`, `hub/lapses.mjs`: a replay of the same code
 * is the same bouts, so a play is one draw; each bout is still the Arena's from its link, which keeps the gap it started at, and the game ships nothing changed),
 * its weapons' blows read as `reads` says where given (`Rulebook.reads`),
 * on every lane (`defaultLanes`), but those the game refuses on this code, named with why
 * (`skipped: { <opponent id>: "<why>" }`), as a fighter recorded on a Mind preset since renamed; given none, `{ compute, turns, ms, noop }`, its **compute**: the CPU time
 * a thread spent stepping bouts of the fighter against itself, one from each of `MIRROR_GAPS` after the first, a second of the
 * bout, over that of the same bouts with the no-op mind on both sides (`noop`), each played right after its own
 * on the same thread, so a machine's speed falls out; what each of the `turns` read alone, the first among them, which says how
 * closely the reading holds; and the two on this machine, ms a second of the bout, halved, each side's share. The hub plays it with nothing of its own beside it.
 *
 * Given `kept`, the bouts of an earlier play of the same, one in `CHECKED` is played first: where each comes out as it did, to the last
 * number, the code since then does not reach these fighters, and the answer is the earlier bouts, with how many were `checked`. Where
 * one does not, the rest are played, and nothing was played twice.
 *
 * Given `trace` (`{ fighter }`, the fighter's id), each bout's decisions are also read as it plays,
 * as the fight record keeps them (`traceDecisions`, `research/minds/trace.mjs`), and appended to it
 * (`tracedRecord`). A rated bout never explores: exploring moves its games. A play for data alone
 * (`trace.explore`, a share: `POST /explore`) explores at that share of each side's decisions,
 * both sides', its rows keyed so and each root holding the chance its Option was taken (`p`);
 * its games are no fighter's.
 *
 * A Mind on a data version kept on this machine alone (`listLocal`, `hub/versions.mjs`) plays as
 * one on a listed version does; the game itself refuses it.
 *
 * A configuration (`hub/server.mjs`): `{ body, physique, attributes, loadout: [left, right],
 * skills, front, mind }`, `front` the foot it keeps ahead, absent where none is chosen, `mind` a preset's name (`MINDS`) or a Mind's config itself. A bout is the Arena's
 * from its link (`builtBout`, `hub/bout.mjs`), which carries a mind of its own whole, so the link plays it again.
 */
import { isMainThread, parentPort, workerData } from "node:worker_threads";

// A worker that traces its bouts reads their decisions by load hooks, registered before the game's code loads.
const tracing = !isMainThread && workerData?.trace === true;
if (tracing) await import("../research/minds/trace-hooks.mjs");
// The data versions kept on this machine alone are played too, so the game's code loads after their hook.
(await import("./versions.mjs")).listLocal();
await import("../tests/harness/preload-data.mjs");
const { boutRefusal, warmTurns } = await import("../src/app/hub/facts.ts");
const { loadPackages } = await import("../src/app/package/named.ts");
const { builtBout, gapsOf } = await import("./bout.mjs");
const { watchLapses } = await import("./lapses.mjs");
const { workerJobs } = await import("../research/worker-jobs.mjs");
const { defaultLanes, simulationWorker } = await import("../scripts/lanes.mjs");
const { sidesOf, traceDecisions } = tracing ? await import("../research/minds/trace.mjs") : {};

/**
 * How far apart the fighter starts from itself in each of the bouts its compute is read from, m: one bout read 2.9 to 3.5 for one
 * fighter in one day. The first warms the thread and is not counted (`warmTurns`), so its gap is played twice. Each is moved by
 * the reading's `dither`, m, so a second reading's bouts are not the first's again (`computeDither`, `src/app/hub/ratings.ts`).
 */
const MIRROR_GAPS = [3, 3, 4, 5];

/**
 * One bout in how many is played again to tell whether an earlier play still stands. Of 96 plays of one fighter on two codes, 40 of the 80
 * timed were the same in every bout, 5 of 13 hours; all but five of the others differed in more than one bout in ten. Odd, so that both sides are checked.
 */
const CHECKED = 9;

/**
 * One bout, `a` on the left and `b` on the right, `gap` m apart, as the Arena plays its link: `winner`,
 * 0 if the left won, 1 the right, null a draw; its `ending` and `time`, s; each side's life at the
 * verdict (`lives`, the left's first); `ms`, the CPU time this thread spent stepping it a second of
 * the bout; and, unless it is `timed` (a bout compute
 * is read from, which nothing reads beside), each side's `lapses`, the left's first. Where it is
 * `traced` (on a worker that traces), its decisions as the fight record keeps them (`row`,
 * `traceDecisions`): its place `index`, its sides named `names`.
 */
async function bout({ a, b, gap, reads, timed = false, traced = null }) {
  const { world, duel, dispose } = await builtBout(a, b, gap, reads);
  try {
    const tracer = traced && traceDecisions(traced);
    tracer?.watch(duel);
    const lapses = timed ? null : watchLapses(duel), cpu = process.threadCpuUsage();
    while (!duel.verdict) { world.step(); lapses?.take(); tracer?.afterStep(); }
    const used = process.threadCpuUsage(cpu), ms = (used.user + used.system) / 1000 / duel.verdict.time;
    const { winner, ending, time } = duel.verdict, lives = [duel.life("left"), duel.life("right")].map((life) => Math.round(life * 1000) / 1000);
    const row = tracer && { sides: sidesOf(duel, traced.names), ...tracer.finished() };
    return { winner: winner === "left" ? 0 : winner === "right" ? 1 : null, ending, time, ms, lives, ...(lapses ? { lapses: lapses.read() } : {}), ...(row ? { row } : {}) };
  } finally { dispose(); }
}

/**
 * Where a traced play's rows go: `append(row, index, gap)` appends a bout's `row` (`traceDecisions`),
 * its place `index` in the play and its `gap`, m, to the fight record (`research/minds/record.mjs`),
 * in its matchup's folder, keyed as the hub's bout it is (`hub`, its gap, its sides), with the
 * commit it was played on and whether a build input differed from it; each side names its fighter,
 * and the Mind that played it with a digest of the data it read. Its rows are leaner than the
 * measuring command's: each line's `runs` and `worth`, which no fit reads, are null, and its
 * numbers are to three places. `kept()`, once the play is done, keeps each matchup it wrote to as
 * the record keeps a play's (`keep`: a bout played again counts for less, the least deleted).
 */
async function tracedRecord(explore = 0) {
  const { appendRow, folderOf, keep, keyOf, LINE } = await import("../research/minds/record.mjs");
  const { commitOf, uncommittedInputs } = await import("../scripts/build-identity.mjs");
  const unread = ["runs", "worth"].map((name) => LINE.indexOf(name)), folders = new Set();
  const lean = (root) => ({ ...root, lines: root.lines.map((line) => line.map((value, k) => unread.includes(k) ? null : value)) });
  const commit = commitOf(), changed = (commit ? uncommittedInputs() : []).length > 0;
  return {
    append(row, index, gap) {
      const names = [row.sides.left.entrant, row.sides.right.entrant], folder = folderOf(names);
      appendRow(folder, { key: keyOf("hub", gap, ...names, explore), protocol: "hub", index, condition: { gap }, ...explore > 0 ? { explore } : {}, ...row,
        roots: row.roots.map(lean), commit, changed }, 3);
      folders.add(folder);
    },
    async kept() { for (const folder of folders) await keep(folder); },
  };
}

if (!isMainThread) {
  parentPort.on("message", async (job) => {
    try {
      await loadPackages(job);
      parentPort.postMessage({ id: job.id, result: await bout(job) });
    }
    catch (error) { parentPort.postMessage({ id: job.id, error: String(error?.stack ?? error) }); }
  });
} else {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const { fighter, opponents, starts = null, dither = 0, reads, trace = null, kept = null } = JSON.parse(Buffer.concat(chunks).toString("utf8")), gaps = gapsOf(starts).map((gap) => gap + dither);
  await loadPackages([fighter, opponents]);
  const refused = boutRefusal(fighter);
  if (refused) {
    console.log(JSON.stringify({ refused }));
  } else if (opponents.length === 0) {
    const noop = { ...fighter, mind: "noop" };
    const turns = [];
    for (const gap of MIRROR_GAPS.map((gap) => gap + dither)) {
      const { ms } = await bout({ a: fighter, b: fighter, gap, timed: true }), { ms: least } = await bout({ a: noop, b: noop, gap, timed: true });
      turns.push({ ms, least });
    }
    const warm = warmTurns(turns), mean = (key) => warm.reduce((sum, turn) => sum + turn[key], 0) / warm.length, ms = mean("ms"), least = mean("least");
    console.log(JSON.stringify({ compute: ms / least, turns: turns.map((turn) => turn.ms / turn.least), ms: ms / 2, noop: least / 2 }));
  } else {
    const skipped = Object.fromEntries(opponents.flatMap((o) => { const why = boutRefusal(o.configuration); return why ? [[o.id, why]] : []; }));
    const played = opponents.filter((o) => !(o.id in skipped));
    const jobs = played.flatMap((o) => gaps.flatMap((gap) => [{ o, left: true, gap }, { o, left: false, gap }]));
    const bouts = [], record = trace && await tracedRecord(trace.explore ?? 0);
    const play = (some) => workerJobs(some, { lanes: defaultLanes(), create: (signal) => simulationWorker(new URL(import.meta.url), { signal, workerData: { trace: !!trace } }),
      message: (job, id) => ({ id, gap: job.gap, ...(reads ? { reads } : {}), a: job.left ? fighter : job.o.configuration, b: job.left ? job.o.configuration : fighter,
        ...(trace ? { traced: { index: jobs.indexOf(job), explore: trace.explore ?? 0, names: job.left ? [trace.fighter, job.o.id] : [job.o.id, trace.fighter] } } : {}) }),
      result: ({ result, error }, job) => {
        if (error) throw new Error(error);
        record?.append(result.row, jobs.indexOf(job), job.gap);
        const mine = job.left ? 0 : 1, k = result.winner === null ? 1 : result.winner === mine ? 0 : 2;
        bouts.push({ opponent: job.o.id, gap: job.gap, left: job.left, outcome: ["won", "drawn", "lost"][k], ending: result.ending, time: Math.round(result.time * 100) / 100,
          // Its margin: its life less its opponent's at the verdict, of a full life each; what a bout says beyond who won.
          margin: Math.round((job.left ? result.lives[0] - result.lives[1] : result.lives[1] - result.lives[0]) * 1000) / 1000, lapses: job.left ? result.lapses : [result.lapses[1], result.lapses[0]] });
      } });
    const checks = (_, k) => k % CHECKED === 0;
    if (kept?.length === jobs.length) await play(jobs.filter(checks));
    const checked = bouts.length, before = new Set(checked ? kept.map((one) => JSON.stringify(one)) : []);
    const stands = checked > 0 && bouts.every((one) => before.has(JSON.stringify(one)));
    if (!stands) await play(checked ? jobs.filter((...at) => !checks(...at)) : jobs);
    await record?.kept();
    const all = stands ? kept : bouts, ended = (o, outcome) => all.filter((one) => one.opponent === o.id && one.outcome === outcome).length;
    const games = Object.fromEntries(played.map((o) => [o.id, ["won", "drawn", "lost"].map((outcome) => ended(o, outcome))]));
    console.log(JSON.stringify({ games, bouts: all, ...stands ? { checked } : {}, ...Object.keys(skipped).length ? { skipped } : {} }));
  }
}
