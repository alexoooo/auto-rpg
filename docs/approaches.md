# Approaches

What each approach to travel, standing up, weapon strikes, unarmed strikes, guarding and minds has
done and has not, and why. Each section opens with where it stands, then what works, what does not
and why, and what is not yet tried; each finding names its cause, its deciding numbers and the
commits that show it (`git show <commit>` reads the story). It is kept current, not appended to: a
finding a later one contradicts or repeats is replaced, not added beside, and a section's opening is
corrected whenever what the fighters use changes. The long form of every entry up to 2026-12-11 is
this file at `4599f2449` (`git show 4599f2449:docs/approaches.md`), and of every entry up to 2026-12-24 at `04d42b003`. How a skill is made and judged is
[the skill recipe](recipes/skill.md).

Confidence: *repeated* (shown three or more times), *shown* (once or twice, plainly), *suspected*
(the cause inferred, not isolated).

## What is broken

What the skills do wrong in the game as it stands (read 2026-12-24). None of it is being worked on until the owner says so.

- **Both punches aim at a named part of the body** and not at what is in the way, and 28% of the moving punch's touch nothing
  ([the straight punch](#the-straight-punch)). The owner wants a straight one and a high one, told apart by motion and height.
- **The head punch pushes him aside and folds him over**, and most of its falls follow ([the head punch](#the-head-punch)).
- **The low kick**: of 12 tries in its drill 7 landed and 2 fell, on the way to it. He still wins no less with it
  ([the low swing](#the-low-swing-at-an-exposed-surface)).
- **The low kick is given up before it swings** in 13% of the Crypt's kicks, his weight not over the standing foot within the second it is
  given: 3.3 s a run. Over all he begins there, these too, a kick takes .09 of a skeleton's life.
- **Knee spring does not come up off bones**: with a skeleton's body under him it stands him up in .38 of its tries for .62 on bare floor, and
  .18 with a wall as well. Tried again and again there it has kept him down up to a minute ([standing up](#standing-up)).
- **The back step** is caught between steps when asked again and again: 13 of 21 of its drill's trials pass. Its worth in fights is unread.
- **Balance under a push** stops and settles short: 31 of 128 trials pass, none falls.
- **A Warrior with a sword or a club and the other hand empty only punches**, one bout each against the still opponent. With
  a sword and shield he uses the sword.
- **In the Dungeon's crypt he is slow against its three skeletons**, empty-handed: he wins 80% of 336 runs from the `wide` starts and falls
  2.5 times a run, 24 s of it on the ground; 13% of runs are won with no gap over 10 s between damage. Every loss is the clock's. He won
  88% of 480 runs before `074c05956`, and why is not known. [The plan](plans/2026-12-24-crypt.md) has the readings and what is left.
- **The woman, the skeleton and the reptile, empty-handed, did not beat the still opponent** in 90 s, one bout each. They were never developed.
- **The woman and the skeleton under their own Minds do not get up** from the back or the front, one throw each way and 20 s
  to rise in; from a side both did. The skeleton's Options run by rank had it up each way in 10 to 15 s, the woman's in 8 to 17.

## Travel

**Where it stands.** The Warrior walks staggered on `balance/thrown` and holds no run by default; the Rogue and the
Skeleton walk square on `balance/push` and run on the clip cycle `cycle-run` under one learned actor
([where the feet go](#where-the-feet-go)). That run reaches 4 m/s from rest and holds 4.73, but cannot start by
itself, go under 2.75 m/s or stop quickly; `sprint`, the authored flying run, does all three and is pickable
([starting and stopping](#starting-and-stopping-the-run)). In bouts the walk is not a person's: it crouches with the
trunk back, shuffles with the feet together and drags its swing foot.

### The run

**Works**

- **`cycle-run` under one learned actor**: 4 m/s from rest, held at 4.73 on toes (`10097fac`).
- **A run lost to a body change is restored by retraining its actor, not by searching the cycle's settings**
  (`7db04797`), and only once the authored run works alone; `979a07ec7` skipped that and every checkpoint lost.
  *Repeated.*
- **Given the run beside his walk the Warrior ends his fights sooner and wins no more**: 90.7% of 300 bouts for 92.0,
  5.0 ±2.1 s shorter, falls .43 a bout for .26, 87 of the 130 in a run to a kick. *Shown.*
- **Its network is the last one over 8 KB**: `run.bin` is 34 KB, 55 inputs through two layers of 64 to 14, and a small one beside it.
  It is still to be [copied small](recipes/skill.md#copying-a-network-small), as the punches' were. *Not started.*

**Does not work, and why**

- **Without its actor the clip run does not reach its pace** (`9b780db09`), and every change that sped the authored
  ones up threw them down (`c51bf5999`). They were deleted (the owner, 2026-12-11; at `b33960dee`). *Repeated.*
- **Timing a gait faster than its controller places feet falls** (Haste: `f1014a27`, `65e674be`). *Repeated.*
- **A run with nothing holding its height sinks stance by stance until one cannot lift**. *Shown.*
- **A run's landing lead is set by its speed term**, not by where its placing aims (`a384ad46109f`). *Shown.*
- **A flying stance's ground gives about half the force its solve counts on.** The plan asks 1.4 kN up, the solve
  counts on 2.1 and the soles give 1.0 to 1.1; not the delay, the patch's place, the contact nor the solver's
  iterations. The shared solve lets its bearing foot accelerate, 34 m/s² on average in a running stance and 3 in a
  walk's. **Held, the solve and the body agree, and the dash falls 160 of 160 at every form tried**
  (`114a3765dc7d`): a held row knows no one-sided contact. *Shown.*
- **At 3.9 m/s it stands on a muscle ceiling read where each step begins**; read at the step's end speed
  the run passed none of 32 and 88 of 104 fingerprint cases moved (`c56b630e227a`). *Shown.*

**Not yet tried**

- **The solved muscle ceiling as a world `actuation` law**, waiting for the owner.

### Starting and stopping the run

Read on the dash (`travel`, 32 starts, five draws each, 160 plays) unless said otherwise. The clip
run cannot start from a stand, go under 2.75 m/s or stop quickly, whatever scales it (`0c959c5a`,
`327b1b2f0a1f`), and balance's walk tops out at 1.47 to 1.69 m/s, its own plan's ceiling
(`bc3303fd26b5`). What starts and stops is **balance's own flying run (`flying`, `sprint`), with no
recording under it**: a spring-mass stance, a flight, a swing held to the spring's neutral point.

**Where it stands.** `sprint` (`ac807c3e6`, five sets on `b9d5428f9`): 3 m/s from a stand in 2.74 to
2.78 s, the stop slow in 1.37 to 1.39 s, and 1 to 5 down of 160 a set where the owner's gate is under
3. It is pickable, not the Warrior's. Of its 17 falls in 800, 8 are in the run and 7 in the stop.

**Works**

- **Flying steps from the second step on**, not a walk until the body outruns it: 2 and 3 m/s about a
  second sooner. The walk's pace ramped at 4 m/s² where 2: .26 m further by 2 s. *Shown.*
- **The swing held only from its bearer's take-off** (`Swinging.flown`), the folded foot carried with
  the body: held sooner it is braked against the ground and pitches the body forward. Top speed 2.06 to
  3.29 m/s. Held from .6 of the swing's way, landings bounce less and 3 m/s comes 1.2 s sooner. *Shown.*
- **What the legs cannot give told to the plan** (`WholeBodyAsk.shortfall`): 24 of 32 down where 31,
  and the man's walk falls less too, 9 of 128 for 19. A sole's own ankle is left out. *Shown.*
- **Pitch steered through the line the push passes the centre by** (`RUN_LINE`), never through the
  root's spin or the pressure point, which cost 5 to 17 more down. The ground's twist weighed 3 times
  holds the heading: 6 down for 12. *Shown.*
- **Steps landed further out by the sideways drift past .3 m/s** (`RUN_SWAY`) and the trunk turned
  within .3 m of travel (`RUN_TURN_TIME`): .08 and .23 m/s faster, the feet crossing less. *Shown.*
- **A stop is a run's stance, damped more and aimed no further ahead** (`RUN_BRAKE`): more damping past
  the pace halved the falls (29 to 16 of 160), the push aimed as the run's cut them again (27 to 6). It
  slows at 6 m/s² or more within 2.5 m/s of the pace but sheds no more than .7 of its speed a step,
  hands its last 1.5 m/s to a walk whose pace does not follow the body's, and ends on its feet as they
  landed, with no settle step: .5 s sooner. *Shown.*
- **Its own heading, no learned actor under a walk, a held last stance and the free starting foot**
  took 51 down of 800 to 6 (`f0c11c1d6`, `7968bbb2b`, `4d30107de`, `2af909062`). *Shown.*
- **The swing drawn back .5 m/s for each m/s the body falls, the run held higher at pace**: `sprint`'s
  own two settings. Drawn back 1 or 2, 24 and 102 down. *Shown.*

**Does not work, and why**

- **Speed past 2.5 m/s is not there to ask for.** The stance knee is asked past its strength in 90% of
  landings, the ankle in two thirds of mid-stance; 700 N forward is asked and 76 got at 2.8 m/s. More
  thrust, a push aimed further ahead or more push gain falls more and runs no faster. *Shown.*
- **What brings speed sooner brings falls**: in every row that reached 3 m/s sooner by its landing,
  rest, thrust or retraction alone. The run reaches 4 m/s only by the pitch that then puts it down
  (29 of 32). *Repeated.*
- **The last falls have no one cause to fix.** Each begins with a different rare stride, and no rule on
  any of them helped (`0e4e52307`): the launch held, the swing floored or lengthened, a low stance made
  up, a narrower stride. In the run it is the stance folding on a nearly straight landing, one in about
  ninety; in the stop, a first braking stance that lands low, sinks .06 m where .03 and pitches him
  forward. *Shown.*
- **A soft landing hovers, and every form of it fell.** The leg does not reach an aim it is shown, only
  one that leads it: the swing must be driven at a point .12 m under the floor. A sole brought low
  before the take-off has hurt every time (`8c95b38e0`, `3d05833ae`, `7099f03e7`, `b9d5428f9`).
  *Repeated.*
- **The pressure stays behind the ankle whatever row asks otherwise**, put there by the motion's own
  pitch; a heel rise, a roll onto the toes and a trunk lean asked of the whole body each fell. *Shown.*
- **Braking harder in the first second falls more**, by the lead, the landing, the timing of the order
  or the solve's weights alike; and the walk cannot take a body handed over at 2 m/s or more. *Shown.*
- **One draw of the dash proves nothing.** Its spring's time moved by 1e-8 s, 4 falls of 32 became 14,
  8, 13 and 9. Play five draws, their starts a micron apart (`lookDraws`), and pair them. *Shown.*
- **A run looked at alone loses what its learned settings chose for it**: the actor and its entry and
  trim (`891e59869d13`). *Shown.*

**Not yet tried**

- **A learned actor over the flying run**, from rest, with the swing's landing in its action
  (`840a8ac0`): it goes on top of authored code that already works, which this now nearly does.
- **A longer flight, or a lower apex late in it**, for a softer landing; and `sprint`'s falls traced
  draw by draw (the hub names them, `byDraw`).

### The walk

**Works**

- **Balance's walk catches shoves by capture-point steps and walks to about 1.7 m/s** (`af46f126`,
  `62c7a814`); it turns on the spot, a quarter round in 1.7 s, read from the legs' heading and not the
  trunk's, which the punch's twist upsets (`TURN_STEP`).
- **A crouch comes out by length of step, not by asking height.** Steps lengthened to the leg's reach
  and vaulted held 1.39 m/s on a stance knee of 26° for 46 to 57. That walk (`stance/upright` and the
  strides, at `b33960dee`) was deleted on the owner's word, 2026-12-11. *Shown.*
- **Standing feet follow two rules**, the idle footing and a carriage's; one rule for both took the back
  step from 1 fall in 24 to 3 to 9 (`855e15b25`). *Shown.*

**Does not work, and why**

- **Balance holds a constant-height pendulum: no vault, no push-off.** Its ankle does 4 to 7% of the
  positive work for a person's 54% (`c364198c`). Height the hip gives back over a straight leg is not in
  its plan and runs the walk away, to 1.44 to 2.5 m/s. *Repeated.*
- **It takes about a second from a stand to travel**, waiting for the capture point over the bearing
  sole, so it cannot step out of a blow it did not foresee (`fd8ec9d56`). *Shown.*
- **A quick swing turns the pelvis at each touchdown**: −51 to +37° on .2 s swings, ±9 on .3 s, a
  person's ±5 to 10 (`ee685f78`). *Shown.*
- **A heel strike planned that the stance does not make fails**, and so do long steps from a stand or
  into a stop. *Shown.*
- **The catch holds a shove only while no skill holds the legs**: 146 of 198 fell during a kick for 151
  of 926 still (`4db78ac2f`). A longer catch holds more shoves on the drill and spares no fall in
  bouts. *Shown.*

### Where the feet go

The Warrior walks on `balance/thrown`, which is `balance/push` and one rule more; the Rogue and the Skeleton on
`balance/push`, each with its own calibration. `balance/balance` and `balance/feet` were retired on 2026-12-16
(both at `c2696e8de`). A body needs its turns measured:
without that table the Rogues stood two minutes without a strike.

**Works** (bouts, 1,200 or more a side, unless said otherwise)

- **A swing no quicker than .225 s** (`least`): a third fewer stubs; a longer floor brings falls. *Repeated.*
- **A pace that follows the walk asked at .75 m/s²** (`follow`): a third fewer falls, .240 for .336 a
  bout, at .4 s more to start. *Repeated.*
- **A step its leg cannot reach in time lands sooner** (`sooner`): falls .266 to .183. *Repeated.*
- **Speeding up forward along his facing at the stride's own rate** (`ahead`): .15 s of the start back.
  *Shown.*
- **A step at reach's edge on a quicker beat, not handed to a catch, and the forecast corrected by its
  last landings** (`quicker`, `landings`): on the drill 0 of 128 down for 11 and 1.47 m/s held for 1.04;
  level in bouts. *Shown.*
- **The swinging leg launched in the double support** (`launch`, `46d3a1595`, as `d660bbad6`): the
  ground's force becomes brake then push, a person's; the score .60 for .51 before it. Only a step that
  leaves through its trailing toes is launched. *Repeated.*
- **A walk thrown past what its feet hold given to a catch** (`balance/thrown`, `30ace281f`): past .1 m out;
  falls .32 for .45 over 300 bouts, though the newer Minds do not show the saving. *Shown.*

**Does not work, and why**

- **What the drill rewards, bouts often do not.** Each of these read better on its drill and lost, or
  moved nothing, in bouts: a step on the side the body has gone, a catch eased to its place, a stop braked
  at the stride's rate, a start taken at the stride's rate whichever way, a swing paced to the walk. *Repeated.*
- **Holding a walk without its catch, or sharing its correction out over steps, fells him.** Past 1.2 m/s
  asked he goes 1.04 whatever is asked, caught every fourth step; the catch is what holds him. A step landed
  at reach in its place falls two times in three, half the correction a step three in four. *Shown on the
  drill.*
- **Weighing the swing foot more in the solve takes what holds him up**, 6 to 10 of 32 down, and bending
  the knee sooner does not lift the dragged foot. *Shown.*
- **A step lifted only once its weight is handed over loses bouts**: wins −8.7 ±7.0 in a hundred, falls
  .68 for .49 (`9ab5ba3ce`). *Shown.*
- **The run's legs do not take the walk's height**: carried 15° straighter, untouched falls double in
  bouts while the drill shows none. The slow crouch is the height asked, 3 cm, a knee of 31°. *Shown.*
- **His falls with nothing touching are settled .75 to 2 s before he is down**, before his first catch
  lifts. A landing that leaves the capture point outside its own sole decides them: 28 ±3% fall within 1.5 s
  for 2.0 ±.5 with it inside. Six in ten end on a catch of .7 m or more thrown aside; the chain starts mostly
  in a punch's approach. *Shown.*
- **A caught body not walked back against its throw changes nothing** (`ee25d4446`, taken out): a second
  catch with the walk asked against the throw falls 33 to 42% of the time for 5 to 22% along it, but that
  goes with being thrown far; mirror falls .223 for .217 a side ±.06, 36 of 48 crypts won for 40. *Shown.*
- **A walk's heading held within half a radian of his facing gains nothing** (`924805ad9`, taken out): the
  further the heading leads, the oftener the next step is thrown (1% within 10 degrees, 17% past 90), yet
  held there he backs away 6 s a bout for 1.5 and deals 1.6 lives a minute up for 2.4; mirror falls .170
  for .217 a side ±.05, 37 of 48 crypts won for 40. With only the steps' heading held (`3ab101cb3`) he
  fell .293. *Shown.*
- **A body out past its standing foot is held by the near foot**: stepped with the far one, 24 to 33% fall
  within 1 s, for 6.6 ±4.4. A walk takes its feet strictly in turn. *Counted*, not tried.
- **Its look is still no** (`238e06ded338`): a deep-kneed crouch with the trunk back, the feet together and
  never clearly lifting, 0.82 stubs a bout before `least` and half that since. *Shown.*

**Not yet tried**

- **The recovery step's catch at .2 to .3 m out**, where `balance/thrown` still loses him 14% of the time:
  the near foot first, or the catch asked while only one foot holds.
- **A landing that keeps the capture point inside its own sole**, for a catch as landing sooner is for a
  walk's step.
- **The Warrior's walk and run envelopes under sword and buckler**, whose rows came from a harness that equipped the club alone.
- **Balance's eight step rules made one**, a clean-up that is to change nothing (the owner, 2026-12-13).
- **Why the walks back and to the side stub** ten times as often as the walk up to a run.

The upright walk was deleted on the owner's word on 2026-12-19
(`9cf4a5ba1`), `walk/quick-start` on 2026-12-16. The long form of every reading is the feet plan
(`git show 225b2b4da:docs/plans/2026-12-11-foot-placement.md`) and the push-off plan
(`git show f60353262:docs/plans/2026-12-11-push-off.md`).

- **A gait is in the game only when the game chooses it**: an installed run went unchosen until the
  Braced walk's price and the lowering wrapper were fixed (`b61f11d6`). *Shown.*

## Standing up

**Where it stands.** Fighters rise from hands and knees on toes that bend and a sit-back: the
Warrior stood 32 of 32, median 3.3 s, and none without toes (`13684ff1`). The Warrior, Rogue
and Skeleton hold Knee spring (`kip-up`); each can select Rock up or the earlier stand-up skills. Brace and Flatten start enabled, Land and Regain disabled. The Rogue still
struggles at 480 Hz.

**Works**

- **Toes that bend and the sit-back** (`toes.ts`, ankle dorsiflexion to .8 rad, `13684ff1`).
- **Carry the turn into the push.** Rock up (`8411b1109`) keeps the hands and knees bearing weight, then
  plants both toes quickly, and may not roll back between the turn and the push: 8.92 s down for 9.57
  over 88 held-out falls. In 22 fights the Warrior's seconds down fell from 24.2 to 12.4. *Shown.*
- **Draw the heels clear before pressing up.** Knee spring (`4d53a8b5f`, key `kip-up`) swings the legs over
  a shoulder, levels a low chest, then draws the knees in: 8.12 s for Rock up's 8.90, and 7.09 for 10.17
  with a foe's legs touching his. Knees drawn in too soon tip the body off one shin. *Shown.*
- **Support the turn or the tuck before springing** (`cb1869ee1`), for the lighter bodies. Alone, on the same
  held-out falls (`8e789a587aca`), a failed stand counted 30 s, Rock up then Knee spring: the Rogue 16.79 →
  13.88 s, the Skeleton 15.93 → 14.10; at 480 Hz the Rogue 30.00 (none stood) → 21.60. *Shown.*
- **A roll that goes over the other side next time** gets free of a foe lying beside the body more often:
  not stood in 20 s, 28% to 19% (`3f6c4b31c`). *Shown.*
- **Off his back, turning to the side with more of the ground free**, of walls and of bodies lying, as far as his leg is long
  (`turnRoom`). With a wall nearer than that on the side turned to, 0 of 18 tries went over, for 23 of 23 away from it; with a fallen body
  there 1 of 8, for 13 of 16. Thrown along a wall 88 times 11 of the 12 falls it changes are 2 to 10 s shorter; beside two skeletons 5 of 7.
  *Shown.*

**Does not work, and why**

- **A faster rise does not come from shorter stages or more strength.** The stages wait on balance and the
  joints run well under their strength (`7f3ebcdb`, `1a4cfa67`, `317fbf13`). *Repeated.*
- **Without toes, or by poses alone, none rises**: only a bearing phase carrying the centre of mass over the
  feet does (`63b74deb`, `58f10e91`, `2f7404b8`). *Repeated.*
- **A scripted rise does not carry to other falls**, 1 to 2° away (`415480c6`, `a19748a0`). *Repeated.*
- **A kick from the back into a squat never caught the feet** (`c9208db5e`, 0 of 32), and going straight from
  the push to the toes let the hips sink again (`4e52aeb62`). *Shown.*
- **Knee spring's roll ended as his turn stops, not after 1.65 s** (`1bfb50966`): of 334 rolls off the back 1 of 88 turned under 40 degrees by
  then went over and 86% of 195 past 60, there from .8 s on. But the wait on his side is not idle: reaching at once 67% of 199 went
  over, 42% of all for 57%, and he lay 9.1 s a fall for 8.2 (+.9 ±1.7). Out. Giving up on the back alone is not tried. *Shown.*
- **A roll can loop**, on a foe under him or well clear of one; another leading shoulder does not free him. *Shown.*
- **A rise that leaves him facing away costs more than the lying down**: up within 1.2 m and past 1.4 rad off
  the foe he loses 9 to 13% of a life in 4 s, for .2 to .3% a second lying. Rock up leaves him 2 rad off. Knee
  spring in its place leads without proof (+2.7 ±3.9 in a hundred over 300 bouts), and turning on the spot after
  it is level. *Shown.*
- **Rock up offered beside Knee spring keeps him down longer among bodies**: thrown onto two skeletons 49 times 10.8 s a fall for 7.8, not up in
  20 s 9 for 1; beside them 8.7 s for 7.1, along a wall 6.8 for 6.3. Both rolls offered as well are level: 7.5, 7.4 and 6.3 s. A way up is
  priced from falls on bare floor, and is marked down only by his own failed tries. *Shown.*
- **What a fallen man touches is what holds him**: of 2,967 tries at Knee spring in 528 crypts .62 stood him up touching neither body nor
  wall, .38 on a body, .33 on a wall and .18 on both. In the 19 of 96 crypts lost he lies 51 s for 16. *Counted.*
- **The Rogue cannot press her chest up**: 23 to 27 N m at the elbow for the Warrior's 57; ten stage changes
  stood no more (`bff75d1b`). *Shown.*
- **An assist helps only a feedback controller** (`4ebb4d8d`), Rapier cannot carry a light hinged toe under
  body weight (`15e820ce`), and a one-step contact predictor made no hold (`7c1a2cf9e`). *Shown.*
- **A way up is read in its seconds and share stood**: the life traded in the mirror does not show the seconds a
  body lies down. *Shown.*

**Not yet tried**

- **Knee spring turning to the foe the near way on purpose**; it does so by chance (`kip-up/toward`, begun, held).
- **The learned rise** steering step-up's settings, 62 of 64 on its day's target (`68e9ea71`), deleted unread.
- **A Rogue's rise by a route that does not push up on the arms.**

## Weapon strikes

**Where it stands.** The weapon blow in the game is the bonk, held out 29 of 30 (`9ef3f183`,
`fbd33453`); the buckler's part is its ward, under Guarding. Not yet: the bonk takes 1.9 s to
land, most of it footwork; open-loop blows miss from another start or on a moving target; and the
sword strikes by the thrust alone, because a swung cut fails on its edge.

**Works**

- **The bonk holds out 29 of 30**: a graded score holding the form, footing and facing set before
  the windup, then CMA over several places at both rates (`9ef3f183`, `fbd33453`).

**Does not work, and why**

- **A blow that tracks a declared path carries a tenth of a swing's energy**: 2 to 7 J
  (`456313f3`, `80e47c7c`, `30a776e0`). *Repeated.*
- **An open-loop swing works only from the start it was searched from**: 1.5 cm of foot took a
  bonk from 96 to 63 J (`9ef3f183`); searched at one rate, it misses at the other (`a6e778e2`).
  *Repeated.*
- **An open-loop blow strikes where the target stood when it committed**; walking in, the bonk
  mostly meets the head with the shaft (`ac95c74d`, `7ed3c982`). *Shown.*
- **The bonk's time is its footwork's steps, not its footing**: 1.36 of its 1.9 s at a 1 m gap.
  Placing within 8 cm cut the footwork from 2.0 to 1.6 s without landing more; without its footing
  the swing lands 1 of 16 (`c460c637`, `f61dd813`). *Shown.*
- **A swung sword cut fails on its edge's orientation, not on speed**: the grip lays the blade
  square to the hand (`13ad8999`, `9ca0a63d`). The thrust is suspected of failing on the same
  grip. *Suspected.*

**Not yet tried**

- **A faster bonk by fewer or quicker steps.**
- **A steer inside the stroke for a moving target.**

## Unarmed strikes

**Where it stands.** The Warrior throws two punches, `straight-punch/moving` and `straight-punch/head`, and
[the low swing](#the-low-swing-at-an-exposed-surface) at standing and fallen opponents; the Rogue and the Skeleton
throw the moving punch, the first strike the owner accepted in a fight (`8f55482d5`). No punch is thrown at a
downed foe (the owner, 2026-12-11: "we never had punching a downed foe"): the support fold that lowered the hips
for one is deleted (`9f98eb96e`), and a strike's asked height is carried by balance alone.

### The straight punch

**Where it stands.** The Warrior throws `straight-punch/moving` and `straight-punch/head`, each a stroke
authored apart from the legs with a learned steer on the arm. Both begin as the bodies meet and from close
in. Either alone wins about as often as the other (89.2 and 89.3% of 300 bouts, 92.0 with both). The moving
punch is the one skill in work (`man-straight-punch-moving-mxy0i3c5`).

**Works**

- **A strike made apart from the legs** (`e6ac1afc2`), its steer trained on blows thrown walking (`c6f963ccb`),
  its window where fighters stand (`2c10a7fbe`), the walk asked into the blow (`e29d81e7d`). The owner: "this is
  the first time we've made real progress on any strike skill". Half its landed count is the Mind valuing the
  life it takes over the life it loses (`aee4b6342`). *Shown.*
- **A punch begun as the two bodies meet** (`from: "meeting"`, `99a899804`): 90.0% of 300 bouts for 71.0. *Shown.*
- **Begun from closer in and further to its side** (`from: "close"`, `f04572d98`): +9.3 ±6.6 in a hundred over
  four fighters; he is shut out to the side 1.6 times a bout for 5.8. *Repeated.*
- **Ended once its fist has slowed, not on its clock** (`ends: "slowed"`, `3cde67a0d`): falls .35 a bout for
  .49, wins level. *Shown.*
- **Its network is a copy of the one trained, one layer of 64 units, 5,322 numbers in 8 bits** (both punches,
  `7cd11c722`, `e6953f3fe`; the trained ones are `git show 9a0c4bfec:assets/skills/strikes/straight-punch/moving.bin` and
  `head.bin`): 6.5 KB for 328. Over two setups, 600 bouts beside 600 on the same starts, wins −.2
  ±3.3 in a hundred, falls +.03 ±.06, compute 3.6 times the no-op's for 3.7. It gives 78% of the network's pushes. One setup alone read −3.8 and the
  other +3.3 (±4.6), so read a copy on both. 32 units (73%) deal a tenth less a throw. *Shown.*
- **What its network adds**: without it a throw deals .132 HP for .213. An elbow drawn back wins a third of that
  back (`e7c0c088b`, deleted); the rest is mass behind a fast fist, and no one joint gives it. *Shown.*

**What bounds it**

- **The ground.** In the .1 s a blow takes, one foot's push moves him .6 cm, and the push trades against the
  trunk's hold: weighed to either side he deals 1.5 to 2% of a life less in 2 s (`99db4d419`, `afd34302a`).
  A gain has to be speed he brings: a chest that goes 4 cm on in the first .1 s goes with 1.54 ±.27% of a life
  more, and 15% of his punches do. *Counted.*
- **The arms.** Of 1,520 moving punches 49% reach the body, 23% an arm alone and 28% nothing. The arm moves 13 cm
  between the throw and the touch, so where it is seen foretells little, and a 5 cm bow round it clears 3
  punches more in a hundred. *Counted.*
- **From over 1 m half are thrown as the two part**, and 63 to 70% of those deal nothing. *Counted.*
- **A fresh throw's wind-up is its speed**: with the arm truly held it peaks at 5.3 m/s for 7.9. A tracking
  controller never reached a person's 6.8 m/s, its lag being the stroke. *Shown.*

**Does not work, and why**

- **No gate on a poor punch, and no other window, has paid**: further out −19 in a hundred, held until the trunk is
  unwound −8. Hips turned off the foe, his own punch under way and the part aimed at do not make a punch poorer;
  under 1 m he loses life with no strike running and gains while one runs. *Shown.*
- **No clock, trunk or leg setting has paid either.** Each was read on 2,123 moments of fights and taken out: thrown by
  the body's state and not the clock (level at best), the free hand held at the guard, the spine uncurled or the
  legs braced for less, the trunk leant from the hips, let go sooner, the walk asked for more or gone on through it,
  a free choice of the next punch (−1.49 ±.39% of a life). He leans back 15 to 20° in close whatever he throws,
  and leaning back is not what costs him. *Repeated.*
- **The drill orders these backwards**: it throws one punch from upright at a foe that does not hit back. Judge a
  punch on moments of fights. *Shown.*
- **A lead counted on fights is mostly the moment, not the punch**: read what was dealt just before the throw beside
  it, take errors by bout, and expect prices true throw by throw not to add up to the best run of throws. *Repeated.*
- **An aim that weighs every part plays level** (`telling`, `edc548baa`, +2.2 ±10.6). It still scores the body's named
  parts, and is the default aim of both punches. *Shown.*
- **A controller tuned to one strength or speed cannot use more of either** (`94a3f567`, `b21d6687`), and a light
  body cannot meet a mass-scaled bar by speed: the Skeleton's fist meets .09 to .22 kg (`0c3b4599`). *Repeated.*

**Not yet tried**

- **A punch at whatever is there.** The owner: both punches "target hard-coded body parts instead of just punching
  whatever happens to be there". Neither does; no aim built so far answers it.
- **The moving punch's own motion**, by speed he brings into it: a step in first, then the throw.

Each reading in full, with every number: `git show 04d42b003:docs/approaches.md`.

### Measuring a strike

- **A profile the Mind fights by needs about twenty times sparring's 480 starts.** On 480 the draw
  decided whether two Warriors fought at all (91 % of a bout silent against 37 % on its twin)
  (`54dc338cc`). *Shown.*
- **A setting read on twelve bouts is noise.** Replays differ by a third, and the best of several
  read 10.95 landed a bout-minute on its choosing bouts and 5.97 on fresh ones (`8f55482d5`).
  *Shown.*
- **Beyond 1.5 m between roots a 3 s fight reading reads the walk in, not the strike.** Two thirds
  of such forks touch nothing in 3 s; the head punch's reading comes from inside 0.87 m (game
  `73cd53002`). What letting a running Option go costs, read from
  such forks, was 0 for every kind (`884771168`), so the Mind keeps a target a while (`Deciding.keep`) and reads no cost. *Shown.*
- **A strike's first runs in fights read a change as its fights do, at half the error in a quarter
  of the time.** Six changes measured both ways never disagreed (`0adeba08e` to `5511d7d0b`). A
  design of 26 settings only finds what to probe: three that summed to +0.0096 read +0.0007 ±
  0.0019 together. *Shown*, on one skill.

### The kick at a standing foe

The owner wanted a front push kick at the middle (2026-11-23: "dynamic and strong, not like today's slow
and awkward stomp"). Every front kick was removed on the owner's word: `kick/push` on 2026-11-30,
`kick/front` on 2026-12-16 (at `c2696e8de`). What they taught:

- **Works: a skill on one foot reads its feet every step.** Read once, the soles' outline went stale and every
  kick stalled in its transfer: .590 of bouts for .024 (`0b6886eac`). *Shown.*
- **Works: a strike that holds the legs gives them back to balance when it is knocked, and the set-down is
  balance's own catch.** 103 of 217 falls began with a blow in the weight shift; released, none (`6a339ee8f`). *Shown.*
- **Works: a drive aimed level at the mark, searched on blows on the mark alone** (`effcac59c`): 11 of 32 on it for
  2, .613 of 288 bouts; the owner: "the kick looks better now". Paid for any damage, a search sweeps the leg up. *Shown.*
- **Does not: the drill's falls are not the fights'.** A forward lean cut the drill's from 10 to 2 of 32 and left
  fights at 3.94 downs a bout for 3.88; holding the centre ahead of the sole, or a softer brake, bought fewer falls
  with fewer wins. *Shown.*

### The low swing at an exposed surface

**Where it stands.** `low-kick/swing` is the Warrior's one low attack, at a standing leg or a fallen body: the foot
folds back, sweeps forward and returns under the hip, asking for contact into whatever surface it first crosses
([the shared sweep](../src/skills/perception/sweep.ts)). It costs falls and wins more: without it he falls .36 a
bout for .45 and wins 84.3% for 90.0 (−5.7 ±5.4). The owner suspects it is simply broken, wants it tweaked only at
the margins, and lets no other work wait for it.

**Works**

- **Drive past the crossing from the supporting sole** (`a7d82ee07`), walk to mass at the toe's driving height, not to
  a bare extremity (`fc2632479`), and slow only for the last steps (`fallen: "gap"`, `6061fbaa6`): a hit in 66% of the
  foe's falls for 34. That wins no more by itself. *Shown.*
- **A kick carried to its blow must wait for its standing foot to land and hold the trunk throughout** (`landed`,
  `trunk`, `f5c6af9be`): 7% of those that reach the blow fall, for 25. `middle` (`e1a03c137`) brings the weight back
  between the feet in .54 s for .82. *Shown.*
- **Its outcome refitted on the mended kick keeps the good ones**: +2.1 ±.6% of a life each for −.5 ±.9, begun .33
  times a bout for 1.4, bouts won as often. *Shown.*
- **Beside a fallen body, travel limited to the radius the walk accepts, and the foot given back as soon as the sole
  loses its balance point** (`d92c8121a`): untouched falls 14 for 22. *Shown.*

- **The body stood over the sole's own middle, its toes' share in** (`d9bfad9d9`): the kick had read the foot's box and held him 30 mm
  behind it. On the 48 `wide` crypt starts 46 won for 40, 25 s in gaps over 10 s for 39 (−14 ±11); falls 2.21 a run for 2.69 (−.48
  ±.64) and 300 mirror sides (.223 falls for .217) not told apart. *Shown.*
- **A place beside a fallen foe held while it is good, not for a second** (`fba4044f1`): the spot moves less often. Not
  shown to pay: 44 of 48 crypts won for 46, 32 s in gaps for 25 (+7 ±10), mirror falls .210 for .223. *Shown.*
- **One play of the 48 starts is one draw**: that same fighter won 44, then 45 and 39 with a number of his Mind's moved by .01, 128 of
  144 in all. The changes below read against the 44 alone, at 36 to 38 won, are each −.10 to −.14 ±.13 against the three. *Shown.*
- **A place held harder is worse, not better**: not let go for a limb while he is over .5 m off (`4e6c37652`), nor for a way with less room than
  a place is chosen with (`ab86808d3`), the walk facing its way till the last metre (`3eff1b956`). 144 crypts a version, won 128, then 119,
  then 107 (−.15 ±.09 in all); of his time up walking to a kick took 33, 35, 38%, his damage a second .030, .028, .026. The place let go
  is found again the nearest from where he is; held, he walks on to an old one. Every loss is the clock's. All three out. *Shown.*
- **One place a strike beside a fallen foe, on the side he is on his way to** (`fc6f7b56c`), for one on each side: 78 of 96 crypts won for 87,
  his damage a second up .0286 for .0298, his time up walking to a kick 34% for 33%. Out. *Shown.*
- **A walk to a kick is mostly its start**: with over .6 m to go he goes .01 to .15 m/s along his way in its first second, .2 in the next, .35
  after three, at whatever he was doing before, and most such walks are over in one to three. Told to face its way (`3eff1b956`) he turns
  toward it at .34 rad/s and closes no faster (.18 m/s for .20). *Shown.*
- **A step in that ends as its foot lands** (`3eb7ca4ec`): steps in cut in the air .36 a start for .74 (−.38 ±.22). *Shown.*
- **A kick at a fallen foe pays by how near his place he begins it**: within .3 m of it .11 of a life each (537 kicks), over .5 m off .047 (689),
  and 1.6 s either way. At the .18 m/s he closes at, walking on pays no more a second than the poor kick. *Shown.*
- **A standing foe pays three times a fallen one**: over 144 crypts he spends 71 of a fight's 101 s on a fallen foe, at .018 of a life a
  second, and 29 on a standing one, at .059 (.083 while punching). 53 s go to foes down for 15 s or more. *Shown.*
- **Waiting for a fallen foe to stand would not pay**: left unstruck it gets up in .035 of the seconds, struck in .024. For some 19 s
  a fight another foe stands meanwhile, by the first walks of each. *Shown*, the 19 s *counted* from a part.
- **A strike reads a foe's hit points** (`074c05956`): it had priced a kick at a skeleton as at a man. Correct, and the fights
  are not told apart: 79 of 96 won for 87 (−.08 ±.10). *Shown.*
- **How long a walk to a kick is expected to take is about right**, and 15% of those in a gap over 10 s end in the kick; 59% go over to the
  other foot's. Over 3,210 such changes half turn his way by under .3 rad and his way left falls from 1.8 to 1.6 m. *Shown.*
- **He is slow to a far place because he goes sideways or back**: along his way .45 m/s within .5 rad of his facing, .29 at a right angle,
  .13 behind him. Alone in the open he turns to it and covers 3 m in 5.5 to 6 s from any facing. *Shown.*
- **Stuck by a wall, two causes**: a weight shift onto the foot by the wall never ended, his hips held 2 cm short of it (`df3cba50e`); and a
  hand pressed in at a joint of the Crypt's walls was held there (`229c00573`). Of 24 starts by a wall 12 froze with the second mended
  alone, none with both. *Shown.*

**Does not work, and why**

- **Waiting until he is not tipping back over the standing foot**: before that mend it could not come to pass, and 1,248 of 1,554 weight
  shifts ran out their second (24 of 48 crypts for 40). After it, no gain: 43 won for 46, 2.21 falls for 2.21. Taken out. *Shown.*
- **Forecasting the swing as far as the foot really goes**: he kicks from a crouch, hips behind the standing sole, so the foot is .09 to
  .20 m short of its forecast. Forecast 150 mm shorter (`fb15a8a06`), fewer kicks met nothing (12% for 17%), but he stood nearer, his
  leg more often on the foe before it drove (176 of 499 kicks for 145 of 474), and each did .084 of a life for .107: 36 of 48 crypts
  won for 44 (−.17 ±.15). Taken out. *Shown.*
- **With it, a place where the kick meets the heaviest part it is about** (`fa4fc56a0`): the chest was still met first in 8%, 38 of 48
  won. With the forecast as it was (`96a94e001`), 36 won for 44 (−.17 ±.12), 2.8 falls a start for 2.3. Taken out. *Shown.*
- **At a standing foe the step in before the kick is what loses**: 9% of 892 kicks, 1.2 s to the swing for .2, −6.1
  ±2.4% of a life each for +.93 ±.35 of the rest. *Counted.*
- **What it meets decides what it brings, and the part it is sent at does not foretell it**: trunk or head 15.8% of a
  life, a thigh 5.7, a shank or arm 3.0. All of it is 1 to 2% of a life a bout. *Shown.*
- **Its falls are on the way to it**: with the foe up 1.2% of those walks end in a kick and 11% down; the kick itself
  adds 2.2 ±1.4 in 100. Kept for a fallen foe (`foe: "lying"`) it moves the falls to the back step and the punch's walk
  and lessens none; off by default. *Repeated.*
- **The foot passes outside the point it is aimed at**: .08 m to its own side as it gets there, over .1 in 4 of 10 (913 kicks at a fallen
  foe, 96 crypts, `745f12235`). The drive is solved once, from the pelvis as it starts, and the pelvis then rolls away from the kicking
  leg: about half of it. Within .1 m outside a kick does .12 of a life, past .2 m .065. Of 972 that drove 302 did no harm: 158 met nothing,
  93 of them past .1 m outside, and 82 had the leg on him already. Read only, not mended. *Counted.*
- **`lean`, `ahead`, and a Mind made to carry every kick through** each cost the blow or the bouts (29.4% for 43.9; 36.7%
  for 51.1). Refits of a shared model beside it left fighters standing without a strike: check whole bouts after a fit
  (`28a36ca92`). *Shown.*

**Not yet tried**

- **The owner's aim that a bout against the Skeleton ends within a minute**, in three of four: 16 of 110 when last read, a fallen
  foe hit twice in 60 of 262 falls (`9a1547833`).
- **The way to a kick, walked under the state value's leaf or run**, where about half such fighters' falls come.
- **The kick's outcome refitted under that leaf**, where it is thrown 1.4 times a bout for −2.3 ±1.5% of a life.

### The low kick at a lying foe

- **A stalled Warrior rarely has a kick ready.** In three stock Rootbound fights
  (`5726a5332`, `4f6d53800`, Node, rapier-coordinate at 120 Hz, one step of delay),
  five windows against a lying foe spanned eleven foot readings. At fresh choices both
  ready kicks against downed foes were offered and started. Of 54 ready feet against
  standing foes, all reached the offers, 24 were asked for and 23 started. One lost
  its window before delivery. Forcing the other 30 produced 16 wounds but less mean
  outgoing damage in four seconds, 0.300 HP against 0.534. Two earlier kicks rejected
  for uncertain transfer did wound a downed skeleton (`4863a857a`). At the three late
  stalls both feet against both survivors launched 12 times without a foot wound.
  See [the walk](#walks). *Shown.*

The owner: "it doesn't have to be a stomp, it can be like kicking a football or anything". The stomp went on the owner's
word (2026-12-01), the retired `low-kick/front` with it. *Works*: a window read at the target's height and drawn in to
what the leg reaches there, begun in 41.5% of falls stood over for 13.0 (`d667c9199`); a way round the body swept along
the feet's lines, half the trips (`32aa236da`); a transfer that ends where the kicking foot would catch the body
(`715de39e1`). *Does not*: it fails at its aim, not its energy (of 37 that drove 7 met the trunk), and the clear ground
beside a body is past where the leg reaches a flat trunk, .73 to .93 m for .57 to .68. *Shown.*

### The head punch

**Works**

- **The head pays**: it takes twice a blow's damage, and trunk punches decided the fights (`c269aae7b`). It pays where no
  other strike would be thrown (+.0248 ±.0044 a throw) and nothing in a trunk punch's place (`b1f6a40cc`). *Shown.*
- **Its arm let go sooner and its rear hand held firm by the face** are its largest gains: 65.4% of mirrors for 58.5
  (`f5a5152bd`, `5511d7d0b`); the face aim, .05 m under the head's centre, +.006 (`bb3654f6f`). *Shown.*
- **Its network is a small copy**, 6.5 KB (`e6953f3fe`): [the straight punch](#the-straight-punch).

**Does not work, and why**

- **It has no room chest to chest**, where the forearm stands upright against the chest; holding the elbow or stepping in
  landed fewer. *Shown.*
- **It pushes the body aside, and its falls come from there**: ended under .3 m/s aside 1.0% fall within 2 s, at .6 to .9
  19.6%. The speed is made in one walking step, lifted with his weight off the other foot, mostly the foot opposite the
  punching hand (16% end so for 2). *Counted.*
- **He doubles over in a run of punches, and most of its falls follow**: 18 of 24, where 8% of steps lift with the trunk
  over 45°. The bearing hip lets him go, at 8% of what it can give, and he is left bent over a straight leg; a moving
  punch bends his spine and is up again in .5 s. No blow does it. *Counted.*
- **The fold mended wins no more.** The legs braced against what the waist gives and not its whole strength (`dc88f505b`):
  folds .85 a minute for 8.34, falls .20 a bout for .26, wins 88.0% for 92.0 (−8.7 to +1.0), as he loses the forward
  lean his damage comes from. Taken out. *Shown.*
- **What a drill or a fight moment deals does not carry into fights by itself** (`014ad0b7b`), its actor trained again
  included (`a2f989574`); and nothing recorded at the pick tells a throw that lands from one that does not
  (`e101ea955`). *Shown.*

**Not yet tried**

- **A stroke that does not push the body aside**, or a step under it begun by the foot on the punching hand's side.
- **The trunk held upright by the hips through a walk's step under a punch** (`WholeBodyAsk.turn`): a quarter of the folds
  follow moments that miss the most pitching moment. That it is why he folds is *suspected*.
- **A shoulder and hip turn into the blow**, which lookers find missing.

## Guarding

**Where it stands.** The buckler ward meets about 98% of club and 80% of sword blows for the Warrior and the Rogue
(`e563ce37`), and one guard covers with what each hand holds (`90dc6d6bc`). Against punches there is the back step: .601
of 288 bouts when it was new (`fd8ec9d56`), and level without it on the search's later fighters (66.1% for 63.3).

**Works**

- **The buckler ward** holds the face between the foe's weapon hand and the body, led through the sense delay.
- **One guard, warding with a face where an item declares one.** Two Options under two names had the Mind take the cover
  and the buckler ward nothing, .845 HP lost a trial for .117 (`5baf9e257`). *Shown.*
- **A body already moving away when the punch fires takes fewer**: 16% of punches at .5 m/s for 38 standing. The sway
  aims its capture point over the rear sole's middle: down in 1 of 48 drills for 10 (`fd8ec9d56`). *Shown.*

**Does not work, and why**

- **A cover or a step begun on seeing the blow is too late**: a punch lands .225 s after firing and a body sees .15 s
  late, a weapon's threat shows .14 to .16 s ahead and the hand needs .3 (`00dd461a`, `fd8ec9d56`). *Repeated.*
- **Being opened on costs some 8% of a life a bout, the most a step back can win**; 50 of the 71% he loses go while his own
  punch drives. *Counted.*
- **A guard and a cover protect no more than a walk does**, over 223,262 decisions within 1.7 m; a hand at cover is a hand
  not countering (`8b3c65b8`). *Repeated.*
- **A threat reader is measured against the blow's truth before a guard is tuned on it**: the golem's read "idle" on 82% of
  asks after weeks of tuning (`ef839a1e`). *Repeated.*

**Not yet tried**

- **`back-step/retreat`**, a real step out: in its drill 0 of 21 are hit for 8 with the old one and 18 standing, but asked
  again and again it is caught between steps. In development, at rest, unread in fights.

## Minds

**Where it stands.** Every fighter chooses with a tree search over Options: `option-tuned` for the
empty-handed man, the shared settings (`option-standard`) for the rest, `option-aggressive` for the
rat. The empty-handed man's is among the strongest the hub has rated (`option-eca297`, 1339 at 3.63 times the
no-op's compute, 2026-12-24, its punches on their small networks); `option-8b3708` is level with it at 1328
and 3.11. It prices each Option from measured models (what each strike brought, walk times, the foe's
pressure, up and down) and guesses by hand of falls and tries on the ground, follows a line that ends lying
on to its feet, backs up the mean of its lines, and is guided by the search-order prior at 10 runs.
**Without a search**: the Options run by their rank (`option-ranked`; the Arena's Reflex, with the run) rate 1180 at 2.85,
won all 44 bouts against a foe that stands or collapses and 7 to 9 of 22 against each tree fighter; drawn by
the search-order prior alone (`unsearched`, `option-e30e01`) they rate 1084 at 2.90 and won 5 of 22 against
the default's tree. Neither has beaten the tree, and neither is much cheaper than it: the search is the
smaller part of what a fighter costs. **The still opponent** (`still`) is the rise and rest run by
rank. Both stand up in 5 to 7 s from the back, the front and a side, as the default does. A reflex Mind of its own before
them asked for the first ground skill in its kit's order, always to brace: of 40 falls in a round it rose
from none, and rated 685. No fighter has knocked the still one down in 154 bouts: it dies on its feet. With the back
step on both sides an earlier default's mirror stood off (16.6 % silent against 7.3 %, `76f63b6ec`);
this one's has not been read for it.

### The objective

- **Works: aggression, the life taken valued above the life lost, makes a mirror fight.** Priced evenly every trade loses on
  average and five of nine pairings threw nothing in 60 s; at 2 two Warriors threw 142 blows for 13 (`c5c1df0fe`, `aee4b6342`).
  Initiative .5, a blow now worth more, was the one other setting whose move beat the default (`5a8550c23`). *Shown.*
- **A stand-off at an aggression that should fight is a price leaning against closing**, a second in reach priced 2.3 times what
  it took; three price repairs had them fight (`b188c2d3f`, `54dc338cc`). *Shown.*
- **Does not: an objective that charges contact without paying damage teaches stand-off** (`a9c7a28c`, `c8e7e39a`). *Repeated.*
- **A Mind that can sway back quiets its mirror by 10 to 12 points**, however its foe is modelled or its line's end pays the sway:
  an Option priced honestly among Options priced over is taken as a wait, and one that claims to leave the body where it began is
  run as a cheap place to stand (`76f63b6ec`, `57b89f611`, `dac468d58`). *Repeated.*

### Pricing an Option

**The rules a fighter's models keep** (the owner, 2026-12-21):

- **A few KB each, 32 KB for all a fighter loads.** "there is no conceivable scenario where a 1MB model is usable for a
  mobile game"; "if a few KB is not enough then that's a bug in our code". Size is a limit, never weighed against rating:
  where a larger model wins, the fault is looked for in the inputs, the rows or the fit.
- **No predictor reads another's answer**: "no point in stacking two predictors where one would work". One that needs it lacks an input.
- **One outcome model a body and skill** (`strikeOutcomes`): how long it runs, what it deals and takes and how it leaves the body,
  from one forest whose every leaf holds all its answers (`growJoint`). It reads the foe by what is sensed of him, never by name.
  It is fitted on runs carried through: one his Mind drops before its commit is left out. The empty-handed Warrior's strikes have
  theirs; the hold, the guard, the walks and the ways up do not, as a perfect choice would bring little ([the search](#the-search)).
- **The state value reads the two bodies alone**, never the Options on offer: with those, one position was worth another number once
  a skill was added.
- **A state the search imagines is read by what came before it**: read as fresh, a punch after the other hand is priced .013 to .015
  of a life too high.
- **The empty-handed Warrior's strikes alone, until another body's or an item's are developed.**
- **A data version is a set of these fits named by its content** (`assets/minds/versions/`, written by the hub's
  `POST /predictors/version`), read by a Mind that names it in `data`, and never the default unread.

**Works**

- **The strikes' outcomes fitted to strikes of its own bouts carry the choice.** Without them the best fighter fell from 1422 to 1148
  (`0b4af0`). Refitted on the fighter's own bouts they cost nothing and he falls .30 a bout for .45 (`af70f9`). *Shown.*
- **Predictors of 4 KB play as well as the ones of several MB they replaced**: +4.4 ±10.1 in a hundred. *Shown.*
- **A price fitted from forks and bouts, whole, needs no correction over a base price**: the correction, the measured fall rate, the
  measured tries on the ground and the measured foe movement each read truer than the guesses by hand and won nothing (three at once
  −1.7 ±9.8). All are gone (`5fcd2ee91`). *Shown.*
- **Rising needs its reason told**: with `tail: "risen"` (`b50392f08`), a line that walks on to a strike only while the body is down,
  he is up in 85% of his spells for 58. Walked on while standing too it lost 17.8 ±11.0. *Shown.*
- **A foe is read to throw a strike only from a posture a trial of it began in** (`20c0c27b8`); before, a lying Skeleton held the
  Warrior off at 57 of 59 decisions. *Shown.*
- **One price does for a body up and down** (`downCost: "pressure"`): level with posture's own. *Shown.*

**Does not work, and why**

- **A truer price of a strike wins nothing more once it is near.** Refitted to rise with his speed as the blows do it won 92.0% for
  92.0; trees of any size explain 4 to 5% of what a punch nets, and the foe's true pose 7 to 9%. No more inputs. *Repeated.*
- **The Mind prices what it chooses about 1.5 times what it gives, because it chooses where its readings run high**; priced true it
  strikes at other times, not better (.500, .483). *Shown.*
- **A punch priced under nothing is thrown all the same**, 81% of such decisions, and turning it down wins nothing (`950ab53f1`). *Shown.*
- **A reading at a start no trial began like is borrowed from trials unlike it**: the band 1.0 to 1.19 m priced 2.5 to 15 times what it
  takes (`54dc338cc`). Measure where the fighter chooses, not at drawn starts. *Shown.*
- **A strike's price for a struck body never measured is a guess**: read as the nearest, the rat's bite .027 for .004. *Suspected.*
  What a body holds and who is struck are numbers on a trial, never what finds one (`540ddff7b`).

### The foe

What the foe will do to him is [one model](../src/minds/option/predictions/exchange/observed.ts) of movement, posture and equipment
from a delayed view, so adding or removing a skill cannot change what a fighter expects of its foe
([the check](../tests/minds/option/opponent.test.mjs)). His own strikes keep their predictors.

- **Works: a pressure measured in bouts prices what bouts give; the rate from the foe's strikes did not**, 17 to 20 times its loss for
  .89 to 1.10 (`179fa76b9`). It cut the squared error within 1.4 m by nine tenths and fought level or a little better. The two
  readings by the catalogue of strikes are gone (`597964b61`). *Shown.*
- **It holds the blow coming, so a blow priced beside it counts twice.** *Shown.*
- **Two foes cost .79 of the sum of each** (`16d74daf4`). *Shown.*
- **Does not: how he models his foe hardly moves his play.** No reply, the foe still, carried on or measured: .469 to .498 against itself
  (`42690292f`); replies searched, .513, removed on the owner's word; a per-opponent correction raised the error. *Repeated.*
- **Not yet: the Skeleton's own bouts.** The Warrior reads it as a foe that out-hits him and keeps off while it stands.

### Walks

- **Works: a walk timed as the record's walks arrived, where both bodies stand** (`walkArrivalTime`, `67f110d23`): .614 when new, and in the
  Warrior's default. Fitted on walks that arrived it is four times too short, as those let go are left out, and on the tail it
  decides nothing; under the state value's leaf it does. *Shown.*
- **Does not: a walk that arrives at speed**: 21 to 25 fewer won in a hundred, twice (`5a07eaa91`). *Repeated.*
- **The square walk beside the walk loses or is level**, a play each 1330 for 1446, 1295 for 1429 and 1421 for 1451; over 300 bouts −1.7 ±5.2
  with bouts 8.9 s shorter. **The run beside the walk** ends bouts 5 s sooner, wins no more and falls .43 for .26. Both stay
  pickable. *Repeated.*
- **One navigator is level with two**: over 300 bouts the Warrior's default wins .51 ±.06 without Local clearance, the fighter that does
  not search .45 ±.06. Local clearance found a route only where the way was straight, so it is gone. *Shown.*
- **A gait chosen inside the walk is level with the gait searched as a branch.** *Shown.*
- **A place to strike from is picked where the body has room**, by the navigator's own clearance: of the solids and of every other
  fallen body. Picked by the foe alone, it stood inside the crypt's sarcophagus or the next skeleton for 249 of 250 refused
  seconds. One clearance says where a walk goes and what it is sent off: a second, .9 m about a fallen body, held it still between
  the two for two minutes. *Shown.*

#### Earlier Rootbound and navigator comparisons

- **A refused approach could keep winning the search.** Before strike sites used clearance,
  the Warrior killed one of three on each diagnosis seed. Across the three final damage gaps,
  309.41 of 351.54 s reported an unreachable
  walk (`5726a5332`). On 858824858 and 177013 the walking margin overlapped the fallen
  body's box at the start but cleared its individual limb bounds. With collisions intact,
  steering toward the refused spot reached a usable kick on 13 and 177013 before reaching
  the spot. On 177013 steering around also reached a kick and avoided the fall on the direct
  line. Neither way reached a strike in six seconds on 858824858 (`4863a857a`). *Shown.*
- **Trying another angle after a failed approach helped some clears but left stalls.**
  The walk Option's `blocked: "range"` (`9bc5fcc05`) asked the navigator for another
  angle at the same range while pricing the original place. Against three unarmed 2 HP
  skeletons, the stock and alternate walk cleared 0 and 1 of 3 diagnosis runs, 0 and 2 of
  3 reserved, 2 and 4 of 6 additional. Gaps over ten seconds fell from 42 to 35, yet the
  only clear without one was stock on 491053. Its longest gap rose from 9.27 to 70.16 s.
  Both won all three single-foe controls, each with stalls in two. The eight matched Arena
  results were unchanged.
- **With one walk and the kick's own forecast** (`e6e2f3081`, hub diagnosis, 180 s),
  the alternate angle cleared 13 in 142.11 s where stock killed two. On 858824858 it
  killed one where stock killed three and opened the door at 164.99 s but had yet to
  exit. Both cleared 177013 in 77.25 s. All six runs had gaps over ten seconds.
  The longest gaps in seed order 13, 858824858, 177013 were 23.34, 24.33, 13.53 s
  for stock and 20.18, 24.33, 13.53 s for the alternate angle. *Alternate angle retired.*
- **Removing a walk branch changes what the Mind thinks a position is worth.** Visibility
  alone scored 0.405, margin −0.003, on the older `option-lean` (`93c1b09cf`). That test
  changed both the routing choices and the search. In the hub on the tuned empty-handed Warrior
  (`5799bdb81`, Node, rapier-coordinate, 120 Hz, one step delay), making Local use Visibility's
  detours, or routing both choices through one Visibility navigator, preserved every sampled
  centre and outcome. The controls covered eight open Warrior fights, one Skeleton fight,
  three Rootbound seeds and a sarcophagus. On all 90 failed Local searches Visibility also
  failed. With only Visibility on `walk-to`, the Warrior won 11 of 20 against stock over ten
  gaps with sides exchanged, 19 fights ending by drain. It exited three of six Rootbound runs
  against stock's zero. All six had stalls. Disabling Local for the
  Warrior's whole kit also cleared three, gaining 177013 and losing 1874131591, and left
  a 171.5 s gap on 406861439 (`0aebca9a5`, `8570c5cf0`). These panels establish no
  general strength advantage.
- **The fitted leaf counts the duplicate walks.** In the first ten seconds of the eight Warrior
  controls, 830 of 832 searches reproduced every price and the random stream word on replay
  (`0aebca9a5`). On those same roots dropping Local walks changed the highest-priced line
  27 times, ignoring the navigator label. In 24 of those the line followed the walk count
  shown to the [state value](../src/minds/option/predictions/value/state-value.ts) whichever
  branches were searched. The other three followed the search. Walk edges per root halved
  from 18.94 to 9.47, actual walk model calls barely moved from 302 to 300. *Shown.*

### The leaf and the state value

- **The tail, a line played on to 20 s by its own prices, falls half as often as a table leaf, at a quarter more compute.** The state value read
  from the two bodies alone (4 KB) with refit walk times wins 93.0% of 300 bouts for the tail's 92.0 at 2.89 times the no-op's compute
  for 3.69, and falls .51 a bout for .26. Nothing tried takes those falls away: they move from the back step to the walk to a kick. So the
  frontier holds one of each. *Repeated.*
- **Weighed by when it says the life comes** (`state-value-by-when`, `2dbbce2ff`) it beats even weighing, .575, with as many falls. *Shown.*
- **Does not: reading truer held out is not by that a better guide to choosing** (.646 for .750, `b6899c153`). It reads who is ahead, not which
  leaf is better: across one search's leaves it spreads .03 for the tail's .46. It learns from the play of the Mind whose rows it fits.
  *Shown.*
- **The leaf judges a position well; where each Option is said to end is what is wrong**: read at the true ends it puts 47 of 54 pairs in
  order, at the said ends 15. *Counted.*
- **Mending one of the tail's errors alone stood the mirror off**, as they cancel (`df6bd5180`); authored line ends play even at best
  (`cdbe93aba`), and an Option run again wherever it is still offered lost 20.6 ±10.2 (`01af28a60`). *Shown.*

### The search

- **Works: a state worth the mean of its lines, guided by a prior that reads no Option's kind, at 10 runs.** Mean over best line .646 of 576
  bouts (`e5eacbb22`); the prior .619, as strong at 10 runs as 50. Warm starts keep only what a search found past each first step (.565).
  *Installed.*
- **Works: a chooser keeps a running walk's target its second** (none .397); no measured charge for switching replaced it. *Shown.*
- **Does not: keeping it while the walk is on time by its own price** (`17a97f4d5`), so he would not go from one foot's kick to the other's:
  as much of the fight went on changed walks (25% for 27), for the spot jumped too and put him behind. 37 of 48 crypts won for 128 of 144
  (−.12 ±.13), mirror falls .233 for .210 a side ±.06: neither told apart. Taken out, as it did not do what it was for. *Shown.*
- **Does not: a perfect choice at each state would bring almost nothing**, +.4 ±1.0% of a life over 3 s, over 80 states with every Option forked 16
  or 32 times. More wins come from what the Options do, as the punch's window and timing did. *Shown.*
- **More runs or decisions buy nothing**, on the tail or the leaf (15 for 10, 30 a second for 20, 300 for 50). Nor do priors from each Option's own
  step, every end priced at the first run, holding an open Option, or playing Options forward. *Repeated.*
- **The `valued` chooser, every line two deep with no leaf or prior, is weaker and dearer**: 1347 at 7.7 times the no-op's compute for 1408 at
  3.1. *Shown.*

### Timings and cost

- **20 decisions a second and a search every .1 s**: 20 Hz plays 60 even for a sixth less, 10 Hz loses (.344); a search every .05 s won .807
  against .2 s, .25 s lost (`0e79d9e37`, `9d1de3287`). Seeing 50 ms sooner is worth about .04. *Counted.*
- **Deciding again as a stroke ends loses**: falls .59 for .45 over 300 bouts (`4d82b0b6c`). *Shown.*
- **No cache of the search saves time worth reading**, and reading a state once for all its Options saves nothing: the time is in walking the
  predictors' trees (`a2151597c`). *Shown.*

### Choosing without a search

- **Works: drawing by the search-order prior's chances** (`unsearched`, `5fcd2ee91`). It reads an Option by what its first step brings and where
  it leaves the body, never by name. He beats the opponent that stands and the one that collapses, 7 of 7 inside 90 s. Taking the likeliest
  instead lies braced for good after his first fall, as what is taken at many looks hides what is taken at one. Its rating waits
  for the hub's plays. *Shown.*
- **Does not: a table of prices by an Option's name is dead with the next skill** (`e9d705153`): it never went to a foe that waits. Gone.
- **A whole-fight learned policy (PPO, NEAT, evolution, cloning) never passed a bar against a designed mind**; learning won only on single
  skills, on the earlier golem physics (`58afe766`, `c83e592d`). *Repeated.*

### The frontier of the empty-handed man

A fighter is a configuration: a body, its loadout, its skills and its Mind's settings. The frontier is the fighters no other is both
stronger than (rating) and cheaper than (compute, times the no-op Mind's), on the game as it stands. The hub reckons it (`GET /frontier`),
and the game offers a few that work across the range they rate, no two within 50 of each other
([`hub/frontier.json`](../hub/frontier.json); the rule is `listedOf`, `src/app/hub/ratings.ts`). What the search of
December 2026 left:

- **Two kinds of fighter**: the tree on the tail (`eca297`, 1339 at 3.63 times the no-op's compute, .26 falls a bout) and on the state
  value's leaf (`b0566f`, 1254 at 2.92, .51 falls). A rating moves with who is in the pool: before the still opponent and the reflex got up
  they read about 1420 and 1370. The Warrior's default is `eca297`'s setup.
- **What brought the gain was the punch**: begun as the bodies meet (+19 in a hundred) and from close in (+9). Of 31 one-part changes to the Mind
  from `210a6c`, none is shown to gain. *Shown.*
- **Level, so left to choice**: `balance/push` for `balance/thrown`, the roll and Rock up beside the ways up, the lowered stance (never taken), the
  brace (3 s less down a bout), the prior on the leaf. Worse: strikes' outcomes left out, the square walk, the `valued` chooser. *Counted.*
- **A gain found by a search shrinks when read again**: call an added skill one only once the rows show it run. *Repeated.*

### The rat

The owner, 2026-11-24: "i want to get this to the point where the rat can reliably damage, and ideally defeat the warrior
within 60 seconds"; then, at least 1 HP within 60 s, its body open to change. Read then, on the Warrior of that week: 1 HP
or more in 40 of 48 bouts and 9 won, alive at 60 s in half. Not read since, and at rest until the rat has its own development.

- **Works: steadiness 25** (the owner keeps it), 42 of 48 for 17 at none; **its Mind at its best line and aggression 5**
  (`option-aggressive`), 38 for 29 on the mean; **the bite's hold and reach made true to its teeth**, 16 of 16 in its drill.
- **Does not: a foe's pressure read from his strikes' rate** held it off, .73 of its life a second for .04 measured. **A bite at a shin
  ends with the shin lifted for a stomp and the rat rolled**, whatever the hold's length or the neck's level. Down, it steps
  before four paws bear and rolls again. No Mind setting keeps it alive longer: killed within 60 s in 17 to 29 of 48 under each.
- **Not yet: a way out of a stomp but its gaits**, and its Mind priced from its own bouts.

The full record is `git show 04d42b003:docs/plans/2026-11-24-rat.md`.

### Measuring a Mind

- **Level is read on 300 bouts from shared starts, wins with falls and margin beside them.** 180 tell a gain of ten in a hundred and no less; +10.6 at
  47 bouts was +2.0 at 300. Read a change on two plays or two setups, and on the starts only the second has. *Repeated.*
- **One play's rating of 132 bouts moves 35 points or more by luck**: 1521, 1556 and 1523 for one fighter, and `1e7a48`'s 1541, whose 121 wins were 112 on
  the ratings it met. *Repeated.*
- **Compute is read in three quiet rounds**: one fighter read 2.52 to 3.31; two are told apart past about 10%. A process's first turn reads
  high and is left out (`102136cc0`). *Repeated.*
- **A predictor is judged first on tries it was not fitted to**, life dealt and taken beside the net, then by forks where it changes the choice,
  and by bouts only against harm. A fork's label is sure for seconds and place, not for life. *Shown.*
- **A mind cannot fight better than its skills deliver** (`747e9f47`), a rating a health lead can win measures static blocking (`57874d73`), and
  mirror pools rank a mind by its own shape (`87b74cb6`). *Repeated.*
- **A drill's own orders may make its figure**, and a bar's two halves must be one command's protocols. *Shown.*

**Not yet tried**

- **What the chosen moments hold that a start does not**: the foe's action and its progress, the seconds since the body's own last action.
- **A search spread over steps that keeps its work.** The owner: "right now it does 100 per step, and discards everything every step. what if we
  wanted it to be incrementally performing some number of search iterations per step".
- **A universal value function of authored features**, several Minds with none dominant being an outcome too: "we can have player agency
  (choosing the Mind config) if it turns out that the fighting performance has a rock-paper-scissors dynamic". The owner's wider aim is "a
  general ai testbed, that we can experiment on without being locked in to one way of doing things". The longer list of parts named for it is in
  `git show 04d42b003:docs/approaches.md`; none is ordered.
- **Several units beyond two on one**, each body and loadout crossed; Skeletons are priced about 20 times what they deal.
