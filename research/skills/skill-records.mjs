/**
 * **A skill's records**: each body's settings of a skill tuned per body (`SkillRecord`,
 * `src/skills/framework/records.ts`), written as the core reads them into
 * `assets/skills/<capability>/<implementation>/<skill>.json` (a strike's, its variation's:
 * `assets/skills/strikes/<skill>/<variation>.json`), each by its model (`man`) beside the
 * records already there, and the bodies with one into its `.meta.json` beside it. A row is
 * refused unless its settings are the skill's whole and valid. A search that tunes a skill on a
 * body writes its row through `writeRecord` (`research/skills/skill-search.mjs`); by hand, a row is
 * written from a file of settings and says how they were made.
 *
 *   node research/skills/skill-records.mjs <skill> <model> --made "<how it was made>" --settings <settings.json>
 *   node research/skills/skill-records.mjs <skill> <model> --remove
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { holdsNetwork, installShares, lookedOf, requireLook, sharesMade } from "../look-gate.mjs";
import { validSitBack, validStepUp } from "../../src/skills/recovery/shared/staged/records.ts";
import { validSwordThrust } from "../../src/skills/strikes/sword-thrust/index.ts";
import { validSwing } from "../../src/skills/strikes/shared/swing.ts";
import { WALK_RUN_PART } from "../../src/skills/locomotion/walk-run/index.ts";
import { wholeRecipe } from "../../src/skills/recovery/righting-recipe/righting-recipe/recipe.ts";
import { wholeBite } from "../../src/skills/strikes/bite/bite/bite.ts";
import { wholeFrontKick } from "../../src/skills/strikes/shared/kick.ts";
import { validStraightDrive } from "../../src/skills/strikes/shared/straight-drive.ts";

/** Each skill tuned per body: whether settings are its whole and valid. */
export const SKILLS = Object.freeze({
  "step-up": validStepUp,
  "sit-back": validSitBack,
  righting: (s) => s !== null && typeof s === "object" && wholeRecipe(s),
  bite: (s) => s !== null && typeof s === "object" && wholeBite(s),
  "walk-run": (s) => s !== null && typeof s === "object" && "walk" in s && "run" in s
    && Object.keys(s).every((key) => WALK_RUN_PART.tuning.includes(key)) && WALK_RUN_PART.faults({ kind: "walk-run", tuning: s }).length === 0,
  // `its-way`'s own record, a walk and run's whole (`assets/skills/locomotion/walk-run/its-way.json`).
  "walk-run/its-way": (s) => s !== null && typeof s === "object" && "walk" in s && "run" in s
    && Object.keys(s).every((key) => WALK_RUN_PART.tuning.includes(key)) && WALK_RUN_PART.faults({ kind: "walk-run", tuning: s }).length === 0,
  "sword-thrust": (s) => s !== null && typeof s === "object" && validSwordThrust(s),
  "club-blow": (s) => s !== null && typeof s === "object" && validSwing(s),
  bonk: (s) => s !== null && typeof s === "object" && validSwing(s),
  "kick/front": (s) => s !== null && typeof s === "object" && wholeFrontKick(s),
  "low-kick/front": (s) => s !== null && typeof s === "object" && wholeFrontKick(s),
  "straight-punch/head": (s) => s !== null && typeof s === "object" && validStraightDrive(s),
});

/** Each strike's variation whose records these are: its file of settings. */
const VARIATIONS = Object.freeze({ bite: "bite", "sword-thrust": "drive", "club-blow": "swing", bonk: "swing" });

/** Where `skill`'s records are, without their extension; a name with a variation (`kick/front`) is that variation's of the strike. */
const pathOf = (skill) => {
  if (skill.startsWith("walk-run/")) return `assets/skills/locomotion/${skill}`;
  if (skill.includes("/")) return `assets/skills/strikes/${skill}`;
  const directory = skill === "step-up" || skill === "sit-back" ? "recovery/staged"
    : skill === "righting" ? "recovery/righting" : skill === "walk-run" ? "locomotion/walk-run" : `strikes/${skill}`;
  return `assets/skills/${directory}/${VARIATIONS[skill] ?? skill}`;
};

/** Every body's records of `skill`, as its file holds them now. */
export const recordsOf = (skill) => existsSync(`${pathOf(skill)}.json`) ? JSON.parse(readFileSync(`${pathOf(skill)}.json`, "utf8")) : {};

/** Write `skill`'s records and the bodies with one. */
function writeRecords(skill, records) {
  const sorted = Object.fromEntries(Object.keys(records).sort().map((body) => [body, records[body]]));
  writeFileSync(`${pathOf(skill)}.json`, `${JSON.stringify(sorted, null, 2)}\n`);
  writeFileSync(`${pathOf(skill)}.meta.json`, `${JSON.stringify({ bodies: Object.keys(sorted) })}\n`);
}

/**
 * Write `body`'s record of `skill`: its `settings`, whole, and how they were `made`; only on a look
 * at those settings (`requireLook`, the look a search of the skill names: `lookedOf`), and where
 * they hold a learned actor, on its install's check, its pass shares said in `made` (`installShares`).
 * A `network` among them, the actor a research tuning names, is the record's own `network`, as the
 * game reads a record's actor (`tunedNetwork`), not one of its settings.
 */
export function writeRecord(skill, body, made, settings) {
  const valid = SKILLS[skill], { network, ...own } = settings ?? {};
  if (!valid) throw new Error(`${skill} is no skill tuned per body: one of ${Object.keys(SKILLS).join(", ")}`);
  if (!made) throw new Error("a record says how it was made");
  if (!valid(own)) throw new Error(`${body}'s ${skill}: its settings are not the skill's whole and valid`);
  // A learned actor installed says what its authored part alone passes beside it (`installShares`).
  const looked = { body, variation: lookedOf(skill), tuning: settings };
  const said = holdsNetwork(settings) ? made + sharesMade(installShares(looked)) : (requireLook(looked), made);
  writeRecords(skill, { ...recordsOf(skill), [body]: { made: said, settings: own, ...(network ? { network } : {}) } });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values, positionals: [skill, body] } = parseArgs({ options: { made: { type: "string" }, settings: { type: "string" }, remove: { type: "boolean" } }, allowPositionals: true });
  if (!skill || !body) throw new Error("usage: <skill> <model> --made <text> --settings <settings.json> | --remove");
  if (values.remove) {
    const { [body]: _, ...rest } = recordsOf(skill);
    writeRecords(skill, rest);
  } else writeRecord(skill, body, values.made, JSON.parse(readFileSync(values.settings, "utf8")));
  console.log(`${skill}: ${Object.keys(recordsOf(skill)).join(", ")}`);
}
