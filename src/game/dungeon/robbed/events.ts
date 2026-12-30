import { cryptFurnishing } from "../../environment/furniture.ts";
import type { CryptPlacement } from "../crypt-plan.ts";
import { shuffle, type Pick } from "../draws.ts";
import { LEVEL } from "../level.ts";
import { distance, findPath, type DungeonMap, type Point } from "../map.ts";
import { byHole, type Shell, type ShutWay } from "./shell.ts";

/** What may have happened in a building before anybody waits in it, besides the break-in, which always has. */
const EVENTS = Object.freeze(["collapse", "barricade", "roots", "robbed tombs"] as const);
export type EventName = typeof EVENTS[number];

/** How each event shows, set by eye. Lengths in metres. */
const SIGNS = Object.freeze({
  /** One or two of the events, one in this many having two. */
  second: 2,
  /** Dirt lies this far apart from the hole to the camp, and up to so far to either side of the way. */
  dirt: Object.freeze({ every: 1.1, aside: .5 }),
  /** Stones lie at so many places about a hole in a wall, this far from its middle at the most. */
  stones: 5,
  strewn: 1.6,
  /** Roots reach this far from where they come in, thinner the farther. */
  roots: 11,
});

/** What happened in the building of a seed: the draws are its own, so that a building drawn again keeps its history. */
export function eventsOf(pick: Pick): ReadonlySet<EventName> {
  const all = [...EVENTS];
  shuffle(all, pick);
  return new Set(all.slice(0, pick(SIGNS.second) === 0 ? 2 : 1));
}

/** A draw from -1 to 1. */
const either = (pick: Pick): number => pick(201) / 100 - 1;

const scatterAt = (x: number, z: number, pick: Pick): CryptPlacement => ({ piece: "scatter", x, z, turn: pick(4) * Math.PI / 2 });

/** Stones fallen about a hole in a wall whose middle is `at`. */
export function strewn(at: Point, pick: Pick): CryptPlacement[] {
  return Array.from({ length: SIGNS.stones }, () =>
    scatterAt(at.x + either(pick) * SIGNS.strewn, at.z + either(pick) * SIGNS.strewn, pick));
}

/** The way those who broke in have walked, from outside the hole to their camp. */
export function trackOf(map: DungeonMap, shell: Shell): Point[] {
  const { hole, start, rooms, camp } = shell;
  return [byHole(shell, 1), hole, start, ...findPath(map, start, rooms[camp]!.centre, LEVEL.clearance)].map(({ x, z }) => ({ x, z }));
}

/** What they have dropped along the `way` they walked. */
export function trail(way: readonly Point[], pick: Pick): CryptPlacement[] {
  const dirt: CryptPlacement[] = [];
  let due = 0;
  for (let i = 1; i < way.length; i++) {
    const [from, to] = [way[i - 1]!, way[i]!];
    const long = distance(from, to);
    for (; due < long; due += SIGNS.dirt.every) {
      const along = due / long;
      const aside = () => either(pick) * SIGNS.dirt.aside;
      dirt.push(scatterAt(from.x + (to.x - from.x) * along + aside(), from.z + (to.z - from.z) * along + aside(), pick));
    }
    due -= long;
  }
  return dirt;
}

/** Roots over `walls` and the floor before them, spread from the one of them drawn. */
export function rootsOver(walls: readonly CryptPlacement[], pick: Pick): CryptPlacement[] {
  const from = walls[pick(walls.length)]!;
  return walls.flatMap(({ x, z, turn }) => {
    const near = 1 - distance(from, { x, z }) / SIGNS.roots;
    const grown: CryptPlacement[] = [];
    if (pick(100) < near * 130) grown.push({ piece: "roots", x, z, turn });
    if (pick(100) < near * 90) {
      grown.push({ piece: "floor-roots", x: x + Math.round(Math.sin(turn)), z: z + Math.round(Math.cos(turn)), turn });
    }
    return grown;
  });
}

/** What closes the arch `at`, 3 m wide: fallen stone, or racks and benches heaped across it. Nobody walks through, and all see over. */
export function closed({ at, axis, by }: ShutWay, id: string) {
  const turn = axis === "x" ? Math.PI / 2 : 0;
  // Along the wall, and through it.
  const place = (piece: "cluster" | "bench" | "rack", aside: number, through: number) => {
    const [x, z] = axis === "x" ? [through, aside] : [aside, through];
    return cryptFurnishing(piece, `${id}.${piece}.${aside}`, at.x + x, at.z + z, turn);
  };
  switch (by) {
    case "rubble": return [place("cluster", -.65, 0), place("cluster", .65, .2)];
    case "barricade": return [place("bench", -.6, -.4), place("bench", .6, -.4), place("rack", 0, .3)];
    default: {
      const never: never = by;
      throw new Error(`nothing closes an arch by ${String(never)}`);
    }
  }
}
