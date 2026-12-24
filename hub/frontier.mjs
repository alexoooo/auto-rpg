/**
 * **The frontier the game lists** (`FRONTIER`, read by `src/app/frontier.ts`): the few fighters that
 * stand for the frontier (`listedOf`, each body, physique and loadout apart) as the hub's record stands, a fighter a line,
 * the cheapest first as the Arena lists them. It is the one thing of the hub's record kept in Git,
 * so every copy of the game holds the fighters kept; the hub writes it when the list it reads
 * differs (`keptFrontier`) and commits it then.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fightersOf, listedOf, rated } from "../src/app/hub/ratings.ts";

/** Where the frontier is kept, from the repository's root. */
export const FRONTIER = "hub/frontier.json";

/** The facts that move the frontier: a fighter played, a reading of its compute. */
export const movesFrontier = (fact) => fact.type === "tried" || fact.type === "compute";

/** The fighters `listed`, as `FRONTIER` holds them. */
const frontierText = (listed) => `[\n${listed.map((fighter) => JSON.stringify(fighter)).join(",\n")}\n]\n`;

/** Write what the game lists of the record's `facts` under `root` where it differs from what is there: how many fighters it lists, or null where it was the same. */
export function keptFrontier(root, facts) {
  const file = resolve(root, FRONTIER), listed = listedOf(rated(facts), fightersOf(facts)), text = frontierText(listed);
  if (existsSync(file) && readFileSync(file, "utf8") === text) return null;
  writeFileSync(file, text);
  return listed.length;
}
