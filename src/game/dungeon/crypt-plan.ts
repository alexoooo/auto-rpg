import { CRYPT_ROOM_LOOK, type CryptArchetype } from "./crypt-archetypes.ts";
import { isFloor, type DungeonMap, type Point } from "./map.ts";
import type { TorchPlacement } from "./dressing.ts";
import type { KitPlacement } from "../environment/furniture.ts";

/** Footprints used by deterministic packing and its coverage checks. */
const CRYPT_PAVING: Readonly<Record<string, readonly [number,number]>> = {
  paving0:[1,1],paving1:[1,1],paving2:[1,1],paving3:[1,1],
  'slabs-long':[2,1],'slabs-large':[2,2],'slabs-broken':[2,2],'slabs-fractured':[1,1],
};
export type CryptPlacement = KitPlacement;
export interface CryptRoomPlan {
  map: DungeonMap;
  archetypes: CryptArchetype[];
  placements: CryptPlacement[];
  torches: TorchPlacement[];
  bounds: { min: Point; max: Point };
  damp: Point[];
  /** Earth walked in over the floor, along the lines from each point to the next; none where empty. It comes in by a hole in the outer
   * wall, whose middle is the second point. The first is on bare ground, a cell outside it. */
  track: Point[];
}

/** The odds the dressing draws against, where a room's kind does not give its own, set by eye. */
const CRYPT_ODDS = Object.freeze({
  /** Outside every room, a cell's paving is first tried as a large slab below this draw. */
  largeSlab: .30,
  /** The draw a cell that is not a large slab is tried against: a broken slab below it, a long one above it. */
  brokenSlab: .12,
  /** A slab that does not fit gives way to one cell: a fractured slab, or else plain paving. */
  fractured: .12,
  /** Scatter on a floor cell of a damp room. */
  dampScatter: .18,
  /** A niche in a stretch of wall outside every room. */
  corridorNiche: .12,
  /** A wall cell with no pier takes a panel, or else a repair. */
  panel: .55,
  /** A straight wall cell is dressed with its pier, panel or repair, or else left plain. */
  detail: .78,
  /** Roots on a wall cell outside every room. */
  corridorRoots: .15,
  /** Roots on the floor before a wall cell of a damp room. */
  floorRoots: .75,
  /** Roots again on each wall cell of a rootbound room. */
  rootboundRoots: .55,
});

/** Where the dressing stands its pieces, set by eye. */
const CRYPT_DRESS = Object.freeze({
  /** The kit's plain pavings, `paving0` up. */
  pavings: 4,
  /** A pier stands on every cell along a wall whose place divides by this. */
  pierEvery: 3,
  /** Scatter lies this far before its niche, m. */
  scatterOut: .85,
  /** A guard room's two banners hang this far either side of its middle, m. */
  bannerAside: 2.7,
});

/** A room's torches, set by eye. */
const CRYPT_TORCH = Object.freeze({
  /** Torches a room. */
  count: 2,
  /** Two of them stand no nearer than this share of the room's shorter side. */
  spacing: .65,
  /** Of two wall cells as far from the room's middle, the one on the wall along z is taken first: the other counts
   * as this much farther, cells. */
  alongX: .1,
  /** The flame stands this far out from its rock cell's centre, and this high, m. */
  flameOut: .65,
  /** A niche's flame stands before its memorial tablet; its basket clears the tablet's face. */
  nicheFlameOut: .15,
  /** The lower flame remains visible beneath the niche arch in the elevated camera. */
  nicheHeight: 1.55,
  height: 2.05,
  /** The damp under a torch lies this far beyond its light, m. */
  dampOut: 1.4,
});

/** A rock cell that floor touches, and the way its face looks: toward the floor cell that found it last. */
interface WallFace {
  x: number;
  z: number;
  nx: number;
  nz: number
}
/** The rock cells that floor touches, in the order the floor first found each. */
type WallFaces = Map<string, WallFace>;
/** A wall hides the floor this near behind it from a camera that looks at its face, cells: by its height, at the camera's pitch. */
const HIDDEN = 5;
/** Whether the wall cell at (`x`, `z`), whose face looks along (`nx`, `nz`), hides floor behind it: a thin wall, with an area on its
 * other side. */
export function hidesFloor(map: DungeonMap, { x, z, nx, nz }: WallFace): boolean {
  for (let back = 1; back <= HIDDEN; back++) if (isFloor(map, x - nx * back, z - nz * back)) return true;
  return false;
}
const faceKey = (x: number, z: number): string => `${x},${z}`;

