/**
 * **Many changes read from one set of starts** (`POST /tasks/rootbound`'s `changes`): each start is
 * played with some of them on, laid out so that every change is on in half the starts and is read
 * from all of them, those with it against those without.
 *
 * Each is read averaged over the others being on or off, so one that helps only beside another shows
 * weakly: those that win are played together once, against today's.
 */
import { blockOf, changed, isRecord, mixes, PARTS, skillOf } from "./crypt-play.mjs";
import { FAKES } from "./fakes.mjs";

/** A fighter as text, alike for any order of his skills. */
const told = ({ mind, skills, party, fakes }) => JSON.stringify([mind, skills && [...skills].sort(), party, fakes]);

/** Each setting `change` makes, as its path. */
const settingsOf = (change) => PARTS.flatMap((part) => {
  const leaves = (value, path) => isRecord(value) ? Object.entries(value).flatMap(([key, one]) => leaves(one, `${path}.${key}`)) : [path];
  return change[part] === undefined ? [] : part === "fakes" ? change.fakes : part === "skills" ? [...new Set(change.skills.map(skillOf))].map((skill) => `skills.${skill}`) : leaves(change[part], part);
});

/** Why `changes` to `fighter` cannot be read from `starts` starts, or null: `refused` says what is wrong with a fighter. */
export function mixFault(fighter, changes, starts, refused) {
  if (!Array.isArray(changes) || !changes.length) return "a list of changes, each { name, mind?, skills?, party? }";
  for (const change of changes) {
    if (!isRecord(change) || typeof change.name !== "string" || !change.name) return "each change has a name";
    const { name, ...set } = change;
    const strange = Object.keys(set).filter((part) => !PARTS.includes(part) || (part === "fakes" ? !Array.isArray(set.fakes) || set.fakes.some((one) => !FAKES.includes(one)) : part === "skills" ? !Array.isArray(set[part]) || set[part].some((choice) => typeof choice !== "string") : !isRecord(set[part])));
    if (strange.length) return `${name}: ${strange.join(", ")} is not part of a mind or a party, nor a list of skills`;
    const missing = Object.keys(set).filter((part) => part !== "fakes" && !fighter[part]);
    if (missing.length) return `${name}: it sets part of ${missing.join(", ")}, which the request does not give`;
    if (told(changed(fighter, [change])) === told(fighter)) return `${name}: he is that already`;
  }
  if (new Set(changes.map(({ name }) => name)).size < changes.length) return "two changes of one name";
  for (const [k, one] of changes.entries()) for (const two of changes.slice(k + 1)) {
    const both = settingsOf(one).find((a) => settingsOf(two).some((b) => `${a}.`.startsWith(`${b}.`) || `${b}.`.startsWith(`${a}.`)));
    if (both) return `${one.name} and ${two.name} both set ${both}`;
  }
  const block = blockOf(changes.length);
  if (starts % block) return `${changes.length} changes are balanced over ${block} starts, so a set is a multiple of that, not ${starts}`;
  for (const { on, ...made } of mixes(fighter, changes)) {
    const why = refused(made);
    if (why) return `${on.join(" and ") || "none on"}: ${why}`;
  }
  return null;
}

/**
 * **Each change of `names` read from `rows`**, `{ on, ...measures }` a start: by measure, its mean with the change and
 * without, and the difference with its 95 in 100 interval, over the spread the changes together leave unexplained; and each measure's mean over all.
 */
export function readMixed(names, rows) {
  const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length, round = (value) => +value.toFixed(4);
  const measures = Object.keys(rows[0]).filter((key) => key !== "on");
  const read = Object.fromEntries(measures.map((measure) => {
    const all = mean(rows.map((row) => row[measure]));
    const sides = names.map((name) => [true, false].map((on) => mean(rows.filter((row) => row.on.includes(name) === on).map((row) => row[measure]))));
    const left = rows.map((row) => row[measure] - all - names.reduce((sum, name, k) => sum + (sides[k][0] - sides[k][1]) * (row.on.includes(name) ? .5 : -.5), 0));
    const wide = 1.96 * 2 * Math.sqrt(left.reduce((sum, one) => sum + one * one, 0) / (rows.length - 1 - names.length) / rows.length);
    return [measure, sides.map(([on, off]) => ({ on: round(on), off: round(off), by: round(on - off), from: round(on - off - wide), to: round(on - off + wide) }))];
  }));
  return { starts: rows.length, all: Object.fromEntries(measures.map((measure) => [measure, round(mean(rows.map((row) => row[measure])))])), changes: names.map((name, k) => ({ name, ...Object.fromEntries(measures.map((measure) => [measure, read[measure][k]])) })) };
}

/**
 * **Two sets read start by start** (`set` and `beside`, each its starts, `startsIn`), as a set on one code is read beside one on another:
 * for each two mixes of changes on that met at some of the same starts, how many (`starts`), and by measure the first's mean, the
 * second's, and the first less the second with its 95 in 100 interval.
 */
export function readBeside(set, beside) {
  const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length, round = (value) => +value.toFixed(4), pairs = new Map();
  const others = Map.groupBy(beside, ({ start }) => start);
  for (const one of set) for (const two of others.get(one.start) ?? []) {
    const key = JSON.stringify([one.on, two.on]);
    pairs.set(key, [...pairs.get(key) ?? [], [one.figures, two.figures]]);
  }
  return [...pairs].filter(([, met]) => met.length > 1).map(([key, met]) => {
    const [on, against] = JSON.parse(key), read = Object.keys(met[0][0]).filter((measure) => measure in met[0][1]).map((measure) => {
      const [mine, theirs] = [0, 1].map((k) => mean(met.map((pair) => pair[k][measure]))), by = mine - theirs;
      const wide = 1.96 * Math.sqrt(met.reduce((sum, [a, b]) => sum + (a[measure] - b[measure] - by) ** 2, 0) / (met.length - 1) / met.length);
      return [measure, { set: round(mine), beside: round(theirs), by: round(by), from: round(by - wide), to: round(by + wide) }];
    });
    return { on, against, starts: met.length, ...Object.fromEntries(read) };
  });
}

/** The measures a change to the game must not be surely worse in, each by the way it is worse: 1 where more is worse. */
const WORSE = { won: -1, seconds: 1, falls: 1 };

/** Whether `{ from, to }`, an interval, lies whole on the side of none that `way` (1, more; -1, less) says. */
const surely = ({ from, to }, way) => Math.min(way * from, way * to) > 0;

/** What `read` (`readMixed`'s) says the change `name` is worth: `gain`, 1 where it surely wins more, or clears sooner and does not surely win less, -1 where it surely wins less, else 0; and as `said`. */
export function gainMixed(read, name) {
  const { won, seconds } = read.changes.find((one) => one.name === name), told = ({ by, from, to }) => `${by > 0 ? "+" : ""}${by} (${from} to ${to})`;
  return { gain: surely(won, -1) ? -1 : surely(won, 1) || surely(seconds, -1) ? 1 : 0, said: `in the Crypt, wins ${told(won)} and seconds to clear ${told(seconds)} over ${read.starts} starts` };
}

/** The measures of `WORSE` that some change of `read` (`readMixed`'s) is surely worse in, each as said: its whole interval on the worse side of none. */
export const worseMixed = (read) => read.changes.flatMap(({ name, ...measures }) => Object.entries(WORSE)
  .filter(([measure, worse]) => surely(measures[measure], worse))
  .map(([measure]) => `${name}'s ${measure} by ${measures[measure].by} (${measures[measure].from} to ${measures[measure].to})`));
