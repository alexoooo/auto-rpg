import { arenaDrawBudget, type ArenaDrawing, type DrawBudget } from "./draw-budget.ts";
import { publicAssetUrl } from "../asset-url.ts";
import { Scene } from "@babylonjs/core/scene.js";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera.js";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import { HDRCubeTexture } from "@babylonjs/core/Materials/Textures/hdrCubeTexture.js";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Engine } from "@babylonjs/core/Engines/engine.js";
import type { AssetContainer } from "@babylonjs/core/assetContainer.js";
import type { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline.js";

import { dressForgeRoom, paintArenaBanners } from "./forge-room.ts";
import { loadForgeStyle, paveForge } from "./forge-style.ts";
import type { BurningLights } from "../render/burning-lights.ts";
import { GRADE, postPipeline } from "../render/post.ts";
import { buildArenaWorld, type ArenaRoom, type RoomMaterials, type RoomOcclusionTarget } from "./room.ts";
import { sceneModel } from "../render/asset-cache.ts";
import { loadArtAssets } from "../render/art-assets.ts";
import { levelDefinition, type ArenaLevel } from "../../../game/arena/levels.ts";
import { visualGroup, type Presentation } from "../render/scene-profile.ts";

// Side effects: the PBR pipeline and shadow support register themselves on import.
import "@babylonjs/core/Materials/Textures/Loaders/hdrTextureLoader.js";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js";
import "@babylonjs/core/Rendering/depthRendererSceneComponent.js";
import "@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent.js";
import "@babylonjs/loaders/glTF/2.0/glTFLoader.js";

/** The arena's scene as the page draws it (`buildArena`). */
export interface Arena {
  scene: Scene;
  camera: FreeCamera;
  shadows: ShadowGenerator;
  drawing: DrawBudget | null;
  setLevel(level: ArenaLevel): Promise<void>;
  setEnabled(on: boolean): void;
  /** Hide a parapet section only while it crosses the protected combat sight lines. */
  updateRoomOcclusion(targets: readonly RoomOcclusionTarget[]): void;
  /** The posts' fire, which the page burns each frame it is not paused. */
  burn(seconds: number): void;
}

/**
 * The arena's light beside its fires' (`dressForgeRoom`) and its camera's lens, set by eye: a dim fill that keeps a dark side
 * readable, one soft key from above, dimmer than the fires on the floor by them and the only light with a shadow map, and
 * the image the metal and the stone reflect. Colours are red, green and blue from 0 to 1;
 * directions and places are the world's, m.
 */
const ARENA_LIGHT = Object.freeze({
  /** What shows where nothing is drawn, with its alpha, and the ambient colour. */
  clear: [0.026, 0.017, 0.021, 1],
  ambient: [0.14, 0.15, 0.18],
  /** Where the camera is made, before the page's orbit places it; its vertical field of view, rad; its near and far planes, m. */
  camera: { start: [0, 2, -4], fov: 0.95, near: 0.05, far: 220 },
  /** The reflected image: its cube's side, px, and its strength. */
  environment: { size: 256, intensity: 0.2 },
  sky: { direction: [0.2, 1, 0.1], intensity: 0.2, diffuse: [0.8, 0.8, 0.88], ground: [0.3, 0.2, 0.13] },
  sun: { direction: [-0.35, -1, 0.3], position: [7, 20, -6], intensity: 1.5, diffuse: [1, 0.86, 0.7] },
  /** The key's shadow map: its side, px, and the two biases that keep a lit face from shadowing itself. */
  shadow: { size: 2048, bias: 0.0015, normalBias: 0.012 },
} as const);

/**
 * The arena's scene: its light, its room and its solids, drawn. The world that steps the bout, in a
 * worker (`src/app/worker/`), holds the solids as fixed colliders (`addArenaSolids`).
 */
export function buildArena(engine: Engine, signal: AbortSignal, mode: ArenaDrawing): Arena {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(...ARENA_LIGHT.clear);
  scene.ambientColor = new Color3(...ARENA_LIGHT.ambient);

  const camera = new FreeCamera("camera", new Vector3(...ARENA_LIGHT.camera.start), scene);
  camera.fov = ARENA_LIGHT.camera.fov;
  camera.minZ = ARENA_LIGHT.camera.near;
  camera.maxZ = ARENA_LIGHT.camera.far;

  const sky = new HemisphericLight("sky", new Vector3(...ARENA_LIGHT.sky.direction), scene);
  sky.intensity = ARENA_LIGHT.sky.intensity;
  sky.diffuse = new Color3(...ARENA_LIGHT.sky.diffuse);
  sky.groundColor = new Color3(...ARENA_LIGHT.sky.ground);

  const sun = new DirectionalLight("sun", new Vector3(...ARENA_LIGHT.sun.direction), scene);
  sun.position = new Vector3(...ARENA_LIGHT.sun.position);
  sun.intensity = ARENA_LIGHT.sun.intensity;
  sun.diffuse = new Color3(...ARENA_LIGHT.sun.diffuse);

  const shadows = new ShadowGenerator(ARENA_LIGHT.shadow.size, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
  shadows.bias = ARENA_LIGHT.shadow.bias;
  shadows.normalBias = ARENA_LIGHT.shadow.normalBias;
  let post: DefaultRenderingPipeline | undefined;
  let fullSamples = 1;
  const drawing = arenaDrawBudget({ engine, signal, mode, effects(shadowScale, fullPost) {
    const size = ARENA_LIGHT.shadow.size * shadowScale;
    if (shadows.mapSize !== size) shadows.mapSize = size;
    if (post && post.bloomEnabled !== fullPost) {
      post.automaticBuild = false;
      post.samples = fullPost ? fullSamples : 1;
      post.bloomEnabled = fullPost;
      post.automaticBuild = true;
      post.prepare();
    }
  } });

  let world: ArenaRoom | undefined;
  let fire: BurningLights | undefined;
  let roomVisuals: Presentation | undefined;
  let props: Presentation | undefined;
  let shown = true;
  const loadRoom = async () => {
    const { size } = ARENA_LIGHT.environment;
    scene.environmentTexture = new HDRCubeTexture(publicAssetUrl("/assets/env.hdr"), scene, size, false, true, false, true);
    scene.environmentIntensity = ARENA_LIGHT.environment.intensity;
    const forge = await loadForgeStyle(scene);
    signal.throwIfAborted();
    const materials: RoomMaterials = {
      ground: forge.materials.basalt, wall: forge.materials.basalt, banner: forge.materials.banner, wood: forge.materials.basalt,
    };
    const before = new Set(scene.meshes);
    world = buildArenaWorld(scene, materials, {
      add: mesh => shadows.addShadowCaster(mesh), remove: mesh => shadows.removeShadowCaster(mesh),
    });
    paveForge(scene, forge.materials.pavement, forge.materials.brazierBronze, forge.materials.lava);
    paintArenaBanners(scene, forge);
    fire = dressForgeRoom(scene, forge);
    post = postPipeline(scene, camera, GRADE);
    fullSamples = post.samples;
    roomVisuals = visualGroup(scene.meshes.filter(mesh => !before.has(mesh)));
    roomVisuals.setEnabled(shown);
    return world;
  };
  let room: Promise<ArenaRoom> | undefined;
  let kit: Promise<AssetContainer> | undefined;
  let level: ArenaLevel = "open";
  let request = 0;

  return {
    scene, camera, shadows, drawing,
    async setLevel(next) {
      const revision = ++request;
      const templates = levelDefinition(next).furniture.length
        ? kit ??= loadArtAssets().then(art => sceneModel(art.model("crypt-kit/kit.glb"), scene))
          .catch(error => {
            kit = undefined;
            throw error;
          }) : undefined;
      const [ready, models] = await Promise.all([room ??= loadRoom(), templates]);
      signal.throwIfAborted();
      if (revision !== request || next === level) return;
      props = visualGroup(ready.setLevel(next, models));
      props.setEnabled(shown);
      level = next;
    },
    setEnabled(on) {
      shown = on;
      roomVisuals?.setEnabled(on);
      props?.setEnabled(on);
    },
    burn(seconds) {
      fire?.burn(seconds);
      fire?.keepNearest(camera.getTarget());
    },
    updateRoomOcclusion: targets => world?.updateOcclusion(camera.position, targets),
  };
}
