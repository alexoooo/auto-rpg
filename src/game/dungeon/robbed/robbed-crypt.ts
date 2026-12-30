import { isRefused, type Refused } from "../../../core/refusal.ts";
import { pickOf, type Pick } from "../draws.ts";
import { LEVEL } from "../level.ts";
import type { Areas } from "./areas.ts";
import { blocks } from "./blocks.ts";
import { cut } from "./cut.ts";
import { dug } from "./dug.ts";
import { columnsOf, groundOf, shellOf, sound, type Shell } from "./shell.ts";
import { Furnisher, kindsOf } from "./furnish.ts";
import { postsIn } from "./posts.ts";
import { dressCryptMap, type CryptRoomPlan } from "../crypt-plan.ts";
import type { DungeonBattle, DungeonMap } from "../map.ts";
import { deepFreeze } from "../../../core/state.ts";
import { EMPTY_LOADOUT } from "../../../core/bodies/items/carried.ts";
import { mulberry32 } from "../../../core/math/rng.ts";

/** One style of layout: the areas of a building from a stream of draws. */
export type Layout = (pick: Pick) => Areas;

export const LAYOUTS = Object.freeze({ cut, dug, blocks }) satisfies Record<string, Layout>;
export type LayoutName = keyof typeof LAYOUTS;

/** The Robbed Crypt's battle: its way out opens once all who wait are dead. */
export const ROBBED_BATTLE: DungeonBattle = deepFreeze({
  exitDoor: 0,
  loadout: EMPTY_LOADOUT,
  party: { kind: "clearer" },
  enemy: null,
});

/** What the furniture and those who wait are drawn from, and what the decoration is, each a stream apart from the building's. */
const FURNISH_SALT = 0x5f1d3a;
const ART_SALT = 0x6b77c1;

/** `shell` furnished and dressed, with those who wait in it. */
function inhabited(shell: Shell, seed: number): CryptRoomPlan | Refused {
  const pick = pickOf((seed ^ FURNISH_SALT) >>> 0);
  const map: DungeonMap = { ...groundOf(shell, seed), battle: ROBBED_BATTLE };
  const archetypes = kindsOf(shell.rooms, shell.camp, pick);
  const columns = columnsOf(shell.ways).map(({ placement }) => placement);
  const plan = dressCryptMap(map, mulberry32((seed ^ ART_SALT) >>> 0), archetypes, columns);
  const furnisher = new Furnisher(map, shell.ways, plan.torches, pick);
  // The camp's fire has the middle of its area whatever else is there, so it goes first.
  const fire = furnisher.camp(shell.rooms[shell.camp]);
  if (!fire) return { refused: "the camp's fire closes the way through" };
  plan.torches.push(fire);
  for (const { room: id, kind } of archetypes) {
    const room = shell.rooms[id];
    // An area whose walls hold no fire has one on its floor, which is placed before the furniture.
    if (!plan.torches.some(torch => torch.room === id)) {
      const brazier = furnisher.brazier(room, kind);
      if (brazier) plan.torches.push(brazier);
    }
    furnisher.furnish(room, kind);
  }
  plan.placements.push(...furnisher.placements);
  const waiting = postsIn(map, shell, pick);
  if (isRefused(waiting)) return waiting;
  map.spawns = waiting.map(({ at }) => at);
  map.posts = waiting.map(({ post }) => post);
  return plan;
}

/** **The Robbed Crypt of `seed`** in the style `layout`: a building furnished, a camp in it, and those who wait. Buildings are drawn
 * until one is sound and has a place for all of that, `LEVEL.tries` at the most. */
export function generateRobbedCrypt(seed: number, layout: LayoutName): CryptRoomPlan | Refused {
  const pick = pickOf(seed);
  let why = "";
  for (let tries = 0; tries < LEVEL.tries; tries++) {
    const shell = shellOf(LAYOUTS[layout](pick), pick);
    const one = isRefused(shell) ? shell : sound(shell) ?? inhabited(shell, seed);
    if (!isRefused(one)) return one;
    why = one.refused;
  }
  return { refused: `Robbed Crypt ${seed}, ${layout}: ${why}` };
}
