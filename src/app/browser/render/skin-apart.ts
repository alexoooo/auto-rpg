import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { DrawnBody } from "./drawn-body.ts";
import { capsOf, type Caps } from "./skin-caps.ts";

/** A mesh's vertex data: each kind's numbers and how many a vertex has, and the triangles. */
interface Surface {
  readonly count: number;
  readonly indices: Uint32Array;
  readonly kinds: ReadonlyMap<string, { readonly values: Float32Array; readonly stride: number }>;
}

/** Each pair of vertex kinds that names a vertex's bones and their weights, four to a vertex. */
const INFLUENCES = [[VertexBuffer.MatricesIndicesKind, VertexBuffer.MatricesWeightsKind],
  [VertexBuffer.MatricesIndicesExtraKind, VertexBuffer.MatricesWeightsExtraKind]] as const;

/** The bones and weights a surface's vertices have, pair by pair (`INFLUENCES`). */
const influencesOf = ({ kinds }: Surface) => INFLUENCES.filter(([bones, weights]) => kinds.has(bones) && kinds.has(weights))
  .map(([bones, weights]) => [kinds.get(bones)!.values, kinds.get(weights)!.values] as const);

/** What is inside a body where it is cut, set by eye: raw meat, wet enough to shine a little. */
const FLESH = Object.freeze({ colour: Color3.FromHexString("#7a1a17"), roughness: .5 });

const fleshes = new WeakMap<Scene, PBRMaterial>();
/** `scene`'s flesh, which the scene owns and its bodies share. */
function fleshIn(scene: Scene): PBRMaterial {
  let flesh = fleshes.get(scene);
  if (!flesh) {
    fleshes.set(scene, flesh = new PBRMaterial("flesh", scene));
    flesh.albedoColor = FLESH.colour.toLinearSpace();
    flesh.metallic = 0;
    flesh.roughness = FLESH.roughness;
    flesh.backFaceCulling = false;
    flesh.twoSidedLighting = true;
  }
  return flesh;
}

/** A body's segments in pieces: 0 the body, then each part cut off. */
interface Pieces {
  readonly count: number;
  /** The piece each bone is in, by the bone's index. */
  readonly ofBone: readonly number[];
}

/** The pieces of `body` with the segments `off` cut off, its bones following `segmentOf`. */
function piecesOf(body: DrawnBody, segmentOf: readonly (string | null)[], off: ReadonlySet<string>): Pieces {
  const parentOf = new Map(body.spec.joints.map((joint) => [joint.child, joint.parent]));
  // The piece a segment is in: the body while on, else the part cut off at the segment nearest the body.
  const pieces = new Map<string, number>([["", 0]]);
  const pieceOf = (name: string | null): number => {
    let at = name;
    if (at === null || !off.has(at)) return 0;
    for (let up = parentOf.get(at); up !== undefined && off.has(up); up = parentOf.get(at)) at = up;
    if (!pieces.has(at)) pieces.set(at, pieces.size);
    return pieces.get(at)!;
  };
  const ofBone = segmentOf.map(pieceOf);
  return { count: pieces.size, ofBone };
}

/** Which piece each triangle of a surface goes with. */
interface Parting {
  /** The piece that carries most of each triangle by its vertices' weights, the body first among equals. */
  readonly owners: Uint8Array;
  /** The triangles more than one piece carries: a cut runs through these alone. */
  readonly shared: readonly number[];
}

function partingOf(surface: Surface, { count: P, ofBone }: Pieces): Parting {
  const { count, indices } = surface;
  const share = new Float64Array(count * P);
  for (const [bones, weights] of influencesOf(surface)) {
    for (let k = 0; k < bones.length; k++) share[(k >> 2) * P + ofBone[bones[k]!]!]! += weights[k]!;
  }
  const owners = new Uint8Array(indices.length / 3);
  const shared: number[] = [];
  for (let t = 0; t < owners.length; t++) {
    let most = -1;
    let carriers = 0;
    for (let p = 0; p < P; p++) {
      const sum = share[indices[3 * t]! * P + p]! + share[indices[3 * t + 1]! * P + p]! + share[indices[3 * t + 2]! * P + p]!;
      if (sum > 0) carriers++;
      if (sum > most) {
        most = sum;
        owners[t] = p;
      }
    }
    if (carriers > 1) shared.push(t);
  }
  return { owners, shared };
}

/**
 * Weights each vertex of `surface` on the bones of its own piece alone (`pieceOf`, -1 for a vertex no triangle has), and says
 * which were torn: weighted on another piece's too.
 */
