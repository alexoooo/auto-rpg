import type { BodyView } from "../../../control/body.ts";
import { pointAtToRef, specChainTo } from "../../../control/kinematics.ts";
import { scalarPathToRef } from "../../../control/point-path.ts";
import type { Side } from "../../../core/bodies/bilateral.ts";
import { channelName } from "../../../core/bodies/muscle/driver.ts";
import { segmentOf, type BodySpec } from "../../../core/bodies/spec/body.ts";
import { asin, cos, hypot, sin } from "../../../core/math/real.ts";
import { Vector3 } from "../../../core/math/vector.ts";
import type { BodySense } from "../../../core/bodies/senses.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import type { ActionAround, Readiness, TargetRef } from "../../framework/action.ts";
import { regionSegments, sensedActionTarget } from "../../framework/action-aim.ts";
import { firstCrossing, type Crossing, type SweepSample } from "../../perception/sweep.ts";
import { nearestSurface } from "../../perception/targets.ts";
import { surfaceEntry } from "../../perception/openings.ts";
import type { LowKickTuning } from "./kick.ts";

/** Walk toward the most mass the toe can meet at its driving height. The actual swing
 * still has to cross an exposed surface from the foot that will bear the weight. */
function driveTarget(foe: BodySense, region: readonly string[], from: Vec3) {
  let best: { at: Vec3; part: string; mass: number } | null = null;
  for (const segment of foe.spec.segments) {
    const mass = segment.mass.value;
    if (!region.includes(segment.name) || (best && mass <= best.mass)) continue;
    const centre = foe.segments.get(segment.name)?.centre;
    if (!centre) continue;
    const hit = surfaceEntry(foe, segment.name, from, [centre.x, from[1], centre.z]);
    if (hit) best = { at: hit.at, part: segment.name, mass };
  }
  return best;
}

/** A swing's three joint goals and the forecast of its drive over the bearing sole. */
export interface LegSwing {
  readonly chamber: Record<string, number>;
  readonly extend: Record<string, number>;
  readonly retract: Record<string, number>;
  readiness(ask: {
    view: BodyView; target: TargetRef; around: ActionAround; approach: Vec3; bearing: Vector3; launching?: boolean;
  }): Readiness;
}

