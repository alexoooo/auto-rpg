import { cos, sin } from "../../core/math/real.ts";
import { directMovement, placeMovement, type GroundPoint, type MovementRequest } from "../../skills/framework/movement.ts";
import type { Orders } from "../orders.ts";
import { travelSpeed, type Going } from "../../skills/locomotion/shared/travel.ts";
import type { Command, DrawnRoute, StrikeChoice, TeamOrder } from "./commands.ts";
import { ARRIVAL, FACED, TRAIL_METRES, UPON, arrived, direction, distance, foeUpon, follow } from "./goals.ts";
import { reportOf, throughDoors, type Opening } from "./doors.ts";
import type { MemberSense, TeamLevel, TeamSenses } from "./senses.ts";

/** How far a member sees the foe it is told to fight, along a clear line, m. */
const LOCK_SIGHT = 12;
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

/** How far ahead of a member the keys are taken to send it, m: past a door from as far as it opens. */
const STEERED = 3;

/**
 * The fastest the keys have a member go, m/s. A way with no end has nothing to slow for: unbounded, it gains speed until it falls.
 * At this it seldom falls as the keys change, and a faster one comes no farther for its turns.
 */
const STEERED_PACE = 2;

/** How long a member let go by the keys takes to come to a stand, s. */
const COAST = 1.5;

/** What is remembered of a member. */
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
  /** Where its person left it, the post it keeps when nothing calls it away; null for none. */
  post: GroundPoint | null;
  /** When the keys last had it go, s; null for never. */
  walked: number | null;
  /** Its order was replaced, and it plans afresh at the next step. */
  replan: boolean;
  /** The way its person turned it to face, where it fights nobody; null leaves its facing to its Mind. */
  facing: GroundPoint | null;
  /** Where it stands at the end of the drawn route it walks, once the route is drawn: its slot about the route's last point. */
  end: GroundPoint | null;
  /** Near its slot, the nearest it has come and when it came so near, s; null farther off. */
  headway: { nearest: number; since: number } | null;
}

/** What a member does as its person told it, this step. */
export interface Told {
  readonly orders: Orders;
  /**
   * Whether it is done with (it has turned as it was told), or its navigator cannot carry it out: it
   * gives way as soon as something else calls the member, and stands until then.
   */
  readonly over: boolean;
  /** Where it is sent: its order's point, its drawn route's end, or `STEERED` m on the way the keys steer it; null, nowhere. */
  readonly to: GroundPoint | null;
  /** What to tell the person of the walk it asks, or "". */
  readonly notice: string;
}

/**
 * **What a person has told each member of a team**, until it is done or cancelled: selected, sent to a
 * point or along a drawn route, set on a foe, turned, held, or steered by the keys. It leads
 * nobody: a member told nothing is left out (`step`), and what that one does is another's to say (`Team`).
 */
export interface PlayerOrders {
  /** Its memory: plain data, saved and loaded whole. */
  readonly state: object;
  /** The person's command, heard at once and carried out on the members selected. */
  hear(command: Command, team: TeamSenses): void;
  /** What each member told something does this step, by id, and whether the team is to look: its host has it look, or an order is new. */
  step(team: TeamSenses): { readonly told: ReadonlyMap<string, Told>; readonly looked: boolean };
  /** Drop what `member` was told. */
  drop(member: string): void;
  /** Where the person left `member`, or null. */
  post(member: string): GroundPoint | null;
  /**
   * The foe `member` was told to fight and does, what it was told, in a word or two, and whether that
   * is a drawn route; null where it has no order.
   */
  report(member: string): { readonly task: string; readonly forced: boolean } | null;
  /** Whether the person's commands go to `member`. */
  selected(member: string): boolean;
  /** The member the person's live input steers, by id: the one selected, or the leader where several are. */
  steered(team: TeamSenses): string;
}

/**
 * A person's orders to a team on `level`. A member set on a foe goes after it while it is seen, then
 * to where it last was, and strikes it as the order names (`StrikeChoice`); one holding, or walked by
 * the keys, fights only the nearest foe upon it (`foeUpon`); one sent somewhere fights nobody on the way. Members sent to
 * one point, or along one drawn route, take slots about its end, no faster than the slowest of them
 * goes (`travelSpeed`), so that they arrive together; a member whose way is shut by a door goes to
 * open it first. The live input steers one member (`TeamSenses.lead`): its keys drop any order of its but
 * a foe's, and pointing it, where nobody else leads it, drops that too.
 */
