import { deliver } from "./delivery.ts";
import { explicitEntry, type CommanderEntry, type CommanderConfig } from "./kind.ts";
import { cos, sin } from "../../core/math/real.ts";
import { directMovement, placeMovement, type GroundPoint, type MovementRequest } from "../../skills/framework/movement.ts";
import { STAND_ORDERS, type Orders } from "../orders.ts";
import { travelSpeed, type Going } from "../../skills/locomotion/shared/travel.ts";
import type { Command, DrawnRoute, StrikeChoice, TeamOrder } from "./commands.ts";
import {
  ARRIVAL, TRAIL_METRES, follow, arrived, direction, distance, lyingSince, reportOf, throughDoors, worthFighting, type Opening,
} from "./goals.ts";
import type {
  Commander, ExplicitCommander, ExplicitMemberView, ExplicitTeamView, MemberReport, Objective, SensedBody, TeamDecision, TeamHost,
} from "./team.ts";

/**
 * How far a member sees a foe along a clear line, m: the one its order locks, `locked`; and one it
 * takes on by itself and keeps fighting, `pick`: only a foe upon it.
 */
const PARTY_SIGHT = Object.freeze({ locked: 12, pick: 2 });
/**
 * Where several members sent to one floor point stand, m: the point, then eight bearings on each
 * of these rings about it, no two slots nearer than `apart`.
 */
const SLOTS = Object.freeze({ apart: 1.3, rings: [1.4, 2.8] });
/**
 * When a member sent with others to one point stands where it is short of its slot: within
 * `metres` of the slot, with a companion already standing within `metres` of it, having come no
 * `headway` m nearer the slot for `seconds` s. Slots `SLOTS.apart` apart are narrower than the room
 * a walker keeps from another body, so a slot behind one stood in is reached only round it.
 */
const CROWDED = Object.freeze({ metres: 2.5, headway: 0.1, seconds: 3 });

const IDLE: TeamOrder = Object.freeze({ kind: "idle" });

/** An idle party member can take on the nearest visible threat or keep the one already assigned. */
function defend(at: GroundPoint, current: string | null, seen: readonly SensedBody[]): Extract<Objective, { kind: "engage" }> | null {
  const nearest = seen.reduce<SensedBody | undefined>((best, foe) =>
    !best || distance(foe.at, at) < distance(best.at, at) ? foe : best, undefined);
  const foe = seen.find(other => other.id === current) ?? nearest;
  return foe ? { kind: "engage", foe: foe.id } : null;
}

/** Going straight ahead on open ground, with nothing to stop for: where a gait's top speed is read (`travelSpeed`). */
const UNHINDERED: Readonly<Going> = Object.freeze<Going>({
  way: [1, 0],
  left: Infinity,
  corners: [],
  gone: 0,
  on: 0,
  ceiling: Infinity,
  near: 0,
});

/** What `of` names of how to strike, and nothing it leaves out. */
const choiceOf = (of: StrikeChoice): StrikeChoice => ({ ...(of.skill === undefined ? {} : { skill: of.skill }),
  ...(of.limb === undefined ? {} : { limb: of.limb }), ...(of.region === undefined ? {} : { region: structuredClone(of.region) }) });

/** What the party remembers of a member. */
interface Memory {
  /** The foe it fights, by id. */
  target: string | null;
  /** Where it last saw the foe its order locks. */
  lastSeen: GroundPoint | null;
  /** Its standing order; a drawn route's is shared with every member sent along it, and grows while it is drawn. */
  order: TeamOrder;
  /** Where along a drawn route it resumes after a door. */
  routeStart: number;
  /** The door it is on its way to open. */
  opening: Opening | null;
  /** Where it was last sent, which it holds once there; null follows the leader. The leader's stays null. */
  post: GroundPoint | null;
  /** Its order was dropped or replaced, and it plans afresh at the next step. */
  replan: boolean;
  /** The way its person turned it to face, where it fights nobody; null leaves its facing to its Mind. */
  facing: GroundPoint | null;
  /** Where it stands at the end of the drawn route it walks, once the route is drawn: its slot about the route's last point. */
  end: GroundPoint | null;
  /** Near its slot, the nearest it has come and when it came so near, s; null farther off. */
  headway: { nearest: number; since: number } | null;
}

