import { atan2, cos, hypot, sin } from "../../../../core/math/real.ts";
import type { BodySpec } from "../../../../core/bodies/spec/body.ts";
import type { BodyView } from "../../../../control/body.ts";
import type { Vec3 } from "../../../../core/quantity.ts";
import { bodyClearance } from "./sensed-bounds.ts";
import { carriedClearance } from "./carried-clearance.ts";
import { clearanceExit, clearMove, clearStep, stockClearance, footprinter, footprints, NO_SOLIDS, roomAmong } from "./clear-step.ts";
import { crowdWalk, lyingNow, lyingSolids, type FallenMemory } from "./crowd.ts";
import { copyMovement, sameMovement, stands, type MovementRequest, type GroundPoint } from "../../../framework/movement.ts";
import type {
  NavigationAsk,
  NavigationReport,
  NavigationSight,
  NavigationStatus,
  NavigationStep,
  Navigator,
} from "../../../framework/navigation.ts";
import type { SolidSense } from "../../../../core/bodies/object-senses.ts";
import { createRouter } from "./route-search.ts";
import { cornersOf, passedWithin, ROUTE_MARGIN, travelSpeed, type Corner, type Going } from "../travel.ts";

/**
 * Route clearance includes gait sway; progress windows are navigation preferences, not anatomy. A
 * route turns onto its next leg where the widest turn its margin allows begins (`passedWithin`,
 * `Corner.room`), or sooner where that leg is clear from where the body stands: a body carried or
 * crowded off its route goes on from where it is, never back to a corner it has passed. A place's
 * points before its last are corners of its way the same: walked through, not stopped at. What it
 * carries is given the most room it took over the last `hold` s: an arm drawn in for a moment
 * would find a route past a jamb that the guard, back out, does not fit through. A body that has
 * come no nearer for `stalled` s, its route kept from where it was, stands that step and searches
 * afresh from where it is at the next.
 */
const NAV = Object.freeze({ margin: ROUTE_MARGIN, hold: 2,
  stalled: 3, progress: .06, moved: .3, quiet: .25, rangeSamples: 16, rangeResponse: 1, sideCost: .1 });
const apart = (a: GroundPoint, b: GroundPoint): number => hypot(a.x - b.x, a.z - b.z);
const atHeight = (at: GroundPoint, height: number): Vec3 => [at.x, height, at.z];
/** No corner ahead. */
const NO_CORNERS: readonly Corner[] = Object.freeze([]);

/** What a step's speed rule is asked (`travelSpeed`), filled each time: made once, it carries nothing between calls. */
const GOING: Going = { way: [1, 0], left: Infinity, corners: NO_CORNERS, gone: 0, on: 0, ceiling: Infinity, near: 0 };

/**
 * How near the spot it walks to a body asked into a range (`near` to `far` m of its focus) stands,
 * m: within half the range's depth, and no more than 0.15 m, of the range's middle.
 */
export const rangeNear = (request: { readonly near: number; readonly far: number }): number =>
  Math.min(.15, (request.far - request.near) / 2);

/** Whether two sensed solids are the same: the same name, kind and numbers. */
function sameSolid(a: SolidSense, b: SolidSense): boolean {
  if (a.name !== b.name || a.centre[0] !== b.centre[0] || a.centre[1] !== b.centre[1] || a.centre[2] !== b.centre[2]) return false;
  switch (a.kind) {
    case "box":
      return b.kind === "box" && a.turn === b.turn && a.size[0] === b.size[0] && a.size[1] === b.size[1] && a.size[2] === b.size[2];
    case "hull": {
      if (b.kind !== "hull" || a.points.length !== b.points.length) return false;
      for (let i = 0; i < a.points.length; i++) {
        const p = a.points[i]!;
        const q = b.points[i]!;
        if (p[0] !== q[0] || p[1] !== q[1] || p[2] !== q[2]) return false;
      }
      return true;
    }
    default: {
      const never: never = a;
      throw new Error(`unknown sensed solid ${never}`);
    }
  }
}

