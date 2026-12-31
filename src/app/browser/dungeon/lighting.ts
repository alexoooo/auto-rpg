import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { PointLight } from "@babylonjs/core/Lights/pointLight.js";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { HDRCubeTexture } from "@babylonjs/core/Materials/Textures/hdrCubeTexture.js";
import { SSAO2RenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline.js";
import type { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline.js";
import type { FreeCamera } from "@babylonjs/core/Cameras/freeCamera.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import "@babylonjs/core/Materials/Textures/Loaders/hdrTextureLoader.js";
import "@babylonjs/core/Rendering/geometryBufferRendererSceneComponent.js";
import "@babylonjs/core/Rendering/prePassRendererSceneComponent.js";
import { graphics } from "../render/graphics.ts";
import { isTactical } from "../render/scene-profile.ts";
import { FORGE_GRADE, GRADE, postPipeline, type Grade } from "../render/post.ts";
import { publicAssetUrl } from "../asset-url.ts";
import { BurningLights, lightRange } from "../render/burning-lights.ts";
import { FOG_LOOK } from "./fog-plugin.ts";
import { cutAway, type SeenThrough } from "../../../game/dungeon/fog.ts";
import { cellKey, type DungeonMap, type Point } from "../../../game/dungeon/map.ts";
import type { TorchPlacement } from "../../../game/dungeon/dressing.ts";

/** A dungeon's look whatever its light (`DungeonLightProfile`), set by eye. */
const DUNGEON_LOOK = Object.freeze({
  /** The ground's colour under the ambient fill. */
  ambient: Object.freeze({ ground: "#1a1614" }),
  /** Carried at `height`, `behind` metres from the hero toward the camera, so the faces the camera sees are lit.
   * A light falls off by the square of its distance (`flameFalloff`), so it stands close. */
  lantern: Object.freeze({ height: 2.6, behind: 0.8 }),
  /** The flame volume's centre stands above its anchor so the iron basket shows beneath the fire. */
  flameLift: .20,
  /** Contact shadow at the foot of walls and bodies, sized for a camera that stands 30 m off. */
  ssao: Object.freeze({ ratio: 0.5, radius: 0.35, totalStrength: 1.1, samples: 8 }),
  /** How a torch burns. */
  burning: Object.freeze({ flicker: 0.1, rate: 8 }),
  /** A light reaches to where it is this share of its level's ambient: 14.8 m for a generated level's torch, 8.8 m for a crypt's. */
  cutoff: 1 / 6,
});

export interface LookSwitches {
  torches: boolean;
  ssao: boolean;
  post: boolean
}

/** **A dungeon's light**: its ambient fill, the arena's HDRI's strength, its lantern and its grade. */
interface DungeonLightProfile {
  ambientIntensity: number;
  ambientColor: string;
  environmentIntensity: number;
  /** The light of a fire that names no colour of its own. */
  fireColor: string;
  /** How bright each fire's light is. */
  fireIntensity: number;
  lanternIntensity: number;
  lanternColor: string;
  grade: Grade;
}
/**
 * A generated level's, set by eye: a cold, dim fill from above that leaves the torches to do the
 * work, the HDRI kept low underground, enough to give bronze and wet stone a reflection, and a warm lantern.
 */
export const GENERATED_LIGHT: Readonly<DungeonLightProfile> = Object.freeze({
  ambientIntensity: 0.18, ambientColor: "#7d8fb3", environmentIntensity: 0.22,
  fireColor: "#ff8a3d", fireIntensity: 6, lanternIntensity: 9, lanternColor: "#ffcf8f", grade: GRADE,
});
/** The Crypts', set by eye: their fires are the key, and the fill, the reflection and the lantern only keep the rest readable. */
export const CRYPT_LIGHT: Readonly<DungeonLightProfile> = Object.freeze({
  ambientIntensity: 1.45, ambientColor: "#f6e4cf", environmentIntensity: .1,
  fireColor: "#ff7a34", fireIntensity: 17, lanternIntensity: 11, lanternColor: "#ffdcae", grade: FORGE_GRADE,
});

/** The colour of a torch's light: a fire's, and where its room names one, half way to that. */
export function fireColour(torch: TorchPlacement, profile: Readonly<DungeonLightProfile>): Color3 {
  const fire = Color3.FromHexString(profile.fireColor);
  return torch.color ? Color3.Lerp(fire, Color3.FromHexString(torch.color), .5) : fire;
}

export interface DungeonLighting {
  readonly lantern: PointLight;
  /** Whether the torches are in a clustered container rather than plain lights. */
  readonly clustered: boolean;
  readonly torchCount: number;
  readonly look: Readonly<LookSwitches>;
  /** Follows the hero, the first of `fighters`, and thins each flame as what stands about it is seen through (`cutAway`). */
  update(fighters: readonly SeenThrough[], zoom: number, pitch: number, toward: Point): void;
  /** A flame whose floor is unexplored would show where a room is before the fog does. */
  refreshFog(explored: ReadonlySet<number>): void;
  /** What the torches burn in (`BurningLights.holdBy`). */
  holdBy(meshes: readonly AbstractMesh[]): void;
  setLook(change: Partial<LookSwitches>): void;
  setPresentationEnabled(enabled: boolean): void;
  /**
   * Burns the torches the `seconds` a frame took, on page time and at most 50 ms a frame: the
   * flames move on and each light flickers. A page that is paused does not call it, so they stand still.
   */
  burn(seconds: number): void;
  /** How strongly torch `i` burns now, as a share of its steady strength. */
  strength(i: number): number;
  dispose(): void;
}

/** What a level is lit from (`lightDungeon`). */
interface LitLevel {
  readonly map: DungeonMap;
  readonly torches: readonly TorchPlacement[];
  readonly azimuth: number;
  readonly profile: Readonly<DungeonLightProfile>;
}

/** **A level lit** in `profile`, seen from a camera at `azimuth`. */
export function lightDungeon(scene: Scene, camera: FreeCamera, { map, torches, azimuth, profile }: LitLevel): DungeonLighting {
  let presentationEnabled = true;
  const look: LookSwitches = { torches: true, ssao: true, post: true };
  scene.clearColor = new Color4(...FOG_LOOK.unseen, 1);
  // The sky's direction is given for a camera at azimuth pi/4, and turns with the camera so that it keeps its
  // relation to the view: Babylon's `RotationY` takes `cameraToward(PI / 4)` to `cameraToward(azimuth)`.
  const sky = Vector3.TransformNormal(new Vector3(0.3, 1, -0.4), Matrix.RotationY(azimuth - Math.PI / 4));
  const ambient = new HemisphericLight("dungeon ambient", sky, scene);
  ambient.intensity = profile.ambientIntensity;
  ambient.diffuse = Color3.FromHexString(profile.ambientColor);
  ambient.groundColor = Color3.FromHexString(DUNGEON_LOOK.ambient.ground);
  scene.environmentTexture = new HDRCubeTexture(publicAssetUrl("/assets/env.hdr"), scene, 256, false, true, false, true);
  scene.environmentIntensity = profile.environmentIntensity;
  const lantern = new PointLight("wanderer lantern", Vector3.Zero(), scene);
  lantern.diffuse = Color3.FromHexString(profile.lanternColor);
  lantern.intensity = profile.lanternIntensity;
  const cutoff = DUNGEON_LOOK.cutoff * profile.ambientIntensity;
  lantern.range = lightRange(lantern.intensity, cutoff);

  const fires = new BurningLights(scene, "torch", torches.map((torch) => {
    const tint = torch.color ? fireColour(torch, profile) : undefined;
    return {
      flame: new Vector3(torch.flame.x, torch.flame.y + DUNGEON_LOOK.flameLift, torch.flame.z),
      light: new Vector3(torch.light.x, torch.light.y, torch.light.z),
      colour: fireColour(torch, profile), tint, intensity: profile.fireIntensity,
    };
  }), { ...DUNGEON_LOOK.burning, cutoff });
  /** The floor each torch lights, by its cell. */
  const floors = torches.map(torch => cellKey(map, { x: torch.cell.x + torch.facing.x, z: torch.cell.z + torch.facing.z }));

  /** Whether the game's quality has corners darkened. */
  let corners = true;
  let ao: SSAO2RenderingPipeline | null = null;
  let post: DefaultRenderingPipeline | null = null;
  let zoom = 10;
  let pitch = Math.PI / 6;
  // SSAO fades out from 0.75 of `maxZ`, so the farthest thing on screen -- the ground at the top edge, `zoom / tan`
  // beyond the target and `1 / sin` below it -- has to sit short of that.
  const setMaxZ = () => {
    if (!ao) return;
    const farthest = Vector3.Distance(camera.position, camera.getTarget()) + 1 / Math.sin(pitch) + zoom / Math.tan(pitch);
    ao.maxZ = farthest / 0.75 + 1;
  };
  // Always rebuilt whole and in this order: a pipeline detached and re-attached appends its passes to the end of
  // the camera's list, and a frame-cost reading taken after that does not compare with one taken before.
  const buildPost = () => {
    ao?.dispose(true);
    post?.dispose();
    ao = post = null;
    // Without SSAO there is no prepass consumer; its unrendered target cannot become ready.
    if (!presentationEnabled || !look.ssao || !corners) scene.disablePrePassRenderer();
    if (presentationEnabled && look.ssao && corners) {
      ao = new SSAO2RenderingPipeline("dungeon.ao", scene, { ssaoRatio: DUNGEON_LOOK.ssao.ratio, blurRatio: 1 }, [camera]);
      ao.radius = DUNGEON_LOOK.ssao.radius;
      ao.totalStrength = DUNGEON_LOOK.ssao.totalStrength;
      ao.samples = DUNGEON_LOOK.ssao.samples;
      ao.expensiveBlur = false;
      setMaxZ();
    }
    if (presentationEnabled && look.post) post = postPipeline(scene, camera, profile.grade);
  };
  buildPost();
  const unwatch = graphics.watch(terms => {
    if (terms.corners === corners) return;
    ({ corners } = terms);
    buildPost();
  });

  let explored: ReadonlySet<number> = new Set();
  const showFlames = () => fires.flames.forEach((flame, i) => { flame.isVisible = look.torches && explored.has(floors[i]!); });
  showFlames();
  let lastHero: Point = { x: 0, z: 0 };

  return {
    lantern, clustered: fires.clustered, torchCount: torches.length,
    get look() { return { ...look }; },
    update(fighters, nextZoom, nextPitch, toward) {
      if (isTactical(scene)) return;
      const hero = fighters[0]!;
      const behind = DUNGEON_LOOK.lantern.behind;
      lantern.position.set(hero.x + toward.x * behind, DUNGEON_LOOK.lantern.height, hero.z + toward.z * behind);
      zoom = nextZoom;
      pitch = nextPitch;
      setMaxZ();
      fires.flames.forEach((flame, i) => fires.setFade(i, 1 - cutAway(fighters, flame.position, pitch, toward)));
      if (Math.hypot(hero.x - lastHero.x, hero.z - lastHero.z) > 0.5) {
        lastHero = { x: hero.x, z: hero.z };
        fires.keepNearest(hero);
      }
    },
    refreshFog(next) {
      explored = next;
      showFlames();
    },
    setPresentationEnabled(enabled) {
      if (presentationEnabled === enabled) return;
      presentationEnabled = enabled;
      buildPost();
    },
    holdBy: (meshes) => fires.holdBy(meshes),
    setLook(change) {
      const rebuild = (change.ssao !== undefined && change.ssao !== look.ssao) || (change.post !== undefined && change.post !== look.post);
      Object.assign(look, change);
      fires.setLit(look.torches);
      fires.keepNearest(lastHero);
      showFlames();
      if (rebuild) buildPost();
    },
    burn(seconds) {
      if (isTactical(scene)) return;
      fires.burn(seconds);
    },
    strength: (i) => fires.strength(i),
    dispose() {
      unwatch();
      fires.dispose();
      ao?.dispose(true);
      post?.dispose();
      ao = post = null;
    },
  };
}
