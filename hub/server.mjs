/**
 * **The hub** (`npm run hub`): the state of the project's work, rebuilt from `hub/log.jsonl`, served
 * at http://localhost:5190 as a page and as JSON. Agents read it and report to it; it never calls
 * them. Each change is a line appended to the log, which the hub then commits, that file alone.
 *
 * The log's lines:
 * - `{ "type": "task", "task": Task }`: a task made (its `holder` null and `results` empty);
 * - `{ "type": "take", "id", "by", "at" }`: someone took it;
 * - `{ "type": "result", "id", "step", "result": Result }`: someone reported on it, and the step it
 *   moved to; no one holds it after;
 * - `{ "type": "rating", "rating": Rating }`: a point on the ratings chart;
 * - `{ "type": "cost", "fighter", "at", "cost", "method" }`: a reading of a fighter's compute, CPU ms
 *   a second of a bout of it against itself, halved (`hub/play.mjs`), read the way `method` names.
 *   Only readings by `METHOD` count; a fighter with none is read again.
 *
 * **The ratings workflow**, one task, `ratings`:
 * - `propose`: an agent takes it, follows its instruction (`INSTRUCTION`, the task's `input`:
 *   the steps an agent takes) and reports a fighter, `{ configuration }` (a body, physique,
 *   attributes, loadout, skills and a mind preset; see `hub/play.mjs`).
 * - `play`: the hub plays it against every other fighter on the frontier of all fighters, the
 *   fighters worth beating (`frontier`; with none yet, every fighter played) (`hub/play.mjs`),
 *   unless the game refuses it; then fits every rating to every bout (`bradleyTerry`) and records
 *   the new ratings of the fighter and its opponents. Back to `propose`. Then, after its bouts and
 *   before the next fighter's, the hub reads its compute, that bout alone. A fighter proposed again
 *   is a rematch: its bouts add to those it played before, its compute readings to its others, and
 *   its compute is their mean.
 *
 * The hub's bouts run one job at a time, so nothing of its own runs beside a reading of compute. On
 * start it reads the compute of every fighter played with no reading by `METHOD`, one at a time.
 *
 * **The frontier** (`FRONTIER`, a game asset the Arena offers): for each body, physique and
 * loadout, every fighter rated and read no other is both stronger and cheaper than, the cheapest
 * first; written and committed with the log on each change.
 */
import { createServer } from "node:http";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import "../tests/harness/preload-data.mjs";
import { bradleyTerry } from "../src/evaluation/rating.ts";
import { MINDS, skillsFor } from "../src/app/catalog.ts";
import { characterNamed, modelCharacter, modelHolding } from "../src/core/bodies/models.ts";

const PORT = 5190;
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const LOG = new URL("./log.jsonl", import.meta.url), PAGE = new URL("./page.html", import.meta.url);
const FRONTIER = new URL("../assets/hub/frontier.json", import.meta.url), FRONTIER_PATH = "assets/hub/frontier.json";

const tasks = new Map(), ratings = [], costs = new Map();

/** Apply one event to the state. */
function apply(event) {
  switch (event.type) {
    case "task": tasks.set(event.task.id, { ...event.task, holder: null, results: [] }); break;
    case "take": tasks.get(event.id).holder = { by: event.by, since: event.at }; break;
    case "result": { const task = tasks.get(event.id); task.results.push(event.result); task.step = event.step; task.holder = null; break; }
    case "rating": ratings.push(event.rating); break;
    case "cost": if (event.method === METHOD) costs.set(event.fighter, [...costs.get(event.fighter) ?? [], event.cost]); break;
    default: throw new Error(`hub/log.jsonl: an event of no known type: ${JSON.stringify(event)}`);
  }
}

/** Apply `event` and append it to the log. */
function record(event) {
  apply(event);
  appendFileSync(LOG, JSON.stringify(event) + "\n");
}

/** Commit the log, that file alone. */
function commit(message) {
  try {
    writeFrontier();
    execFileSync("git", ["add", "hub/log.jsonl", FRONTIER_PATH], { cwd: ROOT });
    execFileSync("git", ["commit", "-q", "-m", `hub: ${message}`, "--only", "--", "hub/log.jsonl", FRONTIER_PATH], { cwd: ROOT });
  } catch (error) { console.error(`the log is written but not committed: ${error.message}`); }
}

