import type { Refused } from "../../core/refusal.ts";
/**
 * The Depths' level generator, after devilution's `Source/drlg_l1.cpp`.
 *
 * The level is laid out on a coarse grid of `LEVEL.block`-metre blocks and carved into the fine
 * grid the run reads, so every corridor and every arch is at least one block wide and a body never
 * meets a passage narrower than itself. The layout is a spine of rooms (`L5firstRoom`), rooms
 * branched off their sides depth first (`L5roomGen`), and walls with a gap drawn across the longer
 * rooms (`L5AddWall`), which split rooms into half-seen spaces. A layout that comes out too small is
 * thrown away and drawn again (`L5GetArea`).
 *
 * Anything drawn inside a room after carving, such as a dividing wall, is taken back
 * unless every corridor into that room is still a way through (`linksHold`). Carving is connected
 * by construction, and every link holding keeps it so.
 */
import { mulberry32 } from "../../core/math/rng.ts";
import { distance, isFloor, walkable, type Door, type DungeonMap, type Point, type Room } from "./map.ts";

/** The generator's table, frozen: a level rule is not a console dial. */
export const LEVEL = Object.freeze({
  blocks: 17,
  block: 3,
  /** The radius kept clear of rock about every place a body is asked to stand, and the one the level is proved joined at, m. */
  clearance: 0.65,
  roomMin: 2,
  roomMax: 4,
  corridorMax: 2,
  maxRooms: 11,
  minRooms: 6,
  branchChance: 0.75,
  branchDecay: 0.8,
  /** Room sizes tried on one side of a room before that side is given up. */
  attempts: 4,
  dividerChance: 0.6,
  /** A room this many blocks long, or longer, may be divided. At four, the only wall that leaves no side a
   * one-block strip is the middle one, which splits the room 6 | 5 cells. At three, nearly every wall leaves a strip
   * three cells deep beside the arch, often with no other way in. */
  dividerMinBlocks: 4,
  doorChance: 0.6,
  spawnCount: 8,
  /** Metres from the start a spawn must be. */
  spawnFromStart: 10,
  spawnSpacing: 2,
  /** The least walk from the start to the exit, m, cell to cell (`walkField`): a shorter layout is degenerate and
   * drawn again. */
  minExitPath: 24,
  /**
   * Layouts drawn per candidate: `levelCandidates` stops after `tries` x `candidates` of them, and
   * a seed none of whose layouts pass is refused.
   */
  tries: 40,
  /** Loops (`addLoops`): at most this many per level, each cutting at least `loopMinDetour` blocks of walking. */
  loops: 3,
  loopMinDetour: 6,
  /** A level needs at least one loop, or it is drawn again. */
  minLoops: 1,
  /** Levels drawn per seed; the best by `levelScore` is kept. */
  candidates: 12,
  /**
   * `levelScore`'s weights, set by eye with `scripts/dungeon/print-level.mjs`: a loop is
   * worth three dead ends, and 20 m more between start and exit is worth one loop.
   */
  score: Object.freeze({ loop: 3, deadEnd: 1, exitMetre: 0.15, room: 0.5 }),
});

/** A rectangle of blocks: `x`, `z` its lowest block, `w`, `d` its size along x and z. */
interface BlockRect {
  x: number;
  z: number;
  w: number;
  d: number
}
/** Which way a corridor leaves the room it grew from: 0 +x, 1 -x, 2 +z, 3 -z. */
type Heading = 0 | 1 | 2 | 3;
const STEP: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Room `a` grew room `b` through `corridor`, or, for a `loop`, `addLoops` opened `corridor` from `a`
 * at its low end to `b` at its high end. `door` indexes `map.doors`, or null.
 */
