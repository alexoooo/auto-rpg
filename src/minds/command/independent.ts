import { commanderEntry } from "./commander.ts";
import { nearest } from "./goals.ts";
import { allRound, pursuit } from "./mob.ts";

/** Each member is given its nearest visible foe, whomever the other members were given. */
export const INDEPENDENT = commanderEntry<{ readonly kind: "independent" }>({
  label: "Independent", sides: ["enemies"], defaults: { kind: "independent" }, keys: { kind: true }, faults: () => [],
  create: (level) => pursuit(level, attackers => new Map(attackers.map(({ id, at, seen }) => {
    const near = nearest(at, seen);
    return [id, near ? [near] : []];
  })), allRound(level)),
});