const head = () => execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
const now = () => new Date().toISOString();

/** A key's text for a value: its JSON with every object's keys sorted. */
const canonical = (value) => JSON.stringify(value, (_, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v);
/** A fighter's name: its mind and the hash of its whole configuration. */
const fighterId = (c) => `${c.mind}-${createHash("sha1").update(canonical(c)).digest("hex").slice(0, 6)}`;

/** Every fighter played, by id, and every bout between two of them, from the ratings task's results. */
function pool() {
  const fighters = new Map(), games = [];
  for (const { data } of tasks.get("ratings").results) if (data.games) {
    fighters.set(data.fighter, data.configuration);
    for (const [opponent, [won, drawn, lost]] of Object.entries(data.games)) games.push({ a: data.fighter, b: opponent, won, drawn, lost });
  }
  return { fighters, games };
}

/**
 * **A fighter in words**, from the game's own names: its body's character, its mind preset's label,
 * what it holds where its hands are not empty, the physique and attributes set, and the skills it
 * holds beyond or lacks against its character's, among those the game offers that body.
 */
function describe(c, { body = true } = {}) {
  const character = characterNamed(modelCharacter(c.body)), loadout = { left: c.loadout[0], right: c.loadout[1] };
  const offers = skillsFor(modelHolding(c.body, loadout)), named = (held) => {
    const [skill, variation] = held.split("/"), offer = offers.find((o) => o.skill === skill);
    return `${offer?.label ?? skill}${variation === skill || offer?.variations.length === 1 ? "" : ` (${variation})`}`;
  };
  const offered = new Set(offers.flatMap((o) => o.variations.map((v) => `${o.skill}/${v}`))), usual = character.skills.filter((s) => offered.has(s));
  const set = (values) => Object.entries(values).map(([key, value]) => `${key} ${value}`);
  return [...body ? [character.label] : [], MINDS[c.mind]?.label ?? c.mind, ...c.loadout.every((hand) => hand === "empty") ? [] : [`holding ${c.loadout.join(" and ")}`],
    ...set(c.physique), ...set(c.attributes), ...c.skills.filter((s) => !usual.includes(s)).map((s) => `+ ${named(s)}`),
    ...usual.filter((s) => !c.skills.includes(s)).map((s) => `− ${named(s)}`)].join(" · ");
}

/** The latest rating of each fighter, by id. */
const latest = () => new Map(ratings.map((r) => [r.fighter, r.elo]));

/** Each fighter's compute, the mean of its readings, by id. */
const compute = () => new Map([...costs].map(([f, readings]) => [f, readings.reduce((a, b) => a + b) / readings.length]));

/**
 * The frontier (see the top): `{ fighter, label, rating, compute, configuration }` each, of the
 * fighters `group` puts together; by default each body, physique and loadout apart.
 */
function frontier(group = (c) => JSON.stringify([c.body, c.physique, c.loadout])) {
  const elo = latest(), cost = compute();
  const rated = [...pool().fighters].filter(([id]) => elo.has(id) && cost.has(id))
    .map(([id, configuration]) => ({ fighter: id, label: describe(configuration, { body: false }), rating: elo.get(id), compute: Math.round(cost.get(id)), configuration }));
  const beaten = (e) => rated.some((o) => o !== e && group(o.configuration) === group(e.configuration)
    && o.rating >= e.rating && o.compute <= e.compute && (o.rating > e.rating || o.compute < e.compute));
  return rated.filter((e) => !beaten(e)).sort((a, b) => a.compute - b.compute);
}
function writeFrontier() {
  mkdirSync(new URL(".", FRONTIER), { recursive: true });
  writeFileSync(FRONTIER, `${JSON.stringify(frontier(), null, 2)}
`);
}

/** The fighter `configuration`'s bouts against `opponents` (`hub/play.mjs`): its answer, or `{ failed }`. */
async function bouts(configuration, opponents) {
  const child = spawn(process.execPath, ["hub/play.mjs"], { cwd: ROOT, stdio: ["pipe", "pipe", "inherit"] });
  child.stdin.end(JSON.stringify({ fighter: configuration, opponents }));
  let out = "";
  for await (const chunk of child.stdout) out += chunk;
  const code = await new Promise((done) => child.on("close", done));
  return code === 0 ? JSON.parse(out.trim().split("\n").at(-1)) : { failed: `exit ${code}` };
}

/** Play the fighter proposed last, rate it and its opponents, and go back to `propose`. */
async function play() {
  const task = tasks.get("ratings"), configuration = task.results.at(-1).data.configuration, id = fighterId(configuration);
  const { fighters } = pool();
  const report = (data, message) => { record({ type: "result", id: "ratings", step: "propose", result: { by: "hub", at: now(), commit: head(), data: { fighter: id, configuration, ...data } } }); commit(message); };
  const front = frontier(() => "").map((e) => e.fighter);
  const picked = (front.length ? front : [...fighters.keys()]).filter((f) => f !== id);
  const answer = await bouts(configuration, picked.map((o) => ({ id: o, configuration: fighters.get(o) })));
  if (answer.failed) return report({ refused: `its bouts failed (${answer.failed})` }, `${id}'s bouts failed`);
  if (answer.refused) return report({ refused: answer.refused }, `${id} refused`);
  record({ type: "result", id: "ratings", step: "propose", result: { by: "hub", at: now(), commit: head(), data: { fighter: id, configuration, games: answer.games } } });
  const after = pool(), names = [...after.fighters.keys()], index = new Map(names.map((n, i) => [n, i]));
  const games = after.games.flatMap((g) => [[1, g.won], [0.5, g.drawn], [0, g.lost]].flatMap(([score, count]) => Array(count).fill({ i: index.get(g.a), j: index.get(g.b), score })));
  const elos = bradleyTerry(names.length, games, { mean: 1000 }), at = now();
  for (const name of [id, ...picked]) record({ type: "rating", rating: { fighter: name, configuration: after.fighters.get(name), at, elo: Math.round(elos[index.get(name)]) } });
  commit(`${id} played ${picked.length} fighters, rated ${Math.round(elos[index.get(id)])}`);
  await measure(id, configuration);
}

/** How compute is read now: a bout of the fighter against itself, alone (`hub/play.mjs`). */
const METHOD = "mirror-alone";

/** Read fighter `id`'s compute once more. */
async function measure(id, configuration) {
  const answer = await bouts(configuration, []);
  if (answer.cost === undefined) return console.error(`${id}'s compute was not read: ${answer.failed ?? answer.refused}`);
  record({ type: "cost", fighter: id, at: now(), cost: answer.cost, method: METHOD });
  commit(`${id}'s compute: ${answer.cost.toFixed(0)} ms a second`);
}

/** Read the compute of every fighter played with no reading by `METHOD`, one at a time. */
async function measureMissing() {
  for (const [id, configuration] of pool().fighters) if (!costs.has(id)) await measure(id, configuration);
}

/** The hub's bouts, one run at a time (each takes every core); what goes wrong is logged, so the server stays up. */
let queue = Promise.resolve();
const run = (job) => { queue = queue.then(job).catch((error) => console.error(`the bouts stopped: ${error.stack ?? error}`)); };
const playing = () => run(play);

for (const line of existsSync(LOG) ? readFileSync(LOG, "utf8").split("\n") : []) if (line.trim()) apply(JSON.parse(line));
/** What whoever takes the ratings task is asked to do: the code's, served as the task's `input` whatever the log made it with. */
const INSTRUCTION = [
  "The aim: a fighter on the frontier, one no other is both stronger and cheaper than (the page; GET /ratings, GET /costs; assets/hub/frontier.json).",
  "1. GET /tasks/ratings. Go on only where its step is \"propose\" and its holder null; at \"play\" the hub is playing a fighter.",
  "2. POST /tasks/ratings/take { \"by\": <your name> }.",
  "3. Pick a fighter: { \"body\", \"physique\": {}, \"attributes\": {}, \"loadout\": [left, right], \"skills\": [\"skill/variation\", ...], \"mind\": <a preset's id> }. "
    + "A new skill variation or Mind preset enters the way the ones there do, pickable in the game, committed on main before it is proposed. "
    + "A fighter proposed again is a rematch, its bouts added to its others.",
  "4. POST /tasks/ratings/result { \"by\", \"commit\": <git rev-parse HEAD>, \"data\": { \"configuration\": <the fighter> } }. "
    + "The hub checks it with the game, plays it against the frontier, rates it, reads its compute and writes the frontier.",
  "5. Read how it did from the hub, its numbers as it gives them, never from memory: this task's results, GET /ratings, GET /costs, the frontier.",
].join("\n");
if (!tasks.has("ratings")) { record({ type: "task", task: { id: "ratings", workflow: "ratings", step: "propose", configuration: null, input: {} } }); commit("the ratings task"); }
tasks.get("ratings").input = { instruction: INSTRUCTION };

const send = (response, status, body, type = "application/json") => {
  response.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  response.end(type === "application/json" ? JSON.stringify(body) : body);
};
const bodyOf = async (request) => {
  let text = "";
  for await (const chunk of request) text += chunk;
  return JSON.parse(text || "{}");
};

createServer(async (request, response) => {
  try {
    const path = new URL(request.url, `http://localhost:${PORT}`).pathname, [, first, id, action] = path.split("/").map(decodeURIComponent);
    if (request.method === "GET" && path === "/") return send(response, 200, readFileSync(PAGE), "text/html; charset=utf-8");
    if (request.method === "GET" && path === "/tasks") return send(response, 200, [...tasks.values()]);
    if (request.method === "GET" && path === "/ratings") return send(response, 200, ratings);
    if (request.method === "GET" && path === "/costs") return send(response, 200, Object.fromEntries(compute()));
    if (request.method === "GET" && path === "/fighters") {
      const tried = tasks.get("ratings").results.filter((r) => r.data.fighter);
      return send(response, 200, Object.fromEntries(tried.map((r) => [r.data.fighter, describe(r.data.configuration)])));
    }
    if (first !== "tasks" || !tasks.has(id)) return send(response, 404, { error: "not found" });
    const task = tasks.get(id);
    if (request.method === "GET" && action === undefined) return send(response, 200, task);
    if (request.method !== "POST") return send(response, 404, { error: "not found" });
    const body = await bodyOf(request);
    if (typeof body.by !== "string" || body.by === "hub") return send(response, 400, { error: "say who you are: { by }" });
    if (action === "take") {
      if (task.holder) return send(response, 409, { error: `${task.holder.by} holds it` });
      if (task.step !== "propose") return send(response, 409, { error: `it is at ${task.step}, not yours to take` });
      record({ type: "take", id, by: body.by, at: now() }); commit(`${body.by} took ${id}`);
      return send(response, 200, task);
    }
    if (action === "result") {
      if (task.holder?.by !== body.by) return send(response, 409, { error: "take it first" });
      const c = body.data?.configuration;
      const fields = { body: "string", physique: "object", attributes: "object", loadout: "object", skills: "object", mind: "string" };
      const wrong = !c ? ["configuration"] : Object.entries(fields).filter(([k, type]) => typeof c[k] !== type || c[k] === null).map(([k]) => k);
      if (wrong.length) return send(response, 400, { error: `data.configuration needs ${wrong.join(", ")}` });
      record({ type: "result", id, step: "play", result: { by: body.by, at: now(), commit: String(body.commit ?? ""), data: { configuration: c } } });
      record({ type: "take", id, by: "hub", at: now() }); commit(`${body.by} proposed ${fighterId(c)}`);
      playing();
      return send(response, 200, task);
    }
    send(response, 404, { error: "not found" });
  } catch (error) { send(response, 500, { error: String(error.message ?? error) }); }
}).on("error", (error) => {
  console.error(error.code === "EADDRINUSE" ? `a hub is already running at http://localhost:${PORT}` : error.message);
  process.exit(1);
}).listen(PORT, () => {
  console.log(`the hub: http://localhost:${PORT}`);
  if (tasks.get("ratings").step === "play") playing();
  run(measureMissing);
});