/**
 * Whether two lists of sensed solids are the same, solid by solid: at once where they are one list,
 * as the senses give one until the geometry changes.
 */
function sameSolids(a: readonly SolidSense[], b: readonly SolidSense[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!sameSolid(a[i]!, b[i]!)) return false;
  return true;
}


/** The most room what a body carries took of late, m from its centre, and when it last took it, s of the world's clock. */
interface Reach {
  readonly radius: number;
  readonly at: number;
}

/**
 * **A walker**: a navigator (`Navigator`) for a body of `spec` that keeps the shortest route to
 * a place round what it senses, and for a range finds the nearest open spot with an unobstructed line to its
 * focus, by visibility routes. It owns geometry and progress memory; requesters retain facing and
 * their priorities. Where no way leads round every fallen body it goes over the nearest and round the rest, one more
 * at a time until a way opens.
 */
export function routeWalker(spec: BodySpec): Navigator {
  const baseRadius = bodyClearance(spec) + NAV.margin;
  const carriedRadius = carriedClearance(spec);
  /** The most room what it carries takes (`state.reach`) as `view` shows it. A step keeps it; a question of its room writes nothing. */
  const reachNow = (view: NavigationSight["view"]): Reach => {
    const now = carriedRadius(view);
    const { reach } = state;
    return reach === null || now >= reach.radius || view.time - reach.at > NAV.hold ? { radius: now, at: view.time } : reach;
  };
  const radiusOf = (reach: Reach) => Math.max(baseRadius, reach.radius + NAV.margin);
  const printsOf = footprinter();
  const router = createRouter();
  /**
   * `solids` and `fallen` are the geometry its route was found in: the solids sensed and the
   * fallen bodies (`fallenSolids`); `failure` keeps the same of a search that found none.
   * `lying` is where it keeps the fallen bodies (`FallenMemory`). `goal` is the goal progress
   * is reckoned toward; `offset` is a range's spot kept, from the foe.
   */
  const state = {
    request: null as MovementRequest | null,
    solids: null as readonly SolidSense[] | null,
    fallen: NO_SOLIDS,
    route: [] as GroundPoint[],
    waypoint: 0,
    goal: null as GroundPoint | null,
    offset: null as GroundPoint | null,
    failure: null as {
      from: GroundPoint;
      solids: readonly SolidSense[];
      fallen: readonly SolidSense[];
      radius: number;
      focus: GroundPoint | null;
    } | null,
    progress: null as GroundPoint | null,
    bestRemaining: null as number | null,
    lastProgress: 0,
    lastTime: null as number | null,
    clearance: baseRadius,
    /** The most room what it carries took over the last `NAV.hold` s, m from its centre, and when it last took it. */
    reach: null as Reach | null,
    /** Whether its own side's bodies held its walk back at the last step (`crowdWalk`). */
    held: false, lying: new Map() as FallenMemory,
    /** The fallen bodies it goes over to what it was last asked, no way leading round them all. */
    over: [] as readonly string[],
    /** Whether it stood at its goal at its last step (`stands`). */
    stood: false,
    report: { status: "stopped", remaining: null, goal: null } as {
      status: NavigationStatus;
      remaining: number | null;
      goal: GroundPoint | null;
    },
    /**
     * What it reports (`NavigationReport`), as it was last read: a new record where any of it has changed since, never written in place.
     */
    published: { status: "stopped", remaining: null, goal: null, route: [], request: null } as NavigationReport };
  const stock = stockClearance(spec);
  /**
   * The fallen bodies it routes round, but the `focus` it ranges about and those it goes over: none where `beside` is one, as the
   * place beside it was found clear of the limbs of them all.
   */
  const fallenAbout = (lying: FallenMemory, beside: string | null, focus: string | null = null): readonly SolidSense[] =>
    beside !== null && lying.has(beside) ? NO_SOLIDS
      : lyingSolids(state.over.length ? new Map([...lying].filter(([id]) => !state.over.includes(id))) : lying, focus);
  /** The footprint of each of them. */
  const lyingAbout = (view: BodyView, beside: string | null): readonly SolidSense[] => {
    const fallen = fallenAbout(lyingNow(view.senses, state.lying), beside);
    return fallen.length ? footprints(fallen, view.legs.centre.y, view.legs.support.y) : NO_SOLIDS;
  };
  const update = (status: NavigationStatus, remaining: number | null, goal: GroundPoint | null) => {
    state.report.status = status;
    state.report.remaining = remaining;
    state.report.goal = goal;
  };
  // The route and request are replaced, never written in place, so the report holds them as they are.
  const reported = (): NavigationReport => {
    const was = state.published;
    const now = state.report;
    const differs = was.status !== now.status || !Object.is(was.remaining, now.remaining) || was.goal !== now.goal
      || was.route !== state.route || was.request !== state.request;
    if (differs) {
      state.published = { status: now.status, remaining: now.remaining, goal: now.goal, route: state.route, request: state.request };
    }
    return state.published;
  };
  /** Geometry and progress remain current while actuation is unavailable. */
  const plan = ({ sight, request, gait, ceiling, dt, available }: NavigationAsk): NavigationStep => {
    const { view, report } = sight;
    const centre = view.legs.centre;
    const here = { x: centre.x, z: centre.z };
    const sensed = view.senses.solids ?? NO_SOLIDS;
    let solids = printsOf(sensed, centre.y, view.legs.support?.y);
    // The fallen bodies, foe or friend, are fixed solids to route round, but the one it ranges about, and all on the way to a place by one.
    const by = request?.kind === "place" ? request.by ?? null : null;
    state.lying = lyingNow(view.senses, state.lying);
    const fallen = fallenAbout(state.lying, by, request?.kind === "range" ? request.focus : null);
    const lying = fallen.length ? footprints(fallen, centre.y, view.legs.support?.y) : NO_SOLIDS;
    if (lying.length) solids = [...solids, ...lying];
    state.reach = reachNow(view);
    const radius = radiusOf(state.reach);
    const previous = state.request;
    const same = sameMovement(request, previous);
    const following = request?.kind === "place" && previous?.kind === "place" && request.near === previous.near
      && request.points.length >= previous.points.length && previous.points.every((p, i) => apart(p, request.points[i]!) < NAV.moved);
    const changed = !same && !following;
    if (!same) {
      state.request = request && copyMovement(request);
      state.failure = null;
    }
    if (changed) {
      state.stood = false;
      state.route = [];
      state.over = [];
      state.failure = null;
      state.waypoint = 0;
      state.goal = null;
      state.offset = null;
      state.progress = here;
      state.bestRemaining = null;
      state.lastProgress = view.time;
    }
    const elapsed = state.lastTime === null ? dt : view.time - state.lastTime;
    state.lastTime = view.time;
    if (!available) state.lastProgress += Math.max(0, elapsed);
    if (!request) {
      state.route = [];
      update("stopped", 0, null);
      return { move: null, face: null };
    }
    const along = (x: number, z: number, speed: number) => {
      const distance = hypot(x, z);
      const h = report.legs.heading;
      return distance > 0 && speed > 0
        ? [(x * sin(h) + z * cos(h)) * speed / distance, (x * cos(h) - z * sin(h)) * speed / distance] as const
        : null;
    };
    /**
     * The walk the ground way (`x`, `z`) at `speed`, kept clear of its own side's standing bodies
     * (`crowdWalk`) and, where turned for them, of the solids, in the heading's frame; and the way
     * it goes, or, held to a stop, the way asked.
     */
    const steered = (
      x: number,
      z: number,
      speed: number,
    ): { readonly move: readonly [number, number] | null; readonly face: number | null } => {
      const distance = hypot(x, z);
      const crowd = distance > 0 && speed > 0
        ? crowdWalk(view, radius, report.legs.heading, { x: x * speed / distance, z: z * speed / distance }, gait)
        : null;
      state.held = crowd?.held ?? false;
      if (!crowd) return { move: along(x, z, speed), face: distance > 0 && speed > 0 ? atan2(x, z) : null };
      const most = hypot(crowd.x, crowd.z);
      return {
        move: clearMove(centre, solids, report.legs.heading, along(crowd.x, crowd.z, most), radius, .5),
        face: most > 0 ? atan2(crowd.x, crowd.z) : atan2(x, z),
      };
    };
    /**
     * The speed going the ground way (`x`, `z`) with `left` m to stop in, standing within `near` m
     * of its end, and `corners` ahead, from the speed the body has that way.
     */
    const going = (x: number, z: number, left: number, corners: readonly Corner[], near: number): number => {
      const h = report.legs.heading;
      const way = hypot(x, z);
      const velocity = view.legs.velocity;
      const on = way > 0 ? (velocity.x * x + velocity.z * z) / way : 0;
      GOING.way = [x * sin(h) + z * cos(h), x * cos(h) - z * sin(h)];
      GOING.left = left;
      GOING.corners = corners;
      GOING.on = on;
      GOING.ceiling = ceiling;
      GOING.near = near;
      GOING.drift = request?.kind === "place" ? request.drift ?? 0 : 0;
      const speed = travelSpeed(gait, GOING);
      return Number.isFinite(speed) ? speed : 0;
    };
    const about = solids;
    /** The walk straight the ground way (`x`, `z`), kept clear of what lies about, and the way it goes. */
    const straight = (x: number, z: number) => ({
      move: clearMove(centre, about, report.legs.heading, steered(x, z, going(x, z, Infinity, NO_CORNERS, 0)).move, radius, .5),
      face: hypot(x, z) > 0 ? atan2(x, z) : null,
    });
    if (request.kind === "direct") {
      const walk = straight(request.direction.x, request.direction.z);
      update(walk.move ? "moving" : "stopped", null, null);
      return walk;
    }
    /**
     * Where no way leads to `goal`, it steps out of the clearance it stands in, as a way may lead there from outside; out of it
     * already, or with no step out of it, it goes over the nearest body fallen that it does not yet; or stands.
     */
    const stranded = (goal: GroundPoint | null) => {
      const out = clearanceExit(atHeight(here, centre.y), radius, about);
      const walk = out ? straight(out[0], out[1]) : { move: null, face: null };
      if (!walk.move && fallen.length) {
        let nearest = "";
        let least = Infinity;
        for (const [id, { x, z }] of state.lying) {
          const distance = hypot(x - here.x, z - here.z);
          if (distance >= least || state.over.includes(id) || request.kind === "range" && id === request.focus) continue;
          nearest = id;
          least = distance;
        }
        // The way over it is searched for at the next step.
        state.failure = null;
        state.over = [...state.over, nearest];
        state.route = [];
        update("moving", null, goal);
        return { move: null, face: null };
      }
      update(walk.move ? "moving" : "unreachable", null, goal);
      return walk;
    };
    const focus = request.kind === "range" ? view.senses.others.find(other => other.id === request.focus && !other.out) : null;
    const focusAt = focus ? { x: focus.centre.x, z: focus.centre.z } : null;
    const failure = state.failure;
    if (failure && sameSolids(failure.solids, sensed) && sameSolids(failure.fallen, fallen) && apart(failure.from, here) < NAV.moved
      && Math.abs(failure.radius - radius) < NAV.margin
      && (focusAt && failure.focus ? apart(focusAt, failure.focus) < NAV.moved : focusAt === failure.focus)) {
      return stranded(state.goal);
    }
    state.failure = null;
    const unreachable = (goal: GroundPoint | null) => {
      state.failure = { from: here, solids: sensed, fallen, radius, focus: focusAt };
      state.route = [];
      state.goal = goal;
      return stranded(goal);
    };
    // Whether the solids sensed are not those its route was found among.
    const reshaped = !state.solids || !sameSolids(state.solids, sensed);
    if (!reshaped) state.solids = sensed;
    // Whether its route crosses where the fallen bodies lie now, where they have changed: a route clear of them stands, found among them.
    let crossed = false;
    if (!reshaped && !sameSolids(state.fallen, fallen)) {
      let from = here;
      for (const point of state.route) {
        if (!clearStep(atHeight(from, centre.y), atHeight(point, centre.y), radius, lying)) {
          crossed = true;
          break;
        }
        from = point;
      }
      if (!crossed) state.fallen = fallen;
    }
    // Whether the route no longer fits: the geometry changed across it, the body takes more room than it was found for, or much less.
    const refit = reshaped || crossed || radius > state.clearance || state.clearance - radius > NAV.margin;
    /**
     * Whether a route reaches `aim`: the route kept, its end moved there where `aim` moved, while it
     * still fits; straight from here, as a search would find it; or by the kept route's last leg
     * from the corner before it. Where that leg is not clear, a route that ends within `NAV.moved`
     * of `aim` keeps its end and still leads there. Its other legs stand while the geometry does;
     * the body turns onto the next `WAYPOINT` m before a corner, so a sweep from here along it
     * may graze the corner by design.
     */
    const reaches = (aim: GroundPoint): boolean => {
      const route = state.route;
      const n = route.length;
      if (!refit && n && route[n - 1]!.x === aim.x && route[n - 1]!.z === aim.z) return true;
      const to = atHeight(aim, centre.y);
      if (clearStep(atHeight(here, centre.y), to, radius, solids)) {
        state.route = [{ ...aim }];
        state.solids = sensed;
        state.fallen = fallen;
        state.clearance = radius;
        return true;
      }
      if (refit) return false;
      if (n >= 2 && clearStep(atHeight(route[n - 2]!, centre.y), to, radius, solids)) {
        state.route = [...route.slice(0, n - 1), { ...aim }];
        return true;
      }
      return n > 0 && apart(route[n - 1]!, aim) <= NAV.moved;
    };
    // A route this step's search has found already.
    let planned: readonly GroundPoint[] | null = null;
    let goal: GroundPoint;
    let near: number;
    switch (request.kind) {
      case "place": {
        // The points before its last are corners of its way, passed as a route's are (`passedWithin`).
        while (state.waypoint < request.points.length - 1
          && apart(here, request.points[state.waypoint]!) <= Math.max(request.near,
            passedWithin(here, request.points[state.waypoint]!, request.points[state.waypoint + 1]!))) {
          state.waypoint++;
          state.route = [];
          state.stood = false;
        }
        goal = request.points[state.waypoint]!;
        near = request.near;
        break;
      }
      case "range": {
        if (!focus) {
          state.route = [];
          update("lost-focus", null, null);
          return { move: null, face: null };
        }
        const target = { x: focus.centre.x, z: focus.centre.z };
        const distance = apart(here, target);
        const rangeSolids = solids;
        const clearToFocus = (point: GroundPoint) => clearStep(atHeight(point, centre.y), atHeight(target, centre.y), 0, rangeSolids);
        if (distance >= request.near && distance <= request.far && clearToFocus(here)) {
          state.route = [];
          state.progress = null;
          state.bestRemaining = null;
          state.lastProgress = view.time;
          const correction = (distance - (request.near + request.far) / 2) / NAV.rangeResponse;
          const dx = (focus.velocity?.x ?? 0) + (distance > 0 ? (target.x - here.x) * correction / distance : 0);
          const dz = (focus.velocity?.z ?? 0) + (distance > 0 ? (target.z - here.z) * correction / distance : 0);
          const speed = Math.min(going(dx, dz, Infinity, NO_CORNERS, 0), hypot(dx, dz));
          const walk = steered(dx, dz, speed);
          update("arrived", 0, here);
          return { move: clearMove(centre, solids, report.legs.heading, walk.move, radius, .5), face: walk.face, destination: 0 };
        }
        const range = (request.near + request.far) / 2;
        const bearing = atan2(here.x - target.x, here.z - target.z);
        const focusRadius = focus.spec ? bodyClearance(focus.spec) : .2;
        solids = [
          ...solids,
          { name: `focus:${focus.id}`, kind: "box", centre: [target.x, centre.y, target.z], size: [2 * focusRadius, 2, 2 * focusRadius] },
        ];
        near = rangeNear(request);
        // The nearest spot, where no side is asked and it is open and straight ahead, is the one a search would find.
        const nearest = { x: target.x + range * sin(bearing), z: target.z + range * cos(bearing) };
        if (!request.side && clearToFocus(nearest) && clearanceExit(atHeight(nearest, centre.y), radius, solids) === null
          && clearStep(atHeight(here, centre.y), atHeight(nearest, centre.y), radius, solids)) {
          state.offset = { x: nearest.x - target.x, z: nearest.z - target.z };
          goal = nearest;
          planned = [nearest];
          break;
        }
        // Else the spot kept goes where the foe goes: it stays at the range, on the side it was
        // chosen on, while it is open and the route still reaches it.
        const kept = state.offset && { x: target.x + state.offset.x, z: target.z + state.offset.z };
        if (kept && apart(kept, target) >= request.near && apart(kept, target) <= request.far
          && clearToFocus(kept) && clearanceExit(atHeight(kept, centre.y), radius, solids) === null && reaches(kept)) {
            goal = kept;
            break;
          }
        let best: GroundPoint | null = null;
        let bestCost = Infinity;
        router.ready(here, solids, radius, centre.y);
        for (let i = 0; i < NAV.rangeSamples; i++) {
          const offset = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2 * 3.141592653589793 / NAV.rangeSamples;
          const candidate = { x: target.x + range * sin(bearing + offset), z: target.z + range * cos(bearing + offset) };
          const preference = request.side && Math.sign(offset) !== request.side ? NAV.sideCost : 0;
          if (apart(here, candidate) + preference >= bestCost || !clearToFocus(candidate)) continue;
          const route = router.route(candidate);
          if (!route.length) continue;
          let cost = 0;
          let previous = here;
          for (const point of route) {
            cost += apart(previous, point);
            previous = point;
          }
          cost += preference;
          if (cost < bestCost) {
            best = candidate;
            bestCost = cost;
            planned = route;
          }
        }
        if (!best) return unreachable(null);
        state.offset = { x: best.x - target.x, z: best.z - target.z };
        goal = best;
        break;
      }
      default: {
        const never: never = request;
        throw new Error(`unknown movement ${JSON.stringify(never)}`);
      }
    }
    // A place routes to itself, or where the body's clearance does not fit there, to the first point that fits within its `near`
    // (half way out, then all the way, on eight bearings): it arrives once within `near` of the place either way.
    let aim = goal;
    if (request.kind === "place" && clearanceExit(atHeight(goal, centre.y), radius, solids) !== null) {
      for (let k = 1; k <= 2 && aim === goal; k++) for (let i = 0; i < 8; i++) {
        const ring = near * k / 2;
        const at = { x: goal.x + sin(i * Math.PI / 4) * ring, z: goal.z + cos(i * Math.PI / 4) * ring };
        if (clearanceExit(atHeight(at, centre.y), radius, solids) === null) {
          aim = at;
          break;
        }
      }
    }
    // Progress is reckoned toward the goal as it was when it last moved `NAV.moved` or the geometry changed across its route.
    if (!state.goal || apart(state.goal, goal) > NAV.moved || reshaped || crossed) {
      state.goal = { ...goal };
      state.bestRemaining = null;
      state.lastProgress = view.time;
    }
    // A route is searched for only where none found reaches the goal: a range's spot is kept only where its route reaches it.
    if (planned || request.kind === "place" && !reaches(aim)) {
      state.solids = sensed;
      state.fallen = fallen;
      state.clearance = radius;
      if (planned) state.route = [...planned];
      else {
        router.ready(here, solids, radius, centre.y);
        state.route = [...router.route(aim)];
      }
    }
    const distance = apart(here, goal);
    const speed = hypot(view.legs.velocity.x, view.legs.velocity.z);
    state.stood = stands(distance, near, state.stood);
    if (state.stood) {
      update(speed <= NAV.quiet ? "arrived" : "moving", distance, goal);
      return { move: null, face: null, destination: distance, rest: [aim.x, aim.z] };
    }
    // A corner is passed where the body turns onto the next leg (`passedWithin`), or once the leg past it is clear from here.
    // The route is reported, so the corners passed are cut from a new array rather than this one.
    const route = state.route;
    let passed = 0;
    while (route.length - passed > 1 && (apart(here, route[passed]!) <= passedWithin(here, route[passed]!, route[passed + 1]!)
      || clearStep(atHeight(here, centre.y), atHeight(route[passed + 1]!, centre.y), radius, solids))) passed++;
    if (passed > 0) state.route = route.slice(passed);
    if (!state.route.length) return unreachable(goal);
    // The way on: the route to the goal, then a place's points after it.
    const way = request.kind === "place" ? [...state.route, ...request.points.slice(state.waypoint + 1)] : state.route;
    let remaining = 0;
    let from = here;
    for (const point of way) {
      remaining += apart(from, point);
      from = point;
    }
    if (state.bestRemaining === null || remaining <= state.bestRemaining - NAV.progress) {
      state.progress = here;
      state.bestRemaining = remaining;
      state.lastProgress = view.time;
    }
    // A body still going the other way while it brakes, or held back by its own side, is not stalled.
    const next = state.route[0]!;
    const velocity = view.legs.velocity;
    const ahead = apart(here, next);
    if (state.held || ahead > 0 && (velocity.x * (next.x - here.x) + velocity.z * (next.z - here.z)) / ahead < -NAV.quiet) {
      state.progress = here;
      state.bestRemaining = remaining;
      state.lastProgress = view.time;
    }
    if (view.time - state.lastProgress > NAV.stalled) {
      state.held = false;
      state.route = [];
      state.solids = null;
      state.progress = here;
      state.bestRemaining = null;
      state.lastProgress = view.time;
      update("stalled", remaining, goal);
      return { move: null, face: null };
    }
    const corners = cornersOf(here, way);
    update("moving", remaining, goal);
    // It brakes for the place itself and arrives once within `near` on the way: braked for the edge of
    // its reach, a walk that stops a little short of that edge is outside it, and steps again. It may
    // come as far past the place as it stands within, so its gait is braked at the rate that stops so near.
    // A place gone through is not braked for.
    const left = request.kind === "place" && request.through ? Infinity : remaining;
    const walk = steered(next.x - here.x, next.z - here.z, going(next.x - here.x, next.z - here.z, left, corners, near));
    return { move: walk.move, face: walk.face ?? atan2(next.x - here.x, next.z - here.z), destination: remaining };
  };
  return { state, get report() { return reported(); }, ...stock,
    exit(view, beside) {
      const { centre } = view.legs;
      return stock.exit(view, beside) ?? clearanceExit([centre.x, centre.y, centre.z], baseRadius, lyingAbout(view, beside));
    },
    room(view, beside) {
      const { centre, support } = view.legs;
      const solids = footprints(view.senses.solids ?? NO_SOLIDS, centre.y, support.y);
      return roomAmong([...solids, ...lyingAbout(view, beside)], centre.y, radiusOf(reachNow(view)));
    },
    steer(view: NavigationSight["view"], heading: number, move: readonly [number, number] | null) {
      state.reach = reachNow(view);
      return clearMove(
        view.legs.centre,
        printsOf(view.senses.solids ?? NO_SOLIDS, view.legs.centre.y, view.legs.support?.y),
        heading,
        move,
        radiusOf(state.reach),
        .5,
      );
    },
    resume() {
      state.route = [];
      state.failure = null;
      state.progress = null;
      state.bestRemaining = null;
      state.lastTime = null;
      state.held = false;
      update("unavailable", null, null);
    },
    /**
     * The walk toward `request` this step, forward and to the right in the heading's frame, m/s, at
     * the speed rule's speed (`travelSpeed`) for `gait` under `ceiling`, the way the walk goes
     * relative to the heading; and the way it goes, which a body that faces its travel turns to. A
     * gait that states no limit, under no ceiling, gives no speed: the body does not go.
     */
    step(ask) {
      const result = plan(ask);
      if (!ask.available) {
        update("unavailable", state.report.remaining, state.report.goal);
        return { move: null, face: null };
      }
      return result;
    },
  };
}
