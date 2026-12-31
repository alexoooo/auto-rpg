/**
 * **A skill read in fights as each change is made** (`fightReader`): the strongest fighter of its
 * task's panel against the panel's others (`fightMatchups`), their banks forked at `FIGHT_GATE`
 * states where the skill is on offer, the fight for `FIGHT_HORIZON` s by the Mind holding the skill
 * against by the Mind not holding it (`fight-reading.mjs`), read as one and against each opponent
 * (`combinedFights`), and how a change moved it from its baseline, state by state
 * (`pairedOver`): a change is judged on it first (`judge`), and a skill is tuned and installed
 * only once it shows the skill helps (`notWinning`).
 */
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { partLookup } from "../src/app/catalog.ts";
import { entrantOf, FIGHT_HORIZON, mindOf } from "../src/app/hub/facts.ts";
import { pool } from "../src/app/hub/ratings.ts";
import { withVariations } from "../src/core/bodies/spec/body.ts";
import { isOptionMind, optionsOf } from "../src/minds/option/assembly/config.ts";
import { argumentOf } from "../research/minds/entrants.mjs";
import { bankFor, gameChanged } from "../research/minds/record.mjs";
import { FIGHT_BOUTS, FIGHT_GATE, FIGHT_NUDGES } from "../research/skills/fight-gate.mjs";
import { addedRuns, landedText, runsText } from "../research/skills/fight-runs.mjs";
import { defaultLanes } from "../scripts/lanes.mjs";
import { fighterId } from "./fighter.mjs";
import { errorLine } from "./runs.mjs";

/**
 * The scripts a fight reading runs, the numbers it runs them at (`fight-gate.mjs`) and what picks its fighters (this file):
 * they are part of the code a measure reads (`repository`), so a reading at other numbers or of other fighters is another
 * measure and the code as it stands is read again.
 */
export const FIGHTS = ["hub/fights.mjs", "research/minds/bank.mjs", "research/minds/fork-bank.mjs",
  "research/skills/fight-reading.mjs", "research/skills/fight-runs.mjs", "research/skills/fight-gate.mjs"];

export { FIGHT_BOUTS, FIGHT_GATE, FIGHT_NUDGES };

const round4 = (x) => Math.round(x * 1e4) / 1e4;

/**
 * **A skill's fight readings against each opponent, as one** (`fight-reading.mjs`'s each, its
 * `opponent` named): their means and shares weighted by the states each read (one that read none,
 * the skill never on offer against it, weighs nothing), the gap's standard error of the weighted
 * mean (of those with one), each state's value and each first run's (`firstRunsOf`; over its own windows, and over those of the reading it was read beside, `besideRuns`) named by its opponent, and each opponent's own
 * states read, gap, error and why, so what a change does against one is not lost in the mean (the
 * head punch read ahead against three of a panel and behind against the fourth, and the sums could
 * not say what differed there); and why, their sums added (`whyOf`, `fight-reading.mjs`).
 */
export function combinedFights(all) {
  const reads = all.filter((r) => r.read > 0), n = reads.reduce((a, r) => a + r.read, 0), mean = (of) => reads.reduce((a, r) => a + r.read * of(r), 0) / n;
  if (!n) return { failed: `the skill was on offer at none of the states forked against ${all.filter((r) => !r.same).map((r) => r.opponent).join(", ")}` };
  const erred = reads.filter((r) => Number.isFinite(r.se)), counted = erred.reduce((a, r) => a + r.read, 0);
  return { game: reads[0].game, horizon: reads[0].horizon, read: n, value: round4(mean((r) => r.value)), without: round4(mean((r) => r.without)),
    gap: round4(mean((r) => r.gap)), se: round4(Math.sqrt(erred.reduce((a, r) => a + (r.read * r.se) ** 2, 0)) / counted), beats: round4(mean((r) => r.beats)),
    moved: round4(mean((r) => r.moved)), opponents: Object.fromEntries(all.map((r) => [r.opponent, r.read ? { read: r.read, gap: r.gap, se: r.se, bank: r.bank, why: r.why } : r.same ? { read: 0, same: r.same, bank: r.bank } : { read: 0, forked: r.forked, bank: r.bank }])),
    states: named(reads, "states"), firstRuns: named(reads, "firstRuns"), besideRuns: named(reads, "besideRuns"),
    why: addedWhy(all.map((r) => r.why).filter(Boolean)), ...(all.some((r) => r.optionless) ? { optionless: true } : {}) };
}

