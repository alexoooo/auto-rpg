import type { Refused } from "../../../core/refusal.ts";
import { shuffle, type Pick } from "../draws.ts";
import { cryptFurnishing } from "../../environment/furniture.ts";
import { closed, type EventName } from "./events.ts";
import { LEVEL } from "../level.ts";
import { canSee, distance, routeLength, walkable, type DungeonMap, type Point, type Room } from "../map.ts";
import { ROCK, type Areas } from "./areas.ts";

/** A way from one area to another, `width` cells wide across `axis`, the way it is walked. A breach is a wall broken through. */
export interface Way {
  readonly between: readonly [number, number];
  readonly kind: "arch" | "columns" | "breach";
  readonly at: Point;
  readonly axis: "x" | "z";
  readonly width: number;
}

/** An arch that can no longer be walked, and what closes it (`closed`). */
export interface ShutWay extends Way {
  readonly by: "rubble" | "barricade";
}

/** **A building with nobody in it**: its floor, its areas, the ways between them, and its two ends. */
export interface Shell {
  readonly size: number;
  readonly floor: Uint8Array;
  readonly rooms: readonly Room[];
  readonly ways: readonly Way[];
  readonly shut: readonly ShutWay[];
  /** The area the camp goes in. */
  readonly camp: number;
  readonly start: Point;
  /** The hole in an outer wall that he came in by, before the start. */
  readonly hole: Point;
  /** The way out: a gate in an outer wall, and the place beyond it. */
  readonly gate: { readonly at: Point; readonly axis: "x" | "z" };
  readonly exit: Point;
}

/** What a building must be. Lengths in metres, a cell being one; set by eye. */
const SHELL = Object.freeze({
  floor: Object.freeze({ least: 250, most: 400 }),
  area: Object.freeze({ least: 25, most: 90 }),
  /** The least walk from the start to the gate. */
  walk: 18,
  /** Clear cells every way from the middle of the camp. */
  campClear: 2,
  /** Other areas with floor in sight of the camp's middle. */
  campSeen: 2,
  /** The start is out of sight of the camp's middle this near. */
  campHidden: 20,
  /** Floor that must be in sight for an area to count, cells. */
  campSeenCells: 3,
  /** An arch's width, a door's own, and the floor beyond the gate. */
  arch: 3,
  beyond: 3,
  /** Cells the hole goes through the outer wall: the wall's own, and the bare ground outside it. */
  hole: 3,
  /** The stones knocked out of it lie so far to either side of its middle, and so far inside, m. */
  knocked: Object.freeze({ aside: 2.5, inside: 1.25 }),
  /** Columns stand this far apart in a wide way, and as far from its sides. */
  columns: 3,
  /** Rows of columns are one or two long. */
  columnsMost: 2,
  /** Of ways wide enough for columns, one in this many has them. */
  columnsOdds: 2,
});

/** A straight crossing of the wall between two areas: the line of the wall across `axis`, and the first of its `width` cells along it. */
interface Site {
  readonly axis: "x" | "z";
  readonly line: number;
  readonly low: number;
  readonly width: number;
}

const other = (axis: "x" | "z"): "x" | "z" => axis === "x" ? "z" : "x";

/** The cell `along` cells on `axis` and `across` cells on the other. */
const cellAt = (size: number, axis: "x" | "z", along: number, across: number): number =>
  axis === "x" ? across * size + along : along * size + across;

const areaAt = (areas: Areas, axis: "x" | "z", along: number, across: number): number => areas.of[cellAt(areas.size, axis, along, across)];

/** The area one or two cells from the wall's `line` toward `side`, or rock. A wall may be up to three cells thick at an arch. */
function reached(areas: Areas, axis: "x" | "z", line: number, side: number, across: number, deep: number): number {
  for (let n = 1; n <= deep; n++) {
    const area = areaAt(areas, axis, line + side * n, across);
    if (area !== ROCK) return area;
  }
  return ROCK;
}

/**
 * The two areas a way of `width` cells from `low` along the wall's `line` would join, or null. The wall runs a cell
 * past the way at both ends, so that
 * a door has something to stand in. Rock on both sides counts as an area of its own, an outer wall's.
 */
