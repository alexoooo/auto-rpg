import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { ROOM_GROUPS, validateRoomPlacements, validateVisualColliderPairs } from "./room.ts";
import { ARENA_POSTS, ROOM } from "../../../game/arena/solids.ts";
import type { ForgeStyle } from "./forge-style.ts";
import { BurningLights, type Fire } from "../render/burning-lights.ts";

/**
 * The walls' masonry, set by eye: the courses up a wall, the
 * blocks along it, and the joint left round each block across, up and through the wall, m.
 */
const FORGE_MASONRY = Object.freeze({ courses: 3, columns: 4, joint: [.008, .006, .008] } as const);

/** Bronze strips replace the stone surface at these heights, m. */
const FORGE_BANDS = Object.freeze({ centres: [.12, 1.35, 1.65], height: .09 });

/** The fire on every post, set by eye: its flame's volume, m, its light's colour and strength, and how it burns. */
const FORGE_FIRE = Object.freeze({
  size: { width: 1.05, height: 1.6, depth: 1.05 },
  colour: [1, .42, .12], intensity: 24,
  burning: { flicker: 1.5, rate: 8, cutoff: .03 },
} as const);

/** Masonry fills the circular parapet's colliders; each pedestal carries a brazier flame. */
export function dressForgeRoom(scene: Scene, forge: ForgeStyle): BurningLights {
  const wall = scene.getMeshByName("room.wall.0");
  if (wall instanceof Mesh) {
    const placements = ROOM_GROUPS.filter(group => group.role === "wall").map(group => ({ ...group,
      placements: group.placements.map(placement => ({ ...placement, solid: true })),
    }));
    const refused = validateRoomPlacements(placements);
    if (refused.length) throw new Error(refused.join("\n"));
    const block = forge.kit.get("masonry")!;
    const box = block.getBoundingInfo().boundingBox;
    const p = block.getVerticesData("position")!;
    const n = block.getVerticesData("normal")!;
    const uv = block.getVerticesData("uv")!;
    const idx = block.getIndices()!;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const { courses, columns, joint } = FORGE_MASONRY;
    const spacing = ROOM.wallWidth / columns;
    const height = ROOM.wallHeight / courses;
    // A column either side of the wall's own: every other course is shifted half a block, and its ends are cut.
    for (let row = 0; row < courses; row++) for (let column = -1; column <= columns; column++) {
      const left = Math.max(-ROOM.wallWidth / 2, -ROOM.wallWidth / 2 + (column + (row % 2) / 2) * spacing);
      const right = Math.min(ROOM.wallWidth / 2, -ROOM.wallWidth / 2 + (column + 1 + (row % 2) / 2) * spacing);
      if (right <= left) continue;
      const scale = new Vector3((right - left - joint[0]) / (box.extendSize.x * 2),
        (height - joint[1]) / (box.extendSize.y * 2), (ROOM.wallThickness - joint[2]) / (box.extendSize.z * 2));
      const centre = new Vector3((left + right) / 2, -ROOM.wallHeight / 2 + (row + .5) * height,
        0);
      const offset = positions.length / 3;
      for (let i = 0; i < p.length; i += 3) {
        positions.push(...Vector3.FromArray(p, i).subtract(box.center).multiply(scale).add(centre).asArray());
        normals.push(...Vector3.FromArray(n, i).divide(scale).normalize().asArray());
      }
      uvs.push(...uv);
      indices.push(...Array.from(idx, i => i + offset));
    }
    const geometry = new VertexData();
    geometry.positions = positions;
    geometry.normals = normals;
    geometry.uvs = uvs;
    geometry.indices = indices;
    geometry.applyToMesh(wall);
    // The kit's triangles turn the way glTF's do, the other way from Babylon's own boxes.
    wall.sideOrientation = 0;
    for (let index = 0; index < ROOM.wallCount; index++) {
      const mesh = scene.getMeshByName(`room.wall.${index}`)!;
      mesh.metadata = { ...mesh.metadata, forgeOpaqueWall: true,
        roomPlacement: { ...mesh.metadata?.roomPlacement, solid: true } };
    }
    const failures = validateVisualColliderPairs(scene, Array.from({ length: ROOM.wallCount }, (_, index) =>
      ({ visual: `room.wall.${index}`, collider: `room.wall.${index}.collider` })));
    if (failures.length) throw new Error(failures.join("\n"));
  }

  const fires: Fire[] = [];
  for (let i = 0; i < ARENA_POSTS.count; i++) {
    const post = scene.getMeshByName(`post${i}`);
    if (!(post instanceof Mesh)) continue;
    // Adjacent stone and bronze sections share the collider's surface without overlapping faces.
    const { height, diameter, sides } = ARENA_POSTS;
    const cuts = [0, ...FORGE_BANDS.centres.flatMap(y => [y - FORGE_BANDS.height / 2, y + FORGE_BANDS.height / 2]), height];
    const sections = cuts.slice(1).map((top, section) => {
      const bottom = cuts[section];
      const cap = section === 0 ? Mesh.CAP_START : section === cuts.length - 2 ? Mesh.CAP_END : Mesh.NO_CAP;
      const mesh = MeshBuilder.CreateCylinder(`forge.post-section.${i}.${section}`, {
        diameter, height: top - bottom, tessellation: sides, cap,
        faceUV: [new Vector4(0, 0, 1, 1), new Vector4(0, bottom / height, 1, top / height), new Vector4(0, 0, 1, 1)],
      }, scene);
      mesh.position.y = (bottom + top - height) / 2;
      mesh.material = section % 2 ? forge.materials.brazierBronze : forge.materials.basalt;
      return mesh;
    });
    Mesh.MergeMeshes(sections, true, false, post, false, true);
    const bowl = MeshBuilder.CreateCylinder(`forge.bowl.${i}`, {
      diameterTop: 1.08, diameterBottom: .7, height: .28, tessellation: ARENA_POSTS.sides,
    }, scene);
    bowl.position.set(post.position.x, 1.55, post.position.z);
    bowl.material = forge.materials.brazierBronze;
    bowl.metadata = { roomPlacement: { role: "brazier", solid: true, collider: post.name } };
    const { size, colour, intensity } = FORGE_FIRE;
    const flame = post.position.add(new Vector3(0, (height + size.height) / 2, 0));
    fires.push({ flame, light: flame, size, intensity, colour: new Color3(...colour) });
  }
  const burning = new BurningLights(scene, "forge", fires, FORGE_FIRE.burning);
  scene.onDisposeObservable.addOnce(() => burning.dispose());
  return burning;
}

