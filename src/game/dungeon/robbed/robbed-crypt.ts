import { isRefused, type Refused } from "../../../core/refusal.ts";
import { pickOf, type Pick } from "../draws.ts";
import type { Areas } from "./areas.ts";
import { blocks } from "./blocks.ts";
import { cut } from "./cut.ts";
import { dug } from "./dug.ts";
import { byHole, closingsOf, columnsOf, groundOf, outsideHole, shellOf, sound, turnOfHole, type Shell } from "./shell.ts";
import { Furnisher, kindsOf } from "./furnish.ts";
import { eventsOf, rootsOver, strewn, trackOf, trail, type EventName } from "./events.ts";
import { postsIn } from "./posts.ts";
import { yieldsIn } from "./yields.ts";
import { dressCryptMap, type CryptPlacement, type CryptRoomPlan } from "../crypt-plan.ts";
import type { TorchPlacement } from "../dressing.ts";
import { distance, type DungeonBattle, type DungeonMap, type Point, type Room } from "../map.ts";
import { deepFreeze } from "../../../core/state.ts";
import { EMPTY_LOADOUT } from "../../../core/bodies/items/carried.ts";
import { mulberry32 } from "../../../core/math/rng.ts";

/** One style of layout: the areas of a building from a stream of draws. */
export type Layout = (pick: Pick) => Areas;

export const LAYOUTS = Object.freeze({ cut, dug, blocks }) satisfies Record<string, Layout>;
export type LayoutName = keyof typeof LAYOUTS;

/** The Robbed Crypt's battle: he may leave before all who wait are dead, with what he has won by then. */
export const ROBBED_BATTLE: DungeonBattle = deepFreeze({
  exitDoor: 0,
  leave: "any time",
  loadout: EMPTY_LOADOUT,
  party: { kind: "clearer" },
  enemies: { kind: "watch" },
  enemy: null,
});

/** What happened in it, the furniture and those who wait, and the decoration are each drawn from a stream apart from the building's. */
const EVENT_SALT = 0x2c8f61;
const FURNISH_SALT = 0x5f1d3a;
const ART_SALT = 0x6b77c1;
/** Buildings drawn before a seed is given up: few have an arch to spare for what happened in them. */
const TRIES = 200;
/** This many wait in it, or as many as there are places for (`postsIn`). */
const FOES = 12;
/** Tombs this near the camp have been robbed, m. */
const ROBBED = 14;

const WALLS = /^(wall|corner)/;

/** The wall's own cells on either side of the hole he came in by, broken down to a heap of stones: what stands of `placements`. A cell
 * keeps its wall where that is a corner or a niche, or holds a fire of `torches`. */
function brokenDown(shell: Shell, placements: readonly CryptPlacement[], torches: readonly TorchPlacement[]): CryptPlacement[] {
  const ends = [-1, 1].map(side => byHole(shell, 0, side * 2)).filter(end =>
    placements.some(({ piece, x, z }) => piece.startsWith("wall") && x === end.x && z === end.z)
    && !torches.some(({ flame }) => distance(flame, end) < 1));
  return [
    ...placements.filter(({ piece, x, z }) => !((WALLS.test(piece) || piece === "roots") && ends.some(end => end.x === x && end.z === z))),
    // The heap does not hide all of the ground it lies on.
    ...ends.flatMap(({ x, z }) => ["paving0", "cluster"].map(piece => ({ piece, x, z, turn: turnOfHole(shell) }))),
  ];
}

/** What shows of what happened in `shell`: litter along the `track` to the camp, stones about every hole, and roots. */
function signs(shell: Shell, track: readonly Point[], events: ReadonlySet<EventName>, placements: readonly CryptPlacement[], pick: Pick) {
  const holes = [shell.hole, ...shell.ways.filter(({ kind }) => kind === "breach").map(({ at }) => at)];
  return [
    ...trail(track, pick), ...holes.flatMap(at => strewn(at, pick)),
    ...events.has("roots") ? rootsOver(placements.filter(({ piece }) => WALLS.test(piece)), pick) : [],
  ];
}

/** `shell` furnished and dressed after what happened in it, with those who wait in it and `dead` who lie there. */
function inhabited(shell: Shell, seed: number, events: ReadonlySet<EventName>, dead: number): CryptRoomPlan | Refused {
  const pick = pickOf((seed ^ FURNISH_SALT) >>> 0);
  const map: DungeonMap = { ...groundOf(shell, seed), battle: ROBBED_BATTLE };
  const archetypes = kindsOf(shell.rooms, shell.camp, pick);
  const standing = [...columnsOf(shell.ways), ...closingsOf(shell)].map(({ placement }) => placement);
  const plan = dressCryptMap(map, mulberry32((seed ^ ART_SALT) >>> 0), archetypes, standing);
  // The ground outside the hole has no wall about it: nobody built there.
  const built = ({ piece, x, z, turn }: CryptPlacement) => !(WALLS.test(piece) || piece === "roots")
    || !outsideHole(shell, { x: x + Math.sin(turn), z: z + Math.cos(turn) });
  plan.placements = brokenDown(shell, plan.placements.filter(built), plan.torches);
  plan.track = trackOf(map, shell);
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
  plan.placements.push(...furnisher.placements, ...signs(shell, plan.track, events, plan.placements, pick));
  const waiting = postsIn(map, shell, FOES, { burials, dead }, pick);
  if (isRefused(waiting)) return waiting;
  map.spawns = waiting.map(({ at }) => at);
  map.posts = waiting.map(({ post }) => post);
  map.yields = yieldsIn(shell.rooms, shell.camp, plan.placements, waiting, pick);
  return plan;
}

/** **The Robbed Crypt of `seed`** in the style `layout`: a building furnished, a camp in it, those who wait, and `dead` who lie among
 * its tombs and get up, or as many as there is floor for; `passable` says whether one walks through those who fall. Buildings are drawn
 * until one is sound and has a place for all of that, `TRIES` at the most. */
export function generateRobbedCrypt(seed: number, layout: LayoutName, dead: number, passable = true): CryptRoomPlan | Refused {
  const pick = pickOf(seed);
  const events = eventsOf(pickOf((seed ^ EVENT_SALT) >>> 0));
  let why = "";
  for (let tries = 0; tries < TRIES; tries++) {
    const shell = shellOf(LAYOUTS[layout](pick), events, pick);
    const one = isRefused(shell) ? shell : sound(shell) ?? inhabited(shell, seed, events, dead);
    if (!isRefused(one)) {
      one.map.passable = passable;
      return one;
    }
    why = one.refused;
  }
  return { refused: `Robbed Crypt ${seed}, ${layout}: ${why}` };
}