/** What the steps of the dressing share: the map, the decoration's one stream of draws, and the pieces placed so
 * far. Each step draws and places in its own fixed order, and the steps run in theirs. */
interface Dressing {
  readonly map: DungeonMap;
  readonly art: () => number;
  readonly archetypes: readonly CryptArchetype[];
  readonly placements: CryptPlacement[];
}

function put(d: Dressing, piece: string, x: number, z: number, turn = 0): void {
  d.placements.push({ piece, x, z, turn });
}

/** The look of the room a cell is in, or is against the wall of; none in a corridor. */
function lookAt(d: Dressing, x: number, z: number) {
  const room = d.map.rooms.find(r => x >= r.min.x - 1 && x <= r.max.x + 1 && z >= r.min.z - 1 && z <= r.max.z + 1);
  const type = d.archetypes.find(a => a.room === room?.id);
  return type ? CRYPT_ROOM_LOOK[type.kind] : undefined;
}

/** Paves every floor cell once, with the largest slab drawn that fits, and scatters the damp rooms' floors. */
function pavement(d: Dressing): void {
  const { map: { size, floor, rooms }, art } = d;
  const paved = new Set<number>();
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    if (!floor[z * size + x]) continue;
    if (!paved.has(z * size + x)) {
      const room = rooms.find(r => x >= r.min.x && x <= r.max.x && z >= r.min.z && z <= r.max.z);
      const type = d.archetypes.find(a => a.room === room?.id);
      const roll = art();
      const turn = art() < .5 ? 0 : Math.PI / 2;
      const largeSlab = type ? CRYPT_ROOM_LOOK[type.kind].largeSlab : CRYPT_ODDS.largeSlab;
      let piece = roll < largeSlab ? "slabs-large" : (roll-largeSlab)/(1-largeSlab) < CRYPT_ODDS.brokenSlab ? "slabs-broken" : "slabs-long";
      let [width, depth] = CRYPT_PAVING[piece];
      if (turn) [width, depth] = [depth, width];
      // A slab fits on unpaved floor that does not run out of the room it starts in.
      const cells = Array.from({ length: depth }, (_, dz) => Array.from({ length: width }, (_, dx) => ({ x: x + dx, z: z + dz }))).flat();
      const fits = cells.every(p => p.x < size && p.z < size && floor[p.z * size + p.x] && !paved.has(p.z * size + p.x)
        && (!room || (p.x <= room.max.x && p.z <= room.max.z)));
      if (!fits) {
        width = depth = 1;
        piece = art() < CRYPT_ODDS.fractured ? "slabs-fractured" : "paving" + Math.floor(art() * CRYPT_DRESS.pavings);
      }
      put(d, piece, x + (width - 1) / 2, z + (depth - 1) / 2, turn);
      for (let dz = 0; dz < depth; dz++) for (let dx = 0; dx < width; dx++) paved.add((z + dz) * size + x + dx);
    }
    if (lookAt(d, x, z)?.damp && art() < CRYPT_ODDS.dampScatter) put(d, "scatter", x, z);
  }
}

/** Every rock cell that floor touches. A cell found again keeps its place in the order and takes the later face. */
function wallFaces(map: DungeonMap): WallFaces {
  const { size, floor } = map;
  const faces: WallFaces = new Map();
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    if (!floor[z * size + x]) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!floor[(z + dz) * size + x + dx]) faces.set(faceKey(x + dx, z + dz), { x: x + dx, z: z + dz, nx: -dx, nz: -dz });
    }
  }
  return faces;
}

/** -1 or 1 where the wall turns toward the floor on that side of `face`, an inside corner; 0 where it runs on. */
function cornerSide(map: DungeonMap, faces: WallFaces, face: WallFace): number {
  for (const sign of [-1, 1]) {
    const x = face.x + face.nx + face.nz * sign;
    const z = face.z + face.nz - face.nx * sign;
    if (!map.floor[z * map.size + x] && faces.has(faceKey(x, z))) return sign;
  }
  return 0;
}

/** Niches occupy three straight wall cells. The guard hall keeps an alcove on the entrance half of its left wall.
 * Returns the niches and the cells they took. */
