import type { BodyView } from "../../../control/body.ts";
import { noContacts } from "../../../skills/framework/action-instances.ts";
import { copyActionTarget, type ActionRequest, type ActionStatus } from "../../../skills/framework/action.ts";
import type { SkillReport, Skills } from "../../../skills/framework/skills.ts";

/** An action asked and the step from which its skills have it. */
interface Coming {
  readonly status: ActionStatus;
  readonly from: number;
}

/**
 * **What a Mind has asked and its body has not yet been told**: a decision takes effect
 * `Body.delay` steps after it is made, and one made meanwhile finds nothing in its skills' report
 * of an action the first asked, as of one refused or ended. So a decision reads its skills' report
 * with those actions in it (`report`), about to begin.
 */
export class Asked {
  /** The actions on their way, in the order asked. */
  readonly state: { coming: readonly Coming[] } = { coming: [] };
  /** Its skills' report, the actions on their way after those under way. */
  readonly report: SkillReport;
  private readonly skills: Pick<Skills, "report" | "actions">;
  private readonly delay: number;
  private readonly dt: number;

  constructor(skills: Pick<Skills, "report" | "actions">, { delay, dt }: { readonly delay: number; readonly dt: number }) {
    this.skills = skills;
    this.delay = delay;
    this.dt = dt;
    const { report } = skills;
    const under = () => this.under();
    this.report = {
      legs: report.legs, guard: report.guard,
      get running() { return report.running; },
      get navigation() { return report.navigation; },
      get actions() { return under(); },
      get ledger() { return report.ledger; },
      get holders() { return report.holders; },
      get defaultOwners() { return report.defaultOwners; },
    };
  }

  /** A decision begins at `view`: what has reached the skills by now is theirs to tell of. */
  begin(view: BodyView): void {
    const step = this.stepOf(view);
    if (this.state.coming.some((one) => one.from <= step)) this.state.coming = this.state.coming.filter((one) => one.from > step);
  }

  /** A decision made at `view` asks `actions`. */
  ask(view: BodyView, actions: readonly ActionRequest[]): void {
    const known = this.under();
    const fresh = actions.filter((asked) => !known.some((one) => one.id === asked.id));
    if (fresh.length === 0) return;
    const from = this.stepOf(view) + this.delay;
    this.state.coming = [...this.state.coming, ...fresh.map(({ id, action, effector, target }): Coming => ({
      from,
      status: {
        id, action, effector, target: copyActionTarget(target),
        phase: "prepare", stage: "asked", holds: this.skills.actions.needs(action, effector),
        observations: [], contacts: noContacts(), aim: null,
      },
    }))];
  }

  private under(): readonly ActionStatus[] {
    const { actions } = this.skills.report;
    const { coming } = this.state;
    return coming.length === 0 ? actions : [...actions, ...coming.map((one) => one.status)];
  }

  private stepOf(view: BodyView): number {
    return Math.round(view.time / this.dt);
  }
}
