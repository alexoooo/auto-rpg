import type { Spot } from "../../../skills/framework/menu.ts";
import type { GaitName } from "../../../skills/framework/skill.ts";
import { atan2, hypot } from "../../../core/math/real.ts";
import { wrap } from "../../../core/math/turn.ts";
import { approachSpot, atSpot, type Nearing } from "../../../skills/intent/action-window.ts";
import type { PartConfig } from "../../../parts/parts.ts";
import type { PartLookup } from "../../../parts/lookup.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { PROFILE_SPANS } from "../../../skills/framework/profile/nearest.ts";
import { startVelocity } from "../../../skills/framework/profile/numbers.ts";
import { type CarriageNumbers } from "../../../skills/framework/profile/profile.ts";
import { legsReadiness } from "../../../skills/locomotion/shared/locomotion.ts";
import { blocked, PLAIN_OPTION, READY, standing, still } from "./readiness.ts";
import type { Option, Sites, Status } from "../contract/option.ts";
import type { Situation } from "../contract/situation.ts";
import { LEGS } from "../../../skills/framework/action.ts";
import { graceAt } from "../situation/reach-memory.ts";
import { measuredCarriage } from "../../../skills/locomotion/shared/measured.ts";
import { CLINCH_FALLS } from "../predictions/by-hand.ts";
import type { FallRate } from "../contract/predictors.ts";
import { leavingBy, NO_BLOW, PRESSED, STILL, upOrDown } from "./outcomes.ts";
import type { Ask, Terms, TermSources } from "../contract/terms.ts";
import { byHand, type Source } from "../../../skills/framework/profile/source.ts";
import { remembered } from "../../../core/remembered.ts";
import type { Walker } from "../contract/context.ts";
import { GAIT_RULE, GAIT_RULES, type GaitRuleName } from "./gait-rules.ts";

/**
 * A gait as Option Mind's legs go by it: its name, its label, its legs' config, whether they turn
 * standing (`GaitPart.turnsStanding`), the carriage they stand in by name (`GaitPart.carriage`;
 * null for legs that stand in none), and the gait whose walk times they go by (`WalkArrivalTimeFit.gaits`, `GaitPart.times`).
 */
interface GaitOf {
  readonly name: GaitName;
  readonly label: string;
  readonly legs: PartConfig;
  readonly turns: boolean;
  readonly carriage: string | null;
  readonly times: string;
}

/**
 * **The gaits `legs` go by to a place** (`LocomotionPart.gaits`) that fit a body of `spec`: none
 * for legs that go by no gait by name.
 */
export const gaitsOf = (parts: PartLookup, legs: PartConfig, spec: BodySpec): readonly GaitOf[] =>
  (parts.of("locomotion", legs).gaits?.(legs, spec, parts) ?? []).flatMap(gait => {
    const part = parts.find("gait", gait.legs);
    return part !== null && part.fits(spec, gait.legs, parts) === null
      ? [{ ...gait, turns: "turnsStanding" in part && part.turnsStanding?.(gait.legs) === true,
        carriage: "carriage" in part ? part.carriage?.(gait.legs, spec) ?? null : null,
        times: ("times" in part ? part.times?.(gait.legs, spec) : null) ?? gait.label.toLowerCase() }]
      : [];
  });

/**
 * How far apart a walk's way is read within the focus's reach, m: half the span over which a
 * profile takes its trials as alike (`PROFILE_SPANS.range`), so each span is read about twice.
 */
const WALK_SPACING = PROFILE_SPANS.range / 2;

/**
 * **How long each leg of the way to `spot` takes** by `gait` (`Walker.seconds`), s, and whether it is gone facing the way it goes
 * (`onward`). It is gone facing the focus, unless the walk goes as gets it there `sooner` (`Nearing.turned`), its legs turn on
 * the spot, and turning to its way, going, and turning to within the spot's facing there takes less than turning to that first
 * and going so. Those turns are then in its first leg and its last. Once turned to its way it has that turn no more to
 * make, and the other still, so what it chose it keeps.
 */
