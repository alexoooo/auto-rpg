import { isTactical } from "../render/scene-profile.ts";
import { CryptGround, CryptWeathering } from "./crypt-weathering.ts";
import { sceneModel } from "../render/asset-cache.ts";
import "@babylonjs/loaders/glTF/2.0/glTFLoader.js";
import "@babylonjs/loaders/glTF/glTFFileLoader.js";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { PointLight } from "@babylonjs/core/Lights/pointLight.js";
import { SpotLight } from "@babylonjs/core/Lights/spotLight.js";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { AssetContainer } from "@babylonjs/core/assetContainer.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { standingShade } from "../render/contact-shade.ts";
import { mossMaterial } from "../render/moss.ts";
import { loadArtAssets } from "../render/art-assets.ts";
import { flatStone } from "./stone.ts";
import { REFERENCE_TORCHES } from "../../../game/dungeon/reference.ts";
import type { DungeonWorld } from "./world.ts";
import { CRYPT_LIGHT, fireColour } from "./lighting.ts";

import { hidesFloor, type CryptRoomPlan } from "../../../game/dungeon/crypt-plan.ts";
import { assembleCryptKit } from "../environment/crypt-kit.ts";
import type { TorchPlacement } from "../../../game/dungeon/dressing.ts";
import type { Point } from "../../../game/dungeon/map.ts";
import { cameraToward } from "../../../game/dungeon/bearing.ts";
import { nearestTo } from "../render/burning-lights.ts";
import { valueNoise } from "../render/glsl-noise.ts";
import { graphics } from "../render/graphics.ts";

/** Where the reference chamber's floor is wet: the middle of each patch, m. */
const REFERENCE_DAMP: readonly Point[] = [{x:6.1,z:7},{x:11.6,z:11.3},{x:13.5,z:8.2}];
/** The reference chamber's walls: what lies beyond these in x or z, m, is wall, and is cut away on the camera's
 * side. */
const REFERENCE_CHAMBER = Object.freeze({ min: Object.freeze({ x: 3.55, z: 4.55 }), max: Object.freeze({ x: 15.45, z: 13.45 }) });
/** A wet patch's reach from its middle along x and along z, m. */
const DAMP_REACH = Object.freeze({ x: 3.8, z: 2.7 });
/**
 * A torch's shadowing spot light, set by eye: `lift` m above its light, aimed out along its facing
 * and `down`, its cone `cone` rad wide and falling off by `exponent`, reaching `range` m, its
 * shadow drawn from `near` to `far` m. A fire on the floor has a light in its place that falls all round.
 */
const TORCH_SHADOW = Object.freeze({
  /** A spot's shadow map's side at the best quality, px; each of the six sides of a point's is half that. */
  size: 2048,
  lift: .1,
  down: -1,
  cone: Math.PI * .68,
  exponent: 1.5,
  range: 12,
  near: .1,
  far: 18,
});
/** The shade at the foot of a fire that stands on a ledge, m, and how much wider than what stands on the floor its own is and how
 * dark, set by eye. */
const FOOT_SHADE = Object.freeze({ width: .8, height: .8 });
const FURNITURE_SHADE = Object.freeze({ wider: 1.5, dark: .75 });
/** The stone of both, set by eye: cut stone is `paler` than what feet have
 * worn and, as timber is, duller by `dull`; a floor shows `relief` of its maps' relief, `shine` of a flame's and `damp` of its
 * maps' roughness, so that a flame is seen in it as a tight glint. */
