/**
 * **A data file, read and written in Node**: a `.bin` packed and gzipped (`pack`), anything else as
 * JSON text. What a program writes as numbers and nobody edits by hand is a `.bin`; settings, layouts
 * and lists a person reads and changes stay text.
 *
 *   node scripts/data-file.mjs <from> <to>   # one data file's value in the other's form: a `.bin` to
 *                                            # read as text, a tool's JSON to keep
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";
import { pack, unpack } from "../src/core/data/packed.ts";

const packed = (path) => String(path).endsWith(".bin");

/** The value of the data file at `path`. */
export const readData = (path) => packed(path) ? unpack(gunzipSync(readFileSync(path))) : JSON.parse(readFileSync(path, "utf8"));

/** Write `value` as the data file at `path`. */
export function writeData(path, value) {
  writeFileSync(path, packed(path) ? gzipSync(pack(value), { level: 9 }) : `${JSON.stringify(value)}\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [from, to] = process.argv.slice(2);
  writeData(to, readData(from));
}
