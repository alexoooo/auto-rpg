import type { Side } from "../bilateral.ts";
import type { Quantity, Vec3 } from "../../quantity.ts";
import { add, cross, dot, normalize, orthogonalTo, scale, sub } from "./vec.ts";

/**
 * An end a body bears its weight on, by its name among its spec's ends (`BodySpec.ends`): a human's `foot.left`, `hand.right`, `shin.left`.
 */
export type BearingEnd = string;

/**
 * **A capsule segment, bearing where it touches the ground**: a point, a radius under its lower
 * end's centre, or under its middle when it lies on both its ends.
 */
export interface EndLimb {
  readonly kind: "end";
  /** Its name, by which a legs goal or a rise's stage asks for it (`BearingEnd`). */
  readonly name: string;
  readonly segment: string;
  /** The joint its own chain begins at; the joints before it, from the root, are its stem (`Limb.stem`). */
  readonly from: string;
}

/**
 * **A capsule segment on one of its ends, propped at the other by a foot that hangs from it**: a
 * shank on its knee, its ankle held up by the foot on its toes. It bears from the end's point to
 * the foot's front edge, as a sole of no width.
 */
export interface ProppedLimb {
  readonly kind: "propped";
  readonly name: string;
  readonly segment: string;
  /** Which end it is on: the one nearer the joint that carries the segment, or the farther. */
  readonly end: "near" | "far";
  readonly from: string;
  /** The foot that props it: a foot the balance stands on, hanging from `segment`. */
  readonly prop: string;
}

/**
 * **A foot, bearing on its sole, or on its sole's front edge once its heel is up**: a foot balance
 * stands on, as the balance bears on it (`bearingSole`, `src/control/support.ts`). Its limb chain
 * begins at `from`.
 */
export interface FootLimb {
  readonly kind: "foot";
  readonly name: string;
  readonly segment: string;
  readonly from: string;
}

/**
 * **A paw, bearing at its named point**: an end the body stands and walks on with legs of its own
 * (`supportedMotor`, `src/control/supported-motor.ts`), on its box's sole where `sole`. A paw
 * carries the body.
 */
interface PawLimb {
  readonly kind: "paw";
  readonly name: string;
  readonly segment: string;
  /** The point of `segment` it bears at (`SegmentSpec.points`). */
  readonly point: string;
  /** Whether it bears on its box's whole sole once flat, not on its point alone. */
  readonly sole: boolean;
}

/** **An end a body can bear its weight on**, by kind: a capsule's end, a capsule propped on a foot, a foot, a paw. */
export type BearingEndSpec = EndLimb | ProppedLimb | FootLimb | PawLimb;

/** Whether `end` is one the body stands on, which its balance and its gaits bear it on: a foot or a paw. */
export const standsOn = (end: BearingEndSpec): end is FootLimb | PawLimb => end.kind === "foot" || end.kind === "paw";

/**
 * **What a body is built from**, and nothing else: `buildBody` reads a
 * `BodySpec` and makes the bodies and joints it states. Every number in it is a `Quantity`, so it
 * says where it came from.
 *
 * **The body frame.** Metres; +x is the body's right, +y is up, +z is forward, with the soles on
 * y = 0 and the body in its reference pose (a rigged model's bind pose). In Babylon's left-handed
 * world that is a body standing at the origin facing +z. Every position and axis in a spec is in
 * this frame, in the reference pose.
 *
 * What the rulebook wounds is `wounds`: the body's hit points, and which segments kill when they
 * are emptied or lost and which never come off. What else a fight's rules read of the character is
 * `attributes`. What a blow reads of a segment is its `surface`; an item is rigid, and a blow reads
 * only its regions' faces (`FaceSpec`). What a body and
 * an item are made of is `substance`: no rule of a fight reads it, and a sound does
 * (`src/game/audio/cues.ts`).
 *
 * **What a body holds is not its anatomy.** A segment states the body's own numbers; an item carried
 * in it (`held`) is stated beside it, and the builder makes the two one rigid body
 * (`src/core/bodies/build/rigid.ts`). What reads the anatomy -- the wounds' split, a segment table's
 * check -- reads the segment; what reads the rigid body -- the solver, the dynamics, the centre of
 * mass -- reads both.
 */