/** Each value readings keep by name under `key`, named by its reading's opponent too. */
const named = (reads, key) => Object.fromEntries(reads.flatMap((r) => Object.entries(r[key] ?? {}).map(([name, value]) => [`${r.opponent} ${name}`, value])));

/** Readings' `why`s as one: each sum added, place by place, and run by run (`addedRuns`). */
function addedWhy(whys) {
  const sum = (key) => round4(whys.reduce((a, w) => a + (w[key] ?? 0), 0));
  const places = (key) => { const at = {}; for (const w of whys) for (const [place, lives] of Object.entries(w[key] ?? {})) at[place] = (at[place] ?? [0, 0]).map((x, k) => round4(x + lives[k])); return at; };
  const ran = whys.some((w) => w.ran !== undefined) ? { ran: sum("ran") } : {}, runs = addedRuns(whys.map((w) => w.runs).filter(Boolean));
  return { forks: sum("forks"), began: sum("began"), ...ran, gapBegan: sum("gapBegan"), gapNot: sum("gapNot"), dealt: sum("dealt"), taken: sum("taken"), dealtAt: places("dealtAt"), takenAt: places("takenAt"), ...(runs ? { runs } : {}) };
}

const signed = (x, places = 3) => `${x >= 0 ? "+" : ""}${x.toFixed(places)}`;

/**
 * **Why, in words** (`addedWhy`): how often holding the skill took it up (and ran it itself: an
 * Option naming it is begun for a walk to its window too, and the head punch's 89% begun was 36%
 * thrown) and the gap where it did and
 * did not, the life dealt and taken more for holding it, the places struck whose life moved
 * most, each a pair of forks' mean, and what each run of the skill traded beside the runs it stands
 * in for (`runsText`); nothing where no pair kept its wounds.
 */
export function whyText(why) {
  if (!why?.forks) return "";
  const n = why.forks, began = why.began, not = n - began;
  const moved = (at) => Object.entries(at).map(([place, [held, without]]) => [place, (held - without) / n]).filter(([, d]) => Math.abs(d) >= 5e-4)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3).map(([place, d]) => `${place} ${signed(d)}`).join(", ") || "none";
  const runs = runsText(why.runs);
  return `why, over ${n} pairs of forks: it took the skill up in ${Math.round(began / n * 100)}% of them${why.ran === undefined ? "" : ` and ran it in ${Math.round(why.ran / n * 100)}%`}`
    + `${began ? `, the gap there ${signed(why.gapBegan / began)}` : ""}${not ? ` and ${signed(why.gapNot / not)} where it did not` : ""}; `
    + `holding it, it dealt ${signed(why.dealt / n)} and took ${signed(why.taken / n)}; dealt more to ${moved(why.dealtAt)}; took more to ${moved(why.takenAt)}${runs ? `; ${runs}` : ""}`;
}

/**
 * **A change's reading against its baseline's**, each a value by name (a fight state's, a drill
 * trial's), over the names both read: the mean change and its standard error, or null where they
 * share too few.
 */
export function pairedOver(before, after) {
  const diffs = Object.keys(before ?? {}).filter((file) => file in (after ?? {})).map((file) => after[file] - before[file]);
  if (diffs.length < 10) return null;
  const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length, spread = diffs.reduce((a, d) => a + (d - mean) ** 2, 0) / (diffs.length - 1);
  return { states: diffs.length, mean: round4(mean), se: round4(Math.sqrt(spread / diffs.length)) };
}

/**
 * **The moments of skill task `task`'s fights, played by themselves on the code as it stands**
 * (`fork-bank.mjs --moments`), its scripts run by `ranNode`: against each opponent the fight
 * reading `of` read it against (its baseline's), the forks that reading's Mind ran the skill in,
 * each no further than a span past that first run. Each fork's value there named as that
 * reading's are (`firstRuns`, `combinedFights`), how many forks were played (`asked`) and read
 * (`read`), and in how many the code came to that run by the reading's own picks (`same`: in the
 * others it ran the skill at another time, or not), and where the runs begun at the reading's
 * moment landed beside the reading's own (`landed`, `landedOf`); or why there is none. It plays a tree not committed: it
 * writes nothing into a bank. Given a file of `points` (`fork-bank.mjs --points`), each moment is
 * played with the skill's Option set by one of them, and which is named as its value is (`points`).
 * Each run's nearest pass to the foe's head is named so too (`passes`, `passesOf`).
 */
