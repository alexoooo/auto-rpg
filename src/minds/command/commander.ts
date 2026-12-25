import { configured, kindFaults, type Kinds } from "../../parts/kinds.ts";
import type { CommanderConfig, CommanderEntry } from "./kind.ts";
import type { ExplicitCommander, TeamHost } from "./team.ts";

export type CommanderRegistry = Kinds<CommanderEntry>;

/** What is wrong with `value` as a Commander's config (`kindFaults`). */
export const commanderFaults = (entries: CommanderRegistry, value: unknown): readonly string[] => kindFaults(entries, value, "Commander");

/** A Commander of `config` made from `host`; a thrown error for a kind none has or a config with faults. */
export const createCommander = (entries: CommanderRegistry, host: TeamHost, config: CommanderConfig): ExplicitCommander =>
  configured(entries, config, "Commander").create(host, config);
