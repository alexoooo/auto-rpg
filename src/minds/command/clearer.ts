import { commanderEntry } from "./kind.ts";
import { partyCommander, type PartyPlan } from "./party.ts";
import { cos, sin } from "../../core/math/real.ts";
import type { Region } from "../../skills/framework/action.ts";
import { sameRegion, type Spot } from "../../skills/framework/menu.ts";
import { placeMovement, type GroundPoint, type MovementRequest } from "../../skills/framework/movement.ts";
import type { Orders } from "../orders.ts";
import {
  ARRIVAL, approach, arrived, direction, distance, lyingSince, onBearing, reportOf, roomy, throughDoors, worthFighting, type Opening,
} from "./goals.ts";
import { bearingOf, spread } from "./spread.ts";
import type { MemberView, SensedBody, TeamHost, TeamView } from "./team.ts";

/** How far a member of a level-clearing party sees a foe along a clear line, m. */
const SIGHT_METRES = 12;
/**
 * **The level-clearer's policy**, its distances in m and times in s:
 *
 * - a foe last seen within `engage` of a standing member is in the fight, and one unseen for
 *   `forget` is forgotten;
 * - a fight is taken on while the party's strength (the sum of its standing members' pools, each
 *   1 whole) is at least `odds` for each foe in it, and given up once `stall` has passed with no
 *   foe of it falling; a fight it cannot win it draws back from, to its rally point (the latest
 *   place on its way `clear` or more from every foe in it), `retreats` times at most, and no
 *   further than the rally point;
 * - otherwise it pushes on past its foes, each member striking only a foe within `upon` of it, as
 *   it does drawing back; fighting, a member whose pool is below `hurt` pulls back to the rally
 *   point;
 * - exploring, the leader waits while another stands farther than `apart` from it, until each is
 *   within `together`; the others follow it at `trail`; its way is remembered a point every
 *   `crumb`, the last `crumbs` of them;
 * - after `rethink` without a wound in a battle, try another attack or a closer target;
 * - a leader whose legs have been out of its navigator's hands (down, or getting up) for `down`
 *   gives the lead to the next member standing.
 */
const POLICY = Object.freeze({ engage: 8, forget: 10, odds: 1, stall: 20, retreats: 2, clear: 12, hurt: 0.35, upon: 2.5,
  apart: 6, together: 3.5, trail: 3, crumb: 2, crumbs: 32, down: 3, rethink: 5 });

/** What the party is doing: exploring, fighting, drawing back, pushing past its foes or leaving. */
type Mode = "explore" | "fight" | "retreat" | "push" | "exit";

/**
 * What a level-clearer remembers of a member: the foe it fights or strikes, the door it is opening,
 * and since when its legs have been out of its navigator's hands.
 */
interface Memory {
  target: string | null;
  region: Region | null;
  corner: GroundPoint | null;
  spot: Spot | null;
  opening: Opening | null;
  down: number | null;
}

/** Within combat range, close to the nearest position a strike offers unless a blow can already start. */
function strikeSpot(member: MemberView, foe: SensedBody, region: Region | null): Spot | null {
  if (distance(member.at, foe.at) > member.reach) return null;
  let nearest: Spot | null = null;
  for (const entry of member.menu ?? []) {
    if (entry.foe !== foe.id || region && !sameRegion(entry.region, region)) continue;
    if (entry.readiness.kind === "ready") return null;
    const { spot } = entry;
    if (spot && (!nearest || distance(member.at, spot) < distance(member.at, nearest))) nearest = spot;
  }
  return nearest;
}