const STONE = Object.freeze({ paler: 1, dull: .12, relief: .8, shine: .5, damp: .52 });
/** The colour a flame has in the floor, set by eye. */
const GLINT = new Color3(1, .66, .32);
/** How the near walls are cut away, set by eye. */
const CUTAWAY = Object.freeze({
  /** A wall is cut above this height, m: what is left is its plinth (`LEDGE` in `scripts/dungeon/masonry.py`). */
  sill: 0.625,
  /** A piece faces away from the camera when the cosine between its facing and the camera's bearing is below
   * this. */
  facing: -.1,
  /** Half the box cut about a piece, m: along its wall, `wide` for the `WIDE_PIECES`, and through it. */
  along: 0.501,
  wide: 1.501,
  through: 0.501,
});
/** The pieces of the kit that stand in a wall, which the cut takes. */
const WALL_PIECES: readonly string[] = [
  "wall", "wall-pier", "wall-panel", "wall-repair", "corner-left", "corner-right", "niche", "roots",
];
/** The ones that reach a cell over their neighbours or round a corner. */
const WIDE_PIECES: readonly string[] = ["corner-left", "corner-right", "niche"];

/** Wetness belongs to the paving itself, so it cannot float, sort or z-fight. */
class CryptDamp extends MaterialPluginBase {
  private readonly centres: readonly Point[];
  constructor(material: Material, centres: readonly Point[]) {
    super(material, "CryptDamp", 220, {});
    this.centres=centres;
    this._enable(true);
  }
  override getClassName() { return "CryptDamp"; }
  override getCustomCode(shaderType: string) {
    // Asked first from the base constructor, before `centres` is set (the traps' Babylon section).
    const centres = this.centres ?? [];
    return shaderType === "fragment" ? {
      CUSTOM_FRAGMENT_DEFINITIONS: `
        ${valueNoise("cryptWet", [127.1, 311.7])}
        float cryptDamp(vec2 p) {
          float edge = (cryptWetNoise(p*.85)-.5)*.75+(cryptWetNoise(p*4.0)-.5)*.22;
          float wetDistance = 10000.0;
          ${centres.map(p => {
            const centre = `vec2(${p.x.toFixed(4)},${p.z.toFixed(4)})`;
            const reach = `vec2(${DAMP_REACH.x},${DAMP_REACH.z})`;
            return `wetDistance = min(wetDistance,length((p-${centre})/${reach}));`;
          }).join("\n")}
          return 1.0-smoothstep(0.30,1.05,wetDistance+edge);
        }`,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: "surfaceAlbedo *= mix(1.0,0.8,cryptDamp(vPositionW.xz));",
      // A film of water smooths the stone by a share of its own roughness, so that a fire is seen in it broken as the stone is.
      CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS: "metallicRoughness.g *= mix(1.0,0.88,cryptDamp(vPositionW.xz));",
    } : null;
  }
}
/** The shader predicate for `plan`'s walls between the camera at `cryptToward` and the floor: each side of a room, and each piece of a
 * passage's walls or of a wall inside a room's bounds, where it faces away. A passage's stop at a room's wall, whose stones are cut
 * or left whole with the room's. A piece that faces the camera is cut too where it hides floor close behind it (`hidesFloor`). */
