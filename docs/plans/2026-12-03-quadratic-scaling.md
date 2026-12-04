# Reducing the cost of adding bodies, items and fighters

The owner's target: “ideally linear, but other sub-quadratic is fine if there is no good linear
variant.”

## What grows quadratically, and what it costs

Simulated bouts cost minutes to hours, so the schedules come first. The plain loops cost
milliseconds, but their fixes are small, so they follow.

| Where | Grows with | Cost |
| --- | --- | --- |
| Hub submission | fighters on the frontier: 9 of 23 fighters so far, 22 bouts each, about 10 minutes a submission | bouts |
| Strike drill's `still`, `walk`, `bonk` and `-bodies` rungs | strikers × targets: every striker against all 3 foes (`FOES`) | bouts |
| Empty-hand league without `--against` | entrants squared | bouts |
| `npm run match`'s default protocol, `standard` | bodies in its list squared (2 today, 120 bouts; 3 would be 270) | bouts |
| Strike-profile writer's pruning | hand choices squared (4 today, so 16 pairs per body) | milliseconds |
| Evaluation queue's duplicate check | queued cases squared | milliseconds |
| Hub frontier and distance below it | rated fighters squared | milliseconds |
| Sensing in a fight | units squared | milliseconds per step |

Each schedule change below is a new, separately named protocol or option. The full version stays
available for questions about one particular matchup, and for comparison with old results.

## Bout schedules

### 1. A hub submission plays a fixed panel

Today [the hub](../../hub/server.mjs) plays a submission against every fighter on the frontier.
So far the frontier holds 9 of the 23 fighters submitted, so its size grows with the history
of submissions. Total bouts therefore grow with the square of the number of submissions.

**Done.** A submission plays at most 6 frontier fighters (`panelOf`), drawn at random with its
id as the seed. The panel needs no separate log: the fighters it played are its `games`.

Replayed on the 23 submissions in `hub/log.jsonl`, a 6-fighter panel kept 101 of the 127
pairings. Ratings moved by 15 on average, and 3 fighters changed frontier membership. That is
inside the record's own noise: resampling the full record's bouts moves ratings by 13 to 25 on
average and changes 3 to 7 memberships. Always including the cheapest and strongest fighters did
no better than a plain random draw, so the panel is a plain draw.

### 2. Strike drills rotate their targets

The `still`, `walk`, `bonk` and `lying` rungs and their `-bodies` variants
([cases](../../src/evaluation/strike/cases.ts)) play every combination of striker, mark, limb,
gap and target. Each striker meets all three foes. A new foe adds cases for every striker, and a
new striker adds cases against every foe. The sparring rungs already avoid this: they rotate
targets within a fixed trial budget per striker.

**Done.** Each of these rungs has a `<rung>-rotated` protocol. Each
place (a condition without its target) meets one foe, the foes taken in turn from one place to
the next. That is a third of the cases with three foes, and the count no longer grows with more
foes. The rotated cases are a subset of the full rung's with the same keys, so rows already
played on the full rung are reused.

On the 40 saved full runs with three foes (`assets/evaluations/strike.json`), the rotated
subset's overall pass rate is within 5 points of the full rate in 34 of them. The largest gaps
are 17 points (bonk, 16 cases) and 13 points (sword thrust with buckler, 16 cases). Per foe it
is much noisier, because each foe gets only 5 to 40 cases. A foe that fails every case in the
full run also fails every case it gets in the rotated run.

The table's strike cells read the rotated rungs ([the table](../reference/the-table.md)). A cell's
run is a third as long, and its interval about 1.7 times as wide. Where a rotated rung has no
result, the full rung's newest answers it (`Cases.within`), so no cell lost its reading and nothing
was replayed. Of the 110 cells, 97 read the same; 13 strike cells moved by a few hundredths of
their value, and 3 of those went from better to within noise.

Rotation is safe only if a strike works on targets it was not sampled against. The
[unfamiliar-opponent check](2026-12-03-punch-unfamiliar-opponent.md) tests that for the punch.

### 3. The empty-hand league uses its panel

**Done.** [The league](../../research/empty-hand-league.mjs) plays every pair of entrants unless
`--against` names a panel. Its usage now says to use `--against` for routine comparisons. Its
pair list also checked each new pair against every pair already listed; it now uses a set, with
the same pairs in the same order.

### 4. The match gets a panel protocol

[The `standard` protocol](../../src/evaluation/match/cases.ts) plays every body against every
other. Add a protocol where each body plays its mirror and a fixed set of reference bodies, in
both roles. With today's two bodies this is the same as the full grid, so it is not built yet:
it would save no bouts. Build it in the same change that adds a third body to the list.

## Plain loops

### 5. The profile writer keeps what it is not told to remove

**Done.** [The writer](../../research/skills/strikes/strike-profiles.mjs) used to drop any old
profile that no preset throws on any body and loadout, found by trying every left/right hand
pair. It now keeps every profile it is not told to remove, and that search is deleted. A profile
leaves only through `--retire "<body> <skill> [<limb>]"`, which needs `--write`, refuses a key
that matches nothing, and prints each profile it removes.

Today's writer would have dropped none of the asset's 16 profiles, so a write gives the same
asset as before. A retire-only write on a copy removed exactly the named profile and kept the
rest in order.

A kept profile does still count where it is read. [Predictor fitting](../../research/skills/predictors.mjs)
pools every profile of a skill, and [profile lookup](../../src/skills/framework/profile/lookup.ts)
takes the nearest body's profile of a skill and limb. So whoever takes a skill away from a body
retires that body's profiles of it in the same change.

### 6. The evaluation queue checks duplicates with a set

**Done.** [The queue](../../src/evaluation/run.ts) keeps a set of queued keys beside its jobs, and
[the schedule](../../src/evaluation/schedule.ts)'s `versus` case builds the panel's ID set and
member list once. Both give the same jobs and pairs in the same order.

### 7. The frontier uses a sort and one sweep

**Done.** [`frontierOf` and `belowFrontier`](../../src/app/hub-record.ts) sort each group by
compute and walk it once (`computeBlocks`), keeping the best rating seen so far. Their output,
IDs and order, is the same as before on the saved hub log, 40 random records and three
hand-made records with ties, with both the Arena's grouping and the hub's single group.

### 8. Sensing in crowded fights is profiled first

**Done: no index needed.** [The senses](../../src/core/world/senses.ts) give every unit a list of
all the others, and target choice and threat checks scan that list. In a profile of the ten-body
crowd fight, each of these was under 1.2% of the bout, while the Minds' tree search took 53%
([step cost](../reference/step-cost.md)). A spatial index would not save anything that shows.

Run simulations in small batches, within the laptop's sustained 50% CPU budget.
