import { segmentMass, strikingMass } from "../../../combat/blow-life.ts";
import { impactEnergy } from "../../../combat/impact.ts";
import { pairedSegment, type Side } from "../../../core/bodies/bilateral.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { BodySense } from "../../../core/bodies/senses.ts";
import { atan2, cos, hypot, sin } from "../../../core/math/real.ts";
import type { Window } from "../../framework/action.ts";
import { regionSegments, sensedActionTarget } from "../../framework/action-aim.ts";
import { crossings, type Crossing } from "../../perception/sweep.ts";
import { MIDDLE, POINTS, swingOf, type CutPath, type Footing, type KnownSwing } from "./cut-path.ts";

/** How many places to stand a swing is tried from. */
const STANDS = 14;

/** The share of the most its edge could do from any of them that a place must give to be stood at, the furthest that does. */
const STOOD = .5;

/** The share of it that where the body stands must give for the swing to be thrown from there. */
const THROWN = .4;

/** How far off its place a body may stand, m, and off the way it faces there, rad. */
const NEAR = .06;
const FACING = .3;

/** What a swing would do: the energy its edge would put in, J, and the first it cuts, where it puts most. */
interface Work {
  readonly energy: number;
  readonly hit: Crossing | null;
}

/**
 * **What a swing does to all it goes through**, by the energy its edge puts into it, whatever part that is: each part it crosses
 * takes its blow's (`impactEnergy`), and leaves the blade as much slower as the two masses say, whether the edge met it or
 * something blunt did. So a held-out hand is little and hardly stops it, and a trunk behind it is much and does. It stands the
 * furthest off that its edge would still do a good share of the most it could, so that the end of the blade is what cuts and the arm
 * can draw it clear; and is thrown from about there and no nearer.
 */
export function arcForecast(spec: BodySpec, hand: Side, swing: KnownSwing): CutPath {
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
      kept *= mass / (mass + struck);
    }
    return { energy, hit };
  };

  return {
    readiness({ view, target }) {
      const foe = sensedActionTarget(view, target);
      if (!foe || target.kind !== "body") return { kind: "blocked", reason: "no sensed opponent" };
      const { centre, facing: face, velocity } = view.legs;
      const { position } = view.root;
      const region = regionSegments(foe.spec, target.region);
      const since = Math.max(0, view.time - (foe.time ?? view.time));
      const after = since + winds(view.angles);
      // The foe goes on over the ground as a whole: a limb's own speed says little of where it will be by then.
      const going = [velocity.x - foe.velocity.x, velocity.z - foe.velocity.z] as const;
      const here = workOn(foe, region, { x: position.x, y: position.y, z: position.z, face, going }, since, after);
      // Along the line to the foe's middle, the furthest first, facing so that the blade is over it halfway.
      const line = atan2(foe.centre.x - centre.x, foe.centre.z - centre.z);
      const stands = Array.from({ length: STANDS }, (_, i) => {
        const off = furthest - (furthest - nearest) * i / (STANDS - 1);
        const from: Footing = { x: foe.centre.x - off * sin(line), y: position.y, z: foe.centre.z - off * cos(line), face: line - aside,
          going: [0, 0] };
        return { off, ...workOn(foe, region, from, since, after) };
      });
      const most = Math.max(...stands.map(({ energy }) => energy));
      if (most === 0 && here.energy === 0) return { kind: "beyond", reason: "its path cuts nothing there" };
      const stand = stands.find(({ energy }) => energy >= STOOD * most)!;
      const [ahead, across] = [stand.off * cos(aside), stand.off * sin(aside)];
      const { hit } = here.energy >= THROWN * most ? here : stand;
      const window: Window = {
        at: [foe.centre.x, position.y + halfway[MIDDLE]![1], foe.centre.z], on: foe.id,
        along: [ahead - NEAR, ahead + NEAR], across: [across - NEAR, across + NEAR], facing: FACING, speed: pace,
        ...(hit ? { strike: { segment: hit.segment, seconds, closing: hit.closing } } : {}),
      };
      // Nearer than its place it would go in deeper than the arm can pull it out of.
      const near = most > 0 && hypot(foe.centre.x - position.x, foe.centre.z - position.z) < stand.off - NEAR;
      if (near) return { kind: "position", window, reason: "too near" };
      if (here.energy < THROWN * most) return { kind: "position", window, reason: "would cut more from there" };
      return hypot(velocity.x, velocity.z) <= pace ? { kind: "ready", window } : { kind: "position", window, reason: "fast" };
    },
  };
}