/**
 * **A level-clearer**: a party that clears a Crypt level by itself. Its leader (the first member
 * standing on its feet) explores the edge of what the party has seen, and makes for the exit once
 * seen (`TeamLevel.frontier`), waiting for the others to close up; they follow it. A foe it sees
 * near joins the fight. It takes on a fight it can win (`POLICY.odds`), its members spread over the
 * foes (`spread`), a hurt member pulling back, until the fight stalls; it draws back the way it
 * came from one it cannot, a few times; and otherwise it pushes on past its foes, striking what is
 * upon it. In a battle it presses the enemies still on their feet, finishes fallen foes and
 * heads through the exit when it opens. The party takes members under direct orders out of
 * this team until they are free.
 */
function clearLevel(host: TeamHost): PartyPlan {
  const { level } = host;
  const battle = level.objective === "battle";
  const state = {
    members: {} as Record<string, Memory>,
    mode: "explore" as Mode,
    /** Each foe seen, by id: where and when it was last seen and its remaining life. */
    known: {} as Record<string, { at: GroundPoint; time: number; life: number }>,
    /** The unexplored place, or the exit, the leader is making for. */
    goal: null as GroundPoint | null,
    /** The leader's way so far, a point every `POLICY.crumb`, newest last, kept while no foe was near. */
    way: [] as GroundPoint[],
    /** Where the party draws back to. */
    rally: null as GroundPoint | null,
    /** How many times it has drawn back. */
    retreats: 0,
    /** Since when its fight has gone on with no foe falling (in a battle, taking damage). */
    since: 0,
    /** Whether its fight has stalled: it pushes on until no foe is near. */
    stalled: false,
    /** Whether the leader waits for the others to close up. */
    waiting: false,
    /** The member who leads, by id. */
    leader: null as string | null,
    /** When each foe lying down went down, by id (`lyingSince`). */
    down: {} as Record<string, number>,
  };
  const memory = (id: string): Memory => state.members[id] ??= {
    target: null, region: null, corner: null, spot: null, opening: null, down: null,
  };

  /**
   * The foes in the fight: those worth fighting (`worthFighting`) seen, last seen within `engage`
   * of a standing member, in the order sensed.
   */
  const threat = (view: TeamView, standing: readonly MemberView[]): SensedBody[] => view.others.filter(other => {
    const known = state.known[other.id];
    return worthFighting(other, state.down, view.time) && known !== undefined
      && (battle || standing.some(member => distance(member.at, known.at) <= POLICY.engage));
  });

  /** The nearest of `foes` within `metres` of `member` that it sees, or none. */
  const nearest = (member: MemberView, foes: readonly SensedBody[], metres: number): SensedBody | null => {
    let best: SensedBody | null = null;
    let gap = metres;
    for (const foe of foes) {
      const d = distance(member.at, foe.at);
      if (d <= gap && level.sees(member.at, foe.at, SIGHT_METRES)) {
        gap = d;
        best = foe;
      }
    }
    return best;
  };

  /** The latest point on the way in `clear` or more from every foe of `foes`, else the first. */
  const rallyFrom = (foes: readonly SensedBody[]): GroundPoint | null => {
    for (let i = state.way.length - 1; i >= 0; i--) {
      const at = state.way[i]!;
      if (foes.every(foe => distance(at, state.known[foe.id]!.at) >= POLICY.clear)) return { x: at.x, z: at.z };
    }
    const first = state.way[0];
    return first ? { x: first.x, z: first.z } : null;
  };

  /** Whether `member`'s legs have been out of its navigator's hands for `POLICY.down`. */
  const isDown = (member: MemberView, time: number): boolean => {
    const since = memory(member.id).down;
    return since !== null && time - since >= POLICY.down;
  };

  /** The member who leads: the one leading while it stands on its feet, else the first standing that does, else the first standing. */
  const leaderOf = (view: TeamView, standing: readonly MemberView[]): MemberView | undefined => {
    const current = standing.find(member => member.id === state.leader);
    if (current && !isDown(current, view.time)) return current;
    return standing.find(member => !isDown(member, view.time)) ?? current ?? standing[0];
  };

  /** What the team reads at a look: the foes it sees, the fight, what it does about it, and whom each member fights. */
  const look = (view: TeamView, standing: readonly MemberView[], leader: MemberView) => {
    for (const other of view.others) {
      const known = state.known[other.id];
      if (!other.fighting) {
        // A foe of the fight that falls keeps the fight going.
        if (known) {
          delete state.known[other.id];
          state.since = view.time;
        }
        continue;
      }
      if (standing.some(member => level.sees(member.at, other.at, SIGHT_METRES))) {
        if (battle && known && other.life < known.life) state.since = view.time;
        state.known[other.id] = { at: { x: other.at.x, z: other.at.z }, time: view.time, life: other.life };
      } else if (known && view.time - known.time > POLICY.forget) delete state.known[other.id];
    }
    const foes = threat(view, standing);
    const was = state.mode;
    const stalled = was === "fight" && view.time - state.since > POLICY.stall;
    if (battle && level.exit(leader.at, leader.radius)) {
      state.mode = "exit";
    } else if (!foes.length) {
      state.mode = "explore";
      state.stalled = false;
      const last = state.way.at(-1);
      if (!last || distance(last, leader.at) >= POLICY.crumb) {
        state.way.push({ x: leader.at.x, z: leader.at.z });
        if (state.way.length > POLICY.crumbs) state.way.shift();
      }
    } else if (battle) {
      if (was !== "fight" || stalled) state.since = view.time;
      state.mode = "fight";
    } else {
      if (stalled) state.stalled = true;
      const strength = standing.reduce((sum, member) => sum + member.vitality, 0);
      const winnable = strength >= POLICY.odds * foes.length;
      const rally = was === "retreat" ? state.rally : rallyFrom(foes);
      if (winnable && !state.stalled) {
        if (was !== "fight") state.since = view.time;
        state.mode = "fight";
      } else if (!winnable && rally && (was === "retreat" ? distance(leader.at, rally) > POLICY.crumb : state.retreats < POLICY.retreats)) {
        if (was !== "retreat") {
          state.retreats++;
          state.rally = rally;
        }
        state.mode = "retreat";
      } else state.mode = "push";
    }
    if (state.mode !== was) {
      state.goal = null;
      state.waiting = false;
    }
    // Fighting, the members fit to fight are spread over the foes they see; any other strikes only a foe upon it.
    const fit = state.mode === "fight" ? standing.filter(member => battle || member.vitality >= POLICY.hurt) : [];
    const rethink = battle && view.time - state.since >= POLICY.rethink;
    const given = spread(fit.map(member => {
      const current = memory(member.id).target;
      let seen = foes.filter(foe => level.sees(member.at, foe.at, SIGHT_METRES));
      if (battle && !rethink && seen.some(foe => !foe.down)) seen = seen.filter(foe => !foe.down);
      if (battle && stalled && seen.length > 1) seen = seen.filter(foe => foe.id !== current);
      return { id: member.id, at: member.at, current, seen };
    }));
    for (const member of standing) {
      const foe = fit.includes(member)
        ? given.get(member.id)
        : nearest(member, view.others.filter(other => worthFighting(other, state.down, view.time)), POLICY.upon);
      const mind = memory(member.id);
      mind.target = foe?.id ?? null;
      // Check the line of attack as delivery does. Only the walk around cover needs
      // the body's full clearance. A fighter can strike past a corner it cannot walk through.
      mind.corner = null;
      if (battle && foe && !level.passes(member.at, foe.at, 0)) {
        const path = level.route(member.at, foe.at, member.radius);
        if (path.length > 1) mind.corner = path[0]!;
      }
      // Aim high against standing foes when the kit allows it, even during preparation
      // when the strike leaves the menu. Let the Mind approach fallen foes until progress stalls.
      const press = battle && foe && !mind.corner && (!foe.down || rethink);
      mind.region = press && !rethink ? member.kit?.flatMap(entry => entry.regions)
        .find(region => region.kind === "mark" && region.mark === "high") ?? null : null;
      mind.spot = press ? strikeSpot(member, foe, mind.region) : null;
    }
  };

  /** The leader's way on: the edge of what is explored, or the exit once seen; exploring, it waits while another lags. */
  const explore = (view: TeamView, leader: MemberView, standing: readonly MemberView[]): MovementRequest | null => {
    if (state.mode === "explore") {
      // A member whose navigator cannot get it on, or whose legs it does not have, is not waited for.
      const coming = standing.filter(member => member !== leader && !isDown(member, view.time)
        && member.navigation?.status !== "unreachable" && member.navigation?.status !== "stalled");
      const farthest = coming.reduce((most, member) => Math.max(most, distance(member.at, leader.at)), 0);
      if (state.waiting ? farthest > POLICY.together : farthest > POLICY.apart) {
        state.waiting = true;
        return null;
      }
      state.waiting = false;
    }
    const status = state.goal ? reportOf(leader, placeMovement(state.goal, ARRIVAL.explored))?.status : undefined;
    // A goal its navigator gives up on is dropped for a step, so that the one asked next is a new request to it.
    if (status === "unreachable" || status === "stalled") {
      state.goal = null;
      return null;
    }
    if (!state.goal || arrived(leader, state.goal, ARRIVAL.explored)) {
      state.goal = roomy(level, level.frontier(leader.at, leader.radius), leader.radius);
    }
    return state.goal ? placeMovement(state.goal, ARRIVAL.explored) : null;
  };

  /** A finisher may stand inside a fallen body's clearance. If routing failed, let the
   * member leave that footprint on the way to its next opponent or the exit. */
  const pastFallen = (view: TeamView, member: MemberView, move: MovementRequest | null): MovementRequest | null => {
    if (!battle || !move || move.kind === "direct") return move;
    const { status, request } = member.navigation ?? {};
    const fallen = view.others.filter(foe => !foe.fighting);
    const leaving = request?.kind === "place" ? fallen.find(foe => foe.id === request.by) : null;
    const blocked = status === "unreachable" || status === "stalled";
    if (!leaving && !blocked && status !== "stopped") return move;
    // Overlapping footprints can trap a fighter even when the nearest one is clear.
    const body = !blocked && leaving && distance(member.at, leaving.at) <= member.reach ? leaving
      : nearest(member, fallen.filter(foe => foe !== leaving), member.reach);
    if (!body) return move;
    if (move.kind === "place") return { ...move, by: body.id };
    const foe = view.others.find(other => other.id === move.focus);
    if (!foe) return move;
    if (distance(member.at, foe.at) <= move.far) {
      // Inside combat range the Mind takes the last step. Retry that step if it
      // ran into a fallen body, rather than sending the already reached approach.
      return blocked && request?.kind === "place" && !member.actions?.some(action => action.target.kind === "body")
        ? { ...request, by: body.id } : move;
    }
    const at = onBearing(foe.at, bearingOf(foe.at, member.at), move.near);
    return { kind: "place", points: [at], near: move.far - move.near, by: body.id };
  };

  /** Where `member` goes now. */
  const movement = (view: TeamView, member: MemberView, leader: MemberView, standing: readonly MemberView[]): MovementRequest | null => {
    const mind = memory(member.id);
    const back = state.rally ? placeMovement(state.rally, ARRIVAL.post) : null;
    switch (state.mode) {
      case "explore": case "push": return member === leader ? explore(view, leader, standing) : approach(leader.id, POLICY.trail);
      case "exit": return placeMovement(level.exit(member.at, member.radius)!, ARRIVAL.point);
      case "retreat": return back;
      case "fight": {
        if (member.vitality < POLICY.hurt && back) return back;
        if (mind.corner) return placeMovement(mind.corner);
        if (mind.target && mind.spot) {
          const { route, near, by } = mind.spot;
          return { kind: "place", points: (route ?? [mind.spot]).map(({ x, z }) => ({ x, z })), near, by: by ?? mind.target };
        }
        if (mind.target) return approach(mind.target, member.reach);
        // One that sees no foe goes to where the nearest was last seen.
        let goal: GroundPoint | null = null;
        let gap = Infinity;
        for (const foe of threat(view, standing)) {
          const at = state.known[foe.id]!.at;
          const d = distance(member.at, at);
          if (d < gap) {
            gap = d;
            goal = at;
          }
        }
        return goal ? placeMovement(goal, ARRIVAL.lastSeen) : approach(leader.id, POLICY.trail);
      }
      default: {
        const unknown: never = state.mode;
        throw new Error(`no mode ${JSON.stringify(unknown)}`);
      }
    }
  };

  /** What `member` is doing, in a word or two. */
  const task = (member: string): string => {
    const leads = state.leader === member;
    switch (state.mode) {
      case "explore": return leads ? state.waiting ? "regrouping" : "exploring" : "following";
      case "exit": return "exiting";
      case "fight": return state.members[member]?.target && !state.members[member]?.corner ? "fighting" : "closing in";
      case "retreat": return "drawing back";
      case "push": return leads ? "pushing on" : "following";
      default: {
        const unknown: never = state.mode;
        throw new Error(`no mode ${JSON.stringify(unknown)}`);
      }
    }
  };

  return {
    state,
    decide(view: TeamView) {
      lyingSince(state.down, view, level);
      const standing = view.members;
      const orders = new Map<string, Orders>();
      for (const member of standing) {
        const mind = memory(member.id);
        if (member.navigation?.status !== "unavailable") mind.down = null;
        else mind.down ??= view.time;
      }
      const leader = leaderOf(view, standing);
      if ((leader?.id ?? null) !== state.leader) {
        state.leader = leader?.id ?? null;
        state.goal = null;
      }
      if (!leader) return orders;
      if (view.look) look(view, standing, leader);
      for (const member of standing) {
        const mind = memory(member.id);
        const request = pastFallen(view, member, movement(view, member, leader, standing));
        const move = throughDoors(mind, member, request, view, level);
        if (mind.corner || state.mode === "exit") {
          orders.set(member.id, { move, face: null, firm: true });
          continue;
        }
        const target = mind.target === null ? null : view.others.find(other => other.id === mind.target) ?? null;
        // Fighting fit, a member faces its foe; otherwise it faces the way it goes and strikes what is upon it.
        const fighting = state.mode === "fight" && (battle || member.vitality >= POLICY.hurt);
        const facing = mind.spot ? { x: sin(mind.spot.face), z: cos(mind.spot.face) }
          : target && fighting ? direction(member.at, target.at) : null;
        // Keep walking into the opening when no blow has started. Let a blow under way
        // finish even if it carries the fighter away from the original spot.
        if (mind.spot && distance(member.at, mind.spot) > mind.spot.near
          && !member.actions?.some(action => action.target.kind === "body")) {
          orders.set(member.id, { move, face: facing, firm: true });
          continue;
        }
        orders.set(member.id, {
          move, face: facing,
          ...(target?.fighting ? { foe: target.id, ...(battle && (!target.down || mind.spot) ? { firm: true } : {}),
            ...(mind.region && !target.down ? { region: mind.region } : {}) } : {}),
        });
      }
      return orders;
    },
    report(member: string) {
      return { target: state.members[member]?.target ?? null, task: task(member) };
    },
  };
}

/** A level-clearer leads every party member free of a person's orders. */
export const CLEARER = commanderEntry<{ readonly kind: "clearer" }>({
  label: "Level-clearer (AI + your orders)", sides: ["party"], defaults: { kind: "clearer" }, keys: { kind: true }, faults: () => [],
  create: host => partyCommander(host, { picks: true, automatic: clearLevel(host) }),
});