interface RoomLink {
  a: number;
  b: number;
  corridor: BlockRect;
  heading: Heading;
  door: number | null;
  loop: boolean
}
interface LevelMetrics {
  rooms: number;
  floorCells: number;
  exitPath: number;
  dividers: number;
  doors: number;
  /** The cycle rank, `links - rooms + 1`: every link holds and no two join the same rooms, so each counts. */
  loops: number;
  deadEnds: number;
  score: number;
}
interface Level {
  map: DungeonMap;
  /** `map.rooms[i]` as blocks. */
  roomBlocks: readonly BlockRect[];
  links: readonly RoomLink[];
  metrics: LevelMetrics;
}

interface Layout {
  rooms: BlockRect[];
  links: RoomLink[];
  open: Uint8Array
}

/** Fisher-Yates with the seeded generator. Never `Array.sort(random)`. */
const shuffled = <T>(items: readonly T[], random: () => number): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/**
 * The spine and branches (`L5firstRoom`, `L5roomGen`), on blocks. `open` holds 1 for a room block and 2 for a corridor
 * block. Every room keeps at least one solid block between itself and every other space, so two
 * rooms meet only through a corridor, and a corridor never runs alongside anything.
 */
function layRooms(random: () => number): Layout {
  const B = LEVEL.blocks;
  const open = new Uint8Array(B * B);
  const rooms: BlockRect[] = [];
  const links: RoomLink[] = [];
  const filled = (x: number, z: number) => x >= 0 && z >= 0 && x < B && z < B && open[z * B + x] !== 0;
  const within = (r: BlockRect) => r.x >= 1 && r.z >= 1 && r.x + r.w <= B - 1 && r.z + r.d <= B - 1;
  const clear = (r: BlockRect, margin: number) => {
    for (let z = r.z - margin; z < r.z + r.d + margin; z++)
      for (let x = r.x - margin; x < r.x + r.w + margin; x++) if (filled(x, z)) return false;
    return true;
  };
  const alongside = (r: BlockRect, alongX: boolean) => {
    for (let z = r.z; z < r.z + r.d; z++) for (let x = r.x; x < r.x + r.w; x++)
      if (alongX ? filled(x, z - 1) || filled(x, z + 1) : filled(x - 1, z) || filled(x + 1, z)) return true;
    return false;
  };
  const mark = (r: BlockRect, value: number) => {
    for (let z = r.z; z < r.z + r.d; z++) for (let x = r.x; x < r.x + r.w; x++) open[z * B + x] = value;
  };
  const side = () => LEVEL.roomMin + Math.floor(random() * (LEVEL.roomMax - LEVEL.roomMin + 1));

  const attach = (parent: number, heading: Heading): number | null => {
    const p = rooms[parent];
    const [dx, dz] = STEP[heading];
    for (let attempt = 0; attempt < LEVEL.attempts; attempt++) {
      const w = side();
      const d = side();
      const length = 1 + Math.floor(random() * LEVEL.corridorMax);
      // The corridor leaves from one block of the parent's side, and meets the new room somewhere
      // along the new room's facing side.
      const along = dx !== 0 ? p.z + Math.floor(random() * p.d) : p.x + Math.floor(random() * p.w);
      const offset = Math.floor(random() * (dx !== 0 ? d : w));
      let corridor: BlockRect;
      let room: BlockRect;
      if (dx > 0) {
        corridor = { x: p.x + p.w, z: along, w: length, d: 1 };
        room = { x: p.x + p.w + length, z: along - offset, w, d };
      } else if (dx < 0) {
        corridor = { x: p.x - length, z: along, w: length, d: 1 };
        room = { x: p.x - length - w, z: along - offset, w, d };
      } else if (dz > 0) {
        corridor = { x: along, z: p.z + p.d, w: 1, d: length };
        room = { x: along - offset, z: p.z + p.d + length, w, d };
      } else {
        corridor = { x: along, z: p.z - length, w: 1, d: length };
        room = { x: along - offset, z: p.z - length - d, w, d };
      }
      if (!within(room) || !within(corridor) || !clear(room, 1) || !clear(corridor, 0)
        || alongside(corridor, dx !== 0)) continue;
      mark(room, 1);
      mark(corridor, 2);
      rooms.push(room);
      links.push({ a: parent, b: rooms.length - 1, corridor, heading, door: null, loop: false });
      return rooms.length - 1;
    }
    return null;
  };

  const w = side();
  const d = side();
  const first = { x: Math.floor((B - w) / 2), z: Math.floor((B - d) / 2), w, d };
  mark(first, 1);
  rooms.push(first);
  // The spine: a room either side of the first, on one axis.
  const axis: Heading = random() < 0.5 ? 0 : 2;
  attach(0, axis);
  attach(0, (axis + 1) as Heading);
  // The branches, depth first: each side of each room may grow a room, less often the deeper it is.
  // `decay` is `LEVEL.branchDecay` to the room's depth, as a running product.
  const stack = rooms.map((_, room) => ({ room, decay: 1 }));
  while (stack.length > 0 && rooms.length < LEVEL.maxRooms) {
    const { room, decay } = stack.pop()!;
    const chance = LEVEL.branchChance * decay;
    for (const heading of shuffled<Heading>([0, 1, 2, 3], random)) {
      if (rooms.length >= LEVEL.maxRooms) break;
      if (random() >= chance) continue;
      const child = attach(room, heading);
      if (child !== null) stack.push({ room: child, decay: decay * LEVEL.branchDecay });
    }
  }
  return { rooms, links, open };
}

