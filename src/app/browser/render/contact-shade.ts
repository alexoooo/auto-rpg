import "@babylonjs/core/Meshes/thinInstanceMesh.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { boundsCorners, type DrawnBody, type DrawnSegment } from "./drawn-body.ts";
import { isTactical } from "./scene-profile.ts";

/**
 * The shade on the floor, set by eye: `reach` is how high over the floor a part still darkens it, m, ever less, `strength` how dark
 * a part that touches it makes it, `spread` how far past the part the shade runs, `margin` that too, m, and `over` is how high
 * over the floor it is drawn, m.
 */
const SHADE = Object.freeze({ reach: .7, strength: .9, spread: 1.7, margin: .07, over: .012 });

/** A soft round spot, black in its middle and clear at its rim. */
function spot(scene: Scene): StandardMaterial {
  const size = 64;
  const texture = new DynamicTexture("contact-shade", size, scene);
  const context = texture.getContext();
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(0,0,0,1)");
  gradient.addColorStop(.45, "rgba(0,0,0,.75)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  texture.update();
  texture.hasAlpha = true;
  const material = new StandardMaterial("contact-shade", scene);
  material.disableLighting = true;
  material.emissiveColor = Color3.Black();
  material.opacityTexture = texture;
  return material;
}

/** A place on the floor, m. */
type Place = Readonly<Record<"x" | "y" | "z", number>>;
/** The shade under what stands at a place and does not move, `width` by `height` m with its soft rim. The Tactical view must hide it. */
export function standingShade(scene: Scene, { x, y, z }: Place, size: { width: number; height: number }): Mesh {
  const mesh = MeshBuilder.CreateGround("standing-shade", size, scene);
  mesh.material = spot(scene);
  mesh.isPickable = false;
  mesh.position.set(x, y, z);
  return mesh;
}

/**
 * **The dark under what touches the floor.** The key light's shadow falls to one side, and the fires cast none, so without
 * this a boot seems to hover. Each segment near the floor, at y 0, darkens an ellipse of its own outline under it, less the
 * higher it is.
 */
export class ContactShade {
  private readonly scene: Scene;
  private readonly mesh: Mesh;
  private readonly observer;
  private parts: { readonly segment: DrawnSegment; readonly corners: readonly Vector3[]; readonly skin: readonly AbstractMesh[] }[] = [];
  private places = new Float32Array();
  private colours = new Float32Array();
  private readonly corner = new Vector3();

  constructor(scene: Scene) {
    this.scene = scene;
    this.mesh = MeshBuilder.CreateGround("contact-shade", { width: 2, height: 2 }, scene);
    this.mesh.material = spot(scene);
    this.mesh.isPickable = false;
    this.mesh.hasVertexAlpha = true;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.setEnabled(false);
    this.observer = scene.onBeforeRenderObservable.add(() => this.draw());
  }

  /** Shades the floor under `body` while anything of its `skin` is shown. */
  add(body: Pick<DrawnBody, "segments">, skin: readonly AbstractMesh[]): void {
    this.fill([...this.parts, ...[...body.segments.values()].map(segment => ({ segment, corners: boundsCorners(segment), skin }))]);
  }

  clear(): void {
    this.fill([]);
  }

  dispose(): void {
    this.scene.onBeforeRenderObservable.remove(this.observer);
    this.mesh.dispose(false, true);
  }

  private fill(parts: ContactShade["parts"]): void {
    this.parts = parts;
    this.places = new Float32Array(16 * parts.length);
    this.colours = new Float32Array(4 * parts.length);
    this.mesh.thinInstanceSetBuffer("matrix", parts.length ? this.places : null, 16, false);
    this.mesh.thinInstanceSetBuffer("color", parts.length ? this.colours : null, 4, false);
    this.mesh.setEnabled(parts.length > 0);
  }

  private draw(): void {
    // The Tactical view draws no textures, without which a spot is a black square.
    this.mesh.isVisible = !isTactical(this.scene);
    if (!this.mesh.isVisible || !this.parts.length) return;
    this.parts.forEach(({ segment, corners, skin }, i) => {
      // Where the part's corners fall on the floor, and how they spread there, stand for its outline.
      const pose = segment.node.computeWorldMatrix();
      let [low, x, z, xx, xz, zz] = [Infinity, 0, 0, 0, 0, 0];
      for (const local of corners) {
        const at = Vector3.TransformCoordinatesToRef(local, pose, this.corner);
        low = Math.min(low, at.y);
        x += at.x / corners.length;
        z += at.z / corners.length;
        xx += at.x * at.x / corners.length;
        xz += at.x * at.z / corners.length;
        zz += at.z * at.z / corners.length;
      }
      [xx, xz, zz] = [Math.max(0, xx - x * x), xz - x * z, Math.max(0, zz - z * z)];
      // The spread's square root turns a round spot into the ellipse.
      const s = Math.sqrt(Math.max(0, xx * zz - xz * xz));
      const t = Math.sqrt(xx + zz + 2 * s) || 1;
      const at = 16 * i;
      this.places.fill(0, at, at + 16);
      this.places[at] = SHADE.spread * (xx + s) / t + SHADE.margin;
      this.places[at + 2] = this.places[at + 8] = SHADE.spread * xz / t;
      this.places[at + 10] = SHADE.spread * (zz + s) / t + SHADE.margin;
      this.places[at + 5] = this.places[at + 15] = 1;
      this.places[at + 12] = x;
      this.places[at + 13] = SHADE.over;
      this.places[at + 14] = z;
      const near = Math.min(1, Math.max(0, 1 - low / SHADE.reach));
      const shaded = low > -SHADE.reach && skin.some(mesh => mesh.isVisible && mesh.isEnabled());
      this.colours.set([1, 1, 1, shaded ? SHADE.strength * near : 0], 4 * i);
    });
    this.mesh.thinInstanceBufferUpdated("matrix");
    this.mesh.thinInstanceBufferUpdated("color");
  }
}
