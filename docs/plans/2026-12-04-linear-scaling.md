# What still grows with the square

The owner: “N^2 is not gonna work”; “my goal is scalability and development velocity”. And: “it's
fine if skills are fine-tuned to one body, but they should work against any opponent that they
could work against”, so a skill tuned per body is fine (its network is body-specific), and
nothing else may need work for every pair of bodies or fighters.

The strike drills, the match's body pairings, the hub's panel and the crowd fight already grow
linearly. Four things do not. Each step deletes the every-pair way and puts one linear way in its
place; none keeps the old way beside the new.

The work in hand is the empty-handed Warrior, so no step plays a new body's bouts. Where a step
needs bouts, it uses bouts already recorded, or replays one matchup on 4 workers.

## 1. A contest plays a panel, never every pair

**Today.** The match ([index](../../src/evaluation/match/index.ts)) plays every pair of the fighters
it is given (`schedule: "all"`, [schedule](../../src/evaluation/schedule.ts)). With two fighters that
is one pair, but with ten it is 45. `scripts/evaluate.mjs` keeps a contest's standings only from
such an every-pair run, and refuses one against a panel. The tournament is already played against
a panel only, so it can never keep standings at all.

**Change.** Delete the every-pair schedule. A contest's fighters each meet a panel (`versus`):
`npm run match -- <a> <b>` is `a` against a panel of `b`. The standings are kept from a panel run.
The rating method (Bradley-Terry) needs only that every fighter is linked to every other through
the bouts played, which a shared panel gives.

**Check.** The bouts' keys hold no schedule (`keyOf`, `src/evaluation/run.ts`), so the match kept
on `warrior-drawn` (its standings of 2026-12-01, `assets/evaluations/match.json`), asked again,
plays nothing new and reads the same standings. A tournament run with `--write` keeps its standings. `npm run check`, `npm test`.

## 2. The research scripts pair bodies linearly

**Today.** `research/bout-baseline.mjs`, `research/assist-need.mjs` and `research/assist-sweep.mjs`
play every human-shaped body against every other (`HUMANOID_MODELS` twice). The empty-hand league
(`research/empty-hand-league.mjs`) plays every pair of its entrants unless given a panel
(`--against`).

**Change.** The three bout scripts take the match's body pairings: each body against its mirror
and against the first body, in both seats (`pairingsOf`, `src/evaluation/match/cases.ts`, exported
for them). The league requires `--against`, and its every-pair branch is deleted.

**Check.** Each script's list of bouts printed for the three human bodies: 7 pairings, not 9. The
league refuses to start without a panel. `npm run check`, `npm test`.

## 3. The Mind's learned estimates are fitted on every matchup recorded

**Today.** The learned estimates (`assets/minds/fitted-value.json`, `action-prior.json`,
`falls.json`, `brings.json`, `goes.json` and the others with a `bodies` list) read both bodies as
numbers (`ownWidth`, `foeHeight` and the rest, `FEATURES`), so one model could learn from any mix
of bodies. But `npm run measure` fits one matchup's bouts alone, and it refuses a fit that changes
what any pair with no new bouts reads (`fitOne`, `research/minds/fits.mjs`). With one shared
model, adding a second matchup's bouts changes every pair's reading, so the tool refuses it. They
are fitted on man against man only, and cannot grow past it.

**Change.** A fit is made from the bouts of every matchup in the fight record together (or of the
matchups named), and the asset's `bodies` are all of theirs. The rule that refuses a fit that
moves another pair is deleted. In its place, a fit is judged by its error on each matchup's
held-out bouts beside the asset in place. The data this needs grows one body at a time: each body
against its mirror and against the man, as the match pairs them.

**Check.** Refitted on man against man alone, each asset comes out as it is now, to the bit (or
the difference is named and explained). `node scripts/inventory.mjs --compare` moves no row, and
the fingerprint moves no case. `npm run check`, `npm test`.

## 4. The pressure tables become one model of both bodies

**Today.** A pressure table (`assets/minds/pressure-profiles.json`,
[pressure-table](../../src/minds/option/predictions/exchange/pressure-table.ts)) belongs to one pair
of bodies, a striker and a struck body. For each distance between them, and for whether the
striker was striking, it holds the mean share of life the struck body lost over the next 0.2 to
20 s. There are three: man on man, man on rat, rat on man. A pair reads a table only where both its
bodies are within about one size step of the table's bodies (`pressureTable`). Otherwise the Mind
prices it more crudely, by its strikes' rate. Covering every pair of body shapes means measuring
every pair.

**Change.** First, find whether the learned estimates of step 3 already predict the same thing
(the life a body loses by each horizon, given both bodies, the distance and the foe's phase). If
they do, the Mind reads that, and the tables, their tool (`research/minds/pressure-profiles.mjs`)
and their reader are deleted. If they do not, the tables are replaced by one model of the same
inputs plus both bodies' numbers, fitted on bouts of every matchup recorded, as in step 3.

**Check.** On the bouts the three tables were measured from (where they are kept; otherwise each of
the three matchups replayed on 4 workers), the replacement's error at each horizon is no worse
than the tables'. The inventory names every row it moves, and the fingerprint every case it moves.
For the empty-handed Warrior against the man, the match's `warrior-drawn` digest before and after.
`npm run check`, `npm test`.

## When it lands

This plan is deleted. Steps 1 and 2 leave no rule to move; the rules of steps 3 and 4 go to
[the approaches](../approaches.md) (how the Mind's estimates are fitted), and the evidence stays
in the commits.
