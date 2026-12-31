import type { Spot, SpotFinder } from "../framework/menu.ts";
import type { BodyView } from "../../control/body.ts";
import { atan2, cos, hypot, sin } from "../../core/math/real.ts";
import { wrap } from "../../core/math/turn.ts";
import type { Window } from "../framework/action.ts";
import type { Vec3 } from "../../core/quantity.ts";
import { groundRoute, ROUNDS, type GroundWay, type RoundName, type WayRules } from "../perception/downed/route.ts";
import { placeMovement, stands, SWAY, type GroundPoint, type MovementRequest } from "../framework/movement.ts";
import { liesInTheWay, type BodySense } from "../../core/bodies/senses.ts";
import type { Clearance } from "../framework/navigation.ts";
import { struckBy, swungFrom } from "../perception/sweep.ts";
import { lyingAxis } from "../perception/targets.ts";
import { ownShapesOf, sensedNearest, stepObstacle } from "../locomotion/shared/navigation/sensed-bounds.ts";
import { CROWD } from "../locomotion/shared/navigation/crowd.ts";
import { WAYPOINT } from "../locomotion/shared/travel.ts";
import { hold, stillHeld, unheld, type Drift, type Held } from "../../control/held.ts";

/** Braking begins one second before the centre would enter its window. */
const RESPONSE = 1;

/**
 * **The pace of a walk to a spot**, m/s: `ceiling`, braking to arrive as it closes the `distance`
 * left, m, in `RESPONSE`, where the place it walks to moves along the way there at `drift` m/s (a
 * foe coming on, less than 0), so that the two closing on each other close it in that time; none
 * where the place comes on that fast itself. What the legs go on once asked to slow is the speed
 * rule's to count (`travelSpeed`, `GaitStop.lag`).
 */
export const approachPace = (ceiling: number, distance: number, drift = 0): number =>
  Math.max(0, Math.min(ceiling, distance / RESPONSE + drift));

/**
 * A walk into a window on a body lying (`Window.on`): how far each foot's middle keeps from that
 * body's colliders, m, past its sole's reach from its middle (a Warrior's sole is 0.26 m long), so
 * no foot stands on a limb, how far at a place it walks to already, or where no place leaves more, its sole's reach alone
 * (`heldRadius`), up to how high over the ground, m (a shin to the knee,
 * read at its foot, middle and top), how many bearings about the window's target it tries for a
 * place where both feet are clear of them, and, where none is in the window's middle, how far back
 * from it a place is tried at a time and at most, m (a lying body is about 1.8 m long); what a turn
 * of the body's facing to a place's, or, where counted, off the way it walks, costs beside the walk there, m a radian, how far ahead of
 * the body's motion the walk is reckoned from, s, so a place the body has turned or set off toward
 * stays its choice, and how long after finding none it looks for a place again, s.
 */
const LYING = Object.freeze({
  footRadius: .18,
  heldRadius: .13,
  column: .5,
  bearings: 16,
  back: .1,
  farthest: 1,
  turn: .25,
  lead: .5,
  rethink: 1,
});

/** The most speed over the ground a standing body has once a walk's sway has died out, m/s. */
export const SETTLED = .06;

/** How long a body stays that slow before it counts as settled, s: a centre of mass slows that long before the feet stop stepping. */
const STILL_FOR = .25;

/** `window` widened by `by` m along and across. */
export function widened(window: Window, by: number): Window {
  return { ...window, along: [window.along[0] - by, window.along[1] + by], across: [window.across[0] - by, window.across[1] + by] };
}

/**
 * **A walk into a window as it ends**: since when its body has been at most `SETTLED` fast (null
 * while it moves faster), and whether it has arrived (`arrivedIn`); plain data in its walker's state.
 */
interface WindowArrival {
  still: number | null;
  arrived: boolean
}

/** A walk into a window that has not arrived. */
export const windowArrival = (): WindowArrival => ({ still: null, arrived: false });

