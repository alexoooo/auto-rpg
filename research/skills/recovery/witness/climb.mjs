import { stanceFeetOf, stanceSegmentsOf } from "../../../../src/skills/locomotion/shared/stance-feet.ts";
import { footOn } from "../../../../src/control/support.ts";
/**
 * **Stand up's regain, for research**: the regain as the game runs it (`regaining`, `src/skills/recovery/regain/regain/regain.ts`:
 * its own motor, the locomotion resumed, the stance's goal), handed back once `standReady` holds
 * `READY` s, with the variants `research/skills/recovery/witness/crouch-regain.mjs` names. `research/skills/recovery/witness/crouch-regain.mjs` runs it
 * from the placed squat, `research/skills/recovery/witness/rise-witness.mjs` from a witness's hand-over.
 */
import { Quaternion, Vector3 } from "../../../../src/core/math/vector.ts";
import { SERVO_SECONDS } from "../../../../src/control/body.ts";
import { carrying } from "../../../../src/control/motor.ts";
import { locomotion, stanceOf } from "../../../../src/skills/locomotion/shared/locomotion.ts";
import { motorAndGuardOf } from "../../../../src/skills/assembly/filled.ts";
import { partLookup } from "../../../../src/app/catalog.ts";
import { standReady } from "../../../../src/control/ground-reading.ts";
import { footStatesOf, readSupport, withinSupport } from "../../../../src/control/support.ts";

/** How long the regain waits on a ready body before it hands it back, s. */
export const READY = .1;
/** The combat fold's lowering, m, and the stance's own, m. */
const FOLD = .5, LOWER = .03;
const smooth = u => u * u * (3 - 2 * u), jerk = u => u * u * u * (10 - 15 * u + 6 * u * u);
/**
 * A quintic from `x0` at speed `v0` (no acceleration) to `x1` at rest over `T` s: its place, speed and
 * acceleration at `t` (held at `x1` after).
 */
export function quintic(x0, v0, x1, T, t) {
  if (t >= T) return [x1, 0, 0];
  const D = x1 - x0 - v0 * T, A = 10 * D + 4 * v0 * T, B = -15 * D - 7 * v0 * T, C = 6 * D + 3 * v0 * T, u = t / T;
  return [x0 + v0 * t + A * u ** 3 + B * u ** 4 + C * u ** 5, v0 + (3 * A * u * u + 4 * B * u ** 3 + 5 * C * u ** 4) / T, (6 * A * u + 12 * B * u * u + 20 * C * u ** 3) / (T * T)];
}

/**
 * The regain of `own` as `variant` changes it: `step(dt)` each control step from its first; `control.on`
 * false once handed back, at `control.handBack` s of the world's clock; `control` the trace's readings.
 */
