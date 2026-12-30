import { CRYPT_ROOM_LOOK, type CryptArchetype, type CryptRoomKind } from "../crypt-archetypes.ts";
import type { CryptPlacement } from "../crypt-plan.ts";
import type { TorchPlacement } from "../dressing.ts";
import { shuffle, type Pick } from "../draws.ts";
import { cos, sin } from "../../../core/math/real.ts";
import { CRYPT_FURNITURE, cryptFurnishing } from "../../environment/furniture.ts";
import { LEVEL } from "../level.ts";
import { cellKey, isFloor, walkable, type DungeonMap, type DungeonObstacle, type Point, type Room } from "../map.ts";
import type { Way } from "./shell.ts";

/** Where furniture stands in a building of small areas, m, set by eye. */
const FURNISH = Object.freeze({
  /** Between a piece's back and its wall. */
  off: .05,
  /** Clear floor between two pieces. */
  apart: 1.4,
  /** Clear floor beside a way and about the start; that a way is still walked through is asked apart (`partsFloor`). */
  beside: .4,
  /** Between a piece and the wall cell a fire hangs on: nearer, and its light burns a white patch on the stone. */
  fire: .4,
  /** The thickest wall a way goes through. */
  through: 3,
  /** A burial area has a tomb to this much floor, m². */
  tomb: 20,
  /** A robbed tomb is turned this far from its wall, rad. */
  askew: .3,
  /** The benches stand this far from the camp's fire, and nothing else nearer than `clear`. */
  bench: 2.1,
  clear: 3,
});

/** A fire on the floor: its iron basket's width and height, and how high its flame and its light are, m. */
const FLOOR_FIRE = Object.freeze({ width: .8, height: .9, flame: .93, light: 1.35 });

type Piece = keyof typeof CRYPT_FURNITURE;
/** A rectangle on the floor: its middle, and its size along x and along z. */
interface Footprint extends Readonly<Point> {
  readonly width: number;
  readonly depth: number;
}

/** The clear floor between two footprints, m, along whichever of x and z they are farther apart; negative where they overlap. */
const between = (a: Footprint, b: Footprint): number =>
  Math.max(Math.abs(a.x - b.x) - (a.width + b.width) / 2, Math.abs(a.z - b.z) - (a.depth + b.depth) / 2);

/** What an area of each kind has against its walls, the camp's besides its fire. */
function piecesOf(kind: CryptRoomKind, floor: number): readonly Piece[] {
  switch (kind) {
    case "camp": return ["rack", "rack"];
    case "guard": return ["rack", "rack", "bench"];
    case "burial": return Array<Piece>(Math.max(1, Math.round(floor / FURNISH.tomb))).fill("tomb");
    case "chapel": return ["altar", "bench", "bench"];
    case "rootbound": return ["cluster", "cluster"];
    default: {
      const never: never = kind;
      throw new Error(`Unknown kind of crypt room: ${String(never)}`);
    }
  }
}

/** A floor cell with a wall behind it, and the unit step from the wall into the room. */
interface WallSpot {
  readonly at: Point;
  readonly out: Point;
}

const STEPS: readonly Point[] = [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }];

/** The turn that faces a piece along `out`. */
const turnTo = ({ x, z }: Point): number => x ? x * Math.PI / 2 : z > 0 ? 0 : Math.PI;

const cellsOf = ({ min, max }: Room): Point[] =>
  Array.from({ length: (max.x - min.x + 1) * (max.z - min.z + 1) }, (_, i) => {
    const across = max.x - min.x + 1;
    return { x: min.x + i % across, z: min.z + Math.floor(i / across) };
  });

/** Whether a body can stand in the middle of `cell`. */
const stands = (map: DungeonMap, cell: number): boolean =>
  walkable(map, { x: cell % map.size, z: Math.floor(cell / map.size) }, LEVEL.clearance);

/** The cells a body can walk to from the start. */
function reachedFrom(map: DungeonMap): ReadonlySet<number> {
  const reached = new Set([cellKey(map, map.start)]);
  for (const cell of reached) for (const { x, z } of STEPS) {
    const next = cell + z * map.size + x;
    if (!reached.has(next) && stands(map, next)) reached.add(next);
  }
  return reached;
}

