/**
 * **The look a search needs** ([the skill recipe](../docs/recipes/skill.md#the-procedure)): where a
 * look at a skill's movement is kept (`look.mjs` makes it), the code it is of, and the gate every
 * search passes before it plays a candidate and every training run before it serves a decision
 * (`requireLook`, called by `cmaSearch` and `run-learning-server.mjs`), and the check every
 * install of a learned actor passes (`installShares`).
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { sourced } from "../src/core/quantity.ts";
import { readRecordFiles } from "../scripts/skill-record-files.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
/** The share of its drill's trials a skill's authored part alone passes before its actor is trained or searched over. */
export const ALONE_FLOOR = sourced(0.5, "1", "owner-authored-first", "the share of its drill's trials the authored part alone passes");

/** The share of its actor's pass share a skill's authored part alone aims to keep, past `ALONE_FLOOR`, while an authored idea is left. */
export const ALONE_AIM = sourced(2 / 3, "1", "owner-authored-first", "the share of its actor's pass share the authored part alone aims to keep");

/** Where the plans are, one of which lists each skill whose authored work is open. */
const PLANS = join(ROOT, "docs", "plans");

/** Where looks are kept. */
export const LOOKS = join(ROOT, "research", "looks");

/** Every file under `dir`, sorted, each its whole path. */
const filesUnder = (dir) => !existsSync(dir) ? [] : readdirSync(dir).sort().flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? filesUnder(path) : [path];
});

/** The capability `skill` is of in the checkout at `root`: the folder of `src/skills/` that holds its code, or none. */
const groupOf = (skill, root = ROOT) => readdirSync(join(root, "src", "skills")).find((one) => existsSync(join(root, "src", "skills", one, skill)));

/**
 * **The code a look is of**: the hash of `skill`'s folder, its group's shared code and their records
 * (`src/skills/<group>/<skill>/`, `src/skills/<group>/shared/`, `assets/skills/<group>/<skill>/`, and
 * `assets/skills/<group>/<name>/` for each folder `<name>` of the shared code: a staged way up's
 * record is `staged/`'s), the variation and the settings looked at, the rate where it is not
 * the game's, and the variations its bodies have beside it (`beside`, balance's walk; kept as `held` in the hash, as looks were coded so), with their
 * skills' code and records. A change to any is another look. It is read of the checkout at `root`, this one where none is named.
 */
export function lookCode(variation, { tuning = null, hz, beside = [], root = ROOT } = {}) {
  const hash = createHash("sha256").update(JSON.stringify({ variation, tuning, ...(hz === undefined ? {} : { hz }), ...(beside.length ? { held: beside } : {}) }));
  for (const skill of [variation, ...beside].map((one) => one.split("/")[0])) {
    const group = groupOf(skill, root);
    if (!group) throw new Error(`no skill ${skill} under src/skills`);
    const shared = join(root, "src/skills", group, "shared");
    const sharedRecords = !existsSync(shared) ? [] : readdirSync(shared).filter((name) => statSync(join(shared, name)).isDirectory()).sort().map((name) => join(root, "assets/skills", group, name));
    for (const file of [join(root, "src/skills", group, skill), shared, join(root, "assets/skills", group, skill), ...sharedRecords].flatMap(filesUnder))
      hash.update(relative(root, file).replaceAll("\\", "/")).update(readFileSync(file));
  }
  return hash.digest("hex").slice(0, 12);
}

/** Whether `value` holds a learned network (`Network`: its `layers` and `actions`) anywhere in it. */
export const holdsNetwork = (value) => !!value && typeof value === "object"
  && (("layers" in value && "actions" in value) || Object.values(value).some(holdsNetwork));

/**
 * **Whether `body`'s `variation` runs a learned actor in the game**: its record
 * (`assets/skills/<group>/<skill>/<variation's name>.json`, `body`'s entry) holds a network.
 */
export function hasActor(body, variation) {
  const [skill, name] = variation.split("/"), group = groupOf(skill);
  const record = group && join(ROOT, "assets/skills", group, skill, name);
  return !!record && holdsNetwork(readRecordFiles(record)[body]);
}

/** The movement a search of the skill whose record is `record` tunes, as its look names it: a variation itself (`low-kick/swing`), else the skill's own (`rock-up/rock-up`). */
export const lookedOf = (record) => record.includes("/") ? record : `${record}/${record}`;

/** Where the look of `body`'s `variation` at `code` is kept. */
export const lookDir = (body, variation, code) => join(LOOKS, body, variation.replace("/", "-"), code);

/** That place as the hub's record names it: from the repository's root, with forward slashes. */
export const lookName = (body, variation, code) => relative(ROOT, lookDir(body, variation, code)).replaceAll("\\", "/");

/**
 * Whether `look` is of the skill's authored part: one played with its actor off (`alone`), or any
 * look of a skill that holds no learned actor (`learned`), which has nothing else to play. The gate
 * asked a skill's first training for a look that says `alone`, which a look says only of a skill
 * that holds an actor, so no skill without one could be given its first.
 */
const readAlone = (look, learned) => !learned || look.alone === true;

