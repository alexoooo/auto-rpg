/**
 * **What a chooser that learns plays like**: a policy the trainer kept, with no noise, on starts held out of its training
 * (`split` held-out, `case-learning-environment.mjs`), the same ones for every policy, a start by its seed.
 *
 *   node research/minds/choice-read.mjs <environment.json> --policy <policy.json | nought> --out <file> [--starts 100] [--twin]
 *
 * It writes to `--out`, and prints without its bouts, over the bouts: the subject's `score` (a win 1, a draw a half), its
 * `margin` of life, `seconds`, its `falls` and its foe's (`foeFalls`, each counted as a decision finds it down); and of its
 * decisions: `overruled`, the share the correction has take one of a lower price; `switches`, how often a second the Option
 * it runs changed; `runs`, the share of them each Option ran at, and `onFallen` the same while its foe was down.
 * Of `nought` (every answer nought, the chooser it began as) as well: `gap`, the best price less the worst on offer, by
 * the share of decisions it is within; and `noise`, by the spread a trainer explores with (`--log-std` of
 * `run-train.py`), the share of decisions it has take one of a lower price, the most added being half of the widest `gap`.
 * `--twin` plays each start again with the preset's own chooser and says how many bouts ended the same, to the bit.
 */
import { isMainThread, parentPort, workerData } from "node:worker_threads";
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

/** The first start's seed: past every seed a run's environments are given (`run-learning-server.mjs`). */
const FIRST = 1_000_000;

/** The spreads the exploration's noise is read at, each as its natural logarithm. */
const SPREADS = [-4, -3.5, -3, -2.5, -2, -1.5, -1];

/** Where each slot's flag and price, and each Option's run, are among a layout's inputs. */
function placesIn({ inputs, outputs }) {
  const at = (name) => { const k = inputs.indexOf(name); if (k < 0) throw new Error(`the layout has no input ${name}`); return k; };
  return { offered: outputs.map((name) => at(`${name} on offer`)), prices: outputs.map((name) => at(`${name} price`)), foeDown: at("foeDown"),
    runs: inputs.flatMap((name, k) => name.endsWith(" runs") ? [[name.slice(0, -" runs".length), k]] : []) };
}

/** The slot on offer worth most, `added(slot)` on its price; -1 with none on offer. */
function bestOf(offered, added) {
  let best = -1, most = -Infinity;
  for (const [slot, price] of offered) { const worth = price + added(slot); if (worth > most) { most = worth; best = slot; } }
  return best;
}

