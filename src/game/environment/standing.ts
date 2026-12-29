import type { SolidSense } from "../../core/bodies/object-senses.ts";
import type { FixedCollider, PhysicsWorld } from "../../core/physics/engine.ts";
import type { Vec3 } from "../../core/quantity.ts";

/** How deep a solid that stands on the floor goes into it, m: half the floor's slab, far past any foot pressed into it. */
const FOOTING = .5;
/** A solid whose lowest point is this near the floor's level, m, stands on it. */
const STANDS = 1e-6;

/**
 * **A level's solid as a fixed collider**: one that stands on the floor (y 0) goes `FOOTING` into it, where no eye and no sense
 * sees it. Ended at the floor's face, it pushes a foot driven under its edge down and the floor pushes it up, and it is held there.
 */
export function addSolid(physics: PhysicsWorld, solid: SolidSense): FixedCollider {
  switch (solid.kind) {
    case "box": {
      const { centre: [x, y, z], size: [width, height, depth], turn } = solid;
      const footing = Math.abs(y - height / 2) < STANDS ? FOOTING : 0;
      return physics.addFixedBox([x, y - footing / 2, z], [width, height + footing, depth], turn);
    }
    case "hull": {
      const sunk = solid.points.filter(([, y]) => Math.abs(y) < STANDS).map(([x, y, z]): Vec3 => [x, y - FOOTING, z]);
      return physics.addFixedShape({ kind: "hull", points: [...solid.points, ...sunk] });
    }
    default: {
      const never: never = solid;
      throw new Error(`unknown solid ${JSON.stringify(never)}`);
    }
  }
}
