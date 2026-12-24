/**
 * **The repository a hub works in, as Git has it** (`repository`): the code a measure reads
 * (`codeKey`, `worktreeKey`), what is changed and not committed, a commit of the hub's own, and
 * what a module exports as the code stands.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { closureOf, CODE, importsOf, RUNTIME } from "../scripts/closure.mjs";
import { ofVersions } from "./versions.mjs";

/** Where a run writes: the game's measured data. What else changes while it runs is not its writing. */
export const WRITES = "assets/";

/** What whoever asked for a tree the hub does not play does instead (`treeRefusal`). */
const ON_MAIN = "a tree plays a commit of main's, unchanged: commit the change on main as a setting with its default unmoved and probe it with set";

/** Whether `path` is no code a look reads: the frontier the hub keeps for the game, or a look kept. */
export const notCode = (path) => path === "hub/frontier.json" || path.startsWith("research/looks/");

/** The exit of a child Windows could not start (`STATUS_DLL_INIT_FAILED`): it ran nothing of its own. */
const NOT_STARTED = 0xC0000142;

/**
 * That the child `command args` whose run threw `error` never started (no process made, or
 * `NOT_STARTED`), as an error saying so in words, "git <args> failed to start: <why>"; null where
 * it ran and failed, its error its own. Windows refused to start `git rev-parse HEAD^{tree}`
 * (exit 3221225794), and the error named a command that failed, read as Git's answer.
 */
export const unstarted = (command, args, error) => error.pid !== 0 && error.status !== NOT_STARTED ? null
  : new Error(`${command} ${args.join(" ")} failed to start: ${error.status === NOT_STARTED ? `exit ${NOT_STARTED}, Windows could not start it` : error.code ?? error.message}`);

/** What `run` returns, the child `command args` run to its end; one that never started throws that in words (`unstarted`). */
function started(command, args, run) {
  try { return run(); } catch (error) { throw unstarted(command, args, error) ?? error; }
}

/**
 * The repository at `root`, its code being the closure (`closureOf`: the modules, the data and the
 * workers they load) of the scripts a measure runs (`reads`) and what every run plays (`RUNTIME`),
 * so a commit of nothing among them (a document, a test, the hub, a page of the game no look plays)
 * or of a data version alone (`ofVersions`) leaves the code where it was, and nothing is measured again.
 */