export function cutawayShader({ map, placements }: CryptRoomPlan): string {
  // Overlapping cuts along one wall form one interval, keeping the shader proportional to wall runs rather than kit pieces.
  const strips = new Map<string, { turn: number; across: number; alongX: boolean; ranges: { from: number; to: number }[] }>();
  const cut = (turn: number, across: number, from: number, to: number) => {
    const key = `${turn}:${across}`;
    let strip = strips.get(key);
    if (!strip) {
      strip = { turn, across, alongX: Math.abs(Math.cos(turn)) > .5, ranges: [] };
      strips.set(key, strip);
    }
    strip.ranges.push({ from, to });
  };
  const sides = map.rooms.map(({ min, max }) => ({ x: [min.x - 1.5, max.x + 1.5], z: [min.z - 1.5, max.z + 1.5] } as const));
  for (const { x: [west, east], z: [south, north] } of sides) {
    cut(0, south + .5, west, east);
    cut(Math.PI, north - .5, west, east);
    cut(Math.PI / 2, west + .5, south, north);
    cut(-Math.PI / 2, east - .5, south, north);
  }
  for (const { piece, x, z, turn } of placements) {
    if (!WALL_PIECES.includes(piece)) continue;
    const alongX = Math.abs(Math.cos(turn)) > .5;
    const [along, across] = alongX ? [x, z] : [z, x];
    const reach = WIDE_PIECES.includes(piece) ? CUTAWAY.wide : CUTAWAY.along;
    const face = { x: Math.round(x), z: Math.round(z), nx: Math.round(Math.sin(turn)), nz: Math.round(Math.cos(turn)) };
    if (hidesFloor(map, face)) cut(Math.atan2(-face.nx, -face.nz), across, along - reach, along + reach);
    let [from, to] = [along - reach, along + reach];
    for (const side of sides) {
      const [run, depth] = alongX ? [side.x, side.z] : [side.z, side.x];
      if (across < depth[0] || across > depth[1]) continue;
      const inside = across > depth[0] + .5 && across < depth[1] - .5 && along > run[0] + .5 && along < run[1] - .5;
      if (inside) continue;
      if (along >= run[0] && along <= run[1]) to = from;
      else if (along < run[0]) to = Math.min(to, run[0]);
      else from = Math.max(from, run[1]);
    }
    if (to > from) cut(turn, across, from, to);
  }
  const checks: string[] = [];
  for (const { turn, across, alongX, ranges } of strips.values()) {
    const merged: { from: number; to: number }[] = [];
    for (const range of ranges.sort((a, b) => a.from - b.from)) {
      const previous = merged.at(-1);
      if (previous && range.from < previous.to) previous.to = Math.max(previous.to, range.to);
      else merged.push({ ...range });
    }
    const along = alongX ? "x" : "z";
    const through = alongX ? "z" : "x";
    for (const { from, to } of merged) checks.push(`if (
      dot(vec2(${Math.sin(turn).toFixed(3)},${Math.cos(turn).toFixed(3)}),cryptToward) < ${CUTAWAY.facing}
      && abs(vPositionW.${through}-${across.toFixed(3)}) < ${CUTAWAY.through}
      && vPositionW.${along} > ${from.toFixed(3)} && vPositionW.${along} < ${to.toFixed(3)}) return true;`);
  }
  return `bool cryptCutaway() {\n${checks.join("\n")}\nreturn false;\n}`;
}
/** Whether what faces along the unit `(x, z)` has its back to the camera at `azimuth`. */
function facesAway(x: number, z: number, azimuth: number): boolean {
  return x * Math.sin(azimuth) + z * Math.cos(azimuth) < CUTAWAY.facing;
}
/** The front walls remain as low sills: a cutaway, never a change to collision. */
class CryptCutaway extends MaterialPluginBase {
  private readonly shader: string;
  private readonly toward: { x: number; z: number };
  constructor(material: Material, shader: string, toward: { x: number; z: number }) {
    super(material, "CryptCutaway", 210, {});
    this.shader = shader;
    this.toward = toward;
    this._enable(true);
  }
  override getClassName() { return "CryptCutaway"; }
  override getUniforms() {
    return { ubo: [{ name: "cryptToward", size: 2, type: "vec2" }], fragment: "uniform vec2 cryptToward;" };
  }
  override bindForSubMesh(uniformBuffer: UniformBuffer): void {
    uniformBuffer.updateFloat2("cryptToward", this.toward.x, this.toward.z);
  }
  override getCustomCode(shaderType: string) {
    return shaderType === "fragment" ? {
      CUSTOM_FRAGMENT_DEFINITIONS: this.shader,
      CUSTOM_FRAGMENT_MAIN_BEGIN: `if (vPositionW.y > ${CUTAWAY.sill} && cryptCutaway()) discard;`,
    } : null;
  }
}
/**
 * **A chamber the reference look dresses** (`dressReference`): the model it is built of and what of
 * its dressing is its own. The reference chamber's is `REFERENCE_LOOK`; a crypt's, its room plan's
 * (`cryptLook`).
 */
