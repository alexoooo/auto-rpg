/**
 * **A skill task's finish** (`finish`, the install run `rate`): whether the skill fights better.
 * Each fighter of the frontier of the task's body (`frontierOf`), holding its variation or not, is
 * played holding it against the frontier as a proposal is (`fight`), one at a time; then the same
 * fighter without it (its base) is played against the same opponents, on the same game,
 * but those the skill does not meet: the base itself, and those the task's last fight reading found
 * it never on offer against (a body lying limp, which a head punch has nothing to do with). A bout is
 * fixed by its recipe, so each of the holder's bouts is set beside its base's at the same opponent,
 * gap and side (`paired`), and it is met where a holder scores better there (a win one, a draw a
 * half) by more than twice the standard error of the mean difference. Each fighter's rating and
 * compute are read beside it, as the frontier has them. Asked for its `best`, only the frontier's
 * best fighter on the body is played (`bestOn`): the one the skill is read in fights from.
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
  const score = { won: 1, drawn: 0.5, lost: 0 }, at = (b) => `${b.opponent} ${b.gap} ${b.left}`;
  const base = new Map(theirs.map((b) => [at(b), b]));
  const pairs = mine.filter((b) => opponents.includes(b.opponent) && base.has(at(b))).map((b) => [b, base.get(at(b))]);
  const tally = (list) => ["won", "drawn", "lost"].map((o) => list.filter((b) => b.outcome === o).length);
  const d = pairs.map(([m, b]) => score[m.outcome] - score[b.outcome]), n = d.length, mean = n ? d.reduce((a, x) => a + x, 0) / n : 0;
  const se = n > 1 ? Math.sqrt(d.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1) / n) : null;
  const round = (x) => Math.round(x * 1000) / 1000;
  return { opponents, bouts: n, with: tally(pairs.map((p) => p[0])), without: tally(pairs.map((p) => p[1])), mean: round(mean), se: se === null ? null : round(se) };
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
export async function finish({ s, facts, fight, commit, by, best: onlyBest = false }) {
  const { body, variation } = s.task, holds = (configuration) => configuration?.skills.includes(variation), unmet = neverOnOffer(s.facts), played = [];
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
  }
  const ratings = ratingsOf(facts()), computes = computeOf(facts()), { fighters: configurations } = pool(facts());
  const [best, rating] = [...ratings].filter(([one]) => !holds(configurations.get(one))).sort((a, b) => b[1] - a[1])[0] ?? [null, null];
  const fighters = played.map((one) => ({ ...one, rating: ratings.get(one.fighter) ?? null, compute: computes.get(one.fighter) ?? null }));
  const met = fighters.some((one) => one.against?.se != null && one.against.mean > 2 * one.against.se);
  const said = [`${met ? "met" : "not met"}: the record ${best} at ${rating}`, ...fighters.map((one) => line(one, variation))].join("\n");
  return { rated: { met, record: { fighter: best, rating }, fighters }, said };
}
