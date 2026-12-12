# The warrior places his feet

**Begun 2026-12-11.** The owner: "I want to improve the way that empty handed warrior fights in
terms of placing feet"; "I want to keep the scope focused"; "first we need to get one thing to work
before we waste time on others"; a fix to balance is developed "beside the existing balance ... to
be able to test old vs new"; "i want simple and general code".

**The order**: four plans, each begun when the one before lands.

1. The cleanup, landed 2026-12-11 (`2366b5648` to `7576b1433`): code only, the hub run zero
   times. It ended with balance in four pieces (sense, step, swing, carry) and nothing dead.
2. [The feet](2026-12-11-foot-placement.md): hub work. The hub reads where the feet go, then the
   swing foot stops dragging, then one step rule.
3. [The push-off](2026-12-11-push-off.md): hub work. The walk vaults, then it pushes off, then it
   is read with a tendon.
4. [The locomotion skills](2026-12-11-locomotion-skills.md): hub work. The run on balance; the run
   cycle goes.

This plan is the second. It is hub work, for the empty-handed warrior alone: the man with both
hands empty, his drills, his looks and his mirror. The other bodies only keep building and passing
the checks. It is built as a second variation of balance beside the old one, held by the task's
fighter, so old and new are read on the same drills. A variation is a record of balance's settings
(`BalanceTuning`): what a task changes is a setting the new record holds and the old does not, so
the old balance and every other body run as they did.

## What is known

