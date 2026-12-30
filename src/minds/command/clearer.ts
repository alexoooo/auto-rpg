import { commanderEntry, type Commander, type MemberView, type Objective, type TeamView } from "./commander.ts";
import type { GroundPoint } from "../../skills/framework/movement.ts";
import { ARRIVAL, arrived, distance, lyingSince, nearest, roomy, worthFighting } from "./goals.ts";
import { share, sharingFaults, type Sharing } from "./share.ts";
import type { SensedBody, TeamLevel } from "./senses.ts";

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
 * - otherwise it pushes on past its foes. Members below `hurt` withdraw to the rally point.
 * - exploring, the leader waits while another stands farther than `apart` from it, until each is
 *   within `together`; the others follow it; its way is remembered a point every
 *   `crumb`, the last `crumbs` of them;
 * - a leader whose legs have been out of its navigator's hands (down, or getting up) for `down`
 *   gives the lead to the next member standing.
 */
const POLICY = Object.freeze({ engage: 8, forget: 10, odds: 1, stall: 20, retreats: 2, clear: 12, hurt: 0.35,
  apart: 6, together: 3.5, crumb: 2, crumbs: 32, down: 3 });

/** What the party is doing: exploring, fighting, drawing back, pushing past its foes or leaving. */
type Mode = "explore" | "fight" | "retreat" | "push" | "exit";

/**
 * What a level-clearer remembers of a member: its share of the foes, by id,
 * and since when its legs have been out of its navigator's hands.
 */
interface Memory {
  foes: readonly string[];
  down: number | null;
}

/**
 * **A level-clearer**: a party that clears a Crypt level by itself. Its leader (the first member
 * standing on its feet) explores the edge of what the party has seen, and makes for the exit once
 * seen (`TeamLevel.frontier`), waiting for the others to close up; they follow it. A foe it sees
 * near joins the fight. It takes on a fight it can win (`POLICY.odds`), the foes shared out
 * among its members (`share`), a hurt member pulling back, until the fight stalls; it draws back the way it
 * came from one it cannot, a few times. Otherwise it pushes on past its foes.
 * In a battle it treats every living foe as a possible target and heads through
 * the exit when it opens.
 */
