import { FORMAT, type Package, type PackageAbout, type PackageProgram } from "../../minds/package/format.ts";
import { bytesAt } from "../../core/data/asset.ts";
import { sha256Text } from "../../evaluation/sha256.ts";
import { KEPT } from "./kept.ts";
import { storedText } from "./stored.ts";

/**
 * **The files of AIs**, wherever the game runs: where each is kept, and how one is read and run. The game's own (`KEPT`) are with its
 * data. Any other is in `.cache/packages/` in Node, where `scripts/pack-ai.mjs` writes it, and in a page where the player added it
 * (`storedText`).
 */

/** What an AI's file is called after its name (`packageName`). */
export const PACKAGE_ENDING = ".ai.txt";

/** Node's modules, where this runs in Node: none in a page or a worker. */
const node = (globalThis as { readonly process?: { getBuiltinModule?(id: string): unknown } }).process;

/** The name of the AI whose file is `text`: the first 16 digits of the SHA-256 of its bytes. */
export const packageName = (text: string): string => sha256Text(text).slice(0, 16);

/** How an AI's file begins: its first line is a comment, which holds what it says it is (`PackageAbout`). */
const FIRST = "// ";

/** An AI's file: `about` in its first line, then `script`, which returns its answers (`PackageProgram`) or a promise of them. */
export const packageFile = (about: PackageAbout, script: string): string => `${FIRST}${JSON.stringify(about)}\n${script}`;

/** Whether `value` says all that an AI's file has to say of itself. */
function isAbout(value: unknown): value is PackageAbout {
  const about = value as Partial<PackageAbout> | null;
  const isText = (one: unknown): boolean => typeof one === "string";
  return typeof about?.format === "number" && isText(about.name) && /^\d{4}-\d\d-\d\d$/.test(String(about.made))
    && Array.isArray(about.bodies) && about.bodies.every((body: Partial<PackageAbout["bodies"][number]> | null) =>
      isText(body?.model) && isText(body?.loadout?.left) && isText(body?.loadout?.right));
}

/** What the AI's file `text` says it is, of which nothing is run; null where it is no AI's file. */
export function aboutOf(text: string): PackageAbout | null {
  if (!text.startsWith(FIRST)) return null;
  try {
    const about: unknown = JSON.parse(text.slice(FIRST.length, text.indexOf("\n")));
    return isAbout(about) ? about : null;
  } catch { return null; }
}

/** Why a file made for `format`, another than the game's, is not run. */
export const otherFormat = (format: number): string => `it was made for ${format < FORMAT ? "an older" : "a newer"} version of the game`;

/** What stands for the script of a file that is not run, for `refused`. */
const unrun = (refused: string): PackageProgram => ({ check: () => ({ refused }), start() { throw new Error(refused); } });

/** The text of the AI's file called `file`; null where it is not here. */
async function packageText(file: string): Promise<string | null> {
  const kept = KEPT.find((one) => one.file === file);
  if (kept) return new TextDecoder().decode(await bytesAt(kept.url));
  const files = node?.getBuiltinModule?.("node:fs/promises") as { readFile(path: URL, encoding: "utf8"): Promise<string> } | undefined;
  // A browser that keeps nothing has not got it.
  if (!files) return storedText(file).catch(() => null);
  const folder = new URL(/* @vite-ignore */ "../../../.cache/packages/", import.meta.url);
  try { return await files.readFile(new URL(`${file}${PACKAGE_ENDING}`, folder), "utf8"); } catch { return null; }
}

/**
 * **The AI whose file, called `file`, is `text`**: its script is run with the game's own rights. Refused where the bytes are
 * not what the name says, so a name means one AI for good.
 */
export async function runPackage(file: string, text: string): Promise<Package> {
  if (packageName(text) !== file) throw new Error(`the AI's file ${file} holds another: its bytes are not what its name says`);
  const about = aboutOf(text);
  if (!about) throw new Error(`the file ${file} is no AI of this game`);
  if (about.format !== FORMAT) return { about, program: unrun(otherFormat(about.format)) };
  const program = await (new Function(text) as () => PackageProgram | Promise<PackageProgram>)();
  if (typeof program?.check !== "function" || typeof program.start !== "function") {
    throw new Error(`the file ${file} answers no call of an AI`);
  }
  return { about, program };
}

/** An AI's file is not here: neither kept with the game nor added. */
export class NotHere extends Error {}

/** The AI called `file`, read and run (`Catalog.loadData`). */
export async function loadPackage(file: string): Promise<Package> {
  const text = await packageText(file);
  if (text === null) throw new NotHere(`the AI ${file} is not here: add its file`);
  return runPackage(file, text);
}
