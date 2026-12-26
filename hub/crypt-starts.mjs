/**
 * **The starts `POST /tasks/rootbound` has played, read back from the logs it kept.** A start plays the
 * same each time on one code, Mind, skills and party, so one asked again is answered from its log.
 */
import { createReadStream, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { mixes } from "./mixed.mjs";

/** The modules of a checkout's own a run plays (`hub/rootbound.mjs`): what they read is the code a start is kept by. */
export const GAME = [
  "src/app/catalog.ts", "src/app/node/game.ts", "src/app/node/evaluation.ts", "src/core/physics/engines.ts", "src/core/bodies/items/carried.ts",
  "src/game/dungeon/reference.ts", "src/game/dungeon/map.ts", "src/skills/locomotion/shared/navigation/clear-step.ts",
  "src/skills/intent/action-window.ts", "src/skills/locomotion/shared/navigation/crowd.ts",
  "src/skills/locomotion/shared/navigation/sensed-bounds.ts", "src/skills/locomotion/shared/navigation/route-search.ts",
  "hub/lapses.mjs", "src/control/support.ts", "src/control/swing-path.ts", "src/control/balance/tuning.ts",
];

/** What makes the data ready before the game loads. */
export const PRELOAD = "tests/harness/preload-data.mjs";

/** Every module of the checkout's a run loads. */
export const LOADS = [PRELOAD, ...GAME];

/** The hub's own that a start's play goes by: its driver, the fakes in it, and what its changes make of him, which a log names and does not hold. */
export const DRIVER = ["hub/rootbound.mjs", "hub/fakes.mjs", "hub/mixed.mjs"];

/** The lines of the log `file`, in order. */
const linesOf = file => createInterface({ input: createReadStream(file), crlfDelay: Infinity });

/** What the log `file` says it was asked, its first line, or null for one that says none. */
async function saidBy(file) {
  for await (const line of linesOf(file)) try { return JSON.parse(line); } catch { return null; }
  return null;
}

/** What the log `file` of a set was asked, and what the set came to (`readMixed`), null for one not played to its end. */
export async function cryptRead(file) {
  let asked = null, read = null;
  if (existsSync(file)) for await (const line of linesOf(file)) {
    if (!asked) asked = JSON.parse(line);
    else if (line.startsWith("{\"read\":")) ({ read } = JSON.parse(line));
  }
  return { asked, read };
}

/** A start's name by what it plays: the code, the fighter with the changes on in it (`mixes`), and the start itself. */
function naming({ code, mind = null, skills = null, party = null, changes }) {
  const played = new Map((changes ? mixes({ mind, skills, party }, changes) : []).map(({ on, ...made }) => [on.join("\n"), made]));
  return ({ on = [], ...start }) => JSON.stringify([code, played.get(on.join("\n")) ?? { mind, skills, party }, start]);
}

/**
 * Of `jobs`, those a log in `folder` holds to their result, played as `asked` with everything asked for recorded: each with the
 * `log`'s name, its `observations` and its `result`. A start's lines are written together, its result last, so one cut short is not held.
 */
export async function keptStarts(folder, asked, jobs) {
  const nameOf = naming(asked), wanted = new Map(jobs.map(job => [nameOf(job), job])), kept = new Map();
  for (const log of existsSync(folder) ? readdirSync(folder).filter(name => name.endsWith(".log")).sort() : []) {
    if (kept.size === wanted.size) break;
    const said = await saidBy(join(folder, log));
    if (said?.code !== asked.code || ["places", "swings"].some(key => asked[key] && !said[key])) continue;
    const named = naming(said);
    let rows = [];
    for await (const line of linesOf(join(folder, log))) {
      if (!line.startsWith("{\"result\":")) { rows.push(line); continue; }
      const { result, ...start } = JSON.parse(line), job = wanted.get(named(start));
      if (job && !kept.has(job)) {
        const observations = rows.map(row => row.startsWith("{") ? JSON.parse(row) : {}).filter(row => Object.keys(start).every(key => key in row));
        for (const row of observations) for (const key of Object.keys(start)) delete row[key];
        kept.set(job, { log, observations, result });
      }
      rows = [];
    }
  }
  return kept;
}
