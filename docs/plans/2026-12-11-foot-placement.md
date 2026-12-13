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

Step 1 is done, step 2 is met at its kept change by its target as the owner reworded it
(2026-12-13), and step 3 is under way. The hub reads the feet in drills and bouts by one
reader (`src/evaluation/feet.ts`); the new variation is `balance/feet`, empty yet (`c0d26d629`);
step 2's task is `man-balance-feet-mxjzhzvp`, on the man's run cell, where he walks up to his run.
That drill shows the fault: 1.66 ± 0.30 stubs a trial on the old balance, a trial's least lift
0.62 ± 0.18 cm, where his walk drill showed one stub in 32 trials.

Step 2's change so far: `balance/feet` swings a foot in no less than 0.225 s
(`BalanceTuning.least`), a walk's step whatever stride a gait asks (`ef7d864ed`) and a catch's
(`508cae637`). The floor's value was read in his bouts, the same 110 at each, the two bodies of a
bout apart:

| The floor | Stubs a bout | Falls with nothing touching | Swings that stay down |
| --- | --- | --- | --- |
| None, the old balance | 1.26 ± 0.12, 1.11 ± 0.12 | 0.118 ± 0.036, 0.091 ± 0.028 | 654 of 14,713 |
| 0.225 s (`31dccab6f`) | 0.83 ± 0.11, 0.68 ± 0.09 | 0.109 ± 0.030, 0.127 ± 0.034 | 502 of 14,721 |
| 0.25 s (`b53480978`) | 0.71 ± 0.11, 0.60 ± 0.09 | 0.200 ± 0.044, 0.136 ± 0.033 | 511 of 14,346 |
| 0.3 s (`508cae637`) | 0.57 ± 0.09, 0.52 ± 0.08 | 0.264 ± 0.048, 0.200 ± 0.038 | 261 of 13,984 |

At 0.225 s the stubs are down a third (−0.44 ± 0.16, −0.43 ± 0.15) and those falls no more
(−0.01 ± 0.05, +0.04 ± 0.04); past it the falls rise with the floor. On 111 bouts at other gaps
than it was chosen on it holds: stubs 1.24 and 1.14 to 0.69 and 0.79
(−0.55 ± 0.14, −0.34 ± 0.16), those falls 0.099 and 0.117 to 0.081 and 0.144. On the run drill at
0.225 s the hub reads 0.375 ± 0.12 stubs a trial against 1.66, falls 1 of 32 against 1, and a
twist at a stop of 26.9 ± 3.2° against 35.4°, which is step 3's baseline; the twist falls as the
floor rises, to 13.4° at 0.3 s. Six of the eight stubs left there at 0.3 s came on the run
cycle's own steps, which are not this step's. Step 2's target is the reading its change gave
(below), no longer none: keeping it is step 3's.

