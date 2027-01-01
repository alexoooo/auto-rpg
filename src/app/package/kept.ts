import type { PackageAbout } from "../../minds/package/format.ts";

/** An AI's file as a list shows it, for which nothing is run: its name (`packageName`), and what it says of itself. */
export interface ListedAI extends Pick<PackageAbout, "name" | "made" | "bodies"> {
  readonly file: string;
}

/**
 * **The AIs kept with the game**, for everyone to fight: each one's file is loaded only where it is picked. The fingerprint fights
 * the first two against each other, so that what no longer runs them is seen.
 */
export const KEPT: readonly (ListedAI & { readonly url: URL })[] = Object.freeze([
  {
    file: "6de6553814c1971c", name: "Empty-handed Warrior", made: "2026-12-31",
    bodies: [{ model: "man", loadout: { left: "empty", right: "empty" } }],
    url: new URL("../../../assets/ai/6de6553814c1971c.ai.txt", import.meta.url),
  },
  {
    file: "dac5731d39b35a4c", name: "Warrior with a sword", made: "2026-12-31",
    bodies: [{ model: "man", loadout: { left: "empty", right: "sword" } }],
    url: new URL("../../../assets/ai/dac5731d39b35a4c.ai.txt", import.meta.url),
  },
  {
    file: "c545c48a938ec8d4", name: "Empty-handed Warrior", made: "2027-01-01",
    bodies: [{ model: "man", loadout: { left: "empty", right: "empty" } }],
    url: new URL("../../../assets/ai/c545c48a938ec8d4.ai.txt", import.meta.url),
  },
  {
    file: "db4c05fa0c7c8490", name: "Warrior with a sword", made: "2027-01-01",
    bodies: [{ model: "man", loadout: { left: "empty", right: "sword" } }],
    url: new URL("../../../assets/ai/db4c05fa0c7c8490.ai.txt", import.meta.url),
  },
]);
