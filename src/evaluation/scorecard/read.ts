/**
 * **How the scorecard reads a bout**: at each decision of each side's mind that reports its offers
 * (`Engagement.offers`), what the chosen offer was priced to deal and take against what the bout gave
 * (`pricesOf`); the strikes each side began, its kicks among them, and its falls; the gaits and
 * navigations it changed between; how long the two stood out of each other's reach, and when they
 * first stood within it; and when each blow that took life landed.
 */
import { SIDES } from "../../game/arena/duel.ts";
import { hypot } from "../../core/math/real.ts";
import { lieOf } from "../../control/ground-reading.ts";
import { Quaternion, Vector3 } from "../../core/math/vector.ts";
import { rootSegment } from "../../core/bodies/read-body.ts";
import { bellyOf, standsOn } from "../../core/bodies/spec/body.ts";
import type { Running } from "../../skills/framework/skills.ts";
import { ARRIVED } from "../../skills/framework/movement.ts";
import { dataOf } from "../../core/data/store.ts";
import { lifeTaken } from "../../combat/blows.ts";
import { foeReach } from "../../minds/option/predictions/exchange/foe.ts";
import { readBout, type BoutReading } from "../contest.ts";
import type { BuiltBout } from "../bout.ts";
import type { Reader } from "../evaluation.ts";

/** The range slices are this wide, m head to head. */
const BAND = .25;

/** A silence is this long with no strike begun by either side, s. */
export const QUIET = 3;

/**
 * Priced against given, summed over choices (`pricesOf`): how many, and the life (a share of a full
 * life) each was priced to take against what the body lost; and of those priced to deal held
 * through their priced duration (`dealing`), what they were priced to deal against what the foe
 * lost. A choice priced to deal nothing is not read for it: the life dealt while it held is the
 * earlier choices'; nor one let go before its duration: its price is what it brings carried out.
 */
export type Prices = { n: number; taken: number; lost: number; dealing: number; dealt: number; given: number };

/**
 * What one side's choices came to, by slice, each read as `pricesOf` reads it: `all`; by what the chosen offer was priced to do
 * (`strike` where it deals, else `move` where it leaves the range further than `ARRIVED` from where
 * it was, as the chooser tells a staying run, else `stay`); by what its mind read the foe doing (`foe <label>`, `Engagement.foe`); by
 * the range head to head it decided at, in bands `BAND` wide (`range <from>`); and by whether it held its
 * priced duration (`held through`) or another was chosen before (`let go`).
 */
export type SideReading = {
  readonly decisions: number;
  readonly prices: Readonly<Record<string, Prices>>;
  /** When each strike it began and committed began, s: an action aimed at a body, not a way up or a rest, which act where the body is. */
  readonly strikes: readonly number[];
  /** When each of those strikes that was a kick began, s: a strike by an end the body stands on (`standsOn`). */
  readonly kicks: readonly number[];
  readonly falls: readonly Fall[];
  /** How many times the gait its legs go by or the navigation selected changed to another (`Running`), not counting the first of each. */
  readonly switches: number;
};

/** How a body lay through a fall: on its back, its front, or a side (`lieOf`'s left and right). */
export type Lay = "back" | "front" | "side";

/**
 * **One fall of a side**: when it went down, s, and how long it was down, s; whether it stood again
 * before the bout ended; how it lay for the most of its time down (`lay`); the seconds of it the
 * other body stood (`exposed`), the share of a full life the body lost in them (`lost`), whether
 * the other began a strike in them (`struck`): a low strike, at a body down; and what the body ran
 * at its last step standing (`ran`).
 */
export type Fall = {
  readonly at: number;
  readonly seconds: number;
  readonly stood: boolean;
  readonly lay: Lay;
  readonly exposed: number;
  readonly lost: number;
  readonly struck: boolean;
  readonly ran: Ran;
};

/**
 * What a body ran at a step: its mind's course, its kind and name where the mind says them
 * (`Engagement.kind`, `phase`), and its gait (`runningKey`), null where none.
 */
export type Ran = { readonly kind: string | null; readonly phase: string | null; readonly legs: string | null };