/**
 * **Whether a body `speed` m/s over the ground at `time` s has stayed at most `SETTLED` fast for
 * `STILL_FOR` s**, as `arrival` keeps it: read once a step.
 */
export function settledAt(arrival: WindowArrival, speed: number, time: number): boolean {
  arrival.still = speed > SETTLED ? null : arrival.still ?? time;
  return arrival.still !== null && time - arrival.still >= STILL_FOR;
}

/**
 * **Whether a body at (`x`, `z`) facing `heading`, walking into `window`, has arrived**, as
 * `arrival` keeps it: come within `near` of its place, `distance` m off (`stands`), it stays
 * arrived while it sways no further than `SWAY` out of the window, until it stands `settled`
 * outside the window itself, when it walks again. A body stopped at the window's edge is admitted
 * where the action reaches least, and one walked again for each centimetre it sways steps on and
 * never settles.
 */
export function arrivedIn(
  arrival: WindowArrival,
  window: Window,
  x: number,
  z: number,
  heading: number,
  distance: number,
  settled: boolean,
  near: number,
): boolean {
  arrival.arrived = arrival.arrived
    ? windowHolds(widened(window, SWAY), x, z, heading) && !(settled && !windowHolds(window, x, z, heading))
    : stands(distance, near, false);
  return arrival.arrived;
}

/**
 * **Which of `window`'s terms a body misses**, the first of them: its target nearer ahead than the
 * window's band (`near`) or further (`far`), off its band across (`aside`), the body not facing it
 * (`facing`), or moving faster over the ground than its pace (`fast`).
 */
export type WindowMiss = "near" | "far" | "aside" | "facing" | "fast";

/** **The first of `window`'s terms `view`'s body, facing `heading`, misses** (`WindowMiss`), or null where it stands within it. */
export function windowMiss(view: BodyView, window: Window, heading: number): WindowMiss | null {
  return placeMiss(window, view.legs.centre.x, view.legs.centre.z, heading)
    ?? (hypot(view.legs.velocity.x, view.legs.velocity.z) <= window.speed ? null : "fast");
}

/**
 * **Whether a body still at (`x`, `z`) on the ground, facing `heading`, stands within `window`**:
 * its target ahead and aside within its bands, and within its facing.
 */
export function windowHolds(window: Window, x: number, z: number, heading: number): boolean {
  return placeMiss(window, x, z, heading) === null;
}

/**
 * The first of `window`'s terms of place a body still at (`x`, `z`), facing `heading`, misses
 * (`WindowMiss`), or null. It faces the target as its window's middle does (`straightSpot`): the
 * target's bearing from it within `facing` of the middle's, a squared strike's shoulder's line.
 */
function placeMiss(window: Window, x: number, z: number, heading: number): Exclude<WindowMiss, "fast"> | null {
  const dx = window.at[0] - x;
  const dz = window.at[2] - z;
  const along = dx * sin(heading) + dz * cos(heading);
  const across = dx * cos(heading) - dz * sin(heading);
  const middle = atan2((window.across[0] + window.across[1]) / 2, (window.along[0] + window.along[1]) / 2);
  if (along < window.along[0]) return "near";
  if (along > window.along[1]) return "far";
  if (across < window.across[0] || across > window.across[1]) return "aside";
  return Math.abs(wrap(atan2(across, along) - middle)) > window.facing ? "facing" : null;
}

/**
 * **How far a body still at (`x`, `z`) on the ground, facing `heading`, stands out of `window`**, m: 0 within it (`windowHolds`),
 * else how far its target is past the nearer edge ahead and across, or the way round to its facing where that is further.
 */
