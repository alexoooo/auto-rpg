import { deepFreeze } from "../../core/state.ts";
import { configured, kindFaults, type Kind, type Kinds } from "../../parts/kinds.ts";
import type { PartConfig } from "../../parts/parts.ts";
import type { GroundPoint } from "../../skills/framework/movement.ts";
import type { NavigationReport } from "../../skills/framework/navigation.ts";
import type { MemberPost, MemberSense, SensedBody, TeamLevel } from "./senses.ts";

/**
 * **What a member is to accomplish**, and the word or two that says so to a person (`task`): fight
 * foes, go somewhere past any foe, walking where `walk` says so and on through it where `through` does, hold a place, facing the
 * direction `face` there where it is not null, or go after a teammate. Which of its foes it fights, and how, is its Mind's: nothing
 * here can name a skill, a limb, a stance or the way it faces a foe.
 */
export type Objective = { readonly task: string } & (
  | { readonly kind: "fight"; readonly foes: readonly string[] }
  | { readonly kind: "go"; readonly to: GroundPoint; readonly walk?: true; readonly through?: boolean }
  | { readonly kind: "hold"; readonly at: GroundPoint; readonly face: GroundPoint | null }
  | { readonly kind: "follow"; readonly member: string });

/** A member as its Commander knows it: in the fight and under no order of a person's. One whose body is held is among them: an
 * objective that calls it from its post has its host let it go. */
export interface MemberView extends Pick<MemberSense, "id" | "at" | "vitality" | "radius" | "heading"> {
  /** Where it is to be when nothing calls it away; null for nowhere. */
  readonly post: MemberPost | null;
  /** How its walk goes, and where to; null too while its body is held. */
  readonly navigation: Pick<NavigationReport, "status" | "goal"> | null;
}

/** **What a Commander reads each step.** */
export interface TeamView {
  /** The team's clock, s. */
  readonly time: number;
  /** Whether the team looks this step. */
  readonly look: boolean;
  /** The team's first member, by id, whoever orders it. */
  readonly leader: string | null;
  /** The members it leads now, in the team's order. */
  readonly members: readonly MemberView[];
  /** The foes in the fight that a member it leads sees (`Commander.sight`), on a look; none between looks. */
  readonly others: readonly SensedBody[];
  /** Every foe still in the fight, by id: a defeat is known even between looks. */
  readonly living: ReadonlySet<string>;
}

/**
 * **A Commander** leads a team: each step, after sensing and before the Minds decide, it says what
 * each member is to accomplish. It does not know what else may order a member, nor how its
 * objectives are carried out (`Team`).
 */
export interface Commander {
  /** Its memory: plain data, saved and loaded whole. */
  readonly state: object;
  /** How far its members see a foe along a clear line, m. */
  readonly sight: number;
  /** Each member's objective, by id; one not named stands. */
  command(team: TeamView): ReadonlyMap<string, Objective>;
}

/** **A Commander's config**: plain data naming its kind, as a Mind's does. */
export type CommanderConfig = PartConfig;

/** Which side of a Crypt run a Commander leads: the person's party, or the enemies. */
type CommandSide = "party" | "enemies";

/** **A kind of Commander** (`Kind`), of configs `C`: what a person calls it, the sides it may lead, and how one is made on a level. */
export interface CommanderEntry<C extends CommanderConfig = CommanderConfig> extends Kind<C> {
  readonly label: string;
  readonly sides: readonly CommandSide[];
  create(level: TeamLevel, config: C): Commander;
}

export type CommanderRegistry = Kinds<CommanderEntry>;

/**
 * `entry`, checked as a kind of Commander of configs `C`, frozen, as the registry holds it: it is
 * handed only configs of its kind without faults (`createCommander`).
 */
export function commanderEntry<C extends CommanderConfig>(entry: CommanderEntry<C>): CommanderEntry {
  return deepFreeze(entry);
}

/** What is wrong with `value` as a Commander's config (`kindFaults`). */
export const commanderFaults = (entries: CommanderRegistry, value: unknown): readonly string[] => kindFaults(entries, value, "Commander");

/** A Commander of `config` on `level`; a thrown error for a kind none has or a config with faults. */
export const createCommander = (entries: CommanderRegistry, level: TeamLevel, config: CommanderConfig): Commander =>
  configured(entries, config, "Commander").create(level, config);
