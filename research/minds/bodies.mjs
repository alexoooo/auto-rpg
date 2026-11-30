/**
 * **The bodies the fight record and the fits name, as numbers** (`MeasuredBody`; the
 * measured-mind plan's rule 1: no name is a key). Imported once the game's data is loaded
 * (`tests/harness/preload-data.mjs`).
 */
const { bodyWords, measuredBody } = await import("../../src/skills/framework/profile/measured-body.ts");
const { modelHoldingChecked } = await import("../../src/core/bodies/models.ts");

export { bodyWords, measuredBody };

/** **The body a tournament subject plays** (`mind/body/left,right`), as numbers. */
export function subjectBody(subject) {
  const spec = modelHoldingChecked(subject.value.model, subject.value.loadout);
  if (spec.refused) throw new Error(`${subject.id}: ${spec.refused}`);
  return measuredBody(spec);
}

/**
 * **A record row's side's body, as numbers** (`record.mjs`): as the row writes it. A row written
 * before bodies were numbers (2026-11-29) names it instead, and every such row is of a body holding
 * nothing, so its numbers are its stature and mass alone; one naming what it holds is refused.
 */
export function sideBody(side) {
  if (typeof side.body !== "string") return side.body;
  if (side.body.includes(" holding ")) throw new Error(`a row of ${side.body} names its body: play it again for its numbers`);
  return { stature: side.numbers.stature, mass: side.numbers.mass };
}