interface ChamberLook {
  /** The model, as an art asset. */
  readonly model: string;
  /** How bright each fire's shadowing light is. */
  readonly fire: number;
  /** Whether it has cloth, which has maps of its own. */
  readonly furnished: boolean;
  /** The materials the fog reads as wall; the built doors are read as the look's wood is. */
  readonly walled: readonly string[];
  readonly torches: readonly TorchPlacement[];
  /** Where its floor is wet: the middle of each patch, m. */
  readonly damp: readonly Point[];
  /** The shader predicate for its walls between the camera at `cryptToward` and the floor. */
  readonly cutaway: string;
  /** The fitting that holds `torch`'s fire: a piece of the model built about its flame. */
  fitting(torch: TorchPlacement): string;
  /** Whether `torch` hangs on a wall the cut takes, the camera at `azimuth`. */
  frontTorch(torch: TorchPlacement, azimuth: number): boolean;
  /** Its pieces set out from the loaded model, before its root is put back to game metres. */
  assemble(container: AssetContainer): void;
  /** Its floor's material worn as its rooms are, and the earth's under it. */
  weather(floor: Material, earth: Material): void;
}

/** The reference chamber: one model placed whole, its two near walls cut by its bounds. */
export const REFERENCE_LOOK: ChamberLook = Object.freeze({
  model: "dungeon-reference/chamber.glb",
  fire: 132,
  furnished: false,
  walled: ["wall", "tomb", "root"],
  torches: REFERENCE_TORCHES,
  damp: REFERENCE_DAMP,
  cutaway: (() => {
    const { min, max } = REFERENCE_CHAMBER;
    return `bool cryptCutaway() {
      return (cryptToward.x > 0.0 ? vPositionW.x > ${max.x} : vPositionW.x < ${min.x})
        || (cryptToward.y > 0.0 ? vPositionW.z > ${max.z} : vPositionW.z < ${min.z});
    }`;
  })(),
  fitting: () => "basket",
  frontTorch: () => false,
  assemble: () => { /* The chamber's model is placed whole. */ },
  weather: () => { /* One room, worn as its maps are. */ },
});

/** A crypt of `plan`: the kit's pieces set out as the plan places them, each wall facing away from the camera cut. */
export function cryptLook(plan: CryptRoomPlan): ChamberLook {
  return {
    model: "crypt-kit/kit.glb",
    // Its rooms are wider than the chamber, and most of its fires hang higher.
    fire: 150,
    furnished: true,
    walled: ["wall", "root", "earth", "wood"],
    torches: plan.torches,
    damp: plan.damp,
    cutaway: cutawayShader(plan),
    fitting: ({ kind }) => kind === "bracket" ? "bracket" : "basket",
    frontTorch: ({ kind, facing }, azimuth) => kind === "bracket" && facesAway(facing.x, facing.z, azimuth),
    assemble: (container) => { assembleCryptKit(container, plan.placements); },
    weather: (floor, earth) => {
      new CryptWeathering(floor, plan);
      if (plan.track.length > 1) new CryptGround(earth, plan);
    },
  };
}

/** The torches whose lights cast shadows: the ones nearest what the camera looks at, so the budget holds as a level grows. */
const SHADOWING_TORCHES = 2;

/** A ball about a standing body, by which a shadow map tells whether it can see one: how high its middle is and how far it reaches, m. */
const BODY_BALL = Object.freeze({ height: .9, reach: 1.3 });

/** A body that throws a shadow: its meshes, and where it stands. */
interface Caster {
  readonly meshes: readonly AbstractMesh[];
  feet(): Point;
}

/** What the reference look dresses: the level drawn, seen from `azimuth`, in `look`. */
interface ReferenceSetting {
  readonly level: DungeonWorld;
  readonly azimuth: number;
  readonly look: ChamberLook;
  /** The bodies in it now. */
  readonly bodies: () => readonly Caster[];
}

/** The reference look on a level (`dressReference`). */
export interface ReferenceDressing {
  /** Turns the cut-away and the torch fittings shown to a camera at `next`. */
  setAzimuth(next: number): void;
  /** Shows or hides the torch fittings. */
  setEnabled(enabled: boolean): void;
  /** Has each shadowing light burn as its torch does: `strength` says how strongly, as a share, by the torch's place in the list. */
  burn(strength: (torch: number) => number): void;
  dispose(): void;
}

