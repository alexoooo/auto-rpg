import frontier from "../../assets/hub/frontier.json" with { type: "json" };
import type { Loadout } from "../core/bodies/items/held.ts";

/** A fighter on the hub's frontier (`hub/server.mjs`): what it is, its rating and its compute, CPU ms a second of a fight. */
export interface FrontierFighter {
  readonly fighter: string;
  /** What it is beside its body: its mind preset, the skills it adds or drops. */
  readonly label: string;
  readonly rating: number;
  readonly compute: number;
  readonly configuration: {
    readonly body: string;
    readonly physique: Readonly<Record<string, number>>;
    readonly attributes: Readonly<Record<string, number>>;
    readonly loadout: readonly string[];
    readonly skills: readonly string[];
    /** A preset's id (`MINDS`). */
    readonly mind: string;
  };
}

const FRONTIER: readonly FrontierFighter[] = frontier;

/**
 * **The frontier for a body of `model` holding `loadout`**: the fighters the hub rated and read no
 * other is both stronger and cheaper than, the cheapest first; those of its own physique only,
 * which the Arena does not set.
 */
export function frontierFor(model: string, loadout: Loadout): readonly FrontierFighter[] {
  return FRONTIER.filter(({ configuration: c }) => c.body === model && c.loadout[0] === loadout.left && c.loadout[1] === loadout.right
    && Object.keys(c.physique).length === 0);
}
