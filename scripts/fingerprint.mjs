import { workerJobPool } from "../research/worker-jobs.mjs";
import { isRefused } from "../src/core/refusal.ts";
import { rulebook } from "../src/combat/rulebook.ts";
/**
 * A fingerprint of what the game does: fights in the arena and the crypt, the game's Mind against
 * itself at each range it fights at, a fighter whose AI is a file beside the Mind it is made of, a
 * crowd fight, a duel played back from what it recorded, the
 * lab's run, a trial of each table reading, of each rung of the Strike drill that no cell reads and of a fight's
 * strikes read as a drill's, the generated levels, what a walk through one reveals, and the shader
 * code the crypt's look writes from a level and a camera's bearing. A structural change, one that moves code
 * without changing what it computes, leaves every line as it was; read the output before the
 * change and compare after, on the same machine. It is not a test: a change that means to change
 * how a fight plays changes its lines, and says so.
 *
 *   node scripts/fingerprint.mjs [--full] [--fresh] [--workers 12] [--character] [--only <regex>] [--trials <n>] [--json <file>] [--compare <file> [--variation <skill/variation>]...] [--relay <steps>]
 *
 * It plays a sample, a few minutes on eight lanes: every mind in one fight, each fight
 * `FIGHT_SECONDS` long, the mirror at every third gap, and a trial of the first reading of each
 * skill's drill on each body. `--full` plays every case it has instead (every mind with every
 * loadout, every gap, every reading of every cell, the Strike drill's rungs no cell reads, a
 * fight's strikes read as the drill's), each fight 30 s long: over half an hour, for
 * a change whose reach the sample may not show. The two keep different records, and one is never
 * compared with the other.
 *
 * A table case plays one trial of its reading. `--trials` plays that many of each, spread evenly
 * over the reading's trials with the first among them, for a change to how a trial is read or
 * judged, whose reach one trial does not show: its line counts the outcomes they came to. A run of
 * one count is never compared with a run of another.
 *
 * A run keeps each case's record by what the run reads of the repository (`KEPT`,
 * `implementationOf`), so a case already played on the same code and data is read back, not
 * played: the reading before a change is the one the change before it left. `--fresh` plays
 * them again.
 *
 * `--only` runs the cases whose names match, `--only .` every one; where it is left out, those of whom the
 * work is on run (`cases`, `hub/focus.json`). `--json` writes each case's record as well, and
 * `--compare` reads such a file and names every case whose record differs: it fails on a pose,
 * and names a state or physics difference without failing, since a change may reshape what a
 * bout keeps and still play it to the bit. A fight's record names the variations its bodies run
 * (`variationsOf`); given `--variation`, a change to those variations' code, `--compare` lets a case
 * that runs one of them move and fails on any other that moves, so a change to one variation is
 * shown to move only the cases that run it. The engine is `CORE_ENGINE`'s (`tests/harness/core-stand.mjs`).
 *
 * `--relay` plays each arena fight and each crypt again in legs of that many steps (`playLegs`): each leg is
 * played by a fresh one made alike, with new Minds, from the save straight play left at the leg's start, and
 * must end on the save straight play left at its end; so a relay of them ends where straight play does. The
 * command fails naming each fight with a leg that does not, the leg's first step and where the two saves first
 * differ. So what a Mind, and a crypt, remembers from step to step is in its saved state: a fresh one drops
 * whatever it keeps elsewhere. It does not drop what a module keeps in a map of its own, it plays only the
 * fights `arena` and `cryptFight` build, and it loads only into one that has not played. A count no decision
 * period divides (127) hands over at every phase of a Mind's decisions; 120 always at the same one.
 *
 * `--character` prints instead what the Character Lab's checks measure on its two models: the
 * lines a change to `scripts/character-lab/validation.mjs` or `contact.mjs` must leave as they were.
 *
 * One line a case, each ending in the first 16 hex digits of a SHA-256. A pose hash is `traceOf`'s
 * digest (`src/evaluation/trace.ts`): every segment's position and rotation after every step of
 * the case, so a difference the bodies recover from still shows. Node, core world
 * (`src/core/world/world.ts`), Rapier, 120 Hz; each case in a world of its own, on a worker thread. A
 * case reads no clock and no `Math.random`.
 */
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { deserialize, serialize } from "node:v8";
import { isMainThread, parentPort } from "node:worker_threads";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader.js";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Logger } from "@babylonjs/core/Misc/logger.js";
import { Scene } from "@babylonjs/core/scene.js";
import "@babylonjs/loaders/glTF/index.js";
import { SIDES } from "../src/game/arena/duel.ts";
import { CHARACTERS, WEAPONS, clipFor, shownGroups } from "../src/game/appearance/characters.ts";
import { controlsFor, defaultControl, recipeOf, LAB_MIND } from "../src/app/node/setup.ts";
import { SERVO_SECONDS, commandsBody } from "../src/control/body.ts";
import { stockBody } from "../src/app/stock-body.ts";
import { loadoutKey } from "../src/core/bodies/items/carried.ts";
import { standingDriver, standingSkills } from "../src/app/standing-skills.ts";
import { MINDS, GAME } from "../src/app/catalog.ts";
import { optionsOf } from "../src/minds/option/assembly/config.ts";
import { tableCells, buildBout, buildTeamBout } from "../src/app/node/evaluation.ts";
import { saveState } from "../src/core/state.ts";
import { NO_LEAD } from "../src/minds/command/senses.ts";
import { STAND_ORDERS } from "../src/minds/orders.ts";
import { drillTrials, meanValue, playTrial, subjectOf } from "../research/drill-trials.mjs";
import { readFought } from "../src/evaluation/strike/fought.ts";
import { BODY_MODELS, HUMANOID_MODELS, modelCharacter, modelSpec } from "../src/core/bodies/models.ts";
import { runMap } from "../src/game/dungeon/run.ts";
import { createMind } from "../src/minds/seat/create-mind.ts";
import { generateCryptDungeon } from "../src/game/dungeon/crypt-dungeon.ts";
import { generateRobbedCrypt, LAYOUTS } from "../src/game/dungeon/robbed/robbed-crypt.ts";
import { CryptWeathering } from "../src/app/browser/dungeon/crypt-weathering.ts";
import { generateLevel } from "../src/game/dungeon/level.ts";
import { REFERENCE_BATTLE, referenceChamber } from "../src/game/dungeon/reference.ts";
import { clearSegment, distance, findPath, reveal, walkable } from "../src/game/dungeon/map.ts";
import { cutawayShader, REFERENCE_LOOK } from "../src/app/browser/dungeon/reference-look.ts";
import { createDungeonRun, crowdFight, defaultFighters, labActor } from "../src/app/node/game.ts";
import { revealScenery } from "../src/app/browser/dungeon/scenery-visibility.ts";
import { startLocomotion } from "../src/game/lab/locomotion-mode.ts";
import { TRACKS, trackOf } from "../src/game/lab/track.ts";
import { BOUT_ENGINE } from "../research/bout.mjs";
import { seededBareRecipe } from "../research/bare-recipe.mjs";
import { entrantRecipes } from "../research/entrant-recipes.mjs";
import { surface } from "./character-lab/contact.mjs";
import {
  contactPatch, forearmExpansion, gripDistances, gripGap, skinPart, skinRegions, surfaceIndex, wristAreaRatio,
} from "./character-lab/validation.mjs";
import { CORE_ENGINE, coreStand, freshEngine } from "../tests/harness/core-stand.mjs";
import { traceOf } from "../src/evaluation/trace.ts";
import { loadData as loadStore } from "../src/core/data/store.ts";
import { applicationContext } from "../src/app/context.ts";
import { runPackage } from "../src/app/package/files.ts";
import { KEPT as KEPT_AIS } from "../src/app/package/kept.ts";
import { loadPackages } from "../src/app/package/named.ts";
import { plainFighter } from "../src/game/fighter.ts";
import { PACKAGE, packageKey } from "../src/minds/package/controller.ts";
import { packAI } from "./pack-ai.mjs";
import { losslessModelPath } from "./art/paths.mjs";
import { implementationOf } from "./build-identity.mjs";
import { defaultLanes, simulationWorker } from "./lanes.mjs";

// An engine announces itself with the time of day, which no two runs share.
Logger.LogLevels = Logger.NoneLogLevel;

