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
The falls come where the floor lengthened a 0.2 s swing: the stride's pace, crouch, transfer and
handover were set for 0.2 s. The run's stride differs from balance's own in three settings at
once (swing 0.2 s against 0.3, transfer 0.04 s against 0.08, crouch 0.15 m against 0.1), so which
of them keeps the foot down is not read; the next reading is the path the swing asks against the
path the foot takes, with the knee as the swing begins. A change the hub keeps on the drill is
read in these bouts before the next builds on it: the drill stands in for them on stubs, not on
falls.

The old balance in the man's walk drill, 32 trials (the look `fad505708264`):

| Reading | Old balance |
| --- | --- |
| Stubs, falls | 1 trial of 32 each |
| A swing's lift at the sole's lowest corner, cm | 4.81 ± 0.50; a trial's least 3.18 ± 0.27 |
| A start from a stand | 0.83 ± 0.11 s over 1.2 landings, 0.335 ± 0.008 s on both feet before the first lift |
| A stop | 3.2 ± 0.3 landings over 0.61 m |
| The twist at a stop | 17.8 ± 4.5° |

- **A swing's lift is read at the sole's lowest corner.** At the drill's one stub the sole's middle
  read 2.8 cm and its lowest corner 0.4: a foot pitched down drags with its middle up.
- **The drill does not show the bouts' fault.** Its one stub is a step catching a shove.
- **Its look does not pass**: a crouch, a shuffle at 0.5 m/s with the feet together, a stop that
  keeps stepping, a turn on the spot that falls. Its steps come every 0.366 s against a person's
  0.45 to 0.85.

The old balance in bouts: the Warrior as the game holds him against himself, 110 bouts, their feet
recorded and nothing rated (`POST /lapses`, `f4e86701e`):

- **He stubs 1.26 ± 0.12 times a bout** on one side and 1.11 ± 0.12 on the other, and falls with
  nothing touching 0.118 ± 0.036 times.
- **Five stubs in six are a dragged swing**: a swing of balance's own that reached its middle with
  the ground still bearing its foot, the sole's lowest corner 0.4 cm up (218 of 261). One swing in
  twenty is such (654 of 14,713): asked 5 cm, it reaches 0.8 at its highest and does not end
  early.
- **A swing's time decides it.** Asked in under 0.25 s, 9.8 % stay on the ground; asked in 0.29
  to 0.35 s, 1.7 %, in every activity. Seven in ten of the grounded swings are 0.2 s ones, a
  stride's or a catch's. They began unloaded (0.27 of the ground's force on the swinging foot
  against 0.32), and the hip can swing the leg in that time; the foot does not rise. Which part
  of the swing fails is not read.
- **A blow or a clash does not tell the stubs apart**: one came in the second before 64 % of them
  and 79 % of lesser slides.
- **They come in short walks toward the foe and in holds**, on balance's own steps (81 %), at
  walking paces: the Mind's travel to a strike, asked again five times a second, has the most, a
  hold next. No drill of his shows one but a shove's catch.
- **His bouts ask no start above 1.0 m/s**, nine in ten of them 0.3 m/s or less and most
  mid-stride. From a stand the drill reads 0.9 m/s in 1.2 s over two landings and 1.39 m/s in
  1.4 s over three, the first 0.31 to 0.39 s on both feet.
- **His stops in bouts take 2.4 landings over 0.25 m and twist 45°** (97 stops), 41° where the
  heading asked moved under 10°.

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
