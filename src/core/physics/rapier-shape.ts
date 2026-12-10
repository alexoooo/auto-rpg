import type RAPIER from "@dimforge/rapier3d-simd-compat";
import { Quaternion, Vector3 } from "../math/vector.ts";
import type { ColliderShape } from "./engine.ts";

type Rapier = typeof RAPIER;

/**
 * How far apart, m, two shapes' bounding spheres stand beyond their radii for an overlap test of
 * them to be skipped as one that cannot meet: a margin over the single precision Rapier holds a
 * shape in. A numeric setting.
 */
const SHAPE_TEST_MARGIN = 0.01;

/**
 * The new shape as the engine tests it, where it would stand: Rapier's own objects, which are
 * freed by hand after the last test. Their types are Rapier's and are read from what makes them.
 */
class TestedShape {
  readonly shape;
  readonly at;
  readonly turn;

  constructor(R: Rapier, shape: RAPIER.Shape, at: Vector3, turn: Quaternion) {
    this.shape = shape.intoRaw();
    this.at = R.VectorOps.intoRaw(at);
    this.turn = R.RotationOps.intoRaw(turn);
  }

  free(): void {
    this.shape.free();
    this.at.free();
    this.turn.free();
  }
}

/**
 * **Whether a body's collider can take another shape where it is** (`SegmentBody.canChangeShape`):
 * a hand closing to a fist must not close into what it touches. One a world, since it keeps what
 * it has made of each shape asked.
 */
export class ShapeChanges {
  private readonly R: Rapier;
  /** The collider a contract's shape makes (`createRapierPhysics`'s). */
  private readonly colliderOf: (shape: ColliderShape) => RAPIER.ColliderDesc;
  /** Each shape a body's collider has been asked whether it can take, made once. */
  private readonly asked = new WeakMap<ColliderShape, RAPIER.ColliderDesc>();
  /** Each Rapier shape's bounding radius about its own origin, m, found once; null for a kind not bounded here. */
  private readonly bounds = new WeakMap<RAPIER.Shape, number | null>();

  constructor(R: Rapier, colliderOf: (shape: ColliderShape) => RAPIER.ColliderDesc) {
    this.R = R;
    this.colliderOf = colliderOf;
  }

  /**
   * Whether `shape`, placed on `rigid` as its collider would be, overlaps no collider of `raw`
   * but those `passes` names: the body's own, a sensor, a pair kept from colliding.
   */
  clear(raw: RAPIER.World, rigid: RAPIER.RigidBody, shape: ColliderShape, passes: (other: RAPIER.Collider) => boolean): boolean {
    const { R } = this;
    let desc = this.asked.get(shape);
    if (!desc) {
      desc = this.colliderOf(shape);
      this.asked.set(shape, desc);
    }
    const position = new Vector3(desc.translation.x, desc.translation.y, desc.translation.z);
    const rotation = new Quaternion(desc.rotation.x, desc.rotation.y, desc.rotation.z, desc.rotation.w);
    const currentTurn = rigid.rotation();
    const turn = new Quaternion(currentTurn.x, currentTurn.y, currentTurn.z, currentTurn.w);
    position.applyRotationQuaternionToRef(turn, position);
    const origin = rigid.translation();
    position.addInPlaceFromFloats(origin.x, origin.y, origin.z);
    turn.multiplyToRef(rotation, rotation);
    const reach = this.boundOf(desc.shape);
    const tried = desc.shape;
    let clear = true;
    // The new shape as the engine tests it, made at the first test and let go after the last: made, a hull is its whole hull.
    let tested: TestedShape | null = null;
    try {
      raw.colliders.forEach((other) => {
        if (!clear || passes(other)) return;
        // Shapes whose bounding spheres stand apart cannot meet, so only those near are tested.
        const theirs = this.boundOf(other.shape);
        if (reach !== null && theirs !== null) {
          const at = other.translation();
          const dx = at.x - position.x;
          const dy = at.y - position.y;
          const dz = at.z - position.z;
          const apart = reach + theirs + SHAPE_TEST_MARGIN;
          if (dx * dx + dy * dy + dz * dz > apart * apart) return;
        }
        tested ??= new TestedShape(R, tried, position, rotation);
        if (raw.colliders.raw.coIntersectsShape(other.handle, tested.shape, tested.at, tested.turn)) clear = false;
      });
    } finally {
      freeTested(tested);
    }
    return clear;
  }

  /** `shape`'s bounding radius about its own origin, m; null for a kind not bounded here. */
  private boundOf(shape: RAPIER.Shape): number | null {
    const known = this.bounds.get(shape);
    if (known !== undefined) return known;
    const radius = this.radiusOf(shape);
    this.bounds.set(shape, radius);
    return radius;
  }

  private radiusOf(shape: RAPIER.Shape): number | null {
    const { ShapeType } = this.R;
    switch (shape.type) {
      case ShapeType.Ball: return (shape as RAPIER.Ball).radius;
      case ShapeType.Capsule: {
        const capsule = shape as RAPIER.Capsule;
        return capsule.halfHeight + capsule.radius;
      }
      case ShapeType.Cuboid: {
        const h = (shape as RAPIER.Cuboid).halfExtents;
        return Math.sqrt(h.x * h.x + h.y * h.y + h.z * h.z);
      }
      case ShapeType.ConvexPolyhedron: {
        const v = (shape as RAPIER.ConvexPolyhedron).vertices;
        let most = 0;
        for (let i = 0; i + 2 < v.length; i += 3) most = Math.max(most, v[i]! * v[i]! + v[i + 1]! * v[i + 1]! + v[i + 2]! * v[i + 2]!);
        return Math.sqrt(most);
      }
      default: return null;
    }
  }
}

/** Frees a shape tested, where one was made. It is a function because the compiler does not follow an assignment made in a callback. */
function freeTested(tested: TestedShape | null): void {
  tested?.free();
}
