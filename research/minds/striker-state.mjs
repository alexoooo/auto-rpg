/**
 * **The striker's own state at a decision, as the fight record keeps it** (a root's `reading.striker`):
 * what a strike begins from and what is on its way to the body, in numbers a body of any build has.
 * The record keeps them raw, so which of them a predictor reads is chosen by fits of one set of
 * bouts.
 *
 * - `effectors` and `bases`: what it strikes from (`Stance`), as the game reads it (`stanceOf`).
 * - `last`: the last strike at a body that committed, `[s since it ended, its effector, its action,
 *   whether it ended a clean miss]` (`cleanMiss`); null before any.
 * - `live`: each action under way, `[effector, action, phase]`.
 * - `touches`: each of the foe's segments that will touch this body within a second as both now
 *   move (`contactReader`), `[segment, met, s, closing m/s, kg]`, both by their place in the specs.
 */
import { contactReader } from "../../src/skills/perception/contact.ts";
import { cleanMiss } from "../../src/skills/framework/action-instances.ts";
import { stanceOf } from "../../src/minds/option/predictions/strike-stance.ts";

/** How far ahead a touch is looked for, s: past any blow's flight. */
const AHEAD = 1;
const round = (x) => +x.toFixed(3);
/** `[name, ...numbers]` as the record keeps it. */
const kept = ([name, ...numbers]) => [name, ...numbers.map(round)];

/** Each spec's contact reader and its segments' places, made once. */
const READERS = new WeakMap();
const readerOf = (spec) => {
  if (!READERS.has(spec)) READERS.set(spec, { touching: contactReader(spec), place: new Map(spec.segments.map((one, i) => [one.name, i])) });
  return READERS.get(spec);
};

/** The state of the body of `spec` whose Mind sees `sight` (`Sight`) and strikes at `focus`. */
export function strikerState(spec, { view, report }, focus) {
  const { effectors, bases } = stanceOf(spec, view, focus.centre);
  const { touching, place } = readerOf(spec), foes = readerOf(focus.spec).place;
  const last = (report.ledger ?? []).findLast((ended) => ended.committed && ended.target.kind === "body");
  return {
    effectors: effectors.map(kept),
    bases: bases.map(kept),
    last: last ? [round(view.time - last.ended), last.effector, last.action, cleanMiss(last)] : null,
    live: (report.actions ?? []).map(({ effector, action, phase }) => [effector, action, phase]),
    touches: touching(view, focus, AHEAD).map(({ part, onto, seconds, closing, kg }) =>
      [foes.get(part), place.get(onto), round(seconds), round(closing), round(kg)]),
  };
}
