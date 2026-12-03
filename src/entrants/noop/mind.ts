/**
 * **The no-op mind**: it reads nothing, decides nothing and pulls no muscle, so its body goes limp.
 * The least a mind can cost: the hub reads every fighter's compute against a bout of it
 * (`hub/play.mjs`), so it stays empty.
 */
import { deepFreeze } from "../../core/state.ts";
import { controller, NO_POSTURE, type Controller, type MindPreset } from "../../minds/index.ts";

interface NoopConfig {
  readonly kind: "noop:mind";
}

const NOOP: NoopConfig = deepFreeze({ kind: "noop:mind" });

export const NOOP_PRESETS: Readonly<Record<string, MindPreset<NoopConfig>>> = deepFreeze({
  noop: { label: "No-op (does nothing)", config: NOOP, offered: false },
});

/** Nothing it keeps. */
const STATE = deepFreeze({});

export const NOOP_MIND: Controller = controller<NoopConfig>({
  role: "mind", label: "No-op", fields: [], slots: [], defaults: NOOP,
  keys: { kind: true },
  fits: () => null,
  // A fight seats only a mind that says what it strikes with (`FIGHT_ENTRY`); it names its body's
  // effectors, as Bare does, and never strikes with them.
  strikes: (spec) => (spec.effectors ?? []).map((effector) => effector.segment),
  faults: () => [],
  builtIn: () => NO_POSTURE,
  create: (host) => {
    host.take(() => ({ name: "noop", has: () => "noop", dispose() {}, mind: { state: STATE, act() {}, think() {}, interrupt() {} } }));
    return { state: STATE };
  },
});