export function playerOrders(level: TeamLevel): PlayerOrders {
  // Whom the person's commands go to (`selected`), by id: null, everybody, until the person selects.
  const state = { members: {} as Record<string, Memory>, selected: null as string[] | null };
  const memory = (id: string): Memory => state.members[id] ??= {
    target: null,
    lastSeen: null,
    order: IDLE,
    routeStart: 0,
    opening: null,
    post: null,
    walked: null,
    replan: false,
    facing: null,
    end: null,
    headway: null,
  };

  /** The members the person's commands go to, in the team's order. */
  const chosen = (view: TeamSenses): MemberSense[] =>
    view.members.filter(member => state.selected === null || state.selected.includes(member.id));
  /** The member the live input steers (`PlayerOrders.steered`). */
  const steered = (view: TeamSenses): MemberSense => {
    const selected = chosen(view);
    return selected.length === 1 ? selected[0]! : view.members[0]!;
  };
  /**
   * The ceiling of a member on `order`, m/s: of those sent with it (`together`) and going there still,
   * the slowest's top speed by the fastest of its gaits (`travelSpeed`); none where it goes alone, or
   * where none states its gaits.
   */
  const ceiling = (view: TeamSenses, order: TeamOrder): number | undefined => {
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
  const slotsFor = (point: GroundPoint, members: readonly MemberSense[]): Map<string, GroundPoint> => {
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
  const crowded = (view: TeamSenses, member: MemberSense, mind: Memory, order: TeamOrder & { kind: "move" }): boolean => {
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

  /** Whether the person alone points `member` now: it then walks only as the keys say. */
  const pointing = (view: TeamSenses, member: MemberSense): boolean =>
    !!view.lead?.aim && !view.lead.auto && member.id === steered(view).id;
  /** Whether the live input walks `member` now, or stands it still. */
  const steering = (view: TeamSenses, member: MemberSense): boolean =>
    !!view.lead?.keys && member.id === steered(view).id || pointing(view, member);

  /** Which foe `member` fights: the one it is set on, or, holding or walked by the keys, one upon it (`foeUpon`). */
  const choose = (view: TeamSenses, member: MemberSense): void => {
    const mind = memory(member.id);
    const order = mind.order;
    const at = member.at;
    if (order.kind === "lock") {
      const locked = view.others.find(other => other.id === order.target && other.fighting);
      if (locked && level.sees(at, locked.at, LOCK_SIGHT)) {
        mind.target = locked.id;
        mind.lastSeen = { x: locked.at.x, z: locked.at.z };
        return;
      }
      mind.target = null;
      // Pursue the last observed position, never a hidden moving body.
      if (locked && mind.lastSeen && distance(at, mind.lastSeen) > ARRIVAL.lastSeen
        && level.route(at, mind.lastSeen, member.radius).length > 0) return;
      mind.order = IDLE;
      mind.lastSeen = null;
      return;
    }
    mind.target = (order.kind === "hold" || steering(view, member)) && !pointing(view, member)
      ? foeUpon(level, at, null, mind.target, view.others.filter(foe => foe.fighting)) : null;
  };

  /** Whether the keys have the member go, or let it go so lately that it may not stand yet. */
  const coasting = (view: TeamSenses, { walked }: Memory): boolean => walked !== null && view.time - walked <= COAST;

  /** Where the person sends or steers this member; null where it stands, or fights as its Mind steps. */
  const movement = (view: TeamSenses, member: MemberSense, mind: Memory): MovementRequest | null => {
    const order = mind.order;
    const leader = view.members[0]!;
    if (steering(view, member)) {
      const { x, z } = view.lead!.keys ?? { x: 0, z: 0 };
      // Steered, it drops where it was going, and keeps to where the keys leave it.
      if (order.kind !== "idle" && (order.kind !== "lock" || pointing(view, member))) mind.order = IDLE;
      if (x || z) mind.walked = view.time;
      if (coasting(view, mind) || !mind.post || !pointing(view, member)) mind.post = { x: member.at.x, z: member.at.z };
      // Told to stop, its Mind takes no step, and so does not turn: one pointed where it stands is sent to where it stands.
      return x || z ? directMovement(x, z) : pointing(view, member) ? placeMovement(mind.post, ARRIVAL.post) : null;
    }
    // Let go, it is left where it comes to a stand, and not where it was as the keys came up: it would walk back there.
    if (order.kind === "idle" && coasting(view, mind)) mind.post = { x: member.at.x, z: member.at.z };
    if (order.kind === "force") {
      const points = order.route.points;
      const last = points.at(-1);
      if (!last) return null;
      const end = mind.end ?? last;
      if (!order.route.drawing && arrived(member, end, ARRIVAL.point)) {
        mind.order = IDLE;
        mind.post = { ...end };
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
        mind.post = { ...order.destination };
        return null;
      }
      if (crowded(view, member, mind, order)) {
        mind.order = IDLE;
        mind.post = { x: member.at.x, z: member.at.z };
        return null;
      }
      return placeMovement(order.destination, ARRIVAL.point);
    }
    return mind.facing ? placeMovement(mind.post ??= { x: member.at.x, z: member.at.z }, ARRIVAL.post) : null;
  };

  /** Where the person sends `member` (`Told.to`). */
  const sentTo = (view: TeamSenses, member: MemberSense, { order, end }: Memory): GroundPoint | null => {
    if (steering(view, member)) {
      const { x, z } = view.lead!.keys ?? { x: 0, z: 0 };
      const length = distance({ x: 0, z: 0 }, { x, z });
      return length > 0 ? { x: member.at.x + STEERED * x / length, z: member.at.z + STEERED * z / length } : null;
    }
    if (order.kind === "move") return { ...order.destination };
    const last = order.kind === "force" ? end ?? order.route.points.at(-1) : undefined;
    return last ? { ...last } : null;
  };

  /** What `order` has a member doing, in a word or two. */
  const task = (order: Exclude<TeamOrder, { kind: "idle" }>): string => {
    switch (order.kind) {
      case "lock": return "fighting";
      case "move": return "moving";
      case "force": return order.route.points.length ? "force-moving" : "standing";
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
  const ordered = (member: MemberSense, order: TeamOrder, post: GroundPoint | null = null): Memory => {
    const mind = memory(member.id);
    mind.order = order;
    mind.post = post;
    mind.end = null;
    mind.headway = null;
    mind.replan = true;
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
    hear(command: Command, view: TeamSenses) {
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
          for (const member of members) ordered(member, IDLE, { x: member.at.x, z: member.at.z }).facing = null;
          return;
        case "regroup":
          // The leader is nobody's to call back.
          for (const member of members) if (member.id !== leader) ordered(member, command).facing = null;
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
    step(view: TeamSenses) {
      let looked = view.look;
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
        looked = true;
      }
      if (looked) for (const member of view.members) if (member.fighting) choose(view, member);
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
      const told = new Map<string, Told>();
      for (const member of view.members) {
        if (!member.fighting || member.held) continue;
        const mind = memory(member.id);
        const move = throughDoors(mind, member, movement(view, member, mind), view, level);
        const steers = steering(view, member);
        const { order, facing } = mind;
        if (order.kind === "idle" && !facing && !steers) continue;
        const target = view.others.find(other => other.id === mind.target && other.fighting);
        const status = move && reportOf(member, move)?.status;
        const stuck = status === "stalled" || status === "unreachable";
        const faced = order.kind === "idle" && facing !== null && (member.heading === null
          || facing.x * sin(member.heading) + facing.z * cos(member.heading) >= cos(2 * FACED));
        const pace = steers ? STEERED_PACE : ceiling(view, order);
        told.set(member.id, {
          orders: {
            // A plain attack assigns only the foe: its Mind steps and faces as it fights. Walked by the keys, it faces the foe upon it.
            ...(move || !target ? { move } : {}),
            ...(facing && !target ? { facing: FACED } : {}),
            face: !target ? facing : steers && distance(member.at, target.at) <= UPON ? direction(member.at, target.at) : null,
            ...(pace === undefined ? {} : { pace }),
            ...(steers && view.lead!.walk && move ? { walk: true as const } : {}),
            ...(target ? { foes: [target.id], ...(order.kind === "lock" ? choiceOf(order) : {}) } : {}),
          },
          over: !steers && (faced || order.kind !== "hold" && stuck),
          to: sentTo(view, member, mind),
          notice: move?.kind !== "place" ? "" : mind.opening ? "Approaching door"
            : status === "unreachable" ? "Destination unreachable" : status === "stalled" ? "Movement stalled" : "",
        });
      }
      return { told, looked };
    },
    drop(member: string) {
      const mind = memory(member);
      mind.order = IDLE;
      mind.opening = null;
      mind.target = null;
      mind.facing = null;
    },
    post: (member: string) => state.members[member]?.post ?? null,
    report(member: string) {
      const mind = state.members[member];
      if (!mind || mind.order.kind === "idle") return null;
      return { task: task(mind.order), forced: mind.order.kind === "force" };
    },
    selected: (member: string) => state.selected === null || state.selected.includes(member),
    steered: (view: TeamSenses) => steered(view).id,
  };
}
