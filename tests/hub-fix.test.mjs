import test from "node:test";
import assert from "node:assert/strict";
import { fixes, fixWorkflow, standing, STARTS } from "../hub/fix.mjs";
import { scheduler } from "../hub/schedule.mjs";

/** The change of a set's reading with each mark's interval as given. */
const readOf = (won, seconds, falls) => ({ changes: [Object.fromEntries(Object.entries({ won, seconds, falls }).map(([mark, [from, to]]) => [mark, { from, to }]))] });

// Three mended faults sat a whole evening as settings, each waiting on more readings asked for on the way, and nothing said they were not applied.
test("a fix is played before all that waits, and while one that harms nothing is not applied nothing else is", async () => {
  const facts = [], sets = [], begun = [], ends = [];
  const run = scheduler(2, { held: () => standing(facts) !== null });
  const job = (name) => () => { begun.push(name); return new Promise((done) => ends.push(done)); };
  const turn = () => new Promise((done) => setImmediate(done));
  const repo = { isAncestor: (one, of) => of === "main" || of === "HEAD" || one <= of, git: ([, last]) => last === "--name-only" ? "tests/one.test.mjs" : last, moved: () => ["src/one.ts"] };
  const hub = fixWorkflow({ facts: () => facts, record: (fact) => facts.push(fact), repo, now: () => new Date().toISOString(), playing: () => [], resume: run.resume,
    ask: (asked) => { sets.push(asked); run(job(asked.fix), undefined, "fixes"); return { status: 202, body: {} }; } });
  const opened = (broken) => hub.open({ workflow: "fix", by: "a", broken, commit: "1111111", test: "tests/one.test.mjs", change: { name: "mended", mind: {} } }).body.id;

  run(job("a set"));
  await turn();
  run(job("a skill's look"), "look");
  run(job("a probe"), "probe", "probes");
  assert.match(hub.open({ by: "a", broken: "it", commit: "1111111", test: "tests/one.test.mjs", change: {}, marks: ["steps"] }).body.error, /^marks: .*no mark of its own/);
  const one = opened("a walk's time jumps");
  ends.shift()();
  await turn();
  assert.deepEqual(begun, ["a set", one], "the fix passes the look and the probe that waited before it");

  facts.push({ type: "crypt", at: new Date().toISOString(), fix: one, read: readOf([-.1, .1], [-9, 12], [-.2, .3]) });
  ends.shift()();
  await turn();
  assert.deepEqual([standing(facts).id, begun.length], [one, 2]);
  assert.match(hub.list()[0].next.say, /^NOT APPLIED/);
  assert.equal(hub.applied(one, { by: "a", commit: "1111111" }).status, 400, "the commit that only offers it applies nothing");
  assert.equal(hub.applied(one, { by: "a", commit: "2222222" }).body.step, "applied");
  await turn();
  assert.deepEqual(begun.slice(2), ["a probe", "a skill's look"]);

  await new Promise((done) => setTimeout(done, 2));
  const two = opened("a step by the foot just landed");
  facts.push({ type: "crypt", at: new Date().toISOString(), fix: two, read: readOf([-.3, -.1], [2, 20], [-.2, .3]) });
  assert.deepEqual([fixes(facts)[0].step, fixes(facts)[0].worse, standing(facts)], ["refused", ["won", "seconds"], null]);
  const starts = sets.flatMap(({ set }) => set.split(","));
  assert.equal(new Set(starts).size, 2 * STARTS, "no fix is read on starts another was");
});