/** What the command was asked: read by the main thread, and by each worker, which is given the same arguments. */
const { values: ASKED } = parseArgs({ options: {
  full: { type: "boolean" }, fresh: { type: "boolean" }, workers: { type: "string" }, character: { type: "boolean" }, only: { type: "string" }, json: { type: "string" }, compare: { type: "string" },
  trials: { type: "string" }, variation: { type: "string", multiple: true }, relay: { type: "string" },
} });
/** How many steps a relay's leg plays (`--relay`); null where no relay is asked. */
const RELAY = ASKED.relay === undefined ? null : Number(ASKED.relay);
if (RELAY !== null && !(Number.isInteger(RELAY) && RELAY > 0)) throw new Error(`--relay takes a whole number of steps, not ${ASKED.relay}`);

/** How many of its reading's trials a table case plays (`--trials`), one unless given. */
const TRIALS = ASKED.trials === undefined ? 1 : Number(ASKED.trials);
if (!(Number.isInteger(TRIALS) && TRIALS > 0)) throw new Error(`--trials takes a whole number of trials, not ${ASKED.trials}`);

/** Whether the run plays every case, each fight at its full length (`--full`), and not the sample. */
const FULL = ASKED.full === true;
/**
 * How long a fight is played before it ends by time, s. In the sample's 6 s the two close, and
 * the pairs that fight empty-handed trade blows. Most armed pairs have landed none by then: their
 * strikes are played by the table's drills. At 10 s most armed pairs have landed one, and the
 * run takes half again as long.
 */
const FIGHT_SECONDS = FULL ? 30 : 6;
/** Where each run's records are kept, a file by what the run read (`keptFile`), and how many of the newest stay. */
const KEPT = new URL("../.cache/fingerprint/", import.meta.url), KEPT_FILES = 32;

const digestOf = (hash) => hash.digest("hex").slice(0, 16);
/**
 * The skill variations `combatants` run, each `skill/variation`, sorted: every skill of a body's
 * kit (`KitEntry`, what its mind made) that runs a variation, by that variation.
 */
const variationsOf = (combatants) => [...new Set(combatants.flatMap(({ minded }) => (minded.report?.kit ?? [])
  .flatMap(({ kind, variation }) => variation === undefined ? [] : [`${kind}/${variation}`])))].sort();
/**
 * A vector's or a quaternion's numbers, by its class's name, whichever library made it; anything
 * else, undefined.
 */
const vectorNumbers = (v) => v?.constructor?.name === "Vector3" ? [v.x, v.y, v.z]
  : v?.constructor?.name === "Quaternion" ? [v.x, v.y, v.z, v.w] : undefined;
/** `value` as JSON, a typed array written as a plain one and a vector as its numbers. */
const written = (value) => JSON.stringify(value,
  (_, v) => ArrayBuffer.isView(v) ? Array.from(v) : vectorNumbers(v) ?? v);

/**
 * A digest of `value`, a saved state (`saveState`): every number to the bit, maps and records in
 * their own order, a vector or quaternion as its numbers (`vectorNumbers`), and an object met again
 * written as the place it was first met.
 */
function stateDigest(value) {
  const hash = createHash("sha256"), met = new Map();
  const put = (v) => {
    if (v === null || typeof v !== "object") {
      hash.update(typeof v === "number" ? (Object.is(v, -0) ? "n-0;" : `n${v};`) : `${typeof v}${String(v)};`);
      return;
    }
    if (met.has(v)) { hash.update(`@${met.get(v)};`); return; }
    met.set(v, met.size);
    const numbers = vectorNumbers(v);
    if (numbers) { hash.update(`${v.constructor.name}[`); for (const n of numbers) put(n); hash.update("]"); }
    else if (ArrayBuffer.isView(v)) { hash.update(`${v.constructor.name}[`); hash.update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); hash.update("]"); }
    else if (Array.isArray(v)) { hash.update("["); for (const item of v) put(item); hash.update("]"); }
    else if (v instanceof Map) { hash.update("M{"); for (const [key, item] of v) { put(key); put(item); } hash.update("}"); }
    else if (v instanceof Set) { hash.update("S{"); for (const item of v) put(item); hash.update("}"); }
    else { hash.update("{"); for (const [key, item] of Object.entries(v)) { hash.update(`${key}:`); put(item); } hash.update("}"); }
  };
  put(value);
  return digestOf(hash);
}

/**
 * How long `body` is down and how long each mind other than its command layers has it (`has`, a
 * sub-mind's stage and frame left off), s, counted after each step it is taken at `hz`.
 */
function downMeter(body, hz) {
  let down = 0;
  const had = new Map();
  return {
    take() {
      if (body.down) down++;
      if (!commandsBody(body)) { const name = body.holder.replace(/(\.[\w-]+|: \d+)$/, ""); had.set(name, (had.get(name) ?? 0) + 1); }
    },
    reading: () => [`down ${(down / hz).toFixed(2)} s`, ...[...had].map(([name, steps]) => `${name} ${(steps / hz).toFixed(2)} s`)].join(", "),
  };
}

/** How many legs of a relay one lane plays at a time: each makes its fight afresh, about a third of a leg's time in the Crypt. */
const LEGS_AT_ONCE = 3;

/** The legs the worker is to play now in place of its case (`playLegs`): each its first step, and the saves it goes from and to; null to play the case. */
let LEGS = null;

/** What straight play leaves for its legs: `take` before each step and once at the end, a save every `RELAY` steps and the last (`saves`). */
function legKeeper(save) {
  const saves = [];
  let step = 0;
  return {
    take() { if (RELAY !== null && step++ % RELAY === 0) saves.push(serialize(save())); },
    saves() { return RELAY === null ? {} : { saves: [...saves, serialize(save())], steps: step }; },
  };
}

/**
 * **Where the first of `LEGS` to end elsewhere than straight play did differs from it**, null where none does. `make` makes the
 * fight afresh for each: `load` puts a save in it, `step` plays its step of that number, `save` saves it.
 */
async function playLegs(make) {
  for (const { first, last, from, to } of LEGS) {
    const fight = await make();
    try {
      fight.load(deserialize(from));
      for (let step = first; step < last; step++) fight.step(step);
      const where = saveDifference(deserialize(to), deserialize(serialize(fight.save())));
      if (where) return `from step ${first} to ${last}, ${where}`;
    } finally { fight.dispose(); }
  }
  return null;
}

/** **Where two saves first differ**, a path from `at` and the two values there; null where they are deeply equal (`isDeepStrictEqual`). */
function difference(straight, relay, at) {
  if (isDeepStrictEqual(straight, relay)) return null;
  const record = (v) => v !== null && typeof v === "object" && !ArrayBuffer.isView(v);
  if (record(straight) && record(relay) && Object.getPrototypeOf(straight) === Object.getPrototypeOf(relay)) {
    const entries = (v) => new Map(v instanceof Map ? v : v instanceof Set ? [...v].entries() : Object.entries(v));
    const a = entries(straight), b = entries(relay);
    for (const key of new Set([...a.keys(), ...b.keys()])) {
      const where = difference(a.get(key), b.get(key), `${at}.${String(key)}`);
      if (where) return where;
    }
    return `${at}: no entry differs (its keys' order, or what a Map or Set holds by identity)`;
  }
  if (ArrayBuffer.isView(straight) && ArrayBuffer.isView(relay)) {
    if (straight.length !== relay.length) return `${at}: ${straight.length} long straight, ${relay.length} relayed`;
    const first = straight.findIndex((value, i) => !Object.is(value, relay[i]));
    return first < 0 ? `${at}: no element differs (another kind of array, or a NaN's bits)` : `${at}[${first}] of ${straight.length}: ${straight[first]} straight, ${relay[first]} relayed`;
  }
  const brief = (v) => Object.is(v, -0) ? "-0" : (written(v) ?? String(v)).slice(0, 80);
  return `${at}: ${brief(straight)} straight, ${brief(relay)} relayed`;
}

/** Where two bouts' saves first differ (`difference`), the state read before the physics' bytes, whose difference says less; null where nowhere. */
const saveDifference = (straight, relay) => difference(straight.state, relay.state, "state") ?? difference(straight, relay, "save");

