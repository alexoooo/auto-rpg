/**
 * **The repository a hub works in, as Git has it** (`repository`): the code a measure plays
 * (`codeKey`, `worktreeKey`), what is changed and not committed, a commit of the hub's own, and
 * what a module exports as the code stands.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { closureOf, CODE, importsOf, RUNTIME } from "../scripts/closure.mjs";
import { syntaxOf } from "../scripts/syntax.mjs";

/** Where a run writes: the game's measured data. What else changes while it runs is not its writing. */
export const WRITES = "assets/";

/** Whether `path` is no code a look reads: the hub's record, or a look kept. */
export const notCode = (path) => path === "hub/log.jsonl" || path.startsWith("research/looks/");

/**
 * The repository at `root`, its code being the closure (`closureOf`: the modules, the data and the
 * workers they load) of the scripts a measure runs (`reads`) and what every run plays (`RUNTIME`),
 * so a commit of nothing among them (a document, a test, the hub, a page of the game no look plays)
 * leaves the code where it was, and nothing is measured again. A module of it is read by what it
 * does (`syntaxOf`), so a commit that only rewrites its comments or its layout leaves it where it
 * was too: a merge of comments rewritten across every layer threw away three tasks' measures.
 */
export function repository(root, reads) {
  const gitRaw = (args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 }), git = (args) => gitRaw(args).trim();
  /** The paths `git status` lists, given its `args`. Untrimmed: a status line begins with its two columns, the first a space where nothing is staged. */
  const status = (...args) => gitRaw(["status", "--porcelain", "-z", ...args]).split("\0").filter((line) => /^.. /.test(line)).map((line) => line.slice(3));
  /** The blobs of the tree at `rev`, by path. */
  const blobsOf = (rev) => new Map(git(["ls-tree", "-r", "-z", rev]).split("\0").filter(Boolean)
    .map((line) => { const [meta, path] = line.split("\t"); return [path, meta.split(" ")[2]]; }));
  /** Each blob's text read from Git, kept: a tree's modules read in one call where it has some not read. */
  const texts = new Map(), readings = new Map(), played = new Map();
  const readBlobs = (blobs) => {
    const missing = [...new Set([...blobs].filter(([path, blob]) => CODE.test(path) && !texts.has(blob)).map(([, blob]) => blob))];
    if (!missing.length) return;
    const out = execFileSync("git", ["cat-file", "--batch"], { cwd: root, input: missing.join("\n") + "\n", maxBuffer: 1 << 30 });
    for (let at = 0; at < out.length;) {
      const end = out.indexOf(10, at), [blob, , size] = out.subarray(at, end).toString().split(" ");
      texts.set(blob, out.subarray(end + 1, end + 1 + Number(size)).toString("utf8"));
      at = end + 1 + Number(size) + 1;
    }
  };
  /** The files of `blobs` a measure reads, in order, each with what it plays: a module's syntax (`syntaxOf`) hashed, any other file's blob. */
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
    const playedOf = (path) => {
      const blob = blobs.get(path), key = `${path} ${blob}`;
      if (!CODE.test(path) || !read.has(path)) return blob;
      if (!played.has(key)) played.set(key, createHash("sha1").update(syntaxOf(path, texts.get(blob))).digest("hex"));
      return played.get(key);
    };
    return [...blobs.keys()].filter((path) => read.has(path) || RUNTIME(path)).sort().map((path) => [path, playedOf(path)]);
  };
  /** A hash of the files of `blobs` a measure reads (`codeOf`). */
  const keyOf = (blobs) => createHash("sha1").update(codeOf(blobs).map(([path, plays]) => `${path} ${plays}`).join("\n")).digest("hex").slice(0, 12);
  const keys = new Map(), exportedAt = new Map();
  /** The code at `rev` (`keyOf`), worked out once a tree. */
  const codeKey = (rev = "HEAD") => {
    const tree = git(["rev-parse", `${rev}^{tree}`]);
    if (!keys.has(tree)) keys.set(tree, keyOf(blobsOf(rev)));
    return keys.get(tree);
  };
  /** Every file changed or new in the working tree. */
  const changed = () => status("--untracked-files=all");
  /** Every tracked file changed and not committed, the hub's record and the looks kept aside (`notCode`). */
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
  return {
    git, codeKey, changed, dirty,
    head: () => git(["rev-parse", "HEAD"]),
    /** The other worktrees of this repository, each by its path. */
    worktrees: () => git(["worktree", "list", "--porcelain"]).split("\n").filter((line) => line.startsWith("worktree "))
      .map((line) => resolve(line.slice(9))).filter((one) => one !== resolve(root)),
    /** The files of the code that differ between `from` and `to`: those a measure reads at either (`codeOf`) that do not play the same at both. */
    moved: (from, to) => {
      const before = new Map(codeOf(blobsOf(from))), after = new Map(codeOf(blobsOf(to)));
      return [...new Set([...before.keys(), ...after.keys()])].filter((path) => before.get(path) !== after.get(path)).sort();
    },
    /** The code as the working tree stands, what is not committed among it: the key it has once committed whole. */
    worktreeKey: () => keyOf(worktreeBlobs()),
    /**
     * The files changed and not committed that a measure reads (`codeOf`), committed or as they
     * stand, and that do not play as committed: a hub file or a test edited beside a measure is
     * none, where every tracked file was one and a hub edit threw away two fight readings at their
     * end; and so is a comment edited.
     */
    uncommitted: () => {
      const files = dirty();
      if (!files.length) return files;
      const was = new Map(codeOf(blobsOf("HEAD"))), now = new Map(codeOf(worktreeBlobs()));
      return files.filter((path) => (was.has(path) || now.has(path)) && was.get(path) !== now.get(path));
    },
    /** What a run wrote: each file under `WRITES` changed or new. */
    written: () => status("--untracked-files=all", "--", WRITES),
    /** Put back what a run wrote under `WRITES`. */
    unwrite: () => { git(["checkout", "HEAD", "--", WRITES]); git(["clean", "-fdq", "--", WRITES]); },
    isAncestor: (rev, of) => { try { execFileSync("git", ["merge-base", "--is-ancestor", rev, of], { cwd: root }); return true; } catch { return false; } },
    /** Commit `files` with `message`: its hash. */
    commit: (files, message) => { git(["add", "--", ...files]); git(["commit", "-q", "-m", message]); return git(["rev-parse", "HEAD"]); },
    /**
     * What `module` exports as `name` as the code `code` stands, its functions left out, read by a
     * child Node once a code: a search or a bank added as a change is seen without the hub started again.
     */
    exported: (module, name, code = codeKey()) => {
      const key = `${code} ${module} ${name}`;
      if (!exportedAt.has(key)) exportedAt.set(key, JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e",
        `const m = await import(${JSON.stringify(`./${module}`)}); process.stdout.write(JSON.stringify(m[${JSON.stringify(name)}]));`], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 })));
      return exportedAt.get(key);
    },
  };
}
