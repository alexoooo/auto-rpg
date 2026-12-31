import { shuffle, type Pick } from "../draws.ts";
import { LEVEL } from "../level.ts";
import { canSee, clearSegment, distance, findPath, isFloor, routeLength, sightIndex, walkable,
  type DungeonMap, type Point, type Post, type Room } from "../map.ts";
import type { Shell, Way } from "./shell.ts";
import type { Refused } from "../../../core/refusal.ts";
import { cos, sin } from "../../../core/math/real.ts";
import { MOST_CALLED, noticeMetres, WATCHES } from "../../../minds/command/watch.ts";

/** Who waits in a building, and where, set by eye. Lengths in metres. */
const POSTS = Object.freeze({
  /** This many stand about the fire, this far from it and no nearer one another than `apart`. */
  camp: 3,
  fire: 1.6,
  apart: 1.2,
  /** The places about a fire, or about nothing, that are tried. */
  places: 8,
  /** The least from the start to anybody but those at the fire. */
  far: 8,
  /** Those who only talk are two or three, this far from the middle of them. */
  talk: 0.9,
  /** The least from one to another of another group. */
  between: 3,
  /** One who lies has this much clear floor about his middle, and no one stands nearer it. */
  asleep: 1.3,
  /** One camp in this many has one. */
  asleepOdds: 3,
  /** The least between the two places one on his rounds goes between. */
  rounds: 8,
  /** The least from anybody, on his rounds too, to the gate. */
  gate: 3,
});

/** Those who wait together: where each stands, and what the map says of him. */
type Group = readonly { readonly at: Point; readonly post: Post }[];

/** Who lies among the tombs. */
const DEAD = "skeleton";
const BANDIT = { character: "bandit", does: { kind: "stand" } } as const;

/** The cells of `room` that are floor. */
function cellsOf(map: DungeonMap, room: Room): Point[] {
  const cells: Point[] = [];
  for (let z = room.min.z; z <= room.max.z; z++) for (let x = room.min.x; x <= room.max.x; x++) {
    if (isFloor(map, x, z)) cells.push({ x, z });
  }
  return cells;
}

/** `most` of `group` about `centre`, `radius` from it and facing it, or as many as there are places one `waits` at. */
function about(centre: Point, radius: number, most: number, group: string, waits: (at: Point) => boolean, pick: Pick): Group {
  const places = Array.from({ length: POSTS.places }, (_, i) => {
    const angle = 2 * Math.PI * i / POSTS.places;
    return { x: centre.x + radius * cos(angle), z: centre.z + radius * sin(angle) };
  });
  shuffle(places, pick);
  const taken: Point[] = [];
  for (const at of places) {
    if (taken.length === most) break;
    if (waits(at) && taken.every(other => distance(at, other) >= POSTS.apart)) taken.push(at);
  }
  return taken.map(at => ({ at, post: { ...BANDIT, group, toward: { ...centre } } }));
}

/** The way into each of `rooms` that is the shortest walk from the start. */
function waysIn(map: DungeonMap, { rooms, ways }: Shell): Map<Room, Point> {
  const walks = new Map(ways.map((way): [Way, number] => [way, routeLength(map, map.start, way.at, LEVEL.clearance) ?? Infinity]));
  return new Map(rooms.map((room) => {
    const [first, ...others] = ways.filter(({ between }) => between.includes(room.id));
    return [room, others.reduce((best, way) => walks.get(way)! < walks.get(best)! ? way : best, first).at];
  }));
}

/** One on watch at `at` in `room`, facing the way that one from the start comes in by; null where he would not see it. */
function onWatch(map: DungeonMap, wayIn: ReadonlyMap<Room, Point>, room: Room, at: Point, group: string): Group | null {
  const toward = wayIn.get(room)!;
  return canSee(map, at, toward, map.size) ? [{ at, post: { ...BANDIT, group, toward: { ...toward } } }] : null;
}

/** Floor in `rooms` for one to lie on, `unseen` from the start and clear of `others`; null where there is none. */
function lyingSpace(
  map: DungeonMap, rooms: readonly Room[], others: readonly Point[], unseen: (at: Point) => boolean, pick: Pick,
): Point | null {
  const places = rooms.flatMap(room => cellsOf(map, room));
  shuffle(places, pick);
  return places.find(place =>
    walkable(map, place, POSTS.asleep) && unseen(place) && others.every(other => distance(other, place) >= POSTS.asleep)) ?? null;
}

/** One who sleeps at `at` with his feet to `fire`, among those at it. */
const asleep = (at: Point, fire: Point): Group[number] =>
  ({ at, post: { ...BANDIT, group: "camp", does: { kind: "lie", known: true }, toward: { ...fire } } });

/** One of the dead at `at`, lying any way, who gets up. */
function oneOfTheDead(at: Point, group: string, pick: Pick): Group[number] {
  const angle = 2 * Math.PI * pick(360) / 360;
  const toward = { x: at.x + sin(angle), z: at.z + cos(angle) };
  return { at, post: { character: DEAD, group, does: { kind: "lie", known: false }, toward } };
}

/** One who goes between `at` and `other`, with nothing in his way. */
const onRounds = (at: Point, other: Point, group: string): Group =>
  [{ at, post: { ...BANDIT, group, does: { kind: "walk", places: [{ ...other }, { ...at }] }, toward: { ...other } } }];

