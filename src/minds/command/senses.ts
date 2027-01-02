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

/**
 * What one does at a post: stand there, go between `places`, in their order and from the last to the first again, or lie there until
 * something stirs him, asleep and seen for what he is (`known`) or taken for one of the dead.
 */
export type Duty =
  | { readonly kind: "stand" }
  | { readonly kind: "walk"; readonly places: readonly GroundPoint[] }
  | { readonly kind: "lie"; readonly known: boolean };

/** The post a member keeps when nothing calls it away. */
export interface MemberPost {
  readonly at: GroundPoint;
  /** The way it faces there, a direction on the ground; null for any. */
  readonly face: GroundPoint | null;
  /** Whom it is with: the members of one group tell each other what they notice. */
  readonly group: string;
  readonly does: Duty;
}

/** A member as its team's host knows it. */
export interface MemberSense {
  readonly id: string;
  /** Where it stands on the ground: its centre of mass, or where its root lies once limp. */
  readonly at: GroundPoint;
  /** Whether it is in the fight. */
  readonly fighting: boolean;
  /** Whether nothing drives its body: it is fixed where it stands, or lies where it was laid. */
  readonly held: boolean;
  /** What is left of its pool: 1 whole, 0 spent. */
  readonly vitality: number;
  /** Its footprint's radius, m: what its routes keep clear by. */
  readonly radius: number;
  /** The post it keeps when nothing calls it away; null for none. */
  readonly post: MemberPost | null;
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
 * **A person's live input to the team they lead**, in the world's frame. It steers one member: the
 * one selected, or the leader where several are. Who walks it and who has it face and strike are
 * two questions, each answered by the person or not.
 */
export interface PlayerLead {
  /** The step on the ground the keys ask of the member they steer, where the keys steer it; null where they do not. */
  readonly keys: GroundPoint | null;
  /** Whether that member walks, not runs, where it moves. */
  readonly walk: boolean;
  /**
   * Where the person points that member: it faces there, and strikes a foe there (`foeAimed`) while `strike`, and
   * no other. Null leaves whom it faces and strikes to its Mind.
   */
  readonly aim: { readonly at: GroundPoint; readonly strike: boolean } | null;
  /** Whether the team goes on by itself where the person tells it nothing; else it keeps to where they leave it. */
  readonly auto: boolean;
}

/** A person who tells their team nothing. */
export const NO_LEAD: PlayerLead = Object.freeze({ keys: null, walk: false, aim: null, auto: true });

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
  readonly lead: PlayerLead | null;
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
  /** The way out, or null until it is known. */
  exit(): GroundPoint | null;
}
