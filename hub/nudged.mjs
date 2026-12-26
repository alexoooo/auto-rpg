/** **A null's nudge** (`NUDGE`, `drills.mjs`), given to a kept moment's fighter as it is played again. */
import { centreOfToRef } from "../src/core/bodies/read-motion.ts";
import { Vector3 } from "../src/core/math/vector.ts";

/** Give `built`'s every part `speed` m/s across the floor at `angle` (rad): an impulse through each part's centre, its mass times that. */
export function nudged(built, { speed, angle }) {
  const at = new Vector3(), impulse = new Vector3();
  for (const part of built.segments.values()) {
    const m = part.rigid.mass * speed;
    part.body.applyImpulse(impulse.set(m * Math.cos(angle), 0, m * Math.sin(angle)), centreOfToRef(part, at));
  }
}
