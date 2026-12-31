import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Quaternion, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { cellKey, isFloor, knownExit, type DungeonMap, type Point, type Yield } from "../../../game/dungeon/map.ts";
import { carriedItem } from "../../../core/bodies/items/carried.ts";
import { drawItem } from "../render/body-shapes.ts";
import { WALL_HEIGHT, wallSurface, type SeenThrough, type WallFace } from "../../../game/dungeon/fog.ts";
import { dungeonFog, type DungeonFog } from "./fog-plugin.ts";
import { flatStone, type DungeonSurfaces } from "./stone.ts";
import { masonryQuads, type Quad } from "./masonry.ts";
import {
  DRESSING, FLOOR_TOP, HUNG_TOP, decalCorners, decalHeight, hungCentre, muralHeight, type Dressing, type TorchPlacement,
} from "../../../game/dungeon/dressing.ts";
import { ATLAS, atlasRect, decalAtlas, muralRect } from "../../../game/dungeon/decals.ts";
import { atan2, cos, sin } from "../../../core/math/real.ts";
import { dungeonSolids, type DungeonSolid } from "../../../game/dungeon/solids.ts";

/** Visible surfaces are merged into one mesh per square of this many cells a side, so that a level is a few dozen
 * draws rather than one per wall run and a batch of two thousand tile instances. A numeric setting: it changes the
 * count of draws and nothing drawn. */
const VISUAL_CHUNK = 16;
/** A floor tile's half-width and height. A flat floor's tiles leave 2 cm gaps, the only grid it has; a textured
 * floor's meet edge to edge, and the texture draws its own joints. */
const TILE = Object.freeze({ flatHalf: 0.49, half: 0.5, y: FLOOR_TOP });

/** A wall quad's four corners, in order around it, and the way it faces. */
function faceCorners(x: number, z: number, face: WallFace): Omit<Quad, "cell"> {
  const h = WALL_HEIGHT;
  switch (face) {
    case "top": return {
      corners: [[x - 0.5, h, z - 0.5], [x - 0.5, h, z + 0.5], [x + 0.5, h, z + 0.5], [x + 0.5, h, z - 0.5]],
      normal: [0, 1, 0],
    };
    case "x+": return {
      corners: [[x + 0.5, 0, z - 0.5], [x + 0.5, h, z - 0.5], [x + 0.5, h, z + 0.5], [x + 0.5, 0, z + 0.5]],
      normal: [1, 0, 0],
    };
    case "x-": return {
      corners: [[x - 0.5, 0, z - 0.5], [x - 0.5, h, z - 0.5], [x - 0.5, h, z + 0.5], [x - 0.5, 0, z + 0.5]],
      normal: [-1, 0, 0],
    };
    case "z+": return {
      corners: [[x - 0.5, 0, z + 0.5], [x - 0.5, h, z + 0.5], [x + 0.5, h, z + 0.5], [x + 0.5, 0, z + 0.5]],
      normal: [0, 0, 1],
    };
    case "z-": return {
      corners: [[x - 0.5, 0, z - 0.5], [x - 0.5, h, z - 0.5], [x + 0.5, h, z - 0.5], [x + 0.5, 0, z - 0.5]],
      normal: [0, 0, -1],
    };
    default: {
      const never: never = face;
      throw new Error(`No corners for wall face ${String(never)}`);
    }
  }
}

/**
 * Quads merged into one mesh per chunk of `VISUAL_CHUNK` cells, named `${prefix}.${cx}.${cz}`. A quad's own UVs are
 * used where it has them; otherwise UVs are world metres over the span one image repeat covers, by the rule
 * `mapUvsInMetres` in `src/app/browser/arena/room.ts` applies: x and z on a face looking up, the horizontal along the face and
 * the height on a side. If any quad has a `shade`, every quad gets a grey vertex colour, which multiplies the
 * albedo. Babylon's front face winds so that the right-handed cross product of its first two edges points away
 * from the normal, and each quad is ordered to match.
 */