export function outOfWindow(window: Window, x: number, z: number, heading: number): number {
  const dx = window.at[0] - x;
  const dz = window.at[2] - z;
  const along = dx * sin(heading) + dz * cos(heading);
  const across = dx * cos(heading) - dz * sin(heading);
  const past = ([least, most]: readonly [number, number], at: number) => Math.max(least - at, at - most, 0);
  const middle = atan2((window.across[0] + window.across[1]) / 2, (window.along[0] + window.along[1]) / 2);
  const turned = Math.abs(wrap(atan2(across, along) - middle)) - window.facing;
  return hypot(past(window.along, along), Math.max(past(window.across, across), turned * hypot(dx, dz)));
}

/**
 * **Where in `window` a body at (`x`, `z`) on the ground, facing `heading`, stands**: its target's
 * offset from the window's middle, ahead along `heading` and across to its right, m, as
 * `windowHolds` reads the two (0, 0 at the middle).
 */
export function placeInWindow(window: Window, x: number, z: number, heading: number): [number, number] {
  const dx = window.at[0] - x;
  const dz = window.at[2] - z;
  return [
    dx * sin(heading) + dz * cos(heading) - (window.along[0] + window.along[1]) / 2,
    dx * cos(heading) - dz * sin(heading) - (window.across[0] + window.across[1]) / 2,
  ];
}

/** **How high `window`'s target is over `view`'s lower sole**, m: what a profile reads a strike's start at (`Start.height`). */
export function windowHeight(window: Window, view: Pick<BodyView, "legs">): number {
  let sole = Infinity;
  for (const end of Object.values(view.legs.ends)) sole = Math.min(sole, end.middle.y);
  return window.at[1] - sole;
}

/**
 * **Where a body at `from` stands with `window`'s middle on it**, walking straight: the ground point,
 * the way it faces there, rad, and how near it stands in the window (`windowNear`). What a body
 * tells of its window, a leader can walk it to.
 */
export function straightSpot(window: Window, from: GroundPoint): Spot {
  const along = (window.along[0] + window.along[1]) / 2;
  const across = (window.across[0] + window.across[1]) / 2;
  const face = atan2(window.at[0] - from.x, window.at[2] - from.z) - atan2(across, along);
  return {
    x: window.at[0] - along * sin(face) - across * cos(face),
    z: window.at[2] - along * cos(face) + across * sin(face),
    face,
    near: windowNear(window),
  };
}


/**
 * **Whether a body at (`x`, `z`) facing `heading` stands at `spot`** (`Spot`): within its `near`,
 * facing within its `facing` where it names one.
 */
export function atSpot(spot: Spot, x: number, z: number, heading: number): boolean {
  return hypot(spot.x - x, spot.z - z) <= spot.near && (spot.facing === undefined || Math.abs(wrap(spot.face - heading)) <= spot.facing);
}

type Offset = { readonly x: number; readonly z: number; readonly face: number };

/**
 * How near a walk into `window` stands to the window's middle, m (`Spot.near`): half the window's
 * depth or width, whichever is less, so a body come that near is in the window.
 */
export const windowNear = (window: Window): number => Math.min(window.along[1] - window.along[0], window.across[1] - window.across[0]) / 2;

/** The ground offset from the body's centre to where it stands facing `face` with `window`'s middle on it: x, z and the facing, rad. */
function offsetAt(view: BodyView, window: Window, face: number): Offset {
  const dx = window.at[0] - view.legs.centre.x;
  const dz = window.at[2] - view.legs.centre.z;
  const along = (window.along[0] + window.along[1]) / 2;
  const across = (window.across[0] + window.across[1]) / 2;
  return { x: dx - along * sin(face) - across * cos(face), z: dz - along * cos(face) + across * sin(face), face };
}

/** The ground offset from the body's centre to `window`'s middle, as a walk into it straight faces (`offsetAt`). */
function windowOffset(view: BodyView, window: Window): Offset {
  const dx = window.at[0] - view.legs.centre.x;
  const dz = window.at[2] - view.legs.centre.z;
  const along = (window.along[0] + window.along[1]) / 2;
  const across = (window.across[0] + window.across[1]) / 2;
  return offsetAt(view, window, atan2(dx, dz) - atan2(across, along));
}