function joinedAt(areas: Areas, { axis, line, low, width }: Site, deep: number): readonly [number, number] | null {
  for (let across = low - 1; across <= low + width; across++) if (areaAt(areas, axis, line, across) !== ROCK) return null;
  const a = reached(areas, axis, line, -1, low, deep);
  const b = reached(areas, axis, line, 1, low, deep);
  if (a === b) return null;
  for (let across = low + 1; across < low + width; across++) {
    if (reached(areas, axis, line, -1, across, deep) !== a || reached(areas, axis, line, 1, across, deep) !== b) return null;
  }
  return [a, b];
}

/** Every place a way `width` cells wide could cross a wall up to `2 * deep - 1` cells thick, with what it would join. */
function sites(areas: Areas, width: number, deep: number): { readonly site: Site; readonly between: readonly [number, number] }[] {
  const found: { site: Site; between: readonly [number, number] }[] = [];
  for (const axis of ["x", "z"] as const) for (let line = deep; line < areas.size - deep; line++) {
    for (let low = 1; low < areas.size - width; low++) {
      const site = { axis, line, low, width };
      const between = joinedAt(areas, site, deep);
      if (between) found.push({ site, between });
    }
  }
  return found;
}

/** Two areas that share a wall, and every place an arch or a row of columns could cross it. */
interface Pair {
  readonly between: readonly [number, number];
  readonly arches: Site[];
  readonly columns: Site[];
}

function pairs(areas: Areas): Pair[] {
  const all = new Map<number, Pair>();
  const pairOf = ([a, b]: readonly [number, number]): Pair => {
    const between = [Math.min(a, b), Math.max(a, b)] as const;
    const key = between[0] * areas.count + between[1];
    let pair = all.get(key);
    if (!pair) all.set(key, pair = { between, arches: [], columns: [] });
    return pair;
  };
  const inside = ({ between }: { between: readonly [number, number] }) => !between.includes(ROCK);
  for (const { site, between } of sites(areas, SHELL.arch, 2).filter(inside)) pairOf(between).arches.push(site);
  for (let columns = 1; columns <= SHELL.columnsMost; columns++) {
    for (const { site, between } of sites(areas, SHELL.columns * (columns + 1), 1).filter(inside)) pairOf(between).columns.push(site);
  }
  return [...all.values()].filter(({ arches }) => arches.length > 0);
}

/** How many ways lie between areas `from` and `to`; Infinity where none do. */
function waysApart(ways: readonly Pair[], from: number, to: number): number {
  const at = new Map([[from, 0]]);
  for (const [area, steps] of at) for (const { between: [a, b] } of ways) {
    const next = a === area ? b : b === area ? a : area;
    if (!at.has(next)) at.set(next, steps + 1);
  }
  return at.get(to) ?? Infinity;
}

/** Which areas are joined: a tree over them all, and the one more that makes the longest way round. */
function joins(areas: Areas, pick: Pick): Pair[] | Refused {
  const free = pairs(areas);
  shuffle(free, pick);
  const taken: Pair[] = [];
  for (const pair of free) if (waysApart(taken, ...pair.between) === Infinity) taken.push(pair);
  if (taken.length < areas.count - 1) return { refused: "an area shares no wall long enough for a way" };
  const loops = free.filter(pair => !taken.includes(pair)).map(pair => ({ pair, round: waysApart(taken, ...pair.between) }));
  if (loops.length === 0) return { refused: "no way round" };
  taken.push(loops.reduce((best, loop) => loop.round > best.round ? loop : best).pair);
  return taken;
}

/** One of `joined` to close and another to open in its place, neither joined nor `shut`, with every area still reached; null where
 * there is none. */
function exchange(
  areas: Areas, joined: readonly Pair[], shut: readonly Way[], pick: Pick,
): { readonly close: Pair; readonly open: Pair } | null {
  const others = pairs(areas).filter(({ between: [a, b] }) => ![...joined, ...shut].some(({ between: [c, d] }) => a === c && b === d));
  if (others.length === 0) return null;
  const open = others[pick(others.length)];
  const closing = joined.filter(close => waysApart([...joined.filter(pair => pair !== close), open], ...close.between) < Infinity);
  return closing.length > 0 ? { close: closing[pick(closing.length)], open } : null;
}

