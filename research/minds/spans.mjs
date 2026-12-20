/**
 * **What a fit reads where it has forks** (`walk-fit.mjs`, `option-life-correction-fit.mjs`): a fork holds the
 * Option it took to its end, so it measures every run of it; the record measures only the runs
 * the Mind kept, a run going badly let go for another at a look before. So a fit reads its forks,
 * and of the record only the states beyond their span.
 */

/** The span of each of `featureCount` features of `states` (each `{ x }`): its least and its most. */
export const spanOf = (states, featureCount) => Array.from({ length: featureCount }, (_, f) => states.reduce(([lo, hi], s) => [Math.min(lo, s.x[f]), Math.max(hi, s.x[f])], [Infinity, -Infinity]));

/** Whether `x` lies within `span`, each feature's least and most (`spanOf`). */
export const within = (x, span) => x.every((read, f) => read >= span[f][0] && read <= span[f][1]);

/**
 * **The states a fit reads** (`states`): `forked`, and of `recorded` those outside the span of
 * `featureCount` features their group's forks not held out cover (`beyond`), each state's group
 * `groupOf(state)` (a gait, a posture); all of a group no fork has.
 */
export function forkedFirst(recorded, forked, featureCount, groupOf) {
  const groups = new Set(forked.map(groupOf)), spans = new Map([...groups].map((group) => [group, spanOf(forked.filter((s) => groupOf(s) === group && !s.held), featureCount)]));
  const beyond = recorded.filter((s) => !spans.has(groupOf(s)) || !within(s.x, spans.get(groupOf(s))));
  return { states: [...forked, ...beyond], beyond };
}
