import { segmentMass } from "../../../combat/blow-life.ts";
import { impactEnergy } from "../../../combat/impact.ts";
import { lifeFactor } from "../../../combat/pool.ts";
import type { Rulebook } from "../../../combat/rulebook.ts";
import type { BodySense } from "../../../core/bodies/senses.ts";
import { CONTACT_FRICTION } from "../../../core/constants.ts";
import { acos, atan2, cos, hypot, sin } from "../../../core/math/real.ts";
import { wrap } from "../../../core/math/turn.ts";
import { Vector3 } from "../../../core/math/vector.ts";
import type { Window } from "../../framework/action.ts";
import { regionSegments, sensedActionTarget } from "../../framework/action-aim.ts";
import { crossingsOf, type Crossing, type SweepSample } from "../../perception/sweep.ts";
import {
  MIDDLE, POINTS, swingOf, type CutAsk, type CutPath, type Footing, type KnownSwing, type SwingAim, type SwingChoice,
} from "./cut-path.ts";

/** How many places to stand a swing is tried from. */
const STANDS = 14;

/** How much more another swing must do than the one he is at for him to go over to it: a hair's difference has him waver. */
const BETTER = 1.1;

/** The share of what the best place gives that one further off gives for it to be stood in: out there less reaches him. */
const AS_GOOD = .7;

/** The share of the best from any place that where the body stands must give for the swing to be thrown from there. */
const THROWN = .4;

/** The least a swing is to do for it to be thrown, as a share of what its blade holds at its fastest: less is no cut. */
const LEAST = .1;

/** How far behind its path the blade runs, s: what the arm's muscles fall behind by. */
const LATE = .035;

/** How far off its plan the edge may be turned as it meets something, rad. */
const OFF = .35;

/** How much nearer or further than it was seen a foe may be as the blade comes, m: what a walk slowing or a push makes of it. */
const STRAY = .1;

/** How far off its place a body may stand, m, and off the way it faces there, rad. */
const NEAR = .06;
const FACING = .3;

/** What a swing would do: how good it is, and what it cuts, where its edge does most. */
interface Work {
  /** The energy its edge puts in, J, each part's as many times over as a blow there costs its body life (`lifeFactor`). */
  readonly worth: number;
  readonly hit: Crossing | null;
}

/** The foe as they are seen `since` s ago when a swing is asked of: which of their parts count, and what of them a path goes through. */
interface Seen {
  readonly foe: BodySense;
  readonly region: readonly string[];
  readonly since: number;
  readonly through: (path: readonly SweepSample[]) => readonly Crossing[];
}

/** **The swing in one plane**: its slant, rad, and it as it goes, and tipped up about its shoulder by any angle, rad. */
export interface PlaneSwing {
  readonly slant: number;
  readonly swing: KnownSwing;
  tipped(tilt: number): Pick<KnownSwing, "path" | "faces">;
}

/** Whether two aims are one. */
const same = (a: SwingAim, b: SwingAim): boolean => a.slant === b.slant && a.out === b.out && a.tilt === b.tilt && a.round === b.round;

/** Each of `stands`, one behind another, worth what it does with what those either side of it do: a foe moves on before it is swung. */
const ready = <T extends Work>(stands: readonly T[]): readonly T[] => stands.map((stand, i) => ({ ...stand,
  worth: (stand.worth && ((stands[i - 1]?.worth ?? 0) + stand.worth + (stands[i + 1]?.worth ?? 0)) / 3) }));

/** The first of `stands`, the furthest first, that is about as good as any. */
function furthestGood<T extends Work>(stands: readonly T[]): T {
  const most = Math.max(...stands.map(({ worth }) => worth));
  return stands.find(({ worth }) => worth >= AS_GOOD * most)!;
}

/** **What an arc's swings would do to a foe**, and which of them would do most (`arcForecast`). */
export interface ArcForecast extends CutPath {
  /** The swing that would do most from where its body stands, it being at `was`, `swung` s into it (`Picks.choose`). */
  choose(ask: CutAsk, was: SwingAim | null, swung: number | null): SwingChoice;
}

/**
 * The share of its speed over the ground that a blade goes on with, having met `struck` kg with `mass` kg behind it: it loses the
 * part of it that goes into the surface as the two masses say, and the part along the surface only where the contact's grip holds it.
 */