/** Visual-only owner: all solid props have already been built by the level (`buildDungeonWorld`). */
export async function dressReference(scene: Scene, setting: ReferenceSetting): Promise<ReferenceDressing> {
  const { level, azimuth, look, bodies } = setting;
  const art = await loadArtAssets();
  const container=await sceneModel(art.model(look.model),scene);
  container.addAllToScene();
  look.assemble(container);
  const { torches } = look;
  const toward=cameraToward(azimuth);
  const root=container.meshes.find(m=>m.name==="__root__");
  // The export uses game metre coordinates. Remove the loader's RH-to-LH root
  // conversion; glTF meshes retain their explicit clockwise face convention.
  if(root){
    root.rotationQuaternion=Quaternion.Identity();
    root.scaling.setAll(1);
  }
  const maps: Texture[] = [];
  const loaded = (asset: string, colour: boolean) => new Promise<Texture>((resolve, reject) => {
    const texture = new Texture(art.texture(asset), scene, false, false,
      Texture.TRILINEAR_SAMPLINGMODE, () => resolve(texture), message => reject(new Error(message)));
    texture.gammaSpace = colour;
    texture.anisotropicFilteringLevel = 4;
    maps.push(texture);
  });
  const family = (name: string, colour: string) => Promise.all([
    loaded(`${name}-${colour}.png`, true), loaded(`${name}-normal.png`, false), loaded(`${name}-orm.png`, false)]);
  const [stone, paving, timber, weave, mossMap] = await Promise.all([
    family("crypt-kit/masonry", "albedo"),
    family("crypt-kit/paving", "albedo"),
    family("crypt-kit/wood", "albedo"),
    look.furnished ? family("crypt-kit/cloth", "albedo") : null,
    loaded("forge/moss.png", true),
  ]);
  if (scene.isDisposed) throw new DOMException("The screen was closed", "AbortError");
  const textured = (name: string, colour: string, [albedo, normal, orm]: readonly Texture[] = stone) => {
    const material = flatStone(scene, name, colour);
    // Broaden highlights when normal detail is smaller than a pixel instead of letting it sparkle as the camera moves.
    material.enableSpecularAntiAliasing = true;
    material.useRoughnessFromMetallicTextureAlpha = false;
    material.useRoughnessFromMetallicTextureGreen = true;
    material.useMetallnessFromMetallicTextureBlue = true;
    material.useAmbientOcclusionFromMetallicTextureRed = true;
    material.albedoTexture = albedo!;
    material.bumpTexture = normal!;
    material.metallicTexture = orm!;
    // The packed map carries the authored roughness without an additional gloss multiplier.
    material.roughness = 1;
    material.invertNormalMapX = true;
    material.invertNormalMapY = false;
    return material;
  };
  const wall=textured("crypt.wall", "#cdc0ab");
  wall.albedoColor.scaleInPlace(STONE.paler);
  wall.specularIntensity=STONE.dull;
  const floor=textured("crypt.floor", "#7d8a95", paving);
  floor.specularIntensity=STONE.shine;
  // What feet have polished would show the sky as chalk.
  floor.environmentIntensity=0;
  // Damp stone throws a flame back in gold, and is grey beside it.
  floor.metallicReflectanceColor=GLINT;
  floor.roughness=STONE.damp;
  const worn=(floor.bumpTexture as Texture).clone();
  worn.level=STONE.relief;
  floor.bumpTexture=worn;
  maps.push(worn);
  new CryptDamp(floor,look.damp);
  const rootMat=textured("reference.root","#c2ab8c");
  rootMat.roughness=1;
  rootMat.specularIntensity=STONE.dull;
  const earth=textured("reference.earth","#646a6c");
  earth.roughness=1;
  earth.specularIntensity=0;
  look.weather(floor,earth);
  const moss=mossMaterial(scene,"crypt.moss",mossMap);
  // A coal's corners say how hot it is, past what a lit surface can show, so that it glows.
  const ember=flatStone(scene,"crypt.ember","#ffffff");
  ember.unlit=true;
  ember.albedoColor=new Color3(2.2,1.7,1.5);
  // Iron is hammered, black and rusted, and takes its grain from the stone's maps.
  const forged=(name: string, colour: string)=>{
    const material=textured(name,colour);
    material.useMetallnessFromMetallicTextureBlue=false;
    material.metallic=.5;
    return material;
  };
  const iron=forged("reference.iron","#2e2a27");
  // A fire's own is whole whether or not the wall behind it is cut, and greyed by its heat.
  const brazier=forged("reference.brazier","#33302d");
  // Its bars stand dark before the flame they hold, a hand from its light.
  brazier.specularIntensity=.35;
  const tomb=textured("crypt.tomb", "#ddd5c3");
  const wood=textured("crypt.wood","#ded1be",timber);
  // The built doors are of the same oak without its relief: their tangent basis is not the imported timbers'.
  const doorWood=textured("crypt.door","#ded1be",timber);
  doorWood.bumpTexture=null;
  for (const material of [wood, doorWood]) material.specularIntensity=STONE.dull;
  const cloth=weave ? textured("crypt.cloth","#8b3023",weave) : flatStone(scene,"crypt.cloth","#752c25",.95);
  cloth.backFaceCulling=false;
  const thread=flatStone(scene,"crypt.thread","#b98d45",.6);
  const materials={wall,floor,root:rootMat,earth,moss,iron,brazier,ember,tomb,wood,cloth,thread};
  const fogOf = (name: string) => look.walled.includes(name) ? "modelled wall" : null;
  for (const material of [wood, doorWood]) new CryptCutaway(material, look.cutaway, toward);
  doorWood.maxSimultaneousLights=6;
  level.fog.attach(doorWood,fogOf("wood"));
  for(const door of level.doorVisuals) {
    door.wood.material=doorWood;
    door.iron.material=iron;
    door.wood.receiveShadows=door.iron.receiveShadows=true;
  }
  // The model's fittings hold the fires, in place of the ones the level was built with.
  const shades: Mesh[]=[];
  const fittings=torches.map((torch,i)=>{
    scene.getMeshByName(`torch.sconce.${i}`)?.setEnabled(false);
    const fitting=`${look.fitting(torch)}__`;
    const parts=container.meshes.filter((mesh): mesh is Mesh => mesh instanceof Mesh && mesh.name.startsWith(fitting));
    const placed=parts.map(part=>{
      const mesh=part.clone(`torch.${part.name}.${i}`,null,true);
      mesh.position.set(torch.flame.x,torch.flame.y,torch.flame.z);
      mesh.rotationQuaternion=Quaternion.RotationAxis(Vector3.UpReadOnly,Math.atan2(torch.facing.x,torch.facing.z));
      mesh.setEnabled(true);
      return mesh;
    });
    const shade=torch.kind === "niche" ? [standingShade(scene,{...torch.flame,y:CUTAWAY.sill},FOOT_SHADE)] : [];
    shades.push(...shade);
    return {torch,meshes:[scene.getMeshByName(`torch.flame.${i}`),...placed,...shade].filter(mesh=>mesh!==null)};
  });
  for(const mesh of container.meshes)if(/^(basket|bracket)__/.test(mesh.name))mesh.setEnabled(false);
  container.meshes.push(...fittings.flatMap(({meshes})=>meshes.filter(mesh=>mesh.name.includes("__"))));
  for(const [name,material] of Object.entries(materials)) {
    material.maxSimultaneousLights=6;
    level.fog.attach(material,fogOf(name));
    // The ground and what stands free on it is not cut, and the timber's cut is made above.
    if (!["floor", "tomb", "wood", "brazier", "ember"].includes(name)) new CryptCutaway(material, look.cutaway, toward);
  }
  for(const { part, centre: [x,,z], size } of level.solids) {
    if(part !== "obstacle") continue;
    const shade=standingShade(scene,{x,y:.012,z},{width:size[0]*FURNITURE_SHADE.wider,height:size[2]*FURNITURE_SHADE.wider});
    shade.visibility=FURNITURE_SHADE.dark;
    shades.push(shade);
  }
  // Retain working doors and exit; replace only the generated architectural skin.
  for(const mesh of level.surfaces)if(mesh.name.startsWith("wall.")||mesh.name.startsWith("floor."))mesh.setEnabled(false);
  for(const mesh of container.meshes)if(mesh instanceof Mesh && mesh.getTotalVertices() && mesh.isEnabled()) {
    const fitted=/^torch\.\w+?__(\w+)\.\d+$/.exec(mesh.name)?.[1];
    const name=(fitted === "iron" ? "brazier" : fitted ?? mesh.name.replace("reference.","")) as keyof typeof materials;
    if (!materials[name]) throw new Error(`Unbound reference material: ${mesh.name}`);
    mesh.material=materials[name];
    mesh.overrideMaterialSideOrientation = 0;
    // Every piece but the moss is opaque; a glTF vertex colour otherwise opts even alpha 1 into blending.
    mesh.hasVertexAlpha=false;
    mesh.receiveShadows=true;
    mesh.isPickable=false;
    level.surfaces.push(mesh);
  }
  const shadows:ShadowGenerator[]=[];
  // A cut-away wall takes with it the fires that hang on it, and leaves the ones on its ledge. The light of both stays.
  const view = { bearing: azimuth, enabled: true };
  const showFittings = () => {
    for (const { torch, meshes } of fittings) {
      for (const mesh of meshes) mesh.setEnabled(view.enabled && !look.frontTorch(torch, view.bearing));
    }
  };
  const setAzimuth = (next: number) => {
    if (next === view.bearing) return;
    view.bearing = next;
    Object.assign(toward, cameraToward(next));
    showFittings();
  };
  // What throws a shadow beside the bodies: not the ground, and not a flame.
  const moving=new Set(bodies().flatMap(({meshes})=>meshes));
  const still=scene.meshes.filter(mesh=>mesh instanceof Mesh && mesh.getTotalVertices() && mesh.isEnabled() && mesh.isVisible
    && !moving.has(mesh) && !/^reference\.(floor|earth|moss)$|flame|-shade/.test(mesh.name));
  const burning={begun:false};
  /**
   * What `light` draws on side `face` of its map: whatever it reaches that this side can see, each thing taken as a ball about it.
   * Until the fires burn it is everything, to have the shaders made.
   */
  const casting=(light: PointLight | SpotLight, face: number): AbstractMesh[]=>{
    if (!burning.begun) return [...still,...bodies().flatMap(({meshes})=>meshes)];
    const forward=light.getShadowDirection(face);
    const seen=(middle: Vector3, reach: number)=>{
      const away=middle.subtract(light.position);
      if (away.length() > light.range+reach) return false;
      if (light instanceof SpotLight) return true;
      // A side looks along an axis and sees as far to each side as ahead.
      const ahead=Vector3.Dot(away,forward);
      const aside=away.subtractInPlace(forward.scale(ahead));
      return Math.max(Math.abs(aside.x),Math.abs(aside.y),Math.abs(aside.z))-ahead < reach*Math.SQRT2;
    };
    return [
      ...still.filter(mesh=>{
        const {centerWorld,radiusWorld}=mesh.getBoundingInfo().boundingSphere;
        return seen(centerWorld,radiusWorld);
      }),
      ...bodies().flatMap(body=>{
        const {x,z}=body.feet();
        return seen(new Vector3(x,BODY_BALL.height,z),BODY_BALL.reach) ? body.meshes : [];
      }),
    ];
  };
  /** A light that casts shadows, and the torch it is at. */
  interface Lamp {
    readonly light: PointLight | SpotLight;
    at: TorchPlacement | null;
  }
  const resized: (()=>void)[]=[];
  let share=1;
  const unwatch=graphics.watch(terms=>{
    if (terms.shadows === share) return;
    share=terms.shadows;
    for (const resize of resized) resize();
  });
  const lampOf=(round: boolean, i: number): Lamp=>{
    const name=`reference.shadow.${round ? "floor" : "wall"}.${i}`;
    const light=round ? new PointLight(name,Vector3.Zero(),scene)
      : new SpotLight(name,Vector3.Zero(),Vector3.Down(),TORCH_SHADOW.cone,TORCH_SHADOW.exponent,scene);
    light.intensity=look.fire;
    light.range=TORCH_SHADOW.range;
    light.shadowMinZ=TORCH_SHADOW.near;
    light.shadowMaxZ=TORCH_SHADOW.far;
    const shadowSize=()=>TORCH_SHADOW.size*share/(light instanceof PointLight ? 2 : 1);
    const shadow=new ShadowGenerator(shadowSize(),light);
    shadow.usePercentageCloserFiltering=true;
    shadow.bias=.001;
    shadow.normalBias=.018;
    const cast=()=>{
      const map=shadow.getShadowMap()!;
      map.renderList=still;
      map.getCustomRenderList=(face)=>casting(light,face);
    };
    cast();
    // A map of another size is another map, which is told again what to draw.
    resized.push(()=>{
      shadow.mapSize=shadowSize();
      cast();
    });
    // The stone is dark and takes a light this strong. A body is several times as bright and takes only the fire's own.
    light.includedOnlyMeshes=level.surfaces;
    shadows.push(shadow);
    return {light,at:null};
  };
  const moveTo=(lamp: Lamp, torch: TorchPlacement)=>{
    const {light}=lamp;
    lamp.at=torch;
    light.position=new Vector3(torch.light.x,torch.light.y+TORCH_SHADOW.lift,torch.light.z);
    if (light instanceof SpotLight) light.direction=new Vector3(torch.facing.x,TORCH_SHADOW.down,torch.facing.z).normalize();
    light.diffuse=fireColour(torch,CRYPT_LIGHT);
  };
  // The lamps go from torch to torch with the room that is viewed, and none is ever put out or lit: a stone's shader is made for the
  // kind of light in each place, in the order they were lit, and the stone goes undrawn while it is made again.
  const kinds=[true,false].map(round=>({round,torches:torches.filter(({kind})=>kind === "floor" === round)}))
    .filter(({torches: those})=>those.length > 0);
  const each=SHADOWING_TORCHES / kinds.length;
  const groups=kinds.map(({round,torches: those})=>({
    torches: those, lamps: Array.from({length:Math.min(each,those.length)},(_,i)=>lampOf(round,i)),
  }));
  const light=(x: number, z: number)=>{
    for (const {torches: those,lamps} of groups) {
      const nearest=nearestTo(those.map(({light: at})=>at),{x,z},lamps.length).map(i=>those[i]!);
      const due=nearest.filter(torch=>!lamps.some(({at})=>at === torch));
      for (const lamp of lamps) if (!lamp.at || !nearest.includes(lamp.at)) moveTo(lamp,due.shift()!);
    }
  };
  if (torches[0]) light(torches[0].light.x,torches[0].light.z);
  const observer=scene.onBeforeRenderObservable.add(()=>{
    for (const shade of shades) shade.isVisible = !isTactical(scene);
    if (isTactical(scene)) return;
    const target=(scene.activeCamera as import("@babylonjs/core/Cameras/targetCamera.js").TargetCamera | null)?.getTarget();
    if(target)light(target.x,target.z);
  });
  showFittings();
  return {
    setAzimuth,
    setEnabled(enabled: boolean) {
      view.enabled = enabled;
      showFittings();
    },
    burn(strength) {
      burning.begun=true;
      for (const {lamps} of groups) for (const {light: lamp,at} of lamps) if (at) lamp.intensity=look.fire*strength(torches.indexOf(at));
    },
    dispose() {
      unwatch();
      scene.onBeforeRenderObservable.remove(observer);
      shadows.forEach(shadow=>shadow.dispose());
      groups.forEach(({lamps})=>lamps.forEach(lamp=>lamp.light.dispose()));
      shades.forEach(shade=>shade.dispose(false,true));
      container.dispose();
      [...Object.values(materials), doorWood].forEach(material=>material.dispose(false,false));
      maps.forEach(texture=>texture.dispose());
    },
  };
}