/**
 * Brogue's loop rule, on blocks. For each room block, look along +x and +z: if a run of one to
 * `corridorMax` rock blocks, with rock either side of it, ends in a block of a different room that
 * this room has no link to yet, that run is a candidate. Its worth is how many open blocks the
 * walk between its two ends takes now. The candidate saving the most walking is opened, the walks
 * are measured again (the new corridor shortens them), and this repeats up to `LEVEL.loops` times
 * while the best saves at least `LEVEL.loopMinDetour` blocks. No randomness: which loops a layout
 * gets follows from the layout.
 */
function addLoops(layout: Layout): void {
  const B = LEVEL.blocks;
  const owner = new Int16Array(B * B).fill(-1);
  layout.rooms.forEach((r, i) => {
    for (let z = r.z; z < r.z + r.d; z++) for (let x = r.x; x < r.x + r.w; x++) owner[z * B + x] = i;
  });
  const solid = (x: number, z: number) => x >= 0 && z >= 0 && x < B && z < B && layout.open[z * B + x] === 0;
  const linked = (a: number, b: number) => layout.links.some((l) => l.a === a && l.b === b || l.a === b && l.b === a);
  const walk = (from: number, to: number): number => {
    const steps = new Int16Array(B * B).fill(-1);
    const queue = [from];
    steps[from] = 0;
    for (let head = 0; head < queue.length; head++) {
      const at = queue[head];
      if (at === to) return steps[at];
      for (const [dx, dz] of STEP) {
        const x = at % B + dx;
        const z = Math.floor(at / B) + dz;
        const next = z * B + x;
        if (solid(x, z) || steps[next] >= 0) continue;
        steps[next] = steps[at] + 1;
        queue.push(next);
      }
    }
    return Infinity;
  };
  for (let added = 0; added < LEVEL.loops; added++) {
    let best: { from: number; to: number; gap: BlockRect; heading: Heading; saves: number } | null = null;
    for (let from = 0; from < B * B; from++) {
      if (owner[from] < 0) continue;
      const x0 = from % B;
      const z0 = Math.floor(from / B);
      for (const heading of [0, 2] as const) {
        const [dx, dz] = STEP[heading];
        let length = 0;
        while (length < LEVEL.corridorMax && solid(x0 + dx * (length + 1), z0 + dz * (length + 1))) length++;
        if (length === 0) continue;
        const ex = x0 + dx * (length + 1);
        const ez = z0 + dz * (length + 1);
        if (ex >= B || ez >= B) continue;
        const to = ez * B + ex;
        if (owner[to] < 0 || owner[to] === owner[from] || linked(owner[from], owner[to])) continue;
        const gap: BlockRect = dx ? { x: x0 + 1, z: z0, w: length, d: 1 } : { x: x0, z: z0 + 1, w: 1, d: length };
        let flanked = true;
        for (let t = 1; t <= length && flanked; t++) {
          const gx = x0 + dx * t;
          const gz = z0 + dz * t;
          flanked = dx ? solid(gx, gz - 1) && solid(gx, gz + 1) : solid(gx - 1, gz) && solid(gx + 1, gz);
        }
        if (!flanked) continue;
        const saves = walk(from, to) - (length + 1);
        if (saves >= LEVEL.loopMinDetour && (!best || saves > best.saves)) best = { from, to, gap, heading, saves };
      }
    }
    if (!best) return;
    for (let z = best.gap.z; z < best.gap.z + best.gap.d; z++)
      for (let x = best.gap.x; x < best.gap.x + best.gap.w; x++) layout.open[z * B + x] = 2;
    layout.links.push({ a: owner[best.from], b: owner[best.to], corridor: best.gap, heading: best.heading,
      door: null, loop: true });
  }
}

