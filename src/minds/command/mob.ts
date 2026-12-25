import { commanderEntry, type Commander, type Objective } from "./commander.ts";
import { lyingSince, nearest, worthFighting } from "./goals.ts";
import { share, sharingFaults, type Attacker, type Sharing } from "./share.ts";
import type { SensedBody, TeamLevel } from "./senses.ts";
import type { GroundPoint } from "../../skills/framework/movement.ts";

/** Sight in metres and time spent pursuing a last sighting in seconds. */
const SIGHT_METRES = 14;
const ALERT_SECONDS = 7;

interface Memory {
  /** Its share of the foes seen, by id. */
  foes: readonly string[];
  lastSeen: GroundPoint | null;
  alertedUntil: number;
}

/** Which foes each attacker is given, by its id. */
type Assignment = (attackers: readonly Attacker[]) => ReadonlyMap<string, readonly SensedBody[]>;

/** Pursue assigned foes while visible, then search their last known location before returning home. */
export function pursuit(level: TeamLevel, assign: Assignment): Commander {
  const state = { members: {} as Record<string, Memory>, down: {} as Record<string, number> };
  const memory = (id: string): Memory => state.members[id] ??= { foes: [], lastSeen: null, alertedUntil: 0 };
  return {
    state, sight: SIGHT_METRES,
    command(view) {
      lyingSince(state.down, view, level);
      const objectives = new Map<string, Objective>();
      if (view.look) {
        const foes = view.others.filter(other => worthFighting(other, state.down, view.time));
        const given = assign(view.members.map(({ id, at }) => ({
          id, at, current: memory(id).foes, seen: foes.filter(foe => level.sees(at, foe.at, SIGHT_METRES)),
        })));
        for (const member of view.members) {
          const mind = memory(member.id);
          const foes = given.get(member.id) ?? [];
          mind.foes = foes.map(foe => foe.id);
          const near = nearest(member.at, foes);
          if (near) {
            mind.lastSeen = { ...near.at };
            mind.alertedUntil = view.time + ALERT_SECONDS;
          }
        }
      }
      for (const member of view.members) {
        const mind = memory(member.id);
        const foes = mind.foes.filter(foe => view.living.has(foe));
        if (foes.length) {
          objectives.set(member.id, { kind: "fight", foes, task: "fighting" });
        } else if (mind.lastSeen && view.time < mind.alertedUntil) {
          objectives.set(member.id, { kind: "go", to: mind.lastSeen, task: "searching" });
        } else if (member.home) objectives.set(member.id, { kind: "hold", at: member.home, task: "waiting" });
      }
      return objectives;
    },
  };
}

/** A mob shares visible opponents out among its members. */
export const MOB = commanderEntry<{ readonly kind: "mob" } & Sharing>({
  label: "Mob", sides: ["enemies"], defaults: { kind: "mob" }, keys: { kind: true, foes: true }, faults: sharingFaults,
  create: (level, { foes = 1 }) => pursuit(level, attackers => share(attackers, foes)),
});
