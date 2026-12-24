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

/** The most numbers one traced path may hold: a segment's whole state is under it, a whole body's far past it. */
const LEAVES = 64;

/** `x`'s numbers, flags and words by name, `name` its own: a structure's each under its dotted key, what is absent left out. */
function* leavesOf(x, name) {
  if (x === null || x === undefined) return;
  if (typeof x !== "object") { yield [name, x]; return; }
  for (const [key, one] of x instanceof Map ? x : Object.entries(x)) yield* leavesOf(one, `${name}.${key}`);
}

/**
 * **A trace's rows as columns of 32-bit floats**: `add` reads each of `paths` in `root` at `time`, `read` gives them. A column is a
 * path, or a number within what it holds (`…centre.x`), or `time`; a flag is 0 or 1, a word its place in `words` (`worded` names
 * those columns), and what was absent NaN.
 */
export function traceColumns(paths) {
  const columns = new Map(), places = new Map();
  let ticks = 0;
  const put = (name, x) => {
    if (!columns.has(name)) columns.set(name, { word: typeof x === "string", at: [] });
    const { word, at } = columns.get(name);
    if (word !== (typeof x === "string")) throw new Error(`${name} is a word at one tick and a number at another`);
    if (word && !places.has(x)) places.set(x, places.size);
    at[ticks] = word ? places.get(x) : Number(x);
  };
  return {
    add(time, root) {
      put("time", time);
      for (const path of paths) {
        let held = 0;
        for (const [name, x] of leavesOf(valueAt(root, path), path)) {
          if (++held > LEAVES) throw new Error(`${path} holds over ${LEAVES} numbers: trace the parts of it that are read`);
          put(name, x);
        }
      }
      ticks++;
    },
    read() {
      const data = new Float32Array(columns.size * ticks).fill(NaN);
      [...columns.values()].forEach(({ at }, c) => at.forEach((x, tick) => { data[c * ticks + tick] = x; }));
      return { ticks, columns: [...columns.keys()], worded: [...columns].filter(([, { word }]) => word).map(([name]) => name), words: [...places.keys()], data };
    },
  };
}

/**
 * **A trace's file, written as it is played**: blocks, each its header's length (4 bytes, little-endian), the header, JSON, and
 * the floats it names, a column after another. First `head`, what was traced, with none; then one a play as it ends (`add`), its
 * `name` and what it read (`traceColumns`). Nothing holds the whole, so a trace of any size is kept.
 */
export function traceFile(path, head) {
  const block = (header, data = new Float32Array()) => {
    const said = Buffer.from(JSON.stringify(header)), length = Buffer.alloc(4);
    length.writeUInt32LE(said.length);
    return Buffer.concat([length, said, Buffer.from(data.buffer, data.byteOffset, data.byteLength)]);
  };
  writeFileSync(path, block(head));
  return { add: (name, { data, ...read }) => appendFileSync(path, block({ name, ...read }, data)) };
}
