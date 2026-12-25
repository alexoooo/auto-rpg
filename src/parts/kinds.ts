import type { KeysOf, PartConfig } from "./parts.ts";

/**
 * **A kind of thing made from a config that names it**, where it is no part of a mind: its default
 * config, the keys a config of it may hold, and what is wrong with the settings one holds. Each
 * kind declares the type of its own config, with its settings, in its own module.
 */
export interface Kind<C extends PartConfig = PartConfig> {
  readonly defaults: C;
  /** The keys a config of it may hold: any other is not one of its settings (`kindFaults`). */
  readonly keys: KeysOf<C>;
  /**
   * What is wrong with the settings `config` holds, each a sentence. It holds no key but its kind's,
   * and its values are as a person or a file gave them: each is checked here.
   */
  faults(config: C): string[];
}

/** **Kinds by name**: a line of such a list registers one. */
export type Kinds<K extends Kind = Kind> = Readonly<Record<string, K>>;

/** The entry of `kind`, or undefined: a list's entry whose defaults name another kind is refused. */
export function kindOf<K extends Kind>(kinds: Kinds<K>, kind: string): K | undefined {
  const entry: K | undefined = Object.hasOwn(kinds, kind) ? kinds[kind] : undefined;
  if (entry && entry.defaults.kind !== kind) {
    throw new Error(`a list names ${JSON.stringify(entry.defaults.kind)} ${JSON.stringify(kind)}`);
  }
  return entry;
}

/**
 * What is wrong with `value` as the config of one of `kinds`, called `what`: no kind of theirs;
 * else each key it holds that is not a setting of its kind (`Kind.keys`), then its kind's faults.
 */
export function kindFaults(kinds: Kinds, value: unknown, what: string): readonly string[] {
  const kind = typeof value === "object" && value !== null && !Array.isArray(value) ? (value as { kind?: unknown }).kind : undefined;
  const entry = typeof kind === "string" ? kindOf(kinds, kind) : undefined;
  if (!entry) return [`no ${what}: a config names its kind (${Object.keys(kinds).join(", ")})`];
  const config = value as PartConfig;
  const strays = Object.keys(config).filter((key) => !Object.hasOwn(entry.keys, key));
  return [...strays.map((key) => `${key}: not a setting of ${config.kind}`), ...entry.faults(config)];
}

/** The entry `config` names of `kinds`, called `what`; a thrown error for a kind none has or a config with faults. */
export function configured<K extends Kind>(kinds: Kinds<K>, config: PartConfig, what: string): K {
  const faults = kindFaults(kinds, config, what);
  if (faults.length) throw new Error(`the ${config.kind} ${what}'s config: ${faults.join("; ")}`);
  return kindOf(kinds, config.kind)!;
}
