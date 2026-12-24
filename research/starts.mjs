/**
 * **The starts a trainer keeps** (`.cache/starts/<evaluation>/<protocol>/<subject>/`).
 *
 * A trial's play before its learner's first decision is the same whatever network then answers, so
 * it is played once: the bout as it then stands is saved with the learner's inputs, its condition
 * and where it came from (`startBank`), and every run after it loads the save
 * (`case-learning-environment.mjs`).
 *
 * A start is found by its condition (`caseName`) under its evaluation, protocol and subject. The
 * code is no part of what finds it: it is a state a play came to, and where it came from
 * (`from`, as a kept row's) gates nothing. A trial that ends before its first decision is kept as
 * no start (`<name>.none`), so it is not played again.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { deserialize, serialize } from "node:v8";
import { threadId } from "node:worker_threads";
import { gunzipSync, gzipSync } from "node:zlib";
import { caseName } from "../src/evaluation/results.ts";
import { commitOf, uncommittedInputs } from "../scripts/build-identity.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

/**
 * **The starts kept of `subject`'s trials of `evaluation`'s `protocol`**, each by its condition:
 * what is `kept` of one (`start`; `none` where its trial came to no start; null where it has
 * not been played), `read`, a start as kept (`{ condition, from, step, saved }`, and what else
 * its maker kept of it), and `keep`, which keeps what was made of one with where it came from
 * (the commit checked out, whether a build input differed from it, and when).
 */
export function startBank(evaluation, protocol, subject) {
  const folder = join(ROOT, ".cache/starts", evaluation, protocol, subject.replace(/[^\w.+-]/g, "_"));
  const fileOf = (condition, kind) => join(folder, `${caseName(condition)}.${kind}`);
  let origin = null;
  return {
    kept: (condition) => existsSync(fileOf(condition, "start")) ? "start" : existsSync(fileOf(condition, "none")) ? "none" : null,
    read: (condition) => deserialize(gunzipSync(readFileSync(fileOf(condition, "start")))),
    keep(condition, start) {
      if (!origin) { const commit = commitOf(); origin = { commit, changed: commit !== null && uncommittedInputs().length > 0 }; }
      const from = { ...origin, date: new Date().toISOString() }, file = fileOf(condition, start.saved === null ? "none" : "start"), part = `${file}.${process.pid}-${threadId}.part`;
      mkdirSync(folder, { recursive: true });
      writeFileSync(part, start.saved === null ? `${JSON.stringify({ condition, from })}\n` : gzipSync(serialize({ condition, from, ...start })));
      renameSync(part, file);
    },
  };
}
