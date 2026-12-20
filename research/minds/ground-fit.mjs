/**
 * **The ground tries' fit** (`GroundTryOutcomeFit`, `src/minds/option/predictions/ground-try-outcome.ts`), for the
 * measuring command (`measure.mjs`): of a record's rows, each try of a way up, a regain or a
 * brace a side took (`triesOf`), and for each Option and the posture it was begun lying in, what its tries did
 * (`fitTries`): their seconds at the mean and the share of them that ended in each posture, as a
 * ground Option's model asks them (`groundWay`).
 *
 * A try begins at a root whose Option taken (`ran`) is a way up or a regain (its line's kind, where
 * the search weighed it), lying as the root reads the body (`reading.posture`), and ends at the next
 * root of its side that takes another Option, or a way up anew: a way up is committed, so taken
 * again it is a try of its own; a regain or a brace yields, so taken again it goes on. Its seconds are from
 * its beginning to its end, and the seconds a regain's try had held as it was begun (`regained`,
 * none for a way up); where it ends is the posture that root reads. A try the bout's end cut is not
 * read.
 *
 * Where the record has too few tries of an Option from a posture (`LEAST`), as of a way up the
 * Mind's own play seldom takes, the forks of it at the bank's states are its tries
 * (`forkedTriesOf`), measured to its end as the record's are.
 */
import { scoreOf } from "./score.mjs";

/** The kinds of Option whose tries are read, and whether each goes on where it is taken again. */
const KINDS = Object.freeze({ "way up": false, regain: true, brace: true });

/** The least tries an Option's posture is fitted from, fitted and held out alike: fewer read nothing, so its profile or guess prices it. */
const LEAST = 20;

/**
 * **The ground tries of a record's `row`**, each `{ name, from, seconds, end }`: its Option's name,
 * the posture it was begun lying in, its seconds and the posture it ended in.
 */
export function triesOf(row) {
  const tries = [];
  for (const side of ["left", "right"]) {
    let open = null;
    for (const root of row.roots) {
      if (root.side !== side) continue;
      const name = root.ran ? row.options[root.ran[0]] : null;
      if (open && name !== null && !(name === open.name && open.goesOn)) {
        tries.push({ name: open.name, from: open.from, seconds: root.t - open.t + open.regained, end: root.reading.posture });
        open = null;
      }
      if (open || name === null) continue;
      const line = root.lines.find((l) => l[0] === root.ran[0] && l[1] === root.ran[1]), kind = line?.[2];
      if (kind in KINDS) open = { name, from: root.reading.posture, t: root.t, regained: root.reading.regained ?? 0, goesOn: KINDS[kind] };
    }
  }
  return tries;
}

/**
 * **The ground tries of a bank's forks** (`fork-bank.mjs`'s `runs.jsonl`, a state's `line`), each
 * `{ name, from, seconds, end }` as `triesOf`'s: each fork of a way up taken and run to its end
 * (`rollout`'s `run`), begun lying as its run's start reads the body, ending as its end does. A way
 * up is committed, so its run is a try as the record counts one; a regain's or a brace's is not
 * read, its run not counting what it had held. One cut at the fork's cap or the bout's end is not
 * read.
 */
export const forkedTriesOf = (line) => line.forks.filter((fork) => fork.chose?.taken && fork.predicted?.kind === "way up" && fork.run?.to && fork.run.ended !== "cap" && fork.run.ended !== "verdict")
  .map((fork) => ({ name: fork.name, from: fork.run.from.posture, seconds: fork.run.seconds, end: fork.run.to.posture }));

/** What `tries` did, by weight (`weight`): their seconds at the mean and the share ending in each posture, the likeliest first. */
function summed(tries) {
  let whole = 0, seconds = 0;
  const ends = new Map();
  for (const one of tries) { whole += one.weight; seconds += one.weight * one.seconds; ends.set(one.end, (ends.get(one.end) ?? 0) + one.weight); }
  return { seconds: seconds / whole, ends: [...ends].sort((a, b) => b[1] - a[1]).map(([at, share]) => [at, share / whole]) };
}

