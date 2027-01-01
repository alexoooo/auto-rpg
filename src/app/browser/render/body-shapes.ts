import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { loadArtAssets } from "./art-assets.ts";
import type { DrawnBody, DrawnSegment } from "./drawn-body.ts";
import { carriedFrame } from "../../../core/bodies/build/rigid.ts";
import {
  localDirection, localPoint, type CarriedSpec, type ItemSpec, type SegmentFrame, type ShapeSpec,
} from "../../../core/bodies/spec/body.ts";
import { convexHull } from "../../../core/bodies/spec/hull.ts";
import { length, normalize, sub } from "../../../core/bodies/spec/vec.ts";
import { acos } from "../../../core/math/real.ts";

/**
 * **The body as the solver sees it**: each segment's collision shape, drawn on its node.
 * Nothing drawn here collides or decides anything; it is the shapes the spec gave the engine, so what
 * the page shows is what moves.
 */
export interface BodyShapes {
  readonly meshes: readonly Mesh[];
  dispose(): void;
}


/** `shape` as a mesh in its segment's coordinates; a capsule's `ends` are round as it collides, or flat, as a turned haft is cut. */
function shapeMesh(name: string, frame: SegmentFrame, shape: ShapeSpec, scene: Scene, ends: "round" | "flat" = "round"): Mesh {
  switch (shape.kind) {
    case "capsule": {
      const r = shape.radius.value;
      const span = sub(shape.to.value, shape.from.value);
      if (length(span) === 0) {
        const mesh = MeshBuilder.CreateSphere(name, { diameter: 2 * r, segments: 16 }, scene);
        mesh.position = Vector3.FromArray(localPoint(frame, shape.from.value));
        return mesh;
      }
      const height = length(span) + 2 * r;
      const mesh = ends === "round"
        ? MeshBuilder.CreateCapsule(name, { radius: r, height, tessellation: 16, subdivisions: 1 }, scene)
        : MeshBuilder.CreateCylinder(name, { diameter: 2 * r, height, tessellation: 16 }, scene);
      const from = Vector3.FromArray(localPoint(frame, shape.from.value));
      const to = Vector3.FromArray(localPoint(frame, shape.to.value));
      mesh.position = from.add(to).scaleInPlace(0.5);
      // The capsule is built along its y; turn y onto the span, in the segment's coordinates.
      const along = normalize(localDirection(frame, span));
      const axis = Vector3.Cross(Vector3.Up(), new Vector3(...along));
      const angle = acos(Math.max(-1, Math.min(1, along[1])));
      mesh.rotationQuaternion = axis.lengthSquared() > 1e-12
        ? Quaternion.RotationAxis(axis.normalize(), angle)
        : along[1] > 0 ? Quaternion.Identity() : Quaternion.RotationAxis(Vector3.Right(), Math.PI);
      return mesh;
    }
    case "box": {
      const [w, h, d] = shape.size.value;
      const mesh = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
      mesh.position = Vector3.FromArray(localPoint(frame, shape.centre.value));
      return mesh;
    }
    case "sphere": {
      const mesh = MeshBuilder.CreateSphere(name, { diameter: 2 * shape.radius.value, segments: 16 }, scene);
      mesh.position = Vector3.FromArray(localPoint(frame, shape.centre.value));
      return mesh;
    }
    case "hull": {
      // Each face with its own corners, so it is shaded flat, and its outward normal; laid down
      // in both windings, so one of them faces out whatever the scene's handedness.
      const points = shape.points.map((p) => Vector3.FromArray(localPoint(frame, p.value)));
      const { faces, planes } = convexHull(points.map((p) => [p.x, p.y, p.z] as const));
      const positions: number[] = [];
      const normals: number[] = [];
      const indices: number[] = [];
      faces.forEach((corners, f) => {
        for (const order of [[0, 1, 2], [0, 2, 1]]) {
          const at = positions.length / 3;
          for (const k of order) {
            const p = points[corners[k]!]!;
            positions.push(p.x, p.y, p.z);
            normals.push(...planes[f]!.normal);
          }
          indices.push(at, at + 1, at + 2);
        }
      });
      const data = new VertexData();
      Object.assign(data, { positions, indices, normals });
      const mesh = new Mesh(name, scene);
      data.applyToMesh(mesh);
      return mesh;
    }
    default: {
      const never: never = shape;
      throw new Error(`unknown shape ${JSON.stringify(never)}`);
    }
  }
}