/** **A building's furniture as it is stood**: each piece on the map as an obstacle and with the kit as a placement. */
export class Furnisher {
  readonly placements: CryptPlacement[] = [];
  /** Whether a tomb stands askew. */
  robbed = false;
  private readonly map: DungeonMap;
  private readonly pick: Pick;
  /** What is kept clear: the ways, the gate and the start. */
  private readonly clear: readonly Footprint[];
  /** The wall cells that hold a fire. */
  private readonly fires: readonly Footprint[];
  /** The floor that is walked to past the pieces stood so far. */
  private reached: ReadonlySet<number>;

  constructor(map: DungeonMap, ways: readonly Way[], torches: readonly TorchPlacement[], pick: Pick) {
    this.map = map;
    this.pick = pick;
    this.reached = reachedFrom(map);
    const gate = map.doors[0]!;
    this.clear = [
      ...[...ways, { at: gate.point, axis: gate.axis, width: 3 }].map(({ at, axis, width }) =>
        ({ x: at.x, z: at.z, width: axis === "x" ? FURNISH.through : width, depth: axis === "x" ? width : FURNISH.through })),
      { ...map.start, width: 1, depth: 1 },
    ];
    this.fires = torches.map(({ cell }) => ({ ...cell, width: 1, depth: 1 }));
  }

  /** Stands `kind`'s pieces with their backs to the walls of `room`, or, where it was `robbed`, its tombs askew. One that finds no
   * place is left out. */
  furnish(room: Room, kind: CryptRoomKind, robbed: boolean): void {
    const floor = cellsOf(room).filter(({ x, z }) => isFloor(this.map, x, z)).length;
    for (const piece of piecesOf(kind, floor)) {
      const [width, depth] = CRYPT_FURNITURE[piece];
      if (robbed && piece === "tomb") {
        const askew = (this.pick(2) * 2 - 1) * FURNISH.askew;
        const [c, s] = [cos(askew), Math.abs(sin(askew))];
        const spot = this.wallSpot(room, c * width + s * depth, s * width + c * depth);
        if (!spot) continue;
        this.stand(room, piece, spot.at, turnTo(spot.out) + askew);
        this.robbed = true;
        continue;
      }
      const spot = this.wallSpot(room, width, depth);
      if (spot) this.stand(room, piece, spot.at, turnTo(spot.out));
    }
  }

  /** The camp's fire in the middle of `room`, and up to two benches about it; null where the fire would close the way through. */
  camp(room: Room): TorchPlacement | null {
    if (this.partsFloor({ ...room.centre, width: FLOOR_FIRE.width, depth: FLOOR_FIRE.width })) return null;
    const fire = this.fire(room, room.centre, "camp");
    const [width, depth] = CRYPT_FURNITURE.bench;
    const sides = [...STEPS];
    shuffle(sides, this.pick);
    let benches = 0;
    for (const out of sides) {
      const at = { x: room.centre.x + out.x * FURNISH.bench, z: room.centre.z + out.z * FURNISH.bench };
      const there = { ...at, width: out.x ? depth : width, depth: out.x ? width : depth };
      // Each is judged with the one before it stood: two that leave a way each may leave none together.
      if (benches === 2 || !this.onFloor(there, room) || this.partsFloor(there)) continue;
      this.stand(room, "bench", at, turnTo(out));
      benches++;
    }
    return fire;
  }

  /** A fire on the floor by a wall of `room`, or null where there is no place for one. */
  brazier(room: Room, kind: CryptRoomKind): TorchPlacement | null {
    const spot = this.wallSpot(room, FLOOR_FIRE.width, FLOOR_FIRE.width);
    return spot && this.fire(room, spot.at, kind);
  }