export interface BodySpec {
  /** Which body it is, such as `man`; a spec never spreads another family's spec. */
  readonly model: string;
  /** Whole-body mass: the segments' masses sum to it. */
  readonly mass: Quantity<number>;
  readonly stature: Quantity<number>;
  readonly segments: readonly SegmentSpec[];
  /** Named controllable endpoints; the chain below `base` belongs to the effector. */
  readonly effectors?: readonly EffectorSpec[];
  /** Each joint names a parent and a child segment; together they form a tree over the segments. */
  readonly joints: readonly JointSpec[];
  readonly wounds: WoundSpec;
  readonly attributes: AttributeSpec;
  /** What its segments are made of, where they meet the world. */
  readonly substance: Substance;
  /** Items carried rigidly in a segment, such as a club in a hand; absent, nothing. */
  readonly held?: readonly CarriedSpec[];
  /** The foot it keeps ahead in a stance that has one ahead; absent, by what it holds (`frontOf`). */
  readonly front?: Side;
  /**
   * The skills its character has (`SkillChoices`): each variation of a skill it may use, as
   * `skill/variation`. A skill none of whose variations it names, it does not have; absent, none.
   */
  readonly skills?: SkillChoices;
  /** When the body is down: the one rule it is read down by (`uprightness`, `src/control/ground.ts`). */
  readonly down: DownSpec;
  /** Where another body aims at it. */
  readonly marks: Marks;
  /**
   * The ends it can bear its weight on (`BearingEnd`): what its legs and a rise's stages bear it
   * on, a reptile's paws among them (`pawsOf`). Absent, none named.
   */
  readonly ends?: readonly BearingEndSpec[];
}

/**
 * **Where another body aims at a body**, by segment: `high`, what a blow at the head meets;
 * `middle`, the trunk's parts a blow at the middle meets, the upper first; `base`, the trunk's
 * far end from `high`, the two its long axis; `legs`, what a low kick meets; `guards`, what it
 * covers with, where a blow that meets it is blocked.
 */
interface Marks {
  readonly high: string;
  readonly middle: readonly string[];
  readonly base: string;
  readonly legs: readonly string[];
  readonly guards: readonly string[];
}

/**
 * **When a body is down**, by kind:
 *
 * - `asked`: its centre of mass is more than `fallen`, m, under its standing height over its
 *   lowest point, as a fight reads it (`PhysicalBody.down`); a mind of its own may read it under
 *   the height it asks the body to hold, so that a crouch or a kneel it asks is not a fall to it.
 * - `touch`: a fight reads it down when a segment but its `bearers` (the feet and hands it may
 *   crouch on) is within `within`, m, of its lowest point: at the ground, as anyone watching would
 *   say it is down. A mind of its own reads it as `asked`, by `fallen` under the height it asks.
 * - `low`: `root`'s up has tipped under `up` (the cosine of its tilt), or its centre of mass is
 *   under `height` of its standing height: a body that keeps low to the ground and asks no height.
 */
export type DownSpec =
  | { readonly kind: "asked"; readonly fallen: Quantity<number> }
  | { readonly kind: "touch"; readonly fallen: Quantity<number>; readonly bearers: readonly string[]; readonly within: Quantity<number> }
  | { readonly kind: "low"; readonly root: string; readonly height: Quantity<number>; readonly up: Quantity<number> };

/**
 * **A controllable endpoint**: `segment`'s `point`, moved by the chain from `base` out to it. One
 * the body stands on is also one of its ends (`BodySpec.ends`).
 */
interface EffectorSpec {
  readonly segment: string;
  readonly base: string;
  readonly point: string;
}

/** **The paws `spec` stands on** (`PawLimb`, `BodySpec.ends`), in its spec's order: the order a crawl lifts them. */
export const pawsOf = (spec: BodySpec): readonly PawLimb[] => (spec.ends ?? []).filter((end): end is PawLimb => end.kind === "paw");

/**
 * **A character's skills**: each variation of a skill it has, as `skill/variation`
 * (`straight-punch/moving`: the skill a part's kind names, the variation one way of it). It may have
 * several variations of one skill; each is a skill of its own to its mind.
 */
export type SkillChoices = readonly string[];

/** The variations each spec has, by skill (`variationsItHas`), found once a skill: a spec is immutable. */
const VARIATIONS_IT_HAS = new WeakMap<Pick<BodySpec, "skills">, Map<string, readonly string[]>>();

