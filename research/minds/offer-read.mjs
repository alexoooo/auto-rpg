/**
 * **What is on offer** (the predictors plan's tool): over a matchup's fight record (`record.mjs`),
 * for each Option, the share of decisions its search weighed it at (`lines`), by how the foe
 * stands or lies (`Reading.foePosture`) and the phase (`Reading.phase`), and how often the body
 * took it. An Option seldom on offer where it should be is a skill's or an Option's defect to find
 * here, not a price's. It plays nothing.
 *
 *   node research/minds/offer-read.mjs <entrant> [<entrant>] [--commit <sha>] [--kinds]
 *
 * `--commit` reads only the rows played on that commit (a prefix); `--kinds` reads Options by their
 * kind (`LINE`'s `kind`), not their names.
 */
import { parseArgs } from "node:util";
import { folderOf, LINE, rowsIn } from "./record.mjs";

const { values: flags, positionals } = parseArgs({ allowPositionals: true, options: { commit: { type: "string" }, kinds: { type: "boolean", default: false } } });
if (positionals.length < 1 || positionals.length > 2) throw new Error("usage: node research/minds/offer-read.mjs <entrant> [<entrant>] [--commit <sha>] [--kinds]");
const [a, b = a] = positionals, AT = Object.freeze(Object.fromEntries(LINE.map((name, k) => [name, k])));

/** Decisions by group, and of each, how many weighed and took each Option. */
const decisions = new Map(), weighed = new Map(), took = new Map();
const count = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);
let rows = 0;
for await (const row of rowsIn(folderOf([a, b]))) {
  if (flags.commit && !row.commit?.startsWith(flags.commit)) continue;
  rows++;
  for (const root of row.roots) {
    const groups = ["every state", `foe ${root.reading.foePosture}`, `phase ${root.reading.phase}`];
    const nameOf = (line) => flags.kinds ? line[AT.kind] : row.options[line[AT.option]];
    const names = new Set(root.lines.map(nameOf)), ran = root.ran ? root.lines.find((l) => l[AT.option] === root.ran[0] && l[AT.target] === root.ran[1]) : null;
    for (const group of groups) {
      count(decisions, group);
      for (const name of names) count(weighed, `${group}|${name}`);
      if (ran) count(took, `${group}|${nameOf(ran)}`);
    }
  }
}

const groups = [...decisions.keys()].sort((x, y) => x === "every state" ? -1 : y === "every state" ? 1 : x.localeCompare(y));
const names = [...new Set([...weighed.keys()].map((key) => key.split("|")[1]))].sort((x, y) => (weighed.get(`every state|${y}`) ?? 0) - (weighed.get(`every state|${x}`) ?? 0));
console.log(`${rows} bouts of ${a === b ? `${a}'s mirror` : `${a} against ${b}`}${flags.commit ? ` played on ${flags.commit}` : ""}: each Option's share of decisions weighed, and taken, by group`);
for (const group of groups) {
  console.log(`\n${group}: ${decisions.get(group)} decisions`);
  for (const name of names) {
    const n = weighed.get(`${group}|${name}`) ?? 0, t = took.get(`${group}|${name}`) ?? 0, all = decisions.get(group);
    if (n > 0) console.log(`  ${(100 * n / all).toFixed(1).padStart(5)} % weighed, ${(100 * t / all).toFixed(1).padStart(5)} % taken  ${name}`);
  }
}
