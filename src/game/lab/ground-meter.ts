import { commandsBody } from "../../control/body.ts";
import { type CommandedBody } from "../../minds/seat/hosted-body.ts";
import type { World } from "../../core/world/world.ts";

interface Trail {
  readonly at: number;
  readonly position: string;
  readonly controller: string
}
interface Attempt {
  readonly at: number;
  readonly seconds: number;
  readonly controller: string;
  readonly end: "hand-back" | "cap"
}

/** A run's ground history and assist meter, shared by the Lab readout and the Node bed. */
export function groundMeter(body: CommandedBody, world: World, steadiness: number) {
  const indices = Object.fromEntries(body.built.spec.segments.map((s, i) => [s.name, i]));
  const state = {
    from: null as number | null, takeover: null as number | null, handback: null as number | null,
    downSeconds: 0, active: false, falls: 0, attemptFrom: 0, controller: "command",
    trail: [] as Trail[], attempts: [] as Attempt[], completions: [] as number[], phases: {} as Record<string, number>,
    forceImpulse: 0, momentImpulse: 0, forcePeak: 0, momentPeak: 0,
  };
  const sample = () => {
    const time = body.commanded.view.time;
    const ground = body.commanded.view.ground;
    const active = !commandsBody(body) && body.holder !== "nobody";
    if (body.commanded.view.down && (state.from === null || state.handback !== null)) {
      state.from = time;
      state.takeover = null;
      state.handback = null;
      state.falls++;
    }
    if (active && !state.active) {
      state.takeover ??= time;
      state.attemptFrom = time;
      state.controller = body.holder;
    }
    if (state.from !== null && state.handback === null) state.downSeconds = time - state.from;
    if (active) state.phases[body.holder] = (state.phases[body.holder] ?? 0) + world.dt;
    if (!active && state.active && !body.commanded.view.down && state.from !== null) {
      state.handback = time - state.from;
      state.completions.push(state.handback);
      state.attempts.push({ at: state.attemptFrom, seconds: time - state.attemptFrom, controller: state.controller, end: "hand-back" });
    }
    state.active = active;
    const position = ground?.position ?? (body.commanded.view.down ? "between" : "standing");
    const last = state.trail.at(-1);
    if (!last || last.position !== position || last.controller !== body.holder) {
      state.trail.push({ at: time, position, controller: body.holder });
    }
    const force = body.assist.given.force.length();
    const moment = body.assist.given.moment.length();
    state.forceImpulse += force * world.dt;
    state.momentImpulse += moment * world.dt;
    state.forcePeak = Math.max(state.forcePeak, force);
    state.momentPeak = Math.max(state.momentPeak, moment);
  };
  return {
    state, sample,
    beginFall() {
      state.from = null;
      state.takeover = null;
      state.handback = null;
      state.downSeconds = 0;
      state.active = false;
    },
    cap() {
      if (state.active) {
        state.attempts.push({ at: state.attemptFrom, seconds: world.time - state.attemptFrom, controller: body.holder, end: "cap" });
      }
    },
    frame() {
      const ground = body.commanded.view.ground;
      const loads = Object.fromEntries(["hand.left", "hand.right", "foot.left", "foot.right"]
        .map(name => [name, ground?.load[indices[name]!] ?? null]));
      const sorted = [...state.completions].sort((a, b) => a - b);
      const middle = sorted.length >> 1;
      return {
        time: body.commanded.view.time,
        down: body.commanded.view.down,
        seconds: state.downSeconds,
        handback: state.handback,
        controller: body.holder,
        position: ground?.position ?? "standing",
        loads,
        steadiness,
        trail: [...state.trail],
        attempts: [...state.attempts],
        phases: { ...state.phases },
        assist: {
          forcePeak: state.forcePeak,
          momentPeak: state.momentPeak,
          forceImpulse: state.forceImpulse,
          momentImpulse: state.momentImpulse,
        },
        summary: {
          falls: state.falls,
          stood: sorted.length,
          median: sorted.length ? (sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2) : null,
          worst: sorted.at(-1) ?? null,
        },
      };
    },
  };
}
