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

The `still`, `walk` and `bonk` rungs and their `-bodies` variants
([cases](../../src/evaluation/strike/cases.ts)) play every combination of striker, mark, limb,
gap and target. Each striker meets all three foes. A new foe adds cases for every striker, and a
new striker adds cases against every foe. The sparring rungs already avoid this: they rotate
targets within a fixed trial budget per striker.

**Done, not yet read by the table.** Each of these rungs has a `<rung>-rotated` protocol. Each
place (a condition without its target) meets one foe, the foes taken in turn from one place to
the next. That is a third of the cases with three foes, and the count no longer grows with more
foes. The rotated cases are a subset of the full rung's with the same keys, so rows already
played on the full rung are reused.

On the 40 saved full runs with three foes (`assets/evaluations/strike.json`), the rotated
subset's overall pass rate is within 5 points of the full rate in 34 of them. The largest gaps
are 17 points (bonk, 16 cases) and 13 points (sword thrust with buckler, 16 cases). Per foe it
is much noisier, because each foe gets only 5 to 40 cases. A foe that fails every case in the
full run also fails every case it gets in the rotated run.

Open: the table's cells still read the full rungs. Switching them to the rotated rungs makes a
cell's run a third as long, but its interval about 1.7 times as wide, and each cell needs a run
of the rotated rung before it shows a reading. Rotation is safe only if a strike works on targets
it was not sampled against. The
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

On `--write`, [the writer](../../research/skills/strikes/strike-profiles.mjs) replaces the profiles a
run measured again and appends new ones. That part is already linear. It also drops any old
profile that no preset throws on any body and loadout. To find those, it builds every left/right
hand pair (`strikeProfileKeys`, [profile keys](../../research/skills/profile-keys.mjs)). This
search is the only part that grows with the square of the item count. The dropping also deletes
measurements silently, and AGENTS.md says nothing measured is removed without the owner's word.

Change: the writer no longer drops anything, and no longer calls `strikeProfileKeys`. A profile
is removed only when someone names it, with a `--retire <key>` option that prints what it
removed. The rule that a different measurement protocol replaces the whole asset stays.

Before landing, check what reads the asset: [profile lookup](../../src/skills/framework/profile/lookup.ts)
and [predictor fitting](../../research/skills/predictors.mjs). A kept profile for a skill that no
preset throws must not change any fit or lookup. If it would, fitting skips profiles whose skill
no preset offers.

Check: write a saved run to a temporary copy of the asset, and compare it with what today's
writer produces. The only difference allowed is profiles that today's writer would have dropped.

### 6. The evaluation queue checks duplicates with a set

[The queue](../../src/evaluation/run.ts) checks each new case against every queued job
(`jobs.some`). Keep a `Set` of queued keys beside the array. In
[the schedule](../../src/evaluation/schedule.ts), the `versus` case rebuilds the panel's member
list for every subject. Build the panel's ID set and its member list once. Check: the same jobs
in the same order.

### 7. The frontier uses a sort and one sweep

[`frontierOf` and `belowFrontier`](../../src/app/hub-record.ts) each compare every fighter with
every other. Instead, sort each group by compute. Then walk the sorted list once, keeping the best
rating seen so far:
- `frontierOf` keeps a fighter if no cheaper fighter in its group has a rating at least as high,
  and no fighter at the same compute rates higher.
- `belowFrontier` is the best rating at the same or lower compute, minus the fighter's own rating,
  or 0.

Check: the same output, IDs and order, on the saved hub log and on a few hand-made ties, with
both the Arena's grouping and the hub's single group.

### 8. Sensing in crowded fights is profiled first

[The senses](../../src/core/world/senses.ts) give every unit a list of all the others, and target
choice and threat checks scan that list. Profile a crowded fight. Add a spatial index only if
sensing or these scans show up in that profile.

Run simulations in small batches, within the laptop's sustained 50% CPU budget.
