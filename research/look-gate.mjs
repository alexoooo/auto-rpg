/**
 * **The look a search needs** ([the skill recipe](../docs/recipes/skill.md#the-procedure)): where a
 * look at a skill's movement is kept (`look.mjs` makes it), the code it is of, and the gate every
 * search passes before it plays a candidate and every training run before it serves a decision
 * (`requireLook`, called by `cmaSearch` and `run-learning-server.mjs`).
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { sourced } from "../src/core/quantity.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
/** The share of its drill's trials a skill's authored part alone passes before its actor is trained or searched over. */
export const ALONE_FLOOR = sourced(0.5, "1", "owner-authored-first", "the share of its drill's trials the authored part alone passes");

/** Where looks are kept. */
export const LOOKS = join(ROOT, "research", "looks");

/** Every file under `dir`, sorted, relative to the repository. */
const filesUnder = (dir) => !existsSync(dir) ? [] : readdirSync(dir).sort().flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? filesUnder(path) : [relative(ROOT, path).replaceAll("\\", "/")];
});

/**
 * **The code a look is of**: the hash of `skill`'s folder, its group's shared code and their records
 * (`src/skills/<group>/<skill>/`, `src/skills/<group>/shared/`, `assets/skills/<group>/<skill>/`, and
 * `assets/skills/<group>/<name>/` for each folder `<name>` of the shared code: a staged way up's
 * record is `staged/`'s), the variation and the settings looked at, and the rate where it is not
 * the game's. A change to any is another look.
 */
export function lookCode(variation, tuning = null, hz = undefined) {
  const skill = variation.split("/")[0], group = readdirSync(join(ROOT, "src", "skills")).find((one) => existsSync(join(ROOT, "src", "skills", one, skill)));
  if (!group) throw new Error(`no skill ${skill} under src/skills`);
  const hash = createHash("sha256").update(JSON.stringify({ variation, tuning, ...(hz === undefined ? {} : { hz }) })), shared = join(ROOT, "src/skills", group, "shared");
  const sharedRecords = !existsSync(shared) ? [] : readdirSync(shared).filter((name) => statSync(join(shared, name)).isDirectory()).sort().map((name) => join(ROOT, "assets/skills", group, name));
  for (const file of [join(ROOT, "src/skills", group, skill), shared, join(ROOT, "assets/skills", group, skill), ...sharedRecords].flatMap(filesUnder))
    hash.update(file).update(readFileSync(join(ROOT, file)));
  return hash.digest("hex").slice(0, 12);
}

/** Whether `value` holds a learned network (`Network`: its `layers` and `actions`) anywhere in it. */
const holdsNetwork = (value) => !!value && typeof value === "object"
  && (("layers" in value && "actions" in value) || Object.values(value).some(holdsNetwork));

/**
 * **Whether `body`'s `variation` runs a learned actor in the game**: its record
 * (`assets/skills/<group>/<skill>/<variation's name>.json`, `body`'s entry) holds a network.
 */
export function hasActor(body, variation) {
  const [skill, name] = variation.split("/"), group = readdirSync(join(ROOT, "src", "skills")).find((one) => existsSync(join(ROOT, "src", "skills", one, skill)));
  const record = group && join(ROOT, "assets/skills", group, skill, `${name}.json`);
  return !!record && existsSync(record) && holdsNetwork(JSON.parse(readFileSync(record, "utf8"))[body]);
}

/** The movement a search of the skill whose record is `record` tunes, as its look names it: a variation itself (`kick/front`), else the skill's own (`regain/regain`). */
export const lookedOf = (record) => record.includes("/") ? record : `${record}/${record}`;

/** Where the look of `body`'s `variation` at `code` is kept. */
export const lookDir = (body, variation, code) => join(LOOKS, body, variation.replace("/", "-"), code);

/**
 * **The gate** ([the skill recipe](../docs/recipes/skill.md#2-look-at-it)): throws unless the look
 * of `body`'s `variation` (with `tuning`, the search's start or the settings written) at the
 * skill's code now has a verdict that says the movement looks like the motion, the frames'
 * judgment, and a count (`look.json`) of at least one trial its drill passes (`passed`, the
 * evaluation's own success: a strike landed, a travel case met, a rise done): it works some of
 * the time. Where the skill runs a learned actor (`hasActor`) or is to be trained
 * (`training`), the look is of it alone, its actor off (`alone`): what its authored part does; and
 * it passes at least `ALONE_FLOOR` of its trials so, authored work first.
 * Every search calls it before it plays a candidate, every training run before it serves a
 * decision, and every write of a skill's record or policy before it writes.
 */
export function requireLook({ body, variation, tuning = null, training = false }) {
  const dir = lookDir(body, variation, lookCode(variation, tuning)), verdict = join(dir, "verdict.md"), counts = join(dir, "look.json");
  const how = `npm run look -- ${body} ${variation}${tuning ? " --tuning <its settings>" : ""}, read the strips, and write ${relative(ROOT, verdict)}`;
  if (!existsSync(verdict) || !existsSync(counts)) throw new Error(`no look at ${body}'s ${variation} as its code is now: look at it first (${how})`);
  const look = JSON.parse(readFileSync(counts, "utf8"));
  if ((training || hasActor(body, variation)) && look.alone !== true)
    throw new Error(`the look at ${body}'s ${variation} (${relative(ROOT, dir)}) is not of it alone, its actor off: look at it again (${how}); the look plays a skill that holds a learned actor alone`);
  if (!/^Looks like the motion: yes\b/m.test(readFileSync(verdict, "utf8")))
    throw new Error(`the look at ${body}'s ${variation} (${relative(ROOT, verdict)}) does not say it looks like the motion: author its code until its frames do (the skill recipe's step 1), then look again`);
  if (look.passed === undefined)
    throw new Error(`the look at ${body}'s ${variation} (${relative(ROOT, counts)}) counts no trials its drill passes: look at it again (${how})`);
  if (!(look.passed >= 1))
    throw new Error(`the look at ${body}'s ${variation} (${relative(ROOT, counts)}): ${look.passed} of ${look.trials} trials passed its drill${look.alone ? ", its actor off" : ""}, so it does not work some of the time: author its code until it does (the skill recipe's step 3), then look again; no search or training tunes what does not work`);
  if ((training || hasActor(body, variation)) && look.passed < ALONE_FLOOR.value * look.trials)
    throw new Error(`authored work first: ${look.passed} of ${look.trials} alone, ${training ? "training" : "a search over its actor"} needs half (the skill recipe's training gate, ${relative(ROOT, counts)}): author its code until its authored part alone passes half its drill, then look again`);
}
