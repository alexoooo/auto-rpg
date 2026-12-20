import type { CommanderConfig, CommanderEntry } from "./kind.ts";
import type { ExplicitCommander, TeamHost } from "./team.ts";

/** The Commander entry of `kind`, or undefined: a list's entry whose defaults name another kind is refused. */
export type CommanderRegistry = Readonly<Record<string, CommanderEntry>>;

export function commanderOf(entries: CommanderRegistry, kind: string): CommanderEntry | undefined {
  const entry: CommanderEntry | undefined = Object.hasOwn(entries, kind) ? entries[kind] : undefined;
  if (entry && entry.defaults.kind !== kind) {
    throw new Error(`the Commanders list names ${JSON.stringify(entry.defaults.kind)} ${JSON.stringify(kind)}`);
  }
  return entry;
}

/**
 * What is wrong with `value` as a Commander's config: no kind a Commander has; else each key it
 * holds that is not a setting of its kind (`CommanderEntry.keys`), then its entry's faults.
 */
export function commanderFaults(entries: CommanderRegistry, value: unknown): readonly string[] {
  const kind = typeof value === "object" && value !== null && !Array.isArray(value) ? (value as { kind?: unknown }).kind : undefined;
  const entry = typeof kind === "string" ? commanderOf(entries, kind) : undefined;
  if (!entry) return [`no Commander: a config names its kind (${Object.keys(entries).join(", ")})`];
  const config = value as CommanderConfig;
  const strays = Object.keys(config).filter((key) => !Object.hasOwn(entry.keys, key));
  return [...strays.map((key) => `${key}: not a setting of ${config.kind}`), ...entry.faults(config)];
}

/** A Commander of `config` made from `host`; a thrown error for a kind none has or a config with faults. */
export function createCommander(entries: CommanderRegistry, host: TeamHost, config: CommanderConfig): ExplicitCommander {
  const faults = commanderFaults(entries, config);
  if (faults.length) throw new Error(`the ${config.kind} Commander's config: ${faults.join("; ")}`);
  return commanderOf(entries, config.kind)!.create(host, config);
}