/** Opens every rock cell of a way through `areas` in `floor`, as far as the areas either side. */
function open(areas: Areas, floor: Uint8Array, { axis, line, low, width }: Site): void {
  for (let across = low; across < low + width; across++) for (const side of [-1, 1]) {
    for (let along = line; areaAt(areas, axis, along, across) === ROCK; along += side) floor[cellAt(areas.size, axis, along, across)] = 1;
  }
}

function pointOf(axis: "x" | "z", along: number, across: number): Point {
  return axis === "x" ? { x: along, z: across } : { x: across, z: along };
}

const middleOf = ({ low, width }: Site): number => low + (width - 1) / 2;

/** How many cells of its own area lie every way from a cell. */
function clearAbout(areas: Areas, x: number, z: number): number {
  const area = areas.of[z * areas.size + x];
  for (let reach = 1; ; reach++) for (let dz = -reach; dz <= reach; dz++) for (let dx = -reach; dx <= reach; dx++) {
    if (areas.of[(z + dz) * areas.size + x + dx] !== area) return reach - 1;
  }
}

/** Each area's bounds, and for its centre the cell with the most of it all round, the nearest to its middle of those. */
function roomsOf(areas: Areas): Room[] {
  return Array.from({ length: areas.count }, (_, id) => {
    const cells: Point[] = [];
    areas.of.forEach((area, cell) => {
      if (area === id) cells.push({ x: cell % areas.size, z: Math.floor(cell / areas.size) });
    });
    const xs = cells.map(cell => cell.x);
    const zs = cells.map(cell => cell.z);
    const min = { x: Math.min(...xs), z: Math.min(...zs) };
    const max = { x: Math.max(...xs), z: Math.max(...zs) };
    const middle = { x: (min.x + max.x) / 2, z: (min.z + max.z) / 2 };
    const score = (cell: Point) => clearAbout(areas, cell.x, cell.z) * areas.size - distance(cell, middle);
    return { id, min, max, centre: { ...cells.reduce((best, cell) => score(cell) > score(best) ? cell : best) } };
  });
}

/** Where the outer wall can be opened: the area inside, the wall's cell, and which way is out. */
interface Outer {
  readonly area: number;
  readonly at: Point;
  readonly axis: "x" | "z";
  readonly out: 1 | -1;
}

function outers(areas: Areas): Outer[] {
  return sites(areas, SHELL.arch, 1).filter(({ between }) => between.includes(ROCK)).flatMap(({ site, between }): Outer[] => {
    const { axis, line, low, width } = site;
    const out = between[0] === ROCK ? -1 : 1;
    // Nothing of the building stands in the way for as far as the floor beyond goes, and a wall about it.
    for (let n = 1; n <= SHELL.beyond + 1; n++) for (let across = low - 1; across <= low + width; across++) {
      if (areaAt(areas, axis, line + out * n, across) !== ROCK) return [];
    }
    return [{ area: Math.max(...between), at: pointOf(axis, line, middleOf(site)), axis, out }];
  });
}

/** The place `cells` further out than an opening of the outer wall, or further in where negative. */
function beyond({ at, axis, out }: Outer, cells: number): Point {
  return axis === "x" ? { x: at.x + out * cells, z: at.z } : { x: at.x, z: at.z + out * cells };
}

/** Opens the three cells across `opening`, `out` cells from its line. */
function openAt(floor: Uint8Array, size: number, opening: Outer, out: number): void {
  for (let aside = -1; aside <= 1; aside++) {
    const at = beyond(opening, out);
    at[other(opening.axis)] += aside;
    floor[at.z * size + at.x] = 1;
  }
}

/** The columns that stand in a building's wide ways, each as an obstacle and as a piece of the kit. */
export function columnsOf(ways: readonly Way[]) {
  return ways.filter(way => way.kind === "columns").flatMap((way, i) => {
    const count = way.width / SHELL.columns - 1;
    return Array.from({ length: count }, (_, n) => {
      const aside = (n - (count - 1) / 2) * SHELL.columns;
      const at = { ...way.at };
      at[other(way.axis)] += aside;
      return cryptFurnishing("column", `way.${i}.column.${n}`, at.x, at.z);
    });
  });
}

/** The place `out` cells outside the hole he came in by, the start being two inside it, and `aside` along the wall. */
export function byHole({ hole, start }: Shell, out: number, aside = 0): Point {
  const [x, z] = [(hole.x - start.x) / 2, (hole.z - start.z) / 2];
  return { x: hole.x + x * out + z * aside, z: hole.z + z * out + x * aside };
}