/**
 * A bout of `asked` capped at `FIGHT_SECONDS`, to its verdict, then 2 s more: a body that fell
 * goes on moving, and so does the balance under it. Its record has the pose, the bout's state and the
 * physics' bytes at the verdict and 2 s on, the verdict and the blows; with `watch`, also how long that
 * side was down and which minds had its body (`downMeter`), over the whole case. Under `--relay` it
 * is told with its legs' saves (`legKeeper`).
 */
async function arena(asked, { watch } = {}) {
  const recipe = { ...asked, capSeconds: FIGHT_SECONDS };
  if (LEGS) return playLegs(async () => {
    const { world, duel, dispose } = await buildBout(recipe, { engine: BOUT_ENGINE });
    return { step: () => world.step(), save: () => duel.save(), dispose, load(saved) {
      const fresh = duel.load(saved);
      if (fresh.length > 0) throw new Error(`a relay's load started fresh the mind of ${fresh.join(" and ")}`);
    } };
  });
  const { world, duel, dispose } = await buildBout(recipe, { engine: BOUT_ENGINE });
  try {
    const trace = traceOf(SIDES.map((side) => duel.duelists[side].built));
    const meter = watch ? downMeter(duel.duelists[watch].body, world.hz) : null, legs = legKeeper(() => duel.save());
    const step = () => { legs.take(); world.step(); trace.take(); meter?.take(); };
    const taken = () => {
      const { physics, state } = duel.save();
      return { pose: trace.digest(), state: stateDigest(state), physics: digestOf(createHash("sha256").update(physics)) };
    };
    while (!duel.verdict) step();
    const { winner, ending } = duel.verdict;
    const bars = SIDES.map((side) => duel.duelists[side].pool.bar());
    const verdict = `${winner ?? "draw"} by ${ending} at step ${world.steps}, bars ${bars.join(" ")}`, blows = duel.blows.length;
    const then = taken();
    for (let i = 0; i < 2 * world.hz; i++) step();
    const later = taken();
    const down = meter ? { down: `${watch} ${meter.reading()}` } : {};
    const variations = variationsOf(SIDES.map((side) => duel.duelists[side]));
    return {
      ...legs.saves(),
      line: `${verdict}, blows ${blows}, ${down.down ? `${down.down}, ` : ""}pose ${then.pose}, 2 s on ${later.pose}`,
      record: { pose: `${then.pose} ${later.pose}`, state: `${then.state} ${later.state}`, physics: `${then.physics} ${later.physics}`, verdict, blows, ...down, variations },
    };
  } finally { dispose(); }
}

/**
 * A team bout (`TeamBout`) of `recipe` to its verdict, then 1 s more, when its bodies are given
 * nothing more. Its record has every body's pose, the bout's state and the physics' bytes at the
 * verdict and 1 s on, the verdict, and each body's life there with whether it is out.
 */
async function crowd(recipe) {
  const { world, bout, dispose } = await buildTeamBout(recipe, { engine: BOUT_ENGINE });
  try {
    const trace = traceOf(bout.members.map((member) => member.built));
    const step = () => { world.step(); trace.take(); };
    const taken = () => ({
      pose: trace.digest(), state: stateDigest(saveState(bout.state)),
      physics: digestOf(createHash("sha256").update(world.physics.save())),
    });
    while (!bout.verdict) step();
    const { winner, ending } = bout.verdict;
    const lives = bout.members.map(({ id }) => `${id} ${bout.life(id).toFixed(3)}${bout.eliminated(id) ? " out" : ""}`).join(", ");
    const verdict = `${winner ?? "draw"} by ${ending} at step ${world.steps}, lives ${lives}`;
    const blows = bout.blows.length;
    const then = taken();
    for (let i = 0; i < world.hz; i++) step();
    const later = taken();
    return {
      line: `${verdict}, blows ${blows}, pose ${then.pose}, 1 s on ${later.pose}`,
      record: {
        pose: `${then.pose} ${later.pose}`, state: `${then.state} ${later.state}`, physics: `${then.physics} ${later.physics}`,
        verdict, blows, variations: variationsOf(bout.members),
      },
    };
  } finally { dispose(); }
}

/**
 * The duel the taped case plays: two Warriors, empty-handed, under end rules that read everything
 * a duel keeps for them (wounds, a fall with a window to rise in, and a drain from the first step),
 * so each side's life moves in what the other senses and the drain ends the bout at 2 s.
 */
const TAPED_RECIPE = {
  left: "man", right: "man", loadouts: { left: { left: "empty", right: "empty" }, right: { left: "empty", right: "empty" } },
  ends: [{ kind: "damage" }, { kind: "down" }, { kind: "drain", from: 0, over: 2 }], recoverySeconds: 1,
};
/**
 * The orders the taped duel is given by hand, each before the step it names: the left stands and
 * is then left to itself, the right is sent at it.
 */
const TAPED_ORDERS = [
  { step: 0, side: "left", orders: STAND_ORDERS },
  { step: 40, side: "right", orders: { face: null, foes: ["left"] } },
  { step: 150, side: "left", orders: null },
];

/**
 * One play of the taped duel to its verdict and half a second more: `order` is called before each
 * step with the bout, to give it orders by hand. Its answer is the pose, the bout's state and the
 * physics' bytes it ended on, the verdict, the orders the bout kept (`Duel.recording`) and each
 * side's order sheets, where `hooks` asked for them.
 */
async function tapedPlay(hooks, order = () => {}) {
  const { world, duel, dispose } = await buildBout(TAPED_RECIPE, { engine: BOUT_ENGINE, hooks });
  try {
    const trace = traceOf(SIDES.map((side) => duel.duelists[side].built));
    const step = () => { order(duel); world.step(); trace.take(); };
    while (!duel.verdict) step();
    const { winner, ending } = duel.verdict;
    const verdict = `${winner ?? "draw"} by ${ending} at step ${world.steps}`;
    for (let i = 0; i < world.hz / 2; i++) step();
    const { physics, state } = duel.save();
    return {
      pose: trace.digest(), state: stateDigest(state), physics: digestOf(createHash("sha256").update(physics)), verdict,
      tape: duel.recording.tape, sheets: Object.fromEntries(SIDES.map((side) => [side, duel.duelists[side].sheets])),
    };
  } finally { dispose(); }
}

/**
 * **A duel recorded and played back**: the taped duel played under orders given by hand
 * (`TAPED_ORDERS`, `Duel.order`) with its order sheets written, then again in a fresh bout from
 * the orders it kept (`Duel.play`), then again from its order sheets with no mind made
 * (`DuelHooks.replay`). Each playback must end on the recorded bout's pose and verdict; the line
 * says where one does not. Its record has the three poses, states and physics, in that order.
 */
async function taped() {
  const recorded = await tapedPlay({ record: true }, (duel) => {
    for (const { step, side, orders } of TAPED_ORDERS) if (step === duel.steps) duel.order(side, orders);
  });
  const byTape = await tapedPlay({}, (duel) => { if (duel.steps === 0) duel.play(recorded.tape); });
  const bySheets = await tapedPlay({ replay: recorded.sheets });
  const plays = [recorded, byTape, bySheets];
  const same = (again) => again.pose === recorded.pose && again.verdict === recorded.verdict
    ? "the same" : `ANOTHER, ${again.verdict}, pose ${again.pose}`;
  const played = `from its tape ${same(byTape)}, from its sheets ${same(bySheets)}`;
  return {
    line: `${recorded.verdict}, orders ${recorded.tape.length}, pose ${recorded.pose}, ${played}`,
    record: {
      pose: plays.map((play) => play.pose).join(" "), state: plays.map((play) => play.state).join(" "),
      physics: plays.map((play) => play.physics).join(" "), verdict: plays.map((play) => play.verdict).join("; "),
      orders: digestOf(createHash("sha256").update(JSON.stringify(plays.map((play) => play.tape)))),
    },
  };
}

/**
 * `model` left standing for 11 s from as it is built: a humanoid under the command layers in
 * guard, the reptile under Option Mind with no orders.
 */
