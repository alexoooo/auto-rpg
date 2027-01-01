import type RAPIER from "@dimforge/rapier3d-simd-compat";
import { Quaternion, Vector3 } from "../math/vector.ts";
import { turnAboutToRef } from "../math/turn.ts";
import type { ShapesMet, Way } from "./engine.ts";

type Rapier = typeof RAPIER;

/** How many even parts of the way are looked at for the first in which two shapes overlap. */
const PARTS = 8;
/** How many times the part they first overlap in is halved. */
const HALVINGS = 6;
/** How near two shapes are looked for where nothing overlaps yet, m: farther than any goes in a part of a step. */
const NEAR = .1;

/** A body on its way: its colliders as Rapier's own shapes, made once and freed by hand, set where each is `time` s on. */
class Moving {
  private readonly way: Way;
  private readonly speed: number;
  private readonly turn = new Quaternion();
  private readonly place = new Vector3();
  readonly carried;

  constructor(R: Rapier, way: Way, colliders: readonly RAPIER.Collider[]) {
    this.way = way;
    this.speed = way.spin.length();
    this.carried = colliders.map((collider) => {
      const p = collider.translationWrtParent()!;
      const q = collider.rotationWrtParent()!;
      return {
        shape: collider.shape.intoRaw(), on: new Vector3(p.x, p.y, p.z), turned: new Quaternion(q.x, q.y, q.z, q.w),
        at: R.VectorOps.intoRaw(p), turn: R.RotationOps.intoRaw(q),
      };
    });
  }

  /** Sets each collider where it is at `time`. */
  go(R: Rapier, time: number): void {
    const { position, rotation, centre, velocity, spin } = this.way;
    if (this.speed > 0) turnAboutToRef(spin, this.speed * time, this.turn);
    else this.turn.set(0, 0, 0, 1);
    // The body turns about its centre of mass, which goes straight.
    position.subtract(centre).applyRotationQuaternionToRef(this.turn, this.place)
      .addInPlace(centre).addInPlace(velocity.scale(time));
    const turned = this.turn.multiply(rotation);
    for (const one of this.carried) {
      const { x, y, z } = one.on.applyRotationQuaternionToRef(turned, new Vector3()).addInPlace(this.place);
      one.at.x = x;
      one.at.y = y;
      one.at.z = z;
      one.turn.free();
      one.turn = R.RotationOps.intoRaw(turned.multiply(one.turned));
    }
  }

  free(): void {
    for (const { shape, at, turn } of this.carried) {
      shape.free();
      at.free();
      turn.free();
    }
  }
}

/**
 * **Which shapes of two moving bodies meet first** (`PhysicsWorld.firstMet`): the first of the way's even parts at whose end they
 * overlap, halved until it is short, and the two shapes nearest where they do not overlap yet.
 */
export function firstMetOf(
  R: Rapier,
  ways: readonly [Way, Way],
  colliders: readonly [readonly RAPIER.Collider[], readonly RAPIER.Collider[]],
  from: number,
  to: number,
): ShapesMet | null {
  const a = new Moving(R, ways[0], colliders[0]);
  const b = new Moving(R, ways[1], colliders[1]);
  const goTo = (time: number): void => {
    a.go(R, time);
    b.go(R, time);
  };
  const overlapAt = (time: number): boolean => {
    goTo(time);
    return a.carried.some((mine) => b.carried.some((theirs) =>
      mine.shape.intersectsShape(mine.at, mine.turn, theirs.shape, theirs.at, theirs.turn)));
  };
  try {
    if (overlapAt(from)) return null;
    const part = (to - from) / PARTS;
    let k = 1;
    while (k <= PARTS && !overlapAt(from + k * part)) k++;
    if (k > PARTS) return null;
    let apart = from + (k - 1) * part;
    let over = from + k * part;
    for (let i = 0; i < HALVINGS; i++) {
      const middle = (apart + over) / 2;
      if (overlapAt(middle)) over = middle;
      else apart = middle;
    }
    goTo(apart);
    let met: ShapesMet | null = null;
    let least = Infinity;
    a.carried.forEach((mine, i) => b.carried.forEach((theirs, j) => {
      const contact = mine.shape.contactShape(mine.at, mine.turn, theirs.shape, theirs.at, theirs.turn, NEAR);
      if (!contact) return;
      const { distance, normal1: { x, y, z } } = R.ShapeContact.fromBuffer(contact);
      if (!(distance < least)) return;
      least = distance;
      met = { mine: i, theirs: j, normal: [x, y, z] };
    }));
    return met;
  } finally {
    a.free();
    b.free();
  }
}