export function crouchRegain(own, view, variant = {}) {
  const control = { on: true, t0: null, from: null, mid: null, depth: null, height: null, c0: null, climbed: false, ready: 0, handBack: null,
    lead: 0, steps: 0, asked: null, at: 0, short: 0, path: null, planned: null, posture: null };
  const fitted = motorAndGuardOf(partLookup, own.spec), legs = locomotion(stanceFeetOf(own.spec), null, { segments: stanceSegmentsOf(own.spec) });
  const motor = carrying(fitted.motor.make(own, { seconds: variant.servo ?? SERVO_SECONDS, posture: fitted.posture, stance: variant.tuning, assist: own.assist }), ["stance"], "the crouch regain");
  // The posture last asked of the motor: its command each step carries it.
  control.posture = fitted.posture;
  const channels = own.muscles.channels;
  const blend = k => Object.fromEntries(channels.map((c, i) => [c.name, control.from[i] + ((fitted.posture[c.name] ?? 0) - control.from[i]) * k]));
  const feet = footStatesOf(own.built), middle = new Vector3();
  /** Whether the climb can begin: both soles flat and bearing, the centre of mass over what they hold, slow, and lower than `below` of standing. */
  const climbable = (r, f) => {
    readSupport(feet, feet, middle);
    if (!r.ends[footOn(own.spec, "left")].touching || !r.ends[footOn(own.spec, "right")].touching || r.velocity.length() > (f.slow ?? .3) || r.centre.y - r.support.y > (f.below ?? .9) * view.standing) return false;
    for (const foot of feet) { const q = foot.segment.pose.rotation.multiply(Quaternion.Inverse(foot.segment.rest)); if (new Vector3(0, 1, 0).applyRotationQuaternionToRef(q, new Vector3()).y < (f.flat ?? .9)) return false; }
    const [x, z] = withinSupport(feet, r.centre.x, r.centre.z);
    return x === r.centre.x && z === r.centre.z;
  };
  const resume = () => { motor.stance.read(); legs.resume({ ...view, born: Math.min(view.born, control.t0 ?? view.born), stance: motor.stance.reading }); };
  return { control, state: { motor: motor.state, legs: legs.state, control },
    step(output, dt) {
      if (control.t0 === null) { control.t0 = view.time; control.from = channels.map((_, i) => own.muscles.angle(i)); resume(); }
      const t = view.time - control.t0;
      motor.stance.read();
      const r = motor.stance.reading, h = legs.heading, fx = Math.sin(h), fz = Math.cos(h);
      control.mid ??= [r.support.x, r.support.z];
      if (variant.ease) control.posture = blend(smooth(Math.min(1, t / variant.ease)));
      let goal = stanceOf(legs.goal({ ...view, born: Math.min(view.born, control.t0 ?? view.born), stance: r }, { walk: null, face: h }, dt));
      if (goal && variant.ahead && t < variant.ahead.T)
        goal = { ...goal, centre: [control.mid[0] + variant.ahead.d * fx, control.mid[1] + variant.ahead.d * fz] };
      if (goal && variant.fold) {
        const f = variant.fold, span = FOLD - LOWER;
        control.depth ??= Math.max(0, Math.min(1, (legs.reference - LOWER - (r.centre.y - r.support.y)) / span));
        const u = Math.min(1, t / f.T), depth = control.depth * (1 - smooth(u));
        if (u < 1) {
          const pose = { ...fitted.posture };
          pose["lumbar flexion"] = (pose["lumbar flexion"] ?? 0) + (f.lumbar ?? .89) * depth;
          pose["thoracic flexion"] = (pose["thoracic flexion"] ?? 0) + (f.thoracic ?? .368) * depth;
          control.posture = pose;
          goal = { feet: [footOn(own.spec, "left"), footOn(own.spec, "right")], centre: null, heading: h, height: legs.reference - LOWER - span * depth, pose: { pitch: (f.pitch ?? .9) * depth, seconds: f.response ?? .5 } };
        } else control.posture = fitted.posture;
      }
      if (goal && variant.lift) {
        const f = variant.lift, top = legs.reference - LOWER, u = Math.min(1, t / f.T), k = smooth(u);
        control.height ??= r.centre.y - r.support.y;
        if (u < 1) {
          control.posture = blend(0);
          goal = { feet: [footOn(own.spec, "left"), footOn(own.spec, "right")], centre: null, heading: h, height: control.height + (top - control.height) * k, pose: { pitch: f.pitch * (1 - k), seconds: f.response ?? .3 } };
        } else control.posture = fitted.posture;
      }
      if (goal && variant.ramp) {
        // The shift, `delay` s: the height held, the centre of mass asked `d` m ahead of the feet's middle, the trunk's
        // flexion and the shoulders' raised by `lean` and `reach`; then the rise, `T` s: the height to standing on a
        // minimum-jerk path, the lead and the lean let go on it; the posture from the hand-over's to the guard's over `Tp` s.
        const f = variant.ramp, top = legs.reference - LOWER, D = f.delay ?? 0;
        control.height ??= r.centre.y - r.support.y;
        const uh = Math.min(1, Math.max(0, (t - D) / f.T)), up = Math.min(1, t / (f.Tp ?? D + f.T));
        const b = t < D ? jerk(Math.min(1, t / Math.max(D, .05))) : 1 - jerk(uh), lead = (f.d ?? 0) * b;
        goal = { ...goal, height: control.height + (top - control.height) * jerk(uh), centre: [r.support.x + lead * fx, r.support.z + lead * fz] };
        const pose = blend(jerk(up));
        for (const c of channels) {
          if (c.name === "lumbar flexion") pose[c.name] += (f.lean ?? 0) * b;
          if (c.name === "thoracic flexion") pose[c.name] += .4 * (f.lean ?? 0) * b;
          if (/^shoulder.(left|right) flexion$/.test(c.name)) pose[c.name] += (f.reach ?? 0) * b;
          const d = c.dof.spec; pose[c.name] = Math.max(d.min.value, Math.min(d.max.value, pose[c.name]));
        }
        control.posture = pose;
      }
      if (goal && variant.path && (!variant.path.gate || control.path || climbable(r, variant.path))) {
        // The planned path: the centre of mass from where it is handed over, at its speed, to standing height over the
        // feet's middle (`d` m ahead) at rest over `T` s; the pelvis from its pitch to upright; the posture from the
        // hand-over's angles to the guard's, the trunk's flexion and the shoulders' raised by `lean` and `reach` on the
        // way; the feet planted (`StanceGoal.pose`, followed at `s` s). Then the stance's own goal.
        const f = variant.path, top = legs.reference - LOWER;
        if (!control.path) {
          const root = motor.root, turn = root.pose.rotation.multiply(Quaternion.Inverse(root.rest)), up = new Vector3(0, 1, 0).applyRotationQuaternionToRef(turn, new Vector3());
          control.path = { at: t, from: channels.map((_, i) => own.muscles.angle(i)), c: [r.centre.x, r.centre.z], v: [r.velocity.x, r.velocity.z], h: r.centre.y - r.support.y, vy: r.velocity.y,
            to: f.stay ? [r.centre.x, r.centre.z] : [r.support.x + (f.d ?? 0) * fx, r.support.z + (f.d ?? 0) * fz], pitch: Math.atan2(up.x * fx + up.z * fz, up.y) };
        }
        const P = control.path, tp = t - P.at;
        if (tp < f.T) {
          const u = tp / f.T, b = 16 * u * u * (1 - u) * (1 - u);
          const k = jerk(Math.min(1, tp / (f.Tp ?? f.T))), pose = Object.fromEntries(channels.map((c, i) => [c.name, P.from[i] + ((fitted.posture[c.name] ?? 0) - P.from[i]) * k]));
          for (const c of channels) {
            if (c.name === "lumbar flexion") pose[c.name] += (f.lean ?? 0) * b;
            if (c.name === "thoracic flexion") pose[c.name] += .4 * (f.lean ?? 0) * b;
            if (/^shoulder.(left|right) flexion$/.test(c.name)) pose[c.name] += (f.reach ?? 0) * b;
            const d = c.dof.spec; pose[c.name] = Math.max(d.min.value, Math.min(d.max.value, pose[c.name]));
          }
          control.posture = pose;
          const x = quintic(P.c[0], P.v[0], P.to[0], f.T, tp)[0], z = quintic(P.c[1], P.v[1], P.to[1], f.T, tp)[0];
          const y = quintic(P.h, P.vy, f.top ?? top, f.T, tp)[0], pitch = quintic(P.pitch, 0, f.keepPitch ? P.pitch : 0, f.T, tp)[0];
          control.planned = [x, y, z];
          goal = { feet: [footOn(own.spec, "left"), footOn(own.spec, "right")], centre: [x, z], heading: h, height: y, pose: { pitch, seconds: f.s ?? .1 } };
        } else {
          if (!control.climbed) { control.climbed = true; control.posture = fitted.posture; }
          goal = { ...goal, height: top };
        }
      }
      if (variant.climb) {
        const f = variant.climb;
        if (t < f.T) {
          const lead = (r.centre.x - control.mid[0]) * fx + (r.centre.z - control.mid[1]) * fz + .1 * (r.velocity.x * fx + r.velocity.z * fz);
          const pose = blend(jerk(t / f.T));
          for (const c of channels) {
            if (/^hip\.(left|right) flexion$/.test(c.name)) pose[c.name] -= (f.kh ?? 0) * lead;
            if (/^ankle\.(left|right) dorsiflexion$/.test(c.name)) pose[c.name] -= (f.ka ?? 0) * lead;
            const d = c.dof.spec; pose[c.name] = Math.max(d.min.value, Math.min(d.max.value, pose[c.name]));
          }
          control.posture = pose; goal = null;
        } else if (!control.climbed) {
          control.climbed = true; control.posture = fitted.posture; resume(); motor.stance.read();
          goal = stanceOf(legs.goal({ ...view, stance: motor.stance.reading }, { walk: null, face: legs.heading }, dt));
        }
      }
      control.lead = (r.centre.x - r.support.x) * fx + (r.centre.z - r.support.z) * fz; control.steps = r.recoveries + r.strides;
      control.asked = goal ? goal.height : null; control.at = r.centre.y - r.support.y; control.short = r.shortfall.force.length();
      motor.step({ posture: control.posture, pushes: [], stance: goal }, output, dt);
      control.ready = standReady(view) ? control.ready + dt : 0;
      if (control.ready + 1e-9 >= READY + (variant.keep ?? 0)) { control.on = false; control.handBack = view.time; }
    } };
}

/** A trace's row: the time, the centre of mass's height's share of standing, the pelvis's uprightness, the fastest arm, trunk and leg segments, m/s; the regain's readings while it runs. */
export function traceRow(m, body, control, world) {
  const o = m.observation, fastest = re => Math.max(0, ...o.segments.filter(s => re.test(s.name)).map(s => Math.hypot(...s.velocity)));
  return { t: +world.time.toFixed(2), height: +(o.centre[1] / body.commanded.view.standing).toFixed(2), pelvisUp: +m.rootUp.toFixed(2), arms: +fastest(/arm|hand/i).toFixed(2),
    trunk: +fastest(/trunk|head|neck/i).toFixed(2), legs: +fastest(/thigh|shank|foot/).toFixed(2), position: body.commanded.view.ground?.position ?? "-",
    ready: m.ready, handed: !control.on, lead: control.on ? +control.lead.toFixed(3) : "-", steps: control.steps,
    asked: control.on && control.asked !== null ? +control.asked.toFixed(2) : "-", h: +control.at.toFixed(2), short: control.on ? Math.round(control.short) : "-" };
}