/** **The variations of `skill` a body of `spec` has** (`BodySpec.skills`), in its list's order. */
export function variationsItHas(spec: Pick<BodySpec, "skills">, skill: string): readonly string[] {
  let bySkill = VARIATIONS_IT_HAS.get(spec);
  if (!bySkill) VARIATIONS_IT_HAS.set(spec, bySkill = new Map());
  let variations = bySkill.get(skill);
  if (!variations) {
    const named = (spec.skills ?? []).flatMap((name) => name.startsWith(`${skill}/`) ? [name.slice(skill.length + 1)] : []);
    bySkill.set(skill, variations = Object.freeze(named));
  }
  return variations;
}

/** The skill a `skill/variation` names. */
const skillOf = (name: string): string => name.slice(0, name.indexOf("/"));

/**
 * **`skills` having `chosen` in place of their skills' variations**: each skill `chosen` names
 * has only the variations `chosen` names of it, where `skills` had its first; every other skill
 * as `skills` has it; a skill `skills` has none of, last.
 */
export function withVariations(skills: SkillChoices, chosen: SkillChoices): SkillChoices {
  const named = new Set(chosen.map(skillOf));
  const placed = new Set<string>();
  const out: string[] = [];
  const place = (skill: string) => {
    if (!placed.has(skill)) {
      placed.add(skill);
      out.push(...chosen.filter((name) => skillOf(name) === skill));
    }
  };
  for (const name of skills) if (named.has(skillOf(name))) place(skillOf(name)); else out.push(name);
  for (const name of chosen) place(skillOf(name));
  return Object.freeze(out);
}

/** What a thing is made of, where it meets another: a body's flesh or bone, an item's wood, the world's stone. */
export type Substance = "flesh" | "bone" | "wood" | "metal" | "stone";

/**
 * **An item carried rigidly in a segment**, as a club is in a closed hand: it moves with the segment
 * as one rigid body. `origin`, `along` and `across` place the item's frame in the body frame, in
 * the reference pose, as a segment's ends and right place its frame (`segmentFrame`): y along
 * `along`, x `across` made square to it, z = x cross y.
 */
export interface CarriedSpec {
  /** The segment that holds it. */
  readonly segment: string;
  readonly item: ItemSpec;
  readonly origin: Quantity<Vec3>;
  readonly along: Quantity<Vec3>;
  readonly across: Quantity<Vec3>;
}

/**
 * **A rigid item, in its own frame**: metres, with its origin and axes its own, such as a club's
 * butt with y up its haft. Carried (`CarriedSpec`), its frame is placed in the body frame.
 */
export interface ItemSpec {
  readonly name: string;
  readonly type: ItemType;
  readonly mass: Quantity<number>;
  /** In the item frame. */
  readonly centreOfMass: Quantity<Vec3>;
  /** Principal moments about the centre of mass, kg m2, about the item frame's x, y and z. */
  readonly inertia: Quantity<Vec3>;
  /** What it collides as, in the item frame. A box is not one: its edges would need a frame of their own. */
  readonly shapes: readonly ItemShape[];
  /** Named colliders with their own faces, in the item frame; their mass is already included above. */
  readonly contacts?: readonly ContactRegionSpec<ItemShape, FaceSpec>[];
  /** Named points, in the item frame: where a reading is taken on it, such as where a club strikes. */
  readonly points: { readonly [name: string]: Quantity<Vec3> };
  /** The point of `points` a blow with the item is brought to its target by: where it strikes. */
  readonly aim?: string;
  /** One point placed before a threat, or two between which a parry lays its line. */
  readonly cover?: readonly [string] | readonly [string, string];
  /** Outward face normal in the item frame; a guard turns this face toward the threat. */
  readonly coverNormal?: Quantity<Vec3>;
  /** What it is made of. */
  readonly substance: Substance;
  /**
   * For an item a hand closes on: the radius it is held at, with the item frame's origin at the end
   * of the grip and y along it (`src/core/bodies/human/grip.ts`).
   */
  readonly grip?: Quantity<number>;
}

/**
 * **What an item is used as**, stated by the item and never worked out from its shape: a shield with a boss that hits like a club
 * is still a shield. A strike asks for a type; how well it is thrown with one item of it is that item's own training.
 */
export type ItemType = "club" | "sword" | "shield";

export type ItemShape = Exclude<ShapeSpec, { readonly kind: "box" }>;

