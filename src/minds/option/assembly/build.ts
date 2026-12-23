import { scoped } from "../../../core/construction.ts";
import { configuredAims } from "../../../skills/assembly/action-config.ts";
import { aimsState } from "../../../skills/framework/aim-part.ts";
import { motorLayerOptions, makeSkills } from "../../../skills/assembly/assembly.ts";
import { motorAndGuardOf } from "../../../skills/assembly/filled.ts";
import type { SkillParts } from "../../../skills/config.ts";
import { groundSkills } from "../../../skills/recovery/shared/skills.ts";
import type { MindSurface } from "../../catalog/controller.ts";
import type { BodyHost } from "../../mind.ts";
import type { Skills } from "../../../skills/framework/skills.ts";
import { commandingHandle, type CommandingMind } from "../../commanding-mind.ts";
import { CommandLayers } from "../../motor-layers.ts";
import { skillsReport } from "../../report.ts";
import { chooserOf } from "../choosers/chooser.ts";
import { RETHINK } from "../contract/chooser.ts";
import { CONSIDERS } from "../situation/reader.ts";
import type { OptionMindPlan } from "./plan.ts";
import { makeOptions } from "../options/kinds.ts";
import { OptionMind } from "../option-mind.ts";
import { everyOf, Pace } from "./pace.ts";
import { optionRecord } from "../situation/record.ts";
import { situationReader } from "../situation/reader.ts";
import { walker } from "../options/walk.ts";
import { CLINCHED } from "../predictions/by-hand.ts";
import type { Intent } from "../../../skills/framework/intent.ts";

/** Build the same motor and skills for a controller that chooses directly from the menu. */
export function withSkills<M extends CommandingMind<Intent>>(
  host: BodyHost, plan: Pick<OptionMindPlan, "motor" | "legs" | "guards" | "skills"> & {
    readonly config: Pick<OptionMindPlan["config"], "tuning">;
  },
  make: (built: { layers: CommandLayers<Intent>; skills: Skills; aims: readonly object[] }) => M,
): M {
  const { parts, spec, clock } = host;
  const { motor, legs, guards, skills: named, config } = plan;
  const skillParts: SkillParts = {
    legs, guards, navigations: named.navigations, executors: named.executors, actions: named.actions,
  };
  const layerOptions = { ...motorLayerOptions(motor, parts), ...host.experiment };
  // The body, taken once from its host. Taking it hooks the Mind made here to the world's step (`embody`).
  const { mind } = host.take((own) => {
    // A part that throws while the Mind is built disposes the layers already made.
    return scoped((scope) => {
      // The command layers on its motor, which read the body as it stands before anything is made over their view.
      const layers = scope.own(new CommandLayers<Intent>(own, layerOptions, clock));
      layers.firstLook();
      const body = layers.body;

      // Its skills on that body: its ways up off the ground, its aims, then those its parts make.
      const ground = groundSkills(body, clock, motorAndGuardOf(parts, spec, config.tuning?.parts), named.techniques);
      const aims = configuredAims(parts, spec, skillParts.actions, host.rules);
      const skills = makeSkills(body, clock, parts, skillParts, aims, ground);
      return commandingHandle(make({ layers, skills, aims: aimsState(aims) }), scope);
    });
  });
  return mind;
}

/**
 * **An Option Mind built by `plan` on `host`'s body** (`OptionMind`), with everything it is made
 * of. The plan is of the host's body and parts (`optionMindPlan`), and its config has passed its
 * checks (`optionMindFaults`, the controller's `fits`).
 */
export function buildOptionMind(host: BodyHost, plan: OptionMindPlan): MindSurface {
  const { parts, spec, clock } = host;
  const { config, legs, guards, predictors } = plan;
  const named = plan.skills;
  // It decides every `every`th control step.
  const hz = Math.round(1 / clock.dt);
  const every = everyOf(config.rate, hz);
  const rate = hz / every;

  const mind = withSkills(host, plan, ({ layers, skills, aims }) => {
    const body = layers.body;
    // Its Options, its reader and its chooser, each made with what the plan predicts by.
    const walk = walker(spec, predictors.walkStart, predictors.walkArrivalTime);
    const record = optionRecord();
    const options = makeOptions(config.options, {
      spec, hz, rate, delay: body.delay, parts, walk, legs, guards, outcomes: predictors.outcomes, guesses: predictors.guesses,
      tries: predictors.groundTryOutcome, falls: predictors.fallRate ?? CLINCHED,
      strikes: predictors.strikeOutcomes, record,
    });
    const exchange = predictors.exchange;
    const reader = situationReader({
      considers: config.considers ?? CONSIDERS, spec, hz, rate, delay: body.delay, rules: host.rules, exchange,
      ordersOf: (sight) => host.orders(sight.view.senses), record, parts, techniques: named.techniques,
    });
    const chooser = chooserOf(parts, config.chooser, {
      options, seed: host.seed, body: spec, exchange, rethink: config.rethink ?? RETHINK,
      letGo: predictors.switchCost, optionLifeCorrection: predictors.optionLifeCorrection, foeMovement: predictors.foeMovement,
      data: config.data ?? null,
    });

    return new OptionMind({
      layers, skills, reader, options, chooser,
      pace: new Pace(every, host.phase, (senses) => host.orders(senses), config.wakes === "return"),
      record, aims, facing: walk.facing,
    });
  });
  return { state: mind.state, skills: mind.skills, report: skillsReport(mind.skills, mind) };
}
