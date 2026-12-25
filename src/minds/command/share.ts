import type { GroundPoint } from "../../skills/framework/movement.ts";
import { distance } from "./goals.ts";
import type { SensedBody } from "./senses.ts";

/**
 * How foes are shared out (`share`), m: what each attacker already given a foe adds to its cost for
 * the next (`load`), and what a foe already in an attacker's share takes off its own (`keep`), so
 * that a share holds from one look to the next.
 */
const SHARE = Object.freeze({ load: 3, keep: 1 });

/** A Commander's setting for how it shares foes out: the most foes each member is given at once, 1 where it names none. */
export interface Sharing {
  readonly foes?: number;
}

/** What is wrong with a config's `Sharing`. */
export const sharingFaults = ({ foes }: Sharing): string[] =>
  foes === undefined || Number.isInteger(foes) && foes >= 1 ? [] : ["foes: a whole number, 1 or more"];

/** An attacker to be given foes: who it is, where it stands, its share now, and the foes it sees. */
export interface Attacker {
  readonly id: string;
  readonly at: GroundPoint;
  readonly current: readonly string[];
  readonly seen: readonly SensedBody[];
}

/**
 * **The foes shared out among the attackers**: they take a foe each in turn, in order of how near
 * each stands to the nearest foe it sees (the team's order between equals), until every foe seen is
 * someone's or each attacker has `most`. Each takes the foe it sees that costs it least: its distance, `SHARE.load` more for
 * each attacker already given that foe, and `SHARE.keep` less for one in its share now; after its
 * first, only one that nobody has. So a lone attacker is given the nearest `most` it sees, and more attackers
 * than foes double up. A share is in the order seen; which of it to fight is the attacker's to
 * choose. An attacker that sees none is given none.
 */
export function share(attackers: readonly Attacker[], most: number): Map<string, readonly SensedBody[]> {
  const nearness = (attacker: Attacker) => attacker.seen.reduce((best, foe) => Math.min(best, distance(attacker.at, foe.at)), Infinity);
  const order = attackers.map((attacker, i) => ({ attacker, i, near: nearness(attacker) })).sort((a, b) => a.near - b.near || a.i - b.i);
  const load = new Map<string, number>();
  const taken = new Map<string, Set<string>>(attackers.map(({ id }) => [id, new Set()]));
  /** Give `attacker` the one of `foes` that costs it least; whether there was one. */
  const take = ({ id, at, current }: Attacker, foes: readonly SensedBody[]): boolean => {
    let chosen: SensedBody | null = null;
    let best = Infinity;
    for (const foe of foes) {
      const cost = distance(at, foe.at) + SHARE.load * (load.get(foe.id) ?? 0) - (current.includes(foe.id) ? SHARE.keep : 0);
      if (cost < best) {
        best = cost;
        chosen = foe;
      }
    }
    if (!chosen) return false;
    taken.get(id)!.add(chosen.id);
    load.set(chosen.id, (load.get(chosen.id) ?? 0) + 1);
    return true;
  };
  for (const { attacker } of order) take(attacker, attacker.seen);
  let left = true;
  for (let round = 1; left && round < most; round++) {
    left = false;
    for (const { attacker } of order) if (take(attacker, attacker.seen.filter(foe => !load.has(foe.id)))) left = true;
  }
  return new Map(attackers.map(({ id, seen }) => [id, seen.filter(foe => taken.get(id)!.has(foe.id))]));
}