/**
 * **What the rulebook wounds** (`src/combat/pool.ts`): the body's life, and each segment in
 * one group, vital, a limb, or the trunk, which is every segment in neither.
 */
export interface WoundSpec {
  /** The body's life, hit points in the rulebook's unit (`Rulebook.unit`: one is 100 J of blunt blow). */
  readonly hp: Quantity<number>;
  /** Segments a blow costs most life on (`Rulebook.life`), and whose loss ends the fight: a head. */
  readonly vital: readonly string[];
  /** Vital segments that never come off, as no trunk segment does: a skeleton's ribcage. */
  readonly whole: readonly string[];
  /** The limbs, each with a bar of its own (`LimbSpec`). */
  readonly limbs: readonly LimbSpec[];
  /** Segments that hold a brain: a blow on one also takes its jolt (`Rulebook.jolt`). A skeleton has none. */
  readonly brain?: readonly string[];
  /** Bare extremities eligible for the rulebook's impact-injury threshold. Configurability alone grants none. */
  readonly bareExtremities?: readonly string[];
}

/**
 * **A limb**: segments that share a bar, a share of the body's life, which blows on them empty,
 * crippling the limb, and a heavy cut takes off (`src/combat/pool.ts`).
 */
export interface LimbSpec {
  readonly name: string;
  /** Its segments, nearest the trunk first; every segment beyond one is in it. */
  readonly segments: readonly string[];
  /** Its bar, a share of the body's full life. */
  readonly share: Quantity<number>;
  /** What losing any of it does: ends the fight (`out`, the ending `maimed`) or not. */
  readonly lost: "out" | "fights on";
}

/**
 * **What a fight's rules read of a character beyond its anatomy and its wounds.** Each is set
 * per character.
 */
export interface AttributeSpec {
  /**
   * How far the character may be held up beyond what its legs give: the most force its assist
   * gives it, per cent of its own weight, with the moment the rulebook gives each per cent
   * (`Rulebook.steadiness`, `Assist`). At 0 nothing holds it up that its muscles do not.
   */
  readonly steadiness: Quantity<number>;
  /**
   * How fast its legs' muscles are beyond its family's: the unloaded speed of the hip's, the knee's,
   * the ankle's and the foot's exertions (all four legs on a quadruped), per cent over its family's. A
   * gait that times itself to its muscles is quicker by it (`hasteOver`, `scaledGait`). At 0 the
   * legs are its family's own; at +50 they are half again as fast. It is not an assist: it adds no
   * force a muscle does not give.
   */
  readonly haste: Quantity<number>;
  /**
   * How late it sees every other body, s: the senses show it each other body as that body stood
   * this long ago, to the nearest step (`reactionSteps`), and its own body at once.
   */
  readonly reaction: Quantity<number>;
}

/**
 * One rigid segment.
 *
 * Its **frame** follows from its two ends and its right (`frameOf`): y along the segment from
 * `proximal` to `distal`, x its right made square to y, z = x cross y. Inertia is stated about the
 * centre of mass along those axes, which are the axes a segment table's radii of gyration are
 * about: x transverse, y longitudinal, z sagittal.
 */
export interface SegmentSpec {
  readonly name: string;
  readonly proximal: Quantity<Vec3>;
  readonly distal: Quantity<Vec3>;
  /**
   * The segment's own right, when the reference pose has turned it away from the body's: the
   * direction the body's right would have across this segment in the anatomical position. Absent,
   * it is the body's right. A hand held thumb up has its own.
   */
  readonly right?: Quantity<Vec3>;
  /**
   * Named points the segment carries, in the body frame: where a reading or a goal is taken on it
   * rather than at its ends. A hand's `knuckles` is where a fist strikes.
   */
  readonly points?: { readonly [name: string]: Quantity<Vec3> };
  readonly mass: Quantity<number>;
  /** In the body frame. */
  readonly centreOfMass: Quantity<Vec3>;
  /** Principal moments about the centre of mass, kg m2, about the segment frame's x, y and z. */
  readonly inertia: Quantity<Vec3>;
  /**
   * What the segment collides as. It carries no mass: the mass, centre of mass and inertia above
   * are set on the body explicitly, so a shape can be sized for contact without moving them.
   */
  readonly shape: ShapeSpec;
  /** Named collision configurations in the reference frame; changing one retains the stated mass properties. */
  readonly configurations?: ConfigurationSpec;
  readonly surface: SurfaceSpec;
  /** Places on the segment's own shape that are another surface than the rest of it (`PlaceSpec`). */
  readonly places?: readonly PlaceSpec[];
  /** Additional anatomical contact shapes; their mass is included in the segment's stated mass properties. */
  readonly contacts?: readonly ContactRegionSpec[];
  /** A foot's toes, ahead of its box (`src/core/bodies/build/toes.ts`). */
  readonly toes?: ToesSpec;
}

