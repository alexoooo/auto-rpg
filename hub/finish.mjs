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
 * its question being whether the skill is worth tuning. The same holds for a task's limit on
 * falls with nothing touching (`maxUntouched`), read over all its holders' bouts.
 *
 * **A skill task's mirror** (`mirror`, the run `mirror`), the reading in whole bouts before its
 * trial: its strongest fighter holding the skill against itself without it, the two in one bout,
 * from both sides at as many gaps as asked, spread over the league's. A bout's score (a win one, a
 * draw a half) is read against a half, ±0.5 a bout where a pair of a finish's is ±0.77 and costs
 * two bouts: at the trial's 220 bouts it sees a gain of 0.07 a bout where the trial sees 0.15, and
 * at more bouts less (`MIRROR_BOUTS`, or the count asked). The league's own bouts say a bout's
 * outcome is its own: the two sides of one gap agree no more than chance (r 0.03 over 1144
 * pairs), nor do gaps 0.2 m apart (0.09 over 2080, what one matchup's lean alone gives). It is met
 * unless the holder scores under a half by more than twice its error. It reads the skill against
 * its own fighter, which the finish does not: a reading in that fighter's mirror alone once said
 * +0.026 ± 0.008 before a finish of +0 ± 0.095, so it is a cheaper reading held to the trial and
 * the finish, not in their place. Its bouts are its fact's and no fighter's of the record.
 */
import { computeOf, ratingsOf } from "../src/app/hub/ratings.ts";
import { fighterId } from "./fighter.mjs";
import { subjectsOf } from "./fights.mjs";
import { carriageOf, lapsesRead } from "./lapses.mjs";

/** How many bouts a mirror plays where no count is asked: the trial's, half from each side. */
export const MIRROR_BOUTS = 220;

/** Why a mirror is not played at `bouts`, or null: an even count, a bout from each side at each gap, of enough to read an error from. */
export const mirrorRefusal = (bouts) => bouts === undefined || (Number.isInteger(bouts) && bouts % 2 === 0 && bouts >= 20) ? null : "bouts: an even count of 20 or more, or none for its " + MIRROR_BOUTS;

/**
 * Task `s`'s mirror on the record `facts`: its strongest fighter holding its variation played
 * by `spar` against itself without it over `bouts` bouts, set beside its mirror `before` on
 * another code (that reading's `code` and `pooled`) where there is one: the reading (`rated`:
 * met, each bout's score less a half as `pooled`), what it says, and each bout it played (`played`).
 * A draw is a half, so it moves the score nowhere and still counts as a bout.
 */
export async function mirror({ s, facts, spar, bouts = MIRROR_BOUTS, before = null }) {
  const [{ base, holder }] = subjectsOf(facts(), s.task), from = fighterId(base), fighter = fighterId(holder), signed = (x) => `${x >= 0 ? "+" : ""}${x}`;
  const tried = await spar(holder, { id: from, configuration: base }, bouts / 2), played = tried.bouts ?? [];
  const pooled = meanOf(played.map((b) => SCORE[b.outcome] - 0.5)), tally = ["won", "drawn", "lost"].map((o) => played.filter((b) => b.outcome === o).length);
  const cost = s.task.trade ?? 0, met = pooled.se !== null && pooled.mean >= -cost - 2 * pooled.se, [best, rating] = [...ratingsOf(facts())].sort((a, b) => b[1] - a[1])[0] ?? [null, null];
  const since = before && pooled.se !== null ? { code: before.code, mean: Math.round((pooled.mean - before.mean) * 1000) / 1000, se: Math.round(Math.hypot(pooled.se, before.se) * 1000) / 1000 } : null;
  const carriage = carried(played, played);
  const said = played.length ? `${met ? "met" : "not met"}: ${signed(pooled.mean)} ± ${pooled.se} a bout over a half, ${fighter} against itself without ${s.task.variation} (${from}) in ${pooled.bouts} bouts, ${tally.join("-")}, `
    + `met unless under a half${cost ? ` less its trade's ${cost}` : ""} by more than twice its error${since ? `; ${signed(since.mean)} ± ${since.se} on its mirror on ${since.code}, ${signed(before.mean)} ± ${before.se} over ${before.bouts}` : ""}${carriage ? `\n${carriage.said}` : ""}`
    : `not met: its mirror was not played, ${tried.refused ?? tried.failed ?? "no bouts"}`;
  return { rated: { met, mirror: { fighter, from, tally, ...(since ? { since } : {}) }, pooled, ...(carriage ? { carriage } : {}), record: { fighter: best, rating }, fighters: [] }, said, played };
}

/**
 * **How the holders and their bases carried themselves** in a run's bouts (`carriageOf`): the
 * holders' over `held` (each bout's first lapses theirs), the bases' over `based`, the bases' own
 * where a bout sets them against the holder (a mirror: `based` the same bouts, its second
 * lapses); none where no bout kept them.
 */
function carried(held, based) {
  const mine = lapsesRead(held), theirs = lapsesRead(based);
  if (!mine.bouts || !theirs.bouts) return null;
  const holder = carriageOf(mine.mine), base = carriageOf(held === based ? theirs.theirs : theirs.mine);
  return { holder, base, said: `holding it: ${holder.said}; without it: ${base.said}, a bout over ${mine.bouts} bouts` };
}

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

/**
 * **A finish read under a task's trade** (`Trade`: `cost` a bout the owner allows for how it
 * moves): whether its holders scored no worse than `cost` under their bases by more than twice its
 * error (`fights`); whether they fell with nothing touching and stubbed less than their bases, each
 * by more than twice the error of the difference (`carried`, from `carriage`); whether a look of the
 * code says it looks like the motion (`looks`); and that in words.
 */
function tradeOf(cost, pooled, carriage, looks) {
  const fights = pooled.se !== null && pooled.mean >= -cost - 2 * pooled.se;
  const less = (name) => { const h = carriage?.holder[name], b = carriage?.base[name]; return !!h && !!b && h.se !== null && b.se !== null && b.mean - h.mean > 2 * Math.hypot(h.se, b.se); };
  const carried = less("untouched") && less("stubs");
  return { fights, carried, looks, said: `its trade: ${fights ? "no worse" : "worse"} than its ${cost} a bout; falls with nothing touching and stubs ${carried ? "fewer" : "not fewer"} than without it, past twice their error; its look ${looks ? "says" : "does not say"} it looks like the motion` };
}

/** Each pair's difference: a win one, a draw a half. */
export const SCORE = { won: 1, drawn: 0.5, lost: 0 };
const differences = (pairs) => pairs.map(([m, b]) => SCORE[m.outcome] - SCORE[b.outcome]);

/** Differences `d`' count (`bouts`), mean and its standard error (null for fewer than two). */
export function pairedMean(d) {
  const n = d.length, mean = n ? d.reduce((a, x) => a + x, 0) / n : 0;
  const se = n > 1 ? Math.sqrt(d.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1) / n) : null;
  return { bouts: n, mean, se };
}

