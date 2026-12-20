import type { GaitLimits } from "../../skills/framework/locomotion-part.ts";
import type { GroundPoint } from "../../skills/framework/movement.ts";
import type { NavigationReport } from "../../skills/framework/navigation.ts";
import type { Orders } from "../orders.ts";
import type { ActionStatus, Ended } from "../../skills/framework/action.ts";
import type { KitEntry, MenuEntry } from "../../skills/framework/menu.ts";
import type { Prospect } from "../report.ts";
import type { Command } from "./commands.ts";
import type { DrillStatus } from "./drill.ts";

/** What each member is to accomplish. The fighter chooses how to engage a foe. */
export type Objective = (
  | { readonly kind: "engage"; readonly foe: string }
  | { readonly kind: "travel"; readonly destination: GroundPoint }
  | { readonly kind: "hold"; readonly post: GroundPoint }
  | { readonly kind: "follow"; readonly member: string }
) & { readonly [K in Exclude<keyof Orders, "foe">]?: never };

/** Shared lifecycle. Each step the host asks after sensing and before the Minds decide. */
interface Controller<View, Decision> {
  /** Its memory: plain data, saved and loaded whole. */
  readonly state: object;
  readonly decide: (view: View) => Decision;
  /** Whether it leaves `member` nothing to do at `time`: a body its fight may hold while it waits. */
  idle(member: string, time: number): boolean;
  /** What it says of `member`: whom it fights and what it is doing. */
  report(member: string): MemberReport;
  /** What it tells its leader of the team's movement, or "" when nothing. */
  readonly notice: string;
}

/** Autonomous policies receive team information and assign objectives. */
export type Commander = Controller<TeamView, {
  readonly objectives: ReadonlyMap<string, Objective>;
  readonly looked: boolean;
}> & { readonly sight: number };

/** Player input, scripts and drills can address individual skills. Hosts record the orders delivered. */
export interface ExplicitCommander extends Controller<ExplicitTeamView, TeamDecision> {
  hear(command: Command, view: ExplicitTeamView): void;
}

/** A step's decision: each member's orders (a member not named keeps its last), and whether the team looked this step. */
export interface TeamDecision {
  readonly orders: ReadonlyMap<string, Orders>;
  /** Whether it read who it sees this step: its own schedule's look, or one it took at once. */
  readonly looked: boolean;
}

/** What a Commander says of one member. */
export interface MemberReport {
  /** The body it fights, by id, or null. */
  readonly target: string | null;
  /** What it was told, or does untold, in a word or two for a person; "" where it has none. */
  readonly task: string;
  /** Where its drill is with it, where its Commander is a drill (`DrillStatus`); null under any other. */
  readonly drill: DrillStatus | null;
  /** Whether it walks a route its leader drew, past any foe. */
  readonly forced: boolean;
  /** Whether its leader's commands go to it. */
  readonly selected: boolean;
}

/**
 * What a team senses at a step and whether its schedule calls for a fresh look.
 */
export interface SharedView {
  /** Its clock, s. */
  readonly time: number;
  /** Its members in the fight's order, each once its body is built; the first is the leader. */
  readonly members: readonly MemberView[];
  /** Every other body the members sense, pooled. */
  readonly others: readonly SensedBody[];
  /** Whether its host's schedule has it look this step. */
  readonly look: boolean;
}

/** Positions only on a look, only for visible foes. A defeat ends the assignment even between looks. */
export interface TeamView extends SharedView {
  readonly living: ReadonlySet<string>;
}

/** Detailed reports and live controls for explicit orders. */
export interface ExplicitTeamView extends SharedView {
  readonly members: readonly ExplicitMemberView[];
  /** What the person leading it points at and steers now; null for a team nobody leads. */
  readonly lead: Lead | null;
}

/** A member as its team knows it. */
export interface MemberView {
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
  /** Where it was placed: the post it keeps when nothing calls it away. */
  readonly home: GroundPoint;
  /** Progress towards a team destination. */
  readonly navigation: Pick<NavigationReport, "status" | "goal"> | null;
}

export interface ExplicitMemberView extends MemberView {
  readonly navigation: NavigationReport | null;
  /**
   * The limits of each gait its legs go by (`SkillsLegs.gaits`), which the speed rule reads
   * (`travelSpeed`); null where its Mind states none.
   */
  readonly gaits: readonly GaitLimits[] | null;
  /** The way its legs face, radians from +z toward +x (`LegsReport.heading`); null where its Mind reports none. */
  readonly heading: number | null;
  /**
   * The actions its body has (`KitEntry`), those under way and those ended, as its Mind reports
   * them (`MindReport`); null where its Mind reports none.
   */
  readonly kit: readonly KitEntry[] | null;
  readonly actions: readonly ActionStatus[] | null;
  readonly ended: readonly Ended[] | null;
  /** Its choices now (`MenuEntry`), as its Mind reports them, read when asked; null where its Mind reports none. */
  readonly menu: readonly MenuEntry[] | null;
  /** What it expects of each foe its Mind has priced (`Prospect`), as its Mind reports them; null where its Mind publishes none. */
  readonly prospects: readonly Prospect[] | null;
}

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
 * A person's live input to the team they lead. The keys steer one member: the one selected, or
 * the leader where several are.
 */
interface Lead {
  /** The step on the ground the keys ask of the member they steer, where the keys steer it; null where they do not. */
  readonly keys: GroundPoint | null;
  /** Whether that member walks, not runs, where it moves. */
  readonly walk: boolean;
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

/** What a Commander's maker is given in place of the world: the level as its adapter answers it. */
export interface TeamHost {
  readonly level: TeamLevel;
}