/** The faint grey sheen of the plain shapes, set by eye. */
const SHEEN = 0.08;

/** Draw every segment and contact region in the body's colour, and what its hands hold in plain colours (`CARRIED`). */
export function drawBody(built: DrawnBody, scene: Scene, tint: Color3): BodyShapes {
  const material = new StandardMaterial(`${built.spec.model}.view`, scene);
  material.diffuseColor = tint;
  material.specularColor = new Color3(SHEEN, SHEEN, SHEEN);
  const meshes: Mesh[] = [];
  /** `segment`'s regions as its rigid body has them now. */
  const regionsOf = (segment: DrawnSegment): Mesh[] => segment.rigid.owners.flatMap((owner, k) => {
    if (owner.kind !== "region") return [];
    const region = shapeMesh(`${segment.node.name}.contact.${owner.region.name}`, segment.frame, segment.rigid.shapes[k]!, scene);
    region.parent = segment.node;
    region.material = material;
    return [region];
  });
  const changing: { segment: DrawnSegment; mesh: Mesh; regions: Mesh[]; rigid: DrawnSegment["rigid"] }[] = [];
  for (const segment of built.segments.values()) {
    // Its own shape and regions as they are now, a hand's in its pose and a foot's with its toes; what it holds is `held`'s.
    const mesh = shapeMesh(`${segment.node.name}.view`, segment.frame, segment.rigid.shapes[0]!, scene);
    mesh.parent = segment.node;
    mesh.material = material;
    const regions = regionsOf(segment);
    meshes.push(mesh, ...regions);
    if (segment.configuration || segment.toes) changing.push({ segment, mesh, regions, rigid: segment.rigid });
  }
  const held = drawHeld(built, `${built.spec.model}.view.held`, scene, (name, substance) => {
    const plain = new StandardMaterial(name, scene);
    plain.diffuseColor = CARRIED[substance].plain;
    plain.specularColor = new Color3(SHEEN, SHEEN, SHEEN);
    return plain;
  });
  meshes.push(...held.meshes);
  const observer = scene.onBeforeRenderObservable.add(() => {
    for (const item of changing) {
      // Hands and toes can move while their tactical geometry is hidden. Read their current
      // shape when shown again, before that frame draws.
      if (!item.mesh.isEnabled() && !item.regions.some(region => region.isEnabled())) continue;
      const rigid = item.segment.rigid;
      if (rigid === item.rigid) continue;
      item.rigid = rigid;
      const replacement = shapeMesh(`${item.mesh.name}.geometry`, item.segment.frame, item.rigid.shapes[0]!, scene);
      replacement.geometry!.applyToMesh(item.mesh);
      item.mesh.position.copyFrom(replacement.position);
      // Only a capsule is turned in its segment's coordinates; a box, sphere or hull is not.
      item.mesh.rotationQuaternion = replacement.rotationQuaternion ? replacement.rotationQuaternion.clone() : Quaternion.Identity();
      replacement.dispose(false, false);
      // The regions drawn again, in `meshes` in place of the last, shown as the segment's own shape is.
      for (const region of item.regions) {
        meshes.splice(meshes.indexOf(region), 1);
        region.dispose(false, false);
      }
      item.regions = regionsOf(item.segment);
      for (const region of item.regions) region.setEnabled(item.mesh.isEnabled(false));
      meshes.push(...item.regions);
    }
  });
  return {
    meshes,
    dispose() {
      scene.onBeforeRenderObservable.remove(observer);
      for (const mesh of meshes) mesh.dispose(false, false);
      held.dispose();
      material.dispose();
    },
  };
}

/**
 * What a hand holds, as a surface, set by eye. The steel is neutral, to keep it legible against either character's skin,
 * and not wholly metal, so that it has a colour of its own where nothing is reflected. One repeat
 * of its images covers `span`, m, long on steel, whose tarnish is rubbed out into streaks. `relieved` is
 * how deep they are, and `bright` how far a dark image is raised to the colour it is seen with. `plain` is its colour
 * among the plain shapes, which have no images: lighter than the floor and walls there, so that it stands out from them.
 */
