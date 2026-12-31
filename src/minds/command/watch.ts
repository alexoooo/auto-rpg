import { commanderEntry, type MemberView } from "./commander.ts";
import { direction } from "./goals.ts";
import { ALERT_SECONDS, pursuit, type Sighting } from "./mob.ts";
import { share, sharingFaults, type Sharing } from "./share.ts";
import type { TeamLevel } from "./senses.ts";
import { cos, sin } from "../../core/math/real.ts";
import type { GroundPoint } from "../../skills/framework/movement.ts";

/** What members of a watch notice along a clear line, and how they pass it on, set by eye. Lengths in metres. */
interface Notices {
  /** How far one sees ahead of it, and any way once alert. */
  readonly ahead: number;
  /** How far one notices any other way: a foe near enough to be heard. */
  readonly around: number;
  /** How long until its group knows what one noticed, s. */
  readonly word: number;
  /** How far a shout reaches another group. */
  readonly shout: number;
}

export const WATCHES: { readonly kind: "watch" } & Notices = { kind: "watch", ahead: 8, around: 3, word: 0.8, shout: 8 };
/** The cosine of how far to either side of the way it faces one sees ahead: 60 degrees. */
const AHEAD_COSINE = 0.5;

/** How far one of `notices` at `at`, looking `way` (null: every way), notices a foe that is at `foe`, along a clear line, m. */
export function noticeMetres(
  { ahead, around }: Pick<Notices, "ahead" | "around">, at: GroundPoint, way: GroundPoint | null, foe: GroundPoint,
): number {
  const to = direction(at, foe);
  return !way || way.x * to.x + way.z * to.z >= AHEAD_COSINE ? Math.max(ahead, around) : around;
}
/** One who lies at his post notices only who comes this near, m. */
const STIRRED = 1.5;
/** Whether `member` lies at his post still: he is held there, and so looks no way. One who has got up watches as the others do. */
const lies = ({ post, heading }: MemberView): boolean => post?.does.kind === "lie" && heading === null;
/** Whether a shout wakes `member`: anybody but the dead, who lie until somebody is by them. */
const hears = (member: MemberView): boolean => !lies(member) || member.post?.does.kind === "lie" && member.post.does.known;
/** The most who go after a foe at once; a shout calls no group that would make those called more. */
export const MOST_CALLED = 4;

/** What a group knows of its foes: where one was last seen and when, and since when it has known, s. */
interface Word {
  since: number;
  last: Sighting;
}

/** Who notices whom in a watch on `level`: each what is ahead of it or close by, and then its group. */
function watchful(level: TeamLevel, { ahead, around, word, shout }: Notices) {
  const state = { groups: {} as Record<string, Word> };
  /** The way `member` looks: its legs', or, where nothing says, its post's; null for any. */
  const looks = ({ heading, post }: MemberView): GroundPoint | null =>
    heading === null ? post?.face ?? null : { x: sin(heading), z: cos(heading) };
  /** A member's group: its post's, or itself alone. */
  const groupOf = ({ id, post }: MemberView): string => post?.group ?? id;
  return {
    state, sight: Math.max(ahead, around), most: MOST_CALLED, close: around,
    notices(member: MemberView, foe: { readonly at: GroundPoint }, alert: boolean): boolean {
      if (!alert && lies(member)) return level.sees(member.at, foe.at, STIRRED);
      return level.sees(member.at, foe.at, noticeMetres({ ahead, around }, member.at, alert ? null : looks(member), foe.at));
    },
    tells({ time, members }: { readonly time: number; readonly members: readonly MemberView[] },
      saw: ReadonlyMap<string, GroundPoint>): ReadonlyMap<string, Sighting> {
      const { groups } = state;
      for (const [group, known] of Object.entries(groups)) if (time - known.last.time > ALERT_SECONDS) delete groups[group];
      for (const member of members) {
        const at = saw.get(member.id);
        if (at) (groups[groupOf(member)] ??= { since: time, last: { at, time } }).last = { at: { ...at }, time };
      }
      const called = () => members.filter(member => groups[groupOf(member)]).length;
      for (const member of members) {
        const at = saw.get(member.id);
        if (!at) continue;
        for (const other of members) {
          const group = groupOf(other);
          if (groups[group] || !hears(other) || !level.sees(member.at, other.at, shout)) continue;
          if (called() + members.filter(one => groupOf(one) === group).length > MOST_CALLED) continue;
          groups[group] = { since: time, last: { at: { ...at }, time } };
        }
      }
      const told = new Map<string, Sighting>();
      for (const member of members) {
        const known = groups[groupOf(member)];
        if (known && time - known.since >= word) told.set(member.id, known.last);
      }
      return told;
    },
  };
}

/** **A watch**: a mob whose members notice only what is ahead of them or close by, and then tell their group. */
export const WATCH = commanderEntry<{ readonly kind: "watch" } & Partial<Notices> & Sharing>({
  label: "Watch", sides: ["enemies"], defaults: WATCHES,
  keys: { kind: true, foes: true, ahead: true, around: true, word: true, shout: true },
  faults: ({ foes, ahead = 0, around = 0, word = 0, shout = 0 }) => [
    ...sharingFaults({ foes }),
    ...Object.entries({ ahead, around, word, shout }).filter(([, value]) => !(Number.isFinite(value) && value >= 0))
      .map(([name]) => `${name}: a number, 0 or more`),
  ],
  create: (level, { foes = 1, ...given }) => pursuit(level, attackers => share(attackers, foes), watchful(level, { ...WATCHES, ...given })),
});
