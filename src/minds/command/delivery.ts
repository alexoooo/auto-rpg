import { placeMovement } from "../../skills/framework/movement.ts";
import { STAND_ORDERS, type Orders } from "../orders.ts";
import { ARRIVAL, distance, follow, throughDoors, type Opening } from "./goals.ts";
import type { Commander, ExplicitCommander, ExplicitMemberView, ExplicitTeamView, MemberView, Objective, TeamHost } from "./team.ts";

/** Project only the team facts. In particular this never reads the Mind's lazy action menu. */
function memberOf({ id, at, fighting, fixed, vitality, radius, home, navigation }: ExplicitMemberView): MemberView {
  return { id, at, fighting, fixed, vitality, radius, home,
    navigation: navigation ? { status: navigation.status, goal: navigation.goal } : null };
}

/** On the way out a body may be standing inside overlapping fallen bodies. Keep the
 * clearance that worked or try another if the walk failed. Only for travel to a destination. */
function leaving(member: ExplicitMemberView, view: ExplicitTeamView): string | undefined {
  const { status, request } = member.navigation ?? {};
  const previous = request?.kind === "place" ? request.by : undefined;
  const blocked = status === "unreachable" || status === "stalled";
  if (!previous && !blocked && status !== "stopped") return;
  let best = Infinity;
  let id: string | undefined;
  for (const other of view.others) {
    if (other.fighting) continue;
    if (other.id === previous) {
      if (!blocked) return previous;
      continue;
    }
    const gap = distance(member.at, other.at);
    if (gap < best) {
      best = gap;
      id = other.id;
    }
  }
  return id;
}

/** Deliver an objective without supplying any part of a fighter's engagement. */
export function deliver({ level }: TeamHost, policy: Commander): ExplicitCommander {
  const openings: Record<string, { opening: Opening | null }> = {};
  const ordersFor = (objective: Objective, member: ExplicitMemberView, view: ExplicitTeamView): Orders => {
    const memory = openings[member.id] ??= { opening: null };
    if (objective.kind !== "travel" && objective.kind !== "follow") memory.opening = null;
    switch (objective.kind) {
      case "engage": return { foe: objective.foe, face: null };
      case "hold": return { move: placeMovement(objective.post, ARRIVAL.post), face: null };
      case "follow": {
        const leader = view.members.find(m => m.id === objective.member && m.fighting && m !== member);
        return leader ? { move: throughDoors(memory, member, follow(leader.id), view, level), face: null } : STAND_ORDERS;
      }
      case "travel": {
        const request = placeMovement(objective.destination, ARRIVAL.point);
        const exiting = level.objective === "battle" && !view.others.some(other => other.fighting);
        const by = exiting ? leaving(member, view) : undefined;
        const move = throughDoors(memory, member, by && request.kind === "place" ? { ...request, by } : request, view, level);
        return { move, face: null, firm: true };
      }
      default: {
        const unknown: never = objective;
        throw new Error(`no objective ${JSON.stringify(unknown)}`);
      }
    }
  };
  return {
    state: { policy: policy.state, openings },
    hear() {},
    decide(view) {
      const { time, look } = view;
      const members = view.members.map(memberOf);
      const living = new Set(view.others.filter(foe => foe.fighting).map(foe => foe.id));
      const others = look ? view.others.filter(foe => foe.fighting &&
        members.some(m => m.fighting && level.sees(m.at, foe.at, policy.sight))) : [];
      const { objectives, looked } = policy.decide({ time, members, others, living, look });
      const orders = new Map<string, Orders>();
      for (const member of view.members) {
        const objective = objectives.get(member.id);
        orders.set(member.id, objective ? ordersFor(objective, member, view) : STAND_ORDERS);
      }
      return { orders, looked };
    },
    report: id => policy.report(id),
    idle: (id, time) => policy.idle(id, time),
    get notice() { return policy.notice; },
  };
}
