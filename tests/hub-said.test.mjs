import test from "node:test";
import assert from "node:assert/strict";
import { runsIn } from "../hub/said.mjs";
import { LINE } from "../research/minds/record.mjs";

/**
 * A walk picked again at each decision was read as so many walks of a tenth of a second, each beside the seconds the whole was
 * said to take, so a walk timed right read as one said over a second too long. Nothing else shows it: the reading is a number.
 */
test("a walk picked again goes on as one run till a strike comes on offer", () => {
  const line = (option, kind) => LINE.map((name) => ({ option, target: 0, kind, open: false, seconds: 1 })[name] ?? 0);
  const walk = line(0, "walk"), strike = line(1, "strike"), hold = line(2, "hold");
  const root = (t, ran, lines) => ({ side: "left", t, ran: [ran, 0], until: t + 0.1, lines });
  const row = { options: ["to a jab's window", "jab hand.left", "hold"], roots: [
    root(0, 0, [walk]), root(0.1, 0, [walk]), root(0.2, 0, [walk]), root(0.3, 0, [walk, strike]), root(0.4, 1, [walk, strike]), root(0.5, 2, [hold])] };
  const runs = [...runsIn(row, "left")].map(({ name, root: from, next }) => [name, from.t, next.t]);
  assert.deepEqual(runs.slice(0, 2), [["walk to a window", 0, 0.3], ["walk to a window", 0.3, 0.4]]);
});
