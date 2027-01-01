import { carriedAt } from "../../../core/bodies/spec/body.ts";
import { HAND_CONFIGURATION } from "../../../core/bodies/human/hand-configurations.ts";
import { showsGroup, tintOf, type Clothing } from "../../../game/appearance/garments.ts";
import type { SkinOptions, SkinView } from "./skin-view.ts";
import type { AssetContainer } from "@babylonjs/core/assetContainer.js";
import { sceneModel } from "./asset-cache.ts";
import { dye } from "./dyed.ts";
// The glTF loader registers itself on import; without it the load finds no plugin for `.glb`.
import "@babylonjs/loaders/glTF/index.js";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { characterAssetUrl } from "./art-assets.ts";
import type { DrawnBody, DrawnSegment } from "./drawn-body.ts";
import { FIT_SCALE } from "../../../core/bodies/human/model.ts";
import type { HumanModel } from "../../../core/bodies/human/rig.ts";
import { gripOn, HAND_SEAT } from "./grips.ts";
import { fistTurns, seatOf } from "./fist.ts";
import { FIST, type RestBone } from "../../../core/bodies/human/fist.ts";

import { skinReference } from "./body-deformation.ts";
import { plainSpec } from "../../../core/bodies/models.ts";
import { skinApart } from "./skin-apart.ts";
import type { Side } from "../../../core/bodies/bilateral.ts";
import { dataInCode } from "../../../core/data/asset.ts";

const manRig = dataInCode(new URL("../../../../assets/humanoid/man.bin", import.meta.url));
const womanRig = dataInCode(new URL("../../../../assets/humanoid/woman.bin", import.meta.url));

/**
 * **The body as the world sees it**: the human model's skinned mesh, each bone moved by
 * the core segment it belongs to. It reads the segments' achieved transforms and nothing else; it
 * owns no collision and decides nothing, so what it shows is a costume on the shapes `body-shapes.ts`
 * draws.
 *
 * A bone follows one segment rigidly: its bind pose relative to the segment's reference frame is
 * fixed. The rig's bind pose is the spec's reference pose (the spec's segment ends are the rig's
 * bone ends), so at the reference pose the skin is its bind pose, scaled by the fit scale.
 * Finger bones hold a grip against their parents, between the relaxed hand and a fist as the
 * caller's closure says; a hand that holds something is closed on its handle (`gripOn`) and seated on it
 * (`HAND_SEAT`). A forearm's twist helpers turn with the hand part of the way (`TWIST_SHARES`), so a turned
 * wrist does not pinch; the upper arm's follow their own segment. A part cut off is drawn apart from the body (`skinApart`).
 */
interface RigBone {
  readonly host: string;
  readonly head: readonly number[]
}
type Grip = Readonly<Record<string, readonly number[]>>;
interface Rig {
  readonly bones: Readonly<Record<string, RigBone>>;
  readonly grips: { readonly empty: Grip }
}
const RIGS: Readonly<Record<HumanModel, Rig>> = {
  man: manRig as Rig,
  woman: womanRig as Rig,
};

/**
 * **How much of the hand's turn about the forearm each of its twist helpers takes**, by its number in the rig, the elbow's
 * first: the skin between the elbow and the wrist is weighted over them, so it winds along the whole forearm as flesh
 * does. As the rig's own poses are authored (`distribute_twist`, `scripts/character-lab/realistic/rig.py`).
 */
const TWIST_SHARES: Readonly<Record<string, number>> = { 1: .4, 2: .75 };

/** How thick what a bare hand has caught hold of is taken to be, m. */
const GRASPED = .018;

const TRUNK = ["upperTrunk", "middleTrunk", "lowerTrunk"] as const;

/** A grip's turn, which the rig stores w first, as a Babylon quaternion. */
const gripQuaternion = (pose: readonly number[]) => new Quaternion(pose[1]!, pose[2]!, pose[3]!, pose[0]!);

/**
 * The rig's hosts, the asset's own names for the body's parts, as core segments. The rig's primary
 * side is its right. The trunk and pelvis hosts are split among the three trunk segments by
 * `trunkSegment`; the neck goes with the head, as de Leva's head runs to the cervicale.
 */
