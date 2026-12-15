import type { BodyView } from "../../../control/body.ts";
import { pointAtToRef, specChainTo } from "../../../control/kinematics.ts";
import { scalarPathToRef } from "../../../control/point-path.ts";
import type { Side } from "../../../core/bodies/bilateral.ts";
import { channelName } from "../../../core/bodies/muscle/driver.ts";
import { segmentOf, type BodySpec } from "../../../core/bodies/spec/body.ts";
import { asin, cos, sin } from "../../../core/math/real.ts";
import { Vector3 } from "../../../core/math/vector.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import type { ActionAround, Readiness, TargetRef } from "../../framework/action.ts";
import { regionSegments, sensedActionTarget } from "../../framework/action-aim.ts";
import { firstCrossing, type SweepSample } from "../../perception/sweep.ts";
import { nearestSurface } from "../../perception/targets.ts";
import type { FrontKickTuning } from "./kick.ts";

/** A swing's three joint goals and the forecast of its drive over the bearing sole. */
export interface LegSwing {
  readonly chamber: Record<string, number>;
  readonly extend: Record<string, number>;
  readonly retract: Record<string, number>;
  readiness(ask: { view: BodyView; target: TargetRef; around: ActionAround; approach: Vec3; bearing: Vector3 }): Readiness;
}

/** A folded knee draws the foot back. The hip then swings the straightening leg through the approach distance. */
export function legSwing({ spec, side, path, reach }: {
  spec: BodySpec; side: Side; path: FrontKickTuning; reach: number;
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
  return {
    chamber, extend, retract,
    readiness({ view, target, around, approach, bearing }) {
      const foe = sensedActionTarget(view, target);
      if (!foe || target.kind !== "body") return { kind: "blocked", reason: "no sensed opponent" };
      const forward = sin(view.legs.facing);
      const right = cos(view.legs.facing);
      const y = bearing.y - sole[1] - path.lower - around.lower;
      const samples = stroke.map(sample => ({
        time: sample.time + Math.max(0, view.time - (foe.time ?? view.time)),
        points: sample.points.map(([x, h, z]): Vec3 => [
          bearing.x + x * right + (z - sole[2] + path.ahead) * forward,
          y + h,
          bearing.z - x * forward + (z - sole[2] + path.ahead) * right,
        ]),
      }));
      const hit = firstCrossing(foe, samples);
      const meets = hit && hit.closing > 0 && regionSegments(foe.spec, target.region).includes(hit.segment);
      const segment = meets ? hit.segment : nearestSurface(view.senses, approach, () => true, foe.id, target.region)?.part;
      const window = {
        at: meets ? hit.at : approach, on: foe.id,
        ...(segment ? { strike: { segment, seconds, ...(meets ? { closing: hit.closing } : {}) } } : {}),
        along: [path.alongNear * reach, path.alongFar * reach] as const,
        across: [-path.across * reach, path.across * reach] as const,
        facing: path.facing, speed: path.admitSpeed,
      };
      if (!meets) return { kind: "position", window, reason: "swing clears target" };
      // Weight may already be over the support or may need a second transfer interval.
      // A crossing confined to one precise start time is too fleeting to commit to.
      for (const offset of [-path.transferSeconds, path.transferSeconds]) {
        const at = firstCrossing(foe, samples.map(({ time, points }) => ({ time: time + offset, points })));
        if (!at || at.closing <= 0 || !regionSegments(foe.spec, target.region).includes(at.segment)) {
          return { kind: "position", window, reason: "contact uncertain during transfer" };
        }
      }
      return { kind: "ready", window };
    },
  };
}
