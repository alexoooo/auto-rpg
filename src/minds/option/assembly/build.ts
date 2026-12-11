import { scoped } from "../../../core/construction.ts";
import { configuredAims } from "../../../skills/assembly/action-config.ts";
import { aimsState } from "../../../skills/framework/aim-part.ts";
import { motorLayerOptions, makeSkills } from "../../../skills/assembly/assembly.ts";
import { motorAndGuardOf } from "../../../skills/assembly/filled.ts";
import type { SkillParts } from "../../../skills/config.ts";
import { groundSkills } from "../../../skills/recovery/shared/skills.ts";
import type { MindSurface } from "../../catalog/controller.ts";
import type { BodyHost } from "../../mind.ts";
import { commandingHandle } from "../../commanding-mind.ts";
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

/**
 * **An Option Mind built by `plan` on `host`'s body** (`OptionMind`), with everything it is made
 * of. The plan is of the host's body and parts (`optionMindPlan`), and its config has passed its
 * checks (`optionMindFaults`, the controller's `fits`).
 */
export function buildOptionMind(host: BodyHost, plan: OptionMindPlan): MindSurface {
  const { parts, spec, clock } = host;
  const { config, motor, legs, guards, predictors } = plan;
  const named = plan.skills;

  // What its skills are made from: the parts under them, and what its Options name of the body's skills.
  const skillParts: SkillParts = {
    legs, guards, navigations: named.navigations, executors: named.executors, actions: named.actions, supports: named.supports,
  };

  const layerOptions = { ...motorLayerOptions(motor, parts), ...host.experiment };
  // It decides every `every`th control step.
  const hz = Math.round(1 / clock.dt);
  const every = everyOf(config.rate, hz);
  const rate = hz / every;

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
      const aims = configuredAims(parts, spec, skillParts.actions);
      const skills = makeSkills(body, clock, parts, skillParts, ground, aims);

      // Its Options, its reader and its chooser, each made with what the plan predicts by.
      const walk = walker(spec, predictors.walkStart, predictors.walkArrivals);
      const record = optionRecord();
      const options = makeOptions(config.options, {
        spec, hz, rate, delay: body.delay, parts, walk, legs, guards, outcomes: predictors.outcomes, guesses: predictors.guesses,
        tries: predictors.groundTries, falls: predictors.falling ?? CLINCHED, record,
      });
      const exchange = predictors.exchange;
      const reader = situationReader({
        considers: config.considers ?? CONSIDERS, spec, hz, rate, delay: body.delay, rules: host.rules, exchange,
        ordersOf: (sight) => host.orders(sight.view.senses), record, parts, techniques: named.techniques,
      });
      const chooser = chooserOf(parts, config.chooser, {
        options, seed: host.seed, body: spec, exchange, rethink: config.rethink ?? RETHINK,
        letGo: predictors.switchCosts, brings: predictors.measuredBrings, goes: predictors.measuredGoes,
      });

      const mind = new OptionMind({
        layers, skills, reader, options, chooser,
        pace: new Pace(every, host.phase, (senses) => host.orders(senses)),
        record, aims: aimsState(aims), facing: walk.facing,
      });
      return commandingHandle(mind, scope);
    });
  });
  return { state: mind.state, skills: mind.skills, report: skillsReport(mind.skills, mind) };
}