/**
 * A bout as the scorecard reads it: the contest's reading (`BoutReading`), each side's own
 * (`SideReading`), and when either body was down, each stretch from the step one went down to the
 * step both stood again, s (`grounded`), and the seconds both were (`bothDown`); the seconds with
 * both bodies standing farther apart than either's strikes reach the other (`outOfReach`,
 * `apartReach`), and when they first stood within it, s, null where they never did (`reached`);
 * and when each blow that took life landed, s on the bout's clock (`landed`).
 */
export type ScorecardReading = BoutReading & {
  readonly sides: readonly [SideReading, SideReading];
  readonly grounded: readonly (readonly [number, number])[];
  readonly bothDown: number;
  readonly outOfReach: number;
  readonly reached: number | null;
  readonly landed: readonly number[];
};

/** A fall begun this long after a kick, s, or sooner, is the kicker's fall from it (`kickFalls`). */
export const KICK_FALL = 2;

/** A fall the other body stood over this long, s, or longer, is one a low strike is read over (`lowStruck`). */
export const LOW_DOWN = 2;

/** Whether `kick` was followed within `KICK_FALL` s by a fall of `side`'s own. */
const fellAfter = (side: Pick<SideReading, "falls">, kick: number): boolean =>
  side.falls.some((fall) => fall.at > kick && fall.at <= kick + KICK_FALL);

/** Of a side's kicks, how many were followed within `KICK_FALL` s by a fall of its own. */
export const kickFalls = (side: Pick<SideReading, "kicks" | "falls">): number => side.kicks.filter((kick) => fellAfter(side, kick)).length;

/**
 * A side's kicks begun at its foe down (within one of `foe`'s falls) and at its foe standing, each
 * how many and how many were followed by its own fall (`kickFalls`).
 */
export function kicksAt(side: Pick<SideReading, "kicks" | "falls">, foe: Pick<SideReading, "falls">) {
  const down = side.kicks.filter((kick) => foe.falls.some((fall) => kick >= fall.at && kick <= fall.at + fall.seconds));
  const standing = side.kicks.filter((kick) => !down.includes(kick));
  const of = (kicks: readonly number[]) => ({ kicks: kicks.length, falls: kicks.filter((kick) => fellAfter(side, kick)).length });
  return { down: of(down), standing: of(standing) };
}

/** Of a side's falls the other stood over for `LOW_DOWN` s or longer, how many (`of`), and in how many it began a low strike (`struck`). */
export function lowStruck(side: Pick<SideReading, "falls">): { readonly of: number; readonly struck: number } {
  const long = side.falls.filter((fall) => fall.exposed >= LOW_DOWN);
  return { of: long.length, struck: long.filter((fall) => fall.struck).length };
}

/** The first strike a bout's sides began, s on its clock; null where neither began one. */
export const firstStrike = (reading: Pick<ScorecardReading, "sides">): number | null => {
  const all = [...reading.sides[0].strikes, ...reading.sides[1].strikes];
  return all.length ? Math.min(...all) : null;
};

/** What changes a skill always on (`Running`) is told apart by: its kind, variation and name. */
/** What a body ran before any step read it. */
const NOTHING_RAN: Ran = Object.freeze({ kind: null, phase: null, legs: null });

const runningKey = (one: Running): string => `${one.kind}/${one.variation ?? ""}/${one.label ?? ""}`;

/**
 * **How far either of a bout's bodies reaches the other**, m centre to centre: the farther of the
 * two, each the farthest of its strikes (`foeReach`, as a Mind reads a foe's reach).
 */
function apartReach(duel: BuiltBout["duel"]): number {
  const [a, b] = SIDES.map((side) => duel.duelists[side].built.spec);
  return Math.max(foeReach(dataOf("strike-predictors"), a!), foeReach(dataOf("strike-predictors"), b!));
}

/**
 * **The longest stretch of a bout `seconds` long with no blow taking life**, s: between its start,
 * each blow `landed` that took life, and its end.
 */
export function longestUnlanded({ landed, seconds }: { readonly landed: readonly number[]; readonly seconds: number }): number {
  const marks = [0, ...[...landed].sort((a, b) => a - b), seconds];
  let longest = 0;
  for (let i = 1; i < marks.length; i++) longest = Math.max(longest, marks[i]! - marks[i - 1]!);
  return longest;
}

/**
 * A decision: when, the Option it chose (`name`), whether that Option is held (`OfferTerms.open`),
 * its priced terms, and the slices it is read in.
 */