function soonest(at: Situation, spot: Spot, gait: GaitOf, walk: Walker, sooner: boolean): {
  readonly legs: number[]; readonly onward: boolean;
} {
  const points = spot.route ?? [spot];
  // The walk to a spot is ordered as a place to stand within its own nearness of (`Spot.near`, `approachSpot`), and priced so.
  const legs = walk.seconds(at, gait.name, points, at.focus ? walk.facing(at) : null, spot.near);
  const from = at.where;
  const next = points[0]!;
  const end = points[points.length - 1]!;
  const before = points[points.length - 2] ?? from;
  const goes = hypot(next.x - from.x, next.z - from.z) > 0 && hypot(end.x - before.x, end.z - before.z) > 0;
  if (!sooner || !at.focus || !gait.turns || !goes) return { legs, onward: false };
  const total = (each: readonly number[]) => each.reduce((sum, one) => sum + one, 0);
  /** How long the turn from `face` to within the spot's facing takes. */
  const settling = (face: number) => walk.turning(at, gait.name, Math.max(0, Math.abs(wrap(spot.face - face)) - (spot.facing ?? 0)));
  const onward = walk.seconds(at, gait.name, points, null, spot.near);
  onward[0]! += walk.turning(at, gait.name, wrap(atan2(next.x - from.x, next.z - from.z) - from.face));
  onward[onward.length - 1]! += settling(atan2(end.x - before.x, end.z - before.z));
  return total(onward) < settling(from.face) + total(legs) ? { legs: onward, onward: true } : { legs, onward: false };
}

/**
 * **A walk's model** from `at`: from where the body stands there to `spot` (by its route where it
 * has one) by `gait`, each leg of the way as long as the legs take on it (`Walker.seconds`: the
 * speed rule all along the way, facing the focus, or the way each leg goes with none or where that is `sooner`, `soonest`); through the
 * blow coming, and the focus's pressure along the part of each leg within its reach, the body
 * moving at the walk's velocity against the focus's (`Pressure.dealt`, from as long after `at` as
 * the way has gone, read at the middle of each `WALK_SPACING` of that part, so the reads follow the
 * way's length within reach and not its time), past its grace (`graceAt`: spent as the way goes
 * within its reach, restored as it goes out of it, never past the focus's latency); leaving the
 * body still at the spot with that grace, the focus turned toward it as far as it turns in that
 * time (`Predictions.turned`), and down in its chance of going down on the way as `falls` says
 * (`FallRate`: the clinch's, `CLINCHED`, where nothing measured them). Given how the gait stands the
 * body (`carriage`, `measuredCarriage`), the pressure along the way is read at it, and the body is left
 * standing so. Where walks were measured to arrive (`Walker.arrival`), its legs take the measured
 * seconds between them as the rule shares them out, and it leaves the body at the spot moving along
 * its last leg at the measured speed. A walk timed so (`Walker.measured`) has no model where its
 * way has no length: it arrives moving, and has nothing to walk where the body is at its spot
 * already.
 */
