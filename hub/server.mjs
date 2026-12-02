/**
 * **The hub** (`npm run hub`): the state of the project's work, rebuilt from `hub/log.jsonl`, served
 * at http://localhost:5190 as a page and as JSON. Agents read it and report to it; it never calls
 * them.
 *
 * The log holds one JSON line a change, appended by the hub alone:
 * - `{ "type": "task", "task": Task }`: a task made (its `holder` null and `results` empty);
 * - `{ "type": "take", "id", "by", "at" }`: someone took it;
 * - `{ "type": "result", "id", "step", "result": Result }`: someone reported on it, and the step it
 *   moved to; no one holds it after;
 * - `{ "type": "rating", "rating": Rating }`: a point on the ratings chart.
 */
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";

const PORT = 5190;
const LOG = new URL("./log.jsonl", import.meta.url), PAGE = new URL("./page.html", import.meta.url);

/** The tasks and ratings the log's lines make, in order. */
function stateOf(lines) {
  const tasks = new Map(), ratings = [];
  for (const line of lines) {
    const event = JSON.parse(line);
    switch (event.type) {
      case "task": tasks.set(event.task.id, { ...event.task, holder: null, results: [] }); break;
      case "take": tasks.get(event.id).holder = { by: event.by, since: event.at }; break;
      case "result": { const task = tasks.get(event.id); task.results.push(event.result); task.step = event.step; task.holder = null; break; }
      case "rating": ratings.push(event.rating); break;
      default: throw new Error(`hub/log.jsonl: an event of no known type: ${line}`);
    }
  }
  return { tasks: [...tasks.values()], ratings };
}

const read = () => stateOf(existsSync(LOG) ? readFileSync(LOG, "utf8").split("\n").filter((line) => line.trim() !== "") : []);
const state = read();

const send = (response, status, type, body) => {
  response.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  response.end(body);
};

createServer((request, response) => {
  const path = new URL(request.url, `http://localhost:${PORT}`).pathname;
  if (request.method !== "GET") return send(response, 405, "text/plain", "only GET is served yet");
  if (path === "/") return send(response, 200, "text/html; charset=utf-8", readFileSync(PAGE));
  if (path === "/tasks") return send(response, 200, "application/json", JSON.stringify(state.tasks));
  const task = /^\/tasks\/([^/]+)$/.exec(path);
  if (task) {
    const found = state.tasks.find((t) => t.id === decodeURIComponent(task[1]));
    return found ? send(response, 200, "application/json", JSON.stringify(found)) : send(response, 404, "text/plain", "no such task");
  }
  if (path === "/ratings") return send(response, 200, "application/json", JSON.stringify(state.ratings));
  send(response, 404, "text/plain", "not found");
}).listen(PORT, () => console.log(`the hub: http://localhost:${PORT} (${state.tasks.length} tasks, ${state.ratings.length} ratings)`));
