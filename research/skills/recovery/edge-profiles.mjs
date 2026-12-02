import { DEFAULT_ENGINE } from "../../../src/core/physics/engines.ts";
import { workerJobs } from "../../worker-jobs.mjs";
/**
 * **The ground Options' profiles** (`assets/skills/recovery/edge-profiles.json`, in the profiles' one type,
 * `src/skills/framework/profile/profile.ts`): Option Mind, the game's preset on its priors alone and
 * choosing by chance among the Options near the best (`MARGIN`), rising from the stand-up target's falls (`risingJobs`) turned by offsets neither of its protocols
 * plays (`--offsets`), every body in every loadout; each try of a ground technique it runs is a
 * trial begun where the body lay (`groundStart`): a way up or a reposition, flatten, and a brace
 * while a way up does not yet admit the body (`BRACE_TUMBLING_OPTION`, calm). A trial runs from its
 * try's start until the mind next begins an Option other than a brace while tumbling or a landing:
 * what the try costs before the next choice, the body's tumbling after it included. It is done
 * where its Option noted it done and the body is then where it goes (a way up's edge, on its feet
 * for one to standing; flatten's lie; a brace's, where a way up is begun next); else it ended down
 * where the body lies then (`Trial.end`).
 * Each profile names what it was measured on: the body's model (what it held is on each trial's
 * start, `Start.held`, so every loadout's falls are one profile), the technique as the body holds
 * it, the world's rate and the command's delay; and where it came from
 * (`Origin`): its body's and its technique's digests, and the commit, whether a build input
 * differed from it, and the day of the oldest fall read. Node, core world, the gameplay engine, 120 Hz.
 *
 *   node research/skills/recovery/edge-profiles.mjs [--model <model>] [--offsets 5.625,16.875] [--workers N] [--write]
 *     [--rows <trials.jsonl>]
 * Raw falls and their trials are kept in .tmp/edge-profiles, or --rows, each with the build and
 * the time it was played, and found by the fall whatever build that was. `--write` writes each
 * body's profiles only past the gate on each skill's look (`requireLooks`).
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { isMainThread, parentPort } from "node:worker_threads";
import { BUILD_IDENTITY } from "../../../scripts/build-identity.mjs";

const OUT = new URL("../../../assets/skills/recovery/edge-profiles.json", import.meta.url);
import { edgeTrial, edgeProfiles } from "./edge-profile-trial.mjs";
import { defaultLanes, simulationWorker } from "../../../scripts/lanes.mjs";
import { requireLooks } from "../../look-gate.mjs";

if (isMainThread) {
  const { values } = parseArgs({ options: { model: { type: "string" }, offsets: { type: "string", default: "5.625,16.875" }, workers: { type: "string" }, rows: { type: "string" }, write: { type: "boolean", default: false } } });
  await import("../../../tests/harness/preload-data.mjs");
  const { risingJobs } = await import("../../../src/evaluation/rising.ts");
  const offsets = values.offsets.split(",").map(Number);
  const jobs = offsets.flatMap((offset) => risingJobs({ target: true, offset })).filter((job) => !values.model || job.model === values.model).map(({ model, loadout, seed, start, degrees, steadiness, grit, gusts }) =>
    ({ model, loadout, seed, start, degrees, steadiness, grit, gusts, target: true }));
  if (!jobs.length) throw new Error(`no profile falls for ${values.model}`);
  const retained = values.model ? JSON.parse(readFileSync(OUT, "utf8")) : null;
  if (retained && JSON.stringify(retained.source.offsets) !== JSON.stringify(offsets)) throw new Error("a body's profile refresh keeps the existing offsets");
  const count = Number(values.workers ?? defaultLanes());
  // Each fall's trials kept by its place among the falls, so the profiles do not depend on which worker ends first.
  const cacheId = createHash("sha256").update(JSON.stringify([values.model ?? null, offsets])).digest("hex").slice(0, 20);
  const rowsFile = values.rows ?? `.tmp/edge-profiles/${cacheId}.jsonl`, cached = new Map();
  if (existsSync(rowsFile)) for (const line of readFileSync(rowsFile, "utf8").trim().split("\n").filter(Boolean)) {
    const row = JSON.parse(line);
    cached.set(JSON.stringify(row.job), row);
  }
  mkdirSync(dirname(rowsFile), { recursive: true });
  const started = Date.now(), byFall = [], played = [], queue = [];
  for (const [i, job] of jobs.entries()) {
    const saved = cached.get(JSON.stringify(job));
    if (saved) { byFall[i] = saved.result; played[i] = { build: saved.build, date: saved.date }; }
    else queue.push([i, job]);
  }
  const reused = jobs.length - queue.length;
  await workerJobs(queue, { lanes: count, create: () => simulationWorker(new URL(import.meta.url)),
    result: ([i, result]) => {
      byFall[i] = result;
      played[i] = { build: BUILD_IDENTITY, date: new Date().toISOString() };
      appendFileSync(rowsFile, JSON.stringify({ ...played[i], job: jobs[i], result }) + "\n");
      return result;
    } });
  const all = byFall.flatMap(result => result.trials);
  const sorted = edgeProfiles(all);
  console.log(`edge profiles: ${all.length} trials in ${sorted.length} profiles, offsets ${offsets.join(", ")}; Node, core world, ${DEFAULT_ENGINE}, 120 Hz; ${((Date.now() - started) / 1000).toFixed(0)} s; ${reused}/${jobs.length} falls reused; rows ${rowsFile}`);
  for (const p of sorted) {
    const byFrom = new Map();
    for (const t of p.trials) { const f = byFrom.get(t.start.postures.own) ?? { n: 0, done: 0, seconds: 0 }; f.n++; f.done += t.done ? 1 : 0; f.seconds += t.seconds; byFrom.set(t.start.postures.own, f); }
    console.log(`${p.label}: ${[...byFrom].map(([from, f]) => `from ${from} ${f.done}/${f.n} done, ${(f.seconds / f.n).toFixed(2)} s`).join("; ")}`);
  }
  const { modelSpec } = await import("../../../src/core/bodies/models.ts");
  const body = values.model ? modelSpec(values.model).model : null;
  // The profiles say where their oldest fall came from: its build's commit, whether a build input differed from it, and its day.
  const oldest = played.reduce((first, one) => one.date < first.date ? one : first), commit = /^git:([0-9a-f]+)/.exec(oldest.build)?.[1];
  const origin = { ...(commit ? { commit, changed: oldest.build.includes("+uncommitted:") } : {}), date: oldest.date.slice(0, 10) };
  const refreshed = sorted.map((p) => ({ measured: p.measured, from: { ...p.from, ...origin }, trials: p.trials }));
  const out = { source: { script: "research/skills/recovery/edge-profiles.mjs", engine: DEFAULT_ENGINE, falls: "rising-target", offsets },
    profiles: [...(retained?.profiles.filter((p) => p.measured.body !== body) ?? []), ...refreshed] };
  // A trial a line: the file stays readable at a few thousand trials.
  const text = `{\n  "source": ${JSON.stringify(out.source)},\n  "profiles": [\n${out.profiles.map((p) =>
    `    { "measured": ${JSON.stringify(p.measured)}, "from": ${JSON.stringify(p.from ?? {})}, "trials": [\n${p.trials.map((t) => `      ${JSON.stringify(t)}`).join(",\n")}\n    ] }`).join(",\n")}\n  ]\n}\n`;
  if (values.write) { requireLooks(refreshed); writeFileSync(OUT, text); }
} else {
  parentPort.on("message", async ([i, job]) => parentPort.postMessage([i, await edgeTrial(job)]));
}
