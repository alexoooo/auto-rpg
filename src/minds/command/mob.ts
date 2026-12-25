import { commanderEntry, type Commander, type Objective } from "./commander.ts";
import { lyingSince, worthFighting } from "./goals.ts";
import { spread, type Attacker } from "./spread.ts";
import type { SensedBody, TeamLevel } from "./senses.ts";
import type { GroundPoint } from "../../skills/framework/movement.ts";

/** Sight in metres and time spent pursuing a last sighting in seconds. */
const SIGHT_METRES = 14;
const ALERT_SECONDS = 7;

interface Memory {
  target: string | null;
  lastSeen: GroundPoint | null;
  alertedUntil: number;
}

/** Pursue assigned foes while visible, then search their last known location before returning home. */
export function pursuit(level: TeamLevel, assign: (attackers: readonly Attacker[]) => Map<string, SensedBody>): Commander {
  const state = { members: {} as Record<string, Memory>, down: {} as Record<string, number> };
  const memory = (id: string): Memory => state.members[id] ??= { target: null, lastSeen: null, alertedUntil: 0 };
  return {
    state, sight: SIGHT_METRES,
    command(view) {
      lyingSince(state.down, view, level);
      const objectives = new Map<string, Objective>();
      if (view.look) {
        const foes = view.others.filter(other => worthFighting(other, state.down, view.time));
        const given = assign(view.members.map(({ id, at }) => ({
          id, at, current: memory(id).target, seen: foes.filter(foe => level.sees(at, foe.at, SIGHT_METRES)),
        })));
        for (const member of view.members) {
          const mind = memory(member.id);
          const foe = given.get(member.id);
          mind.target = foe?.id ?? null;
          if (foe) {
            mind.lastSeen = { ...foe.at };
            mind.alertedUntil = view.time + ALERT_SECONDS;
          }
        }
      }
      for (const member of view.members) {
        const mind = memory(member.id);
        if (mind.target && view.living.has(mind.target)) {
          objectives.set(member.id, { kind: "fight", foe: mind.target, task: "fighting" });
        } else if (mind.lastSeen && view.time < mind.alertedUntil) {
          objectives.set(member.id, { kind: "go", to: mind.lastSeen, task: "searching" });
        } else if (member.home) objectives.set(member.id, { kind: "hold", at: member.home, task: "waiting" });
      }
      return objectives;
    },
  };
}

/** A mob shares visible opponents among its members. */
export const MOB = commanderEntry<{ readonly kind: "mob" }>({
  label: "Mob", sides: ["enemies"], defaults: { kind: "mob" }, keys: { kind: true }, faults: () => [],
  create: (level) => pursuit(level, spread),
});