export type Decision = {
  readonly t: number;
  readonly name: string;
  readonly open: boolean;
  readonly duration: number;
  readonly dealt: number;
  readonly taken: number;
  readonly slices: readonly string[];
};

/**
 * **Priced against given**, one side's `decisions` in time order, its life and its foe's at a time
 * (`lifeAt(0 | 1, t)`, its own 0), the bout ending at `end`, its last bars held past it where
 * `carried`. A run of decisions choosing one Option is one choice, and it holds until another is
 * chosen, at most its priced duration.
 * - What it was priced to take, the others' pressure on the body, against the life the body lost
 *   over the window it was priced for, whatever the body chose in it: a run's whole duration (a
 *   strike's, a walk's, whose danger may come at its end); a held Option's (`open`), priced as
 *   held to the horizon, over the span it was held, its price for that share of its duration.
 * - What it was priced to deal, its own blows, whole, against the life the foe lost over the span
 *   it held, where it held its whole duration: an Option is priced as run to its end (its line's
 *   step, `brings` correcting it by what the record brought each second it ran), so one let go
 *   sooner says nothing of its price; a later choice's blows are that choice's. Those held through
 *   lean to the ones going well, as the Mind lets go one its next look prefers another to: what
 *   its choices bring held without that selection is forked (`research/minds/fork-bank.mjs --pick`).
 * A choice whose window runs past a bout cut by the clock is not read.
 */
export function pricesOf(
  decisions: readonly Decision[],
  lifeAt: (side: 0 | 1, t: number) => number,
  end: number,
  carried: boolean,
): Record<string, Prices> {
  const prices: Record<string, Prices> = {};
  for (let i = 0; i < decisions.length; i++) {
    const d = decisions[i]!;
    let next = i + 1;
    while (next < decisions.length && decisions[next]!.name === d.name) next++;
    i = next - 1;
    const held = Math.min(d.duration, (next < decisions.length ? decisions[next]!.t : end) - d.t);
    const window = d.open ? held : d.duration;
    const taken = d.open && d.duration > 0 ? d.taken * held / d.duration : d.taken;
    if (d.t + window >= end && !carried) continue;
    const lost = lifeAt(0, d.t) - lifeAt(0, d.t + window);
    const given = lifeAt(1, d.t) - lifeAt(1, d.t + held);
    for (const slice of [...d.slices, held < d.duration ? "let go" : "held through"]) {
      const p = prices[slice] ??= { n: 0, taken: 0, lost: 0, dealing: 0, dealt: 0, given: 0 };
      p.n++;
      p.taken += taken;
      p.lost += lost;
      if (d.dealt > 0 && held >= d.duration) {
        p.dealing++;
        p.dealt += d.dealt;
        p.given += given;
      }
    }
  }
  return prices;
}