/** How a piece is turned that lies along the wall the hole is in. */
export const turnOfHole = ({ hole, start }: Shell): number => hole.x === start.x ? 0 : Math.PI / 2;

/** Whether `at` is on the bare ground outside the hole. */
export function outsideHole(shell: Shell, at: Point): boolean {
  for (let out = 1; out < SHELL.hole; out++) for (const aside of [-1, 0, 1]) {
    if (distance(byHole(shell, out, aside), at) < .5) return true;
  }
  return false;
}

/** The stones knocked in out of the hole, which lie inside it on either side where there is floor for them. */
function knocked(shell: Shell) {
  const { aside: far, inside } = SHELL.knocked;
  return [-1, 1].flatMap(side => {
    const under = [2, 3].flatMap(aside => [-1, -2].map(out => byHole(shell, out, side * aside)));
    if (!under.every(({ x, z }) => shell.floor[z * shell.size + x])) return [];
    const { x, z } = byHole(shell, -inside, side * far);
    return cryptFurnishing("cluster", `hole.cluster.${side}`, x, z, turnOfHole(shell));
  });
}

/** The stones of the hole he came in by and what closes a building's shut ways, as `columnsOf` gives its columns. */
export function closingsOf(shell: Shell) {
  return [...knocked(shell), ...shell.shut.flatMap((way, i) => closed(way, `shut.${i}`))];
}

/** A building as a map nobody is on, its gate shut and door 0, and every arch an open door, whatever is heaped in it. */
export function groundOf(shell: Shell, seed: number): DungeonMap {
  const arches = [...shell.ways.filter(way => way.kind === "arch"), ...shell.shut];
  return {
    seed, size: shell.size, floor: shell.floor, rooms: shell.rooms.map(room => ({ ...room })),
    doors: [
      { id: 0, point: { ...shell.gate.at }, axis: shell.gate.axis, open: false },
      ...arches.map((way, i) => ({ id: i + 1, point: { ...way.at }, axis: way.axis, open: true })),
    ],
    start: { ...shell.start }, exit: { ...shell.exit }, spawns: [],
    obstacles: [...columnsOf(shell.ways), ...closingsOf(shell)].map(({ obstacle }) => obstacle),
  };
}

/** The other areas with floor in sight of `room`'s middle. */
export function inSightOf(ground: DungeonMap, room: Room): Room[] {
  return ground.rooms.filter(({ id, min, max }) => {
    if (id === room.id) return false;
    let seen = 0;
    for (let z = min.z; z <= max.z; z++) for (let x = min.x; x <= max.x; x++) if (canSee(ground, room.centre, { x, z })) seen++;
    return seen >= SHELL.campSeenCells;
  });
}

/** Whether a camp in `room` would lie in the open to one who has just come in. */
const campFromStart = (ground: DungeonMap, room: Room): boolean => canSee(ground, ground.start, room.centre, SHELL.campHidden);

/** Whether a camp can go in `room`: clear all about its middle, and seen from other areas but not from the start. */
function campsite(ground: DungeonMap, areas: Areas, room: Room): boolean {
  return clearAbout(areas, room.centre.x, room.centre.z) >= SHELL.campClear && !campFromStart(ground, room)
    && inSightOf(ground, room).length >= SHELL.campSeen;
}

/** The area `at` is in, or null in a wall. */
function roomAt(shell: Shell, at: Point): number | null {
  return shell.rooms.find(({ min, max }) => at.x >= min.x && at.x <= max.x && at.z >= min.z && at.z <= max.z)?.id ?? null;
}