/** Each spec's segments by name, found once: a spec is immutable. */
const SEGMENTS = new WeakMap<BodySpec, ReadonlyMap<string, SegmentSpec>>();

/** **`spec`'s segment named `name`**, the first of that name; none where it has none. */
export function segmentOf(spec: BodySpec, name: string): SegmentSpec | undefined {
  let named = SEGMENTS.get(spec);
  if (!named) {
    const found = new Map<string, SegmentSpec>();
    for (let i = 0; i < spec.segments.length; i++) {
      if (!found.has(spec.segments[i]!.name)) found.set(spec.segments[i]!.name, spec.segments[i]!);
    }
    SEGMENTS.set(spec, named = found);
  }
  return named.get(name);
}

/** Each spec's belly (`bellyOf`), found once: a spec is immutable. */
const BELLIES = new WeakMap<BodySpec, Vec3>();

/**
 * **The way `spec`'s belly faces in its reference pose**, unit: its right (+x) crossed with the
 * reference axis, up or forward, its high mark (`Marks.high`) lies further along from its root
 * (the segment no joint carries): a human's forward (+z), its head over its pelvis; a
 * quadruped's down (-y), its head ahead of its trunk. What a body lies on its back with up.
 */
export function bellyOf(spec: BodySpec): Vec3 {
  let belly = BELLIES.get(spec);
  if (!belly) {
    const carried = new Set(spec.joints.map((joint) => joint.child));
    const root = spec.segments.find((segment) => !carried.has(segment.name));
    const high = segmentOf(spec, spec.marks.high);
    if (!root || !high) throw new Error(`${spec.model} has no root or no ${spec.marks.high} to tell its belly by`);
    const up = high.centreOfMass.value[1] - root.centreOfMass.value[1];
    const ahead = high.centreOfMass.value[2] - root.centreOfMass.value[2];
    // x cross y is z; x cross z is -y.
    const facing: Vec3 = Math.abs(up) >= Math.abs(ahead) ? [0, 0, Math.sign(up)] : [0, -Math.sign(ahead), 0];
    belly = Object.freeze(facing);
    BELLIES.set(spec, belly);
  }
  return belly;
}

/**
 * **A foot's toes**: a slab ahead of its box (`SegmentSpec.shape`, the foot from heel to ball),
 * hinged at the box's bottom front edge, that bends to lie along the ground (`src/core/bodies/build/toes.ts`).
 */
export interface ToesSpec {
  /** How far the toes reach ahead of the ball, m: no further than the box is high, so bent at a right angle they lie along its front. */
  readonly length: Quantity<number>;
  /** Their slab's thickness from the sole, m. */
  readonly thickness: Quantity<number>;
}

/** A named collider with its own surface, in the body's reference frame; or an item's, with its own face, in the item's frame. */
export interface ContactRegionSpec<Shape extends ShapeSpec = ShapeSpec, Surface extends FaceSpec = SurfaceSpec> {
  readonly name: string;
  readonly shape: Shape;
  readonly surface: Surface;
}

/** A configuration's name within its segment's declared shapes. */
export type ConfigurationName = string;

/** Collision configurations and attachment constraints declared by a segment. */
export interface ConfigurationSpec {
  readonly initial: ConfigurationName;
  readonly shapes: Readonly<Record<ConfigurationName, ShapeSpec>>;
  /** An attached object retains this configuration; a release request waits for detachment. */
  readonly holding?: { readonly configuration: ConfigurationName; readonly release: ConfigurationName };
  /** A configuration's physical endpoint overrides the effector's default named point. */
  readonly aim?: Readonly<Record<ConfigurationName, string>>;
}

/** **What `segment` of `spec` holds first** (`carriedBy`); none where it holds nothing. */
export const carriedAt = (spec: BodySpec, segment: string): CarriedSpec | undefined =>
  spec.held?.find((carried) => carried.segment === segment);

