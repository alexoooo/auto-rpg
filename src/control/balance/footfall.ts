/**
 * **Where a step's foot falls among what lies about the body** (`GoalOf.lying`): one rule for every step balance takes, whoever
 * asked it. The step piece plans its steps as if the ground were bare (`takeStep`); this moves the landing and the lift of the
 * one under way, and `SwingOf.planned` keeps what the piece planned, which it goes on from.
 */
import type { SwingGoal } from "./goal.ts";
import { footClearanceOf, type Colliders, type FootClearance, type SolidBox, type WorldShape } from "../../core/bodies/obstacle.ts";
import { cos, exp, hypot, sin } from "../../core/math/real.ts";
import type { Vector3 } from "../../core/math/vector.ts";
import type { Vec3 } from "../../core/quantity.ts";
import { bearingOf, landingHeading, pivotWithin } from "../support.ts";
import { swingWaySeconds } from "../swing-leg.ts";
import { LIFT_PEAK, SWING_PEAK, sinceLifted, swingPathToRef, swingWayToRef, wholeSeconds } from "../swing-path.ts";
import { gravityOf, recovering, type BalanceBody, type BalanceState, type BalanceWork, type Shifting, type Swinging } from "./state.ts";
import {
  aboutBearer, catchTuning, centreAtLanding, hipHeight, landingLeanOf, named, otherFoot, pendulumRate, reachableStep,
} from "./step.ts";
import { bowPast } from "./swing.ts";
import { PIVOT_FLOOR } from "./carry.ts";

/** What the rule is handed: balance's body, its memory of the step and the reading, and the step pattern asked. */
type Footed = BalanceBody & {
  readonly state: Pick<BalanceState, "step" | "reading">;
  readonly work: Pick<BalanceWork, "stepTuning">;
};

/**
 * How finely the rule looks, numeric settings: places `ring` m apart outward from the landing planned, at `bearings` about it; a
 * swing's way read in `path` stretches; and its lift, and how near a thing the foot stands, found to `fine` m.
 */
const LOOK = Object.freeze({ ring: 0.02, bearings: 16, path: 12, fine: 0.01 });

/** Where along the sole it is read, in half-lengths less its half-width: its heel, middle and toes, each as wide as the sole. */
const SOLE = Object.freeze([-1, 0, 1]);

/**
 * **The step under way, given back to the step piece as it planned it** (`SwingOf.planned`). Returns its swing as it was: where
 * its foot was sent, or null standing.
 */
export function asPlanned({ step }: Footed["state"]): SwingGoal | null {
  const { underway } = step;
  const { swing } = underway;
  if (swing?.planned) underway.swing = swing.planned;
  return swing;
}

/** The colliders of `lying` within `reach` m of `at` across each axis of the ground. */
function collidersNear(lying: readonly Colliders[], at: Vector3, reach: number): Colliders {
  const shapes: WorldShape[] = [];
  const bounds: SolidBox[] = [];
  for (const body of lying) {
    for (let i = 0; i < body.shapes.length; i++) {
      const box = body.bounds[i]!;
      if (Math.abs(box.centre[0] - at.x) > box.size[0] / 2 + reach || Math.abs(box.centre[2] - at.z) > box.size[2] / 2 + reach) continue;
      shapes.push(body.shapes[i]!);
      bounds.push(box);
    }
  }
  return { shapes, bounds };
}

/**
 * **The swing of the step `underway`, its foot kept off what lies there** (`lying`), facing `heading`: the swing planned where
 * its sole is clear at its landing and on its way. `held` is where the step's foot was last sent, null as the step begins.
 *
 * The landing is the one planned where the sole is clear of every collider by the swing's clearance; else the one the foot was
 * last sent to, while that is clear; else the nearest clear place the leg reaches as the foot lands (`reachableStep`), off the
 * bearing sole and no further across it than planned (`aboutBearer`), which the hip can swing the foot to in the time there is
 * (`swingWaySeconds`), and which leaves the body where the step after still catches it. With none it is the one planned: staying
 * up comes before a clean footing. A walk's capture point goes with its landing (`SwingGoal.capture`), as far as the bearing
 * ankle brings it.
 *
 * The lift is the least, from the one planned, that takes the sole over what its way there crosses, up to its shank's length and
 * to what the leg raises in the step's time (`LIFT_PEAK`). It is chosen until the foot leaves the ground and kept after. The
 * way passes a collider by the swing's clearance, or as near as the foot stands to it where it lifts. A place no lift takes the
 * foot to comes after every one some lift does, so a foot that cannot step over a thing lands short of it; with none better it
 * is taken all the same, its lift as planned: a sole brushing a thing on its way lands clear of it.
 */