- **In bouts he trips on a dragged swing foot.** 0.82 ± 0.18 stubs a bout in his mirror and
  1.32 ± 0.30 against the Skeleton (`db4dc7ce8`); every stub of 0.3 m or more was a swing foot
  lifted under 1 to 2 cm where his walk asks 5 (`2850ca034`,
  [the approaches](../approaches.md#in-the-game)). Why the lift falls short is not read.
- **He takes a second to set off.** A walk from a stand is 1.2 m/s only from 1.5 s, its first
  0.5 s on both feet as the weight shifts, so he cannot step out of a blow he did not foresee;
  given 1.5 m/s he falls in 4 of 21 (`fd8ec9d56`, [the approaches](../approaches.md#the-walk)).
- **He stops late and turned.** A walk follows a stop at no more than 0.5 m/s² (`stops.json`),
  where a person stops a walk in a step or two; braked for the edge of his reach he stops outside
  it and steps again (`30fc95f23`); a sidestep's stop yaws about 23°.
- **Where a step lands is eight rules** (`settleStep`, `walkStep`, `transferStep`, `recoveryStep`,
  `catchStep`, `ownStep`, `fallsToStart`, `startingSide`, `src/control/balance/step.ts`), a start,
  a walk, a stop and a catch each its own.
- **The hub keeps every landing of a bout and none of a drill.** A bout's lapses hold each
  landing's foot, how far it slid, where balance was in its step and how far from the step's aim
  it met the ground (`hub/lapses.mjs`); a drill trial holds none of it, and nothing reads the
  swing foot's lift.

## Where it stands

Step 1 is done and step 2 is open (2026-12-12). The hub reads the feet in drills and bouts by one
reader (`src/evaluation/feet.ts`); the new variation is `balance/feet`, empty yet (`c0d26d629`);
step 2's task is `man-balance-feet-mxjzhzvp`, on the man's run cell, where he walks up to his run.
That drill shows the fault: 1.66 ± 0.30 stubs a trial on the old balance, a trial's least lift
0.62 ± 0.18 cm, where his walk drill showed one stub in 32 trials.

Step 2's first change (`0a5f30a75`): `balance/feet` swings a walk's foot in no less than 0.3 s
(`BalanceTuning.least`), whatever stride a gait asks. On that drill, 32 trials, the hub read:

| Reading | Old balance | `balance/feet` | Target |
| --- | --- | --- | --- |
| Stubs a trial | 1.66 | 0.25 (−1.41 ± 0.35) | none: not met |
| A swing's lift, cm | 4.04 | 5.22 (+1.18 ± 0.16) | at least 5: met |
| A trial's least lift, cm | 0.62 | 2.91 (+2.28 ± 0.38) | |
| Falls | 1 of 32 | 3 of 32 (+0.06 ± 0.06) | no more: within its error |
| The twist at a stop | 35.4° | 13.4° (−22.0 ± 6.1) | step 3's, under 10° |

In his bouts (`e73f8c6ea`, the same 110) it trades stubs for falls, so step 2 is not met:

| A bout | Old balance | `balance/feet` |
| --- | --- | --- |
| Stubs | 1.26 ± 0.12 | 0.74 ± 0.10 (−0.53 ± 0.16) |
| Falls with nothing touching | 0.118 ± 0.036 | 0.236 ± 0.043 (+0.12 ± 0.06) |
| Swings that stay on the ground | 654 of 14,713 | 342 of 14,198 |

The other side of each bout reads the same way (stubs 1.11 to 0.67, those falls 0.091 to 0.264).
What is read of why since (the old balance's bouts, `4b53d0a2c`, and the run drill):

- **The foot does not follow its path.** At mid-swing the path asked the sole's lowest corner
  5.3 cm up in the swings that stayed down and 5.0 in those that rose; it reached 0.4 against 4.5.
  The path is neither late nor low, and the body does not sink.
- **A straight knee at the lift goes with it and does not make it.** The swings that stayed down
  began on a knee of 23° against 39°. Holding the foot down until the knee bent (`9f1c7be3d`) felled
  23 of 32, and bending it sooner (`ef2c78bd0`) read 2.28 stubs a trial; both are reverted.
- **The floor's falls come as the walk asked jumps**, 0.70 m/s in the half second before against
  0.31 for all swings, on a long catching step: a 0.3 s step follows a jump less well than a
  0.2 s one. The old balance's falls look the same.
- **A catch's quick swing is not under the floor** (`BALANCE_RECOVERY.fast`, 0.2 s): of the 262
  swings left at 0.2 s on `balance/feet`, 68 stay down.

- **The swing's time decides it, and the stride's crouch and transfer do not.** On `balance/feet`
  the run's stride swung in 0.3 s, its crouch and transfer kept, stays down 1.75 % of the time
  (242 of 13,820); balance's own 0.3 s swings on the old balance, 1.7 %.

Not read yet: what the floor does between 0.2 and 0.3 s, and why a quick swing is not followed
(whether the solve asked the foot to rise, whether the ground still bore it, whether the leg was
at its strength). When the old
balance goes, a swing's time is said once: the run's stride asks 0.2 s (`run.json`) and
`balance/feet` swings it in 0.3. A change the hub keeps on the drill is read in these bouts before
the next builds on it: the drill stands in for them on stubs, not on falls.

## Steps

Each of steps 2 and 3 is its own hub task, opened in this order, judged first on the drill
measures (minutes), then a look. Its status opens with whether its fault measurably improved,
against its target.

1. **The hub reads the feet in drills**, every measure this plan judges by, built once. In every
   drill trial, as the lapses count them in bouts: falls with nothing touching, stubs (a foot
   sliding past 0.25 m once down), each landing's distance from its step's aim, walking backwards
   when going forwards. New, in drills and in bouts: the swing foot's lift at its middle in cm,
   the time and the steps from a stand to the speed asked, the steps and the distance from a stop
   asked to standing, and the twist off the facing at a stop. A task is judged by them, and may be
   judged on a named drill, not only its variation's. Read for the man on the old balance first,
   in his drills and in his mirror's bouts: its baseline. A drill has to show the fault it is
   judged on: where the old balance stubs in bouts and in no drill, the bouts' landings say where
   (what his Mind was running, where balance was in its step), and that case joins the drill
   before step 2 opens.
2. **He stops stubbing** (the swing piece, or the piece the first reading names). The first
   reading is what a stub is: each of the baseline's by the foot's part as it slid (swinging, or
   bearing throughout), whether the foe touched him in the second before, and whose step it was
   (balance's own, a strike's, or the run cycle's, whose feet no balance places). This step's are
   the stubs of balance's own steps with nothing touching; the kind with the most of them joins
   the drill, and for it the path the step asks is read against the path the foot takes. Target:
   none of that kind in the drill that shows it, no more falls than the old balance.
3. **One step rule** (the step piece): the eight become one, step where the body must land to go
   on at the speed asked, or to stop (the capture point), so starting, walking, stopping and
   catching a shove are one rule with different targets. Target: no more falls than the old
   balance in its drills, a walk stopped within two steps (3.2 now), its twist under 10° (17.8
   now), a start from a stand no slower than the old balance at each pace asked, step 2's targets
   kept. Quick-start's lean, a Walk setting the warrior
   alone holds, becomes how every walk starts if the drills read it no worse for the rogue's and
   the skeleton's walks, and goes if not; either way the setting goes.
4. **A look, then his bouts.** Before them the hub measures the new variation's walk envelope and
   stops, which the Mind prices travel by. The bouts are step 1's baseline played again with
   `balance/feet` in the old balance's place, rating nothing. Target: fewer stubs a bout than the
   old balance by more than twice the error, no more falls with nothing touching. Then the mirror
   once, to show no bout worse. It waits on two things of the owner's: a trade for the task (with
   none the hub's mirror asks that its fights be better, which a change to the feet may not show),
   and a panel that builds (every fighter of the record names a variation the cleanup deleted).

Done when steps 2 and 3 meet their targets in the warrior's drills and step 4 its own in his
bouts. The old balance goes on the owner's word.

Not in this plan: the walk's crouch, its pace and its ankle, which are
[the push-off's](2026-12-11-push-off.md); the run, which is
[the locomotion skills'](2026-12-11-locomotion-skills.md); a strike that steps into its punch and
bracing, each its own after them. The last look's other faults (a shuffle with the feet together,
feet set on end, a straddle turning, the back step folding, an irregular rhythm) are read again at
step 4's look, and each that remains is recorded in the approaches.