/** **The party's config**: whether a member takes on a foe it sees untold (`picks`, the default), or fights only the foe it is told to. */
export interface PartyConfig {
  readonly kind: "party";
  readonly picks?: boolean;
}

/** Only free members are passed to the autonomous policy through the narrow view. */
export function partyEntry<C extends CommanderConfig>(entry: CommanderEntry<C, Commander>): CommanderEntry {
  return explicitEntry<C>({ ...entry, create: (host, config) =>
    partyCommander(host, { picks: true, automatic: deliver(host, entry.create(host, config)) }) });
}

/**
 * **A person's party**: the leader (the team's first member) goes where its person steers; the
 * others follow it at `TRAIL_METRES` or hold where they were last sent. Each fights the foe its
 * order locks, struck as the order names (`StrikeChoice`), or, with nowhere to go (`picking`), the
 * nearest foe upon it; sent somewhere, it fights nobody on the way. Members sent to one point, or
 * along one drawn route, take slots about its end, no faster than the slowest of them goes
 * (`travelSpeed`), so that they arrive together; a member whose
 * way is shut by a door goes to open it first. A person's command (`Command`) replaces what the
 * members selected were doing; the person's keys steer one member (`ExplicitTeamView.lead`), and
 * the keys steering it drop any order but a foe's.
 *
 * The whole party looks together. Where it has an automatic Commander, that Commander leads
 * the members without a live order or steering, taking them back as each order ends.
 */
