/**
 * **The fits a changed skill left behind** (`GET /predictors`'s `stale`): a strike's outcome is
 * fitted to the blows its skill threw then, so a number of the skill's record changed since leaves
 * the fit answering for a strike no longer thrown, until it is refitted. Each fit names the commit
 * its rows end at (`origin`), and the record is read there and as it stands. A setting added since
 * is no change: it enters at the value that plays as before.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { STRIKE_OUTCOMES } from "../src/minds/option/predictions/strike-outcome.ts";

const FITS = "assets/minds";

/** Each record as Git holds it at a commit, by both: read once, for a commit's files never change. */
const records = new Map();

const parsed = (path) => JSON.parse(readFileSync(path, "utf8"));

/** The names in both `before` and `now` whose values differ, each by its path; a record's account of itself (`made`) is no number of it. */
export function changed(before, now, at = "") {
  const held = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  if (!held(before) || !held(now)) return isDeepStrictEqual(before, now) ? [] : [at];
  return Object.keys(before).filter((key) => key !== "made" && key in now)
    .flatMap((key) => changed(before[key], now[key], at ? `${at}.${key}` : key));
}

/** Every stale fit under `root`: the data `version` it is in (null where in place), its `key`, the `skill`, the commit it is fitted `to` and what `changed` since. */
export function staleFits(root) {
  const versions = readdirSync(join(root, FITS, "versions")).sort();
  return Object.entries(STRIKE_OUTCOMES).flatMap(([skill, key]) => {
    const record = `assets/skills/strikes/${skill}.json`, now = parsed(join(root, record));
    const recordAt = (commit) => {
      const at = `${commit}:${record}`;
      if (!records.has(at)) records.set(at, JSON.parse(execFileSync("git", ["show", at], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 })));
      return records.get(at);
    };
    return [null, ...versions].flatMap((version) => {
      const path = join(root, FITS, ...version ? ["versions", version] : [], `${key}.json`);
      const to = existsSync(path) ? / to ([0-9a-f]{7,40})\b/.exec(parsed(path).origin)?.[1] : undefined;
      const since = to ? changed(recordAt(to), now) : [];
      return since.length ? [{ version, key, skill, to, changed: since }] : [];
    });
  });
}
