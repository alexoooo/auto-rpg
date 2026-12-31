import { isFloor, type DungeonMap, type Point } from "./map.ts";
import { cos, hypot, sin } from "../../core/math/real.ts";

/** What the fog mask holds for a cell: never seen, seen before, in sight now. A numeric setting: the bytes are an
 * encoding, which the shader reads as none, half and all. */
const FOG = Object.freeze({ unexplored: 0, remembered: 128, visible: 255 });

/**
 * How the fog shader reads the mask. A fragment reads from a
 * point pulled `pull` metres back along its normal, into the solid it belongs to: a wall face, on a cell's edge,
 * 0.3 m into its wall cell; a door's broad face, 0.175 m off its cell's centre, to within 0.025 of it; a floor or
 * a top where it lies. Whether it is drawn at all is the mask of the cell that point is in, unfiltered, so no
 * pixel shows ground the fog hides. Bilinear brightness blends remembered ground; a separate known-coverage
 * interpolation fades to black inside the reveal edge. A half-cell pull would tint a door from behind it.
 * Both are numeric settings: where to read, and what counts as more than nothing.
 */
export const FOG_SAMPLE = Object.freeze({ pull: 0.2, drawnFrom: 0.02 });

/**
 * One byte per cell, row-major like `map.floor`, for the fog shader to sample. A floor cell is visible,
 * remembered or unexplored. A rock cell shows as much as the brightest floor cell among its eight
 * neighbours, so a wall appears cell by cell beside explored ground.
 */
export function fogMask(map: DungeonMap, visible: ReadonlySet<number>, explored: ReadonlySet<number>,
  into = new Uint8Array(map.size * map.size)): Uint8Array {
  const floorValue = (key: number) =>
    visible.has(key) ? FOG.visible : explored.has(key) ? FOG.remembered : FOG.unexplored;
  for (let z = 0; z < map.size; z++) for (let x = 0; x < map.size; x++) {
    const key = z * map.size + x;
    if (map.floor[key] === 1) {
      into[key] = floorValue(key);
      continue;
    }
    let brightest: number = FOG.unexplored;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++)
      if ((dx || dz) && isFloor(map, x + dx, z + dz)) brightest = Math.max(brightest, floorValue((z + dz) * map.size + x + dx));
    into[key] = brightest;
  }
  // A closed door blocks sight, so its own cells are never seen; like a wall, it shows as its brightest neighbour.
  // Those cells are floor, and their 0.98 m tiles are drawn with the 0.35 m door: a strip of plain floor shows past
  // its far side, which tells nobody anything the door did not.
  for (const door of map.doors) if (!door.open) for (const cell of doorCells(door)) {
    const key = cell.z * map.size + cell.x;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++)
      if (isFloor(map, cell.x + dx, cell.z + dz)) into[key] = Math.max(into[key], floorValue((cell.z + dz) * map.size + cell.x + dx));
  }
  // An opaque furnishing cannot see its own centre either. Show its occupied cells
  // from the surrounding floor, just like a wall; otherwise the column AND its
  // paving disappear as an isolated black square in a completely explored room.
  for(const o of map.obstacles??[])if(o.blocksSight){
    const minX=Math.max(0,Math.floor(o.x-o.width/2+.5));
    const maxX=Math.min(map.size-1,Math.floor(o.x+o.width/2+.5));
    const minZ=Math.max(0,Math.floor(o.z-o.depth/2+.5));
    const maxZ=Math.min(map.size-1,Math.floor(o.z+o.depth/2+.5));
    let brightest=0;
    for(let z=minZ-1;z<=maxZ+1;z++)for(let x=minX-1;x<=maxX+1;x++)
      if(isFloor(map,x,z)&&(x<minX||x>maxX||z<minZ||z>maxZ))brightest=Math.max(brightest,floorValue(z*map.size+x));
    for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++)
      if(isFloor(map,x,z))into[z*map.size+x]=Math.max(into[z*map.size+x],brightest);
  }
  return into;
}

/** The cells a door's box stands in: 0.35 m thick along its axis, the way through it, and three cells long across it
 * (`buildDungeonWorld`). */
export function doorCells(door: DungeonMap["doors"][number]): Point[] {
  return [-1, 0, 1].map(i => door.axis === "x" ? { x: door.point.x, z: door.point.z + i } : { x: door.point.x + i, z: door.point.z });
}

/** How tall a wall stands, m, its collider and its drawn skin alike. */
export const WALL_HEIGHT = 2.8;

/**
 * How what stands between the camera and a fighter is seen through, a wall, a pillar or a tomb alike, set by eye. The
 * shader drops a share of its pixels by a 4x4 ordered dither; the share is greatest where it covers the fighter's body on
 * screen and falls smoothly to none at the rim of an oval around it, so the opening has no edge. The hero's shows a bit
 * of the room around them too, so it is wide and most of its radius is the fade. Its heart keeps half the stone, as a
 * checkerboard: a wall only partly transparent makes it obvious that somebody is behind it, where one nearly gone reads
 * as no wall.
 */