async function stand(model) {
  const stand = await coreStand(modelSpec(model));
  const minded = model === "reptile" ? createMind(GAME, stand.built, stand.world, MINDS["option-standard"].config, { rules: rulebook("arena"), name: "stand", orders: () => null }) : null;
  const body = minded?.body ?? stockBody(stand.built, stand.world, { servoSeconds: SERVO_SECONDS });
  try {
    if (!minded) { const skills = standingSkills(body.commanded); body.mind.drive(standingDriver(skills), skills.release); }
    const trace = traceOf([stand.built]);
    for (let i = 0; i < stand.seconds(11); i++) { stand.step(); trace.take(); }
    const pose = trace.digest();
    return { line: `pose ${pose}`, record: { pose, variations: minded ? variationsOf([{ built: stand.built, minded }]) : [] } };
  } finally { body.dispose(); stand.dispose(); }
}

/** The level of `seed` with its start moved to open floor `gap` m from the first spawn, in its sight. */
function faceToFace(seed, gap) {
  const map = admitted(generateLevel(seed)).map, spawn = map.spawns[0];
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, at = { x: spawn.x + Math.sin(a) * gap, z: spawn.z + Math.cos(a) * gap };
    if (walkable(map, at, 0.7, true) && clearSegment(map, spawn, at, 0.35, true)) { map.start = at; return map; }
  }
  throw new Error(`seed ${seed}: no open floor ${gap} m from the first spawn`);
}

/** The Robbed Crypt of halls joined by arches and columns, as it is played. */
const robbedHalls = (seed) => admitted(generateRobbedCrypt(seed, "cut", 0)).map;

/** The same with one foe in it, the Rootbound Crypt's, where the first bandit waits at the camp's fire. */
function hallsBattle(seed) {
  const map = robbedHalls(seed);
  return { ...map, battle: REFERENCE_BATTLE, spawns: map.spawns.slice(0, 1), posts: undefined };
}

/** Do to `run` what a person does to it as its step `i` comes: those of `told`, each a second and what is done then. */
function tell(run, told, i) {
  for (const [second, act] of told) if (Math.ceil(second * run.world.hz) === i) act(run);
}

/**
 * `seconds` of the crypt `options` makes, its map made with it, since its doors open, each of `told` (a second, and what a person
 * does to the run then) done as its second comes: every body built so far, each step. Under `--relay` it is told with its legs'
 * saves (`legKeeper`), and with how many bodies joined it part way.
 */
async function cryptFight(options, { seconds = 12, told = [] } = {}) {
  const make = async () => admitted(createDungeonRun({ ...options(), engine: await freshEngine() }));
  if (LEGS) return playLegs(async () => {
    const run = await make();
    return { load: (saved) => run.load(saved), step(i) { tell(run, told, i); run.step(); }, save: () => run.save(), dispose: () => run.dispose() };
  });
  const run = await make();
  try {
    const trace = traceOf({ *[Symbol.iterator]() { for (const actor of run.actors) if (actor.fighter) yield actor.fighter.built; } });
    const first = run.actors.filter((actor) => actor.fighter).length, legs = legKeeper(() => run.save());
    for (let i = 0; i < seconds * run.world.hz && run.status === "playing"; i++) {
      legs.take();
      tell(run, told, i);
      run.step();
      trace.take();
    }
    const fighters = run.actors.flatMap((actor) => actor.fighter ? [actor.fighter] : []), pose = trace.digest();
    return { ...legs.saves(), joined: fighters.length - first,
      line: `${run.status} at step ${run.world.steps}, bodies ${fighters.length}, blows ${run.blows.length}, pose ${pose}`,
      record: { pose, blows: run.blows.length, variations: variationsOf(fighters) } };
  } finally { run.dispose(); }
}

/** A point `x`, `z` m from where the run's party starts. */
const fromStart = (run, x, z) => ({ x: run.map.start.x + x, z: run.map.start.z + z });

/** Seed 1's run on `layout` with a Rogue following the Warrior. */
const ledTwo = (layout) => ({ seed: 1, layout, fighters: defaultFighters(layout, ["warrior", "rogue"]) });

/** What a person tells a party of two, one after another: every command there is, to both, to one and by the keys. */
const TOLD = [
  [.5, (run) => run.command({ kind: "go", destination: fromStart(run, 1, 1) })],
  [3, (run) => { run.select([run.hero.id]); run.command({ kind: "hold" }); }],
  [4, (run) => run.command({ kind: "face", turn: Math.PI / 4 })],
  [5, (run) => run.command({ kind: "stop" })],
  [6, (run) => { run.select([run.party[1].id]); run.command({ kind: "go", route: { drawing: false, points: [fromStart(run, 1, 0), fromStart(run, 0, 1)] } }); }],
  [9, (run) => run.command({ kind: "follow", member: run.hero.id })],
  [10, (run) => { run.select([run.hero.id]); run.lead = { ...NO_LEAD, keys: { x: 0, z: 1 }, walk: true }; }],
  [11, (run) => { run.lead = NO_LEAD; }],
  [12, (run) => { run.select(null); run.command({ kind: "attack", foe: run.enemies[0].id }); }],
  [17, (run) => run.command({ kind: "regroup" })],
];

/**
 * **`make`'s fight played with no save of it**, which a fighter whose AI is a file does not have: every pose as each step left it, and
 * what `make` says of its end (`told`), the variations its bodies ran beside it.
 */
async function unsaved(make) {
  const { builts, over, step, told, variations, dispose } = await make();
  try {
    const trace = traceOf(builts), poses = [];
    while (!over()) { step(poses.length); trace.take(); poses.push(trace.digest()); }
    return { poses, told: told(), variations: variations() };
  } finally { dispose(); }
}

/** A bout of two Warriors under `minds`, holding `loadouts`, to its verdict (`unsaved`). */
const warriorsUnder = (minds, loadouts) => unsaved(async () => {
  const { world, duel, dispose } = await buildBout({ left: "man", right: "man", loadouts, minds, capSeconds: FIGHT_SECONDS }, { engine: BOUT_ENGINE });
  const duelists = SIDES.map((side) => duel.duelists[side]);
  return { builts: duelists.map(({ built }) => built), over: () => duel.verdict !== null, step: () => world.step(), dispose,
    variations: () => variationsOf(duelists),
    told: () => `${duel.verdict.winner ?? "draw"} by ${duel.verdict.ending}, blows ${duel.blows.length} ${digestOf(createHash("sha256").update(written(duel.blows)))}` };
});

/** The Warrior under `mind` with a Rogue, told as `TOLD` says in seed 1's level for 20 s (`unsaved`). */
const ledUnder = (mind) => unsaved(async () => {
  const { fighters: { party: [hero, ...others], enemies }, ...asked } = ledTwo(faceToFace(1, 6));
  const run = admitted(createDungeonRun({ ...asked, fighters: { party: [{ ...hero, mind }, ...others], enemies }, engine: await freshEngine() }));
  const fighters = () => run.actors.flatMap((actor) => actor.fighter ? [actor.fighter] : []);
  return { builts: { *[Symbol.iterator]() { for (const { built } of fighters()) yield built; } },
    over: () => run.status !== "playing" || run.world.steps >= 20 * run.world.hz, step(i) { tell(run, TOLD, i); run.step(); }, dispose: () => run.dispose(),
    variations: () => variationsOf(fighters()),
    told: () => `${run.status}, blows ${run.blows.length} ${digestOf(createHash("sha256").update(written(run.blows)))}` };
});

/**
 * **A fighter whose AI is a file, beside its twin**: `fighter`'s AI made into a file from the working tree (`packAI`), kept nowhere, and
 * `play` played under it and under the Mind it is made of. The two must be one fight, step for step: its record says where they are
 * not (`apart`), and its variations are its twin's, since a file does not say what it runs.
 */
async function packaged(fighter, play) {
  const { file, text } = await packAI(fighter, "The Mind it is made of");
  await loadStore([packageKey(file)], {}, { package: (name) => runPackage(name, text) });
  const twin = await play(fighter.mind), own = await play({ kind: PACKAGE, file, settings: {} });
  const first = twin.poses.findIndex((pose, step) => pose !== own.poses[step]);
  const apart = first >= 0 ? `their poses part at step ${first + 1} of ${twin.poses.length}`
    : twin.poses.length !== own.poses.length ? `${own.poses.length} steps, and ${twin.poses.length} under the Mind`
      : twin.told !== own.told ? `${own.told}, and ${twin.told} under the Mind` : null;
  const pose = own.poses.at(-1);
  return { line: `${own.told}, pose ${pose}, ${apart ?? "as under the Mind it is made of"}`, record: { pose, told: own.told, variations: twin.variations, ...apart ? { apart } : {} } };
}