/** Rooms a body can only leave the way it came in, other than the start and the exit. */
function deadEnds(links: readonly RoomLink[], rooms: number, start: number, exit: number): number {
  let count = 0;
  for (let room = 0; room < rooms; room++) {
    if (room === start || room === exit) continue;
    if (links.filter((l) => l.a === room || l.b === room).length === 1) count++;
  }
  return count;
}

/** More loops, fewer dead ends, a longer way to the exit and more rooms score higher. */
function levelScore(m: Pick<LevelMetrics, "loops" | "deadEnds" | "exitPath" | "rooms">): number {
  const w = LEVEL.score;
  return w.loop * Math.min(m.loops, LEVEL.loops) - w.deadEnd * m.deadEnds + w.exitMetre * m.exitPath + w.room * m.rooms;
}

/** Every open block as `LEVEL.block` x `LEVEL.block` fine floor cells. */
function carve(open: Uint8Array): Uint8Array {
  const B = LEVEL.blocks;
  const k = LEVEL.block;
  const n = B * k;
  const floor = new Uint8Array(n * n);
  for (let bz = 0; bz < B; bz++) for (let bx = 0; bx < B; bx++) {
    if (!open[bz * B + bx]) continue;
    for (let z = bz * k; z < bz * k + k; z++) for (let x = bx * k; x < bx * k + k; x++) floor[z * n + x] = 1;
  }
  return floor;
}

/** 1 for each fine cell a body of `clearance` can stand on, among `cells` (default: all). */
function standingMask(map: DungeonMap, clearance = LEVEL.clearance, cells?: readonly number[]): Uint8Array {
  const n = map.size;
  const out = new Uint8Array(n * n);
  const test = (i: number) => {
    const x = i % n;
    const z = Math.floor(i / n);
    if (isFloor(map, x, z) && walkable(map, { x, z }, clearance)) out[i] = 1;
  };
  if (cells) for (const i of cells) test(i);
  else for (let i = 0; i < n * n; i++) test(i);
  return out;
}

/**
 * How many separate regions the cells a body of `clearance` can stand on form, joined the way
 * `findPath` joins them: four neighbours. Only cells inside `inside` count, if it is given.
 *
 * `findPath` also asks `clearSegment` of each step. Between two standing cells a unit step apart
 * that is always true, so it is not asked here: the distance from a point on an axis-aligned unit
 * step to an integer-centred cell is least at one of the step's ends, and both ends stand.
 * Skipping the sweep matters: callers run this
 * hundreds of times per seed.
 */
