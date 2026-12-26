import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { Quaternion } from "@babylonjs/core/Maths/math.vector.js";
import type { AssetContainer } from "@babylonjs/core/assetContainer.js";
import { cos, sin } from "../../../core/math/real.ts";
import type { KitPlacement } from "../../../game/environment/furniture.ts";

/** The side of the squares that merged geometry is parted into, m, so that a view draws only what is near it. */
const PART = 8;
/** The kit's square pieces of paving, which lie any of four ways round, so that a crack in one is not seen in a row. */
const SQUARE = /^(paving\d|slabs-(large|broken|fractured))$/;

/** Gives each placement in `merged`, of `count` vertices one after another, its own place on its maps and its own shade by its `index`,
 * so that no two of a piece look alike. */
function cutApart(merged: Mesh, placed: readonly { index: number; count: number }[]): void {
  const places = merged.getVerticesData(VertexBuffer.UVKind)!;
  const colours = merged.getVerticesData(VertexBuffer.ColorKind)!;
  let at = 0;
  for (const { index: i, count } of placed) {
    // Multiples of an irrational number spread evenly and never come round.
    const [u, v, shade] = [i * .7548777, i * .5698403, .84 + .16 * (i * .6180340 % 1)] as const;
    for (const end = at + count; at < end; at++) {
      places[at * 2]! += u % 1;
      places[at * 2 + 1]! += v % 1;
      for (let c = 0; c < 3; c++) colours[at * 4 + c]! *= shade;
    }
  }
  merged.setVerticesData(VertexBuffer.UVKind, places);
  merged.setVerticesData(VertexBuffer.ColorKind, colours);
}

/**
 * Bake placements once, optionally batching by material and by place. A kit mesh is named `<piece>__<material>`;
 * each placement clones the piece's geometry in game metres. Individual pieces retain their
 * collider identity; merged decorative geometry retains only its material identity, in its name.
 */
export function assembleCryptKit(
  container: AssetContainer,
  placements: readonly KitPlacement[],
  { merge = true }: { readonly merge?: boolean } = {},
): Mesh[] {
  const root = container.meshes.find(mesh => mesh.name === "__root__");
  if (root) {
    root.rotationQuaternion = Quaternion.Identity();
    root.scaling.setAll(1);
    root.computeWorldMatrix(true);
  }
  const sources = container.meshes.filter((mesh): mesh is Mesh => mesh instanceof Mesh && mesh.getTotalVertices() > 0);
  const batches = new Map<string, { material: string; meshes: Mesh[]; placed: { index: number; count: number }[] }>();
  const placedMeshes: Mesh[] = [];
  for (const [index, placement] of placements.entries()) {
    const pieces = sources.filter(mesh => mesh.name.startsWith(placement.piece + "__"));
    if (!pieces.length) throw new Error(`Missing crypt kit piece: ${placement.piece}`);
    for (const source of pieces) {
      const placed = source.clone(`kit.${index}.${source.name}`, null, true)!;
      placed.parent = null;
      placed.setEnabled(true);
      placed.position.set(placement.x, 0, placement.z);
      const turn = placement.turn + (SQUARE.test(placement.piece) ? Math.floor(index * .7548777 % 1 * 4) * Math.PI / 2 : 0);
      placed.rotationQuaternion = new Quaternion(0, sin(turn / 2), 0, cos(turn / 2));
      placed.scaling.setAll(1);
      placed.computeWorldMatrix(true);
      placed.metadata = { ...placed.metadata, kitPlacement: placement };
      placedMeshes.push(placed);
      const material = source.name.split("__")[1]!;
      const key = `${material}:${Math.floor(placement.x / PART)}:${Math.floor(placement.z / PART)}`;
      let batch = batches.get(key);
      if (!batch) {
        batch = { material, meshes: [], placed: [] };
        batches.set(key, batch);
      }
      batch.meshes.push(placed);
      batch.placed.push({ index, count: placed.getTotalVertices() });
    }
  }
  for (const source of sources) source.setEnabled(false);
  if (!merge) return placedMeshes;
  const mergedMeshes: Mesh[] = [];
  for (const { material, meshes, placed } of batches.values()) {
    const merged = Mesh.MergeMeshes(meshes, true, true, undefined, false, false);
    if (!merged) throw new Error(`Cannot assemble crypt ${material}`);
    merged.name = "reference." + material;
    cutApart(merged, placed);
    container.meshes.push(merged);
    mergedMeshes.push(merged);
  }
  return mergedMeshes;
}
