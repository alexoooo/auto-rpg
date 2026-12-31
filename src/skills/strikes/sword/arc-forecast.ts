import { segmentMass, strikingMass } from "../../../combat/blow-life.ts";
import { impactEnergy } from "../../../combat/impact.ts";
import { pairedSegment, type Side } from "../../../core/bodies/bilateral.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { BodySense } from "../../../core/bodies/senses.ts";
import { CONTACT_FRICTION } from "../../../core/constants.ts";
import { atan2, cos, hypot, sin } from "../../../core/math/real.ts";
import type { Window } from "../../framework/action.ts";
import { regionSegments, sensedActionTarget } from "../../framework/action-aim.ts";
import { crossings, type Crossing } from "../../perception/sweep.ts";
import { MIDDLE, POINTS, swingOf, type CutAsk, type CutPath, type Footing, type KnownSwing } from "./cut-path.ts";

/** How many places to stand a swing is tried from. */
const STANDS = 14;

/** How many depths it is tried at from where the body stands. */
const DEPTHS = 12;

/** How much nearer than its own path the hand can take it, m, and how much further: past that the arm is cramped, or straight. */
const NEARER = .16;
const FURTHER = .04;

/** The share of the best from any place that where the body stands must give for the swing to be thrown from there. */
const THROWN = .4;

/** How far off its place a body may stand, m, and off the way it faces there, rad. */
const NEAR = .06;
const FACING = .3;

/** What a swing would do: how good it is, and what it cuts, where its edge puts most energy in. */
interface Work {
  /** The energy its edge puts in, J, by the share of its speed across that it goes on with, past all it meets. */
  readonly worth: number;
  readonly hit: Crossing | null;
}

/** **What a known swing would do to a foe**, and how far out it is best thrown (`arcForecast`). */
export interface ArcForecast extends CutPath {
  /** How much further out than its own path it goes, m, for what it would do to be the best from where its body stands, wound up. */
  outward(ask: CutAsk): number;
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
 * **What a swing does to all it goes through**, by the energy its edge puts into it, whatever part that is: each part it crosses
 * takes its blow's (`impactEnergy`), and leaves the blade as much slower as the two masses say, whether the edge met it or
 * something blunt did. So a held-out hand is little and hardly stops it, and a trunk behind it is much and does. Met deep, a trunk
 * stops it dead; met near its front, the end of the blade cuts and slides on round it (`goesOn`). It is best where what the edge does
 * and what the blade goes on with are together the most: it stands there, and from where it stands it goes as far out as is best.
 */
export function arcForecast(spec: BodySpec, hand: Side, swing: KnownSwing): ArcForecast {
  const { path, through, winds, cutSeconds, pace } = swing;
  const { goes, cuts } = swingOf(swing);
  const mass = strikingMass(spec, pairedSegment("hand", hand));
  const seconds = swing.windSeconds + cutSeconds + swing.recover;
  const halfway = path[through(1 / 2)]!.points;
  // Which way of its own the middle of the blade is halfway, and how far off its hilt and the furthest its edge goes.
  const aside = atan2(halfway[MIDDLE]![0], halfway[MIDDLE]![2]);
  const nearest = hypot(halfway[0]![0], halfway[0]![2]);
  const furthest = Math.max(...path.flatMap(({ points }) => points.slice(0, POINTS).map(([x, , z]) => hypot(x, z))));

  const workOn = (foe: BodySense, region: readonly string[], from: Footing, since: number, after: number): Work => {
    let kept = 1;
    let energy = 0;
    let most = 0;
    let hit: Crossing | null = null;
    for (const met of crossings(foe, goes(from, since, after))) {
      const struck = segmentMass(foe.spec, met.segment);
      if (region.includes(met.segment) && cuts(met, after, from.face)) {
        const put = impactEnergy(mass, struck, met.closing * kept);
        energy += put;
        if (put > most) [most, hit] = [put, met];
      }
      kept *= goesOn(met, mass, struck);
    }
    return { worth: energy * kept, hit };
  };
  /** The swing at each depth from `from`, the best of them and how much further out than its own path that is. */
  const deepest = (foe: BodySense, region: readonly string[], from: Footing, since: number, after: number) =>
    Array.from({ length: DEPTHS }, (_, i) => {
      const out = FURTHER - (FURTHER + NEARER) * i / (DEPTHS - 1);
      const there = { ...from, x: from.x + out * sin(from.face), z: from.z + out * cos(from.face) };
      return { out, ...workOn(foe, region, there, since, after) };
    }).reduce((best, one) => one.worth > best.worth ? one : best);
  /** Where the body of `view` stands beside `foe`: the foe goes on as a whole, for a limb's own speed says little of where it will be. */
  const standing = ({ legs: { facing: face, velocity }, root: { position } }: CutAsk["view"], foe: BodySense): Footing =>
    ({ x: position.x, y: position.y, z: position.z, face, going: [velocity.x - foe.velocity.x, velocity.z - foe.velocity.z] });

  return {
    outward({ view, target }) {
      const foe = sensedActionTarget(view, target);
      if (!foe || target.kind !== "body") return 0;
      const since = Math.max(0, view.time - (foe.time ?? view.time));
      const { worth, out } = deepest(foe, regionSegments(foe.spec, target.region), standing(view, foe), since, since);
      return worth > 0 ? out : 0;
    },
    readiness({ view, target }) {
      const foe = sensedActionTarget(view, target);
      if (!foe || target.kind !== "body") return { kind: "blocked", reason: "no sensed opponent" };
      const { centre, velocity } = view.legs;
      const { position } = view.root;
      const region = regionSegments(foe.spec, target.region);
      const since = Math.max(0, view.time - (foe.time ?? view.time));
      const after = since + winds(view.angles);
      const here = deepest(foe, region, standing(view, foe), since, after);
      // Along the line to the foe's middle, the furthest first, facing so that the blade is over it halfway.
      const line = atan2(foe.centre.x - centre.x, foe.centre.z - centre.z);
      const stands = Array.from({ length: STANDS }, (_, i) => {
        const off = furthest - (furthest - nearest) * i / (STANDS - 1);
        const from: Footing = { x: foe.centre.x - off * sin(line), y: position.y, z: foe.centre.z - off * cos(line), face: line - aside,
          going: [0, 0] };
        return { off, ...workOn(foe, region, from, since, after) };
      });
      const stand = stands.reduce((best, one) => one.worth > best.worth ? one : best);
      if (stand.worth === 0 && here.worth === 0) return { kind: "beyond", reason: "its path cuts nothing there" };
      const thrown = here.worth > 0 && here.worth >= THROWN * stand.worth;
      const [ahead, across] = [stand.off * cos(aside), stand.off * sin(aside)];
      const { hit } = thrown ? here : stand;
      const window: Window = {
        at: [foe.centre.x, position.y + halfway[MIDDLE]![1], foe.centre.z], on: foe.id,
        along: [ahead - NEARER, ahead + FURTHER], across: [across - NEAR, across + NEAR], facing: FACING, speed: pace,
        ...(hit ? { strike: { segment: hit.segment, seconds, closing: hit.closing } } : {}),
      };
      if (!thrown) return { kind: "position", window, reason: "would cut more from there" };
      return hypot(velocity.x, velocity.z) <= pace ? { kind: "ready", window } : { kind: "position", window, reason: "fast" };
    },
  };
}