/**
 * Where a walk into `window` stands where what its target is on stands too: straight (`windowOffset`), or, where the body has no
 * room there (`Clearance.room`), at the place it has room at that is turned about the target least, of `LYING.bearings`; null with none.
 */
function aboutStanding(view: BodyView, window: Window, clearance: Clearance): Offset | null {
  const straight = windowOffset(view, window);
  const { centre } = view.legs;
  const room = clearance.room(view, null);
  for (let k = 0; k < LYING.bearings; k++) {
    const turn = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2 * Math.PI / LYING.bearings;
    const at = k === 0 ? straight : offsetAt(view, window, straight.face + turn);
    if (room(centre.x + at.x, centre.z + at.z)) return at;
  }
  return null;
}

/** The body `window`'s target is on (`Window.on`), where it lies; null where it names none or that body stands. */
function lyingUnder(view: BodyView, window: Window): BodySense | null {
  if (window.on === undefined) return null;
  return view.senses.others.find((other) => other.id === window.on && other.down) ?? null;
}

/** The bodies `view` senses lying or out of the fight, and in the way. */
const lyingBodies = (view: BodyView): readonly BodySense[] => view.senses.others.filter(liesInTheWay);

/** The body lying or out of the fight nearest `window`'s target, but the one that target is on; null with none. */
function lyingNear(view: BodyView, window: Window): BodySense | null {
  let nearest: BodySense | null = null;
  let least = Infinity;
  for (const other of lyingBodies(view)) {
    if (other.id === window.on) continue;
    const off = hypot(other.centre.x - window.at[0], other.centre.z - window.at[2]);
    if (off < least) {
      nearest = other;
      least = off;
    }
  }
  return nearest;
}

/** `window` about each part of the body `foe`, the heaviest first, at its target's height. */
const aimsOn = (foe: BodySense, window: Window): readonly Window[] => foe.spec.segments
  .filter((segment) => foe.segments.has(segment.name))
  .sort((a, b) => b.mass.value - a.mass.value)
  .map((segment) => {
    const { x, z } = foe.segments.get(segment.name)!.centre;
    return { ...window, at: [x, window.at[1], z] };
  });

/**
 * A place beside a body lying: its offset from the body's centre, the way there round that body (`groundRoute`), that body, and how
 * far each foot's middle keeps there, and on the way, from every body lying, m (`gap`).
 */
type Beside = { readonly offset: Offset; readonly route: readonly Vec3[]; readonly by: string; readonly gap: number };

/**
 * **A place beside a body lying, held** (`Held`): the place chosen, its ground x, z and facing and how far its feet keep clear
 * (`Beside.gap`), or empty where there was none, plain data in its walker's state; the way there is found again each time. It is
 * chosen again when another body lies under the window, that body's centre or its target's moves `CROWD.settled` m, the
 * soles would be on a body lying (`LYING.heldRadius`), the strike stops landing from it or no way leads there, and where there was
 * none, `LYING.rethink` s on; not when the window goes to another part of a body lying still, as a kick's does once its toe would
 * meet one, nor for a cheaper place.
 */
interface HeldBeside {
  readonly held: Held;
  readonly place: number[];
}

/** A place beside a body lying with none held. */
export const heldBeside = (): HeldBeside => ({ held: unheld(), place: [] });

/**
 * **A side of a body's length**: 1 to its right, -1 to its left, as it lies facing along its length
 * from its base to its head (`lyingAxis`). A window on a body lying has a spot on each; one on a
 * body standing, one, side 1's (`windowSpot`).
 */
export type Side = 1 | -1;

/** The sides of a body's length (`Side`). */
export const SIDES: readonly Side[] = Object.freeze([1, -1]);

