import { placeMovement, sameMovement, type GroundPoint, type MovementRequest } from "../../skills/framework/movement.ts";
import type { NavigationReport } from "../../skills/framework/navigation.ts";
import type { TeamOrder } from "./commands.ts";
import type { MemberSense, TeamLevel, TeamSenses } from "./senses.ts";

/** `member`'s navigation report where it is of `request`, and else none: its Mind may have walked a request of its own since. */
export function reportOf(member: MemberSense, request: MovementRequest | null): NavigationReport | null {
  const report = member.navigation;
  return report && sameMovement(report.request, request) ? report : null;
}

/** Where a body of the view stands, member or sensed, by id. */
function placeOf(view: Pick<TeamSenses, "members" | "others">, id: string): GroundPoint | null {
  return view.members.find(member => member.id === id)?.at ?? view.others.find(other => other.id === id)?.at ?? null;
}

/** The door a member is on its way to open, for which request (as JSON), and where it stands to open it. */
export interface Opening {
  readonly door: number;
  readonly point: GroundPoint;
  readonly request: string
}

/**
 * What a member remembers of its way through doors: the door it is opening, and, where it walks a
 * drawn route, its order and how far along it has come.
 */
interface DoorMemory {
  opening: Opening | null;
  routeStart?: number;
  readonly order?: TeamOrder;
}

/**
 * `request`, or, where `member`'s navigator finds it unreachable and a closed door is in the way,
 * the place before that door: the door opens as a body comes near it, and the request resumes. A
 * drawn route resumes from the point the door was met on the way to.
 */
export function throughDoors(
  memory: DoorMemory, member: MemberSense, request: MovementRequest | null, view: Pick<TeamSenses, "members" | "others">, level: TeamLevel,
): MovementRequest | null {
  if (!request || request.kind === "direct") {
    memory.opening = null;
    return request;
  }
  const key = JSON.stringify(request);
  if (memory.opening) {
    if (memory.opening.request !== key || level.open(memory.opening.door)) memory.opening = null;
    else return placeMovement(memory.opening.point);
  }
  const report = reportOf(member, request);
  if (report?.status !== "unreachable") return request;
  let goal = report.goal;
  if (!goal && request.kind === "range") goal = placeOf(view, request.focus);
  if (!goal && request.kind === "place") goal = request.points[0] ?? null;
  if (!goal) return request;
  const interaction = level.doorway(member.at, goal, member.radius);
  if (!interaction) return request;
  // A drawn route's request is its points from where the member resumes, and what it walks past their end.
  if (request.kind === "place" && memory.order?.kind === "force") {
    const index = request.points.findIndex(point => point.x === goal.x && point.z === goal.z);
    if (index >= 0) {
      memory.routeStart = (memory.routeStart ?? 0) + index;
      request = { ...request, points: request.points.slice(index).map(point => ({ ...point })) };
    }
  }
  memory.opening = { ...interaction, request: JSON.stringify(request) };
  return placeMovement(interaction.point);
}
