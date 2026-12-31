import { isTactical } from "../render/scene-profile.ts";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine.js";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture.js";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import type { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import type { SubMesh } from "@babylonjs/core/Meshes/subMesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { CUT_AWAY, FOG_SAMPLE, WALL_HEIGHT, fogMask, type SeenThrough } from "../../../game/dungeon/fog.ts";
import { revealScenery } from "./scenery-visibility.ts";
import { valueNoise } from "../render/glsl-noise.ts";
import { MASONRY } from "./masonry.ts";
import { isFloor, type DungeonMap, type Point } from "../../../game/dungeon/map.ts";
import { CAMERA_AZIMUTH, cameraToward } from "../../../game/dungeon/bearing.ts";

/** What ground out of sight is drawn as, set by eye. */
export const FOG_LOOK = Object.freeze({
  /** What remembered ground and walls darken toward, in linear light: a cold near-black, plus a share of the
   * surface's own lit colour, so that remembered stone stays readable and torchlight on it stays warm. */
  memory: Object.freeze([0.012, 0.014, 0.019] as const),
  memoryShare: 0.5,
  /** What is behind everything, in linear light, and what a surface fades to where the unknown begins, so that no
   * unseen wall shows against it. */
  unseen: Object.freeze([0.008, 0.010, 0.016] as const),
});

/**
 * What a textured floor or wall does to its own albedo, set by eye. A 1k map
 * repeats every 2 or 3 m, and at the widest zoom that is a grid the eye finds at once: a two-octave value noise of
 * world position, at spans that share no multiple with the map's, varies the brightness under it. A per-cell UV
 * rotation would do it too, and would put a mip seam on every cell edge.
 */
const STONE_LOOK = Object.freeze({
  /** Albedo is multiplied by between these, by noise at these two spans, weighted 0.65 and 0.35. */
  vary: Object.freeze([0.78, 1.08] as const), spans: Object.freeze([7, 2.3] as const),
  /** A wall's foot darkens to this share of its albedo, rising to full over this height. */
  foot: 0.55, footRise: 0.9,
  /** Damp grime, a near-black green, in patches up to this height at most. */
  grime: Object.freeze([0.018, 0.024, 0.012] as const), grimeHeight: 0.6, grimeStrength: 0.7,
  /** A wall's top -- a fragment facing more nearly up than `topFacing` -- is darker than its face, and the top edge
   * is lit: with the masonry, that is the coping's up-facing bevel (`MASONRY.copingBevel`); on the flat skin
   * (`?masonry=0`), a band across the top `copingDepth` of each side. The band takes only a face square to an axis,
   * so that it lights no joint's bevel; the masonry's only such faces up there are its coping fronts, which stop
   * short of the band. */
  top: 0.6, topFacing: 0.9, copingDepth: 0.06, coping: 1.6,
});

/** The mask's byte for a cell of solid rock: too little for the shader to draw anything in the cell, and more than
 * the nothing of a cell not yet seen. */
const SOLID = 2;
/** The mask's byte for an unseen cell behind a closed door: as `SOLID` to a wall, which ends at the door's wall and does not fade
 * toward it, and unseen to all else. */
const BEHIND = 1;

/** Which stone rules a material's fragments follow: a floor's, a wall's, those of a wall whose stones are modelled, whose edges need no
 * light painted on them, or none (flat colour, and doors). */
type StoneRole = "floor" | "wall" | "modelled wall" | null;

interface FogView {
  size: number;
  hero: Point;
  pitch: number;
  toward: Point;
  texture: RawTexture;
  /** Who is seen through what stands before them, four numbers each (`SeenThrough`), and how many they are. */
  readonly fighters: Float32Array;
  count: number;
}

const f = (v: number) => v.toFixed(4);

// The uniforms are **not** declared here: `getUniforms` puts them in the material's uniform buffer, and Babylon
// declares that itself; a second declaration is a GLSL redefinition. Its `fragment`
// declarations are used only where there are no uniform buffers. A sampler is not in the buffer, so it is
// declared. The discards come first in `main`, before any lighting is paid for, and before the prepass writes, so
// an unexplored or cut-away pixel leaves no trace in the ambient occlusion either.
// The mask is read as `FOG_SAMPLE` in `fog.ts` says.
// The cut-away is `cutAway` in `fog.ts`. `fogBand.xy` holds the camera pitch's cosine and sine, `fogBand.z` how many
// of `fogFighters` there are, and `fogToward` is the unit step on the ground toward the camera.
// `texelFetch` and a one-channel texture need WebGL2, as SSAO2 does.
// What the template works out for itself (the 5 mm under the coping's bevel, the digits a value is printed to) is a
// numeric setting. The look's numbers are `STONE_LOOK`'s, `FOG_LOOK`'s and `CUT_AWAY`'s; the few the shader's text
// writes itself are set by eye where they stand.
const FRAGMENT = Object.freeze({
  CUSTOM_FRAGMENT_DEFINITIONS: `
#ifdef DUNGEON_FOG
uniform sampler2D fogMaskSampler;
float dungeonBayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float dungeonBayer4(vec2 a) { return dungeonBayer2(0.5 * a) * 0.25 + dungeonBayer2(a); }
#ifdef DUNGEON_STONE
${valueNoise("dungeon", [127.1, 311.7])}
#endif
#endif
`,
  // After the albedo map is read and before any light: `surfaceAlbedo` is linear, and every light sees the change.
  CUSTOM_FRAGMENT_UPDATE_ALPHA: `
#if defined(DUNGEON_FOG) && defined(DUNGEON_STONE)
float dungeonVary = 0.65 * dungeonNoise(vPositionW.xz / ${f(STONE_LOOK.spans[0])})
  + 0.35 * dungeonNoise(vPositionW.xz / ${f(STONE_LOOK.spans[1])} + 17.0);
surfaceAlbedo *= mix(${f(STONE_LOOK.vary[0])}, ${f(STONE_LOOK.vary[1])}, dungeonVary);
#ifdef DUNGEON_WALL
surfaceAlbedo *= mix(${f(STONE_LOOK.foot)}, 1.0, smoothstep(0.0, ${f(STONE_LOOK.footRise)}, vPositionW.y));
float dungeonGrime = (1.0 - smoothstep(0.0, ${f(STONE_LOOK.grimeHeight)} * (0.4 + 0.6 * dungeonVary), vPositionW.y))
  * smoothstep(0.35, 0.75, dungeonNoise(vPositionW.xz / 1.3 + 5.0));
surfaceAlbedo = mix(surfaceAlbedo, vec3(${STONE_LOOK.grime.map(f).join(", ")}), ${f(STONE_LOOK.grimeStrength)} * dungeonGrime);
#if defined(NORMAL) && !defined(DUNGEON_COPING)
surfaceAlbedo *= mix(1.0, ${f(STONE_LOOK.top)}, smoothstep(0.3, 1.0, vNormalW.y));
#elif defined(NORMAL)
if (vNormalW.y > ${f(STONE_LOOK.topFacing)}) surfaceAlbedo *= ${f(STONE_LOOK.top)};
else if (vNormalW.y > 0.3 ? vPositionW.y > ${f(WALL_HEIGHT - MASONRY.copingBevel - 0.005)}
  : max(abs(vNormalW.x), abs(vNormalW.z)) > 0.99 && vPositionW.y > ${f(WALL_HEIGHT - STONE_LOOK.copingDepth)})
  surfaceAlbedo = min(surfaceAlbedo * ${f(STONE_LOOK.coping)}, vec3(1.0));
#endif
#endif
#endif
`,
  CUSTOM_FRAGMENT_MAIN_BEGIN: `
#ifdef DUNGEON_FOG
#ifdef NORMAL
vec2 dungeonAt = vPositionW.xz - ${FOG_SAMPLE.pull.toFixed(3)} * vNormalW.xz;
#else
vec2 dungeonAt = vPositionW.xz;
#endif
ivec2 dungeonLast = ivec2(int(fogBand.w) - 1);
ivec2 dungeonCell = clamp(ivec2(floor(dungeonAt + 0.5)), ivec2(0), dungeonLast);
if (texelFetch(fogMaskSampler, dungeonCell, 0).r < ${FOG_SAMPLE.drawnFrom.toFixed(3)}) discard;
// Known coverage is interpolated apart from brightness: a surface fades to the unseen inside the
// revealed boundary, and never shows what is on the other side of a wall or door.
ivec2 dungeonBase = ivec2(floor(dungeonAt));
vec2 dungeonFraction = fract(dungeonAt);
vec4 dungeonBeside = vec4(
  texelFetch(fogMaskSampler, clamp(dungeonBase, ivec2(0), dungeonLast), 0).r,
  texelFetch(fogMaskSampler, clamp(dungeonBase + ivec2(1, 0), ivec2(0), dungeonLast), 0).r,
  texelFetch(fogMaskSampler, clamp(dungeonBase + ivec2(0, 1), ivec2(0), dungeonLast), 0).r,
  texelFetch(fogMaskSampler, clamp(dungeonBase + ivec2(1, 1), ivec2(0), dungeonLast), 0).r);
vec4 dungeonNear = vec4((1.0 - dungeonFraction.x) * (1.0 - dungeonFraction.y), dungeonFraction.x * (1.0 - dungeonFraction.y),
  (1.0 - dungeonFraction.x) * dungeonFraction.y, dungeonFraction.x * dungeonFraction.y);
#ifdef DUNGEON_WALL
float dungeonCoverage = dot(dungeonNear, step(vec4(${f(BEHIND / 2 / 255)}), dungeonBeside));
#else
// A floor ends sooner than a wall: past a shut door none of it is seen.
float dungeonCoverage = dot(dungeonNear, step(vec4(${f((BEHIND + SOLID) / 2 / 255)}), dungeonBeside)) * 2.5 - 1.5;
#endif
// Its brightness is that of the seen cells it lies among: solid rock and the unseen have none of their own to blend in.
vec4 dungeonSeen = dungeonNear * step(vec4(${f(FOG_SAMPLE.drawnFrom)}), dungeonBeside);
float dungeonFog = dot(dungeonSeen, dungeonBeside) / max(dot(dungeonSeen, vec4(1.0)), 0.0001);
if (vPositionW.y > ${f(CUT_AWAY.foot[0])}) {
  float dungeonOpen = 0.0;
  for (int i = 0; i < int(fogBand.z); i++) {
    vec4 fighter = fogFighters[i];
    vec2 ahead = vPositionW.xz - fighter.xy;
    float along = dot(ahead, fogToward), across = ahead.x * fogToward.y - ahead.y * fogToward.x;
    float up = (vPositionW.y - ${f(CUT_AWAY.centre)}) * fogBand.x - along * fogBand.y;
    float off = length(vec2(across / ${f(CUT_AWAY.across)}, up / ${f(CUT_AWAY.up)})) / fighter.z;
    dungeonOpen = max(dungeonOpen, (1.0 - smoothstep(fighter.w, 1.0, off)) * smoothstep(0.0, ${f(CUT_AWAY.ahead)}, along));
  }
  dungeonOpen *= ${f(CUT_AWAY.most)} * smoothstep(${f(CUT_AWAY.foot[0])}, ${f(CUT_AWAY.foot[1])}, vPositionW.y);
  if (dungeonBayer4(gl_FragCoord.xy) < dungeonOpen) discard;
}
#endif
`,
  // After the material's own image processing: in linear light while `postPipeline` does that processing, as it does
  // unless the look probe switches post-processing off.
  CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `
#ifdef DUNGEON_FOG
finalColor.rgb = mix(vec3(${FOG_LOOK.memory.join(", ")}) + ${FOG_LOOK.memoryShare.toFixed(3)} * finalColor.rgb, finalColor.rgb,
  smoothstep(0.5, 1.0, dungeonFog));
finalColor.rgb = mix(vec3(${FOG_LOOK.unseen.join(", ")}), finalColor.rgb, smoothstep(0.50, 0.90, dungeonCoverage));
#endif
`,
});

/**
 * Fog-of-war on a dungeon surface, read from a mask texture of one byte per cell (`fogMask`), and the cut-away
 * of what stands in front of the fighters. Attached to each dungeon material by `dungeonFog`, never registered globally,
 * so no body's material ever carries it. Node loads this file with `world.ts`: no parameter properties, nothing page-only.
 */
class DungeonFogPlugin extends MaterialPluginBase {
  readonly view: FogView;

  readonly stone: StoneRole;

  constructor(material: PBRMaterial, view: FogView, stone: StoneRole = null) {
    super(material, "DungeonFog", 200, { DUNGEON_FOG: false, DUNGEON_STONE: false, DUNGEON_WALL: false, DUNGEON_COPING: false });
    this.view = view;
    this.stone = stone;
    this.doNotSerialize = true;
    this._enable(true);
  }

  override getClassName(): string { return "DungeonFogPlugin"; }
  override isCompatible(shaderLanguage: ShaderLanguage): boolean { return shaderLanguage === ShaderLanguage.GLSL; }
  override prepareDefines(defines: MaterialDefines): void {
    const own = defines as MaterialDefines & Record<"DUNGEON_FOG" | "DUNGEON_STONE" | "DUNGEON_WALL" | "DUNGEON_COPING", boolean>;
    own.DUNGEON_FOG = true;
    own.DUNGEON_STONE = this.stone !== null;
    own.DUNGEON_WALL = this.stone === "wall" || this.stone === "modelled wall";
    own.DUNGEON_COPING = this.stone === "wall";
  }
  override getSamplers(samplers: string[]): void { samplers.push("fogMaskSampler"); }
  override getActiveTextures(activeTextures: BaseTexture[]): void { activeTextures.push(this.view.texture); }
  override hasTexture(texture: BaseTexture): boolean { return texture === this.view.texture; }
  override getUniforms(): { ubo: { name: string; size: number; type: string; arraySize?: number }[]; fragment: string } {
    return { ubo: [{ name: "fogFighters", size: 4, type: "vec4", arraySize: CUT_AWAY.fighters }, { name: "fogBand", size: 4, type: "vec4" },
      { name: "fogToward", size: 2, type: "vec2" }],
      // Read only where there are no uniform buffers.
      fragment: "#ifdef DUNGEON_FOG\nuniform vec4 fogBand;\nuniform vec2 fogToward;\n"
        + `uniform vec4 fogFighters[${CUT_AWAY.fighters}];\n#endif\n` };
  }
  override getCustomCode(shaderType: string, shaderLanguage = ShaderLanguage.GLSL): null | Record<string, string> {
    return shaderType === "fragment" && shaderLanguage === ShaderLanguage.GLSL ? FRAGMENT : null;
  }
  override bindForSubMesh(uniformBuffer: UniformBuffer, _scene: Scene, _engine: AbstractEngine, _subMesh: SubMesh): void {
    const { fighters, count, pitch, size, texture, toward } = this.view;
    uniformBuffer.updateFloatArray("fogFighters", fighters);
    uniformBuffer.updateFloat4("fogBand", Math.cos(pitch), Math.sin(pitch), count, size);
    uniformBuffer.updateFloat2("fogToward", toward.x, toward.z);
    uniformBuffer.setTexture("fogMaskSampler", texture);
  }
}

/** A level's fog mask, and the plugins that read it (`dungeonFog`). */
export interface DungeonFog {
  readonly texture: RawTexture;
  readonly bytes: Uint8Array;
  readonly plugins: DungeonFogPlugin[];
  /** Has `material` read the mask, as the stone `stone` names where it is stone. */
  attach(material: PBRMaterial, stone?: StoneRole): DungeonFogPlugin;
  /** Writes the mask from the cells `visible` and `explored`, and takes the camera's `pitch` and bearing, `toward`. */
  update(visible: ReadonlySet<number>, explored: ReadonlySet<number>, pitch: number, toward: Point): void;
  /** Where the hero stands, whose sight the scenery's memory follows. */
  setHero(hero: Point): void;
  /** Who is seen through what stands before them. */
  seeThrough(fighters: readonly SeenThrough[]): void;
  dispose(): void;
}

/**
 * The cells of `map` with no floor in or beside them. There is nothing there to find, so the mask marks them `SOLID`,
 * and a wall's outer face does not fade toward them as it does toward ground not yet seen.
 */
function solidCells(map: DungeonMap): readonly number[] {
  const around = [-1, 0, 1];
  return Array.from(map.floor, (_, key) => key).filter((key) => {
    const x = key % map.size;
    const z = Math.floor(key / map.size);
    return !around.some((dz) => around.some((dx) => isFloor(map, x + dx, z + dz)));
  });
}

/** The cells next to `map`'s closed doors on either side, and next to the stones that a door stands between. */
function behindDoors(map: DungeonMap): number[] {
  return map.doors.filter(door => !door.open).flatMap(({ axis, point }) => [-1, 1].flatMap(ahead => [-2, -1, 0, 1, 2].map(across =>
    axis === "x" ? (point.z + across) * map.size + point.x + ahead : (point.z + ahead) * map.size + point.x + across)));
}

/** One mask texture for a level, and the plugin on each material that reads it. */
export function dungeonFog(scene: Scene, map: DungeonMap): DungeonFog {
  const bytes = new Uint8Array(map.size * map.size);
  // Read cell by cell: the shader blends the cells itself. Clamped at the rim.
  const texture = RawTexture.CreateRTexture(bytes, map.size, map.size, scene, false, false,
    Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE);
  texture.name = "dungeon fog mask";
  texture.wrapU = texture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
  const view: FogView = { size: map.size, hero: { x: map.start.x, z: map.start.z }, pitch: Math.PI / 6,
    toward: cameraToward(CAMERA_AZIMUTH), texture, fighters: new Float32Array(4 * CUT_AWAY.fighters), count: 0 };
  const plugins: DungeonFogPlugin[] = [];
  const solid = solidCells(map);
  const sceneryMemory = new Set<number>();
  let sceneryKey = "";
  return {
    texture, bytes, plugins,
    attach(material: PBRMaterial, stone: StoneRole = null): DungeonFogPlugin {
      const plugin = new DungeonFogPlugin(material, view, stone);
      plugins.push(plugin);
      return plugin;
    },
    update(visible: ReadonlySet<number>, explored: ReadonlySet<number>, pitch: number, toward: Point): void {
      if (isTactical(scene)) return;
      const hero = `${view.hero.x.toFixed(2)},${view.hero.z.toFixed(2)}`;
      const doors = map.doors.map(d => Number(d.open)).join("");
      const key = `${hero}:${explored.size}:${[...visible].join(",")}:${doors}`;
      if (key !== sceneryKey) {
        revealScenery(map, view.hero, visible, explored, sceneryMemory);
        sceneryKey = key;
      }
      fogMask(map, visible, sceneryMemory, bytes);
      for (const key of solid) bytes[key] = SOLID;
      for (const key of behindDoors(map)) if (bytes[key] === 0) bytes[key] = BEHIND;
      texture.update(bytes);
      view.pitch = pitch;
      view.toward = { x: toward.x, z: toward.z };
    },
    setHero(hero: Point): void {
      view.hero.x = hero.x;
      view.hero.z = hero.z;
    },
    seeThrough(fighters: readonly SeenThrough[]): void {
      view.count = fighters.length;
      fighters.forEach(({ x, z, scale, soft }, i) => view.fighters.set([x, z, scale, soft], 4 * i));
    },
    dispose(): void { texture.dispose(); },
  };
}