export const CUT_AWAY = Object.freeze({
  /** The oval's centre above the fighter's feet: the middle of the body. */
  centre: 0.9,
  /** The oval's half-width and half-height on screen, in metres at the hero: the body and about a body-length either
   * side, and the whole of a wall in front of the hero at pitch 30. */
  across: 3.6, up: 3.2,
  /** Out to this share of the oval's radius the drop is full; beyond it, it falls to none at the rim, so four fifths
   * of the radius are a visible fade. */
  soft: 0.2,
  /** Everybody else's oval: `scale` times as wide and high, which is the body alone, so that a bench at its feet stays whole, and
   * full out to `soft` of its radius. */
  others: Object.freeze({ scale: 0.32, soft: 0.6 }),
  /** For how many fighters at once, the hero among them: what the shader works through for each pixel. */
  fighters: 8,
  /** The share dropped at the oval's heart: 8 of 16 pixels, which the dither draws as a checkerboard. */
  most: 0.5,
  /** A wall behind the hero hides nothing: the drop rises from none to full over this far toward the camera. A wall
   * the hero is pressed against has its face 0.28 m off a human's centre, toward a camera square to it: at 0.32 that
   * is 0.957 of the full drop, which the 4x4 dither draws as the full 8 of 16 pixels. A 2 cm step changes the share by
   * at most 0.03 / `ahead` of `most`: a tenth of it at 0.30. */
  ahead: 0.32,
  /** A wall's foot stays whole below the first height and is fully in the cut above the second: the footprint reads. */
  foot: Object.freeze([0.1, 0.5] as const),
});

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A fighter who is seen through what stands before them: where they stand, how large their oval is, as a share of `CUT_AWAY`'s, and
 * out to what share of its radius the drop is full. */
export interface SeenThrough extends Point {
  readonly scale: number;
  readonly soft: number;
}

/** Who is seen through what stands before them: the hero at `hero`, and those of `others` nearest the hero. */
export function seenThrough(hero: Point, others: readonly Point[]): SeenThrough[] {
  const off = ({ x, z }: Point) => hypot(x - hero.x, z - hero.z);
  const nearest = [...others].sort((a, b) => off(a) - off(b)).slice(0, CUT_AWAY.fighters - 1);
  return [{ x: hero.x, z: hero.z, scale: 1, soft: CUT_AWAY.soft }, ...nearest.map(({ x, z }) => ({ x, z, ...CUT_AWAY.others }))];
}

/**
 * The share of the pixels at `at` that the cut-away drops, 0 to `CUT_AWAY.most`, for the `fighters` who are seen through what
 * stands before them, with the camera at `pitch` and standing `toward` of them (`cameraToward` of its azimuth). The shader in
 * `fog-plugin.ts` is the same rule: change both.
 */
export function cutAway(fighters: readonly SeenThrough[], at: { x: number; y: number; z: number }, pitch: number, toward: Point): number {
  let open = 0;
  for (const { x, z, scale, soft } of fighters) {
    const dx = at.x - x;
    const dz = at.z - z;
    const along = dx * toward.x + dz * toward.z;
    const across = dx * toward.z - dz * toward.x;
    const up = (at.y - CUT_AWAY.centre) * cos(pitch) - along * sin(pitch);
    const r = hypot(across / CUT_AWAY.across, up / CUT_AWAY.up) / scale;
    open = Math.max(open, (1 - smoothstep(soft, 1, r)) * smoothstep(0, CUT_AWAY.ahead, along));
  }
  return CUT_AWAY.most * open * smoothstep(CUT_AWAY.foot[0], CUT_AWAY.foot[1], at.y);
}

/** A rock cell with floor among its eight neighbours: where a wall stands, and a collider with it. */
export function boundary(map: DungeonMap, x: number, z: number): boolean {
  return !isFloor(map, x, z) && [-1, 0, 1].some(dx => [-1, 0, 1].some(dz => isFloor(map, x + dx, z + dz)));
}

export type WallFace = "top" | "x+" | "x-" | "z+" | "z-";
interface WallQuad {
  cell: Point;
  face: WallFace
}
const SIDE_FACES = Object.freeze([
  { face: "x+", dx: 1, dz: 0 }, { face: "x-", dx: -1, dz: 0 }, { face: "z+", dx: 0, dz: 1 }, { face: "z-", dx: 0, dz: -1 },
] as const);

/**
 * The outer skin of the wall colliders, one quad at a time: a top on every boundary cell, and a side on each face
 * that does not meet another boundary cell. Faces into solid rock are kept: rock beyond the boundary is drawn as
 * nothing, so such a face can be seen past it.
 */
export function wallSurface(map: DungeonMap): WallQuad[] {
  const quads: WallQuad[] = [];
  for (let z = 0; z < map.size; z++) for (let x = 0; x < map.size; x++) {
    if (!boundary(map, x, z)) continue;
    quads.push({ cell: { x, z }, face: "top" });
    for (const { face, dx, dz } of SIDE_FACES) if (!boundary(map, x + dx, z + dz)) quads.push({ cell: { x, z }, face });
  }
  return quads;
}