const CARRIED = Object.freeze({
  wood: {
    colour: new Color3(.45, .38, .31), plain: new Color3(.66, .47, .29),
    metallic: 0, roughness: .75, span: { across: .35, along: .35 }, relieved: 1,
    bright: 14, grain: "crypt-kit/wood-albedo.png", packed: null, relief: "crypt-kit/wood-normal.png",
  },
  metal: {
    colour: new Color3(.58, .61, .64), plain: new Color3(.86, .89, .92),
    metallic: .8, roughness: .6, span: { across: .2, along: 3 }, relieved: .3,
    bright: 1, grain: null, packed: "forge/bronze-orm.png", relief: "forge/bronze-normal.png",
  },
});
/** How far a carried item's faces are shaded as if rounded, from 0, flat: a blade is ground to a curve, and its shine runs along it. */
const GROUND = 1.2;

/** Lays out `parts`, the pieces of one item in its own frame, for its surface's images, in metres across it and along it, and
 * shades them as rounded about its middle line the way it is longest (`GROUND`): grain and shine run on from piece to piece. */
function groundFaces(parts: readonly Mesh[]): void {
  const placed = parts.map((mesh) => {
    const { minimum, maximum } = mesh.getBoundingInfo();
    return { mesh, at: mesh.position.asArray(), low: minimum.add(mesh.position).asArray(), high: maximum.add(mesh.position).asArray() };
  });
  const low = [0, 1, 2].map((axis) => Math.min(...placed.map((part) => part.low[axis]!)));
  const high = [0, 1, 2].map((axis) => Math.max(...placed.map((part) => part.high[axis]!)));
  const reach = high.map((end, axis) => end - low[axis]!);
  const longest = reach.indexOf(Math.max(...reach));
  const middle = high.map((end, axis) => (end + low[axis]!) / 2);
  for (const part of placed) {
    const half = middle.map((centre, axis) => Math.max(part.high[axis]! - centre, centre - part.low[axis]!));
    const places = part.mesh.getVerticesData(VertexBuffer.PositionKind)!;
    const normals = Array.from(part.mesh.getVerticesData(VertexBuffer.NormalKind)!, (along, i) => {
      const axis = i % 3;
      return axis === longest ? along : along + GROUND * (places[i]! + part.at[axis]! - middle[axis]!) / half[axis]!;
    });
    part.mesh.setVerticesData(VertexBuffer.NormalKind, normals);
    // Across the item its two sides are added, so that no face of it lies along the images and no seam shows.
    const at = (corner: number, axis: number) => places[3 * corner + axis]! + part.at[axis]!;
    const [across, through] = [0, 1, 2].filter((axis) => axis !== longest) as [number, number];
    const laid = Array.from({ length: places.length / 3 }, (_, k) => [at(k, across) + at(k, through), at(k, longest)]).flat();
    part.mesh.setVerticesData(VertexBuffer.UVKind, laid);
  }
}

/** A carried item's surface. Its images arrive after it, and until then it has its colour alone. */
function carriedMaterial(name: string, substance: keyof typeof CARRIED, scene: Scene): PBRMaterial {
  const look = CARRIED[substance];
  const material = new PBRMaterial(name, scene);
  material.albedoColor = look.colour.toLinearSpace();
  material.metallic = look.metallic;
  material.roughness = look.roughness;
  let kept = true;
  material.onDisposeObservable.addOnce(() => { kept = false; });
  void loadArtAssets().then((art) => {
    if (!kept) return;
    const image = (asset: string) => {
      const texture = new Texture(art.texture(asset), scene);
      texture.uScale = 1 / look.span.across;
      texture.vScale = 1 / look.span.along;
      return texture;
    };
    if (look.grain) {
      material.albedoTexture = image(look.grain);
      material.albedoTexture.level = look.bright;
    }
    if (look.packed) {
      material.metallicTexture = image(look.packed);
      material.useRoughnessFromMetallicTextureAlpha = false;
      material.useRoughnessFromMetallicTextureGreen = true;
      material.useMetallnessFromMetallicTextureBlue = true;
    }
    material.bumpTexture = image(look.relief);
    material.bumpTexture.level = look.relieved;
  });
  return material;
}