/** **How a walk into a window is asked for** (`windowSpot`). */
interface Approach {
  /** The way the body faces now, rad. */
  readonly heading: number;
  /** The side of a body lying it is to stand on; null for either. */
  readonly side: Side | null;
  readonly clearance: Clearance;
  /** What its way past a body lying goes round (`ROUNDS`). */
  readonly round: RoundName;
  /** The place beside a body lying it holds (`HeldBeside`); null where it is chosen afresh. */
  readonly kept: HeldBeside | null;
  /** The walk under way; null with none. */
  readonly going: MovementRequest | null;
}

/**
 * Where a walk into `window` on the body `lying` stands, and its way there: of the places turned
 * about the window's target, `LYING.bearings` of them from facing along that body (`lyingAxis`), so
 * they stay put while it lies still,
 * those the body has room to stand at, as at every corner of its way there (`Clearance.room`), and
 * where each foot, as the body stands square (`Clearance.feet`), keeps `LYING.footRadius` clear
 * (or, where no place does, `LYING.heldRadius`)
 * of the colliders of every body lying over its column (`stepObstacle`), and from where the strike lands
 * (`Window.swing`), backed off from the window's middle `LYING.back` m a ring at a time where no place in
 * the ring does (so no place is over that body), about each other part of that body in turn where none about
 * the target does; or, where its window carries no swing, the nearest clear place, outside the
 * window where none in it clears; on `side` of that
 * body's length (`Side`; on either with none, where one there clears on the side `going`, a walk
 * under way to a place beside that body, goes to), the one whose way
 * round that body over the column, along the lines its feet walk (`feetClearance`) and in to it the
 * way it faces (`groundRoute`; clear of every body lying where any is), from where the body's motion carries it `LYING.lead` s on, and turn
 * from `heading` to its facing cost least (a walk along its way, turning to it, keeps it the
 * cheapest); null where none is. With `kept`, the place it holds while it holds (`HeldBeside`).
 */
