import { PACKAGE, packageKey, packageOf } from "../../minds/package/controller.ts";
import { GAME } from "../catalog.ts";
import { NotHere } from "./files.ts";

/** The files of every AI `value` names, however deep: plain data, and text that is JSON, as an address keeps a Mind. */
function filesNamed(value: unknown, found: Set<string> = new Set()): Set<string> {
  if (typeof value === "string" && value.startsWith("{")) {
    let read: unknown = null;
    try { read = JSON.parse(value); } catch { /* Text that is no JSON names nothing. */ }
    return filesNamed(read, found);
  }
  if (value === null || typeof value !== "object" || ArrayBuffer.isView(value)) return found;
  const { kind, file } = value as { readonly kind?: unknown; readonly file?: unknown };
  if (kind === PACKAGE && typeof file === "string" && file !== "") found.add(file);
  for (const one of Object.values(value)) filesNamed(one, found);
  return found;
}

/**
 * **Loads the file of every AI `named` names**: an address's values, a recipe or a job. It is called before any of them is judged,
 * since only an AI's file can say whether a body suits it. One that is not here is passed over, and refused in words where its
 * Mind is asked for (`packageCheck`).
 */
export async function loadPackages(named: unknown): Promise<void> {
  await Promise.all([...filesNamed(named)].map(async (file) => {
    if (packageOf(file)) return;
    try { await GAME.loadData([packageKey(file)]); } catch (error) {
      if (!(error instanceof NotHere)) throw error;
    }
  }));
}
