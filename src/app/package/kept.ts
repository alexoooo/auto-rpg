import type { PackageAbout } from "../../minds/package/format.ts";

/** An AI's file as a list shows it, for which nothing is run: its name (`packageName`), and what it says of itself. */
export interface ListedAI extends Pick<PackageAbout, "name" | "made" | "bodies"> {
  readonly file: string;
}

/** **The AIs kept with the game**, for everyone to fight: each one's file is loaded only where it is picked. */
export const KEPT: readonly (ListedAI & { readonly url: URL })[] = Object.freeze([]);
