/**
 * **A data file, read and written in Node**: a `.bin` packed and gzipped (`pack`), anything else as
 * JSON text. What a program writes as numbers and nobody edits by hand is a `.bin`; settings, layouts
 * and lists a person reads and changes stay text.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { pack, unpack } from "../src/core/data/packed.ts";

/** The value of the data file at `path`. */
export const readData = (path) => path.endsWith(".bin") ? unpack(gunzipSync(readFileSync(path))) : JSON.parse(readFileSync(path, "utf8"));

/** Write `value` as the data file at `path`. */
export function writeData(path, value) {
  writeFileSync(path, path.endsWith(".bin") ? gzipSync(pack(value), { level: 9 }) : `${JSON.stringify(value)}\n`);
}
