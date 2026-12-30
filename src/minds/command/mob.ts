import { commanderEntry, type Commander, type MemberView, type Objective, type TeamView } from "./commander.ts";
import { ARRIVAL, arrived, distance, lyingSince, nearest, worthFighting } from "./goals.ts";
import { share, sharingFaults, type Attacker, type Sharing } from "./share.ts";
import type { SensedBody, TeamLevel } from "./senses.ts";
import type { GroundPoint } from "../../skills/framework/movement.ts";

/** Sight in metres and time spent pursuing a last sighting in seconds. */
const SIGHT_METRES = 14;
export const ALERT_SECONDS = 7;

interface Memory {
  /** Its share of the foes seen, by id. */
  foes: readonly string[];
  lastSeen: GroundPoint | null;
  alertedUntil: number;
  /** Which of its post's places it walks to next, where it goes between several. */
  next: number;
}

/** Where a foe was, and when, s. */
export interface Sighting {
  readonly at: GroundPoint;
  readonly time: number;
}

/** **Who notices a foe** in a pursuit, and whom they tell. */
interface Notice {
  /** What it remembers: plain data. */
  readonly state: object;
  /** The farthest any of them sees along a clear line, m. */
  readonly sight: number;
  /**
   * The most who go after a foe at once: another keeps to his post until one of them falls or gives up, or a foe is within
   * `close` of him, m.
   */
  readonly most: number;
  readonly close: number;
  /** Whether `member` notices `foe`; `alert` while it fights or searches. */
  notices(member: MemberView, foe: SensedBody, alert: boolean): boolean;
  /** What each member is told at a look, by its id, of the foes the others `saw`. */
  tells(view: TeamView, saw: ReadonlyMap<string, GroundPoint>): ReadonlyMap<string, Sighting>;
}

/** Everybody sees all round and goes after what it sees, and tells nobody. */
export const allRound = (level: TeamLevel): Notice => ({
  state: {}, sight: SIGHT_METRES, most: Infinity, close: 0,
  notices: ({ at }, foe) => level.sees(at, foe.at, SIGHT_METRES), tells: () => new Map(),
});

/** Which foes each attacker is given, by its id. */
type Assignment = (attackers: readonly Attacker[]) => ReadonlyMap<string, readonly SensedBody[]>;

/** Pursue assigned foes while they are noticed, then search where they last were before returning to the post. */
export function pursuit(level: TeamLevel, assign: Assignment, { state: noticed, sight, most, close, notices, tells }: Notice): Commander {
  const state = { members: {} as Record<string, Memory>, down: {} as Record<string, number>, noticed };
  const memory = (id: string): Memory => state.members[id] ??= { foes: [], lastSeen: null, alertedUntil: 0, next: 0 };
  /** What a member does that nothing calls away; null for one with no post. */
  const onPost = (member: MemberView): Objective | null => {
    const { post } = member;
    if (!post) return null;
    switch (post.does.kind) {
      case "stand": return { kind: "hold", at: post.at, face: post.face, task: "waiting" };
      case "walk": {
        const { places } = post.does;
        const mind = memory(member.id);
        if (arrived(member, places[mind.next]!, ARRIVAL.point)) mind.next = (mind.next + 1) % places.length;
        return { kind: "go", to: places[mind.next]!, walk: true, task: "on the rounds" };
      }
      case "lie": return { kind: "hold", at: post.at, face: null, task: "lying still" };
      default: {
        const unknown: never = post.does;
        throw new Error(`no duty ${JSON.stringify(unknown)}`);
      }
    }
  };
  const roused = (id: string, time: number): boolean => time < memory(id).alertedUntil;
  /** `attackers` with nothing seen by those there is no room for: those after a foe already go first, then the nearest to one. */
  const withRoom = (attackers: readonly Attacker[], time: number): readonly Attacker[] => {
    let room = most - attackers.filter(({ id }) => roused(id, time)).length;
    const kept = new Set<string>();
    const fresh = attackers.filter(({ id, seen }) => seen.length > 0 && !roused(id, time))
      .map(({ id, at, seen }) => ({ id, metres: Math.min(...seen.map(foe => distance(at, foe.at))) }))
      .sort((a, b) => a.metres - b.metres);
    for (const { id, metres } of fresh) if (room-- <= 0 && metres > close) kept.add(id);
    return attackers.map(attacker => kept.has(attacker.id) ? { ...attacker, seen: [] } : attacker);
  };
  return {
    state, sight,
    command(view) {
      lyingSince(state.down, view, level);
      const objectives = new Map<string, Objective>();
      if (view.look) {
        const foes = view.others.filter(other => worthFighting(other, state.down, view.time));
        const given = assign(withRoom(view.members.map((member) => {
          const { id, at } = member;
          return { id, at, current: memory(id).foes, seen: foes.filter(foe => notices(member, foe, roused(id, view.time))) };
        }), view.time));
        const saw = new Map<string, GroundPoint>();
        for (const member of view.members) {
          const mind = memory(member.id);
          const foes = given.get(member.id) ?? [];
          mind.foes = foes.map(foe => foe.id);
          const near = nearest(member.at, foes);
          if (near) {
            saw.set(member.id, mind.lastSeen = { ...near.at });
            mind.alertedUntil = view.time + ALERT_SECONDS;
          }
        }
        let room = most - view.members.filter(({ id }) => roused(id, view.time)).length;
        for (const [id, { at, time }] of tells(view, saw)) {
          const mind = memory(id);
          if (saw.has(id) || time + ALERT_SECONDS <= mind.alertedUntil) continue;
          if (!roused(id, view.time) && room-- <= 0) continue;
          mind.lastSeen = { ...at };
          mind.alertedUntil = time + ALERT_SECONDS;
        }
      }
      for (const member of view.members) {
        const mind = memory(member.id);
        const foes = mind.foes.filter(foe => view.living.has(foe));
        if (foes.length) {
          objectives.set(member.id, { kind: "fight", foes, task: "fighting" });
        } else if (mind.lastSeen && view.time < mind.alertedUntil) {
          objectives.set(member.id, { kind: "go", to: mind.lastSeen, task: "searching" });
        } else {
          const duty = onPost(member);
          if (duty) objectives.set(member.id, duty);
        }
      }
      return objectives;
    },
  };
}

/** A mob shares visible opponents out among its members. */
export const MOB = commanderEntry<{ readonly kind: "mob" } & Sharing>({
  label: "Mob", sides: ["enemies"], defaults: { kind: "mob" }, keys: { kind: true, foes: true }, faults: sharingFaults,
  create: (level, { foes = 1 }) => pursuit(level, attackers => share(attackers, foes), allRound(level)),
});
