import type { PackageProgram } from "../../minds/package/format.ts";
import { sha256Text } from "../../evaluation/sha256.ts";

/**
 * **The files of AIs**, wherever the game runs: where each is kept, and how one is read and run. In Node they are in
 * `.cache/packages/`, where `scripts/pack-ai.mjs` writes them.
 */

/** What an AI's file is called after its name (`packageName`). */
export const PACKAGE_ENDING = ".ai.txt";

/** Node's modules, where this runs in Node: none in a page or a worker. */
const node = (globalThis as { readonly process?: { getBuiltinModule?(id: string): unknown } }).process;

/** The name of the AI whose file is `text`: the first 16 digits of the SHA-256 of its bytes. */
export const packageName = (text: string): string => sha256Text(text).slice(0, 16);

/** The text of the AI's file called `file`; null where it is not here. */
export async function packageText(file: string): Promise<string | null> {
  const files = node?.getBuiltinModule?.("node:fs/promises") as { readFile(path: URL, encoding: "utf8"): Promise<string> } | undefined;
  if (!files) return null;
  const folder = new URL(/* @vite-ignore */ "../../../.cache/packages/", import.meta.url);
  try { return await files.readFile(new URL(`${file}${PACKAGE_ENDING}`, folder), "utf8"); } catch { return null; }
}

/**
 * **The AI whose file, called `file`, is `text`**: the text is one script that returns it, run with the game's own rights. Refused
 * where the bytes are not what the name says, so a name means one AI for good.
 */
export async function runPackage(file: string, text: string): Promise<PackageProgram> {
  if (packageName(text) !== file) throw new Error(`the AI's file ${file} holds another: its bytes are not what its name says`);
  const program = await (new Function(text) as () => PackageProgram | Promise<PackageProgram>)();
  if (typeof program?.about?.format !== "number") throw new Error(`the file ${file} is no AI of this game`);
  return program;
}

/** The AI called `file`, read and run (`Catalog.loadData`). */
export async function loadPackage(file: string): Promise<PackageProgram> {
  const text = await packageText(file);
  if (text === null) throw new Error(`the AI ${file} is not here: add its file`);
  return runPackage(file, text);
}
