/**
 * **The entrants a script of the bank is given** (`bank.mjs`, `fork-bank.mjs`,
 * `fight-reading.mjs`): each a tournament entrant's name (`mind/body/left,right`), or a JSON file
 * holding one whole, a `Subject` whose value is an `Entrant`: a fighter with a mind of its own,
 * which no name gives (`entrantOf`, `src/app/hub/facts.ts`).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The subjects `given` names, of the evaluation `tournament`. */
export const entrantsOf = (tournament, given) => given.map((one) => existsSync(one) ? JSON.parse(readFileSync(one, "utf8")) : tournament.subjects([one])[0]);

/** Where an entrant given whole is written for a script to read: disposable (`npm run clean`), written again each time it is given. */
const WHOLE = fileURLToPath(new URL("../../.tmp/entrants", import.meta.url));

/** What a script is given for `entrant`: its name, or a file written holding it whole. */
export function argumentOf(entrant, folder = WHOLE) {
  if (typeof entrant === "string") return entrant;
  mkdirSync(folder, { recursive: true });
  const file = join(folder, `${entrant.id.replace(/[^\w.-]+/g, "_")}.json`);
  writeFileSync(file, JSON.stringify(entrant));
  return file;
}
