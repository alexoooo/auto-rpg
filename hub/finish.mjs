/**
 * **A skill task's finish** (`finish`, the install run `rate`): whether the skill fights better.
 * Each fighter of the frontier of the task's body (`frontierOf`), holding its variation or not, is
 * played holding it against the frontier as a proposal is (`fight`), one at a time; then the same
 * fighter without it (its base) is played against the same opponents, on the same game,
 * but those the skill does not meet: the base itself, and those the task's last fight reading found
 * it never on offer against (a body lying limp, which a head punch has nothing to do with). A bout is
 * fixed by its recipe, so each of the holder's bouts is set beside its base's at the same opponent,
 * gap and side (`paired`), each pair's difference a win one, a draw a half. It is met where the
 * holders score better than their bases over all their pairs by more than twice the standard error
 * of the mean difference (`pooled`): a bout's outcome is chaotic (42 of the head punch's 66 flipped
 * between holder and base), a pair's difference ±0.77, so one fighter's 66 pairs see no gain under
 * 0.19 a bout where the frontier's 330 see 0.085, and its fighters are asked one question, not five
 * with five chances to pass by luck. Each fighter's pairs, rating and compute are read beside it, as
 * the frontier has them. Asked for its `best`, only the frontier's best fighter on the body is
 * played (`bestOn`): the one the skill is read in fights from. Asked whether it is `notWorse`, it is
 * met unless the holders score worse by more than twice its error: a check that what its fights
 * read holds in bouts, which a bout's chaos lets say no more.
 */
import { computeOf, frontierOf, pool, ratingsOf } from "../src/app/hub-record.ts";
import { fighterId } from "./fighter.mjs";
import { bestOn, holding, without } from "./fights.mjs";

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

/** The opponents a task's skill does not meet: those its last fight reading found it never on offer against. */
const neverOnOffer = (taskFacts) => new Set(Object.entries(taskFacts.findLast((f) => f.type === "measured" && f.fights?.opponents)?.fights.opponents ?? {})
  .filter(([, r]) => r.read === 0).map(([o]) => o));

/** A fighter of the finish in a line. */
const line = (one, variation) => `${one.fighter} (${one.from} with ${variation}): ${one.failed ? `failed, ${one.failed}`
  : `${one.against.with.join("-")} against its base's ${one.against.without.join("-")} in the same ${one.against.bouts} bouts, ${one.against.mean >= 0 ? "+" : ""}${one.against.mean} ± ${one.against.se} a bout, `
    + `at ${one.against.opponents.join(", ") || "no opponent"}${one.against.unmet.length ? ` (${one.against.unmet.join(", ")} left out, never on offer)` : ""}; rated ${one.rating}, compute ${one.compute?.toFixed(2) ?? "not read"}`}`;

/**
 * Task `s`'s finish on the record `facts`, its fighters played by `fight` on `commit`, asked as
 * `by`: the reading (`rated`: met, the record, each fighter's rating, compute and bouts against its
 * base's) and what it says.
 */
export async function finish({ s, facts, fight, commit, by, best: onlyBest = false, notWorse = false }) {
  const { body, variation } = s.task, holds = (configuration) => configuration?.skills.includes(variation), unmet = neverOnOffer(s.facts), played = [], all = [];
  // Each frontier fighter's pair, the one without the variation and the one holding it, once however many of the frontier share it.
  const pairs = new Map((onlyBest ? [bestOn(facts(), body)].filter(Boolean) : frontierOf(facts()).filter((f) => f.configuration.body === body))
    .map((f) => [without(f.configuration, variation), holding(f.configuration, variation)]).map(([base, holder]) => [fighterId(holder), { base, holder }]));
  for (const { base, holder } of pairs.values()) {
    const from = fighterId(base), tried = await fight({ configuration: holder, by, commit });
    if (!tried.games) {
      played.push({ from, fighter: tried.fighter, failed: tried.refused ?? tried.failed ?? "no games" });
      continue;
    }
    // The base is no opponent, whatever the record calls it.
    const { fighters: known } = pool(facts()), isBase = (o) => o === from || (known.has(o) && fighterId(known.get(o)) === from);
    const opponents = Object.keys(tried.games).filter((o) => !isBase(o) && !unmet.has(o));
    const based = opponents.length ? await fight({ configuration: base, by: `${by}, its base`, commit, opponents }) : {};
    played.push({ from, fighter: tried.fighter, against: { ...paired(tried.bouts, based.bouts, opponents), unmet: Object.keys(tried.games).filter((o) => unmet.has(o)) } });
    all.push(...differences(pairsOf(tried.bouts, based.bouts, opponents)));
  }
  const ratings = ratingsOf(facts()), computes = computeOf(facts()), { fighters: configurations } = pool(facts());
  const [best, rating] = [...ratings].filter(([one]) => !holds(configurations.get(one))).sort((a, b) => b[1] - a[1])[0] ?? [null, null];
  const fighters = played.map((one) => ({ ...one, rating: ratings.get(one.fighter) ?? null, compute: computes.get(one.fighter) ?? null }));
  const pooled = meanOf(all), met = pooled.se !== null && (notWorse ? pooled.mean >= -2 * pooled.se : pooled.mean > 2 * pooled.se);
  const said = [`${met ? "met" : "not met"}: ${pooled.mean >= 0 ? "+" : ""}${pooled.mean} ± ${pooled.se} a bout over ${pooled.bouts} pairs of ${played.filter((one) => one.against).length} fighters, `
    + `met ${notWorse ? "unless worse" : "where better"} by more than twice its error; the record ${best} at ${rating}`, ...fighters.map((one) => line(one, variation))].join("\n");
  return { rated: { met, pooled, record: { fighter: best, rating }, fighters }, said };
}
