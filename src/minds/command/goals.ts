import { cos, hypot, sin } from "../../core/math/real.ts";
import type { GroundPoint, MovementRequest } from "../../skills/framework/movement.ts";
import type { MemberView } from "./commander.ts";
import type { SensedBody, TeamLevel, TeamSenses } from "./senses.ts";

/**
 * Arrival tolerances, m: how near counts as there for an ordered destination or where an enemy is
 * going, a companion's post, the last place a target was seen.
 */
export const ARRIVAL = Object.freeze({ point: 0.4, post: 0.6, lastSeen: 0.5 });

/** How near the way a person has it face a member standing turns, rad; within twice that it counts as turned. */
export const FACED = Math.PI / 16;

export const distance = (a: GroundPoint, b: GroundPoint): number => hypot(a.x - b.x, a.z - b.z);

/** Of `foes`, the nearest to `at`, the first of equals; null for none. */
export const nearest = (at: GroundPoint, foes: readonly SensedBody[]): SensedBody | null =>
  foes.reduce<SensedBody | null>((best, foe) => !best || distance(foe.at, at) < distance(best.at, at) ? foe : best, null);

/** The point `metres` from `at` on `bearing`, radians from +z toward +x. */
const onBearing = (at: GroundPoint, bearing: number, metres: number): GroundPoint =>
  ({ x: at.x + sin(bearing) * metres, z: at.z + cos(bearing) * metres });

/**
 * How long a foe may lie down before a team passes it over, s: the stand-up target's cap on a
 * rise (`docs/reference/rising.md#the-owners-target`), past which its rise has failed.
 */
const PASS_OVER_DOWN = 30;

/** Only an escaping team can pass over a fallen foe. In a battle every living foe remains a target. */
export function lyingSince(since: Record<string, number>, view: Pick<TeamSenses, "time" | "others">, level: TeamLevel): void {
  if (level.objective === "battle") return;
  for (const other of view.others) {
    if (other.down) since[other.id] ??= view.time;
    else delete since[other.id];
  }
}

/** Whether `foe` is one to fight at `time`: in the fight, and not lying down `PASS_OVER_DOWN` s or longer (`lyingSince`). */
export const worthFighting = (foe: SensedBody, since: Readonly<Record<string, number>>, time: number): boolean =>
  foe.fighting && !(foe.down && time - (since[foe.id] ?? time) >= PASS_OVER_DOWN);

/** How near a foe is upon a member, m: one near enough to be fought where the member stands. */
export const UPON = 2;

/** How far from its post a member goes to fight a foe, m. */
export const GUARDED = 4;

/**
 * The foe of `foes` a member at `at` is to fight where it stands, by id: of those about the `post` it keeps (`GUARDED`), or, where it
 * keeps none, of those upon it, `current`, or else the nearest it sees; null for none.
 */
export function foeUpon(
  level: TeamLevel, at: GroundPoint, post: GroundPoint | null, current: string | null, foes: readonly SensedBody[],
): string | null {
  const upon = foes.filter((foe) => post === null ? level.sees(at, foe.at, UPON)
    : distance(foe.at, post) <= GUARDED && level.sees(at, foe.at, 2 * GUARDED));
  if (upon.some((foe) => foe.id === current)) return current;
  return nearest(at, upon)?.id ?? null;
}

/** Which foe a person who points a member somewhere means it to strike: one within `metres` of it and `turn` radians of the way there. */
const AIMED = Object.freeze({ metres: 3, turn: Math.PI / 4 });

/** The foe of `foes` that a member at `at`, pointed at `aim`, is to strike, by id: the nearest to that way (`AIMED`); null for none. */
export function foeAimed(level: TeamLevel, at: GroundPoint, aim: GroundPoint, foes: readonly SensedBody[]): string | null {
  const way = direction(at, aim);
  let best: string | null = null;
  let most = cos(AIMED.turn);
  for (const foe of foes) {
    const to = direction(at, foe.at);
    const along = to.x * way.x + to.z * way.z;
    if (along < most || !level.sees(at, foe.at, AIMED.metres)) continue;
    best = foe.id;
    most = along;
  }
  return best;
}

/** The room a goal is given beyond a body's footprint, m: about what a club carried at its side reaches out. */
const ROOM = 0.4;

/**
 * `goal`, or where it stands close by a wall, the nearest point within a metre of it with `ROOM`
 * more than `radius` about it that a body of `radius` passes to straight from it: room for what
 * the body carries, which its navigator keeps clear of the walls.
 */
export function roomy(level: TeamLevel, goal: GroundPoint | null, radius: number): GroundPoint | null {
  if (!goal || level.fits(goal, radius + ROOM)) return goal;
  for (const ring of [0.5, 1]) for (let i = 0; i < 8; i++) {
    const at = onBearing(goal, i * Math.PI / 4, ring);
    if (level.fits(at, radius + ROOM) && level.passes(goal, at, radius)) return at;
  }
  return goal;
}

/** The unit step on the ground from `from` toward `to`. */
export const direction = (from: GroundPoint, to: GroundPoint): GroundPoint => {
  const d = Math.max(0.001, distance(from, to));
  return { x: (to.x - from.x) / d, z: (to.z - from.z) / d };
};

/** A follower keeps within the team's trailing distance of its leader. */
export const TRAIL_METRES = 2.5;
export const follow = (focus: string): MovementRequest =>
  ({ kind: "range", focus, near: TRAIL_METRES * .8, far: TRAIL_METRES });

/** Whether `member` stands within `near` of `point`, and its navigator, where it has one, says it has arrived there. */
export function arrived(member: Pick<MemberView, "at" | "navigation">, point: GroundPoint, near: number): boolean {
  if (distance(member.at, point) > near) return false;
  const report = member.navigation;
  return !report || report.status === "arrived" && report.goal?.x === point.x && report.goal.z === point.z;
}
