# Scaling locomotion choices in the Option Mind

**Planned 2026-12-21.** The owner identified "Option scaling with locomotion" and asked
for scaling that is "ideally linear, but other sub-quadratic is fine
if there is no good linear variant." The goal is to let the Mind choose where to go without
searching every way to get there. Keep every gait and navigator selectable as a skill.

## What remains

For G gaits, N navigators and D sites, [walk construction](../../src/minds/option/options/kinds.ts)
makes G × N Options. [Model sharing](../../src/minds/option/choosers/space.ts) reduces distinct
walk predictions to at most G × D per state. The chooser still enumerates up to G × N × D
walk candidates. Each offered pair gets its own [tree edge](../../src/minds/option/choosers/tree-search.ts).
The root runs at least once per edge even when that exceeds the configured run count.

Step 14 of the earlier plan (`3a09065b5`) identified this product. Sharing a model
(`6565b9d93`) survived. Combining navigator branches was installed (`a426848b3`) and later
disabled (`6637a887c`) and removed (`36e81d0f2`). Earlier ways of choosing a gait within a walk lost or saved little
because they still priced every way (`353b7a1bc`, `36e81d0f2`). See the
[fight results](../approaches.md#walks). The unresolved question is how much work can be
avoided while retaining the quality of the choices.

## What the navigator comparison settled

The [matched Warrior searches](../approaches.md#walks) isolate a cost of changing the
offered set. The fitted leaf reads the number of offers. It can value the same pose
differently when another navigator supplies a second copy of every walk. The historical
loss alone gives no reason to require Local for combat. Restricting `walk-to` leaves
`Follow orders` free to use either navigator, including on the way to the exit.

Next compare one Visibility walk per gait and site with the same search using a state
value fitted on distinct walks. Count a walk once per shared model and target in both
training and play. Inspect the [search prior](../../src/minds/option/predictions/search-order-prior.ts)
separately. Keep the current data and search available as controls. Check explicit orders,
saved configurations, other bodies and obstacle courses before retiring a navigator.
Measure the remaining gait and site costs independently.

## Work through the hub

1. **Measure before changing selection.** Count constructed Options, sites, candidates
   examined, model calls, route queries, edges and actual search runs per decision. Measure
   CPU per simulated second and decision latency. Vary enabled gaits, navigators and sites
   separately and together on the same recorded situations. Include the Warrior's real
   repertoire and other bodies. Distinguish a site that exists from one currently on offer.
2. **Separate destination from execution.** Try one walk Option with a target per site.
   A strike skill describes where it can start. Locomotion skills supply feasible approaches,
   estimated time and risk, and the gait and navigator that would carry each out. The Mind
   values the resulting walk alongside strikes and other Options. Execute the skills whose
   prediction it used. Preserve explicit gait and navigation settings, player orders and
   replay. Leave the Commander read-only.
3. **Bound the work inside the walk.** Start with a configured navigator and a cheap
   selection among enabled gaits. Compare against the current search. Try sharing route
   work from the same start and examining alternatives only where the first proposal fails
   or is uncertain. Count the proposals and their cost. Moving an exhaustive loop inside a
   skill would leave the scaling problem open. Test the branch reduction separately from
   any new prediction or recovery behaviour.
4. **Use the physical evidence.** Start with the
   [Rootbound findings](../approaches.md#walks), especially
   failed approaches and viable kicks from the current pose. Distinguish an untested route
   from one the navigator rejected. Check other angles and a way out when already inside
   a clearance margin. Feed failed execution back into the next decision and reconsider
   when the target or obstacles move. Test that valid strikes remain available without a
   walk. Use the same skills across rooms and bodies.
5. **Compare quality and cost.** Hold the predictor data and opponents fixed under the
   [parallel work protocol](../recipes/skill.md#rootbound-comparisons). Check matched Arena
   results, damage margins, falls, missed opportunities, approach failures and the
   [Dungeon criteria](../recipes/skill.md#rootbound-comparisons). Inspect changes to search
   priors and fitted predictors when the set of offers changes. If a refit helps, report
   its effect separately. Use the hub Mind or skill task for every change and experiment.

## Evidence for completion

Show before and after counts as the repertoire grows. For a fixed set of sites, adding
gaits or navigators should leave the number of walk branches unchanged. Show the total
work to propose, price and execute the walks too, with any remaining products named.
Report combat results and uncertainty alongside compute. A faster but weaker candidate
stays a separate result. Preserve the existing configuration and compare against it
before recommending any default change.

The [kick reading](../approaches.md#the-low-kick-at-a-lying-foe) is complete. Include
the two starts inside a fallen body's clearance on 858824858 and 177013, the downed
target beside another body on 13, and the prolonged blocked approach on 491053 with
the alternate angle. Check that the latter keeps the stock walk's usable approach.
The scaling change can be judged independently of further work on these failures.
