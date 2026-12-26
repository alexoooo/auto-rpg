/**
 * **Many changes read from one set of starts** (`POST /tasks/rootbound`'s `changes`): each start is
 * played with some of them on, laid out so that every change is on in half the starts and is read
 * from all of them, those with it against those without.
 *
 * Each is read averaged over the others being on or off, so one that helps only beside another shows
 * weakly: those that win are played together once, against today's.
 */
import { FAKES } from "./fakes.mjs";

/** A change is a name and what it sets of these, each merged into the one the request gives whole. */
const PARTS = ["mind", "skills", "party", "fakes"];
const isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const skillOf = (choice) => choice.split("/")[0];

/** `base` with `change` over it: a record setting by setting, anything else whole. */
const over = (base, change) => !isRecord(base) || !isRecord(change) ? change
  : { ...base, ...Object.fromEntries(Object.entries(change).map(([key, value]) => [key, over(base[key], value)])) };

/** The fighter `{ mind, skills, party }` with each of `changes` made: a skill named has the change's variations in place of its own. */
export const changed = (fighter, changes) => changes.reduce((made, change) => Object.fromEntries(PARTS.map((part) => {
  const own = made[part], set = change[part];
  if (set === undefined) return [part, own];
  if (part === "fakes") return [part, [...own ?? [], ...set]];
  if (part !== "skills") return [part, over(own, set)];
  const skills = new Set(set.map(skillOf));
  return [part, [...own.filter((choice) => !skills.has(skillOf(choice))), ...set]];
})), fighter);

/** A fighter as text, alike for any order of his skills. */
const told = ({ mind, skills, party, fakes }) => JSON.stringify([mind, skills && [...skills].sort(), party, fakes]);

/** Each setting `change` makes, as its path. */
const settingsOf = (change) => PARTS.flatMap((part) => {
  const leaves = (value, path) => isRecord(value) ? Object.entries(value).flatMap(([key, one]) => leaves(one, `${path}.${key}`)) : [path];
  return change[part] === undefined ? [] : part === "fakes" ? change.fakes : part === "skills" ? [...new Set(change.skills.map(skillOf))].map((skill) => `skills.${skill}`) : leaves(change[part], part);
});

/** The number of `mask`'s bits that are set, odd or not. */
const odd = (mask) => { let bits = 0; for (let rest = mask; rest; rest &= rest - 1) bits ^= 1; return bits === 1; };

/** How many starts hold `count` changes balanced once: the least power of two with a mask of odd bits for each (`onAt`). */
export const blockOf = (count) => { let size = 2; while (size / 2 < count) size *= 2; return size; };

/**
 * **Which of `count` changes are on at `place` in a set**: a change is on where its mask, a number with an odd
 * count of bits, shares an odd count of them with the place. Over a block every change is on in half the starts, every
 * two are on together in a quarter, and no change is on just where some two others are alike.
 */
export function onAt(count, place) {
  const masks = Array.from({ length: blockOf(count) }, (_, mask) => mask).filter(odd).slice(0, count);
  return masks.map((mask) => odd(mask & place));
}

/** The fighters a set of `changes` to `fighter` plays, one a place of its block: the names on, and the fighter with them. */
export const mixes = (fighter, changes) => Array.from({ length: blockOf(changes.length) }, (_, place) => {
  const on = onAt(changes.length, place), made = changes.filter((_, k) => on[k]);
  return { on: made.map(({ name }) => name), ...changed(fighter, made) };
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