function mergedQuads(scene: Scene, prefix: string, quads: readonly Quad[], metresPerRepeat: number): Mesh[] {
  const chunks = new Map<string, Quad[]>();
  for (const quad of quads) {
    const key = `${Math.floor(quad.cell.x / VISUAL_CHUNK)}.${Math.floor(quad.cell.z / VISUAL_CHUNK)}`;
    const chunk = chunks.get(key);
    if (chunk) chunk.push(quad); else chunks.set(key, [quad]);
  }
  return [...chunks].map(([key, chunk]) => {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const shaded = chunk.some(q => q.shade !== undefined);
    for (const { corners, normal, uvs: own, shade = 1 } of chunk) {
      const base = positions.length / 3;
      corners.forEach(([x, y, z], i) => {
        positions.push(x, y, z);
        normals.push(...normal);
        if (shaded) colors.push(shade, shade, shade, 1);
        const m = metresPerRepeat;
        if (own) uvs.push(...own[i]);
        else if (normal[1] !== 0) uvs.push(x / m, z / m); else if (normal[0] !== 0) uvs.push(z / m, y / m); else uvs.push(x / m, y / m);
      });
      const [a, b, c] = corners;
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const facing = (u[1] * v[2] - u[2] * v[1]) * normal[0] + (u[2] * v[0] - u[0] * v[2]) * normal[1]
        + (u[0] * v[1] - u[1] * v[0]) * normal[2];
      if (facing < 0) indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
    const mesh = new Mesh(`${prefix}.${key}`, scene);
    const data = new VertexData();
    data.positions = positions;
    data.normals = normals;
    data.uvs = uvs;
    data.indices = indices;
    if (shaded) data.colors = colors;
    data.applyToMesh(mesh, false);
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    return mesh;
  });
}

/** A closed door's leaf, built for a door across x -- 3 m wide in x, 0.35 m deep in z -- and turned for one across
 * z. Every piece sits inside the door's collider box, and goes when it does. */
const DOOR_LEAF = Object.freeze({
  planks: 7, gap: 0.028, height: 2.42, depths: Object.freeze([0.19, 0.24, 0.21] as const),
  /** How many repeats of the oak's map a metre is, across the grain and along it, and how far apart on it the planks lie. */
  oak: Object.freeze({ across: 0.6, along: 0.5, apart: 0.381 }),
  /** How light each plank is beside the next, so that they are told apart. */
  tones: Object.freeze([0.8, 1, 0.66, 0.9, 0.72] as const),
  /** A board within the planks, seen where a wall between the camera and the floor is cut and its door with it. */
  core: Object.freeze({ y: 0.61, height: 0.02, depth: 0.18 }),
  /** The timbers round the planks, a post at either side and a beam over them. */
  frame: Object.freeze({ width: 0.15, depth: 0.33, tone: 0.55 }),
  bands: Object.freeze([0.4, 1.2, 2.0] as const), bandHeight: 0.1, bandDepth: 0.28, bandWidth: 2.7,
  /** A stud through each plank at each band: its diameter and how deep it is, head to head. */
  stud: Object.freeze({ diameter: 0.055, depth: 0.31 }),
  ring: Object.freeze({ x: 0.8, y: 1.05, diameter: 0.2, thickness: 0.03 }),
});
/** An iron sconce under each torch's flame, set into the wall face: no piece stands more than `proud` off it
 * (art carries no collision, so a fitting stays close to the wall that does). Its sizes are set by eye. */
const SCONCE = Object.freeze({
  proud: 0.08, plate: Object.freeze([0.20, 0.44, 0.02] as const), plateY: 1.82, cupY: 1.84,
  /** The arm from the plate to the cup: its square's side, and how far under the cup's height it meets it. */
  arm: Object.freeze({ side: 0.03, below: 0.06 }),
  /** The cup under the basket: its diameters, its height, and how far under the cup's height it hangs. */
  cup: Object.freeze({ top: 0.50, bottom: 0.24, height: 0.055, below: 0.22 }),
  /** How flat the cup and the basket are pressed to the wall: their depth over their width. */
  flat: 0.29,
  /** The basket's two rims, `apart` above and below the cup's height. */
  rim: Object.freeze({ apart: 0.20, diameter: 0.50, thickness: 0.020 }),
  /** The basket's bars, `half` either side of the middle and `spacing` apart, curving back to `depth` at the middle. */
  bars: Object.freeze({ half: 2, spacing: 0.11, depth: 0.072, side: 0.014, height: 0.42 }),
  /** The plate's two rivets, `apart` above and below its middle. */
  rivets: Object.freeze({ apart: 0.16, diameter: 0.032, depth: 0.022 }),
  /** How far back from its flame, into its niche, a sconce is mounted. */
  recess: 0.15,
});

/** Pieces built about the origin, merged into one mesh and placed: a fitting's parts share one draw. */
function fitting(name: string, pieces: Mesh[], x: number, z: number, turn: number): Mesh {
  const mesh = Mesh.MergeMeshes(pieces, true, true)!;
  mesh.name = name;
  mesh.isPickable = false;
  mesh.position.set(x, 0, z);
  mesh.rotation.y = turn;
  mesh.freezeWorldMatrix();
  return mesh;
}

/** How an item that lies somewhere to be won is turned: a hung one hilt up with its flat to the room, a flat one face up. */
function turnOf({ set, turn }: Yield): Quaternion {
  const out = new Vector3(sin(turn), 0, cos(turn));
  switch (set) {
    case "hung": return Quaternion.RotationQuaternionFromAxis(Vector3.Down().cross(out), Vector3.Down(), out);
    case "flat": return Quaternion.RotationQuaternionFromAxis(out, Vector3.Up().cross(out), Vector3.Up());
    default: return set satisfies never;
  }
}

/** **The level drawn** (`buildDungeonWorld`). */
export interface DungeonWorld {
  readonly fog: DungeonFog;
  readonly surfaces: Mesh[];
  readonly markers: Mesh[];
  /** Every fixed box the level would put in a physics world (`dungeonSolids`). */
  readonly solids: readonly DungeonSolid[];
  /** Materials may be dressed; visibility follows the doors as they open (`opened`). */
  readonly doorVisuals: { wood: Mesh; iron: Mesh }[];
  /** What is drawn of the way out's gate. */
  readonly gate: readonly Mesh[];
  /** Opens the doors of these ids, as the run in the worker says it opened them: their leaves hidden. */
  opened(ids: readonly number[]): void;
  /**
   * An iron sconce under each torch's flame, hidden until the floor it faces is explored, as its flame is. The fog
   * reads a fitting's top and underside from that floor cell and its front from the wall, which shows as soon as a
   * diagonal neighbour is explored: without the gate, the front of a sconce would be drawn without its top.
   */
  sconces(torches: readonly TorchPlacement[]): Mesh[];
  /** What lies in the level to be won, each hidden until the floor it is over, or before, is explored. */
  yields(): void;
  /**
   * The level's clutter (`dressingPlacements`), in one atlas painted in code (`decals.ts`), alpha-tested and fogged,
   * and owning no body. Markings, roots and murals are merged a chunk at a time, each set apart; puddles in a glossy
   * material, to catch the torchlight. A mural shows only its tile's part of its own aspect (`muralRect`), with the
   * tile's left edge on the left as the camera looks at the face. A web is a mesh of its own, hidden until the floor
   * it hangs over is explored, as a sconce is: it faces into the room on a diagonal, so the fog reads half of it from
   * the rock and half from the floor.
   */
  dress(dressing: readonly Dressing[]): Mesh[];
  /** Writes the fog mask from what the hero sees and has seen. A closed door is drawn wherever the mask shows it. */
  present(visible: ReadonlySet<number>, explored: ReadonlySet<number>, hero: Point, pitch: number, toward: Point): void;
  /** Who is seen through what stands before them. The page calls it every frame; `present` runs every 100 ms. */
  seeThrough(fighters: readonly SeenThrough[]): void;
  dispose(): void;
}

/**
 * **The level drawn**: its solids (`dungeonSolids`, with no physics) and its look, the page's chosen stone
 * (`dungeonStone` in `stone.ts`); a door's leaf hides as it opens.
 */
export function buildDungeonWorld(scene: Scene, map: DungeonMap, look: DungeonSurfaces): DungeonWorld {
  const wood = flatStone(scene, "ironbound doors", "#806044", 0.8);
  const level = dungeonSolids(map, undefined, (door) => { for (const mesh of doors[door.id]!.leaf) mesh.isVisible = false; });
  const iron = flatStone(scene, "door and sconce iron", "#3b3734", 0.5);
  iron.metallic = 0.7;
  const doors = map.doors.map(d => {
    const L = DOOR_LEAF;
    const turn = d.axis === "x" ? Math.PI / 2 : 0;
    // Each timber is cut from another place of the oak, `i` of them on, its grain along it.
    const timber = (i: number, width: number, height: number, depth: number, tone: number) => {
      const from = i * L.oak.apart;
      const grain = new Vector4(from, from, from + width * L.oak.across, from + height * L.oak.along);
      const made = MeshBuilder.CreateBox("timber", { width, height, depth, faceUV: Array.from({ length: 6 }, () => grain) }, scene);
      made.setVerticesData(VertexBuffer.ColorKind, Array.from({ length: made.getTotalVertices() }, () => [tone, tone, tone, 1]).flat());
      return made;
    };
    const inner = 3 - 2 * L.frame.width;
    const width = (inner - L.gap * (L.planks + 1)) / L.planks;
    const planks = Array.from({ length: L.planks }, (_, i) => {
      const plank = timber(i, width, L.height, L.depths[i % L.depths.length]!, L.tones[i % L.tones.length]!);
      plank.position.set(-inner / 2 + L.gap + width / 2 + i * (width + L.gap), 0.02 + L.height / 2, 0);
      return plank;
    });
    const posts = [1, -1].map(side => {
      const post = timber(L.planks + side, L.frame.width, L.height, L.frame.depth, L.frame.tone);
      post.position.set(side * (3 - L.frame.width) / 2, 0.02 + L.height / 2, 0);
      return post;
    });
    const beam = timber(L.planks, L.frame.width, inner, L.frame.depth, L.frame.tone);
    beam.rotation.z = Math.PI / 2;
    beam.position.y = 0.02 + L.height - L.frame.width / 2;
    const core = MeshBuilder.CreateBox("core", { width: 3 - L.gap * 2, height: L.core.height, depth: L.core.depth }, scene);
    core.position.y = L.core.y;
    core.setVerticesData(VertexBuffer.ColorKind, new Array<number>(core.getTotalVertices() * 4).fill(1));
    const bands = L.bands.map(y => {
      const band = MeshBuilder.CreateBox("band", { width: L.bandWidth, height: L.bandHeight, depth: L.bandDepth }, scene);
      band.position.y = y;
      return band;
    });
    const studs = L.bands.flatMap(y => planks.map(({ position }) => {
      const stud = MeshBuilder.CreateCylinder("stud", { diameter: L.stud.diameter, height: L.stud.depth, tessellation: 8 }, scene);
      stud.rotation.x = Math.PI / 2;
      stud.position.set(position.x, y, 0);
      return stud;
    }));
    const rings = [1, -1].map(side => {
      const ring = MeshBuilder.CreateTorus("ring", { diameter: L.ring.diameter, thickness: L.ring.thickness, tessellation: 16 }, scene);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(L.ring.x, L.ring.y, side * (L.bandDepth / 2 + L.ring.thickness / 2));
      return ring;
    });
    const leaf = [
      fitting(`door.${d.id}.leaf`, [...planks, ...posts, beam, core], d.point.x, d.point.z, turn),
      fitting(`door.${d.id}.iron`, [...bands, ...studs, ...rings], d.point.x, d.point.z, turn),
    ];
    leaf[0].material = wood;
    leaf[1].material = iron;
    for (const mesh of leaf) mesh.isVisible = !d.open;
    return { leaf };
  });
  // Fog is a mask the surfaces read (`fog-plugin.ts`), so nothing here is shown or hidden cell by cell.
  const fog = dungeonFog(scene, map);
  const surfaces: Mesh[] = [];
  const fittings: { mesh: Mesh; floor: number }[] = [];
  fog.attach(look.floor.material, look.floor.textured ? "floor" : null);
  fog.attach(look.wall.material, look.wall.textured ? "wall" : null);
  fog.attach(wood, null);
  fog.attach(iron, null);
  const tiles: Quad[] = [];
  const h = look.floor.textured ? TILE.half : TILE.flatHalf;
  const { y } = TILE;
  for (let z = 0; z < map.size; z++) {
    for (let x = 0; x < map.size; x++) {
      if (!isFloor(map, x, z)) continue;
      tiles.push({
        cell: { x, z },
        normal: [0, 1, 0],
        corners: [[x - h, y, z - h], [x - h, y, z + h], [x + h, y, z + h], [x + h, y, z - h]],
      });
    }
  }
  for (const mesh of mergedQuads(scene, "floor.visual", tiles, look.floor.metresPerRepeat)) {
    mesh.material = look.floor.material;
    surfaces.push(mesh);
  }
  const walls = look.masonry === false
    ? wallSurface(map).map(({ cell, face }) => ({ cell, ...faceCorners(cell.x, cell.z, face) }))
    : masonryQuads(map, look.wall.metresPerRepeat);
  for (const mesh of mergedQuads(scene, "wall.visual", walls, look.wall.metresPerRepeat)) {
    mesh.material = look.wall.material;
    surfaces.push(mesh);
  }
  const exit = MeshBuilder.CreateTorus("exit sigil", { diameter: 2, thickness: 0.12, tessellation: 40 }, scene);
  exit.position.set(map.exit.x, 0.06, map.exit.z);
  exit.isPickable = false;
  exit.isVisible = false;
  // #42b998 in linear light has a luminance of 0.381; bloom extracts what exceeds its threshold after the exposure
  // (`GRADE`), so three times it glows, a fifth over, and anything under about two and a half times would not.
  const exitMaterial = flatStone(scene, "exit light", "#93edcf");
  exitMaterial.emissiveColor = Color3.FromHexString("#42b998").toLinearSpace().scale(3);
  exit.material = exitMaterial;
  return {
    fog, surfaces, markers: [exit],
    solids: level.solids,
    doorVisuals: doors.flatMap(door => door.leaf.length ? [{ wood: door.leaf[0]!, iron: door.leaf[1]! }] : []),
    gate: map.battle ? doors[map.battle.exitDoor]!.leaf : [],
    opened(ids: readonly number[]) { level.opened(ids); },
    yields() {
      for (const one of map.yields ?? []) {
        const item = carriedItem(one.item)!;
        const node = new TransformNode(`yield.${one.item}`, scene);
        // A flat one rests on its grip.
        node.position.set(one.at.x, one.height + (one.set === "flat" ? item.grip?.value ?? 0 : 0), one.at.z);
        node.rotationQuaternion = turnOf(one);
        const floor = cellKey(map, { x: one.at.x + .3 * sin(one.turn), z: one.at.z + .3 * cos(one.turn) });
        for (const mesh of drawItem(item, node, scene).meshes) {
          mesh.isPickable = false;
          mesh.isVisible = false;
          fittings.push({ mesh, floor });
        }
      }
    },
    sconces(torches: readonly TorchPlacement[]): Mesh[] {
      const S = SCONCE;
      return torches.map((torch, i) => {
        const [w, h, d] = S.plate;
        const plate = MeshBuilder.CreateBox("plate", { width: w, height: h, depth: d }, scene);
        plate.position.set(0, S.plateY, d / 2);
        const arm = MeshBuilder.CreateBox("arm", { width: S.arm.side, height: S.arm.side, depth: S.proud - d }, scene);
        arm.position.set(0, S.cupY - S.arm.below, d + (S.proud - d) / 2);
        const cup = MeshBuilder.CreateCylinder("cup", {
          diameterTop: S.cup.top,
          diameterBottom: S.cup.bottom,
          height: S.cup.height,
          tessellation: 12,
        }, scene);
        cup.scaling.z = S.flat;
        cup.position.set(0, S.cupY - S.cup.below, 0);
        const cage: Mesh[] = [];
        for (const y of [S.cupY - S.rim.apart, S.cupY + S.rim.apart]) {
          const ring = MeshBuilder.CreateTorus("basket.rim", {
            diameter: S.rim.diameter,
            thickness: S.rim.thickness,
            tessellation: 12,
          }, scene);
          ring.scaling.z = S.flat;
          ring.position.set(0, y, 0);
          cage.push(ring);
        }
        for (let j = -S.bars.half; j <= S.bars.half; j++) {
          const bar = MeshBuilder.CreateBox("basket.bar", { width: S.bars.side, height: S.bars.height, depth: S.bars.side }, scene);
          bar.position.set(j * S.bars.spacing, S.cupY, S.bars.depth * Math.sqrt(1 - j * j / (S.bars.half ** 2 + 1)));
          cage.push(bar);
        }
        for (const y of [S.plateY - S.rivets.apart, S.plateY + S.rivets.apart]) {
          const rivet = MeshBuilder.CreateSphere("sconce.rivet", { diameter: S.rivets.diameter, segments: 6 }, scene);
          rivet.position.set(0, y, S.rivets.depth);
          cage.push(rivet);
        }
        // Built facing +z from a face at z = 0, and turned to face the floor the torch lights.
        // A recessed flame mounts the basket on its niche's back instead of across the opening.
        const mesh = fitting(`torch.sconce.${i}`, [plate, arm, cup, ...cage], torch.flame.x - torch.facing.x * S.recess,
          torch.flame.z - torch.facing.z * S.recess, atan2(torch.facing.x, torch.facing.z));
        mesh.unfreezeWorldMatrix();
        mesh.position.y=torch.flame.y-DRESSING.torchHeight;
        mesh.freezeWorldMatrix();
        mesh.material = iron;
        mesh.isVisible = false;
        surfaces.push(mesh);
        fittings.push({ mesh, floor: cellKey(map, { x: torch.cell.x + torch.facing.x, z: torch.cell.z + torch.facing.z }) });
        return mesh;
      });
    },
    dress(dressing: readonly Dressing[]): Mesh[] {
      if (!dressing.length) return [];
      const atlas = RawTexture.CreateRGBATexture(decalAtlas(), ATLAS.tile * ATLAS.columns, ATLAS.tile * ATLAS.rows, scene,
        true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE);
      atlas.name = "dungeon dressing atlas";
      atlas.hasAlpha = true;
      atlas.wrapU = atlas.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
      const material = (name: string, roughness: number) => {
        const m = flatStone(scene, name, "#ffffff", roughness);
        m.albedoTexture = atlas;
        m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHATEST;
        m.alphaCutOff = 0.5;
        fog.attach(m, null);
        return m;
      };
      const matte = material("dungeon dressing", 0.95);
      const glossy = material("dungeon puddles", 0.12);
      const flat: Quad[] = [];
      const wet: Quad[] = [];
      const hung: Quad[] = [];
      const murals: Quad[] = [];
      const webs: { quad: Quad; floor: Point }[] = [];
      const top = HUNG_TOP;
      const proud = DRESSING.hungProud;
      for (const d of dressing) {
        if (d.kind === "decal") {
          const [u0, v0, u1, v1] = atlasRect(d.decal);
          const y = decalHeight(d.layer);
          const quad: Quad = { cell: { x: Math.round(d.at.x), z: Math.round(d.at.z) }, normal: [0, 1, 0],
            corners: decalCorners(d).map(p => [p.x, y, p.z]) as Quad["corners"], uvs: [[u0, v0], [u0, v1], [u1, v1], [u1, v0]] };
          (d.decal === "puddle" ? wet : flat).push(quad);
        } else if (d.kind === "roots") {
          const [u0, v0, u1, v1] = atlasRect("roots");
          const c = hungCentre(d);
          const along = { x: Math.abs(d.facing.z), z: Math.abs(d.facing.x) };
          const at = (s: number, y: number): [number, number, number] =>
            [c.x + d.facing.x * proud + along.x * s * d.width / 2, y, c.z + d.facing.z * proud + along.z * s * d.width / 2];
          hung.push({
            cell: d.cell,
            normal: [d.facing.x, 0, d.facing.z],
            corners: [at(-1, top), at(1, top), at(1, top - d.drop), at(-1, top - d.drop)],
            uvs: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]],
          });
        } else if (d.kind === "mural") {
          // Screen right, looking at the face from in front of it, is (-facing.z, facing.x).
          const [u0, v0, u1, v1] = muralRect(d.piece);
          const c = hungCentre(d);
          const right = { x: -d.facing.z, z: d.facing.x };
          const high = d.y + muralHeight(d) / 2;
          const low = d.y - muralHeight(d) / 2;
          const at = (s: number, y: number): [number, number, number] =>
            [c.x + d.facing.x * proud + right.x * s * d.width / 2, y, c.z + d.facing.z * proud + right.z * s * d.width / 2];
          murals.push({ cell: d.cell, normal: [d.facing.x, 0, d.facing.z], corners: [at(-1, high), at(1, high), at(1, low), at(-1, low)],
            uvs: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] });
        } else {
          const [u0, v0, u1, v1] = atlasRect("cobweb");
          const { corner: c, into } = d;
          const n = Math.SQRT1_2;
          const onX = (y: number): [number, number, number] => [c.x + into.x * d.span, y, c.z + into.z * proud];
          const onZ = (y: number): [number, number, number] => [c.x + into.x * proud, y, c.z + into.z * d.span];
          const floor = { x: c.x + into.x / 2, z: c.z + into.z / 2 };
          webs.push({ floor, quad: { cell: floor, normal: [into.x * n, 0, into.z * n],
            corners: [onX(top), onZ(top), onZ(top - d.drop), onX(top - d.drop)], uvs: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] } });
        }
      }
      const meshes: Mesh[] = [];
      const add = (list: Mesh[], m: PBRMaterial) => { for (const mesh of list) {
        mesh.material = m;
        surfaces.push(mesh);
        meshes.push(mesh);
      } };
      add(mergedQuads(scene, "dressing.floor", flat, 1), matte);
      add(mergedQuads(scene, "dressing.puddles", wet, 1), glossy);
      add(mergedQuads(scene, "dressing.hung", hung, 1), matte);
      add(mergedQuads(scene, "dressing.murals", murals, 1), matte);
      for (const [i, { quad, floor }] of webs.entries()) {
        const [mesh] = mergedQuads(scene, `dressing.web.${i}`, [quad], 1);
        mesh.isVisible = false;
        fittings.push({ mesh, floor: cellKey(map, floor) });
        add([mesh], matte);
      }
      return meshes;
    },
    present(visible: ReadonlySet<number>, explored: ReadonlySet<number>, hero: Point, pitch: number, toward: Point) {
      fog.setHero(hero);
      fog.update(visible, explored, pitch, toward);
      exit.isVisible = knownExit(map, explored) !== null;
      for (const { mesh, floor } of fittings) mesh.isVisible = explored.has(floor);
    },
    seeThrough(fighters: readonly SeenThrough[]) { fog.seeThrough(fighters); },
    dispose() {
      level.dispose();
      fog.dispose();
    },
  };
}
