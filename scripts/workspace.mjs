/**
 * **What the working copy may hold** beside its tracked files, and what is left over.
 *
 * - Disposable work (probes, logs, before-readings, screenshots) goes in `.tmp/<task>/`, a worktree
 *   in `.tmp/worktrees/<name>/`. `npm run clean` (`scripts/clean.mjs`) deletes what is a day old.
 * - What is kept outside Git (dependencies, builds, toolchains, research runs, editor state) is
 *   named in the repository's `.gitignore`, a folder that holds nothing else (`.cache/`, `.tools/`)
 *   by one entry for all of it. Claude Code keeps its own state under
 *   `.claude/`, ignored through `.git/info/exclude`.
 * - An untracked file inside a folder Git tracks (`src/`, `tests/`, ...) is work in progress; one
 *   anywhere else is a stray.
 * - A crash dump (`*.stackdump`, left by a Git Bash that died) is ignored so that none is
 *   committed, and is garbage wherever it lies.
 * - A folder of `research/runs/` keeps only what a later run reads (a selected model with its
 *   normalisation and configuration, rows a comparison reuses), within `RUN_BUDGET`, beside a
 *   `README.md` naming each entry it holds; nothing lies loose in `research/runs/`. A run writes its
 *   output to `.tmp/<task>/` and moves there only what it keeps.
 * - A path `.gitignore` keeps outside Git is never tracked: a file added past its rule
 *   (`git add -f`) is in Git and ignored at once, and each says the other is wrong.
 *
 * `strays()` names every path these rules do not allow; `npm run clean` lists them.
 */
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The working copy's root. */
export const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** Where disposable work goes, and where in it the worktrees go. */
export const TMP = ".tmp", WORKTREES = ".tmp/worktrees";

/** The `.gitignore` patterns whose paths are garbage, not kept: `npm run clean` deletes them. */
export const GARBAGE = Object.freeze(["*.stackdump"]);

/** Where kept research runs go, and what each of its folders may hold. */
export const RUNS = "research/runs", RUN_BUDGET = Object.freeze({ files: 1000, bytes: 1 << 30 });

/** What only Claude Code's own ignore rules may keep. */
const AGENT_STATE = ".claude/";

const git = (root, args, input) => execFileSync("git", args, { cwd: root, encoding: "utf8", input, maxBuffer: 64 << 20 });
const fields = (output) => output.split("\0").filter((field) => field !== "");

/**
 * The rule that ignores each of `paths` (a folder's ending in a slash), in order: the file it is in
 * and its pattern, or null where none does.
 */
function rules(root, paths) {
  if (!paths.length) return [];
  let output;
  // Every path answers with four fields, empty where no rule matches: the rule's file, its line, its
  // pattern, the path. The command exits 1 when no path is ignored, which is an answer too.
  try { output = git(root, ["check-ignore", "-v", "-n", "-z", "--stdin"], paths.join("\0") + "\0"); }
  catch (error) { if (error.status !== 1) throw error; output = error.stdout; }
  const answer = output.split("\0");
  return paths.map((_, k) => answer[4 * k] ? { source: answer[4 * k], pattern: answer[4 * k + 2] } : null);
}

/** Why `rule` does not keep its path, or null where it does. */
function unkept(rule) {
  if (rule === null) return "untracked outside the tracked folders";
  if (rule.source !== ".gitignore") return `hidden by ${rule.source}, not kept by .gitignore`;
  return GARBAGE.includes(rule.pattern) ? "garbage" : null;
}

/**
 * Every path under `root` that the rules above do not allow, each with why: an untracked one
 * outside the tracked folders, an ignored one that the repository's `.gitignore` does not keep,
 * garbage, or one in Git's index that an ignore rule covers. A folder all of whose contents are such is named once; an untracked
 * folder that holds something kept is named by what else it holds.
 */
