/**
 * The load hook that lets a fork take a given Option (`rollout`'s `option`, `rollouts.mjs`). It
 * rewrites the selection (`Selection`, `src/minds/option/choosers/select-set.ts`) so that each
 * decision made afresh, once its choices are priced, is handed to `globalThis.__optionDecision`:
 *
 * - `side` and `time`: whose decision it is, and when, s; `now`, the situation it decides at;
 * - `offered`: each choice on offer whose claims are free, as [its place in the Mind's Options,
 *   its target (0 where it has none), its name, its Option's kind], the best first; `worths`, each one's value as the
 *   selection compared them (its worth, a running one's with what letting it go costs), those it does
 *   not run for being worth no more than resting (`Deciding.aboveRest`) among them;
 * - `pick`: the one the selection takes first, the same four, or null where it takes none;
 * - `running`: each choice that ran on to this decision, not ended by it, as [its place, its target,
 *   its status there (`Status`), whether it is open, when it took that target (s, the selection's
 *   `since`), its Option's kind];
 * - `choice(index)`: the Option at that place in the Mind's Options; `overlaps(i, j)`, whether
 *   the Options at two places claim something alike; `valueAt(index, target)`, that Option's value
 *   there as the selection compares it (a running one's with what letting it go costs), null where
 *   it is not on offer there;
 * - `force(index, target)`: take that Option at that target first instead. It is taken only where
 *   the selection priced it at this decision, its claims are free, the target is one the
 *   selection would price it at (`Deciding.keep`) and it is on offer and priced there; it says
 *   whether it was. Refused, it leaves the decision as the game's.
 *
 * And once that decision has made its set, the set is handed to `globalThis.__optionSet`: `side`,
 * `time`, `now` and `running`, each choice that runs from then on, its place, target and name, whether it ran on
 * from before this decision (false where it was begun at it, though it ran before and was over)
 * and its Option's kind, the first chosen first. A choice that is not in it, or that did not run on, or runs at another
 * target, has ended or been let go.
 *
 * And as a decision afresh ends a running choice that is over or out of its entry, before it ends
 * it, that is handed to `globalThis.__optionEnded`: `side`, `time`, the choice's place and target,
 * and what it says of itself there, at the target it ran at: its status and its entry (`Readiness`).
 *
 * An Option is named by its place in the Mind's Options and its target, as the warm start keys it
 * (`warmStart`, `tree-search.ts`). A chance draw the selection makes is still made, so a forced
 * Option that is the selection's own pick leaves the same stream. With no `__optionDecision` set,
 * no argument is even read, and every decision is the game's; with no `__optionSet` or
 * `__optionEnded`, likewise.
 */
const SELECTION = "/src/minds/option/choosers/select-set.ts";

/** Where the selection takes its first priced choice: drawn by chance where it draws, else the best free. */
const FIRST = `    const best = this.stream ? this.order.find(this.runnable) : undefined;
    if (this.stream && best !== undefined) {
      for (const k of this.order) if (!this.runnable(k)) this.values[k] = -Infinity;
      this.take(drawn(this.values, this.values[best]! - this.chance.margin, best, this.stream.next));
    }
`;

/** The same, handed to `__optionDecision` before it is taken. The selection's fields are read into names of their own first. */
const BRANCHED = `    const best = this.stream ? this.order.find(this.runnable) : undefined;
    const { choices, order, values, records, aimed, free, runnable } = this;
    let drawnFirst, forced;
    if (this.stream && best !== undefined) {
      drawnFirst = drawn(values.map((value, k) => runnable(k) ? value : -Infinity), values[best]! - this.chance.margin, best, this.stream.next);
    }
    const keyOf = (i) => [i, Math.max(0, aimed[i]), choices[i].name(Math.max(0, aimed[i])), choices[i].kind], pick = drawnFirst ?? order.find(runnable);
    globalThis.__optionDecision?.({ side: now.sight.view.senses.side, time: now.time, now, choice: (i) => choices[i], offered: order.filter(free).map(keyOf),
      worths: order.filter(free).map((k) => values[k]), overlaps: (i, j) => overlaps(records[i].claims, records[j].claims),
      valueAt: (i, k) => {
        const choice = choices[i], targets = choice?.targets.length ?? 0;
        if (!choice) return null;
        const offer = this.offered(i, at, k) ? this.appraise(choice, i, at, k, records[i].claims) : null;
        return offer ? offer.worth + (state.running.includes(i) && (!targets || k === state.aims[i]) ? offer.letGo : 0) : null;
      },
      pick: pick === undefined ? null : keyOf(pick), running: state.running.map((i) => [i, Math.max(0, state.aims[i]), choices[i].status(now), choices[i].open === true, state.since[i], choices[i].kind]), force: (i, k) => {
        const choice = choices[i], targets = choice?.targets.length ?? 0;
        if (!choice || !order.includes(i) || !free(i) || !(Number.isInteger(k) && k >= 0 && k < Math.max(1, targets))) return false;
        // Within the keep of a running choice's target, priced there alone where it has it on offer (\`Deciding.keep\`).
        const kept = targets ? this.keptTarget(i, at) : -1;
        if (kept >= 0 && aimed[i] === kept && k !== kept) return false;
        if (this.offered(i, at, k) && this.appraise(choice, i, at, k, records[i].claims)) { aimed[i] = targets ? k : -1; forced = i; return true; }
        return false;
      } });
    if ((forced ?? drawnFirst) !== undefined) this.take(forced ?? drawnFirst);
`;

/** Where the selection has made its set at a decision afresh. */
const SET = `    state.running = [...this.chosen];
`;

/** The same, handed to `__optionSet` once made, before it replaces the set that ran. */
const SET_TOLD = `    globalThis.__optionSet?.({ side: now.sight.view.senses.side, time: now.time, now,
      running: this.chosen.map((i) => [i, Math.max(0, state.aims[i]), this.choices[i].name(Math.max(0, state.aims[i])), state.running.includes(i), this.choices[i].kind]) });
    state.running = [...this.chosen];
`;

/** Where a decision afresh ends a running choice that is over or out of its entry (`Selection.ended`). */
const ENDS = `    if (!this.done(i, now)) return false;
    this.choices[i]!.end();
`;

/** The same, handed to `__optionEnded` before it is ended. */
const ENDS_TOLD = `    if (!this.done(i, now)) return false;
    globalThis.__optionEnded?.({ side: now.sight.view.senses.side, time: now.time, index: i, target: this.runsAt(i), status: this.choices[i].status(now), entry: this.choices[i].entry(now, this.runsAt(i)).readiness });
    this.choices[i]!.end();
`;

/** What the rewritten module sets, so `rollout` knows the hook is in place; and a module already rewritten is left alone. */
const MARK = "\nglobalThis.__optionForkHook = true;\n";

const textOf = (source) => typeof source === "string" ? source : new TextDecoder().decode(source);

export async function load(url, context, next) {
  const out = await next(url, context);
  if (!url.endsWith(SELECTION)) return out;
  const text = textOf(out.source);
  if (text.includes(MARK)) return out;
  if (text.split(FIRST).length !== 2) throw new Error("the selection no longer takes its first choice where the option fork's hook looks");
  if (text.split(SET).length !== 2) throw new Error("the selection no longer makes its set where the option fork's hook looks");
  if (text.split(ENDS).length !== 2) throw new Error("the selection no longer ends its choices where the option fork's hook looks");
  return { ...out, source: text.replace(FIRST, BRANCHED).replace(SET, SET_TOLD).replace(ENDS, ENDS_TOLD) + MARK };
}