/** A bout's scorecard reader: the contest's, with each side's decisions read as they are made and priced at the end. */
export function readScorecard(built: BuiltBout): Reader<ScorecardReading> {
  const { duel } = built;
  const contest = readBout(built);
  const times: number[] = [];
  const lives: [number[], number[]] = [[], []];
  const decisions: [Decision[], Decision[]] = [[], []];
  const strikes: [number[], number[]] = [[], []];
  const kicks: [number[], number[]] = [[], []];
  const offered: unknown[] = [null, null];
  const sequence = [0, 0];
  const grounded: [number, number][] = [];
  const landed: number[] = [];
  // Each side's ends it stands on, by segment (`standsOn`), and its root and belly, which say how it lies (`lieOf`).
  const feet = SIDES.map((side) => new Set((duel.duelists[side].built.spec.ends ?? []).filter(standsOn).map((end) => end.segment)));
  const lying = SIDES.map((side) => ({
    root: rootSegment(duel.duelists[side].built),
    belly: bellyOf(duel.duelists[side].built.spec),
    work: { turn: new Quaternion(), way: new Vector3() },
  }));
  // Each side's fall under way: when it began, the seconds the other stood over it and the life
  // lost in them, the seconds it lay each way, and what it ran at its last step standing
  // (`ranStanding`).
  const down: ({ at: number; exposed: number; lost: number; lays: Record<Lay, number>; ran: Ran } | null)[] = [null, null];
  const falls: [Omit<Fall, "struck">[], Omit<Fall, "struck">[]] = [[], []];
  // Each side's skills always on as last read, what it ran at its last step standing, the last gait
  // and navigation each ran by (`runningKey`), and how often they changed.
  const ran: (readonly Running[] | null)[] = [null, null];
  const ranStanding: Ran[] = [NOTHING_RAN, NOTHING_RAN];
  const keys = SIDES.map((): Record<"legs" | "navigation", string | null> => ({ legs: null, navigation: null }));
  const switches = [0, 0];
  let groundedSince: number | null = null;
  let reach: number | null = null;
  let outOfReach = 0;
  let bothDown = 0;
  let reached: number | null = null;
  let blowsRead = 0;
  let last = 0;
  // A fall under way, ended at `end`: how it lay the most of its time.
  const closed = (fall: NonNullable<typeof down[number]>, end: number, stood: boolean): Omit<Fall, "struck"> => {
    const lays = fall.lays;
    const lay: Lay = lays.back >= lays.front && lays.back >= lays.side ? "back" : lays.front >= lays.side ? "front" : "side";
    return { at: fall.at, seconds: end - fall.at, stood, lay, exposed: fall.exposed, lost: fall.lost, ran: fall.ran };
  };
  return {
    afterStep() {
      contest.afterStep();
      const step = duel.clock - last;
      last = duel.clock;
      times.push(duel.clock);
      // The world's clock less the bout's: the bout's runs from its start, a blow and an action are timed on the world's.
      const start = built.world.time - duel.clock;
      for (; blowsRead < duel.blows.length; blowsRead++) {
        const blow = duel.blows[blowsRead]!;
        if (blow.sides.some((side) => lifeTaken(side) > 0)) landed.push(blow.time - start);
      }
      if (SIDES.every((side) => !duel.duelists[side].body.down)) {
        const a = duel.duelists.left.body.physical.centre;
        const b = duel.duelists.right.body.physical.centre;
        if (hypot(a.x - b.x, a.z - b.z) > (reach ??= apartReach(duel))) outOfReach += step;
        else reached ??= duel.clock;
      }
      if (SIDES.every((side) => duel.duelists[side].body.down)) bothDown += step;
      SIDES.forEach((side, s) => {
        const me = duel.duelists[side];
        const foe = duel.duelists[SIDES[1 - s]!];
        const life = duel.life(side);
        const before = lives[s]!.at(-1) ?? life;
        lives[s]!.push(life);
        if (me.body.down) {
          const fall = down[s] ??= { at: duel.clock, exposed: 0, lost: 0, lays: { back: 0, front: 0, side: 0 }, ran: ranStanding[s]! };
          const lie = lieOf(lying[s]!.root, lying[s]!.belly, lying[s]!.work);
          fall.lays[lie === "back" || lie === "front" ? lie : "side"] += step;
          if (!foe.body.down) {
            fall.exposed += step;
            fall.lost += before - life;
          }
        } else if (down[s]) {
          falls[s]!.push(closed(down[s]!, duel.clock, true));
          down[s] = null;
        }
        for (const record of me.minded.skills?.report.ledger ?? []) if (record.sequence > sequence[s]!) {
          sequence[s] = record.sequence;
          if (record.committed && record.target.kind === "body") {
            strikes[s]!.push(record.began - start);
            if (feet[s]!.has(record.effector)) kicks[s]!.push(record.began - start);
          }
        }
        const running = me.minded.skills?.report.running ?? null;
        if (running && running !== ran[s]) {
          ran[s] = running;
          for (const one of running) {
            if (one.service === "guard") continue;
            const key = runningKey(one);
            const was = keys[s]![one.service];
            if (was !== null && was !== key) switches[s]!++;
            keys[s]![one.service] = key;
          }
        }
        const engagement = me.minded.report?.engagement;
        const offers = engagement?.offers;
        if (!me.body.down) ranStanding[s] = { kind: engagement?.kind ?? null, phase: engagement?.phase ?? null, legs: keys[s]!.legs };
        if (!engagement || !offers || offers === offered[s]) return;
        offered[s] = offers;
        const terms = offers.find((offer) => offer.name === engagement.phase)?.terms;
        if (!terms) return;
        const a = me.body.physical.head;
        const b = foe.body.physical.head;
        const range = hypot(a.x - b.x, a.z - b.z);
        const kind = terms.dealt > 0 ? "strike" : Math.abs(terms.exit.range - range) > ARRIVED ? "move" : "stay";
        const band = `range ${(Math.floor(range / BAND) * BAND).toFixed(2)}`;
        decisions[s]!.push({
          t: duel.clock,
          name: engagement.phase,
          open: terms.open,
          duration: terms.duration,
          dealt: terms.dealt,
          taken: terms.taken,
          slices: ["all", kind, ...engagement.foe ? [`foe ${engagement.foe}`] : [], band],
        });
      });
      const either = SIDES.some((side) => duel.duelists[side].body.down);
      if (either && groundedSince === null) groundedSince = duel.clock;
      else if (!either && groundedSince !== null) {
        grounded.push([groundedSince, duel.clock]);
        groundedSince = null;
      }
    },
    get ended() { return contest.ended; },
    reading() {
      const read = contest.reading();
      const end = duel.clock;
      // Past a bout ended by a body's life, its last bars hold; one ended otherwise is cut there.
      const carried = read.bars.some((bar) => bar <= 0);
      const lifeAt = (s: number, t: number): number => {
        let lo = 0;
        let hi = times.length - 1;
        if (hi < 0 || t < times[0]!) return 1;
        while (lo < hi) {
          const mid = (lo + hi + 1) >> 1;
          if (times[mid]! <= t + 1e-9) lo = mid; else hi = mid - 1;
        }
        return lives[s]![lo]!;
      };
      // Each side's falls, one under way at the end not stood from; a strike begun by a side down is no low strike.
      const all = SIDES.map((_, s) => down[s] ? [...falls[s]!, closed(down[s]!, end, false)] : falls[s]!);
      const standing = (s: number, t: number) => !all[s]!.some((fall) => t >= fall.at && t < fall.at + fall.seconds);
      // Each side's reading, the left side's (0) first.
      const sideOf = (s: number): SideReading => {
        const prices = pricesOf(decisions[s]!, (side, t) => lifeAt(side === 0 ? s : 1 - s, t), end, carried);
        const other = 1 - s;
        const struck = (fall: Omit<Fall, "struck">) =>
          strikes[other]!.some((t) => t >= fall.at && t <= fall.at + fall.seconds && standing(other, t));
        return {
          decisions: decisions[s]!.length,
          prices,
          strikes: strikes[s]!,
          kicks: kicks[s]!,
          falls: all[s]!.map((fall) => ({ ...fall, struck: struck(fall) })),
          switches: switches[s]!,
        };
      };
      const sides: readonly [SideReading, SideReading] = [sideOf(0), sideOf(1)];
      return {
        ...read,
        sides,
        grounded: groundedSince === null ? grounded : [...grounded, [groundedSince, end] as [number, number]],
        bothDown,
        outOfReach,
        reached,
        landed,
      };
    },
  };
}