function standingComponents(map: DungeonMap, clearance = LEVEL.clearance, inside?: readonly BlockRect[]): number {
  const n = map.size;
  const k = LEVEL.block;
  const seen = new Uint8Array(n * n);
  let cells: number[] | undefined;
  if (inside) {
    cells = [];
    for (const r of inside)
      for (let z = r.z * k; z < (r.z + r.d) * k; z++) for (let x = r.x * k; x < (r.x + r.w) * k; x++) cells.push(z * n + x);
  }
  const stands = standingMask(map, clearance, cells);
  let components = 0;
  for (let start = 0; start < n * n; start++) {
    if (seen[start] || !stands[start]) continue;
    components++;
    seen[start] = 1;
    const queue = [start];
    while (queue.length > 0) {
      const at = queue.pop()!;
      const x = at % n;
      const z = Math.floor(at / n);
      for (const [dx, dz] of STEP) {
        const nx = x + dx;
        const nz = z + dz;
        const key = nz * n + nx;
        if (nx < 0 || nz < 0 || nx >= n || nz >= n || seen[key] || !stands[key]) continue;
        seen[key] = 1;
        queue.push(key);
      }
    }
  }
  return components;
}

/**
 * Whether every corridor into `room` is still a way through: its two rooms and the corridor are
 * one standing region. Anything drawn in a room is kept only if this holds.
 */
function linksHold(layout: Layout, map: DungeonMap, room: number): boolean {
  return layout.links.every((l) => (l.a !== room && l.b !== room) ||
    standingComponents(map, LEVEL.clearance, [layout.rooms[l.a], layout.rooms[l.b], l.corridor]) === 1);
}

/**
 * Walls across rooms (`L5AddWall`): one fine-cell wall across the room's long axis, with a gap one
 * block wide. The wall stands on a block boundary at least two blocks from either end, and takes its
 * cell from the side toward the room's middle, so each side is a half-room at least five cells deep
 * and never a strip one block wide beside the arch.
 * A wall is taken down unless `linksHold` -- which is what refuses one across a corridor mouth.
 * Returns how many walls stand.
 */
function divide(layout: Layout, map: DungeonMap, random: () => number): number {
  const k = LEVEL.block;
  const n = map.size;
  let placed = 0;
  layout.rooms.forEach((r, index) => {
    if (Math.max(r.w, r.d) < LEVEL.dividerMinBlocks || random() >= LEVEL.dividerChance) return;
    // A room long in x gets a wall that is a fine column; a room long in z gets a fine row.
    const acrossX = r.w >= r.d;
    const span = acrossX ? r.w : r.d;
    const other = acrossX ? r.d : r.w;
    const low = acrossX ? r.x : r.z;
    // Two blocks at least on each side: the wall stands on a boundary from the second to the last but one.
    const at = 2 + Math.floor(random() * (span - 3));
    const line = at * 2 <= span ? (low + at) * k : (low + at) * k - 1;
    const arch = Math.floor(random() * other);
    const from = (acrossX ? r.z : r.x) * k;
    const to = from + other * k;
    const cells: number[] = [];
    for (let t = from; t < to; t++) {
      if (t >= from + arch * k && t < from + arch * k + k) continue;
      cells.push(acrossX ? t * n + line : line * n + t);
    }
    for (const cell of cells) map.floor[cell] = 0;
    if (!linksHold(layout, map, index)) {
      for (const cell of cells) map.floor[cell] = 1;
      return;
    }
    placed++;
  });
  return placed;
}

/**
 * A door in the block of each chosen corridor nearest the room it leaves, closing the corridor's
 * whole width: `walkable` blocks 1.5 m plus the body's radius across a door's axis.
 */
function hang(links: RoomLink[], random: () => number): Door[] {
  const k = LEVEL.block;
  const doors: Door[] = [];
  for (const link of links) {
    if (random() >= LEVEL.doorChance) continue;
    const c = link.corridor;
    const [dx, dz] = STEP[link.heading];
    const bx = dx < 0 ? c.x + c.w - 1 : c.x;
    const bz = dz < 0 ? c.z + c.d - 1 : c.z;
    link.door = doors.length;
    doors.push({ id: doors.length, axis: dx !== 0 ? "x" : "z", open: false,
      point: { x: bx * k + 1, z: bz * k + 1 } });
  }
  return doors;
}