/** Each place a member of `group` may be, and the way he looks there: along his rounds, both ways. */
function lookouts(map: DungeonMap, group: Group): { at: Point; way: Point }[] {
  return group.flatMap(({ at, post: { does, toward } }) => {
    // One who lies notices nobody from afar.
    if (does.kind === "lie") return [];
    if (does.kind === "stand") return [{ at, way: { x: toward.x - at.x, z: toward.z - at.z } }];
    const [end] = does.places;
    const path = [at, ...findPath(map, at, end, LEVEL.clearance)];
    return path.slice(1).flatMap((to, i) => {
      const from = path[i];
      const steps = Math.max(1, Math.round(distance(from, to)));
      const way = { x: to.x - from.x, z: to.z - from.z };
      return Array.from({ length: steps + 1 }, (_, k) => ({ x: from.x + way.x * k / steps, z: from.z + way.z * k / steps }))
        .flatMap(at => [{ at, way }, { at, way: { x: -way.x, z: -way.z } }]);
    });
  }).map(({ at, way }) => {
    const length = Math.max(0.001, distance({ x: 0, z: 0 }, way));
    return { at, way: { x: way.x / length, z: way.z / length } };
  });
}

/**
 * **Who waits in a building** once it is furnished: three at the camp's fire and sometimes one asleep by it, one on watch, one on his
 * rounds, others who talk in twos and threes, and guards, `most` in all. None is in sight of the start, and nowhere is within the notice
 * of more than `MOST_CALLED`. Among the tombs of `burials` lie `dead` more, or as many as there is clear floor for, who get up.
 */
export function postsIn(
  map: DungeonMap, shell: Shell, most: number, { burials, dead }: { readonly burials: readonly Room[]; readonly dead: number }, pick: Pick,
): Group | Refused {
  const floor = shell.rooms.flatMap(room => cellsOf(map, room));
  const index = sightIndex(map);
  /** How many may notice one who stands at each cell of `floor`. */
  const noticed = floor.map(() => 0);
  const waiting: { at: Point; post: Post }[] = [];
  /** Everywhere one of `waiting` may be: his place, or all along his rounds, where he would wake whoever stood by. */
  const taken: Point[] = [];
  /** Place `group`, unless it is too near another or too many would notice one at the same place. */
  const place = (group: Group | null): boolean => {
    if (!group?.length || waiting.length + group.length > most) return false;
    const eyes = lookouts(map, group);
    const places = [...group, ...eyes].map(({ at }) => at);
    if (places.some(at => taken.some(other => distance(at, other) < POSTS.between))) return false;
    const seen = floor.map(at => eyes.some(({ at: from, way }) => canSee(map, from, at, noticeMetres(WATCHES, from, way, at), index)));
    if (seen.some((sees, i) => sees && noticed[i] + group.length > MOST_CALLED)) return false;
    seen.forEach((sees, i) => { if (sees) noticed[i] += group.length; });
    waiting.push(...group);
    taken.push(...places);
    return true;
  };
  const gates = map.doors.map(({ point }) => point);
  /** Whether `at` is out of sight of the start, and clear of the gate. */
  const away = (at: Point) => !canSee(map, map.start, at, map.size, index) && gates.every(gate => distance(at, gate) >= POSTS.gate);
  const unseen = (at: Point) => walkable(map, at, LEVEL.clearance) && away(at);
  const home = shell.rooms[shell.camp];
  const camp = about(home.centre, POSTS.fire, POSTS.camp, "camp",
    at => unseen(at) && routeLength(map, map.start, at, LEVEL.clearance) !== null, pick);
  const bed = pick(POSTS.asleepOdds) === 0 ? lyingSpace(map, [home], camp.map(({ at }) => at), unseen, pick) : null;
  const atCamp = bed ? [...camp, asleep(bed, home.centre)] : camp;
  if (camp.length < POSTS.camp || !place(atCamp)) return { refused: "no place for those at the fire" };
  const spots = shell.rooms.filter(({ id }) => id !== shell.camp).flatMap(room => cellsOf(map, room).map(at => ({ at, room })))
    .filter(({ at }) => distance(at, map.start) >= POSTS.far && unseen(at));
  shuffle(spots, pick);
  const wayIn = waysIn(map, shell);
  if (!spots.some(({ at, room }) => place(onWatch(map, wayIn, room, at, "watch")))) return { refused: "no place for one on watch" };
  /** One on rounds, all of them `hidden` from the start or not. */
  const rounds = (hidden: boolean) => spots.some(({ at, room }, i) => {
    const other = spots.slice(i + 1).find(spot => spot.room !== room && distance(spot.at, at) >= POSTS.rounds);
    const group = other && onRounds(at, other.at, "rounds");
    return !!group && (!hidden || lookouts(map, group).every(({ at }) => away(at))) && place(group);
  });
  if (!rounds(true) && !rounds(false)) return { refused: "no place for one on his rounds" };
  for (const [i, { at }] of spots.entries()) {
    if (waiting.length === most) break;
    const size = Math.min(most - waiting.length, 2 + pick(2));
    const talkers = about(at, POSTS.talk, size, `talk ${i}`, place => unseen(place) && clearSegment(map, at, place, LEVEL.clearance), pick);
    if (talkers.length === size) place(talkers);
  }
  for (const [i, { at, room }] of spots.entries()) {
    if (waiting.length === most) break;
    place(onWatch(map, wayIn, room, at, `watch ${i}`));
  }
  for (let i = 0; i < dead; i++) {
    const at = lyingSpace(map, burials, taken, unseen, pick);
    if (!at) break;
    waiting.push(oneOfTheDead(at, `dead ${i}`, pick));
    taken.push(at);
  }
  return waiting;
}
