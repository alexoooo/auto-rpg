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

**Done.** The every-pair schedule is deleted (`Schedule`, [schedule](../../src/evaluation/schedule.ts)),
and with it each evaluation's own `schedule` setting. A contest plays each subject against a panel:
`--against`, or, of two subjects named, the first against the second, so `npm run match -- <a> <b>`
plays as before. More than two subjects with no panel are refused. A contest's standings are kept
from a panel run, so the tournament, which only ever played a panel, can now keep them.

The match's bouts for two minds are the same, with the same keys, on every protocol (613 lines,
compared before and after). The saved `warrior-drawn` rows are of older code, so the replay could
only show that the same 144 units and 288 bouts are asked. No tournament was played to keep
standings.

## 2. The research scripts pair bodies linearly

**Done.** `research/bout-baseline.mjs`, `research/assist-need.mjs` and `research/assist-sweep.mjs`
pair the human-shaped bodies as the match does (`pairingsOf`, exported from
`src/evaluation/match/cases.ts`): 7 pairings for three bodies, not 9, and three more for each body
added. The empty-hand league (`research/empty-hand-league.mjs`) always plays a panel (`--against`,
the walker unless named), and its every-pair branch is deleted. Its default entrant, `option`, was
no preset any more; it is `option-base`.

## 3. The Mind's learned estimates are fitted on every matchup recorded

**Done.** `npm run measure` plays the matchup it is given, then fits each asset on every matchup
the record keeps of the same Minds (`matchupsIn`, `research/minds/record.mjs`), this one among
them, and the asset's `bodies` are all of theirs. The rule that refused a fit for moving another
pair's reading is deleted, with each fit's `readings`. Where the record holds more than one
matchup, the fit and the asset in place are each read on each matchup's held-out states alone.

The records the assets in place were fitted from are not on this machine, so they could not be
refitted. On the one record here (`option-lean`'s mirror, with its bank's forks), HEAD's fitting
code and the new one give the same asset, byte for byte, and the same lines, for falls, ground,
prior, walks and goes; brings refuses that record in both (too old a row), and value was stopped
to spare the machine. A copy of the record under a second name read as two matchups shows each
matchup's lines.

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
