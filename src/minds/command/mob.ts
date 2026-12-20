import { commanderEntry } from "./kind.ts";
import { lyingSince, worthFighting } from "./goals.ts";
import { spread, type Attacker } from "./spread.ts";
import type { Commander, Objective, SensedBody, TeamHost } from "./team.ts";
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
export function pursuit({ level }: TeamHost, assign: (attackers: readonly Attacker[]) => Map<string, SensedBody>): Commander {
  const state = { members: {} as Record<string, Memory>, down: {} as Record<string, number> };
  const memory = (id: string): Memory => state.members[id] ??= { target: null, lastSeen: null, alertedUntil: 0 };
  return {
    state,
    decide(view) {
      lyingSince(state.down, view, level);
      const active = view.members.filter(m => m.fighting && !m.fixed);
      const objectives = new Map<string, Objective>();
      if (view.look) {
        const foes = view.others.filter(other => worthFighting(other, state.down, view.time));
        const given = assign(active.map(({ id, at }) => ({
          id, at, current: memory(id).target, seen: foes.filter(foe => level.sees(at, foe.at, SIGHT_METRES)),
        })));
        for (const member of active) {
          const mind = memory(member.id);
          const foe = given.get(member.id);
          mind.target = foe?.id ?? null;
          if (foe) {
            mind.lastSeen = { ...foe.at };
            mind.alertedUntil = view.time + ALERT_SECONDS;
          }
        }
      }
      for (const member of active) {
        const mind = memory(member.id);
        if (mind.target && view.others.some(foe => foe.id === mind.target && foe.fighting)) {
          objectives.set(member.id, { kind: "engage", foe: mind.target });
        } else if (mind.lastSeen && view.time < mind.alertedUntil) {
          objectives.set(member.id, { kind: "travel", destination: mind.lastSeen });
        } else objectives.set(member.id, { kind: "hold", post: member.home });
      }
      return { objectives, looked: view.look };
    },
    idle(member, time) {
      const mind = state.members[member];
      return !mind || mind.target === null && mind.alertedUntil <= time;
    },
    report(member) {
      return { target: state.members[member]?.target ?? null, task: "", drill: null, forced: false, selected: false };
    },
    notice: "",
  };
}

/** A mob shares visible opponents among its members. */
export const MOB = commanderEntry<{ readonly kind: "mob" }>({
  label: "Mob", sides: ["enemies"], defaults: { kind: "mob" }, keys: { kind: true }, faults: () => [],
  create: (host: TeamHost) => pursuit(host, spread),
});
