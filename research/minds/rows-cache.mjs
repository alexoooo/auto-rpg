/**
 * **The fits' rows of each matchup, kept** (`keptRows`, `statesOf`): what the fits read of a
 * matchup's rows (`matchupRows`, the game's code run over each recorded root) is kept under
 * `ROWS_KEPT`, one file a matchup and what is asked of it, each kind of its items as columns
 * (`columnsOf`) and as V8 writes values (`node:v8`'s `serialize`), so read back to the bit. A matchup's rows only grow: a file of
 * them that grew is read only past the lines kept, one replaced or shrunk (pruned, `keep`) is read
 * again whole, and its bank's forks again where its bank changed. They are kept by the code that
 * reads them (`codeOf`): nothing is kept while it differs from what Git holds.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deserialize, serialize } from "node:v8";
import { filesIn } from "./record.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** Where the fits' rows are kept, a folder a key (`keptFile`). */
export const ROWS_KEPT = join(ROOT, ".cache/hub/features");

/**
 * **The code the fits read rows by**, as Git holds it: the trees of `src/` and `research/minds/` at
 * HEAD; null where either has a change Git does not hold, so nothing is kept of it.
 */
export function codeOf(root = ROOT) {
  try {
    if (execFileSync("git", ["status", "--porcelain", "--", "src", "research/minds"], { cwd: root, encoding: "utf8" }).trim()) return null;
    return execFileSync("git", ["rev-parse", "HEAD:src", "HEAD:research/minds"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean).join("+");
  } catch {
    return null;
  }
}

/** **Where the rows of `matchup` are kept, as `about` says they are read** (the code, what is asked, the feature sets, the play); null with no code. */
export function keptFile(about, matchup) {
  if (!about.code) return null;
  const key = createHash("sha256").update(JSON.stringify(about)).digest("hex").slice(0, 16);
  return join(ROWS_KEPT, key, `${matchup}.v8`);
}

/** Each file of rows of `folder` as it stands: its size and when it was made, by its name. */
const filesNow = (folder) => Object.fromEntries(filesIn(folder).map((file) => {
  const { size, birthtimeMs } = statSync(file);
  return [basename(file), { size, born: birthtimeMs }];
}));

/**
 * **A matchup's rows, as kept in `file` and read on from there** (null to keep nothing): its
 * record `folder`'s files as they stand against those kept, and its bank as `stamp` names it. All
 * kept where nothing changed; else `read({ skip, forks })` reads each file's rows past the lines
 * `skip` gives it (all where a file was replaced or shrank) and the bank's forks where `forks`,
 * giving `{ rows, forked, counts }` (`counts` each file's lines it read); the rows kept and read
 * together are kept again. It gives `{ rows, forked, read }`, `read` how many rows were read anew.
 */
export async function keptRows({ file, folder, stamp = null, read }) {
  const now = filesNow(folder);
  let kept = null;
  try { if (file && existsSync(file)) kept = deserialize(readFileSync(file)); } catch { kept = null; }
  const grew = kept && Object.entries(kept.files).every(([name, was]) => now[name] && now[name].born === was.born && now[name].size >= was.size);
  if (!grew) kept = null;
  const same = kept && kept.stamp === stamp && Object.keys(now).every((name) => kept.files[name]?.size === now[name].size);
  if (same) return { rows: kept.rows, forked: kept.forked, read: 0 };
  const skip = kept ? Object.fromEntries(Object.entries(kept.files).map(([name, was]) => [name, was.lines])) : {};
  const forks = !kept || kept.stamp !== stamp;
  const got = await read({ skip, forks });
  const files = Object.fromEntries(Object.entries(now).map(([name, one]) => [name, { ...one, lines: (skip[name] ?? 0) + (got.counts[name] ?? 0) }]));
  const made = { files, stamp, rows: [...kept?.rows ?? [], ...got.rows], forked: forks ? got.forked : kept.forked };
  if (file) {
    mkdirSync(dirname(file), { recursive: true });
    const writing = `${file}.${process.pid}.tmp`;
    writeFileSync(writing, serialize(made));
    renameSync(writing, file);
  }
  return { rows: made.rows, forked: made.forked, read: got.rows.length };
}
