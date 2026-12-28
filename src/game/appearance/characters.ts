export type CharacterId = "man" | "woman";
export type WeaponId = "empty" | "sword" | "shield" | "sword-shield" | "bow";
export type PoseId = "inspection" | "loop";
export interface Loadout {
  boots: boolean;
  armour: boolean;
  weapon: WeaponId
}

/** The Character Lab's characters. */
export const CHARACTERS = {
  man: {
    name: "The Warrior",
    defaults: { boots: true, armour: true, weapon: "sword-shield" },
  },
  woman: {
    name: "The Rogue",
    defaults: { boots: true, armour: false, weapon: "bow" },
  },
} as const;

/**
 * What the Character Lab's artwork is posed with: the mesh group in each hand (a mesh is named `<group>__<part>`). These are the
 * art's own clips, a bow and a strapped shield among them, and no list of what a fighter can hold (`CARRIED`).
 */
export const WEAPONS: Readonly<Record<WeaponId, { readonly name: string; readonly right?: string; readonly left?: string }>> = {
  empty: { name: "Empty hands" },
  sword: { name: "Sword", right: "sword" },
  shield: { name: "Shield", left: "shield" },
  "sword-shield": { name: "Sword & shield", right: "sword", left: "shield" },
  bow: { name: "Bow · two hands", left: "bow" },
};

/** The mesh groups `weapon` shows. */
export const shownGroups = (weapon: WeaponId): readonly string[] =>
  [WEAPONS[weapon].right, WEAPONS[weapon].left].filter((group) => group !== undefined);

/** Whether the mesh `name` is shown with `kit`. The shield's forearm strap has a cut for a bare sleeve and one
 * for a bracer. */
export function visiblePart(name: string, kit: Loadout): boolean {
  const shown = shownGroups(kit.weapon);
  if (name.startsWith("shield__forearm_strap_")) {
    return shown.includes("shield") && name.endsWith(kit.armour ? "_armour" : "_cloth");
  }
  const group = name.split("__")[0];
  switch (group) {
    case "base": return true;
    case "bare": return !kit.boots;
    case "boots": return kit.boots;
    case "armour": return kit.armour;
    default: return shown.includes(group);
  }
}

/** The hand whose grip the page inspects with `weapon`: the one that holds it, and the sword's when both are full. */
export const gripHand = (weapon: WeaponId): "l" | "r" => WEAPONS[weapon].left && !WEAPONS[weapon].right ? "l" : "r";

export const clipFor = (pose: PoseId, kit: Loadout): string => `${pose}-${kit.weapon}`;