  private fire(room: Room, at: Point, kind: CryptRoomKind): TorchPlacement {
    const { width, height, flame, light } = FLOOR_FIRE;
    const { x, z } = at;
    this.put({ id: `crypt.${room.id}.fire`, x, z, width, depth: width, height, blocksSight: false });
    const { color, intensity, shadow } = CRYPT_ROOM_LOOK[kind];
    return {
      kind: "floor", room: room.id, color, intensity, shadowIntensity: shadow,
      cell: { x: Math.round(x), z: Math.round(z) }, facing: { x: 0, z: 0 }, flame: { x, y: flame, z }, light: { x, y: light, z },
    };
  }

  private stand(room: Room, piece: Piece, { x, z }: Point, turn: number): void {
    const { placement, obstacle } = cryptFurnishing(piece, `crypt.${room.id}.${piece}.${this.map.obstacles!.length}`, x, z, turn);
    this.placements.push(placement);
    this.put(obstacle);
  }

  private put(obstacle: DungeonObstacle): void {
    this.map.obstacles = [...this.map.obstacles!, obstacle];
    this.reached = reachedFrom(this.map);
  }

  /** Where a piece `width` by `depth` can stand with its back to a wall of `room`, one of the places drawn. */
  private wallSpot(room: Room, width: number, depth: number): WallSpot | null {
    const half = Math.ceil(width / 2 - .5);
    const spots = cellsOf(room).flatMap((cell) => STEPS.flatMap((out): WallSpot[] => {
      for (let along = -half; along <= half; along++) {
        const front = { x: cell.x + out.z * along, z: cell.z + out.x * along };
        if (!isFloor(this.map, front.x, front.z) || isFloor(this.map, front.x - out.x, front.z - out.z)) return [];
      }
      const from = -.5 + FURNISH.off + depth / 2;
      return [{ at: { x: cell.x + out.x * from, z: cell.z + out.z * from }, out }];
    }));
    shuffle(spots, this.pick);
    return spots.find(({ at, out }) =>
      this.fits({ ...at, width: out.x ? depth : width, depth: out.x ? width : depth }, room)) ?? null;
  }

  /** Whether a piece can stand on `there`: on `room`'s floor, clear of all there is, and parting no floor from the rest. */
  private fits(there: Footprint, room: Room): boolean {
    if (!this.onFloor(there, room)) return false;
    const { obstacles } = this.map;
    if (this.clear.some((other) => between(there, other) < FURNISH.beside)) return false;
    if (obstacles!.some((other) => between(there, other) < FURNISH.apart)) return false;
    if (this.fires.some((fire) => between(there, fire) < FURNISH.fire)) return false;
    const camp = obstacles!.find(({ id }) => id === `crypt.${room.id}.fire`);
    return !(camp && between(there, camp) < FURNISH.clear - FLOOR_FIRE.width / 2) && !this.partsFloor(there);
  }

  private onFloor(there: Footprint, room: Room): boolean {
    const [halfX, halfZ] = [there.width / 2, there.depth / 2];
    for (let z = Math.round(there.z - halfZ); z <= Math.round(there.z + halfZ); z++) {
      for (let x = Math.round(there.x - halfX); x <= Math.round(there.x + halfX); x++) {
        if (!isFloor(this.map, x, z) || x < room.min.x || x > room.max.x || z < room.min.z || z > room.max.z) return false;
      }
    }
    return true;
  }

  /** Whether a piece on `there` would leave floor that a body could stand on and no longer walk to. */
  private partsFloor(there: Footprint): boolean {
    const { map } = this;
    const past = { ...map, obstacles: [...map.obstacles!, { id: "", ...there, height: 1, blocksSight: false }] };
    const reached = reachedFrom(past);
    return [...this.reached].some((cell) => !reached.has(cell) && stands(past, cell));
  }
}

/** What each area of a building is: the camp, and the other four kinds by turns, each drawn. */
export function kindsOf(rooms: readonly Room[], camp: number, pick: Pick): CryptArchetype[] {
  const kinds: CryptRoomKind[] = [];
  while (kinds.length < rooms.length) {
    const more: CryptRoomKind[] = ["guard", "burial", "chapel", "rootbound"];
    shuffle(more, pick);
    kinds.push(...more);
  }
  return rooms.map(({ id }) => ({ room: id, kind: id === camp ? "camp" : kinds[id]!, variant: 0, turn: 0 }));
}
