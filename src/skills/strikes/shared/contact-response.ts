import type { EffectorFeedback } from "../../../control/effector-feedback.ts";

/** Every loaded identity must belong to the selected opponent before a stroke continues. */
export function unintendedContact(feedback: EffectorFeedback | undefined, foe: string | undefined): boolean {
  return feedback?.contacts?.some(target => target.kind !== "body" || target.body !== foe) ?? false;
}
