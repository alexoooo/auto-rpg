import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Material } from "@babylonjs/core/Materials/material.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";

/**
 * How a body that others go through is drawn, set by eye: its colour, how many times as bright that is where it tints an image, which
 * is darker than the colour alone, how much of the body shows, and how long it takes to thin to that, s.
 */
const FADED = Object.freeze({ colour: Color3.FromHexString("#4a5f78"), tint: 4, shows: .4, seconds: .7 });

/** `material` in the faded colour, and seen through as far as its mesh says. */
function fadedCopy(material: Material): Material {
  const copy = material.clone(`${material.name}.faded`)!;
  if (copy instanceof PBRMaterial) copy.albedoColor = FADED.colour.toLinearSpace().scale(copy.albedoTexture ? FADED.tint : 1);
  else if (copy instanceof StandardMaterial) copy.diffuseColor = FADED.colour.clone();
  copy.transparencyMode = Material.MATERIAL_ALPHABLEND;
  // Its near side hides its far side, or its insides would show.
  copy.needDepthPrePass = true;
  return copy;
}

/**
 * **The look of a body that nobody falls over any more**: a dim blue one can see through, to show that one can walk through it.
 * Bodies that share a material share its faded copy.
 */
export class FadedBodies {
  private readonly copies = new Map<Material, Material>();

  /** Makes the materials `meshes` will be drawn with once they fade. */
  prepare(meshes: readonly AbstractMesh[]): void {
    for (const { material } of meshes) {
      if (material && !this.copies.has(material)) this.copies.set(material, fadedCopy(material));
    }
  }

  /**
   * Draws `meshes` as faded, in sight or not, until the answer puts them back: for a loading screen, as the first drawing of a
   * faded body compiles its shaders, which would hold a fight up for a third of a second.
   */
  rehearse(meshes: readonly AbstractMesh[]): () => void {
    const before = meshes.map(({ material, visibility, isVisible, alwaysSelectAsActiveMesh }) =>
      ({ material, visibility, isVisible, alwaysSelectAsActiveMesh }));
    this.show(meshes, 0);
    for (const mesh of meshes) mesh.isVisible = mesh.alwaysSelectAsActiveMesh = true;
    return () => { meshes.forEach((mesh, i) => Object.assign(mesh, before[i])); };
  }

  /** Draws `meshes`, made ready before (`prepare`), as they are `seconds` after they began to fade. */
  show(meshes: readonly AbstractMesh[], seconds: number): void {
    const visibility = 1 + (FADED.shows - 1) * Math.min(1, seconds / FADED.seconds);
    for (const mesh of meshes) {
      const copy = mesh.material && this.copies.get(mesh.material);
      if (copy) mesh.material = copy;
      mesh.visibility = visibility;
    }
  }

  dispose(): void { for (const copy of this.copies.values()) copy.dispose(false, true); }
}
