/**
 * **How what stands before a fighter is seen through** (`SeeThrough`), in every scene and both its views: a wall, a pillar or
 * a brazier that the camera's line to a body passes through is drawn with gaps, so that the body shows behind it.
 */
import { Camera } from "@babylonjs/core/Cameras/camera.js";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { SubMesh } from "@babylonjs/core/Meshes/subMesh.js";
import type { Scene } from "@babylonjs/core/scene.js";

interface Ground {
  readonly x: number;
  readonly z: number;
}

/**
 * The rule, set by eye. The shader drops a share of a surface's pixels by a 4x4 ordered dither; the share is greatest where the
 * surface covers the fighter's body on screen and falls smoothly to none at the rim of an oval around it, so the opening has no
 * edge. Its heart keeps half the stone, as a checkerboard: a wall only partly transparent makes it obvious that somebody is
 * behind it, where one nearly gone reads as no wall.
 */
const SEE_THROUGH = Object.freeze({
  /** The oval's centre above the floor the fighter is on, m: the middle of the body. */
  centre: 0.9,
  /** How many fighters at once: what the shader works through for each pixel. */
  fighters: 8,
  /** The share dropped at the oval's heart: 8 of 16 pixels, which the dither draws as a checkerboard. */
  most: 0.5,
  /**
   * A wall behind a fighter hides nothing: the drop rises from none to full over this far toward the camera, m. A wall a human is
   * pressed against has its face 0.28 m off their centre, toward a camera square to it: at 0.32 that is 0.957 of the full drop,
   * which the dither draws as the full 8 of 16 pixels.
   */
  ahead: 0.32,
  /** A wall's foot stays whole below the first height and is fully in the opening above the second, m: the footprint reads. */
  foot: Object.freeze([0.1, 0.5] as const),
});

/**
 * An opening's half-width and half-height on screen, in metres at the fighter, and out to what share of its radius the drop is
 * full. `body` is the fighter alone, so that a bench at its feet stays whole. `room` shows a bit of the room round them too, so
 * it is wide and most of its radius is the fade.
 */
const OPENINGS = Object.freeze({
  body: Object.freeze({ across: 1.15, up: 1.02, soft: 0.6 }),
  room: Object.freeze({ across: 3.6, up: 3.2, soft: 0.2 }),
});

/** A fighter who is seen through what stands before them: where they stand, and how much is opened round them. */
export interface SeenThrough extends Ground {
  readonly opening: keyof typeof OPENINGS;
}

/** A camera looks along its own third axis. */
const TOWARD_CAMERA = new Vector3(0, 0, -1);

const f = (v: number) => v.toFixed(4);
const [FOOT, KNEE] = SEE_THROUGH.foot;

// The uniforms are not declared here: `getUniforms` puts them in the material's uniform buffer, and Babylon declares that.
// The discard comes before any light is worked out. `seeThroughEye` is where the camera stands, its last number 1; for an
// orthographic camera, whose lines of sight are all one way, it is the way to the camera, its last number 0.
const FRAGMENT = Object.freeze({
  CUSTOM_FRAGMENT_DEFINITIONS: `
#ifdef SEE_THROUGH
float seeThroughBayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float seeThroughBayer4(vec2 a) { return seeThroughBayer2(0.5 * a) * 0.25 + seeThroughBayer2(a); }
#endif
`,
  CUSTOM_FRAGMENT_MAIN_BEGIN: `
#ifdef SEE_THROUGH
if (vPositionW.y > ${f(FOOT)}) {
  vec3 seeRay = normalize(seeThroughEye.xyz - seeThroughEye.w * vPositionW);
  float seeLevel = max(length(seeRay.xz), 0.0001);
  vec2 seeToward = seeRay.xz / seeLevel;
  float seeOpen = 0.0;
  for (int i = 0; i < int(seeThroughCount); i++) {
    vec4 seen = seeThroughFighters[i];
    vec2 off = vPositionW.xz - seen.xy;
    float along = dot(off, seeToward), across = off.x * seeToward.y - off.y * seeToward.x;
    float up = (vPositionW.y - ${f(SEE_THROUGH.centre)}) * seeLevel - along * seeRay.y;
    float soft = seeThroughSoft[i].x;
    seeOpen = max(seeOpen, (1.0 - smoothstep(soft, 1.0, length(vec2(across, up) / seen.zw)))
      * smoothstep(0.0, ${f(SEE_THROUGH.ahead)}, along));
  }
  if (seeThroughBayer4(gl_FragCoord.xy) < ${f(SEE_THROUGH.most)} * seeOpen * smoothstep(${f(FOOT)}, ${f(KNEE)}, vPositionW.y)) discard;
}
#endif
`,
});

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** What the shader is told each frame. */
interface SeenFrame {
  /** Who is seen through what stands before them: where each stands and its opening's half-width and half-height. */
  readonly fighters: Float32Array;
  /** Out to what share of each opening's radius the drop is full, the first of four numbers. */
  readonly soft: Float32Array;
  count: number;
  /** Where the camera stands, or the way to it (`FRAGMENT`). */
  readonly eye: Vector3;
  /** 1 where `eye` is a place, 0 where it is a way. */
  placed: number;
}

