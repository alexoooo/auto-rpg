/**
 * **A skill's records**: each body's settings of a skill tuned per body (`SkillRecord`,
 * `src/skills/framework/records.ts`), written as the core reads them into
 * `assets/skills/<capability>/<implementation>/<skill>.json` (a strike's, its variation's:
 * `assets/skills/strikes/<skill>/<variation>.json`), each by its model (`man`) beside the
 * records already there, and the bodies with one into its `.meta.json` beside it; a strike thrown with
 * an item (`ExecutorPart.weapon`), by its model and then by the item, as a loadout names it (`club`).
 * What is one hand's own in a strike's settings is the right hand's: the left throws its mirror. A row is
 * refused unless its settings are the skill's whole and valid. A search that tunes a skill on a
 * body writes its row through `writeRecord` (`research/skills/skill-search.mjs`); by hand, a row is
 * written from a file of settings and says how they were made.
 *
 *   node research/skills/skill-records.mjs <skill> <model> [--item <item>] --made "<how it was made>" --settings <settings.json>
 *   node research/skills/skill-records.mjs <skill> <model> [--item <item>] --remove
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { readRecordFiles, writeRecordFiles } from "../../scripts/skill-record-files.mjs";
import { holdsNetwork, installShares, lookedOf, requireLook, sharesMade } from "../look-gate.mjs";
import { validSitBack, validStepUp } from "../../src/skills/recovery/shared/staged/records.ts";
import { STRIKES } from "../../src/skills/strikes/index.ts";
import { CARRIED, carriedItem } from "../../src/core/bodies/items/carried.ts";
import { RUN_PART } from "../../src/skills/locomotion/run/index.ts";
import { wholeRecipe } from "../../src/skills/recovery/righting-recipe/righting-recipe/recipe.ts";

/** Each skill tuned per body: whether settings are its whole and valid; a strike's by its variation (`<skill>/<variation>`), as the strike says (`Strike.whole`). */
export const SKILLS = Object.freeze({
  "step-up": validStepUp,
  "sit-back": validSitBack,
  righting: (s) => s !== null && typeof s === "object" && wholeRecipe(s),
  "run": (s) => s !== null && typeof s === "object" && "walk" in s && "run" in s
    && Object.keys(s).every((key) => RUN_PART.tuning.includes(key)) && RUN_PART.faults({ kind: "run", tuning: s }).length === 0,
  ...Object.fromEntries(STRIKES.flatMap(({ part, whole }) => part.variations.map((variation) =>
    [`${part.defaults.kind}/${variation}`, (s) => s !== null && typeof s === "object" && whole(s)]))),
});

/** The type of item each strike thrown with one is thrown with, by its records' names. */
const WEAPONS = new Map(STRIKES.flatMap(({ part }) => part.weapon === undefined ? [] : part.variations.map((variation) => [`${part.defaults.kind}/${variation}`, part.weapon])));

/** Refuses an `item` that `skill` is not thrown with, and none where it is thrown with one. */
function checkItem(skill, item) {
  const weapon = WEAPONS.get(skill);
  if (weapon === undefined ? item !== undefined : !CARRIED.includes(item) || carriedItem(item)?.type !== weapon)
    throw new Error(weapon === undefined ? `${skill} is thrown with no item: it has one record a body` : `${skill} is thrown with a ${weapon}: name one (--item), not ${item ?? "none"}`);
}

/** Where `skill`'s records are, without their extension; a name with a variation (`low-kick/swing`) is that variation's of the strike. */
const pathOf = (skill) => {
  if (skill.startsWith("run/")) return `assets/skills/locomotion/${skill}`;
  if (skill.includes("/")) return `assets/skills/strikes/${skill}`;
  const directory = skill === "step-up" || skill === "sit-back" ? "recovery/staged"
    : skill === "righting" ? "recovery/righting" : "locomotion/run";
  return `assets/skills/${directory}/${skill}`;
};

/** Every body's records of `skill`, as its file holds them now. */
export const recordsOf = (skill) => readRecordFiles(pathOf(skill));

/** `body`'s record of `skill`, with `loadout`'s item of its type where it is thrown with one (the right hand's first); undefined where it has none. */
export function recordOf(skill, body, loadout) {
  const own = recordsOf(skill)[body], weapon = WEAPONS.get(skill);
  if (weapon === undefined || !own) return own;
  return [loadout.right, loadout.left].filter((item) => carriedItem(item)?.type === weapon).map((item) => own[item]).find((one) => one);
}

/** Write `skill`'s records and the bodies with one, and the items each has one with where it is thrown with one. */
function writeRecords(skill, records) {
  const sorted = Object.fromEntries(Object.keys(records).sort().map((body) => [body, records[body]]));
  writeRecordFiles(pathOf(skill), sorted);
  writeFileSync(`${pathOf(skill)}.meta.json`, `${JSON.stringify({ bodies: WEAPONS.has(skill) ? Object.fromEntries(Object.entries(sorted).map(([body, byItem]) => [body, Object.keys(byItem)])) : Object.keys(sorted) })}\n`);
}

/**
 * Write `body`'s record of `skill` (with `item`, where it is thrown with one): its `settings`, whole, and how they were `made`; only on a look
 * at those settings (`requireLook`, the look a search of the skill names: `lookedOf`), and where
 * they hold a learned actor, on its install's check, its pass shares said in `made` (`installShares`).
 * A `network` among them, the actor a research tuning names, is the record's own `network`, as the
 * game reads a record's actor (`tunedNetwork`), not one of its settings.
 */
export function writeRecord(skill, body, made, settings, item) {
  checkItem(skill, item);
  const valid = SKILLS[skill], { network, ...own } = settings ?? {};
  if (!valid) throw new Error(`${skill} is no skill tuned per body: one of ${Object.keys(SKILLS).join(", ")}`);
  if (!made) throw new Error("a record says how it was made");
  if (!valid(own)) throw new Error(`${body}'s ${skill}: its settings are not the skill's whole and valid`);
  // A learned actor installed says what its authored part alone passes beside it (`installShares`).
  const looked = { body, variation: lookedOf(skill), tuning: settings };
  const said = holdsNetwork(settings) ? made + sharesMade(installShares(looked)) : (requireLook(looked), made);
  const records = recordsOf(skill), record = { made: said, settings: own, ...(network ? { network } : {}) };
  writeRecords(skill, { ...records, [body]: item === undefined ? record : { ...records[body], [item]: record } });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values, positionals: [skill, body] } = parseArgs({ options: { made: { type: "string" }, settings: { type: "string" }, item: { type: "string" }, remove: { type: "boolean" } }, allowPositionals: true });
  if (!skill || !body) throw new Error("usage: <skill> <model> [--item <item>] --made <text> --settings <settings.json> | --remove");
  if (values.remove) {
    checkItem(skill, values.item);
    const { [body]: own, ...rest } = recordsOf(skill), { [values.item ?? ""]: _, ...kept } = own ?? {};
    writeRecords(skill, values.item === undefined || Object.keys(kept).length === 0 ? rest : { ...rest, [body]: kept });
  } else writeRecord(skill, body, values.made, JSON.parse(readFileSync(values.settings, "utf8")), values.item);
  console.log(`${skill}: ${Object.keys(recordsOf(skill)).join(", ")}`);
}
