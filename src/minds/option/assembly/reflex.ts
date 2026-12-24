import type { BodyView } from "../../../control/body.ts";
import { handSet } from "../../../core/hand-set.ts";
import { atan2 } from "../../../core/math/real.ts";
import { choice } from "../../../parts/fields.ts";
import { FILLED, filledOf, filledRefusal } from "../../../skills/assembly/filled.ts";
import { guardConfigs, initialGuardPosture } from "../../../skills/assembly/guards.ts";
import type { ActionRequest } from "../../../skills/framework/action.ts";
import type { Intent } from "../../../skills/framework/intent.ts";
import type { Skills } from "../../../skills/framework/skills.ts";
import { controller } from "../../catalog/controller.ts";
import { CommandingMind } from "../../commanding-mind.ts";
import type { CommandLayers } from "../../motor-layers.ts";
import { withSkills } from "./build.ts";
import { optionsOf } from "./config.ts";
import { skillsOf } from "./skills.ts";
import { skillName } from "../../../skills/framework/variations.ts";

interface ReflexConfig {
  readonly kind: "reflex:mind";
  readonly style: "press" | "still";
}

/** The menu controller's clocks and facing tolerance. */
const REFLEX = handSet({
  name: "REFLEX", sort: "own",
  says: "Seconds between menu decisions, the turn tolerance in radians, and how near a foe it walks, m.",
  value: { period: .1, facing: .1, range: .3 },
});

/**
 * A menu-driven opponent. It shares the motor and enabled skills, builds no Options and reads
 * no predictors. Press closes immediately; still stands, gets up when it is down and
 * never attacks.
 */
class Reflex extends CommandingMind<Intent> {
  readonly state;
  readonly skills: Skills;
  private readonly style: ReflexConfig["style"];
  /** The guard and the navigation it goes by, the first enabled of each: of several, none works until the mind names one. */
  private readonly services: NonNullable<Intent["skills"]>;

  constructor(layers: CommandLayers<Intent>, skills: Skills, aims: object, style: ReflexConfig["style"],
    services: NonNullable<Intent["skills"]>) {
    super(layers);
    this.state = { layers: layers.state, idle: false, skills: skills.state, aims, next: 0, asked: null as Intent | null };
    this.skills = skills;
    this.style = style;
    this.services = services;
  }

  protected decide(view: BodyView): Intent | null {
    if (view.resumed) this.skills.resume(view);
    if (!view.resumed && view.time < this.state.next) return this.state.asked;
    this.state.next = view.time + REFLEX.period;
    const foe = view.senses.others.find(other => !other.out && other.side !== view.senses.side);
    const x = (foe?.centre.x ?? view.legs.centre.x) - view.legs.centre.x;
    const z = (foe?.centre.z ?? view.legs.centre.z) - view.legs.centre.z;
    const heading = this.skills.report.legs.heading;
    const face = foe ? atan2(x, z) : heading;
    const still = this.style === "still";
    const actions: ActionRequest[] = [];
    const busy = this.skills.report.actions.length > 0;
    if (!busy && (!still || view.down)) {
      const ready = this.skills.actions.menu().filter(one => one.readiness.kind === "ready"
        && (one.foe === null ? view.down : one.foe === foe?.id));
      const request = ready[0];
      if (request) {
        const { skill, limb, region } = request;
        const entry = this.skills.actions.kit.find(one => one.kind === skill && one.limbs.includes(limb))!;
        actions.push({ id: this.skills.actions.instance(), action: entry.action, effector: limb,
          target: region && foe ? { kind: "body", body: foe.id, region } : { kind: "point", at: [0, 0, 0] } });
      }
    }
    const close = foe && !busy && !view.down && !still && !actions.length;
    this.state.asked = { face, facing: REFLEX.facing, guard: {}, skills: this.services, actions, move: null,
      ...close ? { movement: { kind: "place", points: [{ x: foe.centre.x, z: foe.centre.z }], near: REFLEX.range, by: foe.id } } : {} };
    return this.state.asked;
  }

  protected carry(view: BodyView, intent: Intent, dt: number) {
    return this.skills.command(view, intent, dt);
  }

  protected released(view: BodyView, reason: "idle" | "takeover"): void {
    this.skills.release(view, reason);
    this.state.asked = null;
  }

  shutDown(): void {
    this.skills.release(this.layers.view, "replaced");
  }
}

/** Use the same declarations as the default kit, without a chooser, search or prices. */
export const REFLEX_CONTROLLER = controller<ReflexConfig>({
  role: "mind", label: "Reflex", slots: [], defaults: { kind: "reflex:mind", style: "press" },
  keys: { kind: true, style: true },
  fields: [choice<ReflexConfig, "style">("style", "Approach", () => [
    ["press", "Press"], ["still", "Stand, and get up"],
  ])],
  supplies: (_, parts) => [
    ...optionsOf({}, parts).map(config => ({ role: "option" as const, config })),
    ...[...Object.values(FILLED), "leg-adapter" as const, "navigation" as const].flatMap(role =>
      parts.candidates(role).map(config => ({ role, config }))),
  ],
  faults: () => [],
  fits: (spec, _, parts) => filledRefusal(parts, spec) ?? skillsOf(parts, spec, optionsOf({}, parts)).faults[0] ?? null,
  builtIn: (spec, _, parts) => initialGuardPosture(parts, spec, guardConfigs(parts, spec)),
  strikes: (spec, _, parts) => optionsOf({}, parts).flatMap(one => parts.of("option", one).strikes?.(spec, one, parts) ?? []),
  create(host, config) {
    const { parts, spec } = host;
    const skills = skillsOf(parts, spec, optionsOf({}, parts));
    const guards = guardConfigs(parts, spec);
    const guard = guards[0];
    const navigation = skills.navigations[0];
    const services = { ...guard ? { guard: skillName(guard) } : {}, ...navigation ? { navigation: skillName(navigation) } : {} };
    const mind = withSkills(host, {
      config: {}, motor: filledOf(parts, spec, "motor"), legs: filledOf(parts, spec, "legs"),
      guards, skills,
    }, ({ layers, skills, aims }) => new Reflex(layers, skills, aims, config.style, services));
    return { state: mind.state, skills: mind.skills };
  },
});
