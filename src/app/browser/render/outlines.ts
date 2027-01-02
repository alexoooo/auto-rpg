import { HighlightLayer } from "@babylonjs/core/Layers/highlightLayer.js";
import "@babylonjs/core/Layers/effectLayerSceneComponent.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import type { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";

const { KEEP, REPLACE } = Constants;

/**
 * **A narrow line round bodies**, in a colour of each one's own, that leaves their materials as they are. Babylon's expanded-mesh
 * outline is black under a scene with darkened corners; this layer is laid over the finished picture instead.
 *
 * The layer paints a mesh's colour wherever the stencil does not say that an outlined mesh is. Left to itself the stencil
 * holds what is in sight alone, so that the hidden part of a body is filled with flat colour. Here an outlined mesh marks the
 * whole of itself, hidden or not, and nothing else marks anything: what is before a body is drawn as it is.
 */
export class Outlines {
  private readonly layer: HighlightLayer;
  private readonly meshes = new Map<Mesh, () => void>();
  private readonly unwatch: () => void;

  constructor(name: string, scene: Scene) {
    this.layer = new HighlightLayer(name, scene,
      { mainTextureRatio: 1, blurTextureSizeRatio: 1, blurHorizontalSize: 1, blurVerticalSize: 1 });
    this.layer.innerGlow = false;
    const before = scene.onBeforeDrawPhaseObservable.add(() => this.mark(scene, false));
    const after = scene.onAfterDrawPhaseObservable.add(() => scene.getEngine().setStencilOperationPass(REPLACE));
    this.unwatch = () => {
      scene.onBeforeDrawPhaseObservable.remove(before);
      scene.onAfterDrawPhaseObservable.remove(after);
    };
  }

  /** Outlines those of `meshes` that draw something in `colour`. */
  add(meshes: Iterable<Mesh>, colour: Color3): void {
    for (const mesh of meshes) {
      if (!mesh.getTotalVertices() || this.meshes.has(mesh)) continue;
      this.layer.addMesh(mesh, colour);
      const before = mesh.onBeforeBindObservable.add(() => this.mark(mesh.getScene(), true));
      const after = mesh.onAfterRenderObservable.add(() => this.mark(mesh.getScene(), false));
      this.meshes.set(mesh, () => {
        mesh.onBeforeBindObservable.remove(before);
        mesh.onAfterRenderObservable.remove(after);
      });
    }
  }

  clear(): void {
    this.layer.removeAllMeshes();
    for (const unmark of this.meshes.values()) unmark();
    this.meshes.clear();
  }

  dispose(): void {
    this.clear();
    this.unwatch();
    this.layer.dispose();
  }

  /** Whether what is drawn next marks the stencil, where it is hidden too. */
  private mark(scene: Scene, on: boolean): void {
    const engine = scene.getEngine();
    engine.setStencilOperationPass(on ? REPLACE : KEEP);
    engine.setStencilOperationDepthFail(on ? REPLACE : KEEP);
  }
}