export const momentsReader = ({ facts, ranNode }) => async (task, of, points = null) => {
  const reads = [];
  for (const { opponent, given, keep } of fightMatchups(facts(), task)) {
    const was = of?.opponents?.[opponent];
    if (!was?.read) continue;
    const ran = await ranNode(["research/minds/fork-bank.mjs", ...given.map((one) => argumentOf(one)), "--skill", task.variation, ...keepFlag(keep), "--bank", was.bank, "--horizon", String(of.horizon), "--moments", of.game, ...(points ? ["--points", points] : [])]);
    if (ran.exit !== 0) return { failed: `its moments against ${opponent}: ${errorLine(ran)}` };
    reads.push({ opponent, ...JSON.parse(ran.out.trim().split("\n").at(-1)).moments });
  }
  if (!reads.length) return { failed: "its baseline read no fights to take moments of" };
  const sum = (key) => reads.reduce((a, r) => a + r[key], 0), landed = addedRuns(reads.map((r) => r.landed).filter(Boolean));
  return { asked: sum("asked"), read: sum("read"), same: sum("same"), ...(landed ? { landed } : {}), firstRuns: named(reads, "firstRuns"), passes: named(reads, "passes"), ...(points ? { points: named(reads, "points") } : {}) };
};

/** A probe's moments in words (`momentsReader`): how many were played and come to by its baseline's picks, and where its runs landed (`landedText`). */
export const inMoments = (m) => !m || m.failed ? "" : `; of its baseline's ${m.asked} moments, ${m.same} come to by its picks${landedText(m.landed) ? `; ${landedText(m.landed)}` : ""}${designText(m.design)}`;

/** A design's reading in words (`hub/design.mjs`): its mean over the baseline, and each setting's high over its low, the furthest past its error first. */
const designText = (design) => {
  if (!design?.worth) return "";
  const signed = (x) => `${x.value >= 0 ? "+" : ""}${x.value} ± ${x.se}`, by = design.dims.map(([path, low, high], j) => ({ path, low, high, ...design.worth[j] })).sort((a, b) => Math.abs(b.value / (b.se || 1)) - Math.abs(a.value / (a.se || 1)));
  return `; its design of ${design.dims.length} settings at ${design.n} moments${design.playings > 1 ? ` played over ${design.playings} playings` : ""}, its mean ${signed(design.mean)} over its baseline; each setting's high over its low: ${by.map((one) => `${one.path.split(".").at(-1)} ${one.low} to ${one.high} ${signed(one)}`).join(", ")}`;
};

/** A fight reading in words. */
export const inFights = (f) => !f ? "" : f.waits ? "; its fights wait on its motion" : f.failed ? `; in fights not read, ${f.failed}`
  : `; in fights, holding it, ${f.value} bar ahead after ${f.horizon} s against ${f.without} without (gap ${f.gap} ± ${f.se}, the fight changed at ${Math.round(f.moved * 100)}% of ${f.read} states, for the better at ${Math.round(f.beats * 100)}%`
    + (f.against ? `; ${f.against.mean >= 0 ? "+" : ""}${f.against.mean} ± ${f.against.se} against its baseline at ${f.against.states} of them` : "")
    + (f.opponents ? `; by opponent, ${Object.entries(f.opponents).map(([o, r]) => r.read ? `${o} ${r.gap >= 0 ? "+" : ""}${r.gap} ± ${r.se ?? "?"} at ${r.read}` : r.same ? `${o} the same fights as ${r.same}, read once` : `${o} on offer at none of ${r.forked}`).join(", ")}` : "")
    + (whyText(f.why) ? `; ${whyText(f.why)}` : "") + ")";

/**
 * Configuration `c` with the registered Options of `variation`'s skill, where its Mind lists its Options and none is of that skill:
 * a list written before the skill was registered leaves its fighter holding a skill it cannot choose.
 */
function choosing(c, variation) {
  const mind = mindOf(c), ofSkill = (option) => option.skill?.kind === variation.split("/")[0];
  if (!mind || !isOptionMind(mind) || !mind.options || mind.options.some(ofSkill)) return c;
  const registered = optionsOf({}, partLookup).filter(ofSkill);
  return registered.length ? { ...c, mind: { ...mind, options: [...mind.options, ...registered] } } : c;
}