/**
 * Of a bout `seconds` long, the seconds after its first strike begun (`fought`), how many of them
 * passed in gaps over `QUIET` s with no strike begun by either side (`silent`), and of those how
 * many with both bodies standing, outside the stretches either was `grounded` (`standing`); null
 * where no strike began. `strikes` is when each side's began, s, in any order.
 */
export function silenceOf({ strikes, seconds, grounded }: {
  readonly strikes: readonly number[];
  readonly seconds: number;
  readonly grounded: readonly (readonly [number, number])[];
}): { readonly silent: number; readonly standing: number; readonly fought: number } | null {
  const times = [...strikes].sort((a, b) => a - b);
  if (!times.length) return null;
  const marks = [...times, seconds];
  let silent = 0;
  let down = 0;
  for (let i = 1; i < marks.length; i++) {
    const from = marks[i - 1]!;
    const to = marks[i]!;
    if (to - from <= QUIET) continue;
    silent += to - from;
    for (const [a, b] of grounded) down += Math.max(0, Math.min(b, to) - Math.max(a, from));
  }
  return { silent, standing: silent - down, fought: seconds - times[0]! };
}

/** A scorecard reading's silence (`silenceOf`), both sides' strikes. */
export const readingSilence = (reading: ScorecardReading) =>
  silenceOf({ strikes: [...reading.sides[0].strikes, ...reading.sides[1].strikes], seconds: reading.seconds, grounded: reading.grounded });
