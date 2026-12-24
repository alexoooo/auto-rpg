/**
 * **A skill's record files**, read and written in Node: `<path>.json`, every body's settings by its
 * model, and where any holds a network, `<path>.bin`, those networks packed (`networksApart`).
 */
import { createHash } from "node:crypto";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { networksApart, networksJoined } from "../src/core/math/learning/stored-networks.ts";
import { readData, writeData } from "./data-file.mjs";

/** A network's name: a hash of its numbers. */
const nameOf = (network) => createHash("sha256").update(JSON.stringify(network)).digest("hex").slice(0, 12);

/** The records at `path` (no extension), whole; none where there is no file. */
export function readRecordFiles(path) {
  if (!existsSync(`${path}.json`)) return {};
  const records = readData(`${path}.json`);
  return existsSync(`${path}.bin`) ? networksJoined(records, readData(`${path}.bin`)) : records;
}

/** Write `records` at `path` (no extension), their networks apart. */
export function writeRecordFiles(path, records) {
  const { value, networks } = networksApart(records, nameOf);
  writeFileSync(`${path}.json`, `${JSON.stringify(value, null, 2)}\n`);
  if (Object.keys(networks).length) writeData(`${path}.bin`, networks);
  else rmSync(`${path}.bin`, { force: true });
}