function weighOnPieces(surface: Surface, { count: P, ofBone }: Pieces, pieceOf: readonly number[]): Uint8Array {
  const torn = new Uint8Array(surface.count);
  const anchor = Array.from({ length: P }, (_, p) => ofBone.indexOf(p));
  const influences = influencesOf(surface);
  for (let v = 0; v < surface.count; v++) {
    const piece = pieceOf[v]!;
    if (piece < 0) continue;
    let left = 0;
    let dropped = 0;
    for (const [bones, weights] of influences) for (let k = 4 * v; k < 4 * v + 4; k++) {
      if (ofBone[bones[k]!] === piece) left += weights[k]!;
      else {
        dropped += weights[k]!;
        weights[k] = 0;
      }
    }
    if (dropped === 0) continue;
    torn[v] = 1;
    if (left > 0) {
      for (const [, weights] of influences) for (let k = 4 * v; k < 4 * v + 4; k++) weights[k]! /= left;
      continue;
    }
    if (anchor[piece]! < 0) continue;
    const [bones, weights] = influences[0]!;
    bones[4 * v] = anchor[piece]!;
    weights[4 * v] = 1;
  }
  return torn;
}

/** `surface` with the vertices `source` copied after its own. */
function withCopies({ count, kinds }: Surface, indices: Uint32Array, source: readonly number[]): Surface {
  const total = count + source.length;
  return { count: total, indices, kinds: new Map([...kinds].map(([kind, { values, stride }]) => {
    const out = new Float32Array(stride * total);
    out.set(values);
    for (let c = 0; c < source.length; c++) out.copyWithin(stride * (count + c), stride * source[c]!, stride * (source[c]! + 1));
    return [kind, { values: out, stride }];
  })) };
}

/** A surface in pieces, and the caps that close it where it is cut. */
interface Cut {
  readonly surface: Surface;
  readonly caps: Caps;
}

/** `authored` cut in `pieces`, or null where no cut runs through it: each of its triangles moves with one piece as it is. */
function cut(authored: Surface, pieces: Pieces): Cut | null {
  const { count, indices: triangles } = authored;
  const P = pieces.count;
  const { owners, shared } = partingOf(authored, pieces);
  if (shared.length === 0) return null;
  // A vertex is copied for each piece past its first.
  const pieceOf = new Array<number>(count).fill(-1);
  const copies = new Map<number, number>();
  const source: number[] = [];
  const indices = triangles.map((v, k) => {
    const owner = owners[Math.floor(k / 3)]!;
    if (pieceOf[v] === -1) pieceOf[v] = owner;
    if (pieceOf[v] === owner) return v;
    let copy = copies.get(v * P + owner);
    if (copy === undefined) {
      copies.set(v * P + owner, copy = count + source.length);
      source.push(v);
      pieceOf.push(owner);
    }
    return copy;
  });
  const surface = withCopies(authored, indices, source);
  const torn = weighOnPieces(surface, pieces, pieceOf);
  return { surface, caps: capsOf({ positions: surface.kinds.get(VertexBuffer.PositionKind)!.values, indices, owners, torn, shared }) };
}

/** `mesh`'s data as authored. */
function author(mesh: Mesh): Surface {
  if (mesh.subMeshes.length !== 1 || mesh.morphTargetManager) {
    const morphs = mesh.morphTargetManager ? " and morph targets" : "";
    throw new Error(`${mesh.name} cannot be drawn apart: it has ${mesh.subMeshes.length} submeshes${morphs}`);
  }
  const count = mesh.getTotalVertices();
  const kinds = new Map(mesh.getVerticesDataKinds().map((kind) => {
    const values = Float32Array.from(mesh.getVerticesData(kind, true, true)!);
    return [kind, { values, stride: values.length / count }] as const;
  }));
  for (const [bones] of INFLUENCES) {
    if (kinds.has(bones) && kinds.get(bones)!.stride !== 4) throw new Error(`${mesh.name}'s ${bones} are packed, not four to a vertex`);
  }
  return { count, indices: Uint32Array.from(mesh.getIndices(true, true)!), kinds };
}

/** Draws `mesh` as a surface, its geometry made its own: a container's clones share it. */
function draw(mesh: Mesh, { count, indices, kinds }: Surface): void {
  mesh.makeGeometryUnique();
  for (const [kind, { values }] of kinds) mesh.setVerticesData(kind, values, false);
  mesh.setIndices(indices, count);
}