/**
 * Steps on foot from `from` to every fine cell for a body of `clearance`, searched as `findPath`
 * searches (four neighbours, one metre each), and -1 where it cannot go. Doors are ignored, as
 * they open. One search serves every room, where `findPath` would be asked once per room with an
 * open list that is a linear scan. `findPath` also pulls its route straight afterwards, so a
 * hero walks a little less than this.
 */
function walkField(map: DungeonMap, from: Point, clearance = LEVEL.clearance): Int32Array {
  const n = map.size;
  const steps = new Int32Array(n * n).fill(-1);
  const start = Math.round(from.z) * n + Math.round(from.x);
  const stands = standingMask(map, clearance);
  steps[start] = 0;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head];
    const x = at % n;
    const z = Math.floor(at / n);
    for (const [dx, dz] of STEP) {
      const nx = x + dx;
      const nz = z + dz;
      const key = nz * n + nx;
      if (nx < 0 || nz < 0 || nx >= n || nz >= n || steps[key] >= 0 || !stands[key]) continue;
      steps[key] = steps[at] + 1;
      queue.push(key);
    }
  }
  return steps;
}

/** The standing cell within `bounds` nearest `target`, or null if none stands. */
function standingNear(map: DungeonMap, bounds: { min: Point; max: Point }, target: Point): Point | null {
  let best: Point | null = null;
  let off = Infinity;
  for (let z = bounds.min.z; z <= bounds.max.z; z++) for (let x = bounds.min.x; x <= bounds.max.x; x++) {
    if (!isFloor(map, x, z) || !walkable(map, { x, z }, LEVEL.clearance)) continue;
    const d = distance({ x, z }, target);
    if (d < off) {
      off = d;
      best = { x, z };
    }
  }
  return best;
}

/** Each room's fine bounds, and as its centre the standing cell nearest its middle. */
function roomsOf(layout: Layout, map: DungeonMap): Room[] {
  const k = LEVEL.block;
  return layout.rooms.map((r, id) => {
    const min = { x: r.x * k, z: r.z * k };
    const max = { x: (r.x + r.w) * k - 1, z: (r.z + r.d) * k - 1 };
    const centre = standingNear(map, { min, max }, { x: (min.x + max.x) / 2, z: (min.z + max.z) / 2 });
    // Unreachable: `linksHold` keeps every room one standing region.
    if (!centre) throw new Error(`room ${id} has nowhere to stand`);
    return { id, centre, min, max };
  });
}

/** Spawns, one per room round the rooms in a shuffled order, until there are enough. */
function spawnsFor(map: DungeonMap, startRoom: number, random: () => number): Point[] {
  const spawns: Point[] = [];
  const pools = shuffled(map.rooms.filter((r) => r.id !== startRoom), random).map((r) => {
    const cells: Point[] = [];
    for (let z = r.min.z; z <= r.max.z; z++) for (let x = r.min.x; x <= r.max.x; x++) {
      const p = { x, z };
      if (isFloor(map, x, z) && walkable(map, p, LEVEL.clearance) && distance(p, map.start) > LEVEL.spawnFromStart) cells.push(p);
    }
    return cells;
  });
  for (let round = 0; round < LEVEL.spawnCount && spawns.length < LEVEL.spawnCount; round++) {
    for (const pool of pools) {
      if (spawns.length >= LEVEL.spawnCount) break;
      const free = pool.filter((p) => spawns.every((s) => distance(s, p) >= LEVEL.spawnSpacing));
      if (free.length > 0) spawns.push(free[Math.floor(random() * free.length)]);
    }
  }
  return spawns;
}