export function walkTerms(
  at: Situation,
  spot: Spot,
  gait: GaitOf,
  walk: Walker,
  falls: FallRate,
  carriage: CarriageNumbers | null = null,
  sooner = false,
): Terms | null {
  // Walking by the gait, the body stands as the gait stands it, and the focus's pressure is read there.
  const focus = at.focus;
  const from = at.where;
  const offset = at.apart - at.range;
  const pressure = carriage ? at.predictions.pressure.atCarriage(carriage) : at.predictions.pressure;
  const reach = focus ? pressure.edge(at) + offset : 0;
  const points = spot.route ?? [spot];
  const { legs } = soonest(at, spot, gait, walk, sooner);
  const ruled = legs.reduce((sum, one) => sum + one, 0);
  if (walk.measured && ruled === 0) return null;
  const arrival = walk.measured ? walk.arrival(at, gait.times, spot) : null;
  const timed = arrival !== null && arrival.seconds > 0 && ruled > 0 && Number.isFinite(ruled);
  if (timed) for (let k = 0; k < legs.length; k++) legs[k] = legs[k]! * arrival.seconds / ruled;
  let duration = 0;
  let taken = 0;
  let grace = graceAt(at);
  let x = from.x;
  let z = from.z;
  for (let k = 0; k < points.length; k++) {
    const point = points[k]!;
    const dx = point.x - x;
    const dz = point.z - z;
    const length = hypot(dx, dz);
    if (length > 0) {
      const seconds = legs[k]!;
      const pace = length / seconds;
      if (!Number.isFinite(seconds) || !Number.isFinite(duration + seconds)) return null;
      duration += seconds;
      if (focus) {
        // The leg within the focus's reach: from `enter` to `leave` m along it, where it crosses the circle of the reach about the focus.
        const ux = dx / length;
        const uz = dz / length;
        const fx = focus.centre.x;
        const fz = focus.centre.z;
        const ox = x - fx;
        const oz = z - fz;
        const b = ox * ux + oz * uz;
        const square = b * b - (ox * ox + oz * oz - reach * reach);
        const half = square > 0 ? Math.sqrt(square) : 0;
        const enter = square > 0 ? Math.min(length, Math.max(0, -b - half)) : length;
        const leave = square > 0 ? Math.min(length, Math.max(0, -b + half)) : length;
        grace = Math.min(pressure.latency, grace + enter / pace);
        if (leave > enter) {
          const within = leave - enter;
          const pieces = Math.max(1, Math.ceil(within / WALK_SPACING));
          const dt = within / pace / pieces;
          const moving = { x: ux * pace - focus.velocity.x, z: uz * pace - focus.velocity.z };
          for (let i = 0; i < pieces; i++) {
            const along = enter + (i + 1 / 2) / pieces * within;
            const tx = fx - (x + along * ux);
            const tz = fz - (z + along * uz);
            const spent = Math.min(grace, dt);
            grace -= spent;
            taken += pressure.dealt(at, {
              apart: hypot(tx, tz) - offset,
              velocity: startVelocity({ x: tx, z: tz }, moving),
              seconds: dt - spent,
              from: duration - seconds + enter / pace + i * dt + spent,
            });
          }
        }
        grace = Math.min(pressure.latency, grace + (length - leave) / pace);
      }
    }
    x = point.x;
    z = point.z;
  }
  if (!focus) {
    return {
      duration,
      dealt: 0,
      taken: at.predictions.danger.life,
      orders: 0,
      outcomes: upOrDown(
        { where: { x: spot.x, z: spot.z, face: spot.face }, velocity: STILL, ...(carriage ? { carriage: carriage } : {}) },
        0,
        falls.lands(at),
      ),
      from: WALKED,
    };
  }
  const where = { x: spot.x, z: spot.z, face: spot.face };
  const { around, facing } = at.predictions.turned(focus, where.x, where.z, duration);
  const last = points.length > 1 ? points[points.length - 2]! : from;
  const lx = spot.x - last.x;
  const lz = spot.z - last.z;
  const length = hypot(lx, lz);
  const velocity = timed && length > 0 ? { x: lx / length * arrival.speed, z: lz / length * arrival.speed } : STILL;
  return {
    duration,
    dealt: 0,
    taken: at.predictions.danger.life + taken,
    orders: 0,
    outcomes: upOrDown(
      { where, around, facing, velocity, grace, ...(carriage ? { carriage: carriage } : {}) },
      falls.chance(at, duration, where),
      falls.lands(at),
    ),
    from: leavingBy(timed ? measuredWalk(arrival.source) : WALKED)(falls.source(at)),
  };
}

/**
 * Where each answer of a walk's price comes from (`Terms.from`). No drill measured a walk: its
 * seconds are its gait's own reckoning of its pace (`Walker.seconds`), a rule written by hand,
 * and its falls are the clinch's, set by hand, unless the Mind's are measured (`leavingBy`). It
 * throws no blow, and what it takes on the way is the focus's pressure.
 */
const WALKED: TermSources = Object.freeze({
  duration: byHand([], "no drill measured a walk: its seconds are its gait's own reckoning of its pace"),
  dealt: NO_BLOW, taken: PRESSED, leaves: CLINCH_FALLS,
});

/**
 * Where each answer of a walk's price comes from where its seconds were measured
 * (`Walker.arrival`): its seconds `source`, the rest as `WALKED`; made once a source.
 */
const measuredWalk = remembered((source: Source): TermSources => Object.freeze({ ...WALKED, duration: source }));

/** **Where the site at `k` of `sites` is at `at`**, null where it has none or the body is still there. */
const awayAt = (sites: Sites["all"]) => (at: Situation, k: number): Spot | null => {
  const spot = sites[k]?.spot(at) ?? null;
  const where = at.where;
  return spot && !(still(at) && atSpot(spot, where.x, where.z, where.face)) ? spot : null;
};

/** No site to walk to. */
const NOWHERE = blocked("no site to walk to");
const THERE = blocked("at its site");
const NO_PACE = blocked("no attainable walking pace");