/** **Whether a building will do**, whichever layout made it: null, or why not. */
export function sound(shell: Shell): Refused | null {
  const ground = groundOf(shell, 0);
  const no = (refused: string): Refused => ({ refused });
  const inside = shell.floor.reduce((cells, cell) => cells + cell, 0) - SHELL.arch * (SHELL.beyond + 1 + SHELL.hole);
  if (inside < SHELL.floor.least || inside > SHELL.floor.most) return no(`${inside} m² of floor`);
  for (const { id, min, max } of shell.rooms) {
    let cells = 0;
    for (let z = min.z; z <= max.z; z++) for (let x = min.x; x <= max.x; x++) cells += shell.floor[z * shell.size + x];
    if (cells < SHELL.area.least || cells > SHELL.area.most) return no(`area ${id} is ${cells} m²`);
  }
  if (knocked(shell).length === 0) return no("no floor for the stones of the hole");
  if (!walkable(ground, shell.start, LEVEL.clearance)) return no("no room to stand at the start");
  for (const { id, centre } of shell.rooms) {
    const there = distance(centre, shell.start) === 0;
    if (!there && routeLength(ground, shell.start, centre, LEVEL.clearance) === null) return no(`no way to area ${id}`);
  }
  if (routeLength(ground, shell.start, shell.exit, LEVEL.clearance) === null) return no("no way out");
  const walk = routeLength(ground, shell.start, shell.gate.at, LEVEL.clearance);
  if (walk === null || walk < SHELL.walk) return no("the way out is too near");
  // Every area is reached, so one way more than a tree of them needs is a way round.
  if (shell.ways.length < shell.rooms.length) return no("no way round");
  if (shell.camp === roomAt(shell, shell.start)) return no("the camp is where he comes in");
  if (campFromStart(ground, shell.rooms[shell.camp])) return no("the camp is seen from the start");
  if (inSightOf(ground, shell.rooms[shell.camp]).length < SHELL.campSeen) return no("the camp is not seen from two areas");
  return null;
}

/**
 * **A building made of areas**: joins them, and draws its two ends and the place for its camp. The start stands two
 * cells inside a hole in an outer wall; the gate is in another area, far enough to walk; the camp is in a third.
 * A collapse and a barricade in `events` each close an arch, and another way is open in its place.
 */
export function shellOf(areas: Areas, events: ReadonlySet<EventName>, pick: Pick): Shell | Refused {
  const joined = joins(areas, pick);
  if ("refused" in joined) return joined;
  const floor = Uint8Array.from(areas.of, area => area === ROCK ? 0 : 1);
  const wayAt = ({ between, arches, columns }: Pair, kind: Way["kind"]): Way => {
    const from = kind === "columns" ? columns : arches;
    const site = from[pick(from.length)];
    open(areas, floor, site);
    return { between, kind, at: pointOf(site.axis, site.line, middleOf(site)), axis: site.axis, width: site.width };
  };
  const shut: ShutWay[] = [];
  const opened: Way[] = [];
  let standing: Pair[] = joined;
  for (const [event, by, kind] of [["collapse", "rubble", "breach"], ["barricade", "barricade", "arch"]] as const) {
    if (!events.has(event)) continue;
    const change = exchange(areas, standing, shut, pick);
    if (!change) return { refused: `no place for a ${event}` };
    shut.push({ ...wayAt(change.close, "arch"), by });
    opened.push(wayAt(change.open, kind));
    standing = standing.filter(pair => pair !== change.close);
  }
  const kindOf = ({ columns }: Pair) => columns.length > 0 && pick(SHELL.columnsOdds) === 0 ? "columns" : "arch";
  const ways = [...standing.map(pair => wayAt(pair, kindOf(pair))), ...opened];
  const rooms = roomsOf(areas);
  const openings = outers(areas);
  if (openings.length === 0) return { refused: "no straight outer wall" };
  const entry = openings[pick(openings.length)];
  const start = beyond(entry, -2);
  for (let n = 0; n < SHELL.hole; n++) openAt(floor, areas.size, entry, n);
  const gate = { at: start, axis: entry.axis };
  const ends = { size: areas.size, floor, rooms, ways, shut, camp: 0, start, hole: entry.at, gate, exit: start };
  const ground = groundOf(ends, 0);
  const walks = rooms.map(({ centre }) => routeLength(ground, start, centre, LEVEL.clearance) ?? 0);
  const far = openings.filter(({ area, at }) => area !== entry.area && walks[area] + distance(rooms[area].centre, at) >= SHELL.walk);
  if (far.length === 0) return { refused: "no way out far enough" };
  const way = far[pick(far.length)];
  const camps = rooms.filter(room => room.id !== entry.area && room.id !== way.area && campsite(ground, areas, room));
  if (camps.length === 0) return { refused: "nowhere for the camp" };
  for (let n = 0; n <= SHELL.beyond; n++) openAt(floor, areas.size, way, n);
  return { ...ends, camp: camps[pick(camps.length)].id, gate: { at: way.at, axis: way.axis }, exit: beyond(way, 2) };
}