function besideLying(
  view: BodyView,
  window: Window,
  lying: BodySense,
  { heading, side, clearance, round, kept, going }: Approach,
): Beside | null {
  const room = clearance.room(view, lying.id);
  const obstacles = lyingBodies(view).map((body) => stepObstacle(view, body));
  const axis = lyingAxis(lying);
  const { centre, velocity } = view.legs;
  const y = view.legs.support.y;
  // How far either side of the way its feet stand: as it stands square, not where a stride has them now.
  const { feet } = clearance;
  const spread = feet.reduce((most, [x, z]) => Math.max(most, hypot(x, z)), 0);
  const from: Vec3 = [centre.x + velocity.x * LYING.lead, y, centre.z + velocity.z * LYING.lead];
  const stands = (x: number, z: number, radius: number): boolean => {
    for (let h = 0; h <= 2; h++) {
      const foot: Vec3 = [x, y + h * LYING.column / 2, z];
      if (!obstacles.every((body) => body.clear(foot, foot, radius))) return false;
    }
    return true;
  };
  // Each foot of a place facing `face` at (`x`, `z`), as it stands square there, `radius` clear, and with room for the body over it.
  const feetClear = (x: number, z: number, face: number, radius: number): boolean => {
    const c = cos(face);
    const s = sin(face);
    for (const [dx, dz] of feet) {
      const fx = x + dx * c + dz * s;
      const fz = z - dx * s + dz * c;
      if (!room(fx, fz) || !stands(fx, fz, radius)) return false;
    }
    return feet.length > 0 || stands(x, z, radius);
  };
  // The way it walks already: toward the first point ahead of it that it has not come to.
  const ahead = going?.kind === "place" && ROUNDS[round].turns
    ? going.points.find((point) => hypot(point.x - centre.x, point.z - centre.z) > WAYPOINT) : undefined;
  const bearing = (px: number, pz: number): number => atan2(px - centre.x, pz - centre.z);
  const begins = (px: number, pz: number): number => ahead && hypot(px - centre.x, pz - centre.z) > WAYPOINT
    ? LYING.turn * Math.abs(wrap(bearing(px, pz) - bearing(ahead.x, ahead.z))) : 0;
  const rules: Omit<WayRules, "radius"> = { column: LYING.column, spread, room, round, begins };
  // The way from where the body is carried to in to a place (`x`, `z`) facing `face`, round every body lying (`groundRoute`); null
  // with none, or, `forced`, squeezed between them or over one.
  const wayTo = (x: number, z: number, face: number, radius: number, forced: boolean): GroundWay | null =>
    groundRoute(obstacles, from, [x, y, z], face, forced, { ...rules, radius });
  const target = view.senses.others.find((other) => other.id === window.on) ?? lying;
  const { swing } = window;
  // Whether the strike lands from a place on that body as it lies: how a twitch has its parts going now is over once he is there.
  const lands = (x: number, z: number, face: number): boolean =>
    !swing || struckBy(target, swing, swungFrom(swing, x, z, face), false) !== null;
  const drift: readonly Drift[] | null = kept
    ? [lying, target].map((one) => ({ at: [one.centre.x, one.centre.z], within: CROWD.settled }))
    : null;
  if (kept && drift && !kept.place.length) {
    if (stillHeld(kept.held, view.time, LYING.rethink, lying.id, drift, () => true)) return null;
  } else if (kept && drift) {
    const [x, z, face, radius] = kept.place as [number, number, number, number];
    const good = () => room(x, z) && feetClear(x, z, face, LYING.heldRadius) && lands(x, z, face);
    if (stillHeld(kept.held, view.time, Infinity, lying.id, drift, good)) {
      const way = wayTo(x, z, face, radius, false) ?? wayTo(x, z, face, radius, true);
      if (way) return { offset: { x: x - centre.x, z: z - centre.z, face }, route: way.points, by: lying.id, gap: radius };
    }
  }
  let best: Beside | null = null;
  let least = Infinity;
  // Whether a place was passed over for having no way clear of every body lying.
  let shut = false;
  // About its target first, then, where its window carries its swing, about each other part of that body, the heaviest first.
  const aims = swing ? [window, ...aimsOn(target, window)] : [window];
  // How far back from the window's middle a place is tried: to the window's end, or, where only its feet say, past it.
  const farthest = swing ? (window.along[1] - window.along[0]) / 2 : LYING.farthest;
  // How far a point stands to one side of that body's length, m; the side its place is held on.
  const across = (x: number, z: number): number => (x - lying.centre.x) * cos(axis) - (z - lying.centre.z) * sin(axis);
  const end = going?.kind === "place" && going.by === lying.id ? going.points[going.points.length - 1] : undefined;
  const wanted = side ?? (end ? across(end.x, end.z) : 0);
  // The nearest ring back from the window's middle where a place clears and it lands from; on its side, and where it names none,
  // then on either; one walked to clear of every body lying, and where there is none, by whatever way costs least. Where none
  // leaves room to spare about the feet, as by a body lying in a corner, one that leaves their soles' reach alone, as a held one may.
  const sides = side === null ? [true, false] : [true];
  const tries = [LYING.footRadius, LYING.heldRadius].flatMap((gap) => [false, true].flatMap((forced) =>
    sides.flatMap((sided) => aims.map((aim) => ({ gap, forced, sided, aim })))));
  for (const { gap, forced, sided, aim } of tries) for (let ring = 0; !best && (!forced || shut) && ring * LYING.back <= farthest; ring++) {
    const back = ring * LYING.back;
    for (let k = 0; k < LYING.bearings; k++) {
      const middle = offsetAt(view, aim, axis + k * 2 * Math.PI / LYING.bearings);
      const face = middle.face;
      const at: Offset = { x: middle.x - back * sin(face), z: middle.z - back * cos(face), face };
      const x = centre.x + at.x;
      const z = centre.z + at.z;
      if (sided && across(x, z) * wanted < 0) continue;
      if (!room(x, z) || !feetClear(x, z, face, gap) || !lands(x, z, face)) continue;
      const way = wayTo(x, z, face, gap, forced);
      shut ||= !way;
      if (!way) continue;
      const cost = way.cost + LYING.turn * Math.abs(wrap(face - heading));
      if (cost < least) {
        best = { offset: at, route: way.points, by: lying.id, gap };
        least = cost;
      }
    }
  }
  if (kept && drift) {
    kept.place.length = 0;
    if (best) kept.place.push(centre.x + best.offset.x, centre.z + best.offset.z, best.offset.face, best.gap);
    hold(kept.held, view.time, lying.id, drift);
  }
  return best;
}