/** `tries` by Option and the posture it was begun in, by that key. */
function cellsBy(tries) {
  const by = new Map();
  for (const one of tries) {
    const key = `${one.name}\u0000${one.from}`;
    if (!by.has(key)) by.set(key, []);
    by.get(key).push(one);
  }
  return by;
}

/** `tries` by Option and the posture it was begun in, the most tried first. */
const cells = (tries) => [...cellsBy(tries).values()].sort((a, b) => b.length - a.length);

/**
 * **The ground tries fitted** to `tries` (`{ name, from, seconds, end, held, weight }`), those held
 * out read against them (`say`): for each Option and posture with at least `LEAST` tries, their
 * `tries`, `seconds` and `ends` (`[posture, share]`); where the record has fewer, `forked`'s of it
 * (`forkedTriesOf`) where they are as many. Its `fitted` and `held` count the tries, and `forks` those
 * of them forked.
 */
export function fitTries(tries, say, forked = []) {
  const ways = {}, own = cellsBy(tries), forks = cellsBy(forked);
  let fitted = 0, held = 0, fromForks = 0;
  for (const key of [...new Set([...own.keys(), ...forks.keys()])].sort((a, b) => (own.get(b)?.length ?? 0) - (own.get(a)?.length ?? 0))) {
    const mine = own.get(key) ?? [], theirs = forks.get(key) ?? [], byForks = mine.length < LEAST && theirs.length >= LEAST;
    const cell = byForks ? theirs : mine, { name, from } = (cell[0] ?? theirs[0]), fit = cell.filter((one) => !one.held), out = cell.filter((one) => one.held);
    if (cell.length < LEAST || !fit.length) { say(`${name} from ${from}: ${mine.length} tries${theirs.length ? ` and ${theirs.length} forked` : ""}, too few`); continue; }
    const made = summed(fit);
    (ways[name] ??= {})[from] = { tries: fit.length, ...made };
    fitted += fit.length; held += out.length;
    if (byForks) fromForks += fit.length + out.length;
    say(`${name} from ${from}: ${fit.length} tries fitted, ${out.length} held out${byForks ? `, forked (the record's ${mine.length} too few)` : ""}; ${readOf(made, out)}`);
  }
  return { ways, fitted, held, forks: fromForks };
}

/** How `made` reads the held-out tries `out`: their seconds at the mean against its, and the share ending where it says they most end. */
function readOf(made, out) {
  const [at, share] = made.ends[0];
  const says = `${made.seconds.toFixed(2)} s, ${(share * 100).toFixed(0)} % ending ${at}`;
  if (!out.length) return `${says}; none held out`;
  const them = summed(out), theirs = them.ends.find(([end]) => end === at)?.[1] ?? 0;
  return `${says}; held out ${them.seconds.toFixed(2)} s, ${(theirs * 100).toFixed(0)} % ending ${at}`;
}

/**
 * **The ground tries in place**, `ways`, read on the held-out `tries` (`say`). It gives its `score`
 * (`scoreOf`): the log loss of where each try ended, by its cell's shares, against one share of
 * ends for every try, the held-out tries' own (a cell it holds none of read as that); and the
 * tries it read (`rows`).
 */
export function readTries(ways, tries, say) {
  const held = tries.filter((one) => one.held), pooled = new Map(summed(held.length ? held : [{ weight: 1, seconds: 0, end: null }]).ends);
  const lost = (shares, one) => -one.weight * Math.log(Math.max(shares.get(one.end) ?? 0, LEAST_SHARE));
  let model = 0, naive = 0;
  for (const cell of cells(held)) {
    const { name, from } = cell[0], made = ways[name]?.[from], shares = made ? new Map(made.ends) : pooled;
    for (const one of cell) { model += lost(shares, one); naive += lost(pooled, one); }
    say(`${name} from ${from}: ${made ? readOf(made, cell) : `not in the asset in place (${cell.length} held out)`}`);
  }
  return { score: scoreOf(model, naive), rows: held.length };
}

/** The least share a try's end is read at for its log loss (`readTries`), so an end a cell never saw costs, but not without bound. */
const LEAST_SHARE = 1e-3;
