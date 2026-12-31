import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";

/** The material each mesh had before it was dyed. */
const undyed = new WeakMap<AbstractMesh, Material>();
/** The copies made of a material, by their tint. The scene owns them, as it does the material. */
const copies = new WeakMap<Material, Map<string, Material>>();

function copyOf(material: Material, tint: string): Material {
  let byTint = copies.get(material);
  if (!byTint) copies.set(material, byTint = new Map());
  let copy = byTint.get(tint);
  if (!copy) {
    copy = material.clone(`${material.name}.${tint}`)!;
    if (copy instanceof PBRMaterial) copy.albedoColor = copy.albedoColor.multiply(Color3.FromHexString(tint).toLinearSpace());
    byTint.set(tint, copy);
  }
  return copy;
}

/** Draws `mesh` with its own colours multiplied by `tint`, or as they are for null. Meshes of one material and tint share a copy. */
export function dye(mesh: AbstractMesh, tint: string | null): void {
  const own = undyed.get(mesh) ?? mesh.material;
  if (!own) return;
  undyed.set(mesh, own);
  mesh.material = tint === null ? own : copyOf(own, tint);
}
