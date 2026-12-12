/**
 * **The frontier the game lists** (`FRONTIER`, read by `src/app/frontier.ts`): the hub's frontier
 * (`frontierOf`, each body, physique and loadout apart) as its record stands, a fighter a line,
 * the cheapest first as the Arena lists them. It is the one thing of the hub's record kept in Git,
 * so every copy of the game holds the fighters kept; the hub writes it when the frontier it reads
 * differs (`keptFrontier`) and commits it then.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { frontierOf } from "../src/app/hub/ratings.ts";

/** Where the frontier is kept, from the repository's root. */
export const FRONTIER = "hub/frontier.json";

/** The facts that move the frontier: a fighter played, a reading of its compute. */
export const movesFrontier = (fact) => fact.type === "tried" || fact.type === "compute";

/** The frontier of `facts` as `FRONTIER` holds it. */
export const frontierText = (facts, front = frontierOf(facts)) => `[\n${front.map((fighter) => JSON.stringify(fighter)).join(",\n")}\n]\n`;

/** Write the frontier of `facts` under `root` where it differs from what is there: how many fighters it holds, or null where it was the same. */
export function keptFrontier(root, facts, front = frontierOf(facts)) {
  const file = resolve(root, FRONTIER), text = frontierText(facts, front);
  if (existsSync(file) && readFileSync(file, "utf8") === text) return null;
  writeFileSync(file, text);
  return front.length;
}