function niches(d: Dressing, faces: WallFaces): { niches: CryptPlacement[]; taken: Set<string> } {
  const taken = new Set<string>();
  const placed: CryptPlacement[] = [];
  const guard=d.map.rooms.find(r=>d.archetypes.some(a=>a.room===r.id&&a.kind==="guard"));
  const recessZ=guard ? Math.max(guard.min.z+2,guard.centre.z-4) : 0;
  const guardAlcove=(p:WallFace)=>!!guard&&p.x===guard.min.x-1&&p.z===recessZ;
  const ordered=[...faces.values()].sort((a,b)=>Number(guardAlcove(b))-Number(guardAlcove(a)));
  for (const face of ordered) {
    const {x,z,nx,nz}=face;
    const alongX = nz;
    const alongZ = -nx;
    const span = [-1, 0, 1].map(i => faces.get(faceKey(x + alongX * i, z + alongZ * i)));
    const straight = !span.some(p => !p || p.nx !== nx || p.nz !== nz || cornerSide(d.map, faces, p) !== 0 || taken.has(faceKey(p.x, p.z)));
    if (!straight || (!guardAlcove(face) && d.art() > (lookAt(d, x, z)?.niches ?? CRYPT_ODDS.corridorNiche))) continue;
    if (hidesFloor(d.map, face)) continue;
    put(d, "niche", x, z, Math.atan2(nx, nz));
    placed.push(d.placements.at(-1)!);
    for (const p of span) taken.add(faceKey(p!.x, p!.z));
  }
  return { niches: placed, taken };
}

/** Dresses every wall cell no niche took: a corner, a pier, a panel, a repair or plain wall, and its roots. */
function walls(d: Dressing, faces: WallFaces, taken: ReadonlySet<string>): void {
  const { art } = d;
  for (const face of faces.values()) {
    const { x, z, nx, nz } = face;
    if (taken.has(faceKey(x, z))) continue;
    const corner = cornerSide(d.map, faces, face);
    const look = lookAt(d, x, z);
    const turn = Math.atan2(nx, nz);
    const pier = Math.abs(nx ? z : x) % CRYPT_DRESS.pierEvery === 0;
    const detail = pier ? "wall-pier" : art() < CRYPT_ODDS.panel ? "wall-panel" : "wall-repair";
    put(d, corner < 0 ? "corner-left" : corner > 0 ? "corner-right" : art() < CRYPT_ODDS.detail ? detail : "wall", x, z, turn);
    if (art() < (look?.roots ?? CRYPT_ODDS.corridorRoots)) put(d, "roots", x, z, turn);
    if (look?.damp && art() < CRYPT_ODDS.floorRoots) put(d, "floor-roots", x + nx, z + nz, turn);
  }
}

/** Roots on each niche and scatter before it, at the odds of its room; a corridor's niche has scatter and no
 * roots. */
function nicheLitter(d: Dressing, placed: readonly CryptPlacement[]): void {
  const { art } = d;
  for (const niche of placed) {
    if (art() < (lookAt(d, niche.x, niche.z)?.roots ?? 0)) put(d, "roots", niche.x, niche.z, niche.turn);
    const nx = Math.sin(niche.turn);
    const nz = Math.cos(niche.turn);
    if (art() < (lookAt(d, niche.x, niche.z)?.scatter ?? 1)) {
      put(d, "scatter", niche.x + nx * CRYPT_DRESS.scatterOut, niche.z + nz * CRYPT_DRESS.scatterOut, niche.turn);
    }
  }
}

/** What a kind of room has besides its furniture: a guard room's banners, a rootbound room's second growth of
 * roots. */
function roomExtras(d: Dressing, faces: WallFaces): void {
  for (const room of d.map.rooms) {
    const type = d.archetypes.find(a => a.room === room.id);
    if (!type) continue;
    switch (type.kind) {
      case "guard":
        for (const x of [room.centre.x - CRYPT_DRESS.bannerAside, room.centre.x + CRYPT_DRESS.bannerAside]) {
          const face = faces.get(faceKey(Math.round(x), room.max.z + 1));
          if (face && face.nz === -1 && !hidesFloor(d.map, face)) put(d, "banner", x, room.max.z + 1, Math.PI);
        }
        break;
      case "rootbound": {
        const look = CRYPT_ROOM_LOOK[type.kind];
        for (const face of faces.values()) {
          if (lookAt(d, face.x, face.z) === look && d.art() < CRYPT_ODDS.rootboundRoots) {
            put(d, "roots", face.x, face.z, Math.atan2(face.nx, face.nz));
          }
        }
        break;
      }
      case "burial":
      case "chapel":
      case "camp": break;
      default: {
        const never: never = type.kind;
        throw new Error(`Unknown kind of crypt room: ${String(never)}`);
      }
    }
  }
}