const HOSTS: Readonly<Record<string, string>> = {
  "torso.core": "trunk", "locomotion.pelvis": "trunk", "head.neck": "head", "head.head": "head",
  "primary.upper": "upperArm.right", "primary.fore": "forearm.right", "primary.hand": "hand.right",
  "secondary.upper": "upperArm.left", "secondary.fore": "forearm.left", "secondary.hand": "hand.left",
  "locomotion.thighR": "thigh.right", "locomotion.shinR": "shank.right", "locomotion.footR": "foot.right",
  "locomotion.thighL": "thigh.left", "locomotion.shinL": "shank.left", "locomotion.footL": "foot.left",
};

const loads = new WeakMap<Scene, Map<HumanModel, Promise<AssetContainer>>>();
/** `model`'s asset, loaded once per scene; the scene owns it and its materials. */
export function loadSkin(model: HumanModel, scene: Scene): Promise<AssetContainer> {
  let byModel = loads.get(scene);
  if (!byModel) loads.set(scene, byModel = new Map());
  let load = byModel.get(model);
  if (!load) {
    load = characterAssetUrl(model, "model").then(url => sceneModel(url, scene));
    void load.catch(() => byModel.delete(model));
    byModel.set(model, load);
  }
  return load;
}

const localMatrix = (node: TransformNode): Matrix =>
  Matrix.Compose(node.scaling, node.rotationQuaternion ?? Quaternion.FromEulerVector(node.rotation), node.position);
const segmentMatrix = (node: TransformNode): Matrix =>
  Matrix.Compose(Vector3.One(), node.rotationQuaternion!, node.position);

/**
 * How far `hand` is turned about `forearm`'s own line from the reference pose, rad: the part of its turn
 * that is the forearm's twist, without the wrist's bend. None for a hand cut off.
 */
function twistOf(forearm: DrawnSegment, hand: DrawnSegment, bind: Quaternion): number {
  if (hand.attached !== forearm.attached) return 0;
  const turn = Quaternion.Inverse(forearm.node.rotationQuaternion!).multiply(hand.node.rotationQuaternion!).multiply(bind);
  const angle = 2 * Math.atan2(turn.y, turn.w);
  return angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));
}

/** `segment`'s frame in the reference pose, as a turn. */
const frameTurn = ({ frame }: DrawnSegment): Quaternion => Quaternion.RotationQuaternionFromAxis(
  Vector3.FromArray(frame.x), Vector3.FromArray(frame.y), Vector3.FromArray(frame.z));

/** The trunk segment whose span holds `point` (body frame), or the nearest span's. */
function trunkSegment(built: DrawnBody, point: Vector3): DrawnSegment {
  let best: DrawnSegment | null = null;
  let bestOutside = Infinity;
  for (const name of TRUNK) {
    const segment = built.segments.get(name)!;
    const { frame, spec } = segment;
    const along = Vector3.Dot(point.subtract(Vector3.FromArray(frame.origin)), Vector3.FromArray(frame.y));
    const span = Vector3.Distance(Vector3.FromArray(spec.proximal.value), Vector3.FromArray(spec.distal.value));
    const outside = Math.max(0, -along, along - span);
    if (outside < bestOutside) {
      best = segment;
      bestOutside = outside;
    }
  }
  return best!;
}

/** What `dressBody` is given: whose `skin` it is, the skin's `container`, loaded into `scene`, and how this body wears it. */
interface HumanSkinOptions extends SkinOptions {
  readonly clothing: Clothing;
  readonly skin: HumanModel;
  readonly container: AssetContainer;
  readonly scene: Scene;
}

/**
 * Dress `built` in `skin` from `container`, which `loadSkin` loaded into `scene`, wearing
 * `clothing`: only the meshes it shows are made, and never a Character Lab weapon's. `closure` says, each frame, how far each empty
 * hand is closed into a fist, 0 relaxed to 1 closed; a hand that holds something (`BodySpec.held`)
 * is closed on its haft.
 */