if (!isMainThread) {
  await import("../../tests/harness/preload-data.mjs");
  const { caseEnvironment } = await import("../case-learning-environment.mjs");
  const { policyMean, BOUND } = await import("../rollout.mjs");
  const { learningChooser } = await import("./learning-chooser.mjs");
  const { MOST } = await import("../../src/minds/option/choosers/parts.ts");
  const { EVALUATIONS, WORLD_BUILDERS } = await import("../../src/app/node/evaluation.ts");
  const { MINDS } = await import("../../src/app/catalog.ts");
  const { DEFAULT_ENGINE } = await import("../../src/core/physics/engines.ts");
  const { settings, policy, twin } = workerData;
  const kept = policy === "nought" ? null : JSON.parse(readFileSync(policy, "utf8"));
  const mean = kept && policyMean({ layers: kept.layers, ...kept.normalization });
  const reward = { ...settings.reward, end: { ...settings.reward.end, score: settings.reward.end?.score ?? 0, margin: settings.reward.end?.margin ?? 0 } };

  /** The bout at `condition` with the preset's own chooser. */
  const plain = async (condition) => {
    const cases = EVALUATIONS[settings.evaluation].protocols[settings.places[0].protocol];
    const world = cases.world([MINDS[settings.subject.preset].config], condition, cases.engine ?? DEFAULT_ENGINE, [settings.character ?? {}]), kind = WORLD_BUILDERS[world.kind];
    const built = await kind.build(world, {}), reader = cases.read(built, condition);
    try {
      kind.start?.(built, world);
      while (!reader.ended && kind.clock(built) < cases.seconds) { built.world.step(); reader.afterStep(); }
      return { reading: reader.reading(), seconds: kind.clock(built) };
    } finally { built.dispose(); }
  };

  const played = async (start) => {
    const environment = await caseEnvironment({ ...settings, reward, split: "held-out", survive: false, seed: FIRST + start },
      { configureMind: (preset, request) => learningChooser(preset, request.chooser) });
    try {
      const places = placesIn(environment.layout), slots = environment.layout.outputs, runs = {}, onFallen = {}, prices = [];
      let observation = await environment.reset(), overruled = 0, switches = 0, running = null, falls = 0, foeFalls = 0, down = false, foeDown = false, decisions = 0, fallen = 0;
      for (;;) {
        const { condition, built } = environment.inside(), { duelists } = built.duel, foe = condition.side === "left" ? "right" : "left";
        const outputs = mean ? Array.from(mean(observation), (x) => Math.max(-BOUND, Math.min(BOUND, x))) : slots.map(() => 0);
        const offered = slots.flatMap((_, slot) => observation[places.offered[slot]] ? [[slot, observation[places.prices[slot]]]] : []);
        decisions++;
        // A price is read less the best, so one below nought is not the chooser's own best.
        if (offered.length && observation[places.prices[bestOf(offered, (slot) => MOST * Math.tanh(outputs[slot]))]] < 0) overruled++;
        if (!mean) prices.push(offered.map(([, price]) => +price.toFixed(3)));
        const now = places.runs.filter(([, k]) => observation[k]).map(([name]) => name), key = now.join("+");
        if (running !== null && key !== running) switches++;
        running = key;
        for (const name of now) runs[name] = (runs[name] ?? 0) + 1;
        if (observation[places.foeDown]) { fallen++; for (const name of now) onFallen[name] = (onFallen[name] ?? 0) + 1; }
        const wasDown = down, foeWasDown = foeDown;
        down = duelists[condition.side].body.down; foeDown = duelists[foe].body.down;
        if (down && !wasDown) falls++;
        if (foeDown && !foeWasDown) foeFalls++;
        const { observation: next, terminated, truncated, info } = await environment.step(outputs);
        observation = next;
        if (!terminated && !truncated) continue;
        const bout = { start, side: condition.side, gap: condition.gap, score: info.score ?? null, margin: info.margin ?? null, seconds: info.seconds, falls, foeFalls, decisions, overruled, switches, runs, fallen, onFallen, prices };
        if (!twin) return bout;
        const other = await plain(condition);
        return { ...bout, twin: other.reading.score === bout.score && other.reading.margin === bout.margin && other.seconds === bout.seconds };
      }
    } finally { environment.dispose(); }
  };
  parentPort.on("message", async (start) => {
    try { parentPort.postMessage({ result: await played(start) }); }
    catch (error) { parentPort.postMessage({ error: String(error?.stack ?? error) }); }
  });
} else {
  const { workerJobs } = await import("../worker-jobs.mjs");
  const { defaultLanes, simulationWorker } = await import("../../scripts/lanes.mjs");
  const { normalDraws } = await import("../rollout.mjs");
  const { values, positionals: [file] } = parseArgs({ allowPositionals: true, options: { policy: { type: "string" }, out: { type: "string" }, starts: { type: "string", default: "100" }, twin: { type: "boolean", default: false } } });
  const starts = Number(values.starts);
  if (!file || !values.policy || !values.out || !Number.isSafeInteger(starts) || starts < 1) throw new Error("choice-read.mjs <environment.json> --policy <policy.json | nought> --out <file> [--starts 100] [--twin]");
  const settings = JSON.parse(readFileSync(file, "utf8")), began = performance.now();
  const bouts = await workerJobs(Array.from({ length: starts }, (_, start) => start), { lanes: defaultLanes(),
    create: (signal) => simulationWorker(new URL(import.meta.url), { signal, workerData: { settings, policy: values.policy, twin: values.twin } }) });
  const sum = (key) => bouts.reduce((total, bout) => total + bout[key], 0), round = (x) => Math.round(x * 1e4) / 1e4, mean = (key) => round(sum(key) / bouts.length);
  const shares = (key, of) => Object.fromEntries(Object.entries(bouts.reduce((all, bout) => { for (const [name, n] of Object.entries(bout[key])) all[name] = (all[name] ?? 0) + n; return all; }, {}))
    .map(([name, n]) => [name, round(n / Math.max(1, of))]).sort((a, b) => b[1] - a[1]));
  const read = { policy: values.policy, starts, minutes: round((performance.now() - began) / 60e3), score: mean("score"), wins: bouts.filter((bout) => bout.score === 1).length, margin: mean("margin"), seconds: mean("seconds"),
    falls: mean("falls"), foeFalls: mean("foeFalls"), decisions: sum("decisions"), overruled: round(sum("overruled") / sum("decisions")), switches: round(sum("switches") / sum("seconds")),
    runs: shares("runs", sum("decisions")), onFallen: shares("onFallen", sum("fallen")) };
  if (values.twin) read.twins = { same: bouts.filter((bout) => bout.twin).length, of: bouts.length };
  if (values.policy === "nought") {
    const prices = bouts.flatMap((bout) => bout.prices).filter((one) => one.length > 1), gaps = prices.map((one) => Math.max(...one) - Math.min(...one)).sort((a, b) => a - b);
    const within = (share) => gaps[Math.min(gaps.length - 1, Math.floor(share * gaps.length))], most = within(.99) / 2;
    let word = 1;
    const normal = normalDraws(() => (word = (Math.imul(word, 1664525) + 1013904223) >>> 0) / 4294967296);
    read.gap = Object.fromEntries([.5, .9, .99].map((share) => [share, round(within(share))]));
    read.noise = Object.fromEntries(SPREADS.map((spread) => [spread, round(prices.filter((one) => {
      const offered = one.map((price, slot) => [slot, price]);
      return one[bestOf(offered, () => most * Math.tanh(Math.exp(spread) * normal()))] < Math.max(...one);
    }).length / prices.length)]));
  }
  writeFileSync(values.out, JSON.stringify({ ...read, bouts: bouts.map(({ prices: _, ...bout }) => bout) }));
  console.log(JSON.stringify(read));
}