function goesOn({ going: [x, y, z], normal, closing }: Crossing, mass: number, struck: number): number {
  const stopped = mass / (mass + struck);
  const along = hypot(x + closing * normal[0], y + closing * normal[1], z + closing * normal[2]);
  if (along <= CONTACT_FRICTION * closing) return stopped;
  const [flat, level] = [hypot(x, z), hypot(normal[0], normal[2])];
  if (flat === 0 || level === 0) return 1;
  const square = Math.min(1, Math.max(0, -(x * normal[0] + z * normal[2]) / (flat * level)));
  return hypot(square * stopped, Math.sqrt(1 - square * square));
}

/**
 * **What a swing does to all it goes through**, by the life its edge takes: each part it crosses takes its blow's energy
 * (`impactEnergy`), which costs the body what `rules` say of a blow there (`lifeFactor`), and leaves the blade as much slower as the
 * two masses say, whether the edge met it or something blunt did (`goesOn`). Behind each point of the blade is the mass `behind` it,
 * kg: little at its end, so most of what a swing does it does to what it meets first. It is best where its edge does the most: it
 * stands there, and from where it stands it is thrown as is best, in the plane of any of `swings`, as far out, tipped as far up and as
 * far to the side as is best. What part of the foe that is, it never asks.
 */
export function arcForecast(
  rules: Rulebook, swings: readonly PlaneSwing[], own: SwingAim,
  { outs, tilts, rounds, turns, behind }: {
    readonly outs: readonly number[]; readonly tilts: readonly number[]; readonly rounds: readonly number[];
    readonly turns: readonly [least: number, most: number]; readonly behind: readonly number[];
  },
): ArcForecast {
  /** The one of them in the plane nearest `slant`. */
  const inPlane = (slant: number): PlaneSwing => swings.reduce(
    (best, one) => Math.abs(one.slant - slant) < Math.abs(best.slant - slant) ? one : best,
  );
  const { path, through, pace, windSeconds, cutSeconds, recover } = inPlane(own.slant).swing;
  const seconds = windSeconds + cutSeconds + recover;
  const half = through(1 / 2);
  const halfway = path[half]!.points;
  // Which way of its own the middle of the blade is halfway, and how far off its hilt and the furthest its edge goes.
  const aside = atan2(halfway[MIDDLE]![0], halfway[MIDDLE]![2]);
  const nearest = hypot(halfway[0]![0], halfway[0]![2]);
  const furthest = Math.max(...path.flatMap(({ points }) => points.slice(0, POINTS).map(([x, , z]) => hypot(x, z))));

  /** What the blade holds at its fastest, J. */
  const full = Math.max(...path.slice(1).flatMap(({ time, points }, i) => points.slice(0, POINTS).map((point, p) => {
    const [x, y, z] = path[i]!.points[p]!;
    const speed = hypot(point[0] - x, point[1] - y, point[2] - z) / (time - path[i]!.time);
    return behind[p]! * speed * speed / 2;
  })));
  const limit = acos(inPlane(own.slant).swing.alignment);
  /** How likely an edge planned to meet a surface `off` square, rad, is to cut it, turned up to `OFF` from its plan either way. */
  const likely = (off: number): number => Math.max(0, Math.min(1, (limit + OFF - off) / (2 * OFF)));

  /** `target` as the body of `view` sees them; null where it does not. */
  const see = ({ view, target }: CutAsk): Seen | null => {
    const foe = sensedActionTarget(view, target);
    return foe && target.kind === "body" ? { foe, region: regionSegments(foe.spec, target.region),
      since: Math.max(0, view.time - (foe.time ?? view.time)), through: crossingsOf(foe) } : null;
  };
  /** What the swing `aim` does thrown `from` there, wound up at `after`: from now on, once it is under way. */
  const workOn = ({ foe, region, since, through: meets }: Seen, from: Footing, after: number, aim: SwingAim): Work => {
    const { swing, tipped } = inPlane(aim.slant);
    const runs = after + LATE;
    const { goes, offSquare } = swingOf({ ...swing, ...tipped(aim.tilt) });
    const face = from.face + aim.round;
    const there = { ...from, x: from.x + aim.out * sin(face), z: from.z + aim.out * cos(face), face };
    let kept = 1;
    let worth = 0;
    let most = 0;
    let hit: Crossing | null = null;
    for (const met of meets(goes(there, since, runs))) {
      const struck = segmentMass(foe.spec, met.segment);
      const mass = behind[met.point]!;
      const off = region.includes(met.segment) ? offSquare(met, runs, there) : null;
      const cost = lifeFactor(rules, foe.spec, met.segment);
      const put = off === null ? 0 : likely(off) * impactEnergy(mass, struck, met.closing * kept) * cost;
      worth += put;
      if (put > most) [most, hit] = [put, met];
      kept *= goesOn(met, mass, struck);
      // A hand or a guard is hooked by what it runs into, where an edge slides on over it: that ends the swing.
      if (met.point >= POINTS && met.point < behind.length - 1) break;
    }
    return { worth, hit };
  };
  /** What it does on the whole, the foe as likely to be where foreseen as somewhat nearer or further: the mean of the three. */
  const onTheWhole = (seen: Seen, from: Footing, after: number, aim: SwingAim): Work => {
    const works = [0, STRAY, -STRAY].map((off) => workOn(seen,
      { ...from, x: from.x + off * sin(from.face), z: from.z + off * cos(from.face) }, after, aim));
    const most = works.reduce((a, b) => b.worth > a.worth ? b : a);
    return { hit: most.hit, worth: works.reduce((sum, { worth }) => sum + worth, 0) / works.length };
  };
  /** The best of its swings by `works`, from `start` on: one of its ways at a time, and its depth again once another way has it cut. */
  const best = (works: (aim: SwingAim) => Work, was: SwingAim, toward: number, swung: boolean): Work & { readonly aim: SwingAim } => {
    const start = swung ? was : { ...was, round: toward };
    let at = { aim: start, ...works(start) };
    const among = (aims: readonly SwingAim[]): void => {
      const others = aims.filter((aim) => !same(aim, at.aim)).map((aim) => ({ aim, ...works(aim) }));
      const one = others.reduce((a, b) => b.worth > a.worth ? b : a, at);
      if (one.worth > at.worth * BETTER) at = one;
    };
    const deep = (): void => among(outs.map((out) => ({ ...at.aim, out })));
    deep();
    const cut = at.worth > 0;
    if (!swung && swings.length > 1) among(swings.map(({ slant }) => ({ ...at.aim, slant })));
    if (tilts.length > 1) among(tilts.map((tilt) => ({ ...at.aim, tilt })));
    if (rounds.length > 1) among(rounds.map((round) => ({ ...at.aim, round: turning(toward + round) })));
    if (!cut && at.worth > 0) deep();
    return at;
  };
  /** `round` as far as the arc can be turned. */
  const turning = (round: number): number => Math.max(turns[0], Math.min(turns[1], round));
  /** How far the arc is turned to have the blade's middle over the middle of `foe` halfway, from `from`. */
  const towardFoe = ({ x, z, face }: Footing, { centre }: BodySense): number =>
    turning(wrap(atan2(centre.x - x, centre.z - z) - face - aside));
  /** Where the body of `view` stands beside `foe`: the foe goes on as a whole, for a limb's own speed says little of where it will be. */
  const standing = ({ legs: { facing: face, velocity }, root: { position, rotation } }: CutAsk["view"], foe: BodySense): Footing => ({
    x: position.x, y: position.y, z: position.z, face, going: [velocity.x - foe.velocity.x, velocity.z - foe.velocity.z],
    up: Vector3.Up().applyRotationQuaternionToRef(rotation, new Vector3()).asArray(),
  });
  /** `from` with the walk of the body of `view` come to rest with its middle `off` from `foe`, where it is on its way there. */
  const halting = (from: Footing, { legs: { velocity, centre: middle } }: CutAsk["view"], { centre }: BodySense, off: number): Footing => {
    const [x, z] = [centre.x - middle.x, centre.z - middle.z];
    const apart = hypot(x, z);
    const seconds = 2 * (apart - off) * apart / (from.going[0] * x + from.going[1] * z);
    return seconds > 0 && Number.isFinite(seconds) ? { ...from, halts: { walk: [velocity.x, velocity.z], seconds } } : from;
  };
  /** When the wind to the plane of `slant` is done from where the body of `view` has it. */
  const woundAt = (view: CutAsk["view"], since: number, slant: number): number => since + inPlane(slant).swing.winds(view.angles);

  /**
   * The best place to stand along the line to the middle of `foe`, the furthest first, facing so that the blade is over it halfway. He
   * leans there as he does now: a place is better for where it is, not for how still he would stand there. It is his middle's, as a
   * walk there has it: leaning, he has it elsewhere than over where he is turned about. And, asked, the best of its swings from there.
   */
  const bestStand = (view: CutAsk["view"], seen: Seen, at: SwingAim) => {
    const { foe, since } = seen;
    const { root: { position: { x, y, z } }, legs: { centre } } = view;
    const { up } = standing(view, foe);
    const line = atan2(foe.centre.x - centre.x, foe.centre.z - centre.z);
    const placed = (off: number): Footing =>
      ({ x: foe.centre.x - off * sin(line) + x - centre.x, y, z: foe.centre.z - off * cos(line) + z - centre.z,
        face: line - aside, going: [0, 0], up });
    const thrown = (off: number, aim: SwingAim): Work =>
      workOn(seen, placed(off), woundAt(view, since, aim.slant), aim);
    const standAs = (aim: SwingAim) => furthestGood(ready(Array.from({ length: STANDS }, (_, i) => {
      const off = furthest - (furthest - nearest) * i / (STANDS - 1);
      return { off, aim, ...thrown(off, aim) };
    })));
    let stand = standAs({ ...at, out: 0, round: 0 });
    // A foe its own swing goes over, one lying or getting up, another may not.
    for (const tilt of stand.worth > 0 ? [] : tilts) {
      const one = standAs({ ...own, tilt });
      if (one.worth > stand.worth) stand = one;
    }
    const whole = (aim: SwingAim): Work => onTheWhole(seen, placed(stand.off), woundAt(view, since, aim.slant), aim);
    return { off: stand.off, swung: () => best(whole, stand.aim, 0, false) };
  };

  return {
    choose(ask, was, swung) {
      const { view } = ask;
      const seen = see(ask);
      const start = was ?? own;
      if (!seen) return { aim: start, worth: 0 };
      const { foe, since } = seen;
      const from = standing(view, foe);
      const going = halting(from, view, foe, bestStand(view, seen, start).off);
      const { aim, worth } = best((one) => onTheWhole(seen, going,
        swung === null ? woundAt(view, since, one.slant) : since - swung, one), start, towardFoe(from, foe), swung !== null);
      return { aim, worth: swung === null && worth < LEAST * full ? 0 : worth };
    },
    readiness(ask) {
      const { view } = ask;
      const seen = see(ask);
      if (!seen) return { kind: "blocked", reason: "no sensed opponent" };
      const { foe, since } = seen;
      const { velocity } = view.legs;
      const { position } = view.root;
      const { off, swung } = bestStand(view, seen, own);
      const stand = swung();
      const standingHere = halting(standing(view, foe), view, foe, off);
      const here = best((aim) => onTheWhole(seen, standingHere, woundAt(view, since, aim.slant), aim), own,
        towardFoe(standingHere, foe), false);
      if (stand.worth === 0 && here.worth === 0) return { kind: "beyond", reason: "its path cuts nothing there" };
      const thrown = here.worth >= Math.max(LEAST * full, THROWN * stand.worth);
      const [ahead, across] = [off * cos(aside), off * sin(aside)];
      const { hit, aim } = thrown ? here : stand;
      const window: Window = {
        at: [foe.centre.x, position.y + inPlane(aim.slant).tipped(aim.tilt).path[half]!.points[MIDDLE]![1], foe.centre.z], on: foe.id,
        along: [ahead - NEAR, ahead + NEAR], across: [across - NEAR, across + NEAR], facing: FACING, speed: pace,
        ...(hit ? { strike: { segment: hit.segment, seconds, closing: hit.closing } } : {}),
      };
      if (!thrown) return { kind: "position", window, reason: "would cut more from there" };
      return hypot(velocity.x, velocity.z) <= pace ? { kind: "ready", window } : { kind: "position", window, reason: "fast" };
    },
  };
}