function meanOf(d) {
  const { bouts, mean, se } = pairedMean(d), round = (x) => Math.round(x * 1000) / 1000;
  return { bouts, mean: round(mean), se: se === null ? null : round(se) };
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

/** Use the falls themselves because the carriage report rounds the mean to three places. */
export function untouchedOf(maximum, held) {
  const counts = held.flatMap(b => b.lapses ? [b.lapses[0].falls.filter(([, touched]) => !touched).length] : []);
  const falls = counts.reduce((sum, n) => sum + n, 0), bouts = held.length;
  const mean = bouts && counts.length === bouts ? falls / bouts : null;
  return { maximum, bouts, read: counts.length, falls, repeated: counts.filter(n => n > 1).length, mean, met: mean !== null && mean <= maximum };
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
 * and what it says. At a larger number of gaps (`starts`), keep the bouts in the run log
 * and require both sides of every gap against each eligible opponent on the panel.
 */
export async function finish({ s, facts, fight, commit, by, starts, best: onlyBest = false, notWorse = false, looks = false }) {
  const grid = [];
  const { variation, bar } = s.task, unmet = neverOnOffer(s.facts), twin = twins(s.facts), played = [], all = [], held = [], bases = [];
  for (const { base, holder, opponents: panel } of subjectsOf(facts(), s.task).slice(0, onlyBest ? 1 : undefined)) {
    const from = fighterId(base);
    if (twin.has(from)) { played.push({ from, fighter: fighterId(holder), same: twin.get(from) }); continue; }
    const tried = await fight({ configuration: holder, by, commit, opponents: panel, starts });
    if (!tried.games) {
      played.push({ from, fighter: tried.fighter, failed: tried.refused ?? tried.failed ?? "no games" });
      continue;
    }
    const opponents = (starts ? panel : Object.keys(tried.games)).filter((o) => !unmet.has(o));
    const based = opponents.length ? await fight({ configuration: base, by: `${by}, its base`, commit, opponents, starts }) : {};
    if (starts) grid.push({ fighter: tried.fighter, from, with: tried.bouts, without: based.bouts });
    played.push({ from, fighter: tried.fighter, against: { ...paired(tried.bouts, based.bouts, opponents), unmet: Object.keys(tried.games).filter((o) => unmet.has(o)) } });
    all.push(...differences(pairsOf(tried.bouts, based.bouts, opponents)));
    held.push(...tried.bouts);
    bases.push(...based.bouts ?? []);
  }
  const computes = computeOf(facts()), [best, rating] = [...ratingsOf(facts())].sort((a, b) => b[1] - a[1])[0] ?? [null, null];
  const fighters = played.map((one) => ({ ...one, compute: computes.get(one.fighter) ?? null }));
  const pooled = meanOf(all), cost = s.task.trade, carriage = carried(held, bases);
  // With a trade (`Trade`), no worse than its cost by more than twice its error, and its finish only where it carries itself better and looks like the motion.
  const traded = cost !== undefined ? tradeOf(cost, pooled, carriage, looks) : null;
  const better = pooled.se !== null && (traded ? traded.fights && (notWorse || traded.carried && looks) : notWorse ? pooled.mean >= -2 * pooled.se : pooled.mean > 2 * pooled.se);
  // A run asked only that the skill be no worse (`notWorse`, a trial) reads the bar and is not held to it: the bar asks more than that.
  const complete = !starts || played.every((one) => one.same || (one.against && one.against.bouts === 2 * starts * one.against.opponents.length));
  const barred = bar ? barOf(bar, held, bases) : null;
  const untouched = s.task.maxUntouched === undefined ? null : untouchedOf(s.task.maxUntouched, held);
  const met = complete && better && (notWorse || (!barred || barred.met) && (!untouched || untouched.met));
  const said = [`${met ? "met" : "not met"}: ${pooled.mean >= 0 ? "+" : ""}${pooled.mean} ± ${pooled.se} a bout over ${pooled.bouts} pairs of ${played.filter((one) => one.against).length} fighters, `
    + `met ${traded ? `unless worse than its trade's ${cost} a bout${notWorse ? "" : ", where it carries itself better and looks like the motion"}` : notWorse ? "unless worse" : "where better"} by more than twice its error${barred ? `; ${barLine(barred)}${notWorse ? " (read here, asked of its finish)" : ""}` : ""}; the record ${best} at ${rating}`,
    ...(untouched ? [`Falls with nothing touching while holding the skill: ${untouched.falls} in ${untouched.read} of ${untouched.bouts} bouts read, repeated in ${untouched.repeated}. Limit ${untouched.maximum} per bout ${untouched.met ? "met" : "not met"}${notWorse ? " (required at the finish)" : ""}.`] : []),
    ...(carriage ? [carriage.said] : []), ...(traded && !notWorse ? [traded.said] : []), ...fighters.map((one) => line(one, variation))].join("\n");
  return { rated: { met, ...(barred ? { bar: barred } : {}), ...(untouched ? { untouched } : {}), pooled, ...(carriage ? { carriage } : {}), ...(traded ? { trade: { cost, fights: traded.fights, carried: traded.carried, looks } } : {}), record: { fighter: best, rating }, fighters },
    said: complete ? said : `incomplete finish at ${starts} gaps\n${said}`, ...(starts ? { played: grid } : {}) };
}