/** One layout drawn from `random`, or null if it fails a rule and another must be drawn. */
function drawLevel(seed: number, random: () => number): Level | null {
  const layout = layRooms(random);
  if (layout.rooms.length < LEVEL.minRooms) return null;
  addLoops(layout);
  const loops = layout.links.length - layout.rooms.length + 1;
  if (loops < LEVEL.minLoops) return null;
  const size = LEVEL.blocks * LEVEL.block;
  const map: DungeonMap = { seed: seed >>> 0, size, floor: carve(layout.open), rooms: [], doors: [],
    start: { x: 0, z: 0 }, exit: { x: 0, z: 0 }, spawns: [] };
  const dividers = divide(layout, map, random);
  map.doors = hang(layout.links, random);
  map.rooms = roomsOf(layout, map);
  const degree = map.rooms.map((r) => layout.links.filter((l) => l.a === r.id || l.b === r.id).length);
  const leaves = map.rooms.filter((r) => degree[r.id] === 1);
  const startRoom = leaves.length > 0 ? leaves[Math.floor(random() * leaves.length)] : map.rooms[0];
  map.start = { ...startRoom.centre };
  const field = walkField(map, map.start);
  let exitRoom = -1;
  let exitPath = -1;
  for (const room of map.rooms) {
    if (room === startRoom) continue;
    const walked = field[room.centre.z * size + room.centre.x];
    if (walked > exitPath) {
      exitPath = walked;
      exitRoom = room.id;
    }
  }
  if (exitRoom < 0) throw new Error(`seed ${seed >>> 0}: the start reaches no other room`);
  if (exitPath < LEVEL.minExitPath) return null;
  map.exit = { ...map.rooms[exitRoom].centre };
  map.spawns = spawnsFor(map, startRoom.id, random);
  if (map.spawns.length < LEVEL.spawnCount) return null;
  const rooms = map.rooms.length;
  const dead = deadEnds(layout.links, rooms, startRoom.id, exitRoom);
  return {
    map, roomBlocks: layout.rooms, links: layout.links,
    metrics: { rooms, floorCells: map.floor.reduce((sum, cell) => sum + cell, 0),
      exitPath, dividers, doors: map.doors.length, loops, deadEnds: dead,
      score: levelScore({ loops, deadEnds: dead, exitPath, rooms }) },
  };
}

/** Every candidate a seed draws, in the order drawn. `generateLevel` keeps the best of these. */
export function levelCandidates(seed: number): Level[] {
  const random = mulberry32(seed);
  const out: Level[] = [];
  for (let attempt = 0; attempt < LEVEL.tries * LEVEL.candidates && out.length < LEVEL.candidates; attempt++) {
    const level = drawLevel(seed, random);
    if (level) out.push(level);
  }
  return out;
}

/** The level for a seed: the best-scoring of its candidates, the first of them on a tie. */
export function generateLevel(seed: number): Level | Refused {
  const candidates = levelCandidates(seed);
  if (candidates.length === 0) return { refused: `no level for seed ${seed >>> 0}` };
  return candidates.reduce((best, level) => level.metrics.score > best.metrics.score ? level : best);
}

/**
 * The level as text, two characters a cell so it reads square in a terminal: `##` wall, `. ` floor,
 * `||` or `==` a door (its plane), `S ` start, `E ` exit, `e ` a spawn, blank rock. Row 0 is z = 0.
 */
export function levelRows(map: DungeonMap): string[] {
  const n = map.size;
  const marks = new Map<number, string>();
  const key = (p: Point) => Math.round(p.z) * n + Math.round(p.x);
  for (const door of map.doors) for (let t = -1; t <= 1; t++) {
    marks.set(key(door.axis === "x" ? { x: door.point.x, z: door.point.z + t } : { x: door.point.x + t, z: door.point.z }),
      door.axis === "x" ? "||" : "==");
  }
  for (const spawn of map.spawns) marks.set(key(spawn), "e ");
  marks.set(key(map.start), "S ");
  marks.set(key(map.exit), "E ");
  const rows: string[] = [];
  for (let z = 0; z < n; z++) {
    let row = "";
    for (let x = 0; x < n; x++) {
      const floorHere = isFloor(map, x, z);
      const wall = !floorHere && [-1, 0, 1].some((dx) => [-1, 0, 1].some((dz) => isFloor(map, x + dx, z + dz)));
      row += marks.get(z * n + x) ?? (floorHere ? ". " : wall ? "##" : "  ");
    }
    rows.push(row);
  }
  return rows;
}
