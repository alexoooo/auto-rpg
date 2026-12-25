import { ClusteredLightContainer } from "@babylonjs/core/Lights/Clustered/clusteredLightContainer.js";
import { PointLight } from "@babylonjs/core/Lights/pointLight.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import type { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import "@babylonjs/core/Lights/Clustered/clusteredLightingSceneComponent.js";
import { flames, type FlameSize } from "./fire.ts";
import { orthographicLightProxy } from "./light-proxy.ts";

/** One fire: the middle of its flame and where its light stands, m, and its light's colour and steady strength. */
export interface Fire {
  readonly flame: Vector3;
  readonly light: Vector3;
  readonly colour: Color3;
  readonly intensity: number;
  /** Its flame's size, a torch's where not given (`FLAME_VOLUME`). */
  readonly size?: FlameSize;
  /** The flame's own tint, where it is not the fire's usual one. */
  readonly tint?: Color3;
}

/** How fires burn, set by eye. */
export interface Burning {
  /** How far a light swings about its steady strength, either way, and how fast, rad/s. */
  readonly flicker: number;
  readonly rate: number;
  /** The contribution at which a light's range is drawn (`lightRange`). */
  readonly cutoff: number;
}

/** From one fire to the next the flicker is this much later, rad, so that no two swing together. */
const FLICKER_STAGGER = 1.7;
/**
 * How many fires light a scene where a clustered container is not supported: a material carries four lights, and a
 * screen's fill and its key take two of them.
 */
const FALLBACK_LIGHTS = 2;

/**
 * How far a light reaches, m: to where the inverse square of its distance has brought it down to `cutoff`. The clustered
 * container culls by it, so that what is out of a light's reach costs nothing; `fadeAtRange` leaves no edge there. The
 * container's tile fit is exact under an orthographic camera only because `orthographicLightProxy` makes it so.
 */
export const lightRange = (intensity: number, cutoff: number): number => Math.sqrt(intensity / cutoff);

/**
 * Has every physical material of `scene`, those to come too, take a light as fading to nothing at its range. Left to
 * itself such a material takes a light as never ending, and its range then shows as an edge.
 */
function fadeAtRange(scene: Scene): void {
  const fade = (material: Material) => { if (material instanceof PBRMaterial) material.useGLTFLightFalloff = true; };
  scene.materials.forEach(fade);
  scene.onNewMaterialAddedObservable.add(fade);
}

/** The indices of the `count` of `lights` nearest `at` on the ground. */
export const nearestLights = (
  lights: readonly { readonly position: Vector3 }[], at: { readonly x: number; readonly z: number }, count: number,
): number[] =>
  lights
    .map((light, i) => ({ i, d: Math.hypot(light.position.x - at.x, light.position.z - at.z) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, count)
    .map(o => o.i);

/**
 * **A scene's fires**: a flame and a light at each, burning at a time of their own that only `burn` moves. All the lights
 * are in one clustered container, which a material counts as one light, so that every fire lights every surface; where
 * the device does not support one, the nearest few light the scene (`keepNearest`).
 */
export class BurningLights {
  /** Each fire's flame, in the order given. */
  readonly flames: readonly Mesh[];
  /** Whether the lights are in a clustered container rather than plain lights. */
  readonly clustered: boolean;

  private readonly look;
  private readonly fires: readonly Fire[];
  private readonly burning: Burning;
  private readonly lights: readonly PointLight[];
  private readonly container: ClusteredLightContainer | null;
  private lit = true;

  constructor(scene: Scene, name: string, fires: readonly Fire[], burning: Burning) {
    this.fires = fires;
    this.burning = burning;
    this.look = flames(scene);
    fadeAtRange(scene);
    this.flames = fires.map((fire, i) => {
      const flame = this.look.create(`${name}.flame.${i}`, fire.flame, fire.size);
      if (fire.tint) this.look.setTint(flame, fire.tint);
      return flame;
    });
    this.lights = fires.map((fire, i) => {
      const light = new PointLight(`${name}.light.${i}`, fire.light.clone(), scene);
      light.diffuse = fire.colour;
      light.specular = fire.colour;
      light.intensity = fire.intensity;
      light.range = lightRange(fire.intensity + burning.flicker, burning.cutoff);
      return light;
    });
    // The container takes its lights out of `scene.lights`, and its own switch is the only one it reads: a member
    // light's `setEnabled` does nothing once it is inside.
    orthographicLightProxy();
    this.container = this.lights.length && ClusteredLightContainer.IsLightSupported(this.lights[0]!)
      ? new ClusteredLightContainer(`${name}.lights`, [...this.lights], scene) : null;
    this.clustered = this.container?.isSupported ?? false;
  }

  /** Burns the fires the `seconds` a frame took: the flames move on and each light flickers. A page that is paused does not call it. */
  burn(seconds: number): void {
    const { flicker, rate } = this.burning;
    const time = this.look.burn(seconds);
    this.lights.forEach((light, i) => {
      light.intensity = this.fires[i]!.intensity + Math.sin(time * rate + i * FLICKER_STAGGER) * flicker;
    });
  }

  /** Lights the scene by the fires, or not. Plain lights wait for the next `keepNearest`. */
  setLit(lit: boolean): void {
    this.lit = lit;
    this.container?.setEnabled(lit);
  }

  /** Where the lights are not clustered, keeps on the few nearest `at`. */
  keepNearest(at: { readonly x: number; readonly z: number }): void {
    if (this.clustered) return;
    const kept = nearestLights(this.lights, at, FALLBACK_LIGHTS);
    this.lights.forEach((light, i) => {
      const on = this.lit && kept.includes(i);
      if (light.isEnabled() !== on) light.setEnabled(on);
    });
  }

  /** How much of flame `i` is drawn, from 0 to 1. */
  setFade(i: number, fade: number): void {
    this.look.setFade(this.flames[i]!, fade);
  }

  dispose(): void {
    this.look.dispose();
  }
}
