import type { BodyLevel } from "../core/bodies/muscle/driver.ts";

/**
 * **Which bodies run themselves**: one rule for every fight with more bodies than fight at once.
 * A body with nothing to do and nobody near is `fixed`; any other is `full` in the fight and `limp`
 * out of it (`BodyLevel`, `src/core/bodies/muscle/driver.ts`). A body in the fight has nothing to do when
 * it has waited `pause` seconds, or is fixed and waits; one out of it, once it has lain `settle` seconds.
 *
 * **Somebody is near** a body when a body going somewhere (in the fight, at `full`, not waiting),
 * itself apart, is nearer than `company` if it is fixed and `clear` if it is not; or, for a body in
 * the fight, a foe (a body of another side in the fight) is nearer than `wake` if it is fixed and
 * `rest` if it is not. A foe counts by sight and a walker by reach; nobody watches for the dead, so
 * only a walker is near one.
 *
 * A level is read from the game alone, never from the machine, so a fight is the same on every
 * machine: there is no cap on the bodies at `full`. The fight gives the distances.
 */

/** What a fight says of one body, for its level. */
export interface LevelAsk {
  /** The level it is at. */
  readonly level: BodyLevel;
  readonly side: string;
  /** Where it is on the ground, m. */
  readonly at: { readonly x: number; readonly z: number };
  /** How long it has been out of the fight, for good, s; null while it is in it. */
  readonly out: number | null;
  /** How long it has been in the fight with nothing to do where it is, s; null while it has something to do. */
  readonly waited: number | null;
  /** Whether others go through it (`BodySense.passable`): one out of the fight for good, from when its fall has ended. */
  readonly passable: boolean;
}

/**
 * A fight's distances. Each pair is a line to cross coming and a farther one going, so a body on a line is not fixed and let go by turns.
 */
export interface LevelRule {
  /** A fixed body in the fight is let go with a foe nearer than `wake`, m, and a waiting one is fixed with every foe beyond `rest`. */
  readonly wake: number;
  readonly rest: number;
  /**
   * The same two for a body going somewhere, m: a fixed body in the fight is let go with one nearer than
   * `company`, and fixed with every one beyond `clear`.
   */
  readonly company: number;
  readonly clear: number;
  /**
   * The same two where the fixed body lies out of the fight, m. It is as long as a body, and one that falls beside it has its limbs
   * against it from farther off: under a body that does not give he cannot get up. Not asked of one that others go through.
   */
  readonly beside: number;
  readonly apart: number;
  /** How long a body in the fight stands waiting before it may be fixed, s: long enough to come to rest, where it may be seen. */
  readonly pause: number;
  /**
   * How long a body out of the fight lies loose before it may be fixed, s: long enough for its fall to end. One that others go through
   * lies loose as long again, as it may have lain on one of them, and then is fixed whoever is near.
   */
  readonly settle: number;
}

/** The ground distance between two places, m. */
const apart = (a: LevelAsk["at"], b: LevelAsk["at"]): number => {
  const x = a.x - b.x;
  const z = a.z - b.z;
  return Math.sqrt(x * x + z * z);
};

/** Whether `body` is going somewhere: in the fight, at `full`, and not waiting. */
const going = (body: LevelAsk): boolean => body.out === null && body.level === "full" && body.waited === null;

/**
 * Whether anybody of `bodies` but `self` is near a body at `at` on `side`, in the fight or not, by
 * the farther lines (`clear`, `rest`) or the nearer ones (`company`, `wake`).
 */
function near(at: LevelAsk["at"], side: string, fighting: boolean, self: LevelAsk | null, bodies: readonly LevelAsk[],
  walker: number, foe: number): boolean {
  for (const other of bodies) {
    if (other === self) continue;
    const d = apart(at, other.at);
    if (going(other) && d < walker) return true;
    if (fighting && other.out === null && other.side !== side && d < foe) return true;
  }
  return false;
}

/** Each body's level, in `bodies`' order. */
export function levelsOf(bodies: readonly LevelAsk[], rule: LevelRule): BodyLevel[] {
  return bodies.map((body) => {
    const fighting = body.out === null;
    const fixed = body.level === "fixed";
    const idle = fighting ? body.waited !== null && (fixed || body.waited >= rule.pause)
      : body.out! >= (body.passable ? 2 : 1) * rule.settle;
    const [nearer, farther] = fighting ? [rule.company, rule.clear] : [rule.beside, rule.apart];
    const nearby = !body.passable
      && near(body.at, body.side, fighting, body, bodies, fixed ? nearer : farther, fixed ? rule.wake : rule.rest);
    return idle && !nearby ? "fixed" : fighting ? "full" : "limp";
  });
}

/**
 * Whether a body in the fight at `at` on `side`, fixed or not yet built, is to be let go: a foe in
 * the fight is nearer than `rule.wake`, or a body going somewhere nearer than `rule.company`.
 */
export function stirs(at: LevelAsk["at"], side: string, bodies: readonly LevelAsk[], rule: LevelRule): boolean {
  return near(at, side, true, null, bodies, rule.company, rule.wake);
}