/**
 * **Walk to a site**: one Option, meaning go to a place, its targets
 * (`Option.targets`, priced and chosen by the chooser) the sites its mind's options name (`Sites`,
 * `Option.sites`, which it reads as spots and knows nothing else of): on offer where the legs can
 * carry the body (`legsReadiness`) and the body is not still at its site (`still`, `atSpot`), over
 * once it is: a walk leaves the body still at its spot, so one come there moving has not arrived.
 * It always yields and asks for no blow. The chooser picks where, and the walk how: at each state it is priced
 * from, the way is priced by each of `gaits` and the best by its rule (`GAIT_RULES`) is its price there, so a place is
 * one line however many gaits the body has. It goes by the gait it was priced by (`Terms.way`), at the orders' pace;
 * run unpriced, by the best of them each step.
 * Its model at a state where the body stands (`standing`) and is not still at its site is the walk there from where it stands
 * (`walkTerms`), standing as the gait stands it, its carriage as measured on the body nearest it in
 * its numbers (`measuredCarriage`); its walk goes there (`approachSpot`, `nearing` it as asked), kept
 * out of every fallen body's reach but the one the spot is beside (`Walker.kept`). Its memory is
 * which site it runs at, and by which gait (-1 where it was not priced).
 */
export function walkTo(
  gaits: readonly [GaitOf, ...GaitOf[]],
  { all: sites, names }: Sites,
  walk: Walker,
  spec: BodySpec,
  falls: FallRate,
  { picks = GAIT_RULE, ...nearing }: Nearing & { readonly picks?: GaitRuleName } = {},
): Option {
  const state = { at: 0, way: -1 };
  const away = awayAt(sites);
  const stands = gaits.map((gait) => gait.carriage === null ? null : measuredCarriage(gait.carriage, spec));
  const rule = GAIT_RULES[picks];
  const sooner = nearing.turned === "sooner";
  const { faces = 0, ...held } = nearing;
  /** Facing its way until `faces` m are left of it where it goes sooner so, and as its spot asks elsewhere. */
  const turning = (now: Situation, spot: Spot, gait: GaitOf): Nearing =>
    soonest(now, spot, gait, walk, true).onward ? { ...held, faces } : held;
  const by = (at: Situation, spot: Spot, way: number) => walkTerms(at, spot, gaits[way]!, walk, falls, stands[way], sooner);
  const priced = (at: Situation, spot: Spot, ask: Ask): Terms | null => {
    if (gaits.length === 1) return by(at, spot, 0);
    let best: Terms | null = null;
    let top = -Infinity;
    for (let way = 0; way < gaits.length; way++) {
      const terms = by(at, spot, way);
      if (!terms) continue;
      const value = rule.value(at, terms, ask, way);
      if (best && !(value > top || value === top && terms.duration < best.duration)) continue;
      best = { ...terms, way };
      top = value;
    }
    return best;
  };
  const going = (now: Situation, spot: Spot | null): GaitOf =>
    gaits[state.way >= 0 ? state.way : spot && gaits.length > 1 ? priced(now, spot, {})?.way ?? 0 : 0]!;
  return {
    ...PLAIN_OPTION, kind: "walk", state, targets: names,
    name: (target) => `walk to ${names[target] ?? "nowhere"}`,
    entry: (now, target) => {
      const legs = legsReadiness(now.sight.view);
      const spot = away(now, target);
      const readiness = legs.kind !== "ready" ? legs : !gaits.some((gait) => walk.pace(now, gait.name) > 0) ? NO_PACE
        : spot ? READY : sites[target]?.spot(now) ? THERE : NOWHERE;
      return { readiness, claims: LEGS };
    },
    status: (now): Status => away(now, state.at) ? "yields" : "over",
    begin(_now, target, way) {
      state.at = target;
      state.way = way;
    },
    end() {},
    model: (at, target, ask) => {
      const spot = standing(at) ? away(at, target) : null;
      return spot && priced(at, spot, ask);
    },
    step: (now) => {
      const spot = away(now, state.at);
      const gait = going(now, spot);
      const heading = now.sight.report.legs.heading;
      const asked = spot
        ? approachSpot(now.sight.view, spot, now.orders?.pace ?? Infinity, heading, sooner ? turning(now, spot, gait) : nearing, gait.turns)
        : { move: null, face: walk.facing(now) };
      return { asked: { ...walk.kept(now, asked, spot?.by ?? null), actions: [], gait: gait.name }, holds: LEGS };
    },
  };
}