/**
 * **The AIs kept with the game** (`KEPT_AIS`), the first two against each other, each with what it was made for: no change to today's
 * Mind moves it, so a change that moves it alone has broken what a file is given or gives.
 */
async function keptAIs() {
  const pair = Object.fromEntries(SIDES.map((side, i) => [side, KEPT_AIS[i]])), of = (read) => Object.fromEntries(SIDES.map((side) => [side, read(pair[side])]));
  const minds = of(({ file }) => ({ kind: PACKAGE, file, settings: {} }));
  await loadPackages(minds);
  const { poses, told } = await warriorsUnder(minds, of(({ bodies: [{ loadout }] }) => loadout));
  return { line: `${told}, pose ${poses.at(-1)}`, record: { pose: poses.at(-1), told, variations: [] } };
}

/** `model` round the lab's circle for 10 s. */
async function labRun(model) {
  const stand = await coreStand(modelSpec(model), { ground: true });
  const run = admitted(startLocomotion(admitted(labActor(stand.built, stand.world, { mind: LAB_MIND, rules: rulebook("arena") })), trackOf(TRACKS.circle.pieces)));
  try {
    const trace = traceOf([stand.built]);
    for (let i = 0; i < stand.seconds(10); i++) { stand.step(); trace.take(); }
    return `pose ${trace.digest()}`;
  } finally { run.dispose(); stand.dispose(); }
}

/** Every crypt the reference generator makes of `seeds`, whole. */
function crypts(seeds) {
  const hash = createHash("sha256");
  for (const seed of seeds) hash.update(written(admitted(generateCryptDungeon(seed))));
  return digestOf(hash);
}

/** Every Robbed Crypt each layout makes of `seeds`, whole. */
function robbedCrypts(seeds) {
  const hash = createHash("sha256");
  for (const layout of Object.keys(LAYOUTS)) for (const seed of seeds) hash.update(written(admitted(generateRobbedCrypt(seed, layout, 2))));
  return digestOf(hash);
}

/** Every level the game's generator makes of `seeds`, whole. */
function levels(seeds) {
  const hash = createHash("sha256");
  for (const seed of seeds) hash.update(written(admitted(generateLevel(seed))));
  return digestOf(hash);
}

/** The fragment code the paving's weathering writes for each crypt of `seeds`: a stain for every room. */
function weathering(seeds) {
  const engine = new NullEngine(), scene = new Scene(engine);
  try {
    const hash = createHash("sha256");
    for (const seed of seeds) {
      const plugin = new CryptWeathering(new PBRMaterial(`paving.${seed}`, scene), admitted(generateCryptDungeon(seed)));
      hash.update(written(plugin.getCustomCode("fragment")));
    }
    return digestOf(hash);
  } finally { scene.dispose(); engine.dispose(); }
}

/** The shader condition that cuts the near walls away at the camera's bearing, for each crypt and the reference chamber. */
function cutaway(seeds) {
  const hash = createHash("sha256");
  hash.update(REFERENCE_LOOK.cutaway);
  for (const seed of seeds) hash.update(cutawayShader(admitted(generateCryptDungeon(seed))));
  return digestOf(hash);
}

/** The frames of each clip the character case reads. */
const CHARACTER_FRAMES = [0, 10, 20];
/** The hand that holds each grip. */
const GRIP_HAND = { sword: "r", shield: "l", bow: "l" };
/** The pads of a hand that lie on a grip. */
const PADS = ["palm", "index", "middle", "ring", "pinky", "thumb"];
/** How many of the head's triangles the character case sends a segment through. */
const HEAD_PROBES = 64;
/** The joints the character case draws its long segments between, each read where it is and again `CLEAR` to the
 * side, where it meets nothing. */
const SPANS = [["hand_l", "hand_r"], ["foot_l", "head"], ["foot_r", "upperarm_l"], ["hand_l", "foot_l"]];
const CLEAR = new Vector3(3, 0, 0);

/**
 * What the Character Lab's checks measure on the model `id` (`scripts/character-lab/validation.mjs`, `contact.mjs`):
 * the regions of its skin at rest, and, at `CHARACTER_FRAMES` of every clip of the catalogue, each wrist's area and
 * each forearm's girth against rest, how each pad of the holding hand lies on each grip the clip carries, and what
 * the surface index answers for a short segment through triangles of the head and for long ones across the body
 * and beside it.
 */
async function character(id) {
  const engine = new NullEngine(), scene = new Scene(engine);
  try {
    const bytes = await readFile(losslessModelPath(id));
    const asset = await LoadAssetContainerAsync(bytes, scene, { pluginExtension: ".glb" });
    asset.addAllToScene();
    const mesh = (name) => asset.meshes.find((m) => m.name === name);
    const point = (name) => asset.transformNodes.find((n) => n.name === name).getAbsolutePosition().clone();
    const skin = mesh("base__skin"), head = skinPart(skin, (bone) => bone === "head" || bone === "neck_01");
    const regions = { l: skinRegions(skin, "l"), r: skinRegions(skin, "r") };
    const hash = createHash("sha256");
    hash.update(written(regions));
    let samples = 0, probes = 0, crossings = 0;
    for (const pose of ["inspection", "loop"]) for (const weapon of Object.keys(WEAPONS)) {
      for (const group of asset.animationGroups) group.stop();
      const clip = asset.animationGroups.find((group) => group.name === clipFor(pose, { weapon }));
      clip.start(false);
      clip.pause();
      for (const frame of CHARACTER_FRAMES) {
        clip.goToFrame(frame);
        scene.incrementRenderId();
        for (const node of asset.transformNodes) node.computeWorldMatrix(true);
        for (const skeleton of asset.skeletons) skeleton.prepare(true);
        const points = surface(skin), cache = new Map([[skin, points]]);
        for (const side of ["l", "r"]) {
          const elbow = point(`lowerarm_${side}`), wrist = point(`hand_${side}`);
          hash.update(written([
            wristAreaRatio(regions[side], points, wrist.subtract(elbow).normalize()),
            forearmExpansion(regions[side], points, elbow, wrist),
          ]));
        }
        for (const held of shownGroups(weapon)) {
          const grip = surface(mesh(`${held}__grip`));
          for (const pad of PADS) {
            const patch = regions[GRIP_HAND[held]][pad].map((i) => points[i]), distances = gripDistances(patch, grip);
            hash.update(written([distances, contactPatch(distances), gripGap(patch, grip)]));
          }
        }
        const skull = surfaceIndex([head], cache), headPoints = surface(head, false), ids = head.getIndices();
        const stride = Math.max(1, Math.floor(ids.length / 3 / HEAD_PROBES));
        for (let triangle = 0; triangle < ids.length / 3; triangle += stride) {
          const [a, b, c] = [0, 1, 2].map((corner) => headPoints[ids[triangle * 3 + corner]]);
          const centre = a.add(b).add(c).scale(1 / 3);
          const normal = Vector3.Cross(b.subtract(a), c.subtract(a)).normalize().scale(0.01);
          const crossed = skull.intersects(centre.subtract(normal), centre.add(normal));
          probes++;
          if (crossed) crossings++;
          hash.update(written([crossed, skull.lastTriangle]));
        }
        const body = surfaceIndex([mesh("jacket__cloth"), mesh("trousers__cloth"), head], cache);
        for (const [from, to] of SPANS) for (const shift of [Vector3.Zero(), CLEAR]) {
          const crossed = body.intersects(point(from).add(shift), point(to).add(shift));
          probes++;
          if (crossed) crossings++;
          hash.update(written([crossed, body.lastTriangle]));
        }
        samples++;
      }
    }
    return `read ${samples} poses, ${crossings} of ${probes} segments cross, ${digestOf(hash)}`;
  } finally { scene.dispose(); engine.dispose(); }
}

/** How far apart the sight case reads along its walk, m. */
const SIGHT_STRIDE = 0.5;

/**
 * What the scenery remembers through a walk from the start of crypt `seed` to its exit, read every
 * `SIGHT_STRIDE`: the path's own points are too few to see past a pillar or into a corner.
 */