/** Each room's torches, on its -x and +z walls: the wall cells nearest the room's middle that stand far enough
 * apart. A wall with an area close behind it has none, since the camera may have it cut, and a camp has its fire. They draw nothing. */
function torches(d: Dressing, faces: WallFaces): TorchPlacement[] {
  const all: TorchPlacement[] = [];
  for (const room of d.map.rooms) {
    const { min, max, centre } = room;
    const type = d.archetypes.find(a => a.room === room.id);
    if (type?.kind === "camp") continue;
    const look = type ? CRYPT_ROOM_LOOK[type.kind] : undefined;
    const candidates = [...faces.values()].filter(c => ((c.x === min.x - 1 && c.nx === 1 && c.z >= min.z && c.z <= max.z)
      || (c.z === max.z + 1 && c.nz === -1 && c.x >= min.x && c.x <= max.x)) && !hidesFloor(d.map, c));
    const inNiche = (c: WallFace) => d.placements.some(p=>p.piece==="niche"&&p.x===c.x&&p.z===c.z);
    const fromMiddle = (c: WallFace) => (c.x === min.x - 1 ? Math.abs(c.z - centre.z) : Math.abs(c.x - centre.x) + CRYPT_TORCH.alongX)
      - (inNiche(c) ? max.z-min.z : 0);
    const apart = Math.min(max.x - min.x + 1, max.z - min.z + 1) * CRYPT_TORCH.spacing;
    const chosen: TorchPlacement[] = [];
    for (const c of candidates.sort((a, b) => fromMiddle(a) - fromMiddle(b))) {
      if(d.placements.some(p=>p.piece==="banner"&&Math.abs(p.x-c.x)<.8&&Math.abs(p.z-c.z)<.8))continue;
      if (chosen.some(t => Math.hypot(c.x - t.cell.x, c.z - t.cell.z) < apart)) continue;
      const recessed=inNiche(c);
      const flameOut=recessed ? CRYPT_TORCH.nicheFlameOut : CRYPT_TORCH.flameOut;
      const height=recessed ? CRYPT_TORCH.nicheHeight : CRYPT_TORCH.height;
      chosen.push({
        kind: recessed ? "niche" : "bracket",
        ...(look ? { color: look.color, intensity: look.intensity, shadowIntensity: look.shadow } : {}),
        room: room.id, cell: { x: c.x, z: c.z }, facing: { x: c.nx, z: c.nz },
        flame: { x: c.x + c.nx * flameOut, y: height, z: c.z + c.nz * flameOut },
        light: { x: c.x + c.nx, y: height, z: c.z + c.nz },
      });
      if (chosen.length === CRYPT_TORCH.count) break;
    }
    all.push(...chosen);
  }
  return all;
}

/** Dresses a crypt's map from the masonry kit: its paving, its walls and niches, each room's extras and torches,
 * and the furniture it is handed. `art` is the decoration's own stream of draws. */
export function dressCryptMap(
  map: DungeonMap,
  art: () => number,
  archetypes: CryptArchetype[],
  furniture: CryptPlacement[],
): CryptRoomPlan {
  const min = { x: Math.min(...map.rooms.map(r => r.min.x)), z: Math.min(...map.rooms.map(r => r.min.z)) };
  const max = { x: Math.max(...map.rooms.map(r => r.max.x)), z: Math.max(...map.rooms.map(r => r.max.z)) };
  const placements: CryptPlacement[] = [];
  const d: Dressing = { map, art, archetypes, placements };
  pavement(d);
  const faces = wallFaces(map);
  const { niches: placed, taken } = niches(d, faces);
  walls(d, faces, taken);
  nicheLitter(d, placed);
  for (const door of map.doors) put(d, "portal", door.point.x, door.point.z, door.axis === "x" ? Math.PI / 2 : 0);
  placements.push(...furniture);
  roomExtras(d, faces);
  const lit = torches(d, faces);
  // The guard hall's tracked-in water is independent of the rootbound room's vegetation.
  const damp = lit.filter(t => {
    const kind=archetypes.find(a => a.room === t.room)!.kind;
    return kind === "guard" || CRYPT_ROOM_LOOK[kind].damp;
  })
    .map(t => ({ x: t.light.x + t.facing.x * CRYPT_TORCH.dampOut, z: t.light.z + t.facing.z * CRYPT_TORCH.dampOut }));
  return { map, archetypes, placements, torches: lit, bounds: { min, max }, damp, track: [] };
}
