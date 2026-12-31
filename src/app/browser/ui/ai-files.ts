import { loadoutKey, type Loadout } from "../../../core/bodies/items/carried.ts";
import type { BodyModel } from "../../../core/bodies/models.ts";
import type { Refused } from "../../../core/refusal.ts";
import { PACKAGE } from "../../../minds/package/controller.ts";
import { FORMAT } from "../../../minds/package/format.ts";
import { aboutOf, otherFormat, packageName, runPackage } from "../../package/files.ts";
import { loadPackages } from "../../package/named.ts";
import { KEPT, type ListedAI } from "../../package/kept.ts";
import { storeAI, storedAIs } from "../../package/stored.ts";
import { buttonInput } from "./inputs.ts";

/** The AIs from files a player may pick: the game's own (`KEPT`), then those the player has added. */
let listed: readonly ListedAI[] = KEPT;

/** Hears `change` once an AI is added and loaded, so that every setup shown lists it, and plays it where a link named it. */
export const aiFiles = new EventTarget();

/** Lists the AIs the player has added, before a setup is shown; none where the browser keeps nothing. */
export async function listAIs(): Promise<void> {
  try {
    const added = await storedAIs();
    listed = [...KEPT, ...added.filter(({ file }) => KEPT.every((one) => one.file !== file))];
  } catch (error) { console.warn("the AIs a player added are not read:", error); }
}

/** An AI's name and the month it was made. */
const monthly = ({ name, made }: ListedAI): string =>
  `${name}, ${new Date(`${made}T00:00`).toLocaleDateString(undefined, { year: "numeric", month: "long" })}`;

/** What a list calls the AI `file`: its name and month, with its file's first digits where another has the same. */
export function aiName(file: string): string {
  const one = listed.find((ai) => ai.file === file);
  if (!one) return `AI ${file}`;
  const name = monthly(one);
  return listed.some((ai) => ai !== one && monthly(ai) === name) ? `${name} (${file.slice(0, 4)})` : name;
}

/** The AIs made for a body of `model` holding `loadout`, each by its file. */
export const aisFor = (model: BodyModel, loadout: Loadout): readonly string[] => listed
  .filter(({ bodies }) => bodies.some((body) => body.model === model && loadoutKey(body.loadout) === loadoutKey(loadout)))
  .map(({ file }) => file);

/** Asks within `holder` whether the AI `name` may run in this browser. */
function trusted(holder: HTMLElement, name: string): Promise<boolean> {
  const dialog = document.createElement("dialog");
  const title = document.createElement("strong");
  const words = document.createElement("p");
  const actions = document.createElement("div");
  dialog.className = "ai-trust";
  title.textContent = name;
  words.textContent = "This AI can run code in your browser. Only add it if you trust where it came from.";
  actions.append(buttonInput("Cancel", () => dialog.close()), buttonInput("Add AI", () => dialog.close("add")));
  dialog.append(title, words, actions);
  holder.append(dialog);
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(dialog.returnValue === "add");
    });
  });
}

/**
 * **Adds the AI in `chosen`**, a file the player picked, and gives its name. The player is asked within `holder` before anything in
 * it is run; null where they say no, and refused where it is no AI this game can run.
 */
export async function addAI(chosen: File, holder: HTMLElement): Promise<string | Refused | null> {
  const text = await chosen.text();
  const about = aboutOf(text);
  if (!about) return { refused: `there is no AI in ${chosen.name}` };
  const file = packageName(text);
  if (listed.some((ai) => ai.file === file)) return file;
  if (about.format !== FORMAT) return { refused: otherFormat(about.format) };
  if (!await trusted(holder, about.name)) return null;
  try { await runPackage(file, text); } catch (error) {
    return { refused: `${about.name} does not run: ${error instanceof Error ? error.message : String(error)}` };
  }
  await storeAI(file, about, text);
  await loadPackages({ kind: PACKAGE, file });
  listed = [...listed, { ...about, file }];
  aiFiles.dispatchEvent(new Event("change"));
  return file;
}