export function repository(root, reads) {
  const gitRaw = (args) => started("git", args, () => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 })), git = (args) => gitRaw(args).trim();
  /** The paths `git status` lists, given its `args`. Untrimmed: a status line begins with its two columns, the first a space where nothing is staged. */
  const status = (...args) => gitRaw(["status", "--porcelain", "-z", ...args]).split("\0").filter((line) => /^.. /.test(line)).map((line) => line.slice(3));
  /** The blobs of the tree at `rev`, by path. */
  const blobsOf = (rev) => new Map(git(["ls-tree", "-r", "-z", rev]).split("\0").filter(Boolean)
    .map((line) => { const [meta, path] = line.split("\t"); return [path, meta.split(" ")[2]]; }));
  /** Each blob's text read from Git, kept: a tree's modules read in one call where it has some not read. */
  const texts = new Map(), readings = new Map();
  const readBlobs = (blobs) => {
    const missing = [...new Set([...blobs].filter(([path, blob]) => CODE.test(path) && !texts.has(blob)).map(([, blob]) => blob))];
    if (!missing.length) return;
    const out = started("git", ["cat-file", "--batch"], () => execFileSync("git", ["cat-file", "--batch"], { cwd: root, input: missing.join("\n") + "\n", maxBuffer: 1 << 30 }));
    for (let at = 0; at < out.length;) {
      const end = out.indexOf(10, at), [blob, , size] = out.subarray(at, end).toString().split(" ");
      texts.set(blob, out.subarray(end + 1, end + 1 + Number(size)).toString("utf8"));
      at = end + 1 + Number(size) + 1;
    }
  };
  /** The files of `blobs` a measure reads, in order, each with its blob. */
  const codeOf = (blobs) => {
    readBlobs(blobs);
    const readOf = (path) => {
      const blob = blobs.get(path);
      if (blob === undefined) return null;
      if (!CODE.test(path)) return {};
      const key = `${path} ${blob}`;
      if (!readings.has(key)) readings.set(key, importsOf(path, texts.get(blob)));
      return readings.get(key);
    };
    const entries = reads.filter((path) => blobs.has(path)), read = entries.length ? closureOf(entries, readOf) : new Set();
    return [...blobs.keys()].filter((path) => (read.has(path) || RUNTIME(path)) && !ofVersions(path)).sort().map((path) => [path, blobs.get(path)]);
  };
  /** A hash of the files of `blobs` a measure reads (`codeOf`). */
  const keyOf = (blobs) => createHash("sha1").update(codeOf(blobs).map(([path, blob]) => `${path} ${blob}`).join("\n")).digest("hex").slice(0, 12);
  const keys = new Map(), exportedAt = new Map();
  /** The code at `rev` (`keyOf`), worked out once a tree. */
  const codeKey = (rev = "HEAD") => {
    const tree = git(["rev-parse", `${rev}^{tree}`]);
    if (!keys.has(tree)) keys.set(tree, keyOf(blobsOf(rev)));
    return keys.get(tree);
  };
  /** Every file changed or new in the working tree. */
  const changed = () => status("--untracked-files=all");
  /** Every tracked file changed and not committed, the hub's frontier and the looks kept aside (`notCode`). */
  const dirty = () => status("--untracked-files=no").filter((path) => !notCode(path));
  /** The blobs of the working tree, by path: HEAD's with each changed or new file's as it stands. */
  const worktreeBlobs = () => {
    const blobs = blobsOf("HEAD");
    for (const path of changed()) {
      if (!existsSync(join(root, path))) { blobs.delete(path); continue; }
      const blob = git(["hash-object", "--", path]);
      blobs.set(path, blob);
      if (CODE.test(path)) texts.set(blob, readFileSync(join(root, path), "utf8"));
    }
    return blobs;
  };
  const head = () => git(["rev-parse", "HEAD"]);
  /** Whether commit `rev` is `of` or one before it. */
  const isAncestor = (rev, of) => {
    const args = ["merge-base", "--is-ancestor", rev, of];
    try { execFileSync("git", args, { cwd: root }); return true; } catch (error) {
      const never = unstarted("git", args, error);
      if (never) throw never;
      return false;
    }
  };
  return {
    git, codeKey, changed, dirty, head, isAncestor,
    /**
     * **Why the worktree at `path` is not played**, in words that say what to do instead, or null:
     * the hub plays only code committed on main, and beside it the main tree as it stands, which
     * is the look at a change before its commit. So a worktree is played with no tracked file
     * changed (`dirty`: every one, not only those a measure reads) and standing on a commit that is
     * the main checkout's HEAD or one before it. A detached copy with a patch applied was played
     * for a week, and days of work stayed off main. For a drill `traced`, one whose own
     * `hub/moments.mjs` keeps its trace in columns (`traceColumns`): an older one keeps none, or as
     * lines of JSON under a name that says otherwise.
     */
    treeRefusal: (path, traced = false) => {
      const tree = repository(path, []), name = relative(root, path).replaceAll("\\", "/"), changes = tree.dirty();
      if (changes.length) return `${changes.join(", ")} changed and not committed in ${name}: ${ON_MAIN}`;
      const at = tree.head();
      if (!isAncestor(at, "HEAD")) return `${name} stands on ${at.slice(0, 9)}, which is no commit of main's: ${ON_MAIN}`;
      const drills = join(path, "hub/moments.mjs");
      return !traced || existsSync(drills) && readFileSync(drills, "utf8").includes("traceColumns") ? null
        : `${name} stands on ${at.slice(0, 9)}, whose hub/moments.mjs keeps no trace in columns: move it to a newer commit of main's`;
    },
    /** The other worktrees of this repository, each by its path. */
    worktrees: () => git(["worktree", "list", "--porcelain"]).split("\n").filter((line) => line.startsWith("worktree "))
      .map((line) => resolve(line.slice(9))).filter((one) => one !== resolve(root)),
    /** The files of the code that differ between `from` and `to`: those a measure reads at either (`codeOf`) whose blob is not the same at both. */
    moved: (from, to) => {
      const before = new Map(codeOf(blobsOf(from))), after = new Map(codeOf(blobsOf(to)));
      return [...new Set([...before.keys(), ...after.keys()])].filter((path) => before.get(path) !== after.get(path)).sort();
    },
    /** The code as the working tree stands, what is not committed among it: the key it has once committed whole. */
    worktreeKey: () => keyOf(worktreeBlobs()),
    /**
     * The files changed and not committed that a measure reads (`codeOf`), committed or as they
     * stand: a hub file or a test edited beside a measure is none, where every tracked file was one
     * and a hub edit threw away two fight readings at their end.
     */
    uncommitted: () => {
      const files = dirty();
      if (!files.length) return files;
      const read = new Set([...codeOf(blobsOf("HEAD")), ...codeOf(worktreeBlobs())].map(([path]) => path));
      return files.filter((path) => read.has(path));
    },
    /** What a run wrote: each file under `WRITES` changed or new. */
    written: () => status("--untracked-files=all", "--", WRITES),
    /** Put back what a run wrote under `WRITES`. */
    unwrite: () => { git(["checkout", "HEAD", "--", WRITES]); git(["clean", "-fdq", "--", WRITES]); },
    /** Commit `files` with `message`: its hash. */
    commit: (files, message) => { git(["add", "--", ...files]); git(["commit", "-q", "-m", message]); return git(["rev-parse", "HEAD"]); },
    /**
     * What `module` exports as `name` as the code `code` stands, its functions left out, read by a
     * child Node once a code: a search or a bank added as a change is seen without the hub started again.
     */
    exported: (module, name, code = codeKey()) => {
      const key = `${code} ${module} ${name}`;
      const args = ["--input-type=module", "-e", `const m = await import(${JSON.stringify(`./${module}`)}); process.stdout.write(JSON.stringify(m[${JSON.stringify(name)}]));`];
      if (!exportedAt.has(key)) exportedAt.set(key, JSON.parse(started("node", args, () => execFileSync(process.execPath, args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 }))));
      return exportedAt.get(key);
    },
  };
}
