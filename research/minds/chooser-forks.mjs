/**
 * Price alternative first choices by completed fights. From a chooser-sample.mjs row file,
 * take a seeded sample of free decisions, including agreements. Append one complete matched
 * group per line. Each fork uses the one-decision mode of rollout, under the recorded Minds.
 * node research/minds/chooser-forks.mjs --rows <bout.json.gz> --output <out.jsonl> --states 4
 */
import { register } from "node:module";
import { parseArgs } from "node:util";
import { appendFileSync, readFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
register("../option-fork-hook.mjs", import.meta.url);
const { rollout } = await import("../rollouts.mjs");
const { buildBout } = await import("../../src/app/node/evaluation.ts");
const { randomStream } = await import("../../src/core/math/random.ts");
const { dataOf } = await import("../../src/core/data/store.ts");
const { learnedValues } = await import("../../src/minds/option/choosers/learned.ts");
const { Logger } = await import("@babylonjs/core/Misc/logger.js");
Logger.LogLevels = Logger.NoneLogLevel;
const { values } = parseArgs({ options: {
  rows: { type: "string" }, output: { type: "string" }, states: { type: "string", default: "4" },
} });
const count = Number(values.states);
if (!(Number.isSafeInteger(count) && count > 0 && values.rows && values.output)) throw Error("expected --rows, --output and a positive number of states");
const bout = JSON.parse(gunzipSync(readFileSync(values.rows))), random = randomStream(bout.seed);
const candidate = learnedValues(dataOf("learned-chooser"));
const previous = existsSync(values.output) ? readFileSync(values.output, "utf8").split("\n").filter(Boolean) : [];
const completed = new Set(previous.map(line => JSON.parse(line).id));
const key = offer => [offer.index, offer.target].join(":");
const cases = [];
for (const row of bout.rows) {
  const offers = row.offers.filter(offer => offer.free && offer.worth !== null);
  const own = row.chosen[0]?.join(":");
  if (offers.length < 2 || !offers.some(offer => key(offer) === own)) continue;
  const now = { ...row.state, time: row.time };
  const scored = offers.map(offer => {
    const claims = offer.claims.map(claim => {
      const [kind, name] = claim.split("/");
      return { kind, name };
    });
    const option = { ...offer, targets: { [offer.target]: offer.aim }, claims };
    return { key: key(offer), worth: candidate(option, offer.index, now, offer.target).worth };
  });
  const best = scored.sort((a, b) => b.worth - a.worth)[0].key;
  const others = offers.filter(offer => key(offer) !== own && key(offer) !== best);
  const keys = new Set([own, best]);
  if (others.length) keys.add(key(others[Math.floor(random.next() * others.length)]));
  const id = JSON.stringify([bout.minds, bout.seed, bout.gap, row.side, row.time]);
  cases.push({ id, row, priority: random.next(), keys: [...keys] });
}
const chosen = cases.sort((a, b) => a.priority - b.priority).slice(0, count)
  .filter(c => !completed.has(c.id)).sort((a, b) => a.row.time - b.row.time);
const trunk = await buildBout(bout.recipe);
try {
  for (const { id, row, keys } of chosen) {
    const from = Math.round(row.time * trunk.world.hz);
    while (trunk.duel.steps < from && !trunk.duel.verdict) trunk.world.step();
    if (trunk.duel.steps !== from) throw Error("trunk ended before the recorded decision");
    const save = trunk.duel.save(), results = [];
    for (const k of keys) {
      const run = await rollout({ recipe: bout.recipe, from, save, steps: Infinity, option: { side: row.side, key: k } });
      if (!run.verdict || !run.chose?.taken || run.chose.time !== row.time ||
          run.chose.own !== keys[0] || results.length && run.at !== results[0].at)
        throw Error("fork did not reproduce the recorded decision at " + id + " for " + k + ": " + JSON.stringify(run.chose));
      if (!results.length && (run.verdict.time !== bout.verdict.time || run.verdict.winner !== bout.verdict.winner ||
          run.verdict.ending !== bout.verdict.ending)) throw Error("forcing the original pick changed the fight");
      const score = run.verdict.winner === null ? 0.5 : Number(run.verdict.winner === row.side);
      results.push({ key: k, at: run.at, verdict: run.verdict, bars: run.bars, score });
    }
    const group = { id, seed: bout.seed, gap: bout.gap, side: row.side, time: row.time, state: row.state,
      offers: row.offers.filter(offer => keys.includes(key(offer))), results };
    appendFileSync(values.output, JSON.stringify(group) + "\n");
    console.log(id, results.map(r => [r.key, r.score]));
  }
} finally { trunk.dispose(); }