/**
 * **The fighters skill task `task` is read on** (its `skill-task` fact): each fighter of its panel
 * on its body (`id`) as a pair, without the variation (`base`) and with it (`holder`). One that
 * holds it, as the body's own character may, is the holder as it is, and the base is it without the
 * variation, keeping the skill's others it holds (`keep`). One that does not is the base as it is,
 * and the holder is it given the variation in place of its own of the skill, as an
 * entrant's `+skill/variation` is (`withVariations`): balance takes the place of the balance it
 * holds, a strike of a skill it does not hold is added. The strongest first; and each pair's
 * `opponents`, the panel's other fighters; a pair with none to fight is left out. The opponent of
 * the task's bar (`Bar`) is fought and never read on, whatever its body: the bar is read on bouts
 * against it. Where the task says what its fighters hold (`SkillTask.loadout`), each pair holds that; and each pair's Mind can
 * choose the skill (`choosing`).
 */
export function subjectsOf(facts, task) {
  const { fighters } = pool(facts), { body, variation, panel, bar, loadout } = task;
  return panel.filter((id) => id !== bar?.against && fighters.get(id)?.body === body).map((id) => {
    const c = choosing({ ...fighters.get(id), ...(loadout ? { loadout } : {}) }, variation), without = c.skills.filter((name) => name !== variation), holds = without.length < c.skills.length;
    return { id, base: holds ? { ...c, skills: without } : c, holder: holds ? c : { ...c, skills: [...withVariations(c.skills, [variation])].sort() },
      keep: holds ? without.filter((name) => name.startsWith(`${variation.split("/")[0]}/`)) : [], opponents: panel.filter((o) => o !== id && fighters.has(o)) };
  }).filter((one) => one.opponents.length);
}

/**
 * **The matchups `task`'s variation is read in fights in**: the strongest fighter it is read on
 * (`subjectsOf`) against each of that fighter's opponents, each as the bank's scripts are given it
 * (`given`, `entrantOf`) and by its name there (`entrants`); one the bank cannot play is left out, and
 * none are read where that fighter is one. The fighter is the one without the variation, which its
 * forks add beside those they `keep`.
 */
export function fightMatchups(facts, task) {
  const [first] = subjectsOf(facts, task), { fighters } = pool(facts), subject = (c) => entrantOf(c, fighterId(c)), fighter = first && subject(first.base);
  return fighter ? first.opponents.flatMap((opponent) => {
    const foe = subject(fighters.get(opponent)), given = [fighter, foe];
    return foe ? [{ opponent, given, entrants: given.map((one) => one.id ?? one), keep: first.keep }] : [];
  }) : [];
}

/** How a fork is told the variations its fighter keeps beside the one added. */
const keepFlag = (keep) => keep.length ? ["--keep", keep.join()] : [];

/**
 * Whether a matchup's bank (`bank`: the newest, `bankFor`) holds its `FIGHT_BOUTS` bouts, each
 * from both sides: one with no bank does not, nor one whose banking was stopped, which holds the
 * bouts played by then (`bank.mjs` plays those it lacks).
 */