/** A folded knee draws the foot back. The hip then swings the straightening leg through the approach distance. */
export function legSwing({ spec, side, path, reach }: {
  spec: BodySpec; side: Side; path: LowKickTuning; reach: number;
}): LegSwing {
  const name = `foot.${side}`;
  const chain = specChainTo(spec, name);
  const foot = segmentOf(spec, name)!;
  const sole = foot.points!.sole!.value;
  const strike = foot.points!.strike!.value;
  const width = foot.shape.kind === "box" ? foot.shape.size.value[0] : 0;
  const toe: Vec3 = [2 * strike[0] - sole[0], 2 * strike[1] - sole[1], 2 * strike[2] - sole[2]];
  const edge = [-1, 0, 1].map((k): Vec3 => [toe[0] + k * width / 2, toe[1], toe[2]]);
  const hip = `hip.${side} flexion`;
  const knee = `knee.${side} flexion`;
  const chamber = { [hip]: path.chamberLift, [knee]: path.chamberKnee };
  const extend = { [hip]: asin(Math.min(1, path.alongFar + path.through / reach)), [knee]: 0 };
  // Bring the sole back under the hip for set-down. Opposite inclinations of
  // thigh and shank leave a soft knee instead of folding the heel up behind us.
  const retract = { [hip]: path.retractLift, [knee]: 2 * path.retractLift };
  const sampled: [number, number, number] = [0, 0, 0];
  const point = new Vector3();
  // Shift onto the support, drive and fold, then return the weight to both feet.
  const seconds = 2 * (path.transferSeconds + path.hold) + path.chamberSeconds + path.extendSeconds
    + path.follow + path.retractSeconds;
  // Joint interpolation is the motor's own. Sample once in the upright frame of the bearing leg.
  const stroke: SweepSample[] = Array.from({ length: 9 }, (_, i) => {
    const t = path.extendSeconds * i / 8;
    const angles = chain.map(joint => joint.dofs.map((_, k) => {
      const channel = channelName(joint, k);
      scalarPathToRef(chamber[channel] ?? 0, 0, extend[channel] ?? 0, t, path.extendSeconds, sampled);
      return sampled[0];
    }));
    const points = edge.map(p => pointAtToRef(chain, angles, p, point).asArray());
    return { time: path.transferSeconds + path.chamberSeconds + t, points };
  });
  // The joint paths move fastest halfway through extension. Aim the walk at the toe's height then.
  const toeAtDrive = stroke[(stroke.length - 1) / 2]!.points[1]!;
  // Where the other foot, which bears the weight, stands about the body's centre, standing square.
  const [besideX, , besideZ] = segmentOf(spec, `foot.${side === "left" ? "right" : "left"}`)!.points!.sole!.value;
  /** The swing over a sole at (`x`, `z`) facing `facing`, its edge `y` over the toe's own height, begun `after` s from now. */
  const over = (x: number, y: number, z: number, facing: number, after: number): readonly SweepSample[] => {
    const forward = sin(facing);
    const right = cos(facing);
    return stroke.map((sample) => ({
      time: sample.time + after,
      points: sample.points.map(([px, h, pz]): Vec3 => [
        x + px * right + (pz - sole[2] + path.ahead) * forward,
        y + h,
        z - px * forward + (pz - sole[2] + path.ahead) * right,
      ]),
    }));
  };
  /**
   * What the swing meets of `foe` that it may strike, one of `region`; null with none. A hand or foot can stop a bare strike
   * without a wound, so where the order allows a choice it is no strike.
   */
  const struck = (foe: BodySense, region: readonly string[], samples: readonly SweepSample[]): Crossing | null => {
    const hit = firstCrossing(foe, samples);
    return hit && hit.closing > 0 && region.includes(hit.segment)
      && (region.length === 1 || !foe.spec.wounds.bareExtremities?.includes(hit.segment)) ? hit : null;
  };
  return {
    chamber, extend, retract,
    readiness({ view, target, around, approach, bearing, launching }) {
      const foe = sensedActionTarget(view, target);
      if (!foe || target.kind !== "body") return { kind: "blocked", reason: "no sensed opponent" };
      // How high the swing is carried over the sole under it.
      const raised = -sole[1] - path.lower - around.lower;
      const since = Math.max(0, view.time - (foe.time ?? view.time));
      const samples = over(bearing.x, bearing.y + raised, bearing.z, view.legs.facing, since - (launching ? path.transferSeconds : 0));
      const region = regionSegments(foe.spec, target.region);
      const hit = struck(foe, region, samples);
      const centre = view.legs.centre;
      // The walk is aimed as the kick swings with its sole down: a stride lifts the sole, and its toe over one part and the next.
      const driven = view.legs.support.y + raised + toeAtDrive[1];
      const goal = !hit && foe.down ? driveTarget(foe, region, [centre.x, driven, centre.z]) : null;
      const segment = hit ? hit.segment
        : goal?.part ?? nearestSurface(view.senses, approach, () => true, foe.id, target.region)?.part;
      const window = {
        at: hit ? hit.at : goal?.at ?? approach, on: foe.id,
        ...(segment ? { strike: { segment, seconds, ...(hit ? { closing: hit.closing } : {}) } } : {}),
        ...(foe.down ? { lands: (x: number, z: number, face: number): boolean => struck(foe, region, over(
          x + besideX * cos(face) + besideZ * sin(face), view.legs.support.y + raised,
          z - besideX * sin(face) + besideZ * cos(face), face, since,
        )) !== null } : {}),
        along: [path.alongNear * reach, path.alongFar * reach] as const,
        across: [-path.across * reach, path.across * reach] as const,
        facing: path.facing, speed: path.admitSpeed,
      };
      if (!hit) return { kind: "position", window, reason: "no damaging crossing" };
      if (launching) return { kind: "ready", window };
      const { velocity } = view.legs;
      if (hypot(velocity.x, velocity.z) > window.speed) return { kind: "position", window, reason: "moving too fast to transfer" };
      // Weight may already be over the support or may need a second transfer interval.
      // A crossing confined to one precise start time is too fleeting to commit to.
      for (const offset of [-path.transferSeconds, path.transferSeconds]) {
        const at = firstCrossing(foe, samples.map(({ time, points }) => ({ time: time + offset, points })));
        if (!at || at.closing <= 0 || !region.includes(at.segment)) {
          return { kind: "position", window, reason: "contact uncertain during transfer" };
        }
      }
      return { kind: "ready", window };
    },
  };
}
