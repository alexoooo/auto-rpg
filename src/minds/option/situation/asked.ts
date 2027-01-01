import type { BodyView } from "../../../control/body.ts";
import { noContacts } from "../../../skills/framework/action-instances.ts";
import { copyActionTarget, type ActionRequest, type ActionStatus } from "../../../skills/framework/action.ts";
import type { SkillReport, Skills, SkillsActions } from "../../../skills/framework/skills.ts";

/** An action asked and the step from which its skills have it. */
interface Coming {
  readonly status: ActionStatus;
  readonly from: number;
}

/** An action asked no longer, by its id, and the step from which its skills know. */
interface Leaving {
  readonly id: number;
  readonly from: number;
}

/** Nothing on its way. */
const NONE: readonly never[] = Object.freeze([]);

/**
 * **What a Mind has asked and its body has not yet been told**: a decision takes effect
 * `Body.delay` steps after it is made. One made meanwhile that read its skills as they are would take
 * an action just asked for one refused or ended, and wait for a limb it had already let go. So a
 * decision reads its skills as what is on its way will leave them: an action asked is under way,
 * and past calling back, as nothing said now reaches the body before it begins; one asked no longer
 * is gone, unless it is in its commit, which runs its course.
 */
export class Asked {
  /** The actions on their way, in the order asked, and those let go that their skills had not been told of or still have. */
  readonly state: { coming: readonly Coming[]; leaving: readonly Leaving[] } = { coming: NONE, leaving: NONE };
  /** Its skills' report with the actions as what is on its way leaves them. */
  readonly report: SkillReport;
  /** Its skills' actions, whether one can begin asked beside those. */
  readonly actions: SkillsActions;
  private readonly skills: Pick<Skills, "report" | "actions">;
  private readonly delay: number;
  private readonly dt: number;
  /** The step of the decision being made. */
  private step = 0;

  constructor(skills: Pick<Skills, "report" | "actions">, { delay, dt }: { readonly delay: number; readonly dt: number }) {
    this.skills = skills;
    this.delay = delay;
    this.dt = dt;
    const { report, actions } = skills;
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
    this.actions = {
      get kit() { return actions.kit; },
      menu: (asked) => actions.menu(asked),
      readiness: (view, action, effector, target, around) => actions.readiness(view, action, effector, target, around, under()),
      needs: (action, effector) => actions.needs(action, effector),
      get around() { return actions.around; },
    };
  }

  /** A decision begins at `view`: what has reached the skills by now is theirs to tell of. */
  begin(view: BodyView): void {
    const { state } = this;
    const { actions } = this.skills.report;
    const step = this.step = Math.round(view.time / this.dt);
    if (state.coming.some((one) => one.from <= step)) state.coming = state.coming.filter((one) => one.from > step);
    const known = ({ id, from }: Leaving) => from > step || actions.some((one) => one.id === id);
    if (!state.leaving.every(known)) state.leaving = state.leaving.filter(known);
  }

  /** The decision begun asks `asked`, and nothing more of any other action. */
  ask(asked: readonly ActionRequest[]): void {
    const { state } = this;
    const from = this.step + this.delay;
    const has = (list: readonly { readonly id: number }[], id: number) => list.some((one) => one.id === id);
    const under = [...this.skills.report.actions, ...state.coming.map((one) => one.status)];
    const left = under.filter(({ id }) => !has(asked, id) && !has(state.leaving, id));
    if (left.length > 0) state.leaving = [...state.leaving, ...left.map(({ id }): Leaving => ({ id, from }))];
    const fresh = asked.filter(({ id }) => !has(under, id));
    if (fresh.length > 0) state.coming = [...state.coming, ...fresh.map((one): Coming => ({ from, status: this.asIfUnderWay(one) }))];
  }

  private asIfUnderWay({ id, action, effector, target }: ActionRequest): ActionStatus {
    return {
      id, action, effector, target: copyActionTarget(target),
      phase: "commit", stage: "asked", holds: this.skills.actions.needs(action, effector),
      observations: [], contacts: noContacts(), aim: null,
    };
  }

  /** The actions as what is on its way leaves them: its skills' own list where nothing is. */
  private under(): readonly ActionStatus[] {
    const { actions } = this.skills.report;
    const { coming, leaving } = this.state;
    const gone = ({ id, phase }: ActionStatus) => phase !== "commit" && leaving.some((one) => one.id === id && one.from > this.step);
    const staying = actions.some(gone) ? actions.filter((one) => !gone(one)) : actions;
    return coming.length === 0 ? staying : [...staying, ...coming.map((one) => one.status)];
  }
}
