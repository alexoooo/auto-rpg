/**
 * **The hub's bouts** (`hub/server.mjs` starts it): one fighter against its opponents, read as JSON
 * on stdin, `{ fighter, opponents: [{ id, configuration }] }`. It prints one JSON line:
 * `{ refused: "<why>" }` where the game refuses the fighter (`modelRefusal`, the Arena's own check
 * of a body, its skills and its mind); else, given opponents, `{ games: { <opponent id>: [won,
 * drawn, lost] } }` and each bout, `bouts: [Bout]` (`src/app/hub-record.ts`), the fighter's bouts against each, at every gap in `GAPS` and from both sides,
 * or, asked for a count of `starts`, at that many gaps spread evenly over the league's (`spread`: a reading asked at more bouts than the league plays, a skill's mirror),
 * on every lane (`defaultLanes`), but those the game refuses on this code, named with why
 * (`skipped: { <opponent id>: "<why>" }`), as a fighter recorded on a Mind preset since renamed; given none, `{ compute, ms, noop }`, its **compute**: the CPU time
 * a thread spent stepping a bout of the fighter against itself `MIRROR_GAP` m apart, a second of the
 * bout, over that of the same bout with the no-op mind on both sides (`noop`), played right after
 * on the same thread, so a machine's speed falls out; and the two on this machine, ms a second of
 * the bout, halved, each side's share. The hub plays it with nothing of its own beside it.
 *
 * A configuration (`hub/server.mjs`): `{ body, physique, attributes, loadout: [left, right],
 * skills, mind }`, `mind` a preset's name (`MINDS`). A bout is the Arena's from its link
 * (`boutSearch`): the recipe the Arena reads from it (`recipeOf`), so the link plays it again.
 */
import "../tests/harness/preload-data.mjs";
import { isMainThread, parentPort } from "node:worker_threads";
import { buildBout } from "../src/app/node/evaluation.ts";
import { FIGHT_ENTRY, MINDS, modelRefusal } from "../src/app/catalog.ts";
import { boutSearch } from "../src/app/hub-record.ts";
import { recipeOf } from "../src/app/node/setup.ts";
import { arenaAttributes } from "../src/game/arena/matchup.ts";
import { BOUT_ENGINE } from "../research/bout.mjs";
import { workerJobs } from "../research/worker-jobs.mjs";
import { defaultLanes, simulationWorker } from "../scripts/lanes.mjs";

/** How far apart the two start, m: the empty-hand league's gaps. */
const GAPS = [3, 3.2, 3.4, 3.6, 3.8, 4, 4.2, 4.4, 4.6, 4.8, 5];
/** `count` gaps spread evenly over the league's, its nearest to its farthest, each to a millimetre. */
const spread = (count) => Array.from({ length: count }, (_, k) => Math.round((GAPS[0] + (GAPS.at(-1) - GAPS[0]) * k / Math.max(1, count - 1)) * 1000) / 1000);
/** How far apart the fighter starts from itself in the bout its compute is read from, m. */
const MIRROR_GAP = 4;

const loadoutOf = ([left, right]) => ({ left, right });

/** Why the game refuses `c`, or null. */
function refusal(c) {
  if (Object.keys(c.physique).length) return "a physique is not playable in a bout yet";
  if (!MINDS[c.mind]) return `no mind preset called ${c.mind}`;
  return modelRefusal({ model: c.body, loadout: loadoutOf(c.loadout), attributes: c.attributes, skills: c.skills }, MINDS[c.mind].config, FIGHT_ENTRY);
}

/**
 * One bout, `a` on the left and `b` on the right, `gap` m apart, as the Arena plays its link: `winner`,
 * 0 if the left won, 1 the right, null a draw; its `ending` and `time`, s; and `ms`, the CPU time
 * this thread spent stepping it a second of the bout.
 */
async function bout({ a, b, gap }) {
  const search = boutSearch(a, b, gap);
  const { world, duel, dispose } = await buildBout(recipeOf(search, arenaAttributes(search), "open"), { engine: BOUT_ENGINE });
  try {
    const cpu = process.threadCpuUsage();
    while (!duel.verdict) world.step();
    const used = process.threadCpuUsage(cpu), ms = (used.user + used.system) / 1000 / duel.verdict.time;
    const { winner, ending, time } = duel.verdict;
    return { winner: winner === "left" ? 0 : winner === "right" ? 1 : null, ending, time, ms };
  } finally { dispose(); }
}

if (!isMainThread) {
  parentPort.on("message", async (job) => {
    try { parentPort.postMessage({ id: job.id, result: await bout(job) }); }
    catch (error) { parentPort.postMessage({ id: job.id, error: String(error?.stack ?? error) }); }
  });
} else {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const { fighter, opponents, starts = null } = JSON.parse(Buffer.concat(chunks).toString("utf8")), gaps = starts ? spread(starts) : GAPS;
  const refused = refusal(fighter);
  if (refused) {
    console.log(JSON.stringify({ refused }));
  } else if (opponents.length === 0) {
    const noop = { ...fighter, mind: "noop" };
    const { ms } = await bout({ a: fighter, b: fighter, gap: MIRROR_GAP }), { ms: least } = await bout({ a: noop, b: noop, gap: MIRROR_GAP });
    console.log(JSON.stringify({ compute: ms / least, ms: ms / 2, noop: least / 2 }));
  } else {
    const skipped = Object.fromEntries(opponents.flatMap((o) => { const why = refusal(o.configuration); return why ? [[o.id, why]] : []; }));
    const played = opponents.filter((o) => !(o.id in skipped));
    const jobs = played.flatMap((o) => gaps.flatMap((gap) => [{ o, left: true, gap }, { o, left: false, gap }]));
    const games = Object.fromEntries(played.map((o) => [o.id, [0, 0, 0]])), bouts = [];
    await workerJobs(jobs, { lanes: defaultLanes(), create: () => simulationWorker(new URL(import.meta.url)),
      message: (job, id) => ({ id, gap: job.gap, a: job.left ? fighter : job.o.configuration, b: job.left ? job.o.configuration : fighter }),
      result: ({ result, error }, job) => {
        if (error) throw new Error(error);
        const mine = job.left ? 0 : 1, k = result.winner === null ? 1 : result.winner === mine ? 0 : 2;
        games[job.o.id][k]++;
        bouts.push({ opponent: job.o.id, gap: job.gap, left: job.left, outcome: ["won", "drawn", "lost"][k], ending: result.ending, time: Math.round(result.time * 100) / 100 });
      } });
    console.log(JSON.stringify({ games, bouts, ...Object.keys(skipped).length ? { skipped } : {} }));
  }
}