// Node loads this file with the dungeon's world: no parameter properties, nothing page-only.
class SeeThroughPlugin extends MaterialPluginBase {
  private readonly frame: SeenFrame;

  constructor(material: Material, frame: SeenFrame) {
    super(material, "SeeThrough", 205, { SEE_THROUGH: false });
    this.frame = frame;
    this.doNotSerialize = true;
    this._enable(true);
  }

  override getClassName(): string { return "SeeThroughPlugin"; }
  override isCompatible(shaderLanguage: ShaderLanguage): boolean { return shaderLanguage === ShaderLanguage.GLSL; }
  override prepareDefines(defines: MaterialDefines): void {
    (defines as MaterialDefines & { SEE_THROUGH: boolean }).SEE_THROUGH = true;
  }
  override getUniforms(): { ubo: { name: string; size: number; type: string; arraySize?: number }[]; fragment: string } {
    const arraySize = SEE_THROUGH.fighters;
    return {
      ubo: [{ name: "seeThroughFighters", size: 4, type: "vec4", arraySize }, { name: "seeThroughSoft", size: 4, type: "vec4", arraySize },
        { name: "seeThroughEye", size: 4, type: "vec4" }, { name: "seeThroughCount", size: 1, type: "float" }],
      // Read only where there are no uniform buffers.
      fragment: `#ifdef SEE_THROUGH\nuniform vec4 seeThroughFighters[${arraySize}];\nuniform vec4 seeThroughSoft[${arraySize}];\n`
        + "uniform vec4 seeThroughEye;\nuniform float seeThroughCount;\n#endif\n",
    };
  }
  override getCustomCode(shaderType: string, shaderLanguage = ShaderLanguage.GLSL): null | Record<string, string> {
    return shaderType === "fragment" && shaderLanguage === ShaderLanguage.GLSL ? FRAGMENT : null;
  }
  override bindForSubMesh(uniformBuffer: UniformBuffer, _scene: Scene, _engine: AbstractEngine, _subMesh: SubMesh): void {
    const { fighters, soft, count, eye, placed } = this.frame;
    uniformBuffer.updateFloatArray("seeThroughFighters", fighters);
    uniformBuffer.updateFloatArray("seeThroughSoft", soft);
    uniformBuffer.updateFloat4("seeThroughEye", eye.x, eye.y, eye.z, placed);
    uniformBuffer.updateFloat("seeThroughCount", count);
  }
}

/** One scene's see-through surfaces, and who is seen through them. */
export class SeeThrough {
  private readonly frame: SeenFrame = {
    fighters: new Float32Array(4 * SEE_THROUGH.fighters), soft: new Float32Array(4 * SEE_THROUGH.fighters),
    count: 0, eye: new Vector3(), placed: 1,
  };

  /** Has what `material` draws open before a fighter. */
  attach(material: Material): void { new SeeThroughPlugin(material, this.frame); }

  /**
   * Opens what stands between `camera`, as it stands now, and `fighters`: where there are more of them than the shader takes, those
   * nearest `about`. Called each frame, once the camera and the bodies are placed.
   */
  show(camera: Camera, about: Ground, fighters: readonly SeenThrough[]): void {
    const { frame } = this;
    const off = ({ x, z }: Ground) => Math.hypot(x - about.x, z - about.z);
    const nearest = [...fighters].sort((a, b) => off(a) - off(b)).slice(0, SEE_THROUGH.fighters);
    nearest.forEach(({ x, z, opening }, i) => {
      const { across, up, soft } = OPENINGS[opening];
      frame.fighters.set([x, z, across, up], 4 * i);
      frame.soft[4 * i] = soft;
    });
    frame.count = nearest.length;
    const parallel = camera.mode === Camera.ORTHOGRAPHIC_CAMERA;
    if (parallel) camera.getDirectionToRef(TOWARD_CAMERA, frame.eye);
    else frame.eye.copyFrom(camera.position);
    frame.placed = parallel ? 0 : 1;
  }

  /** How far what stands at `at` is opened, from 0 to 1, where the shader drops most: the shader's rule, so change both. */
  openness(at: Vector3): number {
    const { fighters, soft, count, eye, placed } = this.frame;
    const ray = eye.subtract(at.scale(placed)).normalize();
    const level = Math.max(Math.hypot(ray.x, ray.z), 0.0001);
    const [towardX, towardZ] = [ray.x / level, ray.z / level];
    let open = 0;
    for (let i = 0; i < count; i++) {
      const [x = 0, z = 0, wide = 1, high = 1] = fighters.subarray(4 * i);
      const [dx, dz] = [at.x - x, at.z - z];
      const along = dx * towardX + dz * towardZ;
      const across = dx * towardZ - dz * towardX;
      const up = (at.y - SEE_THROUGH.centre) * level - along * ray.y;
      const off = Math.hypot(across / wide, up / high);
      open = Math.max(open, (1 - smoothstep(soft[4 * i]!, 1, off)) * smoothstep(0, SEE_THROUGH.ahead, along));
    }
    return open * smoothstep(FOOT, KNEE, at.y);
  }
}
