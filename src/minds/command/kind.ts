import { deepFreeze } from "../../core/state.ts";
import type { KeysOf } from "../../parts/parts.ts";
import { deliver } from "./delivery.ts";
import type { Commander, ExplicitCommander, TeamHost } from "./team.ts";

/**
 * **A Commander's config**: plain data naming its kind, as a Mind's does. Each kind declares the
 * type of its own config, with its settings, in its own module (`CommanderEntry`).
 */
export interface CommanderConfig { readonly kind: string }

/** Which side of a Crypt run a Commander leads: the person's party, or the enemies. */
type CommandSide = "party" | "enemies";

/**
 * **A kind of Commander**, of configs `C`: what a person calls it, the sides it may lead, its
 * default config, the keys a config of it may hold, what is wrong with the settings a config holds,
 * and how one is made from its host. `commanderEntry` and `partyEntry` adapt autonomous policies
 * for the host. `explicitEntry` registers a controller that already delivers orders.
 */
export interface CommanderEntry<C extends CommanderConfig = CommanderConfig, Control = ExplicitCommander> {
  readonly label: string;
  readonly sides: readonly CommandSide[];
  readonly defaults: C;
  /** The keys a config of it may hold: any other is not one of its settings (`commanderFaults`). */
  readonly keys: KeysOf<C>;
  /**
   * What is wrong with the settings `config` holds, each a sentence. It holds no key but its kind's,
   * and its values are as a person or a file gave them: each is checked here.
   */
  faults(config: C): string[];
  create(host: TeamHost, config: C): Control;
}

/**
 * `entry`, checked as a kind of Commander of configs `C`, frozen, as the registry holds it
 * (`COMMANDERS`): a Commander's module writes its kind this way, and the registry hands it only
 * configs of its kind, whose faults it found none of (`createCommander`).
 */
export function explicitEntry<C extends CommanderConfig>(entry: CommanderEntry<C>): CommanderEntry {
  return deepFreeze(entry);
}

/** A registered autonomous policy receives only the team view, even on an explicit host. */
export function commanderEntry<C extends CommanderConfig>(entry: CommanderEntry<C, Commander>): CommanderEntry {
  return explicitEntry<C>({ ...entry, create: (host, config) => deliver(host, entry.create(host, config)) });
}