const banked = (entrants, bank) => {
  try {
    const bouts = new Set(readFileSync(join(bank(entrants), "bank.jsonl"), "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line).key));
    return bouts.size >= FIGHT_BOUTS * new Set(entrants).size;
  } catch { return false; }
};

/**
 * A fork's refusal of its bank's saves as the code now builds the game (`Duel.load`'s "built
 * otherwise" of a part's memory, the physics' "built otherwise" or "older format" of its world):
 * every save a bank holds was made so, and the matchups are banked again on the game in hand. Or its
 * finding them gone (`fork-bank.mjs`): a bank keeps its lines when a newer one takes its saves' room.
 */
const REFUSED_SAVE = /built otherwise|in an older format|saves are gone/;

/** The fights a matchup's bank holds: each state saved, by its bout, side, tick and what it is. Null where it has no bank. */
const fightsIn = (entrants, bank) => {
  try {
    return readFileSync(join(bank(entrants), "bank.jsonl"), "utf8").split("\n").filter(Boolean)
      .map((line) => { const { index, side, from, at } = JSON.parse(line); return `${index} ${side} ${from} ${at}`; }).sort().join("\n");
  } catch { return null; }
};

/**
 * **What skill task `task`'s variation does in fights as the code stands**, its scripts run by
 * `ranNode`: its matchups (`fightMatchups`) not banked yet (`banked`, their banks found by `bank`)
 * banked on `FIGHT_BOUTS` bouts, all at once, the machine's lanes (`defaultLanes`) shared among
 * them: one's bouts are fewer than the lanes, and one after another they left most idle. Then each
 * matchup's bank forked at its share of the `FIGHT_GATE` states, the variation added to its first
 * fighter, and read (`fight-reading.mjs`; its first runs over the windows of the reading on game
 * `beside`, its baseline's, where one is given); the readings as one (`combinedFights`), or why there
 * is none. Two opponents whose banks hold the same fights (`fightsIn`) are one, read once and the
 * other named the same as it (`same`): the head punch's panel held two Minds apart in a setting
 * neither reads on its body, and a quarter of every reading was one opponent's states counted
 * twice, its error said smaller than it was. A variation that makes no Option of the Mind (a
 * balance: `optionless`, `fork-bank.mjs`) is read at every state, and its reading says so. It is of committed code: a bank is of one commit and each fork names the game it was
 * forked on, so where a file of the game is changed and not committed (`changed`, `gameChanged`)
 * there is none, said at once and its scripts not run: a probe of such a tree found it out from
 * its bank's refusal, then from its forks'. Where a fork refuses its bank's saves (`REFUSED_SAVE`),
 * every matchup is banked again on the game in hand and the reading made again, once: a driver that
 * reshaped every body's memory left each task's fights unread until its banks were made again.
 */
export const fightReader = ({ facts, ranNode, bank = bankFor, changed = gameChanged }) => {
  /** Matchups `toBank` banked on `FIGHT_BOUTS` bouts, all at once on the machine's lanes, or why one was not. */
  const bankAll = async (toBank) => {
    const lanes = Math.max(1, Math.floor(defaultLanes() / toBank.length));
    const banks = await Promise.all(toBank.map(({ given }) => ranNode(["research/minds/bank.mjs", ...given.map((one) => argumentOf(one)), "--every", "10", "--bouts", String(FIGHT_BOUTS), "--workers", String(lanes)])));
    const unbanked = banks.findIndex((ran) => ran.exit !== 0);
    return unbanked < 0 ? null : `its bank against ${toBank[unbanked].opponent}: ${errorLine(banks[unbanked])}`;
  };
  const reading = async (task, beside, rebanked) => {
    const told = new Map();
    const matchups = fightMatchups(facts(), task), reads = [], { variation } = task;
    if (!matchups.length) return { failed: "its panel's strongest fighter, or every opponent of it, is none the bank can play" };
    const dirty = changed().map((line) => line.slice(3));
    if (dirty.length) return { failed: `a fight reading is of committed code, each fork naming the game it was forked on: ${dirty.join(", ")} changed and not committed. Commit it and report it to read it in fights` };
    const toBank = matchups.filter(({ entrants }) => !banked(entrants, bank)), unbanked = toBank.length ? await bankAll(toBank) : null;
    if (unbanked) return { failed: unbanked };
    // Each opponent whose fights an earlier one's bank holds is that one.
    const distinct = matchups.filter(({ opponent, entrants }) => {
      const held = fightsIn(entrants, bank), first = held === null ? undefined : told.get(held);
      if (first === undefined) return held === null || told.set(held, opponent);
      reads.push({ opponent, read: 0, same: first, bank: basename(bank(entrants)) });
      return false;
    });
    // The states still to read, each matchup its share of what those before it did not.
    let gate = FIGHT_GATE;
    for (const [k, { opponent, given, keep }] of distinct.entries()) {
      const total = Math.ceil(gate / (distinct.length - k)), names = given.map((one) => argumentOf(one));
      const ran = await ranNode(["research/minds/fork-bank.mjs", ...names, "--skill", variation, ...keepFlag(keep), "--total", String(total),
        "--nudges", String(FIGHT_NUDGES), "--horizon", String(FIGHT_HORIZON)]);
      if (ran.exit !== 0 && !rebanked && REFUSED_SAVE.test(ran.err)) {
        const again = await bankAll(matchups);
        return again ? { failed: `banked again, its saves refused by the game in hand: ${again}` } : reading(task, beside, true);
      }
      if (ran.exit !== 0) return { failed: `its forks against ${opponent}: ${errorLine(ran)}` };
      const { forked } = JSON.parse(ran.out.trim().split("\n").at(-1));
      gate = Math.max(0, gate - forked.total);
      const read = await ranNode(["research/skills/fight-reading.mjs", ...names, "--skill", variation, "--horizon", String(FIGHT_HORIZON), ...(beside ? ["--beside", beside] : [])]);
      if (read.exit !== 0) return { failed: `its reading against ${opponent}: ${errorLine(read)}` };
      reads.push({ opponent, ...JSON.parse(read.out.trim().split("\n").at(-1)).fights, ...(forked.optionless ? { optionless: true } : {}) });
    }
    return combinedFights(reads);
  };
  return (task, beside = null) => reading(task, beside, false);
};