What is read of why since (the old balance's bouts and the run drill):

- **The foot does not follow its path.** At mid-swing the path asked the sole's lowest corner
  5.3 cm up in the swings that stayed down and 5.0 in those that rose; it reached 0.4 against 4.5.
  The path is neither late nor low, and the body does not sink.
- **A straight knee at the lift goes with it and does not make it.** The swings that stayed down
  began on a knee of 23° against 39°. Holding the foot down until the knee bent (`02cc14b8a`) felled
  23 of 32, and bending it sooner (`2c28a5229`) read 2.28 stubs a trial; both are reverted.
- **The floor's falls come as the walk asked jumps**, 0.70 m/s in the half second before against
  0.31 for all swings, on a long catching step: a 0.3 s step follows a jump less well than a
  0.2 s one. The old balance's falls look the same.

- **The swing's time decides it, and the stride's crouch and transfer do not.** On `balance/feet`
  the run's stride swung in 0.3 s, its crouch and transfer kept, stays down 1.75 % of the time
  (242 of 13,820); balance's own 0.3 s swings on the old balance, 1.7 %.

- **The foot lifts unloaded and is then pressed down.** The ground's push on the swinging foot
  (`452d2189b`) is 0.02 of his weight at the lift in the swings that stay down and 0.01 in those
  that rise; by the swing's middle it has reached 0.11 at the median and 0.68 at the 90th
  percentile in the first, 0.01 in the second. The weight was where the command thought.

- **The swing asks the foot up and the solve gives the knee next to nothing.** In every 0.2 s swing
  the swing asks the sole up at about 43 m/s² (`e120fea94`), in those that stay down as in those
  that rise. The command's ceiling on the knee's motor is 0.05 of its strength in the first and
  0.08 in the second, and the knee pulls at it; the hip pulls 0.33 of its strength, past it in a
  quarter of them. Balance asks the swinging foot to bear nothing. A foot that rises is lifted by
  the hip and the pelvis, not the knee; one that stays down is pressed by them.
- **On the run drill balance's own swings stub a tenth as often**: 0.125 ± 0.074 times a trial at
  0.225 s against 1.281 ± 0.23 on the old balance; the run cycle's steps stub 0.25
  and 0.375.
- **The solve trades the swing away for the root.** A limb's point weighs 1e-4 in it and the root's
  aims 1 (`WEIGHT`, `solve.ts`). Weighing the swinging foot 10 and 100 times a limb's point read
  1.09 own stubs a trial with 6 of 32 down, and 0.41 with 10 down (`15534d17a`, `dc1b3272c`): both
  reverted. Turning the trade toward the foot takes what holds him up.

- **It is the swing's time, not what the swing asks.** A quick swing given a lower lift, so that
  it asks its sole no more rise than balance's own walk does (2.2 cm at 0.2 s, `1484f3c82`), read
  1.09 ± 0.36 own stubs a trial on the run drill, near the old balance's 1.28: reverted.
- **The swings that stay down follow a walk asked that jumped**, as the falls with nothing
  touching do: it changed 0.82 m/s in the half second before against 0.34 for those that rose,
  the step 63° off his facing against 40°, and the whole leg driven less (the swing hip's flexion
  0.23 of its strength against 0.47, the bearing hip 0.36 against 0.53).

- **A walk whose ask jumps fells him with nothing touching.** The man's `balance` cell (`5ff59413b`)
  asks a walk 60° to one side then the other, every 0.5 s, at 0.4 and 0.8 m/s, his facing held:
  7 of 32 trials down on the old balance and 5 at the floor, the same within error. It shows few
  stubs (0.16 and 0.28 own a trial), and his walk cell shows neither fault (0.03 own stubs a
  trial). Taking the centre's errors up more slowly (`track` 0.3 s, `746772168`)
  read the same on the run drill and is reverted.

- **A swerve's fall is a long crossing step.** The last swing before each (`06c8e80ba`) reached
  about a metre, 15 to 139° off his facing, begun with the capture point already past the bearing
  sole on its own side, the side the swinging foot reaches only by crossing. On the old balance
  four of the seven stayed on the ground; at the floor all five rose and he went down all the
  same. Six of the old balance's seven follow the larger jump, 1.39 m/s. The planned pace follows
  the ask at the stride's `accel`, 2.5 m/s², whichever way it turns (`paceToward`).
- **Stops on that cell**: 3.77 ± 0.23 landings and a twist of 31.3 ± 7.6° on the old balance,
  3.14 ± 0.25 and 16.6 ± 3.1° at the floor.

- **Two faults, each with its own jump.** Of balance's own swings in the old balance's bouts
  (the reading `eb2b0946f`), by what the walk asked had done by 0.5 m/s or more in
  the half second before:

  | The walk asked | Swings | Stay down | A fall with nothing touching within 1 s |
  | --- | --- | --- | --- |
  | Jumped along his facing (a start, a reverse) | 916 | 20.3 % | 0.00 % |
  | Jumped sideways | 891 | 6.4 % | 0.90 % |
  | Jumped to a stand | 1,005 | 8.9 % | 0.10 % |
  | Steady | 10,369 | 1.7 to 3.1 % | 0.03 to 0.08 % |

  The stubs are the jumps along his facing, which the run cell plays; the falls are the sideways
  jumps, which the `balance` cell plays, and 22 of 24 came in a catch. Which side the ask jumped
  to does not tell them (0.75 % toward the bearing foot's side, 1.02 % toward the swinging
  foot's): the ask flips each half second.
- **The falls are the steps lifted with the body already going past the bearing foot's far side.**
  One own step in twenty lifts with the capture point there (663 of 13,181), and 2.4 to 2.7 % of
  those are followed by a fall with nothing touching, against 0.05 to 0.1 % of steps lifted with
  it between the feet. On one foot the pendulum pushes the centre only away from that foot, and
  toward its far side by no more than the sole is wide. The swinging foot must then cross: its
  step lands short of where the centre is going, he stands 0.05 s, and a catch of 0.9 m crosses
  and goes down (50 of the 53 falling catches began from a stand, against 41 % of those that
  held). The swings that stay down peak elsewhere, with the capture point between the feet.

The mend this names: a step that lifts with the capture point past the bearing sole's far side is
set down short beside it, and the other foot steps out on the side he is going; or the planned
pace's turn toward the bearing side is held to what that sole gives. The first, decided as the
step is planned (`lead`, `e79d5fb2b`), moved neither reading and is reverted: 3 of 32 down on the
`balance` cell against the floor's 5, falls with nothing touching 0.102 a bout over both samples
against 0.115, and the steps lifting with the capture point past the bearer still 5.2 % of them.
The shift after the plan carries the capture point out, so the moment that matters is the lift.

A falls mend is judged first on what it is to change, counted in thousands: the share of own
steps lifting with the capture point past the bearer's far side, and the catches begun from a
stand. The falls themselves are too few to tell a halving in 32 swerves or 111 bouts, so the
`balance` cell now plays its 0.8 m/s swerves alone over 32 seeds, 128 trials (`702ecbcf5`), and
the bouts' falls are read over both samples as one.

The same rule looked at until the foot lifts (`lead`, `90fa41e73`) mends the swerve, does not
show in his bouts and fells him on the run cell (7 of 32 down against the floor's 1, own stubs
0.50 a trial against 0.125). It comes off `balance/feet`; the setting stays in the code:

| 128 swerves | Old balance | The floor | The floor and `lead` |
| --- | --- | --- | --- |
| Trials down | 50 | 44 | 18 (−0.203 ± 0.044 a trial) |
| Balance's own stubs a trial | 0.61 | 0.57 | 0.27 |
| A stop's landings, its twist | 3.64, 31° | 3.83, 33° | 3.61, 31° |

| 332 bouts, both bodies | The floor | The floor and `lead` |
| --- | --- | --- |
| Falls with nothing touching | 0.120 | 0.130 |
| All falls a bout | 0.306 | 0.405, about 2.2 errors worse |
| Stubs | 0.75 | 0.85 |

In bouts the rule seldom fires (the steps a foot takes twice running go from 5.2 to 5.8 %): it
looked at a walk's step in its shift alone, and swapped at any distance past what the ankle
holds, which is what it cost the run cell.

- **Crossing is a fight's fault, few in count and deadly a step.** Read across his facing as a
  foot lifts (`11bb8b1c3`, the floor's bouts at a third set of gaps), 155 of 13,934 own steps
  lift with the capture point past the bearing sole away from the swinging foot. They carry 38
  of about 147 falls and 15 of the 43 with nothing touching: of the 45 lifted more than 0.1 m
  past it, 26 are down within 1.5 s; of the 110 at 0.03 to 0.1 m, 12; of the 13,327 lifted with
  it between the feet, 0.7 %. They are wide stances (the swinging sole 0.61 m across from the
  bearer), a third of them the step after a catch, and fewer than half in his travel (70 "run
  to", 31 a punch, 22 a hold, 19 a quick start). Read along the line between the soles, as
  first, the same count mixed in his strides fore and aft, which are not this fault.
- **A planned pace that follows the ask at 0.75 m/s² cuts his stubs and falls in bouts and makes
  him slower off the mark** (`follow`, `d2b2ceb3e`; three samples beside the floor's): stubs 0.754
  a side to 0.518, each sample lower; all falls 0.306 a bout to 0.249; falls with nothing touching
  0.120 to 0.119; stops no worse (1.8 landings, 0.13 m against 0.16). A start asking 0.5 m/s or
  more takes 1.07 s and 3.1 landings against 0.80 s and 2.35. At 1.5 m/s² (`72c651036`) nothing
  moved. It acts on catches broadly (after a jump along 5.5 % of swings against 8.6), not on the
  swings that stay down after a jump (14 % against 15). On the run cell own stubs read 0.219 a
  trial against the floor's 0.125, inside the error.
- **On the swerve it stops the falls by not chasing.** The cell now reads how far he went the way
  asked against how far the walk asked would take him (`held`, `72701cccc`). Over its 128:

  | `balance/feet` | Down | `held` | A start, s |
  | --- | --- | --- | --- |
  | The floor (`a2653ec33`) | 44 | 0.191 ± 0.007 | 2.8 |
  | Following at 1.0 m/s² (`7687bd7b4`) | 34 | 0.167 ± 0.004 | 6.2 |
  | Following at 0.75 m/s² (`74c476418`) | 4 | 0.144 ± 0.002 | 6.0 |

  Trial by trial 0.75 m/s² reads falls −0.31 ± 0.05 and `held` −0.046 ± 0.007, a quarter of the
  floor's. So it is not step 3's mend. Whether it is kept for what it does in bouts is decided
  by a fight: the Warrior with it against the Warrior at the floor alone.
- **Against the old balance the floor stubs less, falls as often and wins a little less.** The
  Warrior on `balance/feet` at the floor against the Warrior on the old balance, the three gap
  sets from both sides, 666 bouts (on `9668d7cff`'s code):
  306 won, 360 lost, 0.459 ± 0.019 a bout against 0.5 even (0.464, 0.455, 0.460 by set), inside
  the owner's 0.05 and 2.1 errors under even, the error taken over the 333 gaps, each played
  from both sides.

  | A bout | The floor | The old balance |
  | --- | --- | --- |
  | Stubs | 0.80 ± 0.04 | 1.15 ± 0.05 |
  | Falls | 0.360 ± 0.023 | 0.381 ± 0.024 |
  | Falls with nothing touching | 0.153 ± 0.015 | 0.150 ± 0.015 |
  | Life taken | 0.672 ± 0.010 | 0.691 ± 0.010 |
  | `held` | 0.198 ± 0.008 | 0.155 ± 0.007 |
  | A start asking 0.5 m/s or more, s | 0.81 ± 0.01 | 0.79 ± 0.02 |

  What differs in those bouts past twice its error: the floor lands the first blow in 0.451 ±
  0.016 of the bouts where one side does (the old balance first by a median 0.10 s; the floor
  scores 0.557 landing first and 0.399 landed on first), and it throws 0.53 ± 0.21 and lands
  0.50 ± 0.19 strikes a bout fewer of about 23 and 18. A strike does as much, he is hit no more
  and long bouts are lost no more than short ones. Why he is later to the first blow is not read.

  On the timings the bouts hold he is level with the old balance (first lift, seconds to pace,
  first strike begun); his steps ask 0.3 m more ground by 3 s. Where the two bodies are over
  the first seconds is not kept, so the closing is not read.
- **With following at 0.75 m/s² he fights the old balance even and falls a third less.** Played
  as a variation of its own to be read on the floor's code (`balance/follow`, `e6300a4b5`), 666
  bouts against each, errors over gaps:

  | A bout | Following | The old balance | Following | The floor |
  | --- | --- | --- | --- | --- |
  | Score | 0.493 ± 0.019 | | 0.474 ± 0.019 | |
  | Stubs | 0.467 ± 0.030 | 1.083 ± 0.049 | 0.492 ± 0.032 | 0.790 ± 0.041 |
  | Falls | 0.240 | 0.336 | 0.254 | 0.350 |
  | Falls with nothing touching | 0.099 | 0.122 | 0.098 | 0.119 |
  | Seconds lying | 4.49 | 5.84 | 4.61 | 6.59 |
  | `held` | 0.181 | 0.173 | 0.183 | 0.174 |
  | A start asking 0.5 m/s or more, s | 1.12 | 0.80 | 1.09 | 0.86 |

  Falls are fewer by 0.096 ± 0.024 against the old balance and 0.096 ± 0.027 against the floor;
  falls with nothing touching by 0.023 ± 0.017, not told apart. He lands the first blow as often
  as the old balance (0.508 ± 0.017) and in bouts holds the ask as well. His first start is
  slower by 0.40 ± 0.04 s. Between following and the floor the score is not told apart: +0.034 ±
  0.027 through the old balance, −0.026 ± 0.019 directly.
- **Following at 0.75 m/s² is in `balance/feet`** (`416ee9312`; the variation added to read it
  is gone): the first change to cut his falls in bouts, at an even score. Its cost is the start,
  which step 3 owes back. The fighter on `balance/feet` keeps its id, so its bouts before that
  commit are the floor's and `option-tuned-d0fae2`'s are what it is now.
- **With following, a fall starts one ordinary step before its crossings.** His side of the
  1,332 bouts above: 329 falls (0.247 a bout), 131 with nothing touching (0.098). Lifts with the
  capture point past the bearing sole across by 0.1 m are 0.58% of 90,474 and 72% go down within
  1.5 s, but nearly every fall ends an unbroken run of such steps and catches (117 of the 131
  untouched, a median 3 steps from 0.90 s before; 186 of 198 touched, 2 steps from 0.53 s). The
  step before an untouched run is no catch: the capture point midway along the feet and 0.11 m
  to the swinger's side, 0.36 m long, the walk asked at 0.10 m/s having changed 0.37 m/s over
  its window; by the next lift the capture point is a median 0.16 m past the sole just landed.
  His Mind was then running the run gait in 38 of the 117, holding in 21, a staggered walk in
  20.
- **What decides it is how far the capture point lies outside the sole just landed.** Of 75,234
  ordinary own steps, read at the next lift against the landed sole's outer edge: inside it,
  17 runs to a fall in 70,446 steps; 0.05 to 0.1 m outside, 45%; 0.1 to 0.2 m, 77%; over 0.2 m,
  95%. Every step that starts an untouched run is balance's own, the run gait's included. At
  their lift those steps aimed as far past the capture point as ordinary ones (a median 0.20 m
  against 0.15) and began with it further across (0.15 m against 0.06); by the next lift it had
  gone 0.26 m further against 0.08.
- **Those steps are aimed short of where the pendulum foresaw the capture point.** With each own
  step's aim, landing and foreseen point kept (`b6bdf83fd`), in 666 more bouts against the old
  balance (falls 0.240 a bout against 0.336, as before): in the 106 steps that left the capture
  point outside the new sole it came to where the pendulum put it from the lift (a median 0.02 m
  short of it), the sole reached its aim (0.02 m short), and the aim was 0.09 m short of the
  foreseen point (quartiles −0.04 and 0.38). Over all 37,721 ordinary steps a fall run begins
  in 0.8% or fewer where the aim is past the foreseen point, 3.8% where it is short by up to
  0.05 m, 15% by up to 0.1 m and 58% by more. Those aims are about 0.6 m across from the bearing
  foot with a 0.30 s swing.
- **The leg's reach cuts those aims during the swing.** With the landing a walk's step wanted
  before reach drew it in kept (`c35619ef0`), 195 of 208 such steps were cut, by a median
  0.22 m: the landing wanted, 0.84 m across, lay past the pendulum's point at 0.71. At the lift
  the plan put the capture point at 0.46 m, within reach. The second kind is another fault:
  reach cut 24 of its 226.
- **The hub drills a fault from its own moments** (`ba4576ea0` and after; `POST /moments`,
  `POST /drills`, `GET /moments`): it plays a fighter's bouts, keeps the save a second before
  each own step of a named kind (`MOMENT_KINDS`, `src/evaluation/feet.ts`), and plays each on for
  4 s on the working tree. The first set is 545 moments of 1,200 bouts (218 of the first kind,
  327 of the second), 224 s a drill; on the code that kept them all 545 bring their step back.
- **A drill credits a change only from where the change first acts.** Nudged by 1 mm/s, or by
  1 µm/s, as the save loads, the unchanged code falls in 0.17 of the first kind's moments against
  the exact replay's 0.63, and the kept step comes again in a tenth of them: play from a save
  scatters at any size of difference a second on. Nudged as the kept step lifts it falls in
  0.64. So a drill is read against the null nudged where the change first parts from the
  replay, moment by moment (`parted`, `9268325fd`), and a change that acts before the fault is
  read in bouts, by its rate a step. Falls a moment by where the null is nudged:

  | Nudged | The first kind | The second |
  | --- | --- | --- |
  | As the save loads, a second before | 0.169 | 0.148 |
  | 0.5 s before the lift | 0.343 | 0.219 |
  | 0.25 s before | 0.520 | 0.241 |
  | At the lift | 0.643 | 0.241 |
  | At the landing | 0.651 | 0.253 |
  | The exact replay | 0.633 | 0.248 |

  The first kind is decided over the step before and its own swing; the second by a quarter
  second before, and half of it a half second before.
- **A walk's step that reach cuts lands sooner: on the drill, not yet in bouts.** The step under
  way lands at the longest time left at which the leg reaches its landing, the whole swing no
  shorter than `least`; it is the rule a catch already has, and a setting `balance/feet` alone
  holds (`sooner`, `b8283cfb3`; the fingerprint moves no case). Each moment set beside the
  null nudged where the mend parted from the replay, the first kind's moments fall less by
  0.267 ± 0.030 and with nothing touching by 0.098 ± 0.024; the second kind's by 0.039 ± 0.017,
  its own runs unmoved; stubs are not told apart (−0.017 ± 0.023). A first drill played with
  the rule in the shared step, the foe's too (`d6850eb05`), read more on the second kind and on
  stubs and is withdrawn. By arithmetic a swing at the floor reaches the pendulum's point in 61
  of 114 such steps.
- **In bouts landing sooner halves the first kind and its falls, and balance's own swings stub
  more.** The same pairing as following's 666 bouts against the old balance, played again with
  the setting (`b8283cfb3`), errors over gaps:

  | A bout | Before | With it | Change |
  | --- | --- | --- | --- |
  | Score | 0.493 ± 0.020 | 0.503 ± 0.021 | +0.010 ± 0.029 |
  | Falls | 0.240 | 0.183 | −0.057 ± 0.027 |
  | Falls with nothing touching | 0.099 | 0.084 | −0.015 ± 0.017 |
  | Falls touched | 0.141 | 0.099 | −0.042 ± 0.020 |
  | Seconds lying | 4.49 | 3.23 | −1.26 ± 0.59 |
  | Steps of the first kind | 0.171 | 0.092 | −0.080 ± 0.021 |
  | Their runs, untouched and touched | 0.044, 0.059 | 0.021, 0.027 | −0.023 ± 0.010, −0.032 ± 0.012 |
  | Steps of the second kind | 0.273 | 0.245 | −0.029 ± 0.032 |
  | Their runs, untouched and touched | 0.036, 0.023 | 0.032, 0.018 | not told apart |
  | Stubs | 0.467 | 0.521 | +0.054 ± 0.048 |
  | Stubs of balance's own steps | 0.306 | 0.381 | +0.075 ± 0.039 |

  The old balance in those bouts falls 0.326 times and, in following's, stubbed 1.083. `held`,
  the starts, the stops, the twist and who lands first are as they were. The setting stays in
  `balance/feet`; what it owes back is its own steps' stubs.
- **The rule acts thirty times as often as its fault.** With each swing's whole time kept
  (`ec2c22c72`), the same bouts: 2.62 steps a bout land sooner, by a median 0.07 s, against the
  0.092 of the first kind; 1,659 of the 1,746 are ordinary steps reach had cut. Those swings
  stub at 1.4% in 0.225 to 0.25 s against 0.5% as planned, 17 stubs in all and 15 of them
  struck; the two swings after one stub with nothing touching at 2.8 in a thousand against
  1.0. That is about 7 of the 22 more untouched own stubs (32 to 54); the rest, struck or
  elsewhere, is within the error.
- **Narrowing the rule gives up falls and buys back no stubs: it stays as it is.** Read on the
  set kept before the rule (545 moments, each margin beside the rule off on the same code), the
  rule acting only where the plan puts the capture point past the landing by a margin:

  | Margin, m | Falls, first kind | Falls, second kind | Stubs, first and second |
  | --- | --- | --- | --- |
  | Any cut step (as it is) | −0.312 ± 0.034 | −0.070 ± 0.018 | −0.028, −0.113 ± 0.032 |
  | 0 | −0.248 ± 0.031 | −0.052 ± 0.013 | +0.018, −0.064 |
  | 0.05 | −0.225 | −0.043 | +0.041, −0.034 |
  | 0.15 | −0.202 ± 0.030 | −0.012 ± 0.007 | +0.050, −0.003 |

  It decides at the step's first re-aim, 0.01 s after the lift. So the steps it lands sooner
  beyond its fault are not waste, and the drill shows no stub cost; the margin, a setting added
  to read this, goes (`edb3814c4`).
- **Over six gap sets landing sooner cuts his falls by a third and his stubs are as they
  were.** With and without the setting against the old balance, gap sets 110 to 115, 1,350
  bouts a side: falls 0.266 to 0.183 (−0.083 ± 0.021), with nothing touching 0.107 to 0.081
  (−0.026 ± 0.014), seconds lying 4.72 to 3.21, the first kind's runs 0.044 to 0.018 untouched
  and 0.064 to 0.027 touched; the score +0.015 ± 0.023; his own stubs +0.019 ± 0.031 and all
  stubs +0.004 ± 0.039. The rise of the first three sets was those sets' (−0.037 ± 0.041 on
  the other three).
- **What the rule does not reach is beyond the leg in any swing.** Of the 130 steps of the first
  kind left in 1,200 bouts with it: 65 were cut, landed sooner and were still outside (44 fell),
  cut short by a median 0.24 m; 39 were cut and not landed sooner (25 fell); 26 were not cut
  (8 fell). With it a bout holds 0.021 untouched and 0.027 touched runs of the first kind, and
  0.032 and 0.018 of the second.
- **The second kind is lost at the side-step itself, which balance chooses.** 163 such steps in
  666 bouts, 33 running to a fall (21 with nothing touching). The walk asked nothing to the
  side and a pace near zero, his Mind holding in 11 of the 33; the step comes from a weight
  shift, lands where it was aimed, and is 0.60 m long against 0.39 in those that go on, leaving
  the capture point 0.59 m toward the other foot against 0.39. In 21 runs the catch that
  follows aims at the leg's limit, 0.91 m across, with the pendulum putting the capture point
  at 1.28; in 12 the same foot steps back in and he goes over the other way. A drill at the
  0.5 s lead keeps 0.80 of this kind's falls under its null, so it can credit a mend there.
- **The second kind is what follows the first: one fault, a landing that leaves the capture
  point outside its own sole.** Of 15,196 own steps lifted from a shift at a pace asked near
  zero, a run to a fall begins in 61% of the 36 lifted with the capture point more than 0.1 m
  past the bearing sole on its far side, 21% of the 48 at 0.05 to 0.1 m, 5.8% of the 225 up to
  0.05 m, and under 1% of the rest: the crossing read at the start of this plan. The shift does
  not carry it there (it moves it 0.06 m): the bearer's own landing, the step before, left it
  0.10 m outside, aimed 0.11 m short of the pendulum's point, and 14 of those 31 landings were
  catches, which the first kind did not count. The far foot, whose turn it is, cannot reach
  under him. A mend at that lift would be `lead` again, which lost in bouts; the mend is the
  landing before. For a walk's step landing sooner acts; for a catch nothing does yet.
- **Most of his falls with nothing touching begin at a catch that lands outside.** Of 2,734
  catches in those 666 bouts (4.11 a bout), 116 leave the capture point 0.05 m or more outside
  their sole, 0.174 a bout; 75 begin a run to a fall, 61 with nothing touching, 0.092 a bout
  beside 0.084 such falls and four times the walk's 0.021. By how far outside: 34% of those at
  0.05 to 0.1 m, 69% at 0.1 to 0.2 m, 92% beyond. The catches that run to a fall are aimed
  0.39 m short of the pendulum's point, 0.86 m long, begun with the capture point 0.50 m
  across from the bearer. And every catch, falling or not, lands 0.13 m short of its own aim,
  where a walk's step lands on it.
- **A catch's swing is cut off before its foot is at its place.** With each step's planner, its
  real time and its aim through the swing kept (`cf8b80ae1`), 666 bouts: the recovery steps
  that land outside (0.155 a bout, 57 untouched runs) have an aim that stands still over their
  last 0.05 s and land 0.16 m short of it along their own line, 0.02 m off it, having taken
  0.77 of their time. A catch ends as its sole meets the ground from 0.8 of its time, where its
  path is 0.92 of the way; a walk's step takes 0.93 to 0.96 of its time and lands on its aim.
  That is 0.16 m of the 0.39 m those catches are short of the pendulum's point; the rest is
  reach. The mend is the foot at its place by the time it may land, as a setting feet holds.
- **On the drill that mend halves the catches that land outside and earns no fall: such a
  catch is mostly a fall already under way.** A kind for it (`caught`, `1c7f3de6a`), 253
  moments of 1,200 bouts. Of the replay's falls its nulls keep 0.39 nudged a second before the
  catch's lift, 0.79 at 0.5 s, 0.89 at 0.25 s, 0.96 at the lift: more are decided between a
  second and half a second before the lift than after. The way eased over the time the foot
  may land in and the aim's pendulum run to that time (`reaches`, not committed) take 0.82
  catches landing outside from a moment, and over all moments beside the null at the lift
  read −0.157 ± 0.037 falls with nothing touching, which over-credits them: in the 100
  moments where the mend first parts from the replay at the kept catch, it falls in 0.59 and
  untouched in 0.26, against that null's 0.54 and 0.29. In bouts it is far worse and is out,
  nothing of it committed: 1,350 a side at gap sets 110 to 115 beside feet as it stands,
  falls 0.183 to 0.470 (+0.287 ± 0.024), with nothing touching 0.081 to 0.262, seconds lying
  3.21 to 8.60, the score −0.064 ± 0.022. The catches go from 4.28 to 7.21 a bout, 1.55 of
  them planned longer because the leg cannot carry the way in the shorter time, and a longer
  catch lands later. What decides these falls is read next from the falls themselves: a kind
  `fall` kept 3 s before each, and for each the lead its nulls still keep it from
  (`4602217d4`).
- **His falls with nothing touching are settled a second or more before he is down.** 106 of
  them kept 3 s before each from 1,200 bouts (`4602217d4`, `83fbb1795`); a fall is recorded as
  a segment but his feet and hands meets the ground. Nudged by 1 mm/s the play falls 0.13 as
  often as the replay 3 s before, 0.35 at 2 s, 0.60 at 1.5 s, 0.84 at 1 s, 0.94 at 0.75 s.
  By fall, the longest lead from which half its draws still come to the same fall: 4 at 3 s,
  10 at 2 s, 26 at 1.5 s, 30 at 1 s, 21 at 0.75 s, 6 at 0.5 s, 8 at 0.25 s.
- **A fall is settled before balance lifts its first catch, and nothing his Mind picks stands
  out before it.** Medians before the recorded fall: he last stood within 0.1 m of his
  standing height 1.11 s before, last within 20° of upright 0.60 s, the first step of the run
  of catches lifted 0.56 s, the last ordinary step landed 0.53 s. Of the 87 falls with such a
  run 59 were settled before its first step lifted; 18 had no run. In the bracket where each
  was settled, against calm windows of the same bouts: a recovery step 42% against 3.4%, a
  catch 14% against 2.0% (the falling run's own, or an earlier one's); a kick being gone to
  20% against 9.4%, a walk asked changing 59% against 41%, a turn 47% against 31%, a strike
  of his own begun 19% against 30%. The other way, no pick, strike, turn or ask has more than
  0.34% of its times in a bracket that holds 0.12% of his time up. Standing low is not it
  either: 0.1 m under his standing height is how he stands (39,654 such spells in those bouts,
  66 a minute, the middle one 0.113 m deep; of 36,185 no deeper than 0.3 m none ends in a
  fall, of 216 past 0.4 m 93% do, which is the topple). The 18 with no run went down with
  the walk stepping on; no rule failed in them: all 18 had the capture point past the line a
  catch steps at, no leg held by his Mind, and at equal depth past that line a catch fares
  no better than the walk's step (0.2 to 0.3 m past: 17.8% of 259 walk steps fall within
  1.5 s, 20.2% of 248 recovery steps; 0.3 to 0.4 m: 53.8% and 50.0%).
- **About a fifth of the falls counted with nothing touching follow a blow by 1 to 1.5 s.** A
  touch counts for a fall only within 1 s of the ground, and touches are everywhere (302 a
  minute up). Against 18,908 calm times of the same bouts with no touch in the second
  before, the last touch came 1 to 1.5 s before the ground in 42.9% of the 105 falls and
  20.4% of the calm times; an impact over 20 J in 26.7% and 8.8%. That is about 20 falls,
  and their window is the bracket (1.5, 1] that settles 30 of the 105. The count keeps its
  one second: it sets feet against the old balance alike.
- **After a hard touch balance steps as soon whether he then falls or stands: no mend there,
  and the reading of his falls ends here.** Of 7,193 impacts over 20 J on him while up in
  those bouts, 125 were followed by a fall within 2.5 s. The first step lifted 0.20 s after
  the touch in those that stood and 0.19 s in those that fell (medians), and the share that
  fell is flat across that delay, 1.3 to 2.2%. What differs is the state he was struck in: a
  recovery step already in the air (15.0% of 120 fall, against 1.1% under a walk's step and
  2.0% with both feet down). What it leaves kept is landing sooner; what is left of his
  falls is settled before balance's steps can answer. The work goes on to this step's start,
  stops and twist.
- **A start's lost time is the planned pace's ramp, nothing else.** In those bouts, from a
  stand to within 0.1 m/s of the pace asked (medians): asked 0.5 to 0.75 m/s, 0.99 s on feet
  against 0.72 s on the old balance; asked 0.75 to 1 m/s, 1.23 s against 0.66 s; asked under
  0.5 m/s, 0.13 s against 0.14 s. The ramp at 0.75 m/s² alone takes 0.71 s and 1.01 s of
  feet's, the old balance's at 2.5 m/s² 0.21 s and 0.32 s; past its ramp feet takes 0.19 to
  0.29 s and the old balance 0.31 to 0.50 s. Both lift the first step at once (0.00 to
  0.03 s after the ask). No drill reads a clean start: bouts do. The change to read: the
  pace follows at the stride's own rate where it speeds up along his facing, and at
  `follow` where it slows, reverses or goes across, which is where the swerve's falls were.
- **A pace that speeds up along his facing at the stride's own rate gives back 0.15 s of a
  start's 0.40 s and costs nothing read** (`BalanceTuning.ahead`, `d5626d839`, feet alone:
  a change of the ask whose across part is met within the tick and which speeds the pace up
  along his facing follows at 2.5 m/s², every other at `follow`). The same 1,200 bouts,
  paired: a start asking 0.5 m/s or more 1.066 s to 0.914 s (−0.152 ± 0.017); falls
  +0.009 ± 0.020, with nothing touching −0.014 ± 0.012, his own stubs +0.001 ± 0.031, the
  first blow −0.018 ± 0.017, the score −0.020 ± 0.020. On the swerve it never fires: 3 down,
  `held` 0.144. Along and across each held to `follow` apart read 11 and 12 down there
  (together they move at up to 1.06 m/s²) and were not kept. Most starts in a bout are asked
  off his facing and still ramp at 0.75 m/s²: the medians are 0.94 s and 1.16 s against the
  old balance's 0.72 s and 0.66 s.
- **A drill reads a start, a stop and its twist alone** (the man's `paces` cell, `3dd2a1318`:
  from a stand a walk asked ahead, back or to either side at 0.4, 0.6, 0.8 or 1 m/s, held,
  then a stop; 128 trials; a probe may name it, `4b7b139b5`). Its first readings:

  | 128 trials | Feet | Feet without `ahead` | The floor | The old balance |
  | --- | --- | --- | --- | --- |
  | Down | 4 | 1 | 4 | 12 |
  | A start, s | 1.278 | 1.305 | 1.228 | 1.270 |
  | The first lift after the ask, s | 0.584 | 0.584 | 0.583 | 0.585 |
  | A stop's landings, its distance | 4.39, 0.65 m | 4.38, 0.66 m | 3.37, 0.52 m | 4.15, 0.68 m |
  | Twist at the stop | 13.3° | 14.1° | 16.1° | 22.6° |
  | His own stubs a trial | 1.25 | 1.58 | 1.21 | 2.28 |

  From a stand a start is no slower than the old balance's (−0.007 ± 0.014 s): every one
  waits 0.58 s on both feet before its first lift, so the time owed in bouts is in starts
  made while already stepping. Following costs a stop one landing (the floor −1.01 ± 0.09):
  the pace follows down at 0.75 m/s². The twist is the lowest of the four and over its
  10°. The walks back and to the side stub ten times as often as the run cell's.
- **A stop braked at the stride's own rate takes a landing less on the drill and falls more
  in bouts: out** (`905203484`, with `ahead`: the walk asked none brakes the pace at
  2.5 m/s²). On `paces`, trial by trial: a stop 4.39 to 3.42 landings (−0.976 ± 0.079) and
  0.15 m shorter; falls, stubs and starts the same; twist 13.8°; 4 down as before; the
  swerve 3 down. Braking every slowing so fell in 44 of the swerve's 128. In 1,200 bouts on
  `e8ddcc23e` (it, the test of `203f165e2` and `ahead` forward only), paired with the first
  `ahead` run: falls +0.045 ± 0.020 a bout, +0.036 of it falls with a stop asked in the
  second before (0.092 to 0.128); untouched +0.022 ± 0.012; own stubs +0.154 ± 0.031 (0.430
  to 0.584), not yet laid to one of the three; a stop 3.04 to 2.31 landings; twist 42 to
  56°; a start asking 0.5 m/s or more 0.961 to 0.814 s; first blow −0.050 ± 0.016; score
  +0.023 ± 0.021. Against the old balance in the same bouts that form still met step 4:
  falls −0.075 ± 0.020, untouched −0.032 ± 0.013, own stubs −0.228 ± 0.036, score −0.010 ±
  0.014. The drill's stops are straight and from a steady walk; a fight's are not.
- **A stop's landings are the step under way, which lands as a walking step.** On `paces`
  (`22de91d88`), of 3.41 landings a stop 2.67 come while balance's plan still moves and
  0.74 after; ahead a stop is nearly all the first, a slow stop to the side one landing and
  then 2.3 to settle, the feet ending 0.4 m apart. Traced, balance's pace is at nought
  0.2 s after a stop asked at 0.4 m/s, and the step then under way goes on to where it was
  planned at the old pace: he carries 0.36 to 0.42 m/s through it, settles, and drifts half
  a second. The twist is in those steps, not in where the last foot lands (it grows with
  pace back and to the side, 18 to 31°). The mend it names, the one attempt, is not kept:
  the step under way as a stop is asked aimed at a standstill, beside the stop at `follow`
  alone on `paces`, landings +0.071 ± 0.055, those after the plan stood +0.365 ± 0.072,
  0.067 m shorter, falls and own stubs within error.
- **The stop lands as it was** (`2406ba999`, a stop at `follow`; the owner, 2026-12-13): on
  `paces` 4.36 landings and 2 down, on the swerve 3.73 landings, twist 14.5°, 3 down.
- **The form that lands, in 1,200 bouts against the old balance** (`2406ba999`: the floor,
  following, landing sooner, `ahead` forward only), paired bout by bout, feet and the old
  balance: stubs 0.621 and 1.143 (−0.522 ± 0.042), his own 0.458 and 0.829 (−0.371 ±
  0.034), falls 0.218 and 0.396 (−0.177 ± 0.019), with nothing touching 0.070 and 0.148
  (−0.078 ± 0.013); the score 0.455, −0.045 ± 0.014 a bout, inside the owner's 0.05 at its
  middle and not by its error. Beside the first `ahead` run: falls −0.007 ± 0.020, own
  stubs +0.028 ± 0.030, a start asking 0.5 m/s or more 0.961 to 0.809 s, falls with a stop
  asked in the second before back to 0.087 a bout, and the first blow his in 0.073 ± 0.016
  fewer of the bouts (0.091 ± 0.017 fewer than before `ahead`), quicker off the mark as he
  is. Step 4's two targets are met. His Mind still prices travel by the old balance's
  walk envelope and stops (`BALANCE_PART.envelope`), which are not his: the hub run that
  measures them on the variation a body holds is built (below). On that form the run cell
  reads 0.156 own stubs a trial and none of 32 down, the swerve 3 of 128 down: steps 2's
  and 3's targets. Its look plays no trial that what changed since acts in, and stands.
- **The wider test of `ahead` takes him into the first blow.** Between the first `ahead`
  run and the form above (`203f165e2`'s test, and forward only) the first blow within 5 s
  goes from his in 686 bouts and the old balance's in 434 to 625 and 514. By 3 s he has
  gone 1.60 m toward his foe against 1.38 m before, the old balance 1.32 m; as the old
  balance lands first he has gone 1.71 m against its 1.32 m, and his own strike is running
  in 47% of them, as before. He arrives sooner and strikes no sooner.
- **With the across part met again he fights the old balance a little above even: that form
  lands.** `ahead` where the change's across part is met (`d5626d839`'s test), forward
  only, the stop at `follow`: 1,200 bouts played from a worktree (`6a8ceb7f4`, `POST
  /lapses` with `tree`), on the old envelope. Against the old balance in the same bouts:
  stubs −0.543 ± 0.040, his own −0.413 ± 0.034, falls −0.147 ± 0.020, with nothing touching
  −0.070 ± 0.014, the score +0.015 ± 0.014. Against the wider test: score +0.060 ± 0.020,
  the first blow his in 0.087 ± 0.015 more of the bouts, falls and stubs not told apart, a
  start asking 0.5 m/s or more 0.171 ± 0.011 s slower (0.986 s). Gone toward his foe at
  3 s: 1.35 m, the old balance 1.37 m. Whether the wider test pays once his Mind prices
  his own approach is not read.
- **The Mind's walk envelope, run envelope and stops are read by the balance variation a
  body holds** (`d641ae0e8`; the old readings under `balance`, unchanged; three hub install
  runs asked of a balance task). They are measured on the form that lands, and the bouts
  against the old balance played once more with them: step 4's.
- **Empty-handed he walks 1.7 m/s ahead and 0.7 m/s back, where the old balance walks 2 and
  1.2; holding the club he falls from 1.2 m/s ahead.** Feet's walk envelope on the man
  (`9215fb1fc`; a pace is held where no trial falls, he goes 0.7 of it along and no more
  than 0.35 of it across, over 3 s after 5 s; one figure for each thing held), ahead,
  to the right, back and to the left: empty, sword and buckler [1.7, 0.7, 0.7, 0.7], the club
  [1.4, 0.7, 1.5, 0.7]; the old balance [2, 0.7, 1.2, 0.7] and the club [2, 0.7, 1.5, 0.5].
  Empty-handed he holds 1.2, 1.5 and 1.7 ahead, is 5% short at 1.4, and at 2 asked his
  legs cap the pace at 1.49; back he falls at 1 and 1.2 after 7 to 9 strides and goes
  slower than asked past them. With the club he falls ahead at 1.2, 1.5 and 1.7. No one
  setting makes it: on `paces` at 1 to 2 m/s ahead and back, unclipped, 8 seeds, feet 17
  of 64 down, `sooner` off the same to the digit, `ahead` off 17, `follow` off 23, `least`
  off 33, the old balance 28 (back at 1.2 it falls in 7 of 8 where feet falls in 1). It
  lands as it measures. The walk clips each ask to its body's envelope along the ask's
  own direction (`within`), so on feet's own the swerve asks 2% less: 10 of 128 down
  against 3, paired +0.039 ± 0.030 a trial, not told apart.
- **`ahead` is forward only** (`e8ddcc23e`): thrown into a walk back at 1 m/s at the
  stride's rate he fell in 4 of `paces`' 8 trials, eased into it at `follow` in none (5 down
  to 1 on the cell); the walk back then plays its whole 14 s and stubs about 2 more a trial.
- **A start from a stand is 0.04 to 0.06 s slower than the old balance at 0.4 m/s** ahead,
  back and right and at 0.6 ahead, quicker or within error in the cell's other ten (8
  paired trials each). The floor's: it raises a catch's swing from 0.2 to 0.225 s and
  never a walk's 0.3 s, and the slow starts take a catch more.
- **A second kind of fall, as large: after a long side-step.** The 1,338 ordinary steps that leave
  the capture point 0.35 m or more toward the foot about to swing run to a fall 5.7% of the
  time, 76 runs (35 untouched) against the first kind's 138 (64). They are not turns (7.8% where
  the pelvis turned over 30°, 4.7% where not): the step goes 78° off his facing and 0.36 m,
  against 35° and 0.18 m, and the catch that follows has to cross under a body going its way.
  The two kinds are counted apart: a bout, 0.171 steps of the first kind running to 0.044 falls
  with nothing touching and 0.059 touched, and 0.273 of the second to 0.036 and 0.023.
- **Each own step now keeps where it was aimed, where it landed, where the capture point then
  lay, and where the pendulum foresaw it at the lift** (`b6bdf83fd`).
- **A useful hub enhancement is built** (the owner, 2026-12-12: "I do want any useful hub
  enhancements to be built, improving the hub is part of the skills development iteration
  process").
- **Its look is still no** (`238e06ded338`, a fresh looker): a deep-kneed crouch, the feet within
  a foot's length and never clearly lifting, feet stacked and tilted.
- **A bout's lapses now keep how each side closed** (`4329c7a2d`): every 0.25 s of its first 5 s,
  the two centres' distance and how far that side has gone toward its foe. The bouts above were
  played before it.

Not read yet: why the floor alone is later to the first blow; which steps make the wide stance with the body going
past the outer foot, and whether the crossing step or the catch after it fails; how many lifts
past the bearer by 0.1 m the run cell and the swerve hold. When the old
balance goes, a swing's time is said once: the run's stride asks 0.2 s (`run.json`) and
`balance/feet` swings it in no less than its floor. A change the hub keeps on the drill is read in these bouts before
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
   no more of that kind in the drill that shows it than its change read there (0.125 ± 0.074 a
   trial, 1.281 on the old balance) by more than twice the error, no more falls than the old
   balance. Neither this nor step 3's count of trials down is none: play is chaotic, and any
   change moves which few trials fall (the owner, 2026-12-13, to "Reword the two zero bars as
   'no worse than the current reading by more than twice the error'" and "Shall I reword the
   two zero bars that way in the plan?": "Go ahead").
3. **He follows a walk whose ask jumps** (the step piece). Its drill is the man's `balance` cell,
   its first reading what the falls there are, and its mend the one the reading names. Each change kept is read on that cell for falls,
   on the run cell for balance's own stubs, then in his bouts. Target: no more trials down in
   the `balance` cell's 128 than the 3 it reads now by more than twice the error (50 on the
   old balance, 4 with following) with the pace he holds along
   the way asked no lower than following's there (0.144) and in bouts no lower than the old
   balance's by more than twice the error, a walk stopped within two steps (3.2 now), its twist
   under 10° (17.8 now), a start from a stand no slower than the old balance at each pace asked
   (0.40 ± 0.04 s slower in bouts with following), step 2's
   gain kept (balance's own stubs on the run cell and his stubs a bout no worse than the floor's
   by more than twice the error). Quick-start's lean, a Walk setting the warrior
   alone holds, becomes how every walk starts if the drills read it no worse for the rogue's and
   the skeleton's walks, and goes if not; either way the setting goes.
   What lands, by the owner's word (2026-12-13, to "take the one-rule rewrite out, land stops,
   twist and slow-pace starts at their measured values if today's one attempt does not reach
   the targets, and record the backward and sideways stubbing as a known fault?": "yes, go
   ahead"): the stop gets one attempt, and it, its twist and the start then land at what they
   measure (4.4 landings and 13 to 14° on `paces`, the attempt made and not kept; a start from a stand 0.04 to 0.06 s
   slower than the old balance at 0.4 m/s, the floor's cost); the eight step rules made one
   is not this plan's; the stubs of his walks back and to the side go in the approaches.
4. **A look, then his bouts.** Before them the hub measures the new variation's walk envelope and
   stops, which the Mind prices travel by. The bouts are step 1's baseline played again with
   `balance/feet` in the old balance's place, rating nothing. Target: fewer stubs a bout than the
   old balance by more than twice the error, no more falls with nothing touching. Then, once, the
   Warrior on `balance/feet` against the Warrior on the old balance, to show no bout worse by more
   than the owner's trade: 0.05 a bout for how he moves (the owner, 2026-12-12, to "a trade of
   0.05 a bout on the feet task ... and treat the frontier rebuild as separate work after this
   plan?": "Yes to both"). The task's own mirror plays its panel's strongest fighter, and 32 of
   the record's 36 fighters name a variation or a Mind preset the cleanup deleted.

Done when steps 2 and 3 meet their targets in the warrior's drills and step 4 its own in his
bouts. The old balance goes on the owner's word.

Not in this plan: the frontier's fighters made again on today's code, its own work after this
plan (the owner, 2026-12-12); balance's eight step rules made one, a cleanup after it that is
to change nothing (the owner, 2026-12-13); the walk's crouch, its pace and its ankle, which are
[the push-off's](2026-12-11-push-off.md); the run, which is
[the locomotion skills'](2026-12-11-locomotion-skills.md); a strike that steps into its punch and
bracing, each its own after them. The last look's other faults (a shuffle with the feet together,
feet set on end, a straddle turning, the back step folding, an irregular rhythm) are read again at
step 4's look, and each that remains is recorded in the approaches.
