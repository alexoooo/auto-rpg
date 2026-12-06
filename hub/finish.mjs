/**
 * **A skill task's finish** (`finish`, the install run `rate`): whether the skill fights better.
 * Each fighter the task is read on (`subjectsOf`: its panel's fighters of its body, the strongest
 * rated as it opened) is played holding its variation against the panel's others (`fight`), one
 * at a time; then the same fighter without it (its base) is played against the same opponents, on
 * the same game, but those the task's last fight reading found the skill never on offer against (a
 * body lying limp, which a head punch has nothing to do with). A fighter that reading found to play
 * the same fights as another of the panel (`same`) is not played holding it either: a bout is fixed
 * by its recipe, so its pairs would be the other's again, the one difference counted twice and the
 * error read too small. A bout is fixed by its recipe, so
 * each of the holder's bouts is set beside its base's at the same opponent, gap and side
 * (`paired`), each pair's difference a win one, a draw a half. It is met where the holders score
 * better than their bases over all their pairs by more than twice the standard error of the mean
 * difference (`pooled`): a bout's outcome is chaotic (42 of the head punch's 66 flipped between
 * holder and base), a pair's difference ±0.77, so one fighter's 66 pairs see no gain under 0.19 a
 * bout where a panel's 500 see 0.07, and its fighters are asked one question, not five with five
 * chances to pass by luck. Each fighter's pairs and compute are read beside it, and the record,
 * the highest rating: a holder has none until the task closes done (`developing`). Asked for
 * its `best`, only the first of them is played: the one the skill is read in fights from
 * (`fightMatchups`). Asked whether it is `notWorse`, it is met unless the holders score worse by
 * more than twice its error: a check that what its fights read holds in bouts, which a bout's
 * chaos lets say no more.
 *
 * Where the task was opened with a bar (`Bar`, the owner's words: its fighters holding the skill
 * beat a fighter within so many seconds in so many of their bouts), the bar is read on the same
 * bouts (`barOf`): its opponent is on the task's panel, so the finish plays it as it plays the
 * others. The finish is met only where the bar is too; a trial reads it and is not held to it,
 * its question being whether the skill is worth tuning.
 */
import { computeOf, ratingsOf } from "../src/app/hub-record.ts";
import { fighterId } from "./fighter.mjs";
import { subjectsOf } from "./fights.mjs";

/**
 * A holder's bouts (`mine`) and its base's (`theirs`) against `opponents`, each of the holder's set
 * beside its base's at the same opponent, gap and side: the bouts paired, their tallies
 * (`[won, drawn, lost]`, `with` and `without`), and the mean difference a bout (a win one, a
 * draw a half) and its standard error.
 */
export function paired(mine = [], theirs = [], opponents = []) {
  const pairs = pairsOf(mine, theirs, opponents), tally = (list) => ["won", "drawn", "lost"].map((o) => list.filter((b) => b.outcome === o).length);
  return { opponents, with: tally(pairs.map((p) => p[0])), without: tally(pairs.map((p) => p[1])), ...meanOf(differences(pairs)) };
}

/** Each of the holder's bouts (`mine`) against `opponents` beside its base's (`theirs`) at the same opponent, gap and side. */
function pairsOf(mine = [], theirs = [], opponents = []) {
  const at = (b) => `${b.opponent} ${b.gap} ${b.left}`, base = new Map(theirs.map((b) => [at(b), b]));
  return mine.filter((b) => opponents.includes(b.opponent) && base.has(at(b))).map((b) => [b, base.get(at(b))]);
}

/** Each pair's difference: a win one, a draw a half. */
const SCORE = { won: 1, drawn: 0.5, lost: 0 }, differences = (pairs) => pairs.map(([m, b]) => SCORE[m.outcome] - SCORE[b.outcome]);

/** Differences `d`' count (`bouts`), mean and its standard error (null for fewer than two), to three places. */
function meanOf(d) {
  const n = d.length, mean = n ? d.reduce((a, x) => a + x, 0) / n : 0, round = (x) => Math.round(x * 1000) / 1000;
  const se = n > 1 ? Math.sqrt(d.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1) / n) : null;
  return { bouts: n, mean: round(mean), se: se === null ? null : round(se) };
}

/**
 * **A task's bar read on a finish's bouts** (`BarReading`): of the bouts its fighters holding the
 * skill played against the bar's opponent (`held`), those won within its seconds, their bases'
 * (`based`) beside them, and whether the holders' share meets it; with no bout against it, not met.
 */
export function barOf(bar, held, based) {
  const against = (bouts) => bouts.filter((b) => b.opponent === bar.against), beat = (bouts) => bouts.filter((b) => b.outcome === "won" && b.time <= bar.within).length;
  const mine = against(held), theirs = against(based), won = beat(mine);
  return { ...bar, bouts: mine.length, won, baseBouts: theirs.length, baseWon: beat(theirs), met: mine.length > 0 && won / mine.length >= bar.share };
}