/**
 * **The gate** ([the skill recipe](../docs/recipes/skill.md#2-look-at-it)): throws unless the look
 * of `body`'s `variation` (with `tuning`, the search's start or the settings written) at the
 * skill's code now is there, read of what its authored part does where the skill runs a learned
 * actor (`hasActor`, `readAlone`). What its verdict says is held to by the hub, which runs what calls
 * this: a skill being developed is neither priced nor played in fights on a no (`unseen`, `hub/recipe.mjs`). What is about to work on the skill's drill, a search scored on it (`drill`) or
 * a training on it (`training`), also needs its count (`look.json`): at least one trial its
 * drill passes (`passed`, the evaluation's own success: a travel case met, a rise done), so it
 * works some of the time there; and where the skill runs a learned actor or is to be trained,
 * its authored part passes at least `ALONE_FLOOR` of its trials, authored work first. What
 * does not work on the drill reads no count: how many scripted trials a strike passes told none
 * of its changes as its fights did, so a record's write and a predictor's fit wait on the
 * look alone.
 * Every search calls it before it plays a candidate, every training run before it serves a
 * decision, every write of a skill's record or policy before it writes, and every write of a
 * table of predictors (`requireLooks`).
 */
export function requireLook({ body, variation, tuning = null, drill = false, training = false }) {
  const dir = lookDir(body, variation, lookCode(variation, { tuning })), verdict = join(dir, "verdict.md"), counts = join(dir, "look.json");
  const how = `npm run look -- ${body} ${variation}${tuning ? " --tuning <its settings>" : ""}, read the strips, and write ${relative(ROOT, verdict)}`;
  if (!existsSync(verdict) || !existsSync(counts)) throw new Error(`no look at ${body}'s ${variation} as its code is now: look at it first (${how})`);
  const look = JSON.parse(readFileSync(counts, "utf8"));
  const learned = hasActor(body, variation) || holdsNetwork(tuning);
  if (!readAlone(look, learned))
    throw new Error(`the look at ${body}'s ${variation} (${relative(ROOT, dir)}) is not of it alone, its actor off: look at it again (${how}); the look plays a skill that holds a learned actor alone`);
  if (!drill && !training) return;
  if (look.passed === undefined)
    throw new Error(`the look at ${body}'s ${variation} (${relative(ROOT, counts)}) counts no trials its drill passes: look at it again (${how})`);
  if (!(look.passed >= 1))
    throw new Error(`the look at ${body}'s ${variation} (${relative(ROOT, counts)}): ${look.passed} of ${look.trials} trials passed its drill${look.alone ? ", its actor off" : ""}, so it does not work some of the time: author its code until it does (the skill recipe's step 3), then look again; no search or training tunes what does not work`);
  if ((training || learned) && look.passed < ALONE_FLOOR.value * look.trials)
    throw new Error(`authored work first: ${look.passed} of ${look.trials} alone, ${training ? "training" : "a search over its actor"} needs half (the skill recipe's training gate, ${relative(ROOT, counts)}): author its code until its authored part alone passes half its drill, then look again`);
}

/**
 * **The gate on a table of predictors** (strikes', steps', edges', which a Mind prices by,
 * `research/skills/predictors.mjs`): throws unless each body and skill `fitted` (`{ body, skill }`)
 * passes the gate (`requireLook`) at its code now. A skill not looked at is not priced into
 * the Mind.
 */
export function requireLooks(fitted) {
  for (const key of new Set(fitted.map(({ body, skill }) => JSON.stringify([body, lookedOf(skill)])))) {
    const [body, variation] = JSON.parse(key);
    requireLook({ body, variation });
  }
}

/** Whether a plan lists `variation` (`` `skill/name` ``) under its "Authored work open" heading. */
export const authoredWorkOpen = (variation) => !existsSync(PLANS) ? false : readdirSync(PLANS).filter((name) => name.endsWith(".md")).some((name) => {
  const text = readFileSync(join(PLANS, name), "utf8"), at = text.indexOf("\n## Authored work open");
  return at >= 0 && text.slice(at + 1).split("\n## ")[0].includes(`\`${variation}\``);
});

/**
 * **An install of a learned actor, checked**: `body`'s `variation` at `tuning` (the settings
 * written, its actor in them) passes the gate alone (`requireLook`, as training reads it), and its
 * look holds the same trials played with its actor (`actor.json`, `look.mjs --actor`). Their pass
 * shares, written beside the actor in its record's `made`; refused where the authored part alone
 * keeps under `ALONE_AIM` of its actor's share and no plan lists the skill's authored work open
 * (`authoredWorkOpen`), so what training covers is not forgotten.
 */
export function installShares({ body, variation, tuning }) {
  requireLook({ body, variation, tuning, training: true });
  const dir = lookDir(body, variation, lookCode(variation, { tuning })), played = join(dir, "actor.json");
  if (!existsSync(played)) throw new Error(`no look at ${body}'s ${variation} with the actor it installs: play it (npm run look -- ${body} ${variation} --tuning <its settings> --actor)`);
  const alone = JSON.parse(readFileSync(join(dir, "look.json"), "utf8")), actor = JSON.parse(readFileSync(played, "utf8"));
  const shares = { alone: alone.passed / alone.trials, actor: actor.passed / actor.trials }, fault = shareFault(shares, variation, authoredWorkOpen(variation));
  if (fault) throw new Error(`${body}'s ${fault}`);
  return shares;
}

/** Why an install of `variation` with these pass `shares` is refused, or null: alone under `ALONE_AIM` of its actor's, its authored work not listed `open`. */
const shareFault = ({ alone, actor }, variation, open) => alone >= ALONE_AIM.value * actor || open ? null
  : `${variation} alone passes ${alone.toFixed(2)} of its drill, under two-thirds of its actor's ${actor.toFixed(2)}: author it further, or list \`${variation}\` under "Authored work open" in its plan with the ideas left`;

/** The words a record's `made` carries of its install's shares (`installShares`). */
export const sharesMade = ({ alone, actor }) => `; alone it passes ${alone.toFixed(2)} of its drill, with its actor ${actor.toFixed(2)}`;