function clearLevel(level: TeamLevel, most: number, through: boolean): Commander {
  const battle = level.objective === "battle";
  const state = {
    members: {} as Record<string, Memory>,
    mode: "explore" as Mode,
    /** Each foe in the fight seen, by id: where and when it was last seen. */
    known: {} as Record<string, { foe: SensedBody; time: number }>,
    /** The unexplored place, or the exit, the leader is making for. */
    goal: null as GroundPoint | null,
    /** The leader's way so far, a point every `POLICY.crumb`, newest last, kept while no foe was near. */
    way: [] as GroundPoint[],
    /** Where the party draws back to. */
    rally: null as GroundPoint | null,
    /** How many times it has drawn back. */
    retreats: 0,
    /** Since when its fight has gone on with no foe falling. */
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
    foes: [], down: null,
  };

  /**
   * The foes in the fight: those worth fighting (`worthFighting`) seen, last seen within `engage`
   * of a standing member, in the order sensed.
   */
  const threat = (view: TeamView, standing: readonly MemberView[]): SensedBody[] =>
    Object.values(state.known).map(entry => entry.foe).filter(foe =>
      view.living.has(foe.id) && worthFighting(foe, state.down, view.time)
      && (battle || standing.some(member => distance(member.at, foe.at) <= POLICY.engage)));

  /** The latest point on the way in `clear` or more from every foe of `foes`, else the first. */
  const rallyFrom = (foes: readonly SensedBody[]): GroundPoint | null => {
    for (let i = state.way.length - 1; i >= 0; i--) {
      const at = state.way[i]!;
      if (foes.every(foe => distance(at, foe.at) >= POLICY.clear)) return { x: at.x, z: at.z };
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

  /** What the team reads at a look: the foes it sees, the fight, what it does about it, and each member's share of the foes. */
  const look = (view: TeamView, standing: readonly MemberView[], leader: MemberView) => {
    for (const [id, known] of Object.entries(state.known)) {
      if (!view.living.has(id)) {
        delete state.known[id];
        state.since = view.time;
      } else if (view.time - known.time > POLICY.forget) delete state.known[id];
    }
    for (const foe of view.others) {
      state.known[foe.id] = { foe: { ...foe, at: { ...foe.at } }, time: view.time };
    }
    const foes = threat(view, standing);
    const was = state.mode;
    if (battle && level.exit()) {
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
      state.mode = "fight";
    } else {
      if (was === "fight" && view.time - state.since > POLICY.stall) state.stalled = true;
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
    // Only members assigned to fight are given foes.
    const fit = state.mode === "fight" ? standing.filter(member => battle || member.vitality >= POLICY.hurt) : [];
    const visible = view.others.filter(foe => worthFighting(foe, state.down, view.time));
    const given = share(fit.map(member => ({ id: member.id, at: member.at, current: memory(member.id).foes,
      seen: visible.filter(foe => level.sees(member.at, foe.at, SIGHT_METRES)) })), most);
    for (const member of standing) {
      memory(member.id).foes = given.get(member.id)?.map(foe => foe.id) ?? [];
    }
  };

  /** The leader's way on: the edge of what is explored, or the exit once seen; exploring, it waits while another lags. */
  const explore = (view: TeamView, leader: MemberView, standing: readonly MemberView[]): GroundPoint | null => {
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
    const status = state.goal ? leader.navigation?.status : undefined;
    // A goal its navigator gives up on is dropped for a step, so that the one asked next is a new request to it.
    if (status === "unreachable" || status === "stalled") {
      state.goal = null;
      return null;
    }
    if (!state.goal || arrived(leader, state.goal, ARRIVAL.point)) {
      state.goal = roomy(level, level.frontier(leader.at, leader.radius), leader.radius);
    }
    return state.goal;
  };

  /** What `member` is doing, as the person is told it. */
  const task = (member: MemberView, leads: boolean): string => {
    switch (state.mode) {
      case "explore": return leads ? state.waiting ? "regrouping" : "exploring" : "following";
      case "exit": return "exiting";
      case "fight": return memory(member.id).foes.length ? "fighting" : "closing in";
      case "retreat": return "drawing back";
      case "push": return leads ? "pushing on" : "following";
      default: {
        const unknown: never = state.mode;
        throw new Error(`no mode ${JSON.stringify(unknown)}`);
      }
    }
  };

  /** Assign one team goal. Only the fighter decides which foe of its share to fight, and how to reach it. */
  const objective = (view: TeamView, member: MemberView, leader: MemberView, standing: readonly MemberView[]): Objective => {
    const leads = member === leader;
    const foes = memory(member.id).foes.filter(foe => view.living.has(foe));
    // The leader's way on is read first: whether it waits for the others is part of what it is doing.
    const on = leads && (state.mode === "explore" || state.mode === "push") ? explore(view, leader, standing) : null;
    const told = { task: `AI · ${task(member, leads)}` };
    const go = (to: GroundPoint | null, on = false): Objective =>
      to ? { ...told, kind: "go", to, ...on && { through: on } } : { ...told, kind: "hold", at: member.at, face: null };
    const followLeader = (): Objective => leads ? go(null) : { ...told, kind: "follow", member: leader.id };
    switch (state.mode) {
      case "explore": case "push": return leads ? go(on) : followLeader();
      case "exit": return go(level.exit(), through);
      case "retreat": return go(state.rally);
      case "fight": {
        if (member.vitality < POLICY.hurt && state.rally) return go(state.rally);
        if (foes.length) return { ...told, kind: "fight", foes };
        // One that sees no foe goes to where the nearest was last seen.
        const last = nearest(member.at, threat(view, standing));
        return last ? go(last.at) : followLeader();
      }
      default: {
        const unknown: never = state.mode;
        throw new Error(`no mode ${JSON.stringify(unknown)}`);
      }
    }
  };

  return {
    state, sight: SIGHT_METRES,
    command(view) {
      lyingSince(state.down, view, level);
      const standing = view.members;
      const objectives = new Map<string, Objective>();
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
      if (leader) {
        if (view.look) look(view, standing, leader);
        for (const member of standing) objectives.set(member.id, objective(view, member, leader, standing));
      }
      return objectives;
    },
  };
}

/** A level-clearer (`clearLevel`), whose members a person may order at any time, as under any Commander (`Team`). */
export const CLEARER = commanderEntry<{ readonly kind: "clearer"; readonly through?: boolean } & Sharing>({
  label: "Level-clearer (AI + your orders)", sides: ["party"], defaults: { kind: "clearer" },
  keys: { kind: true, foes: true, through: true },
  faults: ({ through, ...sharing }) => [...sharingFaults(sharing),
    ...through === undefined || typeof through === "boolean" ? [] : ["through: whether it goes on through the exit"]],
  create: (level, { foes = 1, through = false }) => clearLevel(level, foes, through),
});