function sight(seed) {
  const map = admitted(generateCryptDungeon(seed)).map, path = findPath(map, map.start, map.exit, 0.35);
  if (!path.length) throw new Error(`seed ${seed}: no path from the start to the exit`);
  const hash = createHash("sha256"), explored = new Set(), memory = new Set();
  let from = map.start, read = 0;
  for (const to of path) {
    const strides = Math.max(1, Math.ceil(distance(from, to) / SIGHT_STRIDE));
    for (let i = 1; i <= strides; i++) {
      const at = { x: from.x + (to.x - from.x) * i / strides, z: from.z + (to.z - from.z) * i / strides };
      const visible = reveal(map, at, explored);
      revealScenery(map, at, visible, explored, memory);
      hash.update(written([...memory].sort((a, b) => a - b)));
      read++;
    }
    from = to;
  }
  return `read ${read} times, remembered ${memory.size}, ${digestOf(hash)}`;
}

const range = (n) => Array.from({ length: n }, (_, i) => i);
const loadoutName = (loadout) => loadout.left === "empty" ? loadout.right : loadoutKey(loadout);
/** An arena bout of `left` and `right` under the controllers and per-hand loadouts a link names, each side as the link reads it. */
const controlled = (left, right, controls, loadouts) => {
  const [leftControl, rightControl] = controls.split(",");
  const side = (scope, model, control) => `${scope}.character=${modelCharacter(model)}&${scope}.control=${control}&${scope}.loadout=${loadoutKey(loadouts[scope])}`;
  const search = `?${side("left", left, leftControl)}&${side("right", right, rightControl)}`;
  return { name: `arena ${left} v ${right}, ${controls}, ${loadoutKey(loadouts.left) === loadoutKey(loadouts.right) ? loadoutName(loadouts.left) : `${loadoutName(loadouts.left)} v ${loadoutName(loadouts.right)}`}`,
    run: () => arena(recipeOf(search, "open")) };
};
const rightHand = (right) => ({ left: "empty", right });
const both = (held) => ({ left: rightHand(held), right: rightHand(held) });
/**
 * The minds `model` is offered with `held` in its right hand (`controlsFor`), worked out once for
 * each: the answer tries every mind's entry rules on the body, a third of a second, and the cases
 * below ask it hundreds of times in every process. Nothing it reads changes while a run plays.
 */
const OFFERED = new Map();
const offered = (model, held) => OFFERED.get(`${model} ${held}`) ?? OFFERED.set(`${model} ${held}`, controlsFor(model, rightHand(held))).get(`${model} ${held}`);
/** The Rogue's mind against the Warrior's `control` holding `held`: the same where the Rogue is offered it, else its own (`defaultControl`). */
const rogueControl = (control, held) => offered("woman", held).includes(control) ? control : defaultControl("woman", rightHand(held));
/** What a fighter's right hand holds in the cases below, the left empty. */
const HELDS = Object.freeze(["sword", "club", "empty"]);
/** The minds the Warrior is offered (`offered`) that the run plays, with each loadout it is offered with: each a case below. */
const WARRIOR_MINDS = [...new Set(HELDS.flatMap((held) => offered("man", held)))]
  .map((control) => [control, HELDS.filter((held) => offered("man", held).includes(control))]);
/**
 * A case for each mind a person may pick for a fight (`MINDS`, an entrant's among them) that the
 * run plays, the Warrior is not offered and no case above plays: itself on
 * both sides, on the first body it fits, holding the first of `HELDS` that body holds and the mind
 * takes. So every such mind a change moves is named by a case; one no fight takes (`controlsFor`) has none.
 */
const elsewhere = () => Object.entries(MINDS).filter(([id]) => WARRIOR_MINDS.every(([control]) => control !== id)).flatMap(([id, { config }]) => {
  const model = BODY_MODELS.find((m) => HELDS.some((held) => offered(m, held).includes(id)));
  if (!model) return [];
  const loadouts = both(HELDS.find((held) => offered(model, held).includes(id)));
  return [{ name: `arena ${model} v ${model}, ${id},${id}, ${loadoutName(loadouts.left)}`,
    run: () => arena({ left: model, right: model, loadouts, minds: { left: config, right: config }, ...characters(id, id) }) }];
});
/**
 * A case for each part that reads mind data, so that a change to how the data is loaded or stored is
 * read by a case that plays it: the straight punch's records, Option Mind throwing it alone at the chest on both sides of a bout of Warriors, the body it has a record for.
 */
/**
 * **The mirror**: the Warrior against itself under the game's Mind, empty-handed, set each of 0.6
 * to 3 m apart a tenth at a time, facing: a bout a gap, so a change to how the Mind fights is read
 * bout by bout over the ranges it fights at, not by the few fights above alone. The sample plays
 * every third gap.
 */
const MIRROR_CASES = range(25).map((i) => ({ gap: (6 + i) / 10, full: i % 3 !== 0 })).map(({ gap, full }) => ({ name: `mirror man, empty, ${gap} m`, full,
  run: () => arena({ left: "man", right: "man", gap, loadouts: both("empty") }) }));
/**
 * **A fight's strikes read as the Strike drill reads a trial's** (`readFought`): the Warrior
 * against itself under the game's Mind, empty-handed, to its verdict. Its digest is every strike
 * either side threw at a mark on the other, with its reading; its line counts their outcomes.
 */
async function fought() {
  const built = await buildBout({ left: "man", right: "man", loadouts: both("empty"), capSeconds: FIGHT_SECONDS }, { engine: BOUT_ENGINE });
  try {
    const strikes = readFought(built);
    while (!built.duel.verdict) { built.world.step(); strikes.afterStep(); }
    const read = strikes.done(), outcomes = new Map();
    for (const { reading } of read) outcomes.set(reading.outcome, (outcomes.get(reading.outcome) ?? 0) + 1);
    const counted = [...outcomes].map(([outcome, count]) => `${outcome} ${count}, `).join("");
    return `${read.length} strikes, ${counted}read ${digestOf(createHash("sha256").update(JSON.stringify(read)))}`;
  } finally { built.dispose(); }
}
/** `cases` with every one but the first of each `keyOf` left to the full run (`full`). */
const firstOfEach = (cases, keyOf) => {
  const met = new Set();
  return cases.map((one) => { const key = keyOf(one), full = met.has(key); met.add(key); return { ...one, full }; });
};
/** `count` of `items` spread evenly over them, the first among them; all of them where there are no more. */
const spread = (items, count) => items.length <= count ? items : range(count).map((k) => items[Math.floor(k * items.length / count)]);
/**
 * `reading` played on `cell`'s body and loadout: `TRIALS` of its trials (`drillTrials`, `spread`),
 * each played by its subject on the table's own engine (`playTrial`). Its digest is what the judge
 * read of each and kept, in their order; its line counts the outcomes they came to.
 */
async function readingPlayed(cell, reading) {
  const trials = spread(drillTrials({ ...cell, readings: [reading] }, "cell"), TRIALS);
  if (!trials.length) return "no trial";
  const hash = createHash("sha256"), played = [], outcomes = new Map();
  for (const trial of trials) {
    const one = await playTrial(trial, subjectOf(trial).value);
    hash.update(JSON.stringify({ reading: one.reading, kept: one.kept, outcome: one.outcome }));
    played.push(one);
    outcomes.set(one.outcome, (outcomes.get(one.outcome) ?? 0) + 1);
  }
  const read = digestOf(hash), value = meanValue(played);
  const named = trials.length === 1 ? `trial ${trials[0].name}` : `${trials.length} trials`;
  const counted = [...outcomes].filter(([outcome]) => outcome !== null).map(([outcome, count]) => `${outcome} ${count}, `).join("");
  return { line: `${named}, ${counted}value ${value}, read ${read}`, record: { pose: read, value } };
}
/**
 * A case for each reading of the table (`tableCells`), so that a change that moves what a cell
 * reads is named by a case, the cell to play again (`npm run evaluate -- table --fresh`): the
 * reading's first trial on the cell's body and loadout, or as many as are asked for
 * (`readingPlayed`). The sample plays the first of each skill's drill on each body: its first
 * loadout and its first protocol.
 */
