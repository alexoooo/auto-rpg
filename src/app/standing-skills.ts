import { windowSpotFinder } from "../skills/intent/action-window.ts";
import type { Body } from "../control/body.ts";
import type { SplitDriver } from "../minds/scripted-mind.ts";
import { feetOf, standingFooting } from "../control/support.ts";
import { frontOf } from "../core/bodies/front.ts";
import { skillSet } from "../skills/framework/arbiter.ts";
import type { Skills } from "../skills/framework/skills.ts";
import { standIntent, type Intent } from "../skills/framework/intent.ts";
import { guardSkill } from "../skills/guard/shared/guard.ts";
import { locomotion } from "../skills/locomotion/shared/locomotion.ts";
import { stockClearance } from "../skills/locomotion/shared/navigation/clear-step.ts";

/** Continuous locomotion and the guard, with no action, for stock standing probes. */
export const standingSkills = (body: Body): Skills => skillSet(body, {
  legs: locomotion(feetOf(body.built.spec), body.envelope, {
    front: frontOf(body.built.spec),
    builtFooting: standingFooting(body.built),
    stepwise: body.stepwise,
  }),
  navigation: null,
  clearance: stockClearance(body.built.spec),
  spot: windowSpotFinder(stockClearance(body.built.spec)),
  guard: guardSkill(body.built.spec),
  ways: [],
  executors: [],
  actions: [],
});

/** A driver that has `skills` carry out an order to stand, decided anew each step. */
export const standingDriver = (skills: Skills): SplitDriver<Intent> => ({
  state: { skills: skills.state },
  decide(view) {
    if (view.resumed) skills.resume(view);
    return standIntent(0);
  },
  carry: (view, intent, dt) => skills.command(view, intent, dt),
});
