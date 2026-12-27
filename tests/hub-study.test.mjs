import test from "node:test";
import assert from "node:assert/strict";
import { SET, study } from "../hub/study.ts";

const goal = { question: "q", contest: "c", figure: "seconds", better: "lower", worth: 3, hours: 99, from: 0, target: null, fighter: {},
  guards: { falls: { better: "lower", allow: .3 } } };
const idea = { id: "h1", claim: "c", evidence: "e", change: { deeper: true }, mechanism: { figure: "falls", change: -.2 }, gain: 3 };

/** A set from `from` of which half has the idea on, moving its two figures by `seconds` and `falls`; the luck is alike on both sides. */
const set = (from, seconds, falls) => ({ type: "played", hours: .1, plays: Array.from({ length: SET }, (_, k) => {
  const on = k % 2 === 0, luck = (k >> 1) % 2 === 0 ? 1 : -1;
  const figures = { seconds: 60 + 2 * luck + (on ? seconds : 0), falls: 1 + .2 * luck + (on ? falls : 0) };
  return { start: from + k, on: on ? ["h1"] : [], figures };
}) });

/** How the study closes the idea where every set moves its figures by `seconds` and `falls`, or null where it has not in 20 sets. */
function closed(seconds, falls) {
  const workflow = study((fighter, change) => ({ ...fighter, ...change }));
  let state = [{ type: "opened", goal }, { type: "proposed", hypothesis: idea }].reduce(workflow.after, workflow.start);
  for (let played = 0; played < 20;) {
    const step = workflow.next(state);
    for (const fact of step.kind === "record" ? step.facts : [set(SET * played++, seconds, falls)]) {
      if (fact.type === "closed") return fact.outcome;
      state = workflow.after(state, fact);
    }
  }
  return null;
}

// Observed 2026-12-27: a deeper low kick that surely made him fall less, no slower, was a set or two from being closed as refuted, its gain
// in time being under the study's `worth`: how small a gain is looked for was read as how small a one is had. No play shows what a study decides.
test("a study keeps an idea that betters a guarded figure and harms none, however little time it saves", () => {
  assert.deepEqual(
    { fewerFalls: closed(-1, -.2), sooner: closed(-5, -.2), slower: closed(5, -.2), moreFalls: closed(-5, .6) },
    { fewerFalls: "confirmed", sooner: "confirmed", slower: "refuted", moreFalls: "refuted" });
});
