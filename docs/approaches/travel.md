# Travel

**Where it stands.** The Warrior walks `turning` on `balance/quickening`, kept low in his guard: he sets off and goes back the other way at once, stops at once where he is ordered to stand and slows between blows, turns on the spot
by his steps, and faces the way he goes where that gets him there sooner (`walk-to`'s `turned`). He holds no run by default. Rising out of
it by his pace and sinking into it as he stops, `walk/upright`, was his default for a day and lost him his bouts: 41% of 384 against
himself kept low, give or take 2.6, and 44% and 42% against him on `balance/thrown`, upright and low; low on both balances, 49%. It is
deleted. The Rogue and the
Skeleton walk square on `balance/push` and run on the clip cycle `cycle-run` under one learned actor. That run
reaches 4 m/s from rest and holds 4.73, but cannot start by itself, go under 2.75 m/s or stop quickly; `sprint`, the
authored flying run, does all three and is pickable. In bouts the walk is not a person's yet: past about 1.3 m/s it
crouches, his legs reaching the step no other way, and he sets off .25 to .5 s after he is told.

## The run

- **Given the run beside his walk the Warrior ends his fights sooner and wins no more**: 90.7% of 300 bouts for 92.0,
  5.0 ±2.1 s shorter, falls .43 a bout for .26, most of them in a run to a kick. *Shown.*
- **In the Rootbound Crypt `sprint` beside his walk loses him wins**: 57 of 96 starts for 82, 7.4 falls a run for 2.1 and
  60 s on the ground for 21. Only 1.5 of those falls are at a run, his legs asked for over .8 m/s in the last half
  second; why the rest come is not known, though a third are 2 to 5 s after he stood up, for 4% without it. *Repeated.*
- **His rolls gain him nothing in the Rootbound Crypt**: `roll/roll` with `roll-back/roll-back` won 126 of 144 starts for 126
  without, 14 gained and 14 lost, 20.4 s down a run for 20.6. He rolls in 12 starts, lying down each time: 1221, 1234, 1255, 1265,
  1269, 1271, 1275, 1287, 1290, 1293, 1317 and 1338, 5 of them won for 10 without (p .06). *Shown.*
- **A run lost to a body change is restored by retraining its actor, not by searching the cycle's settings**
  (`7db04797`), and only once the authored run works alone. *Repeated.*
- **Without its actor the clip run does not reach its pace** (`9b780db09`), and every change that sped the authored
  ones up threw them down (`c51bf5999`). *Repeated.*
- **Timing a gait faster than its controller places feet falls** (`f1014a27`, `65e674be`). *Repeated.*
- **A run with nothing holding its height sinks stance by stance until one cannot lift**. *Shown.*
- **A flying stance's ground gives about half the force its solve counts on**, as the shared solve lets its bearing foot
  accelerate. Held, the solve and the body agree and the dash falls 160 of 160 (`114a3765dc7d`): a held row knows no
  one-sided contact. *Shown.*
- **Not yet tried**: the solved muscle ceiling as a world `actuation` law; `run.bin` (34 KB, the last network over
  8 KB) [copied small](../recipes/training.md#copying-a-network-small).

## Starting and stopping the run

The clip run cannot start from a stand, go under 2.75 m/s or stop quickly, whatever scales it (`0c959c5a`), and
balance's walk tops out at 1.47 to 1.69 m/s, its own plan's ceiling (`bc3303fd26b5`). What starts and stops is
balance's own flying run (`sprint`), with no recording under it: a spring-mass stance, a flight, a swing held to the
spring's neutral point. Its earlier stages, `run/balance`, `run/stride` and `run/flying`, are deleted: the first two reach
neither pace nor flight, the third 3 m/s .65 s later, falling as often.

**Where it stands.** `sprint` (`ac807c3e6`): 3 m/s from a stand in 2.74 to 2.78 s, stopped in 1.37 to 1.39 s, and 1 to 5
down of 160 plays of the dash where under 3 is asked. Half its falls are in the run, half in the stop.

**Over a way with corners** `sprint` fell 120 times on 32 ways of three legs of 8 to 14 m, and took 38 s where a walk takes 25. `jogging` is
`sprint` begun and ended as the balance's walk: 84 of 96 such ways with no fall, 20.7 s; straight on, 48 of 48. On legs of 3 to 8 m
it gains nothing, and in the Rootbound Crypt it lost him 14 wins in 100: his Mind ran him the few steps to his kicks, falling there 49
times for 21 in 72 starts. The way out took him 6.5 s for 8.0 walking (medians, no fall), with a fall on 11 of 61 for 2 of 71 (`fix-my82dfir`). *Shown.*

**Its corners mended**, two legs of 7 m, 96 plays an angle: at 45 and 90 degrees 9 of 192 fall for 30, in 9.9 and 10.5 s for 11.1 and 11.8
walking; at 10 to 30 degrees 5 of 288. He came to a corner at 1.7 m/s, asked 1, and went straight on. *Repeated.* What did it, together:
braked at .3 m/s² for .4, its walk's turns for its run's, slowed until he goes within .25 rad of the way for .4. Tried and no help: the
outside foot planted further out (26 to 44 of 48 fell), a slower top pace, .8 m/s onto the way, a lag stated beside the braking,
the swing of the arms, the shoulders' twist, a narrower step.

**Told another way as he runs, he brakes along the way he goes before he turns** (`BRAKES_FIRST`): asked the new way at once, his flying steps took
him on the old one, faster, and he sank and fell. Told a new way each 1 to 3 s at 2 m/s, 96 runs of 40 s, he falls .25 times a minute for 8.55, as often as
walking. *Shown on the drill.* Asked to stand instead, 1.1; braked but not facing the way he goes, 4.1; no run begun until he goes his way, 7.6.
**It stops hard and takes its corners gently** (`FROM_WALK_STOPPING` .5, `FROM_WALK_CORNERING` .25 m/s²; `Locomotion.slows` beside `stops`): at its place it comes down into its walk's steps, which
stop it; at a corner it is asked a pace it runs at, and running steps shed speed slowly. Braked at .5 for both it came to a corner of 45 degrees at 2 m/s for 1.5 at most; at .25 for both it was no
quicker out of the Crypt than walking (+.14 ± .51 s). It is at a place 7 m off in 4.3 s and 14 m off in 7.0, walking in 5.5 and 10.1; two legs of 7 m with a corner of 45 or 90 degrees in 9.5 and
9.9 s, walking in 11.1 and 11.5. Of 48 each it falls 0, 2, 2 and 2 times, and walking never. *Shown on the drill.*
**Off its way, it steps by its walk up to 1.05 m/s for .9** (`BRAKES_FIRST.from`): at .9 it drifted beside its way for up to 4 s, neither running nor turning. On 74 ways out of the Crypt played again from the
last kill, 7.0 s for 7.4 walking (-.40 ± .44; the middle one -.44), 4 falls for 4; without it -.11 ± .55. These starts chose it among some ten settings; on 288 fresh ones he was out .36 s sooner (± .29) and fell as often
(`fix-myanc2kx`), so it is the Warrior's by default, to be run only where he is ordered. Told new ways at random
it falls .50 times a minute for .30 walking. No help: walking steps held until it goes or faces its way, its walk's width, a slow pace until it faces its way, the foot planted aside; the walk's and the run's steps swapped only as a foot lands, past a margin, or by his speed over
.25 s (.52, .52 and .66 falls a minute for .47).
**A slight turn is the one that fells him, and `run/steady-jogging` mends most of it on the drill, and nothing in the Crypt.** Of 480 jogs through one turn, held to 2.4 m/s, 32 fell at 20 to 25 degrees and 3 or 4 at 75 to 90. His steps sway the way he
goes 15 degrees to each side, and near the 29 degrees of `BRAKES_FIRST` and `TURNS_ONTO` each sway began or ended his braking, 3.6 times a corner; and asked all his envelope holds (6.5 m/s, a training run's
ceiling that no jog was measured at) while he still went the old way, he surged along it and sank. The way he goes evened over .3 s, and his pace held to 3 m/s: of 2,400 jogs of 9 m, first leg 2.5 or
4.5 m, turns of 15 to 90 degrees, 2.5% fell, for 8.1% evened with no top; .13 s later over the 9 m, .14 sooner with a fall counted as 5 s. Evened alone against neither, on 2,880 jogs a leg, 8.1% for 10.8 and
5.4 for 7.7, .1 s sooner. *Shown on the drill.* In the Crypt he was out no sooner and fell a little
oftener ([where a run's time goes](crypt.md#where-a-runs-time-goes)), so it is a setting, off: one turn in the open, begun from a stand, does not tell how he does on the way out. No help: the angle moved to 46 degrees (37 of 240 fell at 45), the turn taken along a curve, corners taken
faster; his pace held until he is round is safer and slower.
**On a short way with bends no run was quicker**, before both of these and not played since: three legs of 1.6 to 3.2 m with turns of 15 to 70 degrees, 144 plays, he walks in 6.5 s and never falls; jogging
he took 6.1 s and fell on 13, and braking first 7.3 s and 2. The Crypt's way out is such a way: 7.3 s for 7.8 with falls on 10 of 68 for 3 (`fix-my8er11k`).
His Mind prices a jog .5 s too quick over any way: it is priced as at speed at once from a stand or a corner.

- **A flight planned on no push from the ground, which there is none of** (`rootRows`, how every body's flight is solved): the solve let a flight miss that to bring its feet where they
  were asked, and a jog's planned on 29 N m from nowhere, so its legs' swing threw the pelvis back at 79 rad/s² where it was to go forward at 48. Planned on none, and the trunk brought
  upright in stance within .16 m of the way and .07 s for .3 and .1 (`RUN_TILT_TIME`), his chest rides 10, 14 and 13 degrees forward at 1.8, 2.4 and 3 m/s, where it rode 15 and 4 back
  and 6 forward; no jog of 72 fell straight on. Leaning on, he sheds his speed less, so he was braked at .25 m/s² for .3, as he now is for a corner (`FROM_WALK_CORNERING`): two legs of 7 m with a corner of 45 or 90
  degrees between, 10.7 and 11.6 s for 11.1 and 11.7, and 2 falls in 192 for 7. *Repeated.*
  Before it, his trunk was leant .08 rad for each m/s past 1 and held in the air (`fix-my91wbn0`): that brought his head ahead of his hips, and his chest still rode back. It is taken out.
- **The trunk's tilt brought sooner than its heading** (`turnRoot`): brought as soon, the stance foot twisted him over it, 28 of 768 jogs begun off his facing down; the heading left at the
  balance's own time, 6, where 10 before. The quicker tilt without the flight's fix, 135. *Repeated.*
- **His pelvis still rides 18 to 23 degrees back**, thrown so in mid-stance as the other thigh swings up. Lifting the swing foot less with speed (`rise` .006 for .025) takes 4 to 7 degrees
  off his thighs and 2 to 5 off his pelvis, and told new ways he falls on 70 runs of 192 for 47. *Shown.* A firmer spine only takes the chest back to the pelvis. *Shown.*
- **A run begun once a walk goes .9 m/s** (`RUNS_FROM`): begun from the first step, 12 of 96 straight ways fell, from there 1 or 2. *Repeated.*
- **A new way turned onto at a walk's pace, by the run's steps** (`TURNS_ONTO`): 42 of 48 for 33 asked its run through its corners. *Shown.*
  By the walk's steps, 38 of 96 for 84; at .7 m/s, 75. *Shown.*
- **An order's corners passed as a route's are** (`passedWithin`), .18 m from each before: he overshot them. *Shown.*
- **Nothing gained** by waiting until he faces the way, a cap at each corner, a slower turn of his heading, or braking as a stop does. *Shown.*

**Works**

- **Flying steps from the second step on**, not a walk until the body outruns it: 3 m/s about a second sooner. *Shown.*
- **The swing held only from its bearer's take-off** (`Swinging.flown`): held sooner it is braked against the ground and
  pitches the body forward. Top speed 2.06 to 3.29 m/s. *Shown.*
- **What the legs cannot give told to the plan** (`WholeBodyAsk.shortfall`): the walk falls less too, 9 of 128 for 19.
  *Shown.*
- **Pitch steered through the line the push passes the centre by** (`RUN_LINE`), never through the root's spin or the
  pressure point. *Shown.*
- **Steps landed further out by the sideways drift** (`RUN_SWAY`), the trunk turned toward travel (`turnRoot`). *Shown.*
- **A stop is a run's stance, damped more and aimed no further ahead** (`RUN_BRAKE`): 6 falls of 160 for 29. It hands its
  last 1.5 m/s to a walk whose pace does not follow the body's. *Shown.*

**Does not work, and why**

- **Speed past 2.5 m/s is not there to ask for**: the stance knee is asked past its strength in 90% of landings, and of
  700 N forward asked 76 are got at 2.8 m/s. *Shown.*
- **What brings speed sooner brings falls**, whether by landing, thrust or retraction. *Repeated.*
- **The last falls have no one cause to fix**: each begins with a different rare stride, and no rule on any of them
  helped (`0e4e52307`). *Shown.*
- **A soft landing hovers, and every form of it fell**; a sole brought low before the take-off has hurt every time
  (`8c95b38e0`, `3d05833ae`, `7099f03e7`, `b9d5428f9`). *Repeated.*
- **Braking harder in the first second falls more**, and the walk cannot take a body handed over at 2 m/s or more. *Shown.*
- **One draw of the dash proves nothing**: its spring's time moved by 1e-8 s, 4 falls of 32 became 14, 8, 13 and 9. Play
  five draws, their starts a micron apart (`lookDraws`), and pair them. *Shown.*

**Not yet tried**

- **A learned actor over the flying run**, from rest, with the swing's landing in its action.
- **A longer flight, or a lower apex late in it**, for a softer landing.

## Changing his way

Alone, 1.3 m/s, facing his way. The last two columns: told a new way each .3 to 1 s, 192 runs of 20 s (`balance/halting` was his default).

| | 2 m on, a quarter round | Right round | Stands after | Of the way asked | Falls a minute |
| --- | --- | --- | --- | --- | --- |
| `halting` | 4.1 s | 5.8 s | 1.5 s | 4.0% | .09 |
| `swerving`, as refused | 3.1 s | 3.9 s | 1.0 s | 9.0% | .18 |
| `swerving` now | 3.6 s | 4.1 s | 1.5 s | 8.9% | .16 |

- **As first made** (`fix-my6qeheg`) it was refused: falls .61 more a run (.22 to 1.00), 11.4 s later. Its pace came up at 2 m/s², before his body could follow.
- **At .75 m/s² every way** (`fix-my6tnaod`) nothing was surely worse, but it leaned 7.4 s later (5.6 sooner to 20.4 later), 5.8 of them walking; falls 1.18 for 1.08, and .48 for .43 a bout. It was then made to speed up at
  2 the way he faces while his body keeps up, and to drop a pace past the one asked.
- **So made** (`fix-my6wbrhc`) it was refused: 16.4 s later (4.8 to 28.1), falls .56 more a run (.13 to .98), won .917 for .972. Two things were wrong. Every small change of his way took his speed; now only a
  pace against the way asked is stopped. And his walk asks him to stop before each strike, which this balance does, so his punch had no weight; `entering` slows him no further than the strike may start at.
  In the first 25 s, 96 starts, he takes 1.45 of the foes' life so for .85 before and 1.43 on his default, give or take .06.
- **Turned about at 1 to 1.6 m/s, told the new way at once** as a fight tells it, he neither falls nor fails to come round, 144 turns on each: a quarter in 2.2 s on `halting` and 1.9 on `swerving`,
  right round in 3.2 and 2.4. Told to walk the way he faces while he turns, as only the lab's courses do, he fell or went astray in 357 of 698. Those courses pace themselves by the same table, so they
  need telling the new way too before it can be trusted for them.
- **What held his hips back as he turned**, by the moment they ask of the ground: told right round, they came to rest at each step's heading, each foot landed facing no further than they did, and from
  1.5 s he pushed off the new way still turned aside, which turned them back. One sole twists the ground with 10 to 45 N m, for 100 to 200 asked. `wheeling`, alone at 1 to 1.6 m/s:

| | Feet round | Hips round | At pace the new way | Falls in 288 runs told a new way each moment |
| --- | --- | --- | --- | --- |
| `swerving` | 1.79 s | 2.30 s | 1.92 s | 16 |
| `wheeling` | 1.33 s | 1.59 s | 1.81 s | 6 |

- **A quarter turn** gained little from that, until he lost at once what of his pace goes aside of a way more than 60 degrees off: going the new way after 1.49 s for 1.89, 36 turns; falls told new ways 6 for 6.
- **No look could judge a turn** before 28 December: drawn from one side, on a bare ground, at moments spread over the trial, of a drill that never turned him.
- **Tried with it**: building pace only as his hips come round, .1 to .7 s later at pace and no fewer falls beside the rest; the foot's turn counted from its step's heading and not from his hips, 13 falls for 15; the
  hips' weight alone, .19 s; which foot brakes him, and which way he turns for it, nothing.
- **`wheeling` as first made** was refused by the Crypt (starts 12868 to 13011): falls 1.79 a run for 1.25 (.54 ± .20 more). It held his turn stiffly in his kicks and catches too, where nothing
  turns. Asked in his walk's own steps alone he fell .241 from the same 430 moments (.045 ± .022 less, level with `swerving`), and the second look (starts 13156 to 13299) let it in.
- **Not mended:** over the three sets he fell twice as often on his way to a kick. Why is being looked for.
- **What still goes wrong:** he goes past a place he was to turn at, and turns there only as he stands. The reasons and what did not help are in [the approaches](#starting-and-stopping-the-run).

## The walk

- **How fast he turns at a pace is read by the share of the turns that held**, 95 in 100, at that pace or any faster one (`TURN_HELD_SHARE`).
  Asking that all 56 held let one or two failed trials say that he turns at nothing past 1 m/s, or with a buckler at nothing past .2, so he slowed to 1 m/s
  whenever he had a turn to make. Read by the share it is .5 rad/s up to 1.7 m/s. His walk's own speeds still ask that every trial held.
- **Balance's walk catches shoves by capture-point steps** (`af46f126`, `62c7a814`) and turns on the spot, a quarter
  round in 1.7 s, read from the legs' heading and not the trunk's, which a punch's twist upsets (`TURN_STEP`).
- **Standing feet follow two rules**, the idle footing and a carriage's; one rule for both took the back step from 1 fall
  in 24 to 3 to 9 (`855e15b25`). *Shown.*
- **A crouch comes out by length of step, not by asking height**: steps lengthened to the leg's reach and vaulted held
  1.39 m/s on a stance knee of 26° for 46 to 57 (deleted; at `b33960dee`). *Shown.*
- **Balance holds a constant-height pendulum: no vault, no push-off.** Its ankle does 4 to 7% of the positive work for a
  person's 54% (`c364198c`), and height the hip gives back over a straight leg is not in its plan and runs the walk
  away. *Repeated.*
- **It takes about a second from a stand to travel**, waiting for the capture point over the bearing sole, so it cannot
  step out of a blow it did not foresee (`fd8ec9d56`). *Shown.*
- **A quick swing turns the pelvis at each touchdown**: −51 to +37° on .2 s swings, ±9 on .3 s, a person's ±5 to 10
  (`ee685f78`). *Shown.*
- **The catch holds a shove only while no skill holds the legs**: 146 of 198 fell during a kick, 151 of 926 standing still
  (`4db78ac2f`). *Shown.*

## Where the feet go

`balance/thrown` is `balance/push` and one rule more, and `balance/wheeling` is `thrown` going by its steps, all of the rules marked *by its steps* below (`BalanceTuning.stepwise`); his default, `balance/righting`, is `wheeling` and the two catches below; each body has its own calibration. **A body needs its turns
measured**: without that table the Rogues stood two minutes without a strike.

**Works** (bouts, 1,200 or more a side, unless said otherwise)

- **A swing no quicker than .225 s** (`least`): a third fewer stubs; a longer floor brings falls. *Repeated.*
- **A pace that follows the walk asked at .75 m/s²** (`follow`): falls .240 a bout for .336, at .4 s more to start;
  **speeding up forward at the stride's own rate** (`ahead`) gives .15 s of it back. *Repeated.*
- **A step its leg cannot reach in time lands sooner** (`sooner`): falls .183 for .266. *Repeated.*
- **A step at reach's edge on a quicker beat, and the forecast corrected by its last landings** (`quicker`, `landings`): on
  the drill 0 of 128 down for 11; level in bouts. *Shown.*
- **The swinging leg launched in the double support** (`launch`, `46d3a1595`): the ground's force becomes brake then push,
  a person's. Only a step that leaves through its trailing toes is launched. *Repeated.*
- **A walk thrown past what its feet hold given to a catch** (`balance/thrown`, `30ace281f`): falls .32 for .45 over 300
  bouts, though the newer Minds do not show the saving. *Shown.*
- **A walk's step is taken as its foot lifts** (`92ceb0cbc`): one put off before that is not given to the foot just landed.
  Falls 1.13 a run of the Crypt for 1.85 over 144 starts, half with it. *Shown*, on the man alone.
- **A walk turned by its steps, each as far round as the hips and his speed allow** (by its steps): sent a quarter round he faces
  the way in .39 of the time, 2 falls in 576 turns for 7, and wins .583 of 1152 bouts against `thrown` (.554 to .611), 666 by kills for
  478, though he falls .280 times a bout for .234. Winning counts before not falling, so he turns so by default. *Shown*, empty-handed.
- **A swing going round the standing foot by its time** (by its steps): by its way, a foot owed a few centimetres early in its
  step was asked metres aside, and such recoveries fell 10.2 in 100 more. Level in the Crypt and in bouts. *Shown*, empty-handed.
- **A walk told to stand stops at once** (by its steps, and so his default till `balance/easing`): from 1.3 m/s on by .9 m in 2 steps for 2.1 in 7, no falls in 32. In 144
  crypts 7.1 s sooner (19.9 sooner to 5.8 later); in bouts he scores .484 for .524 ± .047, and may fall more, .43 for .30. *Shown on the drill.*
- **A walk starts the way it is asked, whichever way it faces** (by its steps): falling that way before its
  first lift, he is 1.2 m aside in 2.7 s for 3.8. Speeding up along it at his stride's rate too took 2.4, and brought falls (below). *Shown on the drill.*
  From his guard, ahead or back, he starts with the foot behind and pushes off both to get over the one ahead: .72 m on in 1 s for .33.
- **Speeding up at once whichever way he is asked, but not while he still goes another way** (`balance/quickening`, his default): .33 m on in his first second from a stand for .21,
  .42 for .18 straight aside. Told new ways and stops at random, a quick start with no such condition felled him on 23 of 1796 orders given as he went across or against
  the new way, for 3 of 1861, and from a stand on 1 of 1051 for 1 of 1282: there it is safe any way. With it, 61 of 438 runs of 40 s fell for 44 of 432, as he stops more often from
  1 m/s or more, 24 of 1113 such stops for 16 of 831. *Shown on the drill.*
  In 288 crypts he cleared 16 s sooner (8 to 25), walking 10 s less and kicking 9 times for 12, and fell about as often; in 192 bouts against himself
  without it he won 97 and fell .21 a bout for .25 (`fix-my8hmxx8`).
- **Told back against his pace, a walk stops it at once** (by its steps), as a quick stop does, and a foot in the air lands for
  the way asked now. Before, the old way's pace came round at .75 m/s², and a foot in the air landed behind him for the old way and sped him on along it. Alone at 1.3 m/s,
  facing his way, he is 2 m along the new way after 2.2 s at 45 degrees, 3.6 a quarter round, 4.2 at 135 degrees and 4.1 right round, for 2.2, 4.1, 5.3 and 5.8
  with the stop to a stand alone. Told a new way each .3 to 1 s, 192 runs of 20 s, he goes 8.9% of the way asked for 4.0, with .16 falls a minute for .09; facing one way throughout, 10.3% for 3.7,
  with .08 for none. *Shown on the drill.* With turns on the spot by steps (`walk/turning`), facing his way where that is sooner and entering his strikes at speed, on turns measured for it: 6.3 s
  sooner in 144 crypts (17.8 sooner to 5.3 later), won .958 for .931, falls 1.46 a run for 1.22 (.13 fewer to .61 more); in 192 bouts he scores .557 ± .036, with .44 falls for .42. On `balance/thrown`'s
  turns, without the facing or the turns on the spot, 82 of 192.
- **A turn goes on through his steps, his hips with his feet** (by its steps): they came to rest at each step's heading, and his push off the new way turned them back.
  Told right round at 1.3 m/s they are round in 1.67 s for 2.22; told a new way each .3 to 1 s, 288 runs, 7 falls for 13. The turn is held stiffly in his walk's own steps alone: held so in
  his kicks and catches too, he fell .54 ± .20 more a run of the Crypt. *Shown on the drill.* In 144 crypts it is level: 1.6 s later (10.9 sooner to 14.1 later), won .972 for .917, falls 1.42
  a run for 1.26 (.27 fewer to .57 more); in 192 bouts he falls .55 for .45 (± .07), and goes backward for 2.7 s a bout for 2.4.
- **A catch swung with all of his hip's strength** (`balance/catching`, and so his default), for the half a walk's step takes, lands sooner, the body having fallen on less: shoved at 1.4 m/s it is over in .29 s for .36. From
  561 moments of his bouts just before a run of catches, twice each, he falls .091 for .113 (.022 ± .007 fewer); told a new way each .3 to 1 s, 5 falls in 288 runs for 7. In 144 crypts his longest gap between
  wounds is 6.4 s shorter (.3 to 12.5), surely, he is 3.2 s sooner (16.2 sooner to 9.8 later), won .958 for .917, falls 1.35 for 1.22 (.27 fewer to .52 more); in 192 bouts he falls .37 for .35, and .46 before; in 96 others .47 for .51 (± .05 each), so what it is worth in whole bouts is not sure. *Shown.*
- **He stops at once where he is ordered to stand, and slows between blows** (`balance/easing`, and so his default, and every order to stand, `Intent.halt`): the hub's balances that stop at once whatever asks it fall .34 to
  .54 a bout, those without it from `balance/thrown` on .26 to .31, and stops of 1.0 and 1.4 m fell .37 and .39 (deleted, with a walk that went on from the body's own speed after a stop, .34). So, he won .583 (± .036) of 192 bouts against himself on `balance/righting`,
  fell .26 for .36, and told to stand goes on .76 m as before; in 144 crypts 2.1 s sooner (13.6 sooner to 9.4 later), won .972 for .944, falls .83 for .97 (.46 fewer to .18 more). Against himself so he falls
  .26 a bout of 576, for .44 before. Why a quick stop between blows fells him is not found: alone, shoved or pushed, he stands no worse with it, and he is in catches 19% of the time for 8%, but those begun by a
  stop ended in a fall once in 115. *Shown*, empty-handed.
- **A step he is asked is a catch once he is pushed past it** (`balance/righting`, and so his default): the step that sets his feet back to his stance, .4 to .9 s after a stop, landed where it was asked whatever the
  body did. Stopped from 1.2 m/s and shoved as much .6 to 1.3 s after, he fell in 96 of 384 runs, and with this in 15. In 192 fighter-bouts against himself he falls .40 for .39 (± .05): few of a bout's
  shoves come in that step. *Shown on the drill.*
- **A punch's walk that goes on from one blow to the next** (every strike thrown on the way): its place was where its foe would be by the blow, .1 s on, so he stood at it, saw it move and set off again.
  With it he makes 4.4 short stands a fighter-bout for 14.3. In 144 crypts it is level, 1.8 s later (11.1 sooner to 14.6 later), falls 1.19 for 1.07; in 192 bouts he falls .38 for .36. *Counted.*

**Does not work, and why**

- **A softer stop, or a step to settle after it**, does not lessen the falls of a quick stop, and nor does landing a catch further past the capture point by its kind. *Shown on the drill.*
- **A catch landed further past his capture point stops him where he only changes his way.** By .3 of its way from the standing foot, he falls .088 for .113 from those fresh moments, but 22 times for 7 told new ways; by .15,
  16. The harm is all in the catches of a walk thrown past what his feet hold (21 for 5), which gain nothing by it in his bouts; those of a body not walking gain .009 ± .009. *Shown.*
- **A catch aimed again to land sooner where its leg does not reach** is worth .010 ± .011 of those falls, and nothing beside the strength; crossing the standing foot as far as the leg reaches, nothing. *Shown.*
- **A walk's step his body has gone past, made a catch and brought down at once** (deleted): on moments of his bouts just before a run of catches, and shoved aside, he fell less with it, and in 384 whole bouts he
  scored .322 for .552 and fell .44 for .25 (`fix-my8zqoge`). It took hold in steps that would have held him: he stepped back 1.74 times a bout for .65 and put his weight behind fewer punches. Moments kept for what
  came after them cannot show what a change costs elsewhere. *Shown.*
- **A catch brought down as its standing leg runs out of length** is worth nothing: .116 and .117 of those moments fell for .113 (± .005). Its time is over by then. In three of four falls followed step by step his trunk had tipped
  40 degrees toward the fall within .2 s; his centre held at its height, his hips rose, and with both knees straight the foot hung 3 to 5 cm over the floor. Asking the trunk's turn harder, or the hips lower as it leans, mended
  neither. In 48 of 63 falls neither his pace nor the foe's body gave him the speed he fell at: he tips over his own feet from .3 m/s. *Counted.*
- **Turning to face the way he is thrown, to catch himself forward**, falls more: from 535 of the same moments, twice each, .145 for .113 (.032 ± .008 more), though catches
  aside and back fail most (at 1.1 to 1.5 m/s, 8% end in a fall going ahead, 21% aside, 47% back). Swinging a leg turns his hips the other way, 20 to 50 degrees when asked 45, and holding the trunk
  against that in a catch, at five weights, gained nothing on 96 sideways shoves. *Shown.*
- **Told back, a pace begun again some way toward the new way, and not from a stand, brings falls and no time** (`balance/wheeling`): at .3, .6 and .9 m/s he fell in 14, 30 and 29 of 288 runs
  told a new way each .3 to 1 s, for 4, and 72 turns right round were level. *Shown on the drill.*
- **The catch he brakes on landed further past his capture point is no quicker** (`balance/wheeling`): .15, .3 and .5 of its way from the standing foot further, he stopped .05 s sooner (level), .04 and .18
  later, and fell in 7, 8 and 21 of those runs for 4. *Shown on the drill.*
- **Stopping also what of his pace goes aside of the way asked, or past the pace asked, costs him his punch.** It turned him a little sooner (3.1 s a quarter round, a stand in .9 s for
  1.5), and the hub refused it: 16.4 s later in the Crypt, .56 more falls a run (`fix-my6wbrhc`). Each small change of his way took his speed, and he came to his strikes with no weight
  behind them. In the Crypt's first 25 s, entering his strikes at speed, he took 1.21 of the foes' life so, 1.25 keeping the pace past the one asked alone, 1.38 losing just the part against
  the way asked and 1.45 as it is now, for 1.43 with the stop to a stand alone; 96 starts each, give or take .06. *Shown for the first 25 s alone.*
- **How fast his pace comes up decides the falls.** At his stride's 2 m/s² the start and the change of way each brought falls: .76 a minute together for .23, and in the
  Crypt .61 more a run (.22 to 1.00), no sooner (`fix-my6qeheg`, refused). At 1 m/s², .38; at the .75 of every other change, .18. Kept at 2 along his facing alone,
  .42; and at 2 there only while his pace is within .15 m/s of what his body does, .18 again, and 1.86 m ahead from a stand in 2 s for 1.32 at .75 and 1.53 with the stop alone. That is kept.
  The same any way he is asked, .29. He runs on past the pace asked before he falls: of orders given him over 1.2 m/s, one in six ends in a fall, and under .9 one in 200, whichever way he is sent.
  *Not the cause:* how high a catch is lifted (5 to 20 cm, 38 to 45 falls of 192) and which foot takes the next one (42 to 45). A sample of 48 runs gave 13 falls for 4 by
  luck: read 192.
- **What the drill rewards, bouts often do not.** Better on the drill and lost or level in bouts: a step on the side the
  body has gone, a catch eased to its place, a stop braked or a start taken at the stride's rate, a swing paced to the
  walk. *Repeated.*
- **Holding a walk without its catch fells him**: past 1.2 m/s asked he goes 1.04 whatever is asked, caught every fourth
  step. A step landed at reach in its place falls two times in three. *Shown on the drill.*
- **Weighing the swing foot more in the solve takes what holds him up**, and bending the knee sooner does not lift the
  dragged foot. *Shown.*
- **A step lifted only once its weight is handed over loses bouts**: −8.7 ±7.0 in a hundred (`9ab5ba3ce`). *Shown.*
- **The run's straighter legs in the walk** double untouched falls in bouts while the drill shows none. *Shown.*
- **His falls with nothing touching are settled .75 to 2 s before he is down**: a landing that leaves the capture point
  outside its own sole falls within 1.5 s 28% of the time for 2.0 with it inside. The chain starts mostly in a punch's
  approach. *Shown.*
- **Neither a caught body not walked back against its throw** (`ee25d4446`) **nor a heading held near his facing**
  (`924805ad9`, `3ab101cb3`) lessens the falls, though both go with being thrown further. *Shown.*
- **A body out past its standing foot is held by the near foot**: stepped with the far one, 24 to 33% fall within 1 s, for
  6.6 ±4.4. A walk takes its feet strictly in turn. *Counted*, not tried.
- **A step sent to clear ground beside a body lying, and lifted over what it crosses** (`f9c353fec`), fells him more: 32 falls for 24
  in 2,400 pairs of leaving a limp skeleton by his feet, none mended and 8 new (p .008), and he trod on it 6 times for 10 (p .46). Of
  four of the new falls drawn, in three a foot comes down on the body, in one he goes down past it. *Shown.*

**Not yet tried**

- **The recovery step's catch at .2 to .3 m out**, where `balance/thrown` still loses him 14% of the time: the near foot
  first, or the catch asked while only one foot holds.
- **A landing that keeps the capture point inside its own sole**, for a catch as landing sooner is for a walk's step.
- **The Warrior's walk and run envelopes under sword and buckler**, whose rows were read with the club alone.
- **Balance's eight step rules made one.**
- **Why the walks back and to the side stub** ten times as often as the walk up to a run.

## The way past the fallen

A walk goes round one box drawn about all of a fallen body. `round: "limbs"` in the predictions
(`ed7537e8c`) lets it go round each limb apart.

**What works**

- **A turn off the way he walks counted at what a turn to a place's facing costs**, .25 m a radian, his only way since 30 December (`fix-mya4k6jo`). Found afresh each step as the shortest, his way to a kick swung by over
  60 degrees 25 times a run, half of them back within a second; so it swings 15 times. In the Crypt he clears 1.2 s sooner on 144 starts played both ways and in 65.6 s for 69.0 on 288 new ones, half with it, falling .38
  for .44 and .42 for .51, and winning 285 of 288 for 287: each within luck, every one but the wins his way. In 192 bouts no figure is surely worse, .25 falls for .24. *Shown.*

**Not decided**

- **Round each limb he kills sooner and wins no surer** in the Rootbound Crypt, on two sets of 144 starts, off and on. The
  first set chose it: wins 126 and 134, with no gap over 10 s between damage 18 and 38. The second had not been seen: 120 and
  131 (p .08), no gap over 10 s 27 and 30 (p .76), which was the measure named before it was played, and is missed. The longest gap
  fell in both, 18.4 to 14.6 s in the second. There he walks 32 s to his kicks for 38 and 1.3 m a kick for 1.7. *Shown.*
- **Asked again on 30 December it is level** (`fix-my9uohm8`, dropped): 2.2 s sooner (7.0 sooner to 2.6 later) on 144 starts played both ways and .1 (6.7 to 6.4) on
  288 new ones, half with it; won 288 of 288 for 286, and .03 and .08 more falls a run, within luck. In ordinary bouts it falls .24 times for .22.
- **His way springs as the fallen one's limbs move**: 3.7 times a run by over 1.5 m, from 1 m to 8, and 2.3 round each limb. At 15,346 moments of 10 crypts, the place 1.46 m off
  straight, the way is 3.12 m, round each limb 2.70. *Counted.*
- **Squeezing between two, or over one, wherever that is shorter**, not only where no clear way is (deleted since): the way is 2.52 m there and springs least, yet he
  clears .4 s later (5.1 sooner to 5.9 later) on 144 starts. *Shown.*
