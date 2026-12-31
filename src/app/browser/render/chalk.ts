import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { GroundPoint } from "../../../skills/framework/movement.ts";

/** Chalk for drawing on the floor (`floorChalk`). */
export interface FloorChalk {
  /** A stick of chalk of `color`: the material its strokes are drawn in. */
  stick(name: string, color: string): StandardMaterial;
  /** Makes `mesh` a flat stroke along `path`, `halfWidth` m to each side of it. */
  stroke(mesh: Mesh, path: readonly GroundPoint[], halfWidth: number): void;
  /** Frees the sticks and their grain. */
  dispose(): void;
}

/** Chalk whose grain lies still on the floor as a stroke's path changes. */
export function floorChalk(scene: Scene): FloorChalk {
  const sticks: StandardMaterial[] = [];
  // Clear the floor's inlays; feather the stroke into the stone.
  const height = .03;
  const edges = [0, .7, 1, .7, 0];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d")!;
  const pixels = context.createImageData(128, 128);
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 255;
    pixels.data[i + 3] = Math.random() < .2 ? 0 : 80 + Math.random() * 175;
  }
  context.putImageData(pixels, 0, 0);
  // Uneven deposits remain visible beyond the fine dust's mip level.
  context.globalCompositeOperation = "destination-out";
  context.fillStyle = "rgba(0,0,0,.55)";
  for (let i = 0; i < 100; i++) {
    context.beginPath();
    context.arc(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 7, 0, Math.PI * 2);
    context.fill();
  }
  const grain = new DynamicTexture("chalk grain", canvas, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
  grain.hasAlpha = true;
  grain.wrapU = grain.wrapV = Texture.WRAP_ADDRESSMODE;
  grain.anisotropicFilteringLevel = 8;
  grain.update();
  const stick = (name: string, color: string) => {
    const surface = new StandardMaterial(name, scene);
    surface.disableLighting = true;
    surface.emissiveColor = Color3.FromHexString(color);
    surface.opacityTexture = grain;
    surface.backFaceCulling = false;
    sticks.push(surface);
    return surface;
  };
  const stroke = (mesh: Mesh, path: readonly GroundPoint[], halfWidth: number) => {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const normal = (a: GroundPoint, b: GroundPoint) => {
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      return { x: -(b.z - a.z) / length, z: (b.x - a.x) / length };
    };
    path.forEach((point, i) => {
      const before = normal(path[Math.max(0, i - 1)]!, path[Math.max(1, i)]!);
      const after = normal(path[Math.min(i, path.length - 2)]!, path[Math.min(i + 1, path.length - 1)]!);
      const length = Math.hypot(before.x + after.x, before.z + after.z);
      const join = length > .001 ? { x: (before.x + after.x) / length, z: (before.z + after.z) / length } : after;
      const width = halfWidth / Math.max(.5, join.x * after.x + join.z * after.z);
      edges.forEach((alpha, lane) => {
        const offset = width * (lane / (edges.length - 1) * 2 - 1);
        const x = point.x + join.x * offset;
        const z = point.z + join.z * offset;
        positions.push(x, height, z);
        normals.push(0, 1, 0);
        // World UVs keep the chalk stationary while the start and destination move.
        uvs.push(x * 4, z * 4);
        colors.push(1, 1, 1, alpha);
        if (i && lane) {
          const at = i * edges.length + lane;
          indices.push(at - edges.length - 1, at - 1, at, at - edges.length - 1, at, at - edges.length);
        }
      });
    });
    const data = new VertexData();
    Object.assign(data, { positions, normals, uvs, colors, indices });
    data.applyToMesh(mesh, true);
  };
  return {
    stick,
    stroke,
    dispose(): void {
      for (const surface of sticks) surface.dispose();
      grain.dispose();
    },
  };
}