/** A bar's reading in words. */
const barLine = (b) => `its bar, ${b.against} beaten within ${b.within} s in ${Math.round(b.share * 100)}% of its bouts against it: ${b.met ? "met" : "not met"}, `
  + `${b.won} of ${b.bouts}${b.bouts ? ` (${Math.floor(b.won * 1000 / b.bouts) / 10}%)` : ""} holding the skill, ${b.baseWon} of ${b.baseBouts} without`;

/** Each opponent of a task's last fight reading, by id. */
const lastRead = (taskFacts) => Object.entries(taskFacts.findLast((f) => f.type === "measured" && f.fights?.opponents)?.fights.opponents ?? {});

/** The opponents a task's skill is not read against: those its last fight reading found it never on offer against, or the same fights as another (`same`). */
const neverOnOffer = (taskFacts) => new Set(lastRead(taskFacts).filter(([, r]) => r.read === 0).map(([o]) => o));

/** The fighters of a task's panel that play the same fights as another of it, each with that other (`same`, its last fight reading's). */
const twins = (taskFacts) => new Map(lastRead(taskFacts).filter(([, r]) => r.same).map(([o, r]) => [o, r.same]));

/** A fighter of the finish in a line. */
const line = (one, variation) => `${one.fighter} (${one.from} with ${variation}): ${one.same ? `not played, the same fights as ${one.same}` : one.failed ? `failed, ${one.failed}`
  : `${one.against.with.join("-")} against its base's ${one.against.without.join("-")} in the same ${one.against.bouts} bouts, ${one.against.mean >= 0 ? "+" : ""}${one.against.mean} ± ${one.against.se} a bout, `
    + `at ${one.against.opponents.join(", ") || "no opponent"}${one.against.unmet.length ? ` (${one.against.unmet.join(", ")} left out, never on offer or the same fights as another)` : ""}; compute ${one.compute?.toFixed(2) ?? "not read"}`}`;

/**
 * Task `s`'s finish on the record `facts`, its fighters played by `fight` on `commit`, asked as
 * `by`: the reading (`rated`: met, the record, each fighter's compute and bouts against its base's)
 * and what it says.
 */
export async function finish({ s, facts, fight, commit, by, best: onlyBest = false, notWorse = false }) {
  const { variation, bar } = s.task, unmet = neverOnOffer(s.facts), twin = twins(s.facts), played = [], all = [], held = [], bases = [];
  for (const { base, holder, opponents: panel } of subjectsOf(facts(), s.task).slice(0, onlyBest ? 1 : undefined)) {
    const from = fighterId(base);
    if (twin.has(from)) { played.push({ from, fighter: fighterId(holder), same: twin.get(from) }); continue; }
    const tried = await fight({ configuration: holder, by, commit, opponents: panel });
    if (!tried.games) {
      played.push({ from, fighter: tried.fighter, failed: tried.refused ?? tried.failed ?? "no games" });
      continue;
    }
    const opponents = Object.keys(tried.games).filter((o) => !unmet.has(o));
    const based = opponents.length ? await fight({ configuration: base, by: `${by}, its base`, commit, opponents }) : {};
    played.push({ from, fighter: tried.fighter, against: { ...paired(tried.bouts, based.bouts, opponents), unmet: Object.keys(tried.games).filter((o) => unmet.has(o)) } });
    all.push(...differences(pairsOf(tried.bouts, based.bouts, opponents)));
    held.push(...tried.bouts);
    bases.push(...based.bouts ?? []);
  }
  const computes = computeOf(facts()), [best, rating] = [...ratingsOf(facts())].sort((a, b) => b[1] - a[1])[0] ?? [null, null];
  const fighters = played.map((one) => ({ ...one, compute: computes.get(one.fighter) ?? null }));
  const pooled = meanOf(all), better = pooled.se !== null && (notWorse ? pooled.mean >= -2 * pooled.se : pooled.mean > 2 * pooled.se);
  // A run asked only that the skill be no worse (`notWorse`, a trial) reads the bar and is not held to it: the bar asks more than that.
  const barred = bar ? barOf(bar, held, bases) : null, met = better && (notWorse || !barred || barred.met);
  const said = [`${met ? "met" : "not met"}: ${pooled.mean >= 0 ? "+" : ""}${pooled.mean} ± ${pooled.se} a bout over ${pooled.bouts} pairs of ${played.filter((one) => one.against).length} fighters, `
    + `met ${notWorse ? "unless worse" : "where better"} by more than twice its error${barred ? `; ${barLine(barred)}${notWorse ? " (read here, asked of its finish)" : ""}` : ""}; the record ${best} at ${rating}`,
    ...fighters.map((one) => line(one, variation))].join("\n");
  return { rated: { met, ...(barred ? { bar: barred } : {}), pooled, record: { fighter: best, rating }, fighters }, said };
}