/** What `shape` of `item` is made of: the part a hand closes on is of wood, whatever the rest is. */
const madeOf = (item: ItemSpec, shape: ShapeSpec): keyof typeof CARRIED =>
  item.substance === "metal" && !(shape.kind === "capsule" && shape.radius.value === item.grip?.value) ? "metal" : "wood";

/** An item's own frame, where nobody holds it. */
const OWN_FRAME: SegmentFrame = { origin: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

/** Draw `item` where nobody holds it, in its own frame on `parent`. */
export function drawItem(item: ItemSpec, parent: TransformNode, scene: Scene): BodyShapes {
  const materials = new Map<string, PBRMaterial>();
  const meshes = [...item.shapes, ...(item.contacts ?? []).map(({ shape }) => shape)].map((shape, i) => {
    const mesh = shapeMesh(`${parent.name}.${i}`, OWN_FRAME, shape, scene, "flat");
    const substance = madeOf(item, shape);
    let material = materials.get(substance);
    if (!material) materials.set(substance, material = carriedMaterial(`${parent.name}.${substance}`, substance, scene));
    mesh.parent = parent;
    mesh.material = material;
    return mesh;
  });
  groundFaces(meshes);
  return {
    meshes,
    dispose() {
      for (const mesh of meshes) mesh.dispose(false, false);
      for (const material of materials.values()) material.dispose(false, true);
    },
  };
}

/** Draw what `built`'s hands hold as the World view shows it: the skin has no mesh for a carried item. */
export const drawCarried = (built: DrawnBody, scene: Scene): BodyShapes =>
  drawHeld(built, `${built.spec.model}.view.carried`, scene, (name, substance) => carriedMaterial(name, substance, scene));

/**
 * Draw what `built`'s hands hold, as the solver has it, each substance in the material `made` for it: each segment's rigid
 * body is its own shape with its natural regions and carried items (`rigidOf`); carried items and their regions are drawn here.
 */
function drawHeld(built: DrawnBody, prefix: string, scene: Scene,
  made: (name: string, substance: keyof typeof CARRIED) => Material): BodyShapes {
  const materials = new Map<string, Material>();
  const meshes: Mesh[] = [];
  const holds: TransformNode[] = [];
  for (const segment of built.segments.values()) {
    const items = new Map<CarriedSpec, { frame: SegmentFrame; hold: TransformNode; parts: Mesh[] }>();
    segment.rigid.shapes.slice(1).forEach((shape, i) => {
      const owner = segment.rigid.owners[i + 1]!;
      if (owner.kind !== "carried" && owner.kind !== "carried-region") return;
      const { item } = owner.carried;
      const substance = madeOf(item, shape);
      let material = materials.get(substance);
      if (!material) {
        material = made(`${prefix}.${substance}`, substance);
        materials.set(substance, material);
      }
      let held = items.get(owner.carried);
      if (!held) {
        // An item is drawn in its own frame, which its hold places in the segment's.
        const frame = carriedFrame(owner.carried);
        const hold = new TransformNode(`${segment.node.name}.hold.${i}`, scene);
        hold.parent = segment.node;
        hold.position = Vector3.FromArray(localPoint(segment.frame, frame.origin));
        const [x, y, z] = [frame.x, frame.y, frame.z].map((axis) => Vector3.FromArray(localDirection(segment.frame, axis)));
        hold.rotationQuaternion = Quaternion.RotationQuaternionFromAxis(x!, y!, z!);
        holds.push(hold);
        items.set(owner.carried, held = { frame, hold, parts: [] });
      }
      const mesh = shapeMesh(`${segment.node.name}.carried.${i}`, held.frame, shape, scene, "flat");
      mesh.parent = held.hold;
      mesh.material = material;
      meshes.push(mesh);
      held.parts.push(mesh);
    });
    for (const { parts } of items.values()) groundFaces(parts);
  }
  return {
    meshes,
    dispose() {
      for (const mesh of meshes) mesh.dispose(false, false);
      for (const hold of holds) hold.dispose();
      for (const material of materials.values()) material.dispose(false, true);
    },
  };
}
