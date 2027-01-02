import { isFloor, type DungeonMap, type Point } from "./map.ts";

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
