import type { SkeletonArt } from "../../../core/bodies/human/skeleton-art.ts";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { DrawnBody } from "./drawn-body.ts";
import { characterNamed } from "../../../core/bodies/models.ts";
import { drawBody } from "./body-shapes.ts";
import { dressSkeleton, loadSkeletonArt } from "./skeleton-skin.ts";
import { dressBody, loadSkin } from "./skin.ts";
import { loadArtAssets } from "./art-assets.ts";
import { artOf, type ArtName } from "../../../game/appearance/models.ts";
import type { HumanModel } from "../../../core/bodies/human/rig.ts";
import { dressRobot } from "./robot-skin.ts";
import type { SkinOptions, SkinView } from "./skin-view.ts";
import { dressSkinnedArt, loadSkinnedArt, SKINNED_LOOKS } from "./skinned-art.ts";

/** The body's colour when its skin did not load, and it is drawn as its shapes. */
const SHAPES_TINT = Color3.FromHexString("#b9a58a");

/** Draws a built body: its skin, or its shapes. */
export type Dresser = (built: DrawnBody, options: SkinOptions) => SkinView;

/** Loads an art in `scene` as a dresser. */
type Art = (scene: Scene, options: { readonly skeletonArt?: () => Promise<SkeletonArt> }) => Promise<Dresser>;

/** A human's skin, in the clothing each instance says. */
const humanSkin = (skin: HumanModel): Art => (scene) => loadSkin(skin, scene)
  .then(container => (built, options) => dressBody(built, { ...options, skin, container, scene }));

/** A creature drawn as one skinned mesh (`SKINNED_LOOKS`). */
const skinned = (model: keyof typeof SKINNED_LOOKS): Art => (scene) => loadSkinnedArt(SKINNED_LOOKS[model])
  .then(art => (built: DrawnBody) => dressSkinnedArt(built, art, scene));

/** **Every art**, by the name a body's entry or a character's gives (`artOf`). */
const ARTS: Readonly<Record<ArtName, Art>> = Object.freeze({
  man: humanSkin("man"), woman: humanSkin("woman"),
  skeleton: (scene, options) => Promise.all([(options.skeletonArt ?? loadSkeletonArt)(), loadArtAssets()])
    .then(([pieces, art]) => (built: DrawnBody) => dressSkeleton(built, { pieces, art }, scene)),
  reptile: skinned("reptile"), rat: skinned("rat"),
  robot: (scene) => Promise.resolve((built, options) => dressRobot(built, scene, options)),
});

/** What `dresserFor` is given. */
interface DresserOptions {
  /** Loads the skeleton's art. */
  readonly skeletonArt?: () => Promise<SkeletonArt>;
  /** Told when the skin did not load. */
  readonly shapes?: (error: unknown) => void;
}

/**
 * The dresser of the character `name` in `scene`: its art (`ARTS`), or its body's shapes in `SHAPES_TINT` if the skin does not
 * load. `skeletonArt` is asked for only by the skeleton. `shapes` is told when the skin did not load, so a page can say so and
 * ask again later.
 */
export function dresserFor(name: string, scene: Scene, options: DresserOptions = {}): Promise<Dresser> {
  const { model } = characterNamed(name);
  return ARTS[artOf(name)](scene, options).catch((error: unknown) => {
    console.warn(`${name} is drawn as its shapes: its skin did not load`, error);
    options.shapes?.(error);
    return (built: DrawnBody): SkinView => {
      const shapes = drawBody(built, scene, SHAPES_TINT);
      return {
        ...shapes,
        setEnabled(enabled) { for (const mesh of shapes.meshes) mesh.setEnabled(enabled); },
      };
    };
  }).then(dress => (built, instance) => {
    if (built.spec.model !== model) throw new Error(`a dresser of ${name}, on ${model}, cannot dress ${built.spec.model}`);
    return dress(built, instance);
  });
}