/** Draws `flesh` as the caps of `surfaces`, each of its vertices on the bones of the one it is at. */
function fill(flesh: Mesh, cuts: readonly Cut[]): void {
  const positions: number[] = [];
  const indices: number[] = [];
  const influences = INFLUENCES.slice(0, flesh.numBoneInfluencers > 4 ? 2 : 1).map(() => [[], []] as [number[], number[]]);
  for (const { surface, caps } of cuts) {
    const first = positions.length / 3;
    for (const value of caps.positions) positions.push(value);
    for (const corner of caps.indices) indices.push(first + corner);
    const from = influencesOf(surface);
    for (const at of caps.carriers) influences.forEach((pair, i) => pair.forEach((values, j) => {
      for (let k = 4 * at; k < 4 * at + 4; k++) values.push(from[i]?.[j]![k] ?? 0);
    }));
  }
  // One triangle of no size while there is nothing to fill, so that its shader is made before a fight and not at the first cut.
  if (indices.length === 0) {
    positions.push(0, 0, 0);
    indices.push(0, 0, 0);
    for (const pair of influences) for (const values of pair) values.push(0, 0, 0, 0);
  }
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.normals = [];
  VertexData.ComputeNormals(positions, indices, data.normals);
  const [own, extra] = influences;
  [data.matricesIndices, data.matricesWeights] = own!;
  if (extra) [data.matricesIndicesExtra, data.matricesWeightsExtra] = extra;
  data.applyToMesh(flesh, false);
}

/** A body's skin that comes apart where the body is cut (`skinApart`). */
export interface PartedSkin {
  /** What fills it where it is cut: nothing to see while the body is whole. */
  readonly flesh: Mesh;
  /** Reads the body's segments, each frame, and draws the skin anew only when one of them has come off or back. */
  update(): void;
}

/**
 * **A body's skin drawn apart where the body is cut** (`DrawnSegment.attached`): `meshes`, all on one
 * skeleton, each bone of which follows one segment of `body` (`segmentOf`, by the bone's index; null, a
 * bone no segment carries, which stays with the body). While the body is whole they are as authored. Once
 * a part is off, each mesh is in pieces: the body, and each part cut off, its segments from the cut
 * outward. Each triangle goes with the piece its vertices' weights carry most of, and a vertex two pieces
 * share is drawn twice, each copy weighted on its own piece's bones alone (on the piece's first bone where
 * it had none there), so the cut opens instead of stretching. Each opening is closed with `flesh`
 * (`capsOf`), so a piece looks solid. A body made whole again by a load is drawn as authored.
 */
export function skinApart(meshes: readonly Mesh[], body: DrawnBody, segmentOf: readonly (string | null)[]): PartedSkin {
  const [first] = meshes;
  if (!first || meshes.some(({ skeleton }) => skeleton !== first.skeleton)) throw new Error("a skin that comes apart is on one skeleton");
  const scene = first.getScene();
  const flesh = new Mesh("flesh", scene);
  flesh.parent = first.parent;
  flesh.skeleton = first.skeleton;
  flesh.numBoneInfluencers = Math.max(...meshes.map((mesh) => mesh.numBoneInfluencers));
  flesh.material = fleshIn(scene);
  flesh.isPickable = false;
  flesh.receiveShadows = true;
  // Its bounds are the reference pose's; the body walks away from them.
  flesh.alwaysSelectAsActiveMesh = true;
  fill(flesh, []);

  const segments = [...body.segments.values()];
  const shown = new Uint8Array(segments.length).fill(1);
  let authored: Surface[] | null = null;
  let whole = meshes.map(() => true);
  return {
    flesh,
    update() {
      let moved = false;
      for (let i = 0; i < segments.length; i++) {
        const now = segments[i]!.attached ? 1 : 0;
        if (now !== shown[i]) {
          shown[i] = now;
          moved = true;
        }
      }
      if (!moved) return;
      authored ??= meshes.map(author);
      const off = new Set(segments.filter((segment) => !segment.attached).map((segment) => segment.spec.name));
      const pieces = piecesOf(body, segmentOf, off);
      const cuts = authored.map((surface) => cut(surface, pieces));
      meshes.forEach((mesh, i) => {
        if (cuts[i] || !whole[i]) draw(mesh, cuts[i]?.surface ?? authored![i]!);
      });
      whole = cuts.map((parts) => parts === null);
      fill(flesh, cuts.filter((parts) => parts !== null));
    },
  };
}
