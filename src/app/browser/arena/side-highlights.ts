import { HighlightLayer } from "@babylonjs/core/Layers/highlightLayer.js";
import "@babylonjs/core/Layers/effectLayerSceneComponent.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { ArenaSeat as Side } from "../../../game/arena/seat.ts";

import { ARENA_SIDES } from "./sides.ts";

/** How much of its side's colour an outline has: enough to tell a fighter from the dark, and no lamp in the room. */
const STRENGTH = .45;

/** The stencil silhouette survives the post-processing pass and leaves character materials intact. */
export function sideHighlights(scene: Scene) {
  const layer = new HighlightLayer("arena.sides", scene,
    { mainTextureRatio: 1, blurTextureSizeRatio: 1, blurHorizontalSize: 1, blurVerticalSize: 1 });
  layer.innerGlow = false;
  return {
    add(side: Side, meshes: readonly Mesh[]): void {
      const colour = Color3.FromHexString(ARENA_SIDES[side].colour).scale(STRENGTH);
      for (const mesh of meshes) if (mesh.getTotalVertices() > 0) layer.addMesh(mesh, colour);
    },
    clear(): void { layer.removeAllMeshes(); },
    dispose(): void { layer.dispose(); },
  };
}
