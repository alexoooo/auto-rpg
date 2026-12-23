/**
 * **A skill's record files**, read and written in Node: `<path>.json`, every body's settings by its
 * model, and where any holds a network, `<path>.bin`, those networks packed (`networksApart`).
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { pack, unpack } from "../src/core/data/packed.ts";
import { networksApart, networksJoined } from "../src/core/math/learning/stored-networks.ts";

/** A network's name: a hash of its numbers. */
const nameOf = (network) => createHash("sha256").update(JSON.stringify(network)).digest("hex").slice(0, 12);

/** The records at `path` (no extension), whole; none where there is no file. */
export function readRecordFiles(path) {
  if (!existsSync(`${path}.json`)) return {};
  const records = JSON.parse(readFileSync(`${path}.json`, "utf8"));
  return existsSync(`${path}.bin`) ? networksJoined(records, unpack(gunzipSync(readFileSync(`${path}.bin`)))) : records;
}

/** Write `records` at `path` (no extension), their networks apart. */
export function writeRecordFiles(path, records) {
  const { value, networks } = networksApart(records, nameOf);
  writeFileSync(`${path}.json`, `${JSON.stringify(value, null, 2)}\n`);
  if (Object.keys(networks).length) writeFileSync(`${path}.bin`, gzipSync(pack(networks), { level: 9 }));
  else rmSync(`${path}.bin`, { force: true });
}