/** **What `segment` of `spec` holds** (`BodySpec.held`), in its order. */
export const carriedBy = (spec: BodySpec, segment: string): readonly CarriedSpec[] =>
  (spec.held ?? []).filter((carried) => carried.segment === segment);

/**
 * `segment`'s shape in `configuration`. One that holds an item keeps its own shape in its holding configuration, unless the
 * item has a face (`ItemSpec.coverNormal`): the face lies before the closed hand, and an open hand's fingers would reach through it.
 */
export function configurationShapeAt(body: BodySpec, segment: SegmentSpec, configuration: ConfigurationName): ShapeSpec {
  const carried = configuration === segment.configurations?.holding?.configuration ? carriedAt(body, segment.name) : undefined;
  return carried && !carried.item.coverNormal ? segment.shape : segment.configurations?.shapes[configuration] ?? segment.shape;
}

/**
 * **A named place on a segment's own shape** that is another surface than the rest of it, as a
 * head's skull is harder than its face. A blow that lands on the shape at a point inside any of
 * `within` reads this surface. A place adds no collider, so the body moves and collides as it
 * does without it.
 */
export interface PlaceSpec {
  readonly name: string;
  readonly within: readonly BoundsSpec[];
  readonly surface: SurfaceSpec;
}

/**
 * A box in the body's reference frame, m: along each axis, the least and the greatest it
 * reaches. It is unbounded along an axis, or toward an end, that it leaves out.
 */
type BoundsSpec = { readonly [axis in "x" | "y" | "z"]?: { readonly min?: Quantity<number>; readonly max?: Quantity<number> } };

/**
 * **What a blow reads of a face, a body's or an item's**: the mechanism it wounds by, where it
 * has one, and its grip. An item's face is this and no more: an item is rigid, so it takes no
 * share of a blow, and what it strikes takes the whole.
 */
export interface FaceSpec {
  /**
   * A mechanism's direction and admitted normal cosine: body reference frame for anatomy, item
   * frame for equipment. A carried point states its `depth`, m, how far behind its tip it can go in
   * (`pointWound`).
   */
  readonly directed?: {
    readonly mechanism: "point" | "edge";
    readonly direction: Quantity<Vec3>;
    readonly alignment: Quantity<number>;
    readonly depth?: Quantity<number>;
  };
  /** Its coefficient of friction, where it grips better than the engine's default (`ContactMaterial.friction`). */
  readonly friction?: Quantity<number>;
}

/**
 * **What a blow reads of a body's own surface** (`src/combat/share.ts`): its face, and how stiff
 * it is under a blunt load pressed into it, N/m. The softer of two surfaces that meet takes the
 * more of a blow.
 */
interface SurfaceSpec extends FaceSpec {
  readonly stiffness: Quantity<number>;
}

/**
 * A collision shape in the body frame; a box's edges lie along its segment's frame, and a hull is
 * the convex hull of its points.
 */
export type ShapeSpec =
  | { readonly kind: "capsule"; readonly from: Quantity<Vec3>; readonly to: Quantity<Vec3>; readonly radius: Quantity<number> }
  | { readonly kind: "box"; readonly centre: Quantity<Vec3>; readonly size: Quantity<Vec3> }
  | { readonly kind: "sphere"; readonly centre: Quantity<Vec3>; readonly radius: Quantity<number> }
  | { readonly kind: "hull"; readonly points: readonly Quantity<Vec3>[] };

/** A joint between two segments, at `centre` in the body frame. */
export interface JointSpec {
  readonly name: string;
  readonly parent: string;
  readonly child: string;
  readonly centre: Quantity<Vec3>;
  /** One to three rotational freedoms, their axes mutually square; every other freedom is locked. */
  readonly dofs: readonly DofSpec[];
}

/**
 * One rotational freedom. The angle is 0 in the reference pose; a positive angle turns the child
 * about `axis` in the sense the motion `positive` names (flexion, abduction, ...), and `negative`
 * names the opposite one.
 */
interface RotationalDofSpec {
  readonly positive: string;
  readonly negative: string;
  /** Unit axis, body frame. */
  readonly axis: Quantity<Vec3>;
  /** Range of motion from the reference pose, radians. */
  readonly min: Quantity<number>;
  readonly max: Quantity<number>;
  /**
   * The reference pose's angle from the freedom's own zero (a human's, the anatomical position), in
   * the positive sense, rad: a posture written from that zero is the same shape on bodies whose
   * reference poses differ, and is this much less from the reference pose.
   */
  readonly bind: Quantity<number>;
}

