/**
 * **A fighter's AI as one file**: today's code and trained data, with the fighter's Mind and skills, in one script the game runs as
 * that AI for good (`src/minds/package/format.ts`). It is written to `.cache/packages/`, named by its bytes.
 *
 *   node scripts/pack-ai.mjs --character warrior [--mind <preset>] [--loadout left,right] [--name "..."] [--to <folder>]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { build } from "vite";
import { encodeExact } from "../src/app/apart/codec.ts";
import { MINDS, treeObeys } from "../src/app/catalog.ts";
import { PACKAGE_ENDING, packageFile, packageName } from "../src/app/package/files.ts";
import { handsOf } from "../src/app/package/program.ts";
import { applicationContext } from "../src/app/context.ts";
import { readLoadout } from "../src/core/bodies/items/carried.ts";
import { characterNamed, readCharacter } from "../src/core/bodies/models.ts";
import { isRefused } from "../src/core/refusal.ts";
import { fighterBody, fighterModel, plainFighter } from "../src/game/fighter.ts";
import { described } from "../src/minds/package/described.ts";
import { FORMAT } from "../src/minds/package/format.ts";
import { commitOf, uncommittedInputs } from "./build-identity.mjs";
import { dataInCode } from "./data-assets.mjs";
import { readData } from "./data-file.mjs";

/** What the file's script is made of. */
const PROGRAM = new URL("../src/app/package/program.ts", import.meta.url);

/** What names a data file loaded when a Mind asks for it (`dataAsset`, `src/core/data/asset.ts`). */
const LOADED = /dataAsset\(new URL\("([^"]+)", import\.meta\.url\)\)/g;

/**
 * **The plugin writing each data file into the code** in place of the call that loads it: a script has no address of its own to find a
 * file from. JSON that would not read back to the bit is refused.
 * @returns {import("vite").Plugin}
 */
const loadedInCode = () => ({ name: "loaded-in-code", enforce: "pre",
  transform: (code, id) => code.includes("dataAsset(new URL(") ? code.replace(LOADED, (_named, path) => {
    const value = readData(fileURLToPath(new URL(path, pathToFileURL(id.split("?")[0]))));
    const text = JSON.stringify(value);
    if (!isDeepStrictEqual(JSON.parse(text), value)) throw new Error(`${path} holds a value JSON cannot write`);
    return `Promise.resolve(${text})`;
  }) : null,
});

/** The program's code (`src/app/package/program.ts`) as one script that sets `AI`, with nothing left outside it. */
async function bundled() {
  const [{ output }] = await build({
    configFile: false, logLevel: "error", publicDir: false, plugins: [loadedInCode(), dataInCode()],
    build: { write: false, target: "es2022", lib: { entry: fileURLToPath(PROGRAM), formats: ["iife"], name: "AI" } },
  });
  const [script, ...others] = output;
  if (others.length > 0) throw new Error(`the AI's code left ${others.map(({ fileName }) => fileName).join(", ")} outside its file`);
  return script.code;
}

/** **The AI of `fighter` (`Fighter`) as a file**, called `name`: its name by its bytes, its text and what it says it is. */
export async function packAI(fighter, name) {
  const made = fighterBody(fighter);
  if (isRefused(made)) throw new Error(made.refused);
  const { loadout, mind } = fighter, { spec } = made, model = fighterModel(fighter);
  const about = {
    format: FORMAT, name: name.replace(/\s+/g, " ").trim(), made: new Date().toISOString().slice(0, 10),
    commit: commitOf() ?? "unversioned", changed: uncommittedInputs().length > 0, obeys: treeObeys(mind), bodies: [{ model, loadout }],
  };
  const packed = encodeExact({ model, loadout, mind, skills: spec.skills, body: described(spec) });
  const text = packageFile(about, `"use strict";\n${await bundled()}\nreturn AI.program(${JSON.stringify(packed)});\n`);
  return { file: packageName(text), text, about };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { values: asked } = parseArgs({ options: {
    character: { type: "string" }, mind: { type: "string" }, loadout: { type: "string" }, name: { type: "string" }, to: { type: "string" },
  } });
  const character = readCharacter(asked.character);
  if (!character) throw new Error(`--character takes a character's name, not ${asked.character}`);
  const loadout = asked.loadout === undefined ? undefined : readLoadout(asked.loadout);
  if (asked.loadout !== undefined && !loadout) throw new Error(`--loadout takes what each hand holds, left,right, not ${asked.loadout}`);
  if (asked.mind !== undefined && !Object.hasOwn(MINDS, asked.mind)) throw new Error(`no Mind called ${asked.mind}`);
  const own = plainFighter(applicationContext("pack"), character, loadout);
  const fighter = asked.mind === undefined ? own : { ...own, mind: MINDS[asked.mind].config };
  const name = asked.name ?? `${characterNamed(character).label} with ${handsOf(fighter.loadout)}`;
  const { file, text, about } = await packAI(fighter, name);
  const folder = asked.to === undefined ? fileURLToPath(new URL("../.cache/packages/", import.meta.url)) : resolve(asked.to);
  mkdirSync(folder, { recursive: true });
  const path = resolve(folder, `${file}${PACKAGE_ENDING}`);
  writeFileSync(path, text);
  console.log(`${about.name}: ${(text.length / 1e6).toFixed(2)} MB\n${path}`);
}
