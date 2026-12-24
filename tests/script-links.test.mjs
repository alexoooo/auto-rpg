/**
 * **Every static import of a research script or a script names what exists** (`brokenLinks`,
 * `scripts/links.mjs`). On a planted tree the broken links are exactly the missing module and the
 * missing name, a name reached through `export *`, a destructured export and a renamed re-export
 * passing; on this repository there are none. Nor does one read a name above where its block declares it.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { brokenLinks, repositoryLinks } from "../scripts/links.mjs";

/**
 * Prove the research-import scanner follows re-exports and destructured exports and detects both
 * missing modules and missing exported names.
 */
test("broken_links_are_the_missing_module_and_the_missing_name_and_nothing_present", () => {
  const tree = {
    "research/a.mjs": [
      'import { gone, here, deep, picked, renamed } from "../src/m.ts";',
      'import whole from "../src/m.ts";',
      'import { anything } from "./missing.mjs";',
      'import { readFileSync } from "node:fs";',
      'import data from "../assets/d.json" with { type: "json" };',
    ].join("\n"),
    "src/m.ts": 'export const here = 1;\nexport * from "./n.ts";\nexport const { picked } = { picked: 2 };\nexport { here as renamed };\nexport default here;',
    "src/n.ts": "export function deep() {}",
    "assets/d.json": "{}",
  };
  const read = (file) => Object.hasOwn(tree, file) ? tree[file] : null;
  assert.deepEqual(brokenLinks(["research/a.mjs"], read), [
    "research/a.mjs imports gone from src/m.ts, which does not export it",
    "research/a.mjs imports research/missing.mjs, which does not exist",
  ]);
});

/**
 * Catch stale JavaScript research/CLI imports outside the TypeScript compilation before someone
 * starts a run that cannot load.
 */
test("every_research_script_and_script_imports_what_exists", () => {
  const broken = repositoryLinks();
  assert.deepEqual(broken, [], `${broken.length} broken imports:\n${broken.join("\n")}`);
});

/**
 * A second `const from` low in a function hid the argument read at its top, so every drill of kept
 * moments failed while all the tests passed (2026-12-24): nothing here plays one. The compiler names
 * such a read (TS2448) without playing anything; its other complaints of untyped scripts are not asked for.
 */
test("no_script_reads_a_name_above_its_declaration", () => {
  const scripts = ["hub", "research", "scripts"].flatMap((dir) =>
    readdirSync(dir, { recursive: true }).filter((file) => file.endsWith(".mjs")).map((file) => `${dir}/${file.replaceAll("\\", "/")}`));
  const { stdout, error } = spawnSync(process.execPath, ["node_modules/typescript/bin/tsc", "--ignoreConfig", "--allowJs", "--checkJs",
    "--noEmit", "--noResolve", "--lib", "esnext", "--types", "", "--target", "esnext", "--module", "esnext", "--moduleResolution", "bundler",
    ...scripts], { encoding: "utf8", maxBuffer: 2 ** 26 });
  assert.ifError(error);
  assert.match(stdout, /error TS7006/, "the compiler read the scripts: an untyped argument is in every one");
  assert.deepEqual(stdout.split("\n").filter((line) => line.includes("TS2448")), []);
});
