/**
 * **A state's values by dotted path**, as a trace reads them: a drill trial's (`playTrial`,
 * `research/drill-trials.mjs`) and a moment's played again (`readMoment`, `hub/moments.mjs`).
 */

import { appendFileSync, writeFileSync } from "node:fs";

/**
 * The value at dotted `path` in `root`: a Map's by its key, an array's by its index. A key may hold a dot (a joint's angle, `knee.left flexion`): at each
 * level the longest run of the path's parts that is one key there is taken.
 */
export const valueAt = (root, path) => {
  const parts = path.split("."), has = (x, key) => x instanceof Map ? x.has(key) : typeof x === "object" && key in x;
  let x = root;
  for (let at = 0; at < parts.length && x !== null && x !== undefined;) {
    let end = parts.length;
    while (end > at + 1 && !has(x, parts.slice(at, end).join("."))) end--;
    const key = parts.slice(at, end).join(".");
    x = x instanceof Map ? x.get(key) : x[key];
    at = end;
  }
  return x;
};
/** A traced value as a row holds it: a number to four places, a flag or a word as it is, anything else its JSON's start. */
export const traceCell = (x) => typeof x === "number" ? +x.toFixed(4) : x === undefined || x === null || typeof x === "boolean" || typeof x === "string" ? x ?? null : JSON.stringify(x).slice(0, 200);
/** The names in `x` to `depth`, each leaf its type: where a traced path is found. */
export const keysOf = (x, depth) => depth === 0 || x === null || typeof x !== "object" ? typeof x
  : Object.fromEntries((x instanceof Map ? [...x.entries()] : Object.entries(x)).slice(0, 60).map(([key, one]) => [key, keysOf(one, depth - 1)]));

/**
 * **A trace's file, written as it is played**, a line of JSON each: first `head`, what was traced, then one a play as it ends
 * (`add`), its `name` and its `rows`. Nothing holds the whole, so a trace of any size is kept.
 */
export function traceFile(path, head) {
  writeFileSync(path, JSON.stringify(head) + "\n");
  return { add: (name, rows) => appendFileSync(path, JSON.stringify({ name, rows }) + "\n") };
}