/** The banners' painted seal, a circle crossed by a spear. */
export function paintArenaBanners(scene: Scene, forge: ForgeStyle): void {
  const texture = new DynamicTexture("arena banner seal", { width: 256, height: 512 }, scene, true);
  const ctx = texture.getContext();
  ctx.fillStyle = "#641914";
  ctx.fillRect(0, 0, 256, 512);
  const shade = ctx.createLinearGradient(0, 0, 256, 0);
  shade.addColorStop(0, "#110806aa");
  shade.addColorStop(.45, "#a0472622");
  shade.addColorStop(1, "#0b0606bb");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = "#b69a61";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 206, 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(128, 83);
  ctx.lineTo(128, 357);
  ctx.moveTo(107, 111);
  ctx.lineTo(128, 80);
  ctx.lineTo(149, 111);
  ctx.moveTo(45, 206);
  ctx.lineTo(211, 206);
  ctx.stroke();
  ctx.globalAlpha = .17;
  for (let index = 0; index < 900; index++) {
    ctx.fillStyle = index % 2 ? "#170907" : "#c49167";
    ctx.fillRect((index * 79) % 256, (index * 137) % 512, 1 + index % 4, 2 + index % 9);
  }
  texture.update();
  forge.materials.banner.albedoTexture = texture;
  forge.materials.banner.albedoColor = Color3.White();
}
