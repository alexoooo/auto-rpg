import type { GaitLimits } from "../../skills/framework/locomotion-part.ts";
import type { GroundPoint } from "../../skills/framework/movement.ts";
import type { NavigationReport } from "../../skills/framework/navigation.ts";

/** A body some member senses. */
export interface SensedBody {
  readonly id: string;
  readonly at: GroundPoint;
  readonly fighting: boolean;
  /** Whether it lies on the ground (its body's `down`). */
  readonly down: boolean;
  /** What is left of its life: its pool's bar, 1 whole, 0 spent. */
  readonly life: number;
}

/** A member as its team's host knows it. */
export interface MemberSense {
  readonly id: string;
  /** Where it stands on the ground: its centre of mass, or where its root lies once limp. */
  readonly at: GroundPoint;
  /** Whether it is in the fight. */
  readonly fighting: boolean;
  /** Whether its body is fixed where it is, with nothing driving it. */
  readonly fixed: boolean;
  /** What is left of its pool: 1 whole, 0 spent. */
  readonly vitality: number;
  /** Its footprint's radius, m: what its routes keep clear by. */
  readonly radius: number;
  /** The post it keeps when nothing calls it away; null for none. */
  readonly home: GroundPoint | null;
  readonly navigation: NavigationReport | null;
  /**
   * The limits of each gait its legs go by (`SkillsLegs.gaits`), which the speed rule reads
   * (`travelSpeed`); null where its Mind states none.
   */
  readonly gaits: readonly GaitLimits[] | null;
  /** The way its legs face, radians from +z toward +x (`LegsReport.heading`); null where its Mind reports none. */
  readonly heading: number | null;
}

/**
 * A person's live input to the team they lead. The keys steer one member: the one selected, or
 * the leader where several are.
 */
interface Lead {
  /** The step on the ground the keys ask of the member they steer, where the keys steer it; null where they do not. */
  readonly keys: GroundPoint | null;
  /** Whether that member walks, not runs, where it moves. */
  readonly walk: boolean;
}

/** **What a team's host tells it each step** (`Team.step`). */
export interface TeamSenses {
  /** Its clock, s. */
  readonly time: number;
  /** Whether its host's schedule has it look this step. */
  readonly look: boolean;
  /** Its members in the fight's order, each once its body is built; the first is the leader. */
  readonly members: readonly MemberSense[];
  /** Every other body there is, seen or not: whom the team sees is read from its level. */
  readonly others: readonly SensedBody[];
  /** What the person leading it steers now; null for a team nobody leads. */
  readonly lead: Lead | null;
}

/**
 * **The ground as a team knows it**, answered by the level's adapter: sight, room to stand and
 * pass, routes, the edge of what the team has explored and the doors on the way.
 */
export interface TeamLevel {
  /** What wins the level, known before the team sets out. */
  readonly objective: "escape" | "battle";
  /** Whether `to` is seen from `from`, within `metres`. */
  sees(from: GroundPoint, to: GroundPoint, metres: number): boolean;
  /** The team looks from `places`: what it has explored grows by what they see. */
  look(places: readonly GroundPoint[]): void;
  /** Whether a body of `radius` fits at `at`, closed doors in the way. */
  fits(at: GroundPoint, radius: number): boolean;
  /** Whether a body of `radius` passes straight from `from` to `to`, closed doors in the way. */
  passes(from: GroundPoint, to: GroundPoint, radius: number): boolean;
  /** Corners and destination for a body of `radius`, doors opened on the way. Empty when there is no route. */
  route(from: GroundPoint, to: GroundPoint, radius: number): readonly GroundPoint[];
  /**
   * The nearest place on the edge of what the team has explored that a body of `radius` reaches
   * from `from`, or the exit once seen; null when none.
   */
  frontier(from: GroundPoint, radius: number): GroundPoint | null;
  /**
   * The first closed door a body of `radius` meets going from `from` to `to`, and where it stands to open it; null when none is in the way.
   */
  doorway(from: GroundPoint, to: GroundPoint, radius: number): { readonly door: number; readonly point: GroundPoint } | null;
  /** Whether door `door` is open. */
  open(door: number): boolean;
  /** Where to walk toward an open exit from here, or null until the way out is known. */
  exit(from: GroundPoint, radius: number): GroundPoint | null;
}
