/** Price a sample of a learned chooser's own decisions with the frozen tuned tree.
 * node research/minds/chooser-relabel.mjs <chooser-sample.json.gz> <labels.json.gz> <stride>
 * Each label is a cold tree search on a separate world restored immediately before the decision.
 * The original world supplies the continuation, so the teacher cannot change its trajectory.
 */
import { registerHooks } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";

const [input, output, every] = process.argv.slice(2), stride = Number(every);
if (!output || !Number.isSafeInteger(stride) || stride < 1) throw Error("expected input, output and a positive decision stride");
const record = JSON.parse(gunzipSync(readFileSync(input)));
const { recipe } = record;
let label = null;
function replace(source, anchor, replacement) {
  if (source.split(anchor).length !== 2) throw Error("could not locate chooser hook: " + anchor);
  return source.replace(anchor, replacement);
}
registerHooks({ load(url, context, next) {
  const result = next(url, context);
  if (!url.endsWith("/choosers/parts.ts") && !url.endsWith("/choosers/chooser.ts")) return result;
  let source = Buffer.from(result.source).toString().replaceAll("\r\n", "\n");
  if (url.endsWith("/chooser.ts")) {
    source = replace(source, "  const cue = watching();", "  if (globalThis.__capturePrices) return appraise;\n  const cue = watching();");
  } else {
    const anchor = "make: ({ config, options, seed, rethink, letGo }) => chooser({ options, appraise: learnedValues(dataOf(learnedKey(config))),";
    source = replace(source, anchor, `make: given => {
      const {config, options, seed, rethink, letGo} = given;
      const learned = learnedValues(dataOf(learnedKey(config)));
      return chooser({ options, appraise: (...args) => globalThis.__teacherPrice(
        args, learned, () => TREE_CHOOSER.make({...given, ...globalThis.__teacher})),`);
    source = replace(source, "objective: null, holding: FOE_HOLDING, own: {} }),", "objective: null, holding: FOE_HOLDING, own: {} }); },");
  }
  return { ...result, source };
} });
globalThis.__teacherPrice = (args, learned, makePrice) => {
  const [, index, now, target] = args;
  if (!label || now.sight.view.senses.side !== label.row.side) return learned(...args);
  if (!label.price) {
    const { row } = label;
    if (now.time !== row.time || (now.focus?.id ?? null) !== row.foe ||
        Object.entries(row.state).some(([key, value]) => (Number.isFinite(now[key]) || typeof now[key] === "string" ? now[key] : null) !== value))
      throw Error("restored decision differed at " + row.time);
    globalThis.__capturePrices = true;
    try { label.price = makePrice(); } finally { globalThis.__capturePrices = false; }
  }
  const offer = label.price(...args);
  label.values.set(index + ":" + target, offer?.worth ?? null);
  return offer;
};
await import("../../tests/harness/preload-data.mjs");
const { MINDS, treeLookup } = await import("../../src/app/catalog.ts");
const teacher = MINDS["option-tuned"].config;
globalThis.__teacher = { config: teacher.chooser, parts: treeLookup(teacher) };
const { buildBout } = await import("../../src/app/node/evaluation.ts");
const trunk = await buildBout(recipe), branch = await buildBout(recipe);
const rows = [];
try {
  const selected = record.rows.filter(r => recipe.minds[r.side]?.chooser?.kind === "learned");
  for (let i = 0; i < selected.length; i += stride) {
    const row = selected[i], step = Math.round(row.time * trunk.world.hz);
    if (!row.offers.length) continue;
    while (trunk.duel.steps < step && !trunk.duel.verdict) trunk.world.step();
    if (trunk.duel.steps !== step) throw Error("original bout ended early");
    if (branch.duel.load(trunk.duel.save()).length) throw Error("the learner's saved Mind did not restore");
    label = { row, values: new Map(), price: null };
    branch.world.step();
    const offers = row.offers.map(o => {
      const key = o.index + ":" + o.target;
      if (!label.values.has(key)) throw Error("missing recorded offer " + key + " at " + row.time);
      return { ...o, worth: label.values.get(key) };
    });
    if (label.values.size !== offers.length) throw Error("legal offers differed at " + row.time);
    rows.push({ ...row, offers });
    label = null;
  }
  while (!trunk.duel.verdict) trunk.world.step();
  if (JSON.stringify(record.verdict) !== JSON.stringify(trunk.duel.verdict)) throw Error("original verdict changed");
  writeFileSync(output, gzipSync(JSON.stringify({ seed: record.seed, gap: record.gap, minds: record.minds, recipe,
    teacher: "option-tuned", stride, rows })));
  console.log(rows.length, "teacher-scored decisions;", trunk.duel.verdict);
} finally { trunk.dispose(); branch.dispose(); }
