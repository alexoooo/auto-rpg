import { placeMovement } from "../../skills/framework/movement.ts";
import { STAND_ORDERS, type Orders } from "../orders.ts";
import type { Commander, MemberView, Objective } from "./commander.ts";
import type { Command } from "./commands.ts";
import { throughDoors, type Opening } from "./doors.ts";
import { ARRIVAL, distance, follow } from "./goals.ts";
import { playerOrders } from "./player-orders.ts";
import type { GroundPoint } from "../../skills/framework/movement.ts";
import type { MemberPost, MemberSense, TeamLevel, TeamSenses } from "./senses.ts";

/** What a team says of one member. */
export interface MemberReport {
  /** What it was told, or its Commander has it do, in a word or two for a person. */
  readonly task: string;
  /** Whether it walks a route its person drew, past any foe. */
  readonly forced: boolean;
  /** Whether its person's commands go to it. */
  readonly selected: boolean;
}

/**
 * **A team**: the orders its members' Minds are given. A member obeys what a person told it, if
 * anything, and otherwise its Commander's objective; one with neither stands. What a person told a
 * member that is done with, or that cannot be carried out, gives way once the Commander has an
 * objective for that member. So a person may take over any member at any time under any Commander,
 * and a team may have a person, a Commander, both or neither.
 */
export interface Team {
  /** Its memory, its Commander's and its person's orders with it: plain data, saved and loaded whole. */
  readonly state: object;
  /** The person's command, heard at once. */
  hear(command: Command, senses: TeamSenses): void;
  /** This step's orders, by member id, and whether the team looked: on its host's schedule, or at once for a new order. */
  step(senses: TeamSenses): { readonly orders: ReadonlyMap<string, Orders>; readonly looked: boolean };
  report(member: string): MemberReport;
  /** Whether nothing calls `member` away from its post: a body its host may fix there. */
  waits(member: string): boolean;
  /** Where a person sends or steers `member` (`Told.to`), or null. */
  sentTo(member: string): GroundPoint | null;
  /** What to tell the person of the walks they asked for, or "". */
  readonly notice: string;
}

/** What is kept of a member's objective: what to say of it, and whether it is to stay where it is. */
interface Led {
  readonly task: string;
  readonly waits: boolean;
}

/** The post of a member a person left at `at`: it stands there, facing any way, with nobody. */
const leftAt = (id: string, at: GroundPoint): MemberPost => ({ at, face: null, group: id, does: { kind: "stand" } });

/** `member` as its Commander knows it. A held body's mind does not run, so what it says is not asked for. */
function viewOf(member: MemberSense, post: MemberPost | null): MemberView {
  const { id, at, vitality, radius } = member;
  if (member.held) return { id, at, vitality, radius, post, heading: null, navigation: null };
  const { heading, navigation } = member;
  return { id, at, vitality, radius, post, heading, navigation: navigation && { status: navigation.status, goal: navigation.goal } };
}

/** A team on `level` under `commander`, or, where it is null, under nobody but the person who may order it. */
export function createTeam(level: TeamLevel, commander: Commander | null): Team {
  const person = playerOrders(level);
  const state = {
    person: person.state,
    commander: commander?.state ?? null,
    /** The objective each member led has, by id. */
    led: {} as Record<string, Led>,
    /** The door each member is on its way to open, by id. */
    doors: {} as Record<string, { opening: Opening | null }>,
    /** The members busy with what a person told them, by id. */
    busy: [] as string[],
    /** Where a person sends each of them that it sends anywhere, by id. */
    sent: {} as Record<string, GroundPoint>,
    notice: "",
  };

  /** `objective` as orders: the only place one becomes the other. */
  const ordersFor = (objective: Objective, member: MemberSense, senses: TeamSenses): Orders => {
    const door = state.doors[member.id] ??= { opening: null };
    switch (objective.kind) {
      case "fight":
        door.opening = null;
        return { foes: objective.foes, face: null };
      case "hold": return {
        move: throughDoors(door, member, placeMovement(objective.at, ARRIVAL.post), senses, level),
        // On its way there it faces the walk.
        face: distance(member.at, objective.at) <= ARRIVAL.post ? objective.face : null,
      };
      case "follow": {
        const ahead = senses.members.find(one => one.id === objective.member && one.fighting && one.id !== member.id);
        return ahead ? { move: throughDoors(door, member, follow(ahead.id), senses, level), face: null } : STAND_ORDERS;
      }
      case "go": {
        const move = throughDoors(door, member, placeMovement(objective.to, ARRIVAL.point, objective.through), senses, level);
        return { move, face: null, firm: true, ...objective.walk && { walk: true } };
      }
      default: {
        const unknown: never = objective;
        throw new Error(`no objective ${JSON.stringify(unknown)}`);
      }
    }
  };

  /** The objectives of the members `free`, asked of the Commander. */
  const command = (senses: TeamSenses, free: readonly MemberSense[], look: boolean): ReadonlyMap<string, Objective> => {
    if (!commander) return new Map();
    const foes = senses.others.filter(foe => foe.fighting);
    return commander.command({
      time: senses.time, look,
      leader: senses.members[0]?.id ?? null,
      members: free.map((member) => {
        const left = person.post(member.id);
        return viewOf(member, left ? leftAt(member.id, left) : member.post);
      }),
      others: look ? foes.filter(foe => free.some(member => level.sees(member.at, foe.at, commander.sight))) : [],
      living: new Set(foes.map(foe => foe.id)),
    });
  };

  return {
    state,
    hear: (command, senses) => person.hear(command, senses),
    step(senses) {
      const { told, looked } = person.step(senses);
      const standing = senses.members.filter(member => member.fighting);
      // With nobody standing the fight is lost, and what the team last saw stands.
      if (looked && standing.length) level.look(standing.map(member => member.at));
      const busy = standing.filter(member => told.get(member.id)?.over === false).map(member => member.id);
      const free = standing.filter(member => !busy.includes(member.id));
      // A new order plans only for those given it. A member handed back needs a fresh plan of its Commander.
      const objectives = command(senses, free, senses.look || free.some(member => state.busy.includes(member.id)));
      state.busy = busy;
      state.sent = {};
      for (const [id, { to, over }] of told) if (to && !over) state.sent[id] = to;
      state.led = {};
      state.notice = "";
      const orders = new Map<string, Orders>();
      for (const member of senses.members) {
        const { id } = member;
        const objective = objectives.get(id);
        const own = told.get(id);
        if (objective) {
          if (own) person.drop(id);
          state.led[id] = { task: objective.task, waits: objective.kind === "hold" };
        } else if (own?.notice) state.notice = own.notice;
        // A held body is given its orders once it is let go.
        orders.set(id, objective && !member.held ? ordersFor(objective, member, senses) : own?.orders ?? STAND_ORDERS);
      }
      return { orders, looked };
    },
    report(member) {
      const task = state.led[member]?.task ?? "standing";
      return { ...person.report(member) ?? { task, forced: false }, selected: person.selected(member) };
    },
    waits: member => state.led[member]?.waits ?? !state.busy.includes(member),
    sentTo: member => state.sent[member] ?? null,
    get notice() { return state.notice; },
  };
}