/**
 * Where a walk into `window` stands: beside the body its target is on, where that body lies, on
 * `side` of it (`besideLying`, held in `kept` where given; on either with none, the side `going`
 * goes to first where given); else straight (`windowOffset`), `beside` null, on side 1 or with none
 * and nowhere on side -1; or, where no place straight about a standing target has room, beside the
 * body lying it stands over (`lyingNear`), as beside one it lies as. None where none of these has room.
 */
function placeOf(view: BodyView, window: Window, approach: Approach): { readonly offset: Offset; readonly beside: Beside | null } | null {
  const lying = lyingUnder(view, window);
  if (!lying) {
    if (approach.side === -1) return null;
    const offset = aboutStanding(view, window, approach.clearance);
    if (offset) return { offset, beside: null };
    const over = lyingNear(view, window);
    const about = over && besideLying(view, window, over, { ...approach, side: null });
    return about && { offset: about.offset, beside: about };
  }
  const beside = besideLying(view, window, lying, approach);
  return beside ? { offset: beside.offset, beside } : null;
}

/**
 * **Where a walk into `window` stands**, from where the body stands facing `heading`, as a spot:
 * beside the body its target is on where that body lies, on `side` of it (`Side`), with the way
 * round it, held in `kept` where given (`HeldBeside`), else, with no side, on the side `going`
 * goes to, a walk under way beside that body, first (`besideLying`), or beside another body lying
 * that it stands over; none where that body lies and no place on the side asked has room and clears
 * the feet, or where it stands and side -1 is asked (`placeOf`).
 * The body is there within `windowNear` of it, facing within the window's facing, and the spot moves with the body the
 * window's target is on (`Window.on`), as the senses show it.
 */
export function windowSpot(view: BodyView, window: Window, approach: Approach): Spot | null {
  const place = placeOf(view, window, approach);
  if (!place) return null;
  const { offset: { x, z, face }, beside } = place;
  const centre = view.legs.centre;
  const on = window.on === undefined ? undefined : view.senses.others.find((other) => other.id === window.on);
  const at = {
    x: centre.x + x,
    z: centre.z + z,
    face,
    near: windowNear(window),
    facing: window.facing,
    speed: window.speed,
    ...(on ? { velocity: { x: on.velocity.x, z: on.velocity.z } } : {}),
  };
  return beside ? { ...at, route: beside.route.map((point) => ({ x: point[0], z: point[2] })), by: beside.by } : at;
}

/**
 * How a walk nears its spot (`approachSpot`): braked to close what is left in a second, or so but no slower than what it goes there
 * to do may start at (`Spot.speed`, `entering`), or only as its gait stops (`stopping`); and how much of its way is left, m, when it
 * turns from the way it goes to the spot's facing (`Intent.travelFacing`); none, it faces so all the way. `turned: "sooner"`: it goes
 * facing its way wherever that brings it there, and turned as the spot asks, sooner
 * (`soonest`, `src/minds/option/options/places.ts`).
 */
export interface Nearing {
  readonly arrive?: "stopping" | "entering";
  readonly faces?: number;
  readonly turned?: "sooner";
}

/**
 * The most pace toward `to` that closes on no body lying faster than the gap to it (past what the feet of `view`'s keep from it,
 * straight toward its middle; at least `near`, m) in the route's lookahead, m/s: a walk past a body, or away from it, is not slowed
 * for it.
 */
