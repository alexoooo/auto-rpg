import { deepFreeze } from "../../core/state.ts";
import { configured, type Kind, type Kinds } from "../../parts/kinds.ts";
import type { PartConfig } from "../../parts/parts.ts";
import type { SensedBody } from "../../minds/command/senses.ts";
import type { Orders } from "../../minds/orders.ts";
import type { ActionStatus, Ended } from "../../skills/framework/action.ts";
import type { GroundPoint } from "../../skills/framework/movement.ts";
import type { KitEntry, MenuAsk, MenuEntry } from "../../skills/framework/menu.ts";

/**
 * What a script reads of the body it orders, as the bout and the body's Mind report it
 * (`MindReport`): null where its Mind reports none.
 */
export interface ScriptBody {
  /** Where it stands on the ground: its centre of mass. */
  readonly at: GroundPoint;
  /** The way its legs face, radians from +z toward +x. */
  readonly heading: number | null;
  /** The actions its body has, those under way and those ended. */
  readonly kit: readonly KitEntry[] | null;
  readonly actions: readonly ActionStatus[] | null;
  readonly ended: readonly Ended[] | null;
  /** Its choices now, read at each call: all of them, or those `asked` asks for. */
  menu(asked?: MenuAsk): readonly MenuEntry[] | null;
}

/** What a script reads each step: the bout's clock, s, its own body, and every other. */
export interface ScriptView {
  readonly time: number;
  readonly body: ScriptBody;
  readonly others: readonly SensedBody[];
}

/** Where a script is with its body: its phase, and why where its phase has a reason ("" where not). */
export interface ScriptStatus {
  readonly phase: string;
  readonly reason: string;
}

/**
 * **A script**: the orders one body is given, step by step, for a drill or an evaluation. It can say
 * anything a Mind can be told, down to the limb and the region. It leads no team and is no
 * Commander: the bout asks it after sensing and before the Minds decide.
 */
export interface OrderScript {
  /** Its memory: plain data, saved and loaded whole. */
  readonly state: object;
  /** This step's orders; null leaves the last given as they are. */
  orders(view: ScriptView): Orders | null;
  readonly status: ScriptStatus;
}

/** **A script's config**: plain data naming its kind, as a Mind's does. */
export type ScriptConfig = PartConfig;

/** **A kind of script**, of configs `C`. */
export interface ScriptEntry<C extends ScriptConfig = ScriptConfig> extends Kind<C> {
  create(config: C): OrderScript;
}

export type ScriptRegistry = Kinds<ScriptEntry>;

/**
 * `entry`, checked as a kind of script of configs `C`, frozen, as the registry holds it: it is
 * handed only configs of its kind without faults (`createScript`).
 */
export function scriptEntry<C extends ScriptConfig>(entry: ScriptEntry<C>): ScriptEntry {
  return deepFreeze(entry);
}

/** A script of `config`; a thrown error for a kind none has or a config with faults. */
export const createScript = (scripts: ScriptRegistry, config: ScriptConfig): OrderScript =>
  configured(scripts, config, "script").create(config);