function partyCommander(host: TeamHost, { picks, automatic }: { picks: boolean; automatic: ExplicitCommander | null }): ExplicitCommander {
  const { level } = host;
  // Whom the person's commands go to (`selected`), by id: null, everybody, until the person selects.
  // When each foe lying down went down, by id (`lyingSince`).
  const state = { members: {} as Record<string, Memory>, leader: null as string | null, notice: "", selected: null as string[] | null,
    down: {} as Record<string, number>,
    // The last decision's automatic members, for their reports and a fresh look on handback.
    assistance: automatic ? { commander: automatic.state, members: [] as string[] } : null };
  const memory = (id: string): Memory => state.members[id] ??= {
    target: null,
    lastSeen: null,
    order: IDLE,
    routeStart: 0,
    opening: null,
    post: null,
    replan: false,
    facing: null,
    end: null,
    headway: null,
  };

  /** The members the person's commands go to, in the team's order. */
  const chosen = (view: ExplicitTeamView): ExplicitMemberView[] =>
    view.members.filter(member => state.selected === null || state.selected.includes(member.id));
  /** The member the keys steer: the one selected, or the leader where several are. */
  const steered = (view: ExplicitTeamView): ExplicitMemberView => {
    const selected = chosen(view);
    return selected.length === 1 ? selected[0]! : view.members[0]!;
  };
  /**
   * The ceiling of a member on `order`, m/s: of those sent with it (`together`) and going there still,
   * the slowest's top speed by the fastest of its gaits (`travelSpeed`); none where it goes alone, or
   * where none states its gaits.
   */
  const ceiling = (view: ExplicitTeamView, order: TeamOrder): number | undefined => {
    const sent = order.kind === "move" || order.kind === "force" ? order.together : undefined;
    if (!sent) return undefined;
    let pace = Infinity;
    let going = 0;
    for (const member of view.members) {
      const mind = memory(member.id);
      const its = mind.order;
      if (!member.fighting || (its.kind !== "move" && its.kind !== "force") || its.together !== sent) continue;
      going++;
      if (member.gaits?.length) pace = Math.min(pace, Math.max(...member.gaits.map((gait) => travelSpeed(gait, UNHINDERED))));
    }
    return going > 1 && Number.isFinite(pace) ? pace : undefined;
  };

  /**
   * The point itself for the first member sent to it, then the first of eight bearings on each ring
   * of `SLOTS`, nearest first, that is floor within sight of it and clear of every slot already
   * given. Each slot is recorded in `taken`.
   */
  const slot = (point: GroundPoint, radius: number, taken: GroundPoint[]): GroundPoint => {
    const free = (at: GroundPoint) => taken.every(other => distance(other, at) >= SLOTS.apart);
    let chosen: GroundPoint | null = free(point) ? { x: point.x, z: point.z } : null;
    for (const ring of SLOTS.rings) for (let i = 0; i < 8 && !chosen; i++) {
      const at = { x: point.x + sin(i * Math.PI / 4) * ring, z: point.z + cos(i * Math.PI / 4) * ring };
      if (free(at) && level.fits(at, radius) && level.passes(point, at, radius)) chosen = at;
    }
    const given = chosen ?? { x: point.x, z: point.z };
    taken.push(given);
    return given;
  };

  /**
   * The slots about `point` for `members` sent together (`slot`, each fitting the widest of them),
   * the member nearest the point given the slot farthest from where they all are: the first there
   * goes deepest, so that none comes in through a slot already stood in. Ties go in the team's order.
   */
  const slotsFor = (point: GroundPoint, members: readonly ExplicitMemberView[]): Map<string, GroundPoint> => {
    const radius = members.reduce((most, member) => Math.max(most, member.radius), 0);
    const taken: GroundPoint[] = [];
    const places = members.map(() => slot(point, radius, taken));
    let cx = 0;
    let cz = 0;
    for (const member of members) {
      cx += member.at.x / members.length;
      cz += member.at.z / members.length;
    }
    const from = { x: cx, z: cz };
    const byDepth = places.map((_, i) => i).sort((a, b) => distance(places[b]!, from) - distance(places[a]!, from) || a - b);
    const byNear = members.map((_, i) => i).sort((a, b) => distance(members[a]!.at, point) - distance(members[b]!.at, point) || a - b);
    const given = new Map<string, GroundPoint>();
    byNear.forEach((member, k) => given.set(members[member]!.id, places[byDepth[k]!]!));
    return given;
  };

  /**
   * Whether `member`, sent with others to one point, is to stand where it is (`CROWDED`): near its
   * slot, a companion already standing near it, and no nearer the slot for a while.
   */
  const crowded = (view: ExplicitTeamView, member: ExplicitMemberView, mind: Memory, order: TeamOrder & { kind: "move" }): boolean => {
    const off = distance(member.at, order.destination);
    const sent = order.together;
    if (!sent || off > CROWDED.metres) {
      mind.headway = null;
      return false;
    }
    if (!mind.headway || off < mind.headway.nearest - CROWDED.headway) {
      mind.headway = { nearest: off, since: view.time };
      return false;
    }
    if (view.time - mind.headway.since < CROWDED.seconds) return false;
    return view.members.some(other => other.id !== member.id && other.fighting && sent.includes(other.id)
      && memory(other.id).order.kind !== "move" && distance(other.at, member.at) <= CROWDED.metres);
  };

  /**
   * Whether `member` takes on a foe by itself: its config lets it (`PartyConfig.picks`), and the
   * person has it doing nothing (`idle`) or holding a post (`hold`), with the keys not steering it.
   * Sent somewhere, its mind leaves the way only for a blow coming.
   */
  const picking = (view: ExplicitTeamView, member: ExplicitMemberView, order: TeamOrder): boolean =>
    picks && ((!automatic && order.kind === "idle") || order.kind === "hold") && !(view.lead?.keys && member.id === steered(view).id);

  /**
   * Which foe `member` fights: the one its order locks, or, where it is picking (`picking`), the
   * nearest it can see within `PARTY_SIGHT.pick` that is worth fighting (`worthFighting`).
   */
  const choose = (view: ExplicitTeamView, member: ExplicitMemberView): void => {
    const mind = memory(member.id);
    const order = mind.order;
    const at = member.at;
    if (order.kind === "lock") {
      const locked = view.others.find(other => other.id === order.target);
      const fighting = locked?.fighting && (!automatic || worthFighting(locked, state.down, view.time));
      if (fighting && level.sees(at, locked.at, PARTY_SIGHT.locked)) {
        mind.target = locked.id;
        mind.lastSeen = { x: locked.at.x, z: locked.at.z };
        return;
      }
      // Pursue the last observed position, never a hidden moving body.
      if (fighting && mind.lastSeen && distance(at, mind.lastSeen) > ARRIVAL.lastSeen &&
        level.route(at, mind.lastSeen, member.radius).length > 0) {
          mind.target = null;
          return;
        }
      mind.order = IDLE;
      mind.replan = true;
      mind.lastSeen = null;
    }
    if (!picking(view, member, mind.order)) {
      mind.target = null;
      return;
    }
    const seen = view.others.filter(foe => worthFighting(foe, state.down, view.time) && level.sees(at, foe.at, PARTY_SIGHT.pick));
    mind.target = defend(at, mind.target, seen)?.foe ?? null;
  };

  /**
   * Where the person sends or steers this member, or the post or leader it returns to.
   */
  const movement = (view: ExplicitTeamView, member: ExplicitMemberView, mind: Memory): MovementRequest | null => {
    const lead = view.lead;
    const order = mind.order;
    const leader = view.members[0]!;
    const leads = member.id === leader.id;
    if (lead?.keys && member.id === steered(view).id) {
      // Steered, it drops where it was going; a companion keeps to where the keys leave it.
      if (order.kind !== "idle" && order.kind !== "lock") mind.order = IDLE;
      if (!leads) mind.post = { x: member.at.x, z: member.at.z };
      return lead.keys.x || lead.keys.z ? directMovement(lead.keys.x, lead.keys.z) : null;
    }
    if (order.kind === "force") {
      const points = order.route.points;
      const last = points.at(-1);
      if (!last) return null;
      const end = mind.end ?? last;
      if (!order.route.drawing && arrived(member, end, ARRIVAL.point)) {
        mind.order = IDLE;
        if (!leads) mind.post = { ...end };
        return null;
      }
      const past = end.x === last.x && end.z === last.z ? [] : [{ ...end }];
      return { kind: "place", points: [...points.slice(mind.routeStart).map(point => ({ ...point })), ...past], near: ARRIVAL.point };
    }
    if (order.kind === "hold") return placeMovement(order.at, ARRIVAL.post);
    if (mind.target) return null;
    if (order.kind === "regroup") {
      if (leader.fighting && distance(member.at, leader.at) > TRAIL_METRES) return follow(leader.id);
      mind.order = IDLE;
      return null;
    }
    if (order.kind === "follow") {
      if (view.members.find(other => other.id === order.member)?.fighting) return follow(order.member);
      mind.order = IDLE;
      return null;
    }
    if (order.kind === "lock" && mind.lastSeen) return placeMovement(mind.lastSeen, ARRIVAL.lastSeen);
    if (order.kind === "move") {
      if (arrived(member, order.destination, ARRIVAL.point)) {
        mind.order = IDLE;
        if (!leads) mind.post = { ...order.destination };
        return null;
      }
      if (crowded(view, member, mind, order)) {
        mind.order = IDLE;
        if (!leads) mind.post = { x: member.at.x, z: member.at.z };
        return null;
      }
      return placeMovement(order.destination, ARRIVAL.point);
    }
    if (leads || automatic) return null;
    if (mind.post) return placeMovement(mind.post, ARRIVAL.post);
    return leader.fighting ? follow(leader.id) : null;
  };

  /** What `order` has a member doing, in a word or two: what it was told, or does untold, at its `post` or none, whether it `leads`. */
  const task = (order: TeamOrder, { post, leads }: { readonly post: GroundPoint | null; readonly leads: boolean }): string => {
    switch (order.kind) {
      case "idle": return post ? "holding" : leads ? "standing" : "with you";
      case "lock": return "fighting";
      case "move": return "moving";
      case "force": return order.route.points.length ? "force-moving" : post ? "holding" : leads ? "standing" : "with you";
      case "hold": return "holding fast";
      case "regroup": return "regrouping";
      case "follow": return "following";
      default: {
        const unknown: never = order;
        throw new Error(`no task for ${JSON.stringify(unknown)}`);
      }
    }
  };

  /** `member` given `order`, and `post`, in place of what it was doing: it plans afresh. */
  const ordered = (member: ExplicitMemberView, order: TeamOrder, post: GroundPoint | null = null): Memory => {
    const mind = memory(member.id);
    mind.order = order;
    mind.post = post;
    mind.end = null;
    mind.headway = null;
    mind.replan = true;
    state.notice = "";
    return mind;
  };

  /** The way `from` turned by `turn` radians, from +z toward +x. */
  const turned = (from: GroundPoint, turn: number): GroundPoint => {
    const c = cos(turn);
    const s = sin(turn);
    return { x: from.x * c + from.z * s, z: from.z * c - from.x * s };
  };

  return {
    state,
    hear(command: Command, view: ExplicitTeamView) {
      state.leader ??= view.members[0]?.id ?? null;
      const members = chosen(view);
      const leader = view.members[0]?.id;
      switch (command.kind) {
        case "select":
          state.selected = view.members.filter(member => command.members.includes(member.id)).map(member => member.id);
          return;
        case "go": {
          const together = members.length > 1 ? { together: members.map(member => member.id) } : {};
          // Several sent to one floor point take the slots about it, or all but one crowd it for ever.
          const slots = "route" in command ? null : slotsFor(command.destination, members);
          for (const member of members) ordered(member, "route" in command ? { kind: "force", route: command.route, ...together }
            : { kind: "move", destination: slots!.get(member.id)!, ...together }).facing = null;
          return;
        }
        case "attack":
          for (const member of members) ordered(member, { kind: "lock", target: command.foe, ...choiceOf(command) }).facing = null;
          return;
        case "face":
          for (const member of members) {
            const mind = memory(member.id);
            if ("toward" in command) mind.facing = direction(member.at, command.toward);
            else {
              const from = mind.facing ?? (member.heading === null ? null : { x: sin(member.heading), z: cos(member.heading) });
              if (from) mind.facing = turned(from, command.turn);
            }
          }
          return;
        case "hold":
          for (const member of members) ordered(member, { kind: "hold", at: { x: member.at.x, z: member.at.z } });
          return;
        case "stop":
          // The leader keeps no post: it stands where it is untold.
          for (const member of members) {
            const post = member.id === leader ? null : { x: member.at.x, z: member.at.z };
            ordered(member, IDLE, post).facing = null;
          }
          return;
        case "regroup":
          // The leader is nobody's to call back.
          for (const member of members) if (member.id !== leader) ordered(member, automatic ? command : IDLE).facing = null;
          return;
        case "follow":
          for (const member of members) {
            if (member.id !== command.member) ordered(member, { kind: "follow", member: command.member }).facing = null;
          }
          return;
        default: {
          const unknown: never = command;
          throw new Error(`no command ${JSON.stringify(unknown)}`);
        }
      }
    },
    decide(view: ExplicitTeamView): TeamDecision {
      state.leader ??= view.members[0]?.id ?? null;
      lyingSince(state.down, view, level);
      let replanned = false;
      for (const member of view.members) {
        const mind = memory(member.id);
        const order = mind.order;
        if (order.kind === "lock" && !view.others.some(foe => foe.id === order.target && foe.fighting)) {
          mind.order = IDLE;
          mind.replan = true;
        }
        if (!mind.replan) continue;
        mind.replan = false;
        mind.target = null;
        mind.lastSeen = null;
        mind.opening = null;
        mind.routeStart = 0;
        replanned = true;
        if (mind.order.kind === "idle" && member.id === view.members[0]!.id) state.notice = "";
      }
      const looked = view.look || replanned;
      const standing = view.members.filter(member => member.fighting);
      // With nobody standing the fight is lost, and what the party last saw stands.
      if (looked && standing.length) {
        level.look(standing.map(member => member.at));
        for (const member of standing) choose(view, member);
      }
      // A drawn route, once drawn, has its end shared out as slots, in the team's order, among those sent along it.
      const ends = new Map<DrawnRoute, GroundPoint[]>();
      for (const member of view.members) {
        const mind = memory(member.id);
        const order = mind.order;
        if (order.kind !== "force" || order.route.drawing || !order.route.points.length) continue;
        const taken = ends.get(order.route) ?? [];
        ends.set(order.route, taken);
        if (mind.end) taken.push(mind.end);
      }
      for (const member of view.members) {
        const mind = memory(member.id);
        const order = mind.order;
        const taken = order.kind === "force" ? ends.get(order.route) : undefined;
        if (order.kind === "force" && taken && !mind.end) mind.end = slot(order.route.points.at(-1)!, member.radius, taken);
      }
      const orders = new Map<string, Orders>();
      const free: ExplicitMemberView[] = [];
      const steer = steered(view).id;
      const lead = view.lead;
      for (const member of view.members) {
        if (!member.fighting || member.fixed) {
          orders.set(member.id, STAND_ORDERS);
          continue;
        }
        const mind = memory(member.id);
        const move = throughDoors(mind, member, movement(view, member, mind), view, level);
        const status = move && reportOf(member, move)?.status;
        if (automatic && !(lead?.keys && member.id === steer)) {
          // A turn is complete within half a key turn. A hold lasts until explicitly cancelled.
          if (mind.facing && (member.heading === null ||
            mind.facing.x * sin(member.heading) + mind.facing.z * cos(member.heading) >= cos(Math.PI / 8))) mind.facing = null;
          if (mind.order.kind !== "hold" && (status === "stalled" || status === "unreachable")) {
            mind.order = IDLE;
            mind.opening = null;
            mind.target = null;
          }
          if (mind.order.kind === "idle" && !mind.facing) {
            free.push(member);
            continue;
          }
        }
        const target = mind.target === null ? null : view.others.find(other => other.id === mind.target) ?? null;
        // A plain attack assigns only the foe. A post or live steering still belongs to the player.
        const order = mind.order;
        const pace = ceiling(view, order);
        orders.set(member.id, {
          ...(move || !target?.fighting ? { move } : {}),
          face: mind.facing,
          ...(pace === undefined ? {} : { pace }),
          ...(member.id === steer && lead?.walk && move ? { walk: true as const } : {}),
          ...(target?.fighting ? { foe: target.id, ...(order.kind === "lock" && order.target === target.id ? choiceOf(order) : {}) } : {}),
        });
        if (move?.kind === "place") {
          if (mind.opening) state.notice = "Approaching door";
          else if (status === "unreachable") state.notice = "Destination unreachable";
          else if (status === "stalled") state.notice = "Movement stalled";
        }
      }
      const assistance = state.assistance;
      if (automatic && assistance) {
        const returned = free.some(member => !assistance.members.includes(member.id));
        assistance.members = free.map(member => member.id);
        // A fresh player order only replans its recipients. Handback needs a fresh team assignment.
        const plan = automatic.decide({ ...view, members: free, look: view.look || returned, lead: null });
        for (const [id, order] of plan.orders) orders.set(id, order);
        if (returned) state.notice = "";
      }
      return { orders, looked };
    },
    idle: () => false,
    report(member: string): MemberReport {
      const mind = state.members[member];
      const order = mind?.order ?? IDLE;
      const selected = state.selected === null || state.selected.includes(member);
      if (automatic && state.assistance?.members.includes(member)) {
        const { target, task } = automatic.report(member);
        return { target, task: `AI · ${task}`, selected, forced: false, drill: null };
      }
      const doing = task(order, { post: mind?.post ?? null, leads: member === state.leader });
      return { target: mind?.target ?? null, task: order.kind === "idle" && mind?.target ? "fighting" : doing, drill: null,
        forced: order.kind === "force", selected };
    },
    get notice() { return state.notice; },
  };
}

/** **A person's party** (`partyCommander`): the leader where its person steers, the others after it or where they were sent. */
export const PARTY = explicitEntry<PartyConfig>({
  label: "Led by you", sides: ["party"], defaults: { kind: "party" }, keys: { kind: true, picks: true },
  faults: (config) => config.picks === undefined || typeof config.picks === "boolean" ? [] : ["picks: true or false"],
  create: (host, config) => partyCommander(host, { picks: config.picks ?? true, automatic: null }),
});