const TABLE_CASES = firstOfEach(tableCells().flatMap((cell) => cell.readings.map((reading) => ({
  group: `${cell.body} ${cell.skill} ${reading.drill}`,
  name: `table ${cell.body} ${cell.skill} ${loadoutKey(cell.loadout)}, ${reading.drill}/${reading.protocol}`,
  run: () => readingPlayed(cell, reading),
}))), (one) => one.group);
/**
 * Strike cases outside the table's configured subjects include the hand let go and watched back
 * to its guard, a strike asked of a body that is fighting, the default low kick at a target laid
 * down, and a swing's motion. Each names the action the table's mind
 * throws, what the Warrior's right hand holds, the rung, and the figure of its hit (`Reading.hit`);
 * it is played as a cell's reading is (`readingPlayed`). The full run plays them.
 */
const RUNG_CASES = [
  ["straight-punch", "empty", "letgo", "fist"], ["straight-punch", "empty", "letgo-punched", "fist"], ["straight-punch", "empty", "fight", "fist"],
  ["low-kick", "empty", "low-lying", "foot"], ["club-swing/trunk", "club", "swing-motion", "energy"],
].map(([action, held, protocol, hit]) => {
  const loadout = rightHand(held), [skill, variation] = action.split("/");
  const subject = `option-ranked/${skill}${held === "empty" ? "" : `@${loadoutKey(loadout)}`}${variation === undefined ? "" : `+${action}`}`;
  return { name: `rung man ${action} ${loadoutKey(loadout)}, strike/${protocol}`, full: true,
    run: () => readingPlayed({ body: "man", loadout, skill }, { drill: "strike", protocol, subject, judge: "strike", hit }) };
});
/**
 * The thrust and the club swing at the head thrown by a left-handed Warrior, who stands with his right foot ahead: the mirror image
 * the table has no cell of. Each is played as a cell's reading is (`readingPlayed`), under a name as the table's have.
 */
const LEFT_HANDED_CASES = [
  ["thrust", "sword", "sword-thrust", "still", "point"], ["club-swing-head", "club", "club-swing", "walk", "energy"],
].map(([skill, held, kind, protocol, hit]) => {
  const loadout = { left: held, right: "empty" };
  const subject = `option-ranked/${kind}@${loadoutKey(loadout)}${kind === "club-swing" ? "+club-swing/head" : ""}`;
  return { name: `table man ${skill} ${loadoutKey(loadout)}, strike/${protocol}`,
    run: () => readingPlayed({ body: "man", loadout, skill }, { drill: "strike", protocol, subject, judge: "strike", hit }) };
});
const DATA_CASES = [
  { name: "data: straight-punch", run: () => {
    const option = MINDS["option-standard"].config, mind = { ...option,
      options: optionsOf(option, GAME.partLookup).filter((one) => !one.kind.startsWith("strike-") || one.kind === "strike-straight-punch") };
    return arena({ left: "man", right: "man", loadouts: both("empty"), minds: { left: mind, right: mind } });
  } },
];
/**
 * **The crowd fights**: Warriors under the game's Mind, swords against clubs (`crowdFight`), a few
 * a side and 2 s long, so that what a team bout computes is read by a case. In the first the two
 * sides are even and a drain takes every life by 2 s: every body is out on one step, a draw. In
 * the second two meet one and the clock stops it half drained: the fuller side wins at the cap.
 */
const crowdOf = (left, right, rest) => {
  const recipe = crowdFight(0);
  return { ...recipe, left: recipe.left.slice(0, left), right: recipe.right.slice(0, right), ...rest };
};
const CROWD_CASES = [
  { name: "crowd man 2 v 2, sword v club, drained",
    run: () => crowd(crowdOf(2, 2, { capSeconds: 3, ends: [{ kind: "damage" }, { kind: "drain", from: 0, over: 2 }] })) },
  { name: "crowd man 2 v 1, sword v club, to the cap",
    run: () => crowd(crowdOf(2, 1, { capSeconds: 2, ends: [{ kind: "damage" }, { kind: "drain", from: 0, over: 4 }] })) },
];
/** The cases in the order they print, the long ones first so that the lanes stay full. One marked `full` is played by the full run alone. */
const CASES = [
  ...[1, 2].map((seed) => ({ name: `crypt fight, seed ${seed}`, run: () => cryptFight(() => ({ seed, layout: faceToFace(seed, 4) })) })),
  { name: "crypt, the Level-clearer in a battle", run: () => cryptFight(() => ({ seed: 1201, layout: referenceChamber(1201), party: { kind: "clearer" } }), { seconds: 20 }) },
  // Everything but the way out counts as explored from the start, so he can find the foe only by looking again.
  { name: "crypt fight, robbed", run: () => cryptFight(() => ({ seed: 4, layout: robbedHalls(4), party: { kind: "clearer" } }), { seconds: 24 }) },
  { name: "crypt, the Level-clearer in several areas", run: () => cryptFight(() => ({ seed: 6, layout: hallsBattle(6), party: { kind: "clearer" } }), { seconds: 24,
    told: [[0, (run) => { run.map.floor.forEach((cell, key) => { if (cell && run.map.rooms.some(({ min, max }) => key % run.map.size >= min.x && key % run.map.size <= max.x
      && key >= min.z * run.map.size && key < (max.z + 1) * run.map.size)) run.explored.add(key); }); }]] }) },
  { name: "crypt, the Level-clearer leading two out", run: () => cryptFight(() => ({ ...ledTwo(admitted(runMap({ seed: 1 }))), party: { kind: "clearer" } }), { seconds: 24 }) },
  { name: "crypt, the Level-clearer outnumbered", run: () => cryptFight(() => ({ seed: 2, layout: faceToFace(2, 4), party: { kind: "clearer" } }), { seconds: 24 }) },
  { name: "crypt, two led by a person", run: () => cryptFight(() => ledTwo(faceToFace(1, 6)), { seconds: 20, told: TOLD }) },
  { name: "crypt, two led by a person, packaged", run: () => packaged(ledTwo(faceToFace(1, 6)).fighters.party[0], ledUnder) },
  { name: "mirror man, packaged", run: () => packaged(plainFighter(applicationContext("fingerprint"), "warrior", both("empty").left),
    (mind) => warriorsUnder({ left: mind, right: mind }, both("empty"))) },
  { name: "mirror man, kept packages", run: keptAIs },
  { name: "crypt, two led by a person and the Level-clearer", run: () => cryptFight(() => ({ ...ledTwo(faceToFace(1, 6)), party: { kind: "clearer" } }), { seconds: 20, told: TOLD }) },
  ...[["man", "woman"], ["skeleton", "man"], ["woman", "skeleton"]]
    .map(([left, right]) => ({ name: `arena ${left} v ${right}`, run: () => arena({ left, right }) })),
  // The sample plays each mind with one of its loadouts, the minds taking them in turn.
  ...WARRIOR_MINDS.flatMap(([control, helds], i) =>
    helds.map((held, j) => ({ ...controlled("man", "woman", `${control},${rogueControl(control, held)}`, both(held)), full: j !== i % helds.length }))),
  controlled("skeleton", "woman", "option-standard,option-standard", both("sword")),
  controlled("reptile", "reptile", "option-standard,option-standard", both("empty")),
  controlled("reptile", "man", "option-standard,option-standard", { left: rightHand("empty"), right: rightHand("sword") }),
  ...elsewhere(),
  ...MIRROR_CASES,
  ...DATA_CASES,
  ...CROWD_CASES,
  { name: "tape: man v man, empty, ordered", run: () => taped() },
  ...TABLE_CASES,
  ...RUNG_CASES,
  ...LEFT_HANDED_CASES,
  { name: "fought man v man, empty", full: true, run: () => fought() },
  { name: "bare: seeded nonzero network", run: () => arena(seededBareRecipe()) },
  ...entrantRecipes().map(({ name, recipe }) => ({ name, run: () => arena(recipe) })),
  ...[...HUMANOID_MODELS, "reptile"].map((model) => ({ name: `stand ${model}`, run: () => stand(model) })),
  ...["man", "woman"].flatMap((model) => [
    { name: `lab run, circle, ${model}`, run: () => labRun(model) },
  ]),
  { name: "crypts, robbed", run: () => robbedCrypts(range(30)) },
  { name: "crypts, seeds 0-99 and 2124530852", run: () => crypts([...range(100), 2124530852]) },
  { name: "levels, seeds 0-19", run: () => levels(range(20)) },
  ...range(8).map((i) => i + 1).map((seed) => ({ name: `sight, crypt ${seed}`, run: () => sight(seed) })),
  { name: "weathering, crypts 1-3", run: () => weathering([1, 2, 3]) },
  { name: "cut-away, the chamber and crypts 1-3", run: () => cutaway([1, 2, 3]) },
  ...Object.keys(CHARACTERS).map((id) => ({ name: `character ${id}`, character: true, run: () => character(id) })),
];

