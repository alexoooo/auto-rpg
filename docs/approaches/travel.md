# Travel

**Where it stands.** The Warrior walks staggered on `balance/thrown` and holds no run by default; the Rogue and the
Skeleton walk square on `balance/push` and run on the clip cycle `cycle-run` under one learned actor
([where the feet go](#where-the-feet-go)). That run reaches 4 m/s from rest and holds 4.73, but cannot start by
itself, go under 2.75 m/s or stop quickly; `sprint`, the authored flying run, does all three and is pickable
([starting and stopping](#starting-and-stopping-the-run)). In bouts the walk is not a person's: it crouches with the
trunk back, shuffles with the feet together and drags its swing foot.

## The run

**Works**

- **`cycle-run` under one learned actor**: 4 m/s from rest, held at 4.73 on toes (`10097fac`).
- **A run lost to a body change is restored by retraining its actor, not by searching the cycle's settings**
  (`7db04797`), and only once the authored run works alone; `979a07ec7` skipped that and every checkpoint lost.
  *Repeated.*
- **Given the run beside his walk the Warrior ends his fights sooner and wins no more**: 90.7% of 300 bouts for 92.0,
  5.0 ±2.1 s shorter, falls .43 a bout for .26, 87 of the 130 in a run to a kick. *Shown.*
- **Its network is the last one over 8 KB**: `run.bin` is 34 KB, 55 inputs through two layers of 64 to 14, and a small one beside it.
  It is still to be [copied small](../recipes/training.md#copying-a-network-small), as the punches' were. *Not started.*

**Does not work, and why**

- **Without its actor the clip run does not reach its pace** (`9b780db09`), and every change that sped the authored
  ones up threw them down (`c51bf5999`). They were deleted (at `b33960dee`). *Repeated.*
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

- **The solved muscle ceiling as a world `actuation` law**.

## Starting and stopping the run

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

## The walk

**Works**

- **Balance's walk catches shoves by capture-point steps and walks to about 1.7 m/s** (`af46f126`,
  `62c7a814`); it turns on the spot, a quarter round in 1.7 s, read from the legs' heading and not the
  trunk's, which the punch's twist upsets (`TURN_STEP`).
- **A crouch comes out by length of step, not by asking height.** Steps lengthened to the leg's reach
  and vaulted held 1.39 m/s on a stance knee of 26° for 46 to 57. That walk (`stance/upright` and the
  strides, at `b33960dee`) is deleted. *Shown.*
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

## Where the feet go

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
- **Balance's eight step rules made one.**
- **Why the walks back and to the side stub** ten times as often as the walk up to a run.

The long form of every reading is the feet plan
(`git show 225b2b4da:docs/plans/2026-12-11-foot-placement.md`) and the push-off plan
(`git show f60353262:docs/plans/2026-12-11-push-off.md`).

- **A gait is in the game only when the game chooses it**: an installed run went unchosen until the
  Braced walk's price and the lowering wrapper were fixed (`b61f11d6`). *Shown.*