function paceBeside(view: BodyView, to: GroundPoint, near: number): number {
  const { x, z } = view.legs.centre;
  const way = hypot(to.x - x, to.z - z);
  let most = Infinity;
  for (const lying of lyingBodies(view)) {
    const dx = lying.centre.x - x;
    const dz = lying.centre.z - z;
    const distance = hypot(dx, dz);
    // How much of the way there is toward that body.
    const toward = ((to.x - x) * dx + (to.z - z) * dz) / (way * distance);
    if (!(toward > 0)) continue;
    const gap = sensedNearest(lying, ownShapesOf(lying.spec), x, z, dx / distance, dz / distance) - LYING.footRadius;
    most = Math.min(most, Math.max(near, gap) / LYING.lead / toward);
  }
  return most;
}

/**
 * **A walk to `spot`** (`Spot`), facing as it asks, or the way it goes until `nearing` says (`Nearing.faces`): a place goal there
 * (its route where it has one, round the bodies lying, which are not kept off besides, `MovementRequest`'s `by`) under
 * `ceiling` and no faster than it closes in `RESPONSE`, the spot moving at its velocity along the way
 * there (`approachPace`), or than it may enter at (`entering`);
 * or, `nearing` as its gait stops (`Nearing`), braked only so at a place moving so
 * (`MovementRequest`'s `drift`, `travelSpeed`). It counts as arrived within the spot's `near` (`stands`, as the navigator
 * reads it), where the legs turn standing (`turns`) to face within its `facing` there (`Intent.facing`); where they turn only as
 * they step, once the body, facing `heading`, faces within its `facing`, and not before.
 */
export function approachSpot(view: BodyView, spot: Spot, ceiling: number, heading: number, nearing: Nearing = {}, turns = false): {
  readonly move: null; readonly face: number; readonly facing?: number; readonly travelFacing?: number;
  readonly movement?: MovementRequest; readonly pace?: number;
} {
  const x = spot.x - view.legs.centre.x;
  const z = spot.z - view.legs.centre.z;
  const distance = hypot(x, z);
  if (spot.by !== undefined) ceiling = Math.min(ceiling, paceBeside(view, spot.route?.[0] ?? spot, spot.near));
  const velocity = spot.velocity;
  const drift = velocity && distance > 0 ? (velocity.x * x + velocity.z * z) / distance : 0;
  const near = !turns && spot.facing !== undefined && Math.abs(wrap(spot.face - heading)) > spot.facing ? 0 : spot.near;
  const placed: MovementRequest = spot.route
    ? {
      kind: "place",
      points: spot.route.map((point) => ({ x: point.x, z: point.z })),
      near,
      ...(spot.by === undefined ? {} : { by: spot.by }),
    }
    : placeMovement({ x: spot.x, z: spot.z }, near);
  // Arrived, legs that turn on the spot turn to face within the spot's facing (`Intent.facing`).
  const facing = {
    ...(turns && spot.facing !== undefined ? { facing: spot.facing } : {}),
    ...(nearing.faces === undefined ? {} : { travelFacing: nearing.faces }),
  };
  if (nearing.arrive !== "stopping") {
    const least = nearing.arrive === "entering" ? Math.min(ceiling, spot.speed ?? 0) : 0;
    return { move: null, face: spot.face, ...facing, movement: placed, pace: Math.max(least, approachPace(ceiling, distance, drift)) };
  }
  return {
    move: null,
    face: spot.face,
    ...facing,
    movement: drift === 0 ? placed : { ...placed, drift } as MovementRequest,
    pace: ceiling,
  };
}

/**
 * **`windowSpot` as the menu asks it** (`SpotFinder`), by the body's own `clearance`: no side held, beside a body lying on the
 * side `going` goes to, its way round all of one.
 */
export const windowSpotFinder = (clearance: Clearance): SpotFinder =>
  (view, window, heading, going) => windowSpot(view, window, { heading, side: null, clearance, round: "body", kept: null, going });
