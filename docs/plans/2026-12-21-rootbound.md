# Finishing the Rootbound Crypt

**Planned 2026-12-21.** The owner wants the Warrior to "reliably defeat all 3 without
prolonged stalls" and defines a stall as "Over 10 seconds without enemy damage". The question
to answer first is why he seems to have "constant opportunities to kick the downed skeletons
but actually just stands there doing nothing".

## What counts

Use the [stock encounter](../../src/game/dungeon/reference.ts). One empty-handed Warrior
(`option-tuned`), no companions or player input, three empty-handed skeletons
(`option-standard`) with 2 HP each, otherwise stock stats. Keep Dungeon life drain off.
Death of the last enemy opens the door. The Warrior must then walk through it to win.

Read enemy health every physics step. Count from the start to first damage, between hits and
from the last hit to the end of any unfinished fight. Report every gap over 10 s, kills, last
death, door opening, crossing and outcome per seed. Report time to exit separately. The hub's
180 s limit ends observation only. Count unfinished runs and losses as failures.

## What we know

The [hub evaluation](../../hub/rootbound.mjs) cleared 0 of 3 at `8dcdb4a8a`. Each run ended
with two enemies alive. The late target was standing on 858824858 and 177013 and down on 13.
The [route checks](../approaches.md#walks) establish that the requested places failed the
navigator's clearance test. Physical reachability remains open. On seed 13 both kicks said
`position` in all 122 one-second samples from 59 through 180 s. Those samples miss brief
opportunities and say nothing about the accuracy of the kick's prediction.

Read again at `5dbaf8256` (2026-12-24): one clear of 3, at 106 s. The other two runs failed the same way,
the Warrior lying braced for their last 90 s with a way up on offer. That comes before the kick below:
[what is broken](../approaches.md#what-is-broken) has the counts, and the log gives each second down.

## Investigation order

1. **Check the kick first.** In the hub, extend the `diagnosis` reading to capture low-kick
   readiness and its reason for each foot against each living foe at control steps, including
   foes outside the current focus. Record posture, facing, support, target region, predicted
   contact, competing actions, the Mind's decisions and actual damage. Group consecutive
   opportunities so one long stall does not dominate the counts.
2. **Test the prediction against physics.** Replay the same seed and inputs to the same step
   or fork there. Verify that the unchanged continuation reproduces the original. Sample both
   ready and rejected kicks, especially close calls against downed foes. In an unrated hub
   probe, try the same foot and target from that pose through the real kick motion. Isolate
   the readiness test under study. A normal order refused by that same test proves nothing.
   Keep physical constraints and wound rules intact. Separate refusal before launch, miss,
   harmless contact, damage, fall and recovery time. Compare predicted readiness with damage
   from the attempted kick, by reason and posture. Report cases the probe cannot execute as
   unknown. Check standing foes and other bodies in the Arena too.
3. **Check the Mind's choice.** At actual decisions, count ready kicks, which reached the
   chooser, which were picked and which began. Trace exclusions to focus, limb commitments,
   timing or valuation. Compare taking the available kick with what the Mind chose from the
   same state. Include damage received and falls. A ready kick can still be a bad choice.
4. **Check navigation independently.** From failed approaches, separate an occupied start,
   an occupied destination and a blocked route. Compare the padded boxes with the sensed
   limbs and the space the feet actually need. In hub probes try the requested approach
   and alternative angles with the body's existing locomotion skills and collisions intact.
   Measure arrival in a usable strike position, balance and damage. A successful physical
   approach can disprove a rejection. A second route search with the same boxes cannot
   validate it. Include open floor, cover, other fallen bodies and standing targets.
5. **Develop the demonstrated weakness.** Size each cause across full bouts. Work on kick
   readiness, execution, balance, selection or approach as the evidence warrants. Use the
   [skill recipe](../recipes/skill.md) and the corresponding hub skill or Mind task. Pass
   approach cases to the [locomotion plan](2026-12-21-walk-options.md). The kick investigation
   can finish independently of the search redesign.

## Verification

Run the [hub task](../../hub/server.mjs) at `/tasks/rootbound` on the three diagnosis seeds.
Keep `reserved` unseen until the candidate is fixed. Aim for all three kills, correct door
and exit sequence and no gap over 10 s on every run. Report each set's successes over trials
and failures individually. Expand to fresh seeds before claiming reliability. Once a result
guides tuning, use fresh cases for confirmation. Keep `cover`, `arena` and single-opponent
controls separate from clears. Check manual override, completion, cancellation and handback
in separate runs. Hold persists until released.

The Commander stays read-only. Keep combat decisions in the Mind and its skills. No level,
seed or opponent-specific rules, stat changes, automatic damage or timer wins.

## Parallel work

Both plans use the hub for all development and research. Follow the
[project checks and landing rules](../../AGENTS.md). Commit candidates on main through the
game's normal configuration path, selectable with defaults unchanged while unproven.

- Record the commit, resolved configurations of both sides, data versions and hashes of
  assets actually read, engine, step rate, command delay, seeds and opponent panel. A
  [data version](../../src/minds/option/assembly/config.ts) can replace only some assets.
  A preset name or version alone does not freeze the rest.
- Compare baseline and candidate on the same build and inputs, varying one setting. If a
  predictor refit or a frontier update changes an input, rerun the
  pair. To test an interaction, run both configurations with both data sets. Confirm the
  result again on the defaults that will ship.
- Keep diagnostic interventions out of ratings and predictor training. Use matched Arena
  opponents for comparisons and report current hub ratings separately. Record the rating
  panel and era. A changed ranking alone cannot establish that Dungeon behaviour changed.
- Share the hub's queue and worker budget. Keep heavy refits and rating jobs out of timed
  comparisons. Requeue a Rootbound job if the checkout changed while it waited. Leave the
  other work's tasks, records and settings intact.
