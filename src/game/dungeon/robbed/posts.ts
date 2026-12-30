import { shuffle, type Pick } from "../draws.ts";
import { LEVEL } from "../level.ts";
import { canSee, distance, isFloor, routeLength, type DungeonMap, type Point, type Post, type Room } from "../map.ts";
import type { Shell, Way } from "./shell.ts";
import type { Refused } from "../../../core/refusal.ts";
import { cos, sin } from "../../../core/math/real.ts";

/** Who waits in a building, and where, set by eye. Lengths in metres. */
const POSTS = Object.freeze({
  /** This many stand about the fire, this far from it and no nearer one another than `apart`. */
  camp: 3,
  fire: 1.6,
  apart: 1.2,
  /** The places about the fire that are tried. */
  places: 8,
  /** The least from the start to the one on watch. */
  watch: 8,
});

/** One who waits: where he stands, and the rest of what the map says of him. */
interface Waiting {
  readonly at: Point;
  readonly post: Post;
}

/** Whether one can wait at `at`: reached from the start and out of its sight. */
const waitsUnseen = (map: DungeonMap, at: Point): boolean =>
  !canSee(map, map.start, at, map.size) && routeLength(map, map.start, at, LEVEL.clearance) !== null;

/** Those at the fire in `room`, facing it. */
function atFire(map: DungeonMap, { centre }: Room, pick: Pick): Waiting[] {
  const places = Array.from({ length: POSTS.places }, (_, i) => {
    const angle = 2 * Math.PI * i / POSTS.places;
    return { x: centre.x + POSTS.fire * cos(angle), z: centre.z + POSTS.fire * sin(angle) };
  });
  shuffle(places, pick);
  const taken: Point[] = [];
  for (const at of places) {
    if (taken.length === POSTS.camp) break;
    if (waitsUnseen(map, at) && taken.every(other => distance(at, other) >= POSTS.apart)) taken.push(at);
  }
  return taken.map(at => ({ at, post: { character: "bandit", toward: { ...centre } } }));
}

/** The one on watch: out of sight of the start, in an area that is neither the first nor the camp, facing the way that one from
 * the start comes in by. */
function onWatch(map: DungeonMap, { rooms, ways, camp }: Shell, pick: Pick): Waiting | null {
  const walkTo = (at: Point) => routeLength(map, map.start, at, LEVEL.clearance) ?? Infinity;
  const walks = ways.map(({ at }) => walkTo(at));
  const wayIn = ({ id }: Room): Way =>
    ways.reduce((best, way, i) => way.between.includes(id) && (!best.between.includes(id) || walks[i]! < walks[ways.indexOf(best)]!)
      ? way : best);
  const places = rooms.filter(({ id }) => id !== camp).flatMap((room) => {
    const toward = wayIn(room).at;
    const cells: Waiting[] = [];
    for (let z = room.min.z; z <= room.max.z; z++) for (let x = room.min.x; x <= room.max.x; x++) {
      if (isFloor(map, x, z)) cells.push({ at: { x, z }, post: { character: "bandit", toward: { ...toward } } });
    }
    return cells;
  });
  shuffle(places, pick);
  return places.find(({ at, post }) =>
    distance(at, map.start) >= POSTS.watch && canSee(map, at, post.toward, map.size) && waitsUnseen(map, at)) ?? null;
}

/** **Who waits in a building** once it is furnished: three at the camp's fire and one on watch, none of them in sight of the start. */
export function postsIn(map: DungeonMap, shell: Shell, pick: Pick): Waiting[] | Refused {
  const camp = atFire(map, shell.rooms[shell.camp]!, pick);
  const watch = onWatch(map, shell, pick);
  if (camp.length < POSTS.camp || !watch) return { refused: "no place for those who wait" };
  return [...camp, watch];
}
