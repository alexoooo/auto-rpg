/**
 * A full 120 Hz Arena fight for a learned chooser's teacher or candidate.
 * node research/minds/chooser-sample.mjs --gap 4 --seed 0 [--mind option-tuned]
 * Add --rows <file.json.gz> to collect offers and compatible sets instead of timing decisions.
 * Pass --recipe <file.json> to reproduce a saved matchup including its skills and fight clock.
 * A bout is the sampling unit. Rows from one start and its mirror must stay together.
 */
import { registerHooks } from "node:module";
import { parseArgs } from "node:util";
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const { values } = parseArgs({ options: {
  gap: { type: "string", default: "4" }, seed: { type: "string", default: "0" },
  mind: { type: "string", default: "option-tuned" }, foe: { type: "string" }, rows: { type: "string" }, recipe: { type: "string" },
} });
const gap = Number(values.gap), seed = Number(values.seed);
if (!Number.isFinite(gap) || gap <= 0 || !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error("invalid gap or seed");
const rows = [], elapsed = [];
let observed = false;

function insert(source, anchor, extra) {
  if (source.split(anchor).length !== 2) throw Error("chooser sample hook could not locate " + anchor);
  return source.replace(anchor, extra + anchor);
}

registerHooks({ load(url, context, next) {
  const result = next(url, context);
  if (!url.endsWith("/src/minds/option/choosers/select-set.ts")) return result;
  let source = (typeof result.source === "string" ? result.source : new TextDecoder().decode(result.source)).replaceAll("\r\n", "\n");
  observed = true;
  if (values.rows) {
    // The offers and the blocked strikes of the pricing under way are kept on the selection, under names of the sample's own.
    source = insert(source, "    this.state.offers = [];", "    this.sampleOffers = []; this.sampleBlocked = [];\n");
    const entryCheck = "if (!this.offered(i, now, k)) continue;";
    if (source.split(entryCheck).length !== 2) throw Error("chooser sample hook could not locate " + entryCheck);
    source = source.replace(entryCheck, `const entry = choice.entry(now, k);
        this.records[i].claims = entry.claims;
        if (entry.readiness.kind !== "ready") {
          if (choice.kind === "strike") this.sampleBlocked.push([choice.name(k), k, entry.readiness.reason ?? entry.readiness.kind]);
          continue;
        }`);
    source = insert(source, "        if (!offer) continue;", `
        this.sampleOffers.push({index:i, target:k, name:choice.name(k), kind:choice.kind, aim:choice.targets[k] ?? "",
          claims:this.records[i].claims.map(c=>c.kind+"/"+c.name), open:choice.open, rest:choice.rest,
          worth:offer?.worth ?? null, letGo:offer?.letGo ?? null, free:this.free(i)});
    `);
    source = insert(source, "    for (const i of state.running) if (!this.chosen.includes(i))", `
    const before = state.running.map(i=>({index:i, target:state.aims[i], since:state.since[i], status:this.choices[i].status(now)}));
    `);
    source = insert(source, "    return this.decided(at, true);", `
    globalThis.__chooserRow(at, this.sampleOffers, before, this.chosen.map(i=>[i, this.runsAt(i)]), this.sampleBlocked, this.chosen.map(i=>this.choices[i].name(this.runsAt(i))));
    `);
  } else {
    source = insert(source, "    if (state.decided === now.time)", "    const start = performance.now();\n");
    source = source.replace("return this.decided(at, true);", "const decision = this.decided(at,true); globalThis.__chooserTime(performance.now()-start); return decision;");
  }
  return { ...result, source };
} });
globalThis.__chooserTime = ms => elapsed.push(ms);
globalThis.__chooserRow = (now, offers, before, chosen, blocked, names) => rows.push({
  side: now.sight.view.senses.side, time: now.time, foe: now.focus?.id ?? null,
  state: { range: now.range, apart: now.apart, around: now.around, lead: now.lead, lateness: now.lateness,
    posture: now.posture, foePosture: now.foePosture, phase: now.phase },
  before, offers, chosen, blocked, names, velocity: { ...now.velocity },
});

await import("../../tests/harness/preload-data.mjs");
const { Logger } = await import("@babylonjs/core/Misc/logger.js");
Logger.LogLevels = Logger.NoneLogLevel;
const { buildBout } = await import("../../src/app/node/evaluation.ts");
const { recipeOf } = await import("../../src/app/node/setup.ts");
const { arenaAttributes } = await import("../../src/game/arena/matchup.ts");
const { MINDS } = await import("../../src/app/catalog.ts");
const foe = values.foe ?? values.mind;
if (!MINDS[values.mind] || !MINDS[foe]) throw Error("unknown Mind");
const search = new URLSearchParams({ matchup: "warrior,warrior", control: [values.mind, foe].join(","),
  "left.loadout": "empty,empty", "right.loadout": "empty,empty", gap: String(gap), seed: String(seed) }).toString();
const recipe = values.recipe ? JSON.parse(readFileSync(values.recipe, "utf8")) : recipeOf(search, arenaAttributes(search), "open");
const bout = await buildBout(recipe);
try {
  if (!observed) throw Error("chooser hook was not installed");
  let steps = 0;
  while (!bout.duel.verdict) { bout.world.step(); steps++; }
  const verdict = bout.duel.verdict, decisions = values.rows ? rows.length : elapsed.length;
  if (!decisions) throw Error("recorded no decisions");
  const minds = values.recipe ? ["left", "right"].map(side => Object.keys(MINDS).find(id =>
    JSON.stringify(MINDS[id].config) === JSON.stringify(recipe.minds[side])) ?? "custom") : [values.mind, foe];
  const result = { seed: recipe.seed ?? seed, gap: recipe.gap ?? gap, minds, steps, verdict, decisions, perFighterSecond: decisions / (2 * verdict.time) };
  if (values.rows) {
    const blows = bout.duel.blows.map(({ time, sides }) => ({ time, sides }));
    writeFileSync(values.rows, gzipSync(JSON.stringify({ recipe, ...result, rows, blows })));
    const first = rows.find(r => r.offers.length && r.chosen.length);
    console.log("first decision", JSON.stringify({ time:first.time, state:first.state, offers:first.offers.length,
      chosen:first.chosen, sample:first.offers.find(o=>first.chosen.some(([i,k])=>i===o.index && k===o.target)) }));
  } else {
    elapsed.sort((a,b)=>a-b);
    result.decisionMs = { median:elapsed[Math.ceil(decisions*.5)-1], p99:elapsed[Math.ceil(decisions*.99)-1] };
  }
  console.log(JSON.stringify(result));
} finally { bout.dispose(); }