/** Whom the work is on, and the cases that are theirs (`hub/focus.mjs`). */
const FOCUS = new URL("../hub/focus.json", import.meta.url);

if (isMainThread) {
  const only = ASKED.character && !ASKED.only ? null : new RegExp(ASKED.only ?? JSON.parse(await readFile(FOCUS, "utf8")).cases);
  const chosen = CASES.keys().filter((id) => !!CASES[id].character === !!ASKED.character && (FULL || !CASES[id].full) && (!only || only.test(CASES[id].name))).toArray();
  // A relay plays each fight for its second save, and a character case reads a model no import names: neither is read back.
  const file = ASKED.character ? null : keptFile(), stored = file ? await readFile(file, "utf8").then(JSON.parse, () => ({})) : {};
  const kept = ASKED.fresh || RELAY !== null ? {} : stored;
  const played = chosen.filter((id) => !(CASES[id].name in kept));
  console.log(`engine ${CORE_ENGINE}, ${chosen.length} cases, ${chosen.length - played.length} read back`);
  const lanes = Number(ASKED.workers ?? defaultLanes()), from = Date.now();
  const lines = new Array(CASES.length);
  for (const id of chosen) lines[id] = kept[CASES[id].name];
  const pool = workerJobPool({ lanes, result: ({ told }) => told,
    create: (signal) => simulationWorker(new URL(import.meta.url), { argv: process.argv.slice(2), signal }) });
  /** Case `id` played, and then the legs of its relay, where it was told with their saves. */
  const play = async (id) => {
    const [{ saves, steps, ...told }] = await pool.run([{ id }]);
    lines[id] = told;
    if (!saves) return;
    const legs = saves.slice(1).map((to, i) => ({ first: i * RELAY, last: Math.min(steps, (i + 1) * RELAY), from: saves[i], to }));
    const parts = Array.from({ length: Math.ceil(legs.length / LEGS_AT_ONCE) }, (_, i) => legs.slice(i * LEGS_AT_ONCE, (i + 1) * LEGS_AT_ONCE));
    lines[id].relay = (await pool.run(parts.map((some) => ({ id, legs: some })))).find((where) => where !== null) ?? null;
  };
  try { await Promise.all(played.map(play)); } finally { await pool.close(); }
  for (const id of chosen) console.log(`${CASES[id].name}: ${lines[id].line}`);
  console.log(`played ${played.length} cases in ${((Date.now() - from) / 1000).toFixed(0)} s`);
  if (played.length && file) await keep(file, { ...stored, ...Object.fromEntries(played.map((id) => [CASES[id].name, { line: lines[id].line, record: lines[id].record }])) });
  const cases = Object.fromEntries(chosen.map((id) => [CASES[id].name, lines[id].record]));
  if (ASKED.json) await writeFile(ASKED.json, JSON.stringify({ harness: "Node, core world (src/core/world/world.ts), 120 Hz", engine: CORE_ENGINE, full: FULL, trials: TRIALS, cases }, null, 1));
  if (ASKED.compare) {
    const before = JSON.parse(await readFile(ASKED.compare, "utf8"));
    if (before.engine !== CORE_ENGINE) throw new Error(`${ASKED.compare} was taken on ${before.engine}, this on ${CORE_ENGINE}`);
    // A file that does not say was written when every run was the full one.
    if ((before.full ?? true) !== FULL) throw new Error(`${ASKED.compare} is a ${before.full ?? true ? "full run" : "sample"}'s and this is a ${FULL ? "full run" : "sample"}: their fights are not the same length, so take it again${FULL ? " with --full" : ""}`);
    // A file that does not say played one trial of each reading.
    if ((before.trials ?? 1) !== TRIALS) throw new Error(`${ASKED.compare} played ${before.trials ?? 1} of each reading's trials and this plays ${TRIALS}: take it again with --trials ${TRIALS}`);
    // The variations changed; a case runs one where its record says so before or after.
    const changed = new Set(ASKED.variation ?? []);
    const runs = (...records) => records.flatMap((record) => record?.variations ?? []).filter((one) => changed.has(one));
    let moved = 0, expected = 0;
    for (const [name, record] of Object.entries(cases)) {
      const was = before.cases[name];
      if (!was) { console.log(`new: ${name}`); continue; }
      const differs = Object.keys({ ...was, ...record }).filter((key) => JSON.stringify(was[key]) !== JSON.stringify(record[key]));
      const running = [...new Set(runs(was, record))];
      if (differs.includes("pose")) { if (running.length) expected++; else moved++; }
      if (differs.length) console.log(`${!differs.includes("pose") ? "reshaped" : running.length ? `moved, runs ${running.join(" ")}` : "MOVED"}: ${name} (${differs.join(", ")})`);
    }
    for (const name of Object.keys(before.cases)) if (!(name in cases) && (!only || only.test(name))) console.log(`gone: ${name}`);
    if (expected) console.log(`${expected} cases that run ${[...changed].join(" ")} moved`);
    console.log(moved ? `${moved} cases moved${changed.size ? " that run none of the changed variations" : ""}` : changed.size ? "no other pose moved" : "no pose moved");
    // Cases moved are its reading, not its failure: their own code, so a caller tells them from a crash (1).
    if (moved) process.exitCode = 2;
  }
  const apart = chosen.filter((id) => lines[id].record?.apart);
  for (const id of apart) console.log(`NOT AS ITS MIND: ${CASES[id].name}: ${lines[id].record.apart}`);
  if (apart.length) process.exitCode = 1;
  if (RELAY !== null) {
    const fights = chosen.filter((id) => lines[id].relay !== undefined), apart = fights.filter((id) => lines[id].relay !== null);
    for (const id of apart) console.log(`RELAY DIFFERS: ${CASES[id].name}: ${lines[id].relay}`);
    console.log(`a relay every ${RELAY} steps: ${apart.length ? `${apart.length} of ${fights.length} fights have a leg that ends on another save than straight play's` : fights.length ? `each leg of ${fights.length} fights ends on straight play's save` : "none of the cases asked for is an arena fight or a crypt, so nothing was relayed"}`);
    const joined = fights.filter((id) => lines[id].joined);
    if (joined.length) console.log(`bodies joined part way in ${joined.map((id) => CASES[id].name).join("; ")}`);
    if (apart.length || !fights.length) process.exitCode = 1;
  }
} else {
  // One case at a time: each is answered only when it is done. A case answers its line, or its line and record; a line alone is its pose.
  parentPort.on("message", async ({ id, legs = null }) => {
    try {
      LEGS = legs;
      const told = await CASES[id].run();
      parentPort.postMessage({ told: typeof told === "string" && !legs ? { line: told, record: { pose: told } } : told });
    }
    catch (error) { parentPort.postMessage({ error: String(error?.stack ?? error) }); }
  });
}

/**
 * **The file that keeps this run's records**: named by what the run reads of the repository
 * (`implementationOf`: every module, data file and worker the cases load, and the solver), the
 * engine, Node's version, which run it is and how many trials of a reading it plays, so it is
 * found again only by a run that would compute the same.
 */
function keptFile() {
  const read = JSON.stringify([implementationOf(["scripts/fingerprint.mjs"]), CORE_ENGINE, process.version, FULL, TRIALS]);
  return new URL(`${digestOf(createHash("sha256").update(read))}.json`, KEPT);
}

/** Write `records` (each case's line and record, by name) to `file`, and delete all but the newest `KEPT_FILES` beside it. */
async function keep(file, records) {
  await mkdir(KEPT, { recursive: true });
  await writeFile(file, JSON.stringify(records));
  const files = await Promise.all((await readdir(KEPT)).map(async (name) => ({ url: new URL(name, KEPT), at: (await stat(new URL(name, KEPT))).mtimeMs })));
  for (const { url } of files.sort((a, b) => b.at - a.at).slice(KEPT_FILES)) await rm(url);
}

/** A returned admission failure reaches this diagnostic with its original message. */
function admitted(value) { if (isRefused(value)) throw new Error(value.refused); return value; }