export function dressBody(built: DrawnBody, { skin, container, scene, clothing, closure }: HumanSkinOptions): SkinView {
  const rig = RIGS[skin];
  const prefix = `${skin}.skin.`;
  // Materials stay the container's, which the scene owns and other bodies share: a body part never
  // disposes them.
  const instance = container.instantiateModelsToScene((name) => prefix + name, false, {
    doNotInstantiate: true, predicate: (part: unknown) => !(part instanceof Mesh) || part.getTotalVertices() === 0
      || showsGroup(clothing, part.name.split("__")[0]!),
  });
  const nodes = instance.rootNodes.flatMap((root) => [root, ...root.getDescendants(false)]) as TransformNode[];
  const nameOf = (node: TransformNode) => node.name.slice(prefix.length);

  // Rest world matrices from the nodes' own transforms, never `getWorldMatrix()`, whose per-frame
  // cache the first reader freezes: the loader's root turns glTF's frame into Babylon's, which is
  // the body frame, at the authored size.
  const rest = new Map<TransformNode, Matrix>();
  const restOf = (node: TransformNode): Matrix => {
    let matrix = rest.get(node);
    if (!matrix) {
      matrix = node.parent ? localMatrix(node).multiply(restOf(node.parent as TransformNode)) : localMatrix(node);
      rest.set(node, matrix);
    }
    return matrix;
  };
  nodes.forEach(restOf);

  const fit = Matrix.Scaling(FIT_SCALE.value, FIT_SCALE.value, FIT_SCALE.value);
  const relaxed = rig.grips.empty;
  // A hand closes into a fist, or on what it holds, or on what a bare one has caught hold of.
  const holding = {
    left: carriedAt(built.spec, "hand.left") !== undefined,
    right: carriedAt(built.spec, "hand.right") !== undefined,
  };
  const seat = { left: Vector3.Zero(), right: Vector3.Zero() };
  const fist = new Map<string, Quaternion>();
  const gripping = new Map<string, Quaternion>();
  for (const side of ["r", "l"] as const) {
    const hand = nodes.find((node) => nameOf(node) === `hand_${side}`)!;
    const bones = new Map<string, RestBone>();
    for (const node of hand.getDescendants(false) as TransformNode[]) {
      bones.set(nameOf(node), {
        parent: nameOf(node.parent as TransformNode),
        rotation: node.rotationQuaternion!.clone(),
        position: node.position.clone(),
      });
    }
    const which = side === "r" ? "right" : "left";
    const held = carriedAt(built.spec, `hand.${which}`)?.item;
    const grip = gripOn(skin, held?.grip?.value ?? GRASPED);
    if (held) seat[which] = seatOf(bones, side, HAND_SEAT);
    for (const [name, turn] of fistTurns(bones, side, held ? grip : FIST[skin])) fist.set(name, turn);
    for (const [name, turn] of fistTurns(bones, side, grip)) gripping.set(name, turn);
  }
  // Parents come before children: `getDescendants` walks depth first.
  const rows = nodes.filter((node) => rig.bones[nameOf(node)]).map((node) => {
    const name = nameOf(node);
    const open = relaxed[name];
    const shut = fist.get(name);
    if (open && shut) {
      // A finger: its rest local, turned by the grip, on its parent as achieved.
      const scaling = new Vector3();
      const rotation = new Quaternion();
      const position = new Vector3();
      localMatrix(node).decompose(scaling, rotation, position);
      const finger = { hand: (name.endsWith("_r") ? "right" : "left") as Side, scaling, rotation, position,
        open: gripQuaternion(open), fist: shut, grip: gripping.get(name)! };
      return { node, segment: null, onSegment: new Matrix(), finger, twist: null };
    }
    const host = HOSTS[rig.bones[name]!.host];
    if (!host) throw new Error(`${skin}: bone ${name} has host ${rig.bones[name]!.host}, which names no core segment`);
    const atFit = restOf(node).multiply(fit);
    const size = built.spec.stature.value / plainSpec(skin).stature.value;
    const segment = host === "trunk" ? trunkSegment(built, atFit.getTranslation().scale(size)) : built.segments.get(host);
    if (!segment) throw new Error(`${skin}: no segment ${host} for bone ${name}`);
    const reference = skinReference(built, segment.spec.name);
    const side: Side = name.endsWith("_r") ? "right" : "left";
    const helper = /^forearm_twist_(\d)_[rl]$/.exec(name)?.[1];
    if (helper) {
      const hand = built.segments.get(`hand.${side}`)!;
      const share = TWIST_SHARES[helper]!;
      const bind = Quaternion.Inverse(frameTurn(hand)).multiply(frameTurn(segment));
      // A seated hand draws the forearm's skin out with it, over the same length as its turn.
      const drawn = Matrix.Translation(0, holding[side] ? share * HAND_SEAT.forward * FIT_SCALE.value : 0, 0);
      return { node, segment, onSegment: atFit.multiply(reference).multiply(drawn), finger: null, twist: { share, hand, bind } };
    }
    // The bone at x1 in the segment's reference frame; times the segment as achieved, the bone.
    const placed = name === `hand_${side[0]}` ? Matrix.Translation(seat[side].x, seat[side].y, seat[side].z).multiply(atFit) : atFit;
    return { node, segment, onSegment: placed.multiply(reference), finger: null, twist: null };
  });

  const meshes = nodes.filter((node): node is Mesh => node instanceof Mesh && node.getTotalVertices() > 0);
  // Each bone's segment, by the bone's node: a finger's is its hand's; a bone no row carries stays with the body.
  const carriers = new Map(rows.map((row) => [row.node, row.finger ? `hand.${row.finger.hand}` : row.segment!.spec.name]));
  const skinned = meshes.filter((mesh) => mesh.skeleton);
  const parted = skinApart(skinned, built, skinned[0]!.skeleton!.bones.reduce<(string | null)[]>((by, bone) => {
    by[bone.getIndex()] = carriers.get(bone.getTransformNode() as TransformNode) ?? null;
    return by;
  }, []));
  for (const mesh of meshes) {
    dye(mesh, tintOf(clothing, nameOf(mesh).split("__")[0]!));
    mesh.isPickable = false;
    // The mesh's bounds are its bind pose's where it was authored; the body walks away from them.
    mesh.alwaysSelectAsActiveMesh = true;
  }

  const achieved = new Map<TransformNode, Matrix>();
  const relative = new Matrix();
  const turn = new Quaternion();
  const curled = new Quaternion();
  const update = () => {
    if (!meshes.some(mesh => mesh.isEnabled() && mesh.isVisible)) return;
    parted.update();
    achieved.clear();
    const shut = { left: holding.left ? 1 : closure("left"), right: holding.right ? 1 : closure("right") };
    for (const row of rows) {
      if (row.finger) {
        const { hand, scaling, rotation, position, open, fist, grip } = row.finger;
        const closed = built.configurations.state[`hand.${hand}`]?.applied === HAND_CONFIGURATION.grip ? grip : fist;
        Quaternion.SlerpToRef(open, closed, shut[hand], turn);
        rotation.multiplyToRef(turn, curled);
        Matrix.ComposeToRef(scaling, curled, position, row.onSegment);
      }
      const parent = row.node.parent as TransformNode;
      const parentMatrix = achieved.get(parent) ?? rest.get(parent) ?? Matrix.IdentityReadOnly;
      const { twist } = row;
      const turned = twist && Matrix.RotationY(twist.share * twistOf(row.segment, twist.hand, twist.bind));
      const placed = turned ? row.onSegment.multiply(turned) : row.onSegment;
      const world = placed.multiply(row.segment ? segmentMatrix(row.segment.node) : parentMatrix);
      achieved.set(row.node, world);
      world.multiplyToRef(Matrix.Invert(parentMatrix), relative);
      row.node.rotationQuaternion ??= Quaternion.Identity();
      relative.decompose(row.node.scaling, row.node.rotationQuaternion, row.node.position);
    }
  };
  update();
  const observer = scene.onBeforeRenderObservable.add(update);
  const drawn = [...meshes, parted.flesh];
  return {
    meshes: drawn,
    setEnabled(enabled) {
      for (const mesh of drawn) mesh.setEnabled(enabled);
    },
    dispose() {
      scene.onBeforeRenderObservable.remove(observer);
      parted.flesh.dispose();
      instance.dispose();
    },
  };
}
