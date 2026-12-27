/**
 * **A skill task's clock**: whoever opens one, or opens a closed one again, says how many `hours` it is to take from then to its answer.
 * Its `due`, fixed with them, is on the record, and once it is past the hub closes the task as not done, whoever holds it and whatever it
 * is at (`overdue`, `hub/skill.mjs`). A task opened before tasks had clocks has none, and neither has a fix (`hub/fix.mjs`): nothing else
 * begins while one stands to be applied, and its time running out would be a way round that.
 */

/** Why an opening or a reopening is refused that says no hours. */
export const NO_HOURS = "hours: how long it is to take, from now to its answer; once they are up the hub closes it as not done";

/** When what is opened `at`, an ISO time, to take `hours`, is due; or null where they are no length of time. */
export function dueOf(at, hours) {
  const due = Number.isFinite(hours) && hours > 0 ? new Date(Date.parse(at) + hours * 3600e3) : null;
  return due && Number.isFinite(due.getTime()) ? due.toISOString() : null;
}

/** Why what is `due` is closed `at`: its time is up; or null. */
export const upOf = (due, at) => due && Date.parse(at) >= Date.parse(due) ? `its time was up at ${due}` : null;
