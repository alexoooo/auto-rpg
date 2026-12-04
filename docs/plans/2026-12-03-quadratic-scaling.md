# Reducing the cost of adding bodies, items and fighters

The owner's target: “ideally linear, but other sub-quadratic is fine if there is no good linear
variant.”

## What grows quadratically, and what it costs

Some of these costs are simulated bouts, which take minutes to hours. The rest are plain loops,
which take milliseconds. Fix the plain loops now, because the fixes are small. Change a bout
schedule only once it actually grows.

| Where | Grows with | Cost |
| --- | --- | --- |
| Strike-profile writer's pruning | hand choices squared (4 today, so 16 pairs per body) | milliseconds |
| Evaluation queue's duplicate check | queued cases squared | milliseconds |
| Hub frontier and distance below it | rated fighters squared | milliseconds |
| `npm run match`'s default protocol, `standard` | bodies in its list squared (2 today, 120 bouts; 3 would be 270) | bouts |
| Strike drills crossing strikers with targets | strikers × targets | bouts |
| Hub submission | fighters on the frontier (22 bouts each) | bouts |
| Empty-hand league without `--against` | entrants squared | bouts |
| Sensing in a fight | units squared | milliseconds per step |

## Do now

### 1. The profile writer keeps what it is not told to remove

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

### 2. The evaluation queue checks duplicates with a set

[The queue](../../src/evaluation/run.ts) checks each new case against every queued job
(`jobs.some`). Keep a `Set` of queued keys beside the array. In
[the schedule](../../src/evaluation/schedule.ts), the `versus` case rebuilds the panel's member
list for every subject. Build the panel's ID set and its member list once. Check: the same jobs
in the same order.

### 3. The frontier uses a sort and one sweep

[`frontierOf` and `belowFrontier`](../../src/app/hub-record.ts) each compare every fighter with
every other. Instead, sort each group by compute. Then walk the sorted list once, keeping the best
rating seen so far:
- `frontierOf` keeps a fighter if no cheaper fighter in its group has a rating at least as high,
  and no fighter at the same compute rates higher.
- `belowFrontier` is the best rating at the same or lower compute, minus the fighter's own rating,
  or 0.

Check: the same output, IDs and order, on the saved hub log and on a few hand-made ties, with
both the Arena's grouping and the hub's single group.

## Later, when it starts to cost

Each of these waits until the thing it scales with grows. Each keeps the full version available
for questions about one particular matchup.

- **`npm run match`**, once a third body joins its `standard` protocol's
  [body list](../../src/evaluation/match/cases.ts): add a
  separately named protocol where each body plays its mirror and a fixed panel of reference bodies
  in both roles.
- **Strike drills that cross strikers with targets** ([cases](../../src/evaluation/strike/cases.ts)):
  give each striker a fixed number of targets, and rotate them across seeds, as the sparring
  drill already does.
- **Hub submissions**, once the frontier grows large ([server](../../hub/server.mjs)): play a
  bounded panel made of the cheapest and strongest fighters, the nearest competitor, and some
  rotating opponents. Log the panel and its seed.
- **Empty-hand league** ([league](../../research/empty-hand-league.mjs)): use its existing
  `--against` panel for routine runs.
- **Sensing in crowded fights** ([senses](../../src/core/world/senses.ts)): first profile a
  crowded fight. Add a spatial index only if sensing or target scans show up in that profile.

Run any simulations in small batches, within the laptop's sustained 50% CPU budget.

Checking that a tuned punch works on an opponent it has never met is in
[its own plan](2026-12-03-punch-unfamiliar-opponent.md).
