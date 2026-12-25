import { arenaDrawBudget, type ArenaDrawing, type DrawBudget } from "./draw-budget.ts";
import { Scene } from "@babylonjs/core/scene.js";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Engine } from "@babylonjs/core/Engines/engine.js";
import type { AssetContainer } from "@babylonjs/core/assetContainer.js";
import type { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline.js";

import { loadForge } from "./forge-assets.ts";
import { dressForgeRoom } from "./forge-room.ts";
import type { BurningLights } from "../render/burning-lights.ts";
import { FORGE_GRADE, postPipeline } from "../render/post.ts";
import { arenaRoom, type ArenaRoom, type Place } from "./room.ts";
import { sceneModel } from "../render/asset-cache.ts";
import { loadArtAssets } from "../render/art-assets.ts";
import { levelDefinition, type ArenaLevel } from "../../../game/arena/levels.ts";
import { visualGroup, type Presentation } from "../render/scene-profile.ts";

// Side effects: the PBR pipeline and shadow support register themselves on import.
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
  /** Keeps the room out of the way between the camera and the targets (`ArenaRoom`). */
  updateRoomOcclusion(targets: readonly Place[]): void;
  /** The posts' fire, which the page burns each frame it is not paused. */
  burn(seconds: number): void;
}

/**
 * The arena's light beside its fires' (`dressForgeRoom`) and its camera's lens, set by eye: one soft key from above, dimmer
 * than the fires on the floor by them and the only light with a shadow map, and the share of the room's own image that its
 * metal and its shine reflect, which is also the fill that keeps a dark side readable. Colours are red, green and blue from
 * 0 to 1; directions and places are the world's, m.
 */
const ARENA_LIGHT = Object.freeze({
  /** What shows where nothing is drawn, with its alpha, and the ambient colour. */
  clear: [0.002, 0.0015, 0.002, 1],
  ambient: [0.14, 0.15, 0.18],
  /** Where the camera is made, before the page's orbit places it; its vertical field of view, rad; its near and far planes, m. */
  camera: { start: [0, 2, -4], fov: 0.95, near: 0.05, far: 220 },
  /** The strength of the reflected image. */
  environment: { intensity: 7 },
  /** What keeps the side of a body that the camera sees out of the dark: a dim light from the camera, with no shine. */
  fill: { intensity: 2, diffuse: [1, 0.9, 0.8] },
  /** The key, and its shine as a share of its light: a wet floor would throw all of it back. */
  sun: { direction: [-0.42, -1, 0], intensity: 7.5, diffuse: [1, 0.86, 0.68], specular: 0.05 },
  /**
   * The key's shadow map: its side, px, how far about the ring's middle it reaches, m, and the two biases that keep a lit face
   * from shadowing itself. The second thins what casts, and a club's haft is only 18 mm thick to its middle. The map is not
   * fitted to what casts: a skin's bounds stay where it was made while its body walks away.
   */
  shadow: { size: 2048, reach: 14, bias: 0.0012, normalBias: 0.003 },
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

  const sun = new DirectionalLight("sun", new Vector3(...ARENA_LIGHT.sun.direction), scene);
  const { reach } = ARENA_LIGHT.shadow;
  sun.position = sun.direction.normalizeToNew().scale(-2 * reach);
  sun.shadowFrustumSize = 2 * reach;
  sun.shadowMinZ = reach;
  sun.shadowMaxZ = 3 * reach;
  sun.intensity = ARENA_LIGHT.sun.intensity;
  sun.diffuse = new Color3(...ARENA_LIGHT.sun.diffuse);
  sun.specular = sun.diffuse.scale(ARENA_LIGHT.sun.specular);

  const fill = new DirectionalLight("fill", Vector3.Forward(), scene);
  fill.parent = camera;
  fill.intensity = ARENA_LIGHT.fill.intensity;
  fill.diffuse = new Color3(...ARENA_LIGHT.fill.diffuse);
  fill.specular = Color3.Black();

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
    scene.environmentIntensity = ARENA_LIGHT.environment.intensity;
    const before = new Set(scene.meshes);
    const forge = await loadForge(scene);
    signal.throwIfAborted();
    const { pieces, fires } = await dressForgeRoom(scene, forge);
    signal.throwIfAborted();
    fire = fires;
    world = arenaRoom(pieces, forge.materials.block, {
      add: mesh => shadows.addShadowCaster(mesh), remove: mesh => shadows.removeShadowCaster(mesh),
    });
    post = postPipeline(scene, camera, FORGE_GRADE);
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
