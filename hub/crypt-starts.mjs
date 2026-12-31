/**
 * **The starts `POST /tasks/rootbound` has played, read back from the logs it kept.** A start plays the
 * same each time on one code, Mind, skills and party, so one asked again is answered from its log.
 */
import { createReadStream, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { mixes, WATCHED } from "./crypt-play.mjs";

/** The hub's own that a start's play goes by: what it plays and records, with what its changes make of him, and the fakes. */
export const DRIVER = ["hub/crypt-play.mjs", "hub/fallen-play.mjs", "hub/fakes.mjs"];

/** The lines of the log `file`, in order. */
const linesOf = file => createInterface({ input: createReadStream(file), crlfDelay: Infinity });

/** What the log `file` says it was asked, its first line, or null for one that says none. */
async function saidBy(file) {
  for await (const line of linesOf(file)) try { return JSON.parse(line); } catch { return null; }
  return null;
}

/** What the log `file` of a set was asked, how many of its starts were `kept` ones, and what the set came to (`readMixed`), null for one not played to its end. */
export async function cryptRead(file) {
  let asked = null, kept = 0, read = null;
  if (existsSync(file)) for await (const line of linesOf(file)) {
    if (!asked) asked = JSON.parse(line);
    else if (line.startsWith("{\"kept\":")) kept = JSON.parse(line).kept.length;
    else if (line.startsWith("{\"read\":")) ({ read } = JSON.parse(line));
  }
  return { asked, kept, read };
}

/** What a start's `result` comes to, each a number: what a set is read by (`readMixed`) and a study judges and predicts (`cryptContest`). */
export const figuresOf = (result) => result.figures ?? cryptFigures(result);

function cryptFigures({ status, exit, lastKill, falls, gaps, longest, launches, kickWalks, hero }) {
  const won = status === "won", sum = (values) => values.reduce((all, value) => all + value, 0);
  return { won: Number(won), seconds: exit ?? WATCHED, falls: falls.length, unbroken: Number(won && !gaps.length),
    killed: lastKill ?? WATCHED, down: sum(falls.map(fall => fall.down)), longest, kicks: launches.length,
    walking: sum(kickWalks.map(walk => walk.to - walk.from)), life: hero };
}

/** Every start the log `file` of a set holds, as a study reads it: its seed, the changes on in it and its figures. */
export async function startsIn(file) {
  const plays = [];
  for await (const line of linesOf(file)) if (line.startsWith("{\"result\":")) {
    const { result, seed, on = [] } = JSON.parse(line);
    plays.push({ start: seed, on, figures: figuresOf(result) });
  }
  return plays;
}

/** A start's name by what it plays: the code, the fighter with the changes on in it (`mixes`), and the start itself. */
function naming({ code, mind = null, skills = null, party = null, loadout, changes }) {
  const fighter = { mind, skills, party, ...loadout && { loadout } }, played = new Map((changes ? mixes(fighter, changes) : []).map(({ on, ...made }) => [on.join("\n"), made]));
  return ({ on = [], ...start }) => JSON.stringify([code, played.get(on.join("\n")) ?? fighter, start]);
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
