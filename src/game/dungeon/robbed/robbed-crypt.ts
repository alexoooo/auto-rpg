import { isRefused, type Refused } from "../../../core/refusal.ts";
import { pickOf, type Pick } from "../draws.ts";
import type { Areas } from "./areas.ts";
import { blocks } from "./blocks.ts";
import { cut } from "./cut.ts";
import { dug } from "./dug.ts";
import { closingsOf, columnsOf, groundOf, shellOf, sound, type Shell } from "./shell.ts";
import { Furnisher, kindsOf } from "./furnish.ts";
import { eventsOf, rootsOver, strewn, trail, type EventName } from "./events.ts";
import { postsIn } from "./posts.ts";
import { dressCryptMap, type CryptPlacement, type CryptRoomPlan } from "../crypt-plan.ts";
import { distance, type DungeonBattle, type DungeonMap, type Room } from "../map.ts";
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

/** What happened in it, the furniture and those who wait, and the decoration are each drawn from a stream apart from the building's. */
const EVENT_SALT = 0x2c8f61;
const FURNISH_SALT = 0x5f1d3a;
const ART_SALT = 0x6b77c1;
/** Buildings drawn before a seed is given up: few have an arch to spare for what happened in them. */
const TRIES = 200;
/** Tombs this near the camp have been robbed, m. */
const ROBBED = 14;

const WALLS = /^(wall|corner)/;

/** What shows of what happened in `shell`: dirt from the hole to the camp, stones about every hole, and roots. */
function signs(map: DungeonMap, shell: Shell, events: ReadonlySet<EventName>, placements: readonly CryptPlacement[], pick: Pick) {
  const holes = [shell.hole, ...shell.ways.filter(({ kind }) => kind === "breach").map(({ at }) => at)];
  return [
    ...trail(map, shell, pick), ...holes.flatMap(at => strewn(at, pick)),
    ...events.has("roots") ? rootsOver(placements.filter(({ piece }) => WALLS.test(piece)), pick) : [],
  ];
}

/** `shell` furnished and dressed after what happened in it, with those who wait in it. */
function inhabited(shell: Shell, seed: number, events: ReadonlySet<EventName>): CryptRoomPlan | Refused {
  const pick = pickOf((seed ^ FURNISH_SALT) >>> 0);
  const map: DungeonMap = { ...groundOf(shell, seed), battle: ROBBED_BATTLE };
  const archetypes = kindsOf(shell.rooms, shell.camp, pick);
  const standing = [...columnsOf(shell.ways), ...closingsOf(shell)].map(({ placement }) => placement);
  const plan = dressCryptMap(map, mulberry32((seed ^ ART_SALT) >>> 0), archetypes, standing);
  const toCamp = ({ centre }: Room) => distance(centre, shell.rooms[shell.camp].centre);
  // Those who camp here light what they use: the burial area farthest from them has no fire.
  const burials = archetypes.filter(({ kind }) => kind === "burial").map(({ room }) => shell.rooms[room]);
  const unlit = burials.reduce<Room | null>((far, room) => far && toCamp(far) >= toCamp(room) ? far : room, null);
  if (unlit) plan.torches = plan.torches.filter(({ room }) => room !== unlit.id);
  const furnisher = new Furnisher(map, [...shell.ways, ...shell.shut], plan.torches, pick);
  // The camp's fire has the middle of its area whatever else is there, so it goes first.
  const fire = furnisher.camp(shell.rooms[shell.camp]);
  if (!fire) return { refused: "the camp's fire closes the way through" };
  plan.torches.push(fire);
  for (const { room: id, kind } of archetypes) {
    const room = shell.rooms[id];
    // An area whose walls hold no fire has one on its floor, which is placed before the furniture.
    if (room !== unlit && !plan.torches.some(torch => torch.room === id)) {
      const brazier = furnisher.brazier(room, kind);
      if (brazier) plan.torches.push(brazier);
    }
    furnisher.furnish(room, kind, events.has("robbed tombs") && toCamp(room) < ROBBED);
  }
  if (events.has("robbed tombs") && !furnisher.robbed) return { refused: "no tomb near the camp to rob" };
  plan.placements.push(...furnisher.placements, ...signs(map, shell, events, plan.placements, pick));
  const waiting = postsIn(map, shell, pick);
  if (isRefused(waiting)) return waiting;
  map.spawns = waiting.map(({ at }) => at);
  map.posts = waiting.map(({ post }) => post);
  return plan;
}

/** **The Robbed Crypt of `seed`** in the style `layout`: a building furnished, a camp in it, and those who wait. Buildings are drawn
 * until one is sound and has a place for all of that, `TRIES` at the most. */
export function generateRobbedCrypt(seed: number, layout: LayoutName): CryptRoomPlan | Refused {
  const pick = pickOf(seed);
  const events = eventsOf(pickOf((seed ^ EVENT_SALT) >>> 0));
  let why = "";
  for (let tries = 0; tries < TRIES; tries++) {
    const shell = shellOf(LAYOUTS[layout](pick), events, pick);
    const one = isRefused(shell) ? shell : sound(shell) ?? inhabited(shell, seed, events);
    if (!isRefused(one)) return one;
    why = one.refused;
  }
  return { refused: `Robbed Crypt ${seed}, ${layout}: ${why}` };
}
