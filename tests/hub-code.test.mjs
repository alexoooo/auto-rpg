import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { repository } from "../hub/code.mjs";

// The merge of 2026-12-11 brought in commits that rewrote the comments of every layer and changed nothing the game computes
// (d661a802f, e06041f7c), and the hub marked each of the three locomotion tasks' changes "not judged, the code moved past it":
// a measure was keyed by each file's blob, so a comment moved it. No drill or fight shows the hub's key; here a module the
// measure plays is committed with its comments and layout rewritten, then with what it does changed.
test("a commit that rewrites only a played module's comments and layout leaves the code a measure plays where it was", () => {
  const root = mkdtempSync(join(tmpdir(), "hub-code-"));
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  const commit = (path, text) => { writeFileSync(join(root, path), text); git("add", "-A"); git("commit", "-qm", path); return git("rev-parse", "HEAD"); };
  try {
    git("init", "-q");
    git("config", "user.email", "test@hub.invalid"); git("config", "user.name", "test"); git("config", "commit.gpgsign", "false");
    mkdirSync(join(root, "research")); mkdirSync(join(root, "src"));
    writeFileSync(join(root, "research/look.mjs"), 'import { step } from "../src/played.ts";\nexport const look = step;\n');
    const start = commit("src/played.ts", "/** A step. */\nexport const step = (x: number): number => x + 0.5;\n");
    const repo = repository(root, ["research/look.mjs"]), code = repo.codeKey();

    const reworded = commit("src/played.ts", "/**\n * A step, said otherwise.\n */\nexport const step = (x: number): number =>\n  x + 0.50; // its half\n");
    assert.deepEqual({ code: repo.codeKey(), moved: repo.moved(start, reworded) }, { code, moved: [] });

    // A comment edited and not committed is none of the code a measure plays either: one would refuse the measure.
    writeFileSync(join(root, "src/played.ts"), "// a note\n/** A step. */\nexport const step = (x: number): number => x + 0.5;\n");
    assert.deepEqual({ uncommitted: repo.uncommitted(), worktree: repo.worktreeKey() }, { uncommitted: [], worktree: code });

    const changed = commit("src/played.ts", "/** A step. */\nexport const step = (x: number): number => x + 0.25;\n");
    assert.notEqual(repo.codeKey(), code);
    assert.deepEqual(repo.moved(reworded, changed), ["src/played.ts"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