/** A coordinate is either actuated by muscles or moved by an anatomical passive spring. */
export type DofSpec = RotationalDofSpec & (
  | { readonly muscle: MuscleSpec; readonly passive?: never }
  | { readonly passive: PassiveSpringSpec; readonly muscle?: never }
);

/** A passive rotational spring, with torque -stiffness * (angle - rest) - damping * speed. */
interface PassiveSpringSpec {
  readonly rest: Quantity<number>;
  readonly stiffness: Quantity<number>;
  readonly damping: Quantity<number>;
}

/** Whether this coordinate has a muscle actuator. */
export const isMuscleDof = (dof: DofSpec): dof is RotationalDofSpec & { readonly muscle: MuscleSpec; readonly passive?: never } =>
  dof.muscle !== undefined;

/**
 * The muscles acting on one freedom, lumped: what the joint can do, not which muscle does it. The
 * muscle actuator (`src/core/bodies/muscle/driver.ts`) makes it a torque ceiling at a speed.
 */
export interface MuscleSpec {
  /** Peak isometric torque toward positive and toward negative angles, N m, as magnitudes. */
  readonly peakPositive: Quantity<number>;
  readonly peakNegative: Quantity<number>;
  /** How the torque toward positive, and toward negative, falls with speed and rises when stretched. */
  readonly speedPositive: ForceVelocitySpec;
  readonly speedNegative: ForceVelocitySpec;
  /**
   * The tendon in series with the muscles toward positive, and toward negative, where they have one
   * (`driveMuscles`); none, they pull the joint directly.
   */
  readonly tendonPositive?: TendonSpec;
  readonly tendonNegative?: TendonSpec;
}

/** A tendon as its joint feels it: a spring between the muscles' fibres and the joint, that only pulls. */
interface TendonSpec {
  /** Its stiffness about the joint's axis, N m/rad: the tendon's own, N/m, times its moment arm's square. */
  readonly stiffness: Quantity<number>;
}

/** A force-velocity curve's inputs; `src/core/bodies/muscle/force-velocity.ts` says what each does. */
export interface ForceVelocitySpec {
  /** The joint speed at which the muscles hold no torque, rad/s. */
  readonly unloadedSpeed: Quantity<number>;
  /** Hill's a / T0. */
  readonly curvature: Quantity<number>;
  /** Torque at fast lengthening over the isometric peak. */
  readonly eccentricCeiling: Quantity<number>;
  /** The lengthening branch's slope at rest over the shortening branch's. */
  readonly eccentricSlopeRatio: Quantity<number>;
}

export interface SegmentFrame {
  readonly origin: Vec3;
  readonly x: Vec3;
  readonly y: Vec3;
  readonly z: Vec3;
}

const BODY_RIGHT: Vec3 = [1, 0, 0];

/**
 * A segment's frame from its ends: origin at `proximal`, y toward `distal`, x `right` made square
 * to y, and z = x cross y. A segment that runs along its right has no such frame, and is refused
 * rather than given another.
 */
export function segmentFrame(proximal: Vec3, distal: Vec3, right: Vec3 = BODY_RIGHT): SegmentFrame {
  const y = normalize(sub(distal, proximal));
  const x = orthogonalTo(right, y);
  return { origin: proximal, x, y, z: cross(x, y) };
}

/** A segment's frame, reference pose. */
export const frameOf = (segment: SegmentSpec): SegmentFrame =>
  segmentFrame(segment.proximal.value, segment.distal.value, segment.right?.value);

/** `direction`, body frame, in `frame`'s coordinates. */
export const localDirection = (frame: SegmentFrame, direction: Vec3): Vec3 =>
  [dot(direction, frame.x), dot(direction, frame.y), dot(direction, frame.z)];

/** `point`, body frame, in `frame`'s coordinates: its offset from the frame's origin along its axes. */
export const localPoint = (frame: SegmentFrame, point: Vec3): Vec3 => localDirection(frame, sub(point, frame.origin));

/** `point`, in `frame`'s coordinates, in the body frame: `localPoint` undone. */
export const bodyPoint = (frame: SegmentFrame, point: Vec3): Vec3 =>
  add(frame.origin, add(scale(frame.x, point[0]), add(scale(frame.y, point[1]), scale(frame.z, point[2]))));