export function strays(root = ROOT) {
  const tracked = new Set(fields(git(root, ["ls-tree", "-d", "--name-only", "-z", "HEAD"])));
  const entries = fields(git(root, ["status", "--porcelain=v1", "-z", "--ignored=traditional", "--untracked-files=normal"]))
    .filter((entry) => entry.startsWith("?? ") || entry.startsWith("!! "))
    .map((entry) => ({ ignored: entry.startsWith("!!"), path: entry.slice(3) }))
    .filter(({ path }) => !path.startsWith(AGENT_STATE));
  const found = [];
  const held = (folder) => readdirSync(join(root, folder), { withFileTypes: true }).map((entry) => folder + entry.name + (entry.isDirectory() ? "/" : ""));
  const judge = (paths) => rules(root, paths).forEach((rule, k) => {
    const why = unkept(rule);
    if (why) found.push({ path: paths[k], why });
  });
  // A folder Git reports ignored may be so only because all it holds is: such a folder is judged by what it holds.
  const judgeIgnored = (paths) => rules(root, paths).forEach((rule, k) => {
    if (rule === null && paths[k].endsWith("/")) judgeIgnored(held(paths[k]));
    else { const why = unkept(rule); if (why) found.push({ path: paths[k], why }); }
  });
  judgeIgnored(entries.filter((entry) => entry.ignored).map((entry) => entry.path));
  for (const { path } of entries.filter((entry) => !entry.ignored)) {
    const slash = path.indexOf("/");
    if (slash > 0 && slash < path.length - 1 && tracked.has(path.slice(0, slash))) continue;
    if (!path.endsWith("/")) { found.push({ path, why: unkept(null) }); continue; }
    const holds = held(path);
    if (rules(root, holds).some((rule) => rule !== null && unkept(rule) === null)) judge(holds);
    else found.push({ path, why: unkept(null) });
  }
  found.push(...unkeptRuns(root));
  for (const path of fields(git(root, ["ls-files", "-c", "-i", "--exclude-standard", "-z"])))
    found.push({ path, why: "tracked, and ignored by a rule: untrack it (git rm --cached) where it is kept outside Git, or keep it in a folder Git tracks" });
  return found.sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * What `research/runs/` holds against its rules, each with why: a file loose in it; a folder with
 * no `README.md`, or an entry of a folder its `README.md` does not name; a folder over `RUN_BUDGET`.
 */
function unkeptRuns(root) {
  const runs = join(root, RUNS);
  if (!existsSync(runs)) return [];
  return readdirSync(runs, { withFileTypes: true }).flatMap((entry) => {
    const path = `${RUNS}/${entry.name}`, folder = join(runs, entry.name);
    if (!entry.isDirectory()) return [{ path, why: `loose in ${RUNS}/: a run's kept files go in its folder, named by its README.md` }];
    const found = [], readme = join(folder, "README.md");
    if (!existsSync(readme)) found.push({ path: `${path}/`, why: "no README.md naming what a later run reads from it" });
    else {
      const named = readFileSync(readme, "utf8");
      for (const name of readdirSync(folder)) if (name !== "README.md" && !named.includes(name)) found.push({ path: `${path}/${name}`, why: "not named by its folder's README.md" });
    }
    const sum = tally(folder);
    if (sum.files > RUN_BUDGET.files || sum.bytes > RUN_BUDGET.bytes) found.push({ path: `${path}/`, why: `${sum.files} files, ${(sum.bytes / 2 ** 20).toFixed(0)} MB, over the research run budget `
      + `(${RUN_BUDGET.files} files, ${RUN_BUDGET.bytes / 2 ** 20} MB): keep only what a later run reads` });
    return found;
  });
}

/** The files under `folder` and their bytes, links not followed. */
function tally(folder, sum = { files: 0, bytes: 0 }) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) tally(path, sum);
    else { sum.files++; sum.bytes += lstatSync(path).size; }
  }
  return sum;
}