export function footfall(
  s: Footed, underway: Shifting | Swinging, lying: readonly Colliders[], heading: number, held: SwingGoal | null,
): SwingGoal {
  const { swing } = underway;
  const { reading, step } = s.state;
  const foot = named(s.feet, swing.foot);
  const bearer = otherFoot(s.feet, swing.foot);
  const b = bearer.middle;
  const long = foot.lengths[0] + foot.lengths[1];
  // Twice the leg from the bearing sole, further than a step lands.
  const near = collidersNear(lying, b, 2 * long);
  const moved = held !== null && held.planned !== undefined;
  if (near.shapes.length === 0 && !moved) return swing;
  const { stepTuning } = s.work;
  const tuning = recovering(underway) ? catchTuning(stepTuning, s.tuning.recovery) : stepTuning;
  const { clearance } = tuning;
  const { bow, path, along, accel, progress } = s.scratch;
  const [wantX, wantZ] = swing.to;
  const facing = landingHeading(bearer, step.facing ?? heading);
  const half = foot.width / 2;
  const toe = Math.max(foot.reach - half, 0);
  const soleX = toe * sin(facing);
  const soleZ = toe * cos(facing);
  const sweeps = (clear: FootClearance, from: Vec3, to: Vec3, radius: number): boolean => SOLE.every((k) =>
    clear([from[0] + k * soleX, from[1], from[2] + k * soleZ], [to[0] + k * soleX, to[1], to[2] + k * soleZ], radius));
  const floor = foot.memory.ground;
  const free = half + clearance;
  const clear = footClearanceOf(near);
  const stands = (x: number, z: number): boolean => {
    const at: Vec3 = [x, floor + half, z];
    return sweeps(clear, at, at, free);
  };
  const lifted = underway.phase === "swing" && underway.lifted;
  const from = lifted ? foot.memory.left : foot.middle;
  const since = lifted ? underway.time : 0;
  // How near each collider the foot may pass: by the clearance, or as near as it stands to it where it lifts.
  const start: Vec3 = [from.x, from.y + half, from.z];
  const passed = near.shapes.map((shape, i) => {
    const one = footClearanceOf({ shapes: [shape], bounds: [near.bounds[i]!] });
    if (sweeps(one, start, start, free)) return { clear: one, radius: free };
    let low = 0;
    let high = free;
    while (high - low > LOOK.fine) {
      const radius = (low + high) / 2;
      if (sweeps(one, start, start, radius)) low = radius; else high = radius;
    }
    return { clear: one, radius: low };
  });
  const left = Math.max(swing.seconds - since, 0);
  // How far the hip can swing the foot in the time left, m (`swingWaySeconds`, whose time goes as the way's root).
  const share = left / swingWaySeconds(foot.leg, 1, tuning.effort);
  const swings = share * share;
  const sentX = lifted && held ? held.to[0] : from.x;
  const sentZ = lifted && held ? held.to[1] : from.z;
  const inTime = (x: number, z: number): boolean => hypot(x - sentX, z - sentZ) <= swings;
  // The body's centre as the foot lands: midway to it before the weight has shifted, as a walk's first step has it.
  const place = reading.place;
  const w = pendulumRate(gravityOf(s), reading.centre.y - b.y);
  const [cx, cz] = underway.phase === "shift" ? [(wantX - b.x) / 2, (wantZ - b.z) / 2]
    : centreAtLanding(b, reading.centre, reading.velocity, w, place.x, place.z, 0, place.x, place.z, left);
  const rx = cos(facing);
  const rz = -sin(facing);
  const sign = foot.side === "right" ? 1 : -1;
  const hip = hipHeight(s);
  // The body's capture point as the foot lifts, or now, which its fall about the bearing sole then runs out for the time left.
  // The balance chooses the point it falls about to bring it where the step wants it, within what that ankle holds
  // (`planAcross`): for a walk's step as far from the landing as planned, else midway between the soles.
  const { capture } = swing;
  const [xi, zi] = underway.phase === "shift" ? swing.handover ?? [b.x, b.z]
    : [reading.centre.x + reading.velocity.x / w, reading.centre.z + reading.velocity.z / w];
  const grow = exp(w * Math.max(left, PIVOT_FLOOR));
  const bearing = [bearingOf(bearer)];
  // How far the capture point is, a foot landed at (`x`, `z`), from what then holds the body: that foot alone where a walk goes
  // on from it, else the line between the soles.
  const off = (x: number, z: number): number => {
    const tx = capture ? capture[0] + x - wantX : (b.x + x) / 2;
    const tz = capture ? capture[1] + z - wantZ : (b.z + z) / 2;
    const [px, pz] = pivotWithin(bearing, xi, zi, (tx - xi * grow) / (1 - grow), (tz - zi * grow) / (1 - grow), 0);
    const ex = px + (xi - px) * grow;
    const ez = pz + (zi - pz) * grow;
    if (capture) return hypot(ex - x, ez - z);
    const lx = x - b.x;
    const lz = z - b.z;
    const share = Math.min(1, Math.max(0, ((ex - b.x) * lx + (ez - b.z) * lz) / Math.max(lx * lx + lz * lz, Number.EPSILON)));
    return hypot(ex - b.x - share * lx, ez - b.z - share * lz);
  };
  // The most of it the step after still catches.
  const catches = Math.max(off(wantX, wantZ), stepTuning.longest * long * exp(-w * stepTuning.seconds));
  const planned = aboutBearer(bearer, foot, wantX, wantZ, clearance);
  const across = Math.min(planned.out, planned.across);
  const reaches = (x: number, z: number): boolean => {
    const about = aboutBearer(bearer, foot, x, z, clearance);
    return about.clear && about.out >= across && inTime(x, z) && reachableStep({
      foot, dx: x - b.x, dz: z - b.z, cx, cz, rx, rz, sign, tuning, hip: hip - tuning.crouch, bend: null, reserve: 1, bends: true,
    })[2] && off(x, z) <= catches;
  };
  // Whether the sole, lifted `lift`, is clear on what is left of its way to (`x`, `z`), as `swingFoot` carries it.
  const T = wholeSeconds(swing);
  const passes = (x: number, z: number, lift: number): boolean => {
    const to = [x, z] as const;
    bowPast(foot, bearer, from, to, clearance, facing, bow);
    let was: Vec3 | null = null;
    for (let k = 0; k <= LOOK.path; k++) {
      const time = since + left * k / LOOK.path;
      const { x: u } = swingWayToRef(swing, time, progress);
      swingPathToRef(from, to, lift, bow, Math.min(1, sinceLifted(swing, time) / T), T, u, 0, 0, path, along, accel, progress);
      const at: Vec3 = [path.x, path.y + u * (floor - from.y) + half, path.z];
      const before = was;
      if (before && !passed.every((one) => sweeps(one.clear, before, at, one.radius))) return false;
      was = at;
    }
    return true;
  };
  // The most the foot is lifted: as far as a swing of the leg goes in the time (`swings`), up to its shank's length.
  const highest = lifted ? (held ?? swing).lift : Math.max(swing.lift, Math.min(foot.lengths[1], swings * SWING_PEAK / LIFT_PEAK));
  /** The least lift that takes the sole to (`x`, `z`), or null: none does. */
  const liftTo = (x: number, z: number): number | null => {
    if (lifted) return passes(x, z, highest) ? highest : null;
    if (passes(x, z, swing.lift)) return swing.lift;
    let high = highest;
    if (!passes(x, z, high)) return null;
    let low = swing.lift;
    while (high - low > LOOK.fine) {
      const lift = (low + high) / 2;
      if (passes(x, z, lift)) high = lift; else low = lift;
    }
    return high;
  };
  const sent = (x: number, z: number, lift: number): SwingGoal => {
    if (x === wantX && z === wantZ && lift === swing.lift) return swing;
    const to = [x, z] as const;
    if (swing.capture === undefined) return { ...swing, to, lift, planned: swing };
    const capture = [swing.capture[0] + x - wantX, swing.capture[1] + z - wantZ] as const;
    return { ...swing, to, lift, planned: swing, capture, lean: landingLeanOf(foot, x - b.x, z - b.z, cx, cz, rx, rz, sign, hip) };
  };
  // A foot already sent elsewhere goes back to the landing planned only if there is time for it.
  const comes = !lifted || !moved || inTime(wantX, wantZ);
  // The nearest clear place no lift takes the foot to.
  let nearest: readonly [number, number] | null = null;
  if (comes && stands(wantX, wantZ)) {
    // A foot in the air, sent where it was planned to land, had its way there read as it left the ground.
    const lift = lifted && !moved ? highest : liftTo(wantX, wantZ);
    if (lift !== null) return sent(wantX, wantZ, lift);
    nearest = [wantX, wantZ];
  }
  if (moved && stands(held.to[0], held.to[1])) {
    return sent(held.to[0], held.to[1], lifted ? highest : liftTo(held.to[0], held.to[1]) ?? held.lift);
  }
  const furthest = hypot(wantX - b.x, wantZ - b.z) + 2 * long;
  let reached = false;
  for (let r = LOOK.ring; r <= furthest; r += LOOK.ring) {
    let any = false;
    for (let k = 0; k < LOOK.bearings; k++) {
      const bearing = 2 * Math.PI * k / LOOK.bearings;
      const x = wantX + r * sin(bearing);
      const z = wantZ + r * cos(bearing);
      if (!reaches(x, z)) continue;
      any = true;
      if (!stands(x, z)) continue;
      const lift = liftTo(x, z);
      if (lift !== null) return sent(x, z, lift);
      nearest ??= [x, z];
    }
    // The places a leg reaches are all in one piece: past the last ring that meets it, there are no more.
    if (reached && !any) break;
    reached = any;
  }
  if (nearest) return sent(nearest[0], nearest[1], lifted ? highest : swing.lift);
  return comes || !held ? swing : sent(held.to[0], held.to[1], highest);
}
