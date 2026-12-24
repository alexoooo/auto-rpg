# Approaches

What each approach to travel, standing up, weapon strikes, unarmed strikes, guarding and minds has
done and has not, and why. Each section opens with where it stands, then what works, what does not
and why, and what is not yet tried; each finding names its cause, its deciding numbers and the
commits that show it (`git show <commit>` reads the story). It is kept current, not appended to: a
finding a later one contradicts or repeats is replaced, not added beside, and a section's opening is
corrected whenever what the fighters use changes. The long form of every entry up to 2026-12-11 is
this file at `4599f2449` (`git show 4599f2449:docs/approaches.md`). How a skill is made and judged is
[the skill recipe](recipes/skill.md).

Confidence: *repeated* (shown three or more times), *shown* (once or twice, plainly), *suspected*
(the cause inferred, not isolated).

## Travel

**Where it stands.** The fighters walk on balance's walk, which catches shoves by
capture-point steps and walks to about 1.7 m/s (`af46f126`, `62c7a814`), and run on the clip cycle
`cycle-run` under one learned actor, which reaches 4 m/s from rest and holds 4.73 (`10097fac`). In
bouts the walk is not a person's: it crouches with the trunk back, shuffles with the feet together
and drags its swing foot, 0.82 stubs a bout in the Warrior's mirror (`db4dc7ce8`). The Warrior,
Rogue and Skeleton now share `balance/push`, each with its own calibration and movement
measurements ([where the feet go](#where-the-feet-go)). The run holds its
speed but cannot start from a stand, go below 2.75 m/s or stop quickly (`0c959c5a`, `840a8ac0`). The
authored its-way run passed 6 of its cell's 32 trials, slow off the start and falling in the stop
(`4aa252347`); it, the quick-start run and the authored run were deleted (the owner, 2026-12-11;
`d5b8b9570`), and the findings below that name them were read on them at `b33960dee`.

### The run

**Works**

- **`cycle-run` under one learned actor runs at a running pace.** 4.64 m/s on flat feet
  (`1e4dd787`); on toes 4 m/s from rest, held at 4.73 (`10097fac`).
- **A run lost to a body change is restored by retraining its actor, not by searching the cycle's
  settings.** Three searches failed after toes moved the ankle stop 0.36 → 0.8 rad; the retrain
  restored 4.73 m/s (`7db04797`, `10097fac`). A retrain waits until the authored run works alone;
  `979a07ec7` skipped that and every checkpoint lost. *Repeated.*
- **An authored run with no actor (`walk-run/authored`) closes the opening sooner than the trained
  one.** In the Warrior's mirror (216 bouts each, `7d7c00c2f`) first strike 3.55 s against 4.52,
  knockouts alike (0.870, 0.875), falls from a run 36 against 19.
- **Given the run beside his walk he ends his fights sooner and wins no more.** Over 300 shared bouts
  90.7% for 92.0 (-1.3 ±4.6), 5.0 ±2.1 s shorter, and falls .43 times for .26 (+.18 ±.10): 87 of the
  130 in a run to a kick (`b46053` for `af70f9`). *Shown.*

**Does not work, and why**

- **Without its actor the run does not reach its pace.** Actor off, the man's run holds -0.17 m/s at
  its slowest second against 1.10 (`9b780db09`); the authored run reaches 2.6 m/s and passes none of
  32, every change that sped it up throwing it down (`c51bf5999`). *Repeated.*
- **SIMBICON and spring-mass hop runs did not fly on these bodies.** Every push-off fell within a
  second, the ankle stop bounding lift (`8dc29686`, `02530940`); unread on toes. *Shown.*
- **Timing a gait faster than its controller places feet falls** (Haste: `f1014a27`, `65e674be`,
  `b21d6687`). *Repeated.*
- **its-way's run holds 3.1 to 3.5 m/s against a pace of 4.** Its `paceGain` trim takes minutes to
  act; with `rampLean` it holds 3.64 to 3.85 and all its falls are in the stop (`56f216c3e67b`).
  *Shown.*
- **A run's landing lead is set by its speed term, not by where its placing aims.** Under its pace
  the hip comes back 0.28 × (3.2 − 4.0) rad late in the swing; aiming the placing elsewhere moved the
  lead 2 to 6 mm and felled 4 or 5 more (`a384ad46109f`). *Shown.*
- **A run at 3.9 m/s stands on a muscle ceiling read where each step begins.** The hip's pull
  alternates 379 / 298 N·m step to step (`fc705d46`); read at the step's end speed (Rapier
  `0.21.0-auto-rpg.13`, unlanded) the pull fell 214 → 126 N·m, the run passed none of 32 and 88 of
  104 fingerprint cases moved (`c56b630e227a`). *Shown.*
- **A run with nothing holding its height sinks stance by stance until one cannot lift.** Landing
  0.99 → 0.956 m over 4 s, one swing then lands early bent 56° and the rest follow down (`941d249a`);
  `flies` reads no fall time below the last landing (`54c2cf5989d1`). *Shown.*
- **A flying stance's ground gives about half the force its solve counts on, and no report of
  clipped joints carries the rest.** In the stance's second half the plan asks 1.4 kN up, the
  solve's torques count on 2.1 kN at the sole, the delivered torques imply 2.6 kN through the same
  levers, and the soles give 1.0 to 1.1 kN (their load matches the body's mass times its
  acceleration to 1 N). Not the command's delay (no lag brings the two together), the patch's place
  (the ground pushes within 1 cm of it), the contact (under 80 W of work) nor the solver's
  iterations (64 and 8 PGS alike). The body's energy against its motors' power (`pulled` times
  speed) closes in flight to 27 W, but each hip stop engaged there puts in 0.9 to 1.3 kW no motor
  counts; and any stance, the walk's too, loses work growing with its bearing limb's joint speed,
  0 W under 2 rad/s to 1.3 kW at 10 to 12. The least-squares shortfall over the whole limb (each
  clipped freedom's excess, the others' none) in place of one sweep took the plan's vertical miss
  from -47 to +160 N against a loss of about 390 N; the walk held, but the dash fell 0.081 ± 0.028
  more and run/balance read 0.46 ± 0.21 worse, its stance still tracking a plan that asks more than
  the stance gives (on d2398d5e2). *Shown.*
- **The shared solve lets its bearing foot accelerate, and a body that holds it falls every
  trial.** Its foot's rows weigh 1e-4 under the root's 1, so its solution pays what the aims over-ask
  with the patch moving: in a running stance up 34 m/s² on average, 53 in size, and in only 302 of
  36,311 frames within 1 m/s². The ground gives less than counted where the paper foot leaves it
  and more where it presses (0.54 to 2.2 of it, about 20 N per m/s²); the walk's flat stance misses
  by 3 m/s². Held, rows at zero acceleration over the root's, the solve's root acceleration and
  wrench match the body to a few percent (`114a3765dc7d`), but the dash falls 160 of 160 at every
  form tried: held at 1e-2 to 100, damped or not, only on one sole, only past a landing, only in a
  flying stance, with a freedom asked ahead freed, with the spin, the run's turn and pitch or the
  share's moment ranked under, the swing's rows raised to 1 or 30, the spring stiffer or slower,
  its rest kept across flights, or a held leg's freedoms pinned at their strength through the
  solution's own wrench. The walk held at 100 falls 29 of 128 (none on the game's). Held, the miss
  moves to the swinging foot (median 54 for 35 m/s², landings 0.205 ± 0.079 m ahead for 0.254 ±
  0.029), the moment asked past the sole doubles (320 to 530 N m for 130 to 200), and 3% of stance
  frames ask the ground to pull (none on the game's): a held row knows no one-sided contact (on
  d2398d5e2). *Shown.*

**Not yet tried**

- **The solved muscle ceiling as a world `actuation` law**, waiting for the owner.

### Starting and stopping the run

**Works**

- **A start that falls into its first step (`fallsToStart`) brings the run sooner, at more
  falls.** Run from 2.3 s, 8 of 32 with 4 down (`121cb66d02f2`), but 2.55 to 2.68 m/s at 5.0 s
  against the 3.6 its entry needs. *Shown.*
- **Balance's stride carries a run from a stand with no recording under it (the `stride`
  variation).** Its stance pushes along the ground toward the walk asked (`StepTuning.push`), the
  pelvis leaning into it, its pace let past the walk's fastest by the body's own speed and its swing
  lifted with the pace (`StepTuning.rise`): 0.10 m more than balance's run by 1 s and 0.23 m more
  than balance's walk, holding 1.75 to 2.07 m/s where the walk holds 1.58, but 4 of 32 down and far
  behind the run past the first second; it has not flown (`2fadc8dd64b0`). *Shown.*
- **Balance's flying run flies from a stand with no recording under it (the `flying` variation,
  `StepTuning.flies`).** Past its walk's fastest pace each step is a flying one (`flyingStep`): a
  spring-mass stance (Blickhan 1989) pushing along the line from the sole to where the centre will
  be 0.1 s on, then a flight, the swing held late at the spring's neutral point, half its bounce of
  the body's velocity ahead and across (Raibert 1986). On the dash, 31 flying steps and 11.7 s run a
  trial, its top 2.06 m/s, 6 of 32 down (its landing commit). The spring's bounce decided the falls:
  0.19 s put 26 down, 0.16 16, 0.14 11, 0.12 15; the neutral point across took 11 to 7. *Shown.*
- **A flying stance told what its legs cannot give falls less.** The solve gives a bearing limb's
  torque past its strength at its strength and counted the patch's force given; reported short
  (`WholeBodyAsk.shortfall`), the plan goes on from what the legs give: 24 of 32 down where 31 were,
  3.2 +- 1.1 s more run, paired (its landing commit). Reported for every body and step, a sole's
  own ankle left out (held past its strength it tips the sole, the force still given), the man's
  walk falls less: the swerve 9 of 128 down where 19; with the ankle counted it fell 22 of 128 on
  ahead where 0, its 12 N m over read as 150 N missed. The flying stance alone still counts its
  ankle (`WholeBodyAsk.ankle`): its dash fell 12 where 4 without it. *Shown.*
- **The flying run's folded foot carried with the body runs it faster.** Held in flight where it
  left the ground, the trailing foot was left far behind, and its swing through carried the body's
  largest pitch momentum (about 11 kg m^2/s back at mid-stance against the stance leg's 8 forward),
  which put the trunk 13 degrees back and the bearing hip at its extension stop in 22 to 81 % of
  stance steps: no hip was left to push with, and late in the stance the ground braked where the
  solve asked a push. Carried on with the body a flight's travel behind its centre (`foldFoot`), the
  hip lands flexed 21 degrees and extends through the stance, at its stop in 1 to 5 % of steps
  through its sixth tenth; on the dash its top 2.36 m/s where 2.06, 2 m/s 1.5 s sooner, value
  11.554 where 11.795, 9 of 32 down where 6 (its landing commit). Carried under the centre it tops
  2.70 m/s with 20 down, and 0.1 s ahead 2.66 with 29: the falls pitch forward over the steps
  before them. *Shown.*
- **The flying run's swing held only from its bearer's take-off runs it faster still, and stops it
  in running steps.** Its hold ramped in from 0.7 of the swing's planned time, the swing leg met it
  while the bearing foot still bore and was braked against the ground: from the sixth tenth of the
  stance the whole body gained about 6 kg m^2/s forward, which the ground could give only with the
  pressure point behind the sole's middle; held from the take-off (`Swinging.flown`), the run reached
  3.5 to 4.5 m/s, its falls moved to the stop. Held so, the neutral point alone has no speed in it,
  so the hold lands short of it by what the speed should gain (`runGoes`), as the planned step does;
  the run goes on while the body is past the walk's fastest pace, whatever is asked, so a stop brakes
  in flying steps; and the swing is timed for a 0.22 s stance where 0.25 (`RAIBERT`), since timed
  longer it is still 0.4 m behind the centre at the take-off and lands short, a little more each
  step, the trunk pitching over in about a second. On the dash its top 3.29 m/s where 2.36, its stop
  1.79 s where 3.67, value 11.141 where 11.554, 12 of 32 down where 9, its feet crossing 14 times a
  trial where 8 (its landing commit). *Shown.*
- **The flying run's steps holding its heading in the ground's share fall less.** Its pelvis turned
  36 degrees either way of its way each step and the chest with it, past the spine's range (the
  lumbar's 4.5 degrees of rotation at its stop in two thirds of its stances): early in a stance the
  solve asked the ground for 50 to 95 N m about the vertical to turn it back and was given the
  other way, the landing foot's braking 0.15 m to the side of the centre turning the body, the sole's
  twist bounded by its friction. Weighing a miss of that moment 3 times one about the level in a
  flying stride's steps (`WholeBodyAsk.yaw`): on the dash 6 of 32 down where 12, value 11.033 where
  11.141, its feet crossing 11 times a trial where 14, its stop 0.79 s, the pelvis 30 degrees either
  way (its landing commit); over five draws a trial, weighed 1 it falls +0.35 +- 0.06 more. Asked
  in the running stance alone it kept 11 down; in the stand too, the stop never came still. The
  arms swung as the walk's did not move the pelvis's turn. *Shown.*
- **The flying run's lean asked through its push's line holds, where asked through the whole body's
  momentum it fell.** A flying stance has no actuator for the whole body's pitch but the line its
  push passes the centre by. Moving that line behind its aim by the lever whose moment brings the
  pitch momentum owed, the pelvis's lean short of atan(a/g) of its push counted in at 20 kg m²/s a
  radian, no more than 0.04 m (`RUN_LINE`): on the dash it reaches 3 m/s 1.6 s sooner, past its
  error, top 3.40 m/s where 3.22, 6 of 32 down as before, the pelvis's median tilt forward from
  −2.5 to −0.4 degrees (its landing commit). The lean targets asked of the root's spin, or by the
  pressure point, had cost 5 to 17 more down. With the lead it aims by taken away and the line
  moved 0.1 m or more, every trial went over forward. The pelvis's rocking within a stance, 7
  degrees in 0.1 s at the median, is the same at every cap and gain. *Shown.*
- **The pelvis's lean had been asked the wrong way; turned forward, and left to the root's spin
  alone, the run reaches 3 m/s 0.44 s sooner and falls no more.** The root's spin aim tipped the
  pelvis back by the lean its push asked forward (and forward by its brake's), while the flying
  stance's line pulled it toward the forward lean; the old solve's spin delivered too little of it
  to show, the contact form delivered it whole and leaned back into every push. Turned the right
  way to a third of the lean (`PELVIS_LEAN`), the line still pulling to the whole: on the dash 3 m/s
  0.72 s sooner and 2 m/s 0.09 s sooner, 42 of 160 down where 29 (falls +0.08 ± 0.05), the extra
  falls in the run and its braking, the trunk pitched forward through the run's end in those that
  fell after the stop (+3.5° where those standing were −12.8°); a half, a quarter and the whole lean
  fell 0.10, 0.14 and 0.26 more. With the line's pull taken away (`RUN_LINE`): 29 down, 3 m/s
  0.44 s and 2 m/s 0.12 s sooner than the wrong way; at 10 a radian, 47 down. The stride run's cell
  better (+0.35 ± 0.16), the walk and balance's run unchanged to the digit (the two landing
  commits). *Shown.*
- **A stop's flying stances damped more fall half as often; damping the run's own stances slows
  it.** The run's stop fell in its third braking stance, still 2 to 2.5 m/s past the pace: the
  centre sank, the bearing knee asked 1.25 times its strength (0.80 in the stops that stood), and he
  sat down backward. Its damping ratio 0.1 more over the first m/s past the pace
  (`RUN_BRAKE.damping`): on the dash 16 of 160 down where 29, paired with the code before it
  falls −0.081 ± 0.028 and its stops' falls −0.075 ± 0.029, the run to the order the same to the
  digit; the stride run's and balance's runs unchanged. Every other place the stance's bounce was
  damped bought fewer falls for less speed: 0.2 everywhere 6 down, 3 m/s 4 s later; on
  compression only, on its vertical part, or by a vertical force alone, 3 to 10 down and 3 m/s 2
  to 4 s later; on landings faster than 0.5 m/s down only, nothing. The run's own falls go with
  its speed: every row that reached 3 m/s sooner (the landing's neutral point or gain, a shorter
  rest, more thrust) fell more, and holding the pelvis upright did not save them (its landing
  commit). On the run since, reaching its stops faster (3.11 m/s at the order where 3.02) and
  falling in 11 of 160, damped 0.25 more: 4 down in the stop, 8 in all where 15, standing 0.09 s
  sooner; 0.15, 0.2 and 0.3, 7 in the stop; 0.4, 18; its stance's thrust lowered more or less
  past the pace, 16 and 20 (its landing commit). *Shown.*
- **A stop's push aimed no further ahead than the run's falls a quarter as often, and stops 0.2 s
  later.** A stop's stance had aimed its push 0.02 s further ahead a m/s past the pace
  (`RUN_BRAKE`'s lead), 0.48 m ahead of the body from 3 m/s. Aimed as the run's
  (`RUN_SPRING.ahead`): on the dash 6 of 160 down where 27, paired falls −0.131 ± 0.036 and its
  stops' −0.119 ± 0.028, the run to the order unchanged, the stop 0.20 ± 0.06 s and 0.32 m longer,
  0.34 ± 0.05 m/s less shed in its first second; 0.02 s less a m/s, 7 down. So the lead braked hard
  and early and dropped him; why that braking does is not shown (its landing commit). *Shown.*
- **A run's stop ends on its feet as they landed, half a second sooner.** Its last braking steps left
  the feet 0.31 m apart across, under the body's own 0.39, and a settle step (`settleStep`) widened
  them as he came still: a weight shift across and back that held the centre over 0.1 m/s for half
  a second more. Settled faster (0.2 s) or walked on until slower than 0.3 or 0.15 m/s, the stop
  stood 0.06, 0.37 and 0.66 s later; with no settle step on balance's run
  (`StepTuning.standsAsLanded`), on the dash 0.52 ± 0.02 s sooner to standing and 0.14 ± 0.02 s to
  slow, no trial more down, the stride run's stop 0.81 s sooner. The settle stays for every other
  body and skill: dropped for all, 65 fingerprint cases moved, fights and other bodies among them
  (its landing commit). *Shown.*
- **A stop's last 2.5 m/s braked at 6 m/s² or more, by no more than 0.7 of its speed a step, is slow
  0.28 s sooner; harder or wider, it falls more.** A flying step's slowing (`runGoes`) was its push times its speed past the pace asked, least
  as he went slowest: from 2 m/s the stances lengthened from 0.15 to 0.35 s and each still took off
  0.45 m/s, the rate falling from 3 to 1.3 m/s². The stance foot is asked next to no braking force
  there; the landing ahead does the braking. Aimed to slow at no less than 6 m/s² within 2 m/s of
  the pace (`RUN_BRAKE.within`, `.least`): on the dash slow 0.147 ± 0.032 s sooner, standing
  0.115 ± 0.036 s sooner, 0.26 m shorter, falls within their error (7 of 160 down for 6), 5 and 7
  m/s² as soon (its landing commit). Within 2.5 m/s, 19 down, 12 in the stop: traced, they went
  down 0.8 to 1.2 s after the order, his speed spent with both feet ahead of him, the front one
  landed 0.46 m ahead for a step aimed to stop him dead (`goes` 0), and he sat back. Each step's
  slowing bounded to 0.7 of his speed past the pace (`RUN_BRAKE.most`) lands it nearer: slow
  0.131 ± 0.031 s and standing 0.139 ± 0.035 s sooner again, 10 of 160 down where 7, within their
  error; 0.6, 9 down and 0.05 s less sooner; within 3 m/s, 13; at every speed, 15; within 2 m/s,
  slower; the spring's push against the heading taken away once he is at the pace, not a trial
  moved. The rows that braked harder in the first second (4.5 m/s² at every step, the swing in the
  air re-aimed for the stop) were sooner and fell more, 10 to 13; their falls have not been traced
  (its landing commit). On older code 5 of 7 traced stop falls went down beside their feet. *Shown.*
- **The stop's braking strides run the stance knee at and past its strength, and its last falls are
  that edge.** Over 380 flying landings in the dash's stops (three draws a cell, traced), the stance
  knee was asked past its strength within 0.12 s of touchdown in 211, the lower the landing the more
  (0.926 m on the mean where under 0.8 of it, 0.882 over 1.6), and 30 asked over 1.6 stood. The
  stop's fall traced to its end landed lowest and sank fastest of the 380 (0.852 m, −1.04 m/s,
  0.51 m ahead): the knee asked 1.3 to 1.8 of its strength for 0.04 s, the sole's load fell from 19
  to 6, and the sole slid 0.53 m forward along the ground before the other foot came down. The rows
  that changed those strides cost: the stance's rise held at its rest while slowing, 24 down and 18
  in the stop for 7 and 3 on one draw; a held swing late for its flight kept on its place on the
  ground, 23 down; the held swing kept within 0.45 of its reach ahead, 7 stop falls of 288 distinct
  plays for 5 and slow 0.02 to 0.03 s later. *Shown.*
- **The run's trunk turned within a third of a metre of travel holds its pace 0.23 m/s faster and
  crosses its feet a third less, and its stop, coming from faster, falls more.** At the balance's
  own turn time (0.15 s) the upper trunk rode 9° behind the upright it asked at mid-stance; the
  spin rows' weight (`RUN_TURN`, 3 to 100) changed nothing, the time did. Asked over the time the
  run covers 0.3 m, no shorter than 0.1 s (`RUN_TURN_TIME`): on the dash 0.23 ± 0.02 m/s faster at
  the stop's order, 14 of 32 cells to 3.6 m/s where 9, crossed 7 where 11 and outside 9 where 13 a
  trial, the upper trunk upright at mid-stance, 2 m/s on time; 27 of 160 down where 16, all in the
  stop, whose falls rise with the speed it starts from on every code. Why the feet cross less is
  not known: the lower trunk's pitch scatters as much as before, its yaw and roll a tenth less
  (its landing commit). At 0.1 s from the first
  flying step the start lost 0.08 m by 2 s, through less push-off at the ankle; at 0.08 s, 45 down;
  the faster time on yaw and roll alone, 38 down and the start still slow. *Shown.*
- **The flying run driving flying steps from its second step reaches its speed a second sooner.**
  It had walked until the body outran the walk's steps, its steps near 0.6 s each and braking at
  each landing, 1.4 m/s at 1.8 s. Running from its second step whenever a pace past the walk's is
  asked: on the dash 2 m/s at 1.7 s and 3 m/s at 4.1 s, each about a second sooner past its error,
  0.42 m more covered in its first 2 s, 8 of 32 down where 6, a tie (its landing commit). *Shown.*
- **The flying run's stop asking no run's pitch momentum falls no less.** Its stances asked the
  whole body forward pitch momentum for the speed it had (`RUN_MOMENTUM`), braking or not, on a
  body each braking stance already pitched forward. Asked none while the pace asked is below the
  body's, one draw of the dash read 4 of 32 down where 8 (its landing commit); over five draws a
  trial, asked again it falls +0.013 +- 0.036, the same. With its push aimed to brake by the pace
  owed as well, or its braking stance cut as the centre comes over the foot, every trial fell.
  *Shown.*

- **The flying run's walk pace ramped at 4 m/s² starts it 0.26 m further by 2 s.** The stride's 2 m/s²
  (`StepTuning.accel`) set how fast the walk's pace came up from the stand through the first second,
  before the flying steps; at 4 on the flying run, on the dash 0.161 ± 0.003 m more by 1 s, 0.259 ±
  0.011 m by 2 s and 0.272 ± 0.014 m by 3 s, 2 m/s 0.069 ± 0.009 s sooner (1.31 s), 15 of 160 down
  where 10, within their error. At 6, 0.383 m by 2 s and 2 m/s 0.126 s sooner, 15 down, 12 in the
  stop for 5; at 3 and 5, between; ramped faster only as the pace rises, the stop's falls the same to
  the trial, so they are not its pace dropping faster (its landing commit). *Shown.*

- **A flying step that lands further out past the run's ordinary sway runs 0.08 m/s faster and
  crosses less.** It landed half its width out from where the body would be at every drift (0.025
  m further a m/s), and a second of drift toward one side grew to 0.95 m/s and put him over his
  foot. Out by its drift past 0.3 m/s times half the stance (`RUN_SWAY`), the neutral point along
  applied across: on the dash 0.077 ± 0.018 m/s faster at the stop's order, 3 m/s 0.11 ± 0.04 s
  sooner, crossed −0.61 and outside −0.69 a trial, 15 of 160 down as before, 4 in the run where 7.
  From any drift toward its side, 18 down; either way, 16 (its landing commit). *Shown.*
- **The run's start and stop fall far less with its own heading, no actor under a walk, a held
  stand and the right starting foot.** The learned run read its heading in the wrong frame
  (`f0c11c1d6`); a run carried by the walk took the learned actor too (`7968bbb2b`); a stop's
  last stance now stands held (`4d30107de`) and a start steps off the foot the turn leaves free
  (`2af909062`). Five sets of the dash, 800 plays: 51 down where 6, the stop slow in 1.65 s where
  1.31, 3 m/s from a stand in 2.78 s where 3.40: the fall and stop gates met, the speed gate
  not. *Shown.*
- **The swing retracted as the body comes down, and the run held higher at pace, reach 3 m/s
  inside the owner's 3 s (the `sprint` variation, `ac807c3e6`).** The held swing's sole moves
  back against the body at `retracts` m/s for each m/s the body falls (`StepTuning.retracts`
  0.5), and the stance's height rises with pace (`heightAtPace` 0.003). Five sets on main
  (`b9d5428f9`): 3 m/s in 2.74 to 2.78 s, the stop slow in 1.37 to 1.39 s, but 1, 4, 4, 3 and
  5 down of 160 (7 in the stop, 2 before pace, 8 in the run) where the owner's gate is under 3;
  pickable, not the Warrior's. Retraction alone reads 4 down and 2.98 s on one set; at 1 and 2
  m/s a m/s it put 24 and 102 down. *Shown.*

**Does not work, and why**

- **Past 2.5 m/s the flying stance gains nothing: its leg is at its strength, and asking more only
  drops him.** On the dash (a trace of `00c3c1333`), the start's stances gain 0.38 m/s each under
  1.5 m/s, 0.13 from 2.2 to 2.7 and nothing past 2.7. From 2.2 m/s the stance knee is solved past
  its strength in more than half of its stance's last third and the ankle in two thirds of
  mid-stance (1.45 to 1.64 times it), the hip at half its own; the foot is asked 700 N forward at
  mid-stance at every speed and the body gets 315 N of it at 1.3 m/s, 76 at 2.8. At 2.8 m/s the
  stance pulls him on until he is over the sole (+0.13 m/s) and brakes him from there to lift-off
  (−0.14) while it lifts him (the guide's bins). Thrust 0.005 or 0.01 more a m/s short of the
  pace, 29 and 42 of 160 down and 2 m/s 0.1 s later; the push aimed 0.12 or 0.15 s ahead, 3 m/s
  1.3 and 5.8 s later; the stance let go at its rest length, 0.5 m/s slower (1 down); taking off
  sooner behind it, no stance ever ends there. *Shown.*
- **Each fall of the run at 3 m/s begins with a different rare stride, and no row on one helped.**
  Traced on all five draws of the dash (`0e4e52307`, each draw played as the traced one by its
  start's nudge), a fall in the run begins with one stride out of the ordinary, never the same
  kind: a swing foot that hangs 0.13 m up through a 0.18 s flight and lands under him, one touching
  as he rises, a stance landed nearly under the plan at its flight's top that its spring asks
  nothing of (8 of 6,474 stances ask under 1,500 N, 6 of them in a fall's last 1.25 s). The held
  swing's path through those flights is the ordinary one; the swing hip is solved at its strength
  at the median take-off, which its path held under the ground asks of every stride. Each row on
  them moved nothing or cost falls: the launch held until the swing foot is out (from 0.1 m ahead
  152 of 160 down, from −0.15 nothing), the swing's lead floored or carried to where a full-reach
  leg meets the ground (12 and nearly all 160 down), a low stance's rest made up (25), the stance
  let go past its sole taking off falling, the swing's tracking 0.03 or 0.06 s (132 and 122), the
  drift's catch a gain more, the stride narrower (the foot's own width binds). The dash asks
  4 m/s (`TRAVEL.forward`) and he holds 3.07; asked 3 he holds 2.63, asked 2.5, 2.42, and the
  run's falls go (18 and 16 down for 49, over five draw sets that shared their starts, nine distinct
  a trial; nearly all in the stop, whose falls stay); 3 m/s is then reached in 6.7 s by 19 of 32
  cells, so the gate's speed is not kept. His speed is where
  the stance's second half, past the sole, stops giving: on all five draws its speed change is
  +0.19 m/s at 1.5 m/s, nothing at 2.5 and −0.10 at 3.05, while 33 N s forward is asked of it, the
  half before the sole +0.05 to +0.12. The push's gain twice or thrice (`StepTuning.push`) holds no
  faster (2.67 m/s asked 3) and on the dash puts 25 and 60 down, the stop slow 0.07 and 0.13 s
  sooner. Over 7,961 flying landings of the run on five draws, the stance knee is asked past its
  strength within 0.12 s in 90% and past 1.6 of it in 26%, the lower and faster-sinking the
  landing the more; the falls' last landings ask from 0.1 to 6.4 of it, so at 3 m/s the knee's
  ceiling is the run's ordinary stance, not what marks its falls. *Shown.*
- **The flying stance cannot take its pressure forward of its heel, and its stop pitches it over.**
  Through the stance the ankle dorsiflexes to 36 degrees, no heel rise, the pressure point 9 to 10
  cm behind the sole's middle and the dorsiflexors asked twice their strength: the push asked
  along the run is 2 to 3 times what a line from the heel through the centre carries. Held to the
  ground in flight instead of a spring's reach below it, the foot lands where asked and the leg
  bent, the centre sinks stride by stride and every trial falls; a heel rise freed about the front
  edge takes the plantar side but the trunk pitches over; the walk's roll onto the toes brakes.
  Stopping, each stance pitches the body 25 to 40 degrees forward whether its push is aimed by the
  speed owed or ends as the centre comes over the foot: the swing leg braking and the stance leg's
  sweep make most of it. *Shown.*
- **The flying run's swing retracting before it lands reaches 3 m/s sooner and falls more.** Its
  held foot moved with the body from its bearer's take-off, and the leg it swung forward was braked
  in the next stance against the ground: in a stopping stance the swing leg's slowing was 8 of the
  whole body's 13 kg m²/s gained forward. Held going back against the body by 0.1 of its speed
  (Seyfarth 2003): on the dash 3 m/s 0.6 s sooner past its error, 3.45 m/s top where 3.30, but 13
  of 32 down where 8, falls past their error (`2e913a209`, reverted); over five draws a trial, 3 m/s
  0.49 +- 0.09 s sooner and falls +0.26 +- 0.05; at 0.2, 17 down, at 0.4, 32. *Shown.*
- **The flying run gets to 4 m/s only by the forward pitch that then puts it down.** Each take-off
  leaves the whole body more forward pitch the faster it runs: 2.1 kg m²/s in flight at 2 to 2.6
  m/s, 4.5 at 3, 5.4 at 3.5 (`RUN_MOMENTUM` asks 3.3), still 1.1 at mid-stance at 3.5. The stance
  asks its ankle about 37 N m, the dorsiflexors bound and the plantar side idle (a heel rise had it
  carry 75 to 154), so under a 1400 N stance the pressure stays at the heel while the push is aimed
  from the sole's middle, and that offset is most of the pitch. Its folded foot held behind
  the centre by a flight's travel puts the swing hip at its strength mid-swing from 3 m/s and the
  foot 0.01 m ahead at the other's take-off where 0.30 is asked; with the fold at 0 it lands where
  asked and the run reaches 4 m/s by 6 to 8 s, then 29 of 32 fall at 3.1 to 4.1 m/s. Whatever got
  it there sooner (the fold at half, retraction, the swing's peak earlier, a shorter push lead, a
  shorter planned stance or flight) fell more; whatever held it up (a 0.15 s push lead, the line
  from the heel, more lever, a larger pitch target with it) kept it under 3 m/s. A longer bounce,
  0.16 to 0.20 s or ramped with speed, sinks the centre and falls at 2 to 2.5 m/s. About one flying
  landing in six bounces: one frame of rigid impact (the body's vy -0.24 to +0.52), the stance spent
  and the next landing short; it begins most of the falls at speed, and a take-off held until past
  the sole, less late descent or a hold nearer the ground did not change it. *Shown.*
- **The dash's falls are decided by its rounding.** Its spring's time moved by 1e-8 s, 14, 8, 13
  and 9 of its 32 trials fell where 4 did (21c0f811d's code), and one draw of a change that did
  nothing paired "worse past its error" against it. Over those five draws it falls 0.30 of its
  trials, so every reading above made on one draw of the dash, each "fell more" against 4 of 32
  down, was a draw against a lucky baseline; the hub now plays its trials five times each, their
  starts a micron apart (`lookDraws`). Across draws a trial's falls spread 0.45 of a fall (sd),
  its time to 3 m/s 0.45 s, to 2 m/s 0.11 s. Over them, the stance's own ankle left out of the
  solve's report (`WholeBodyAsk.ankle`), it falls 0.41 where 0.30, +0.11 +- 0.04. *Shown.*
- **A flying stance pushing from where its pressure is falls less, and runs slower.** Its push
  aimed from halfway between the sole's middle and its heel (`RUN_LINE.heel`), where the pressure
  stays under the push, and its lever's reach widened to 0.12 m so the pitch the run's momentum
  owes is still asked: over five draws a trial, 0.094 of its trials down where 0.238 (-0.1438 +-
  0.0339), its value better (+0.4979 +- 0.2108), 2 m/s 0.10 s sooner, but 3 m/s 1.6 s later
  (its landing commit). From the heel, 3 m/s 5.3 s later; a lever of 0.12 to 0.2 m reads alike.
  On the hold from half the swing, from halfway with the old lever, 3 m/s at 2.75 s, 1.4 s sooner,
  but 0.48 of its trials down. *Shown.*
- **A flying stance's time steers the next take-off's pitch; its push's line barely does.** Each
  flying step's landing, push lever and spring time given a known random offset (1,684 steps): a
  stance 0.01 s longer leaves 1.5 to 2.3 kg m²/s more forward pitch at the next take-off, its
  speed unchanged within its error; the lever's (`RUN_LINE`) is within its error of none above
  2.6 m/s; a landing 0.01 m further ahead pitches back 0.2 to 0.4. A pitch error does not carry
  to the next take-off (kept -0.17 to 0.08): each stance sets it anew from the speed, 8 to 10 kg
  m²/s per m/s, and the height. The stance's time set from the pitch it owes, alone or with the
  landing moved by the neutral point's share of it, falls +0.42 +- 0.05 over five draws a trial,
  shortened only +0.41 +- 0.05, and on the hold from half the swing no fewer than it alone: the
  momentum read at a take-off swings 1 to 7 kg m²/s at 2 m/s, so each stance's time set from it
  is noise in the stance's time, which the run takes worst (its spring's time dithered +-0.0075
  s, 14 of 32 down on one draw, where five draws of the code fall 0.24). *Shown.*
- **A flying landing bounces when it touches early in the flight's descent; a swing held from 0.6
  of its way reaches 3 m/s 1.2 s sooner and falls no more.** On the hold from half the swing with
  the bounce 0.01 s shorter a m/s past 2.6, each swing's hold start and its foot's depth given a
  known random offset (5,866 landings): about one landing in five bounced, and a bounced one went
  down within a second twice as often as one that held (0.12 where 0.06 at 3 to 3.5 m/s). It
  bounced by when it touched, not by the stance's choices: a hold 0.1 of the way later landed the
  centre 0.08 m/s faster down and bounced 0.08 fewer, over 3.5 m/s went down within a second 0.06
  less often; the foot held 0.01 m higher bounced 0.025 fewer. The landing ahead, the push's
  lever, the bounce's time, its thrust and its lead, each dithered, moved the bounce less than
  twice its error. Held from 0.6 (`RUN_HOLD`), over five draws a trial: 3 m/s 1.23 +- 0.22 s
  sooner, 2 m/s 0.11 +- 0.03 s sooner, 0.22 +- 0.04 m more covered in 3 s, falls -0.01 +- 0.03,
  its value a tie, its feet crossed and outside their line more (+1.1 +- 0.3 each) (its landing
  commit). From 0.5, 3 m/s 3.3 s sooner but falls +0.31 +- 0.06; from 0.7, 3 m/s 0.5 s sooner;
  the foot 0.02 m higher, falls +0.52 from 0.5 and +0.09 from 0.6. Held sooner, the run's extra
  falls are in its stop (8 of 10 on a first draw from 0.55), come to faster: there each braking
  stance sinks 0.02 to 0.04 m where a stop that stands holds its height, and its body runs on
  over a first landing short of its neutral point. Its stance lengthening with 0.01 less thrust a
  m/s past the pace asked (`RUN_BRAKE.thrust`, where 0.005), the stop no more down, and held from
  0.575: 3 m/s 1.26 +- 0.13 s sooner again, at 3.5 s, falls +0.025 +- 0.039, its stop's lines
  ties (its landing commit). With no thrust less, its stop down +0.14 +- 0.04; held from sooner
  with the hold only while not slowing, or held from 0.5 only once the centre came down, no
  better; a stop's flying step braking at most 3 m/s² where its push asks 5 at 3.3 m/s, no fewer
  down and a slower stop. *Shown.*
- **The flying run stops by aiming its push further ahead with less thrust, and handing its last
  1.5 m/s to the walk.** Asked a slower pace, each stance aims its push 0.02 s further ahead and
  thrusts 0.005 less a m/s it goes past it, lands at its neutral point, not past it, and the
  stride flies on only while the body goes 1.5 m/s past the walk's fastest pace (`RUN_BRAKE`):
  over five draws a trial, 0.20 of its stops never come still where 0.98 (-0.78 +- 0.05), 0.62
  m/s lost in the stop's first second where 0.26, its value better (+0.63 +- 0.18), its falls
  +0.04 +- 0.03 and down in the stop +0.03 +- 0.03; but the walk's steps that end it drag their
  feet, its own steps' stubs +0.31 +- 0.05 (its landing commit). The stop's choices each given a
  known random offset (787 flying steps after the order): the lead brakes 0.011 m/s a step per
  0.01 s longer without pitching, the landing 0.008 to 0.014 per cm further ahead, the push's
  lever, the spring's time and its thrust none within their error. Before it, the flying stride
  never let the walk take over in the stop's window. A lead of 0.05 s brakes 0.8 m/s more in the
  first second and falls +0.11; a lead taken back, the push aimed behind the plan, loses less
  speed and falls all; a landing further ahead, with flight lost, comes down before the body and
  does not bear, the body sinking between its legs; the walk at the order falls +0.54. *Shown.*
- **The flying run's stop brakes further by planting: landing past its neutral point and coming
  down as the body does.** Between about 1.5 and 2.5 m/s neither its stride nor the walk it hands
  to brakes: the stride's choices lose 0.02 m/s a step there, and the walk, crouched for the
  body's speed (`paceToward`), finds no slower pace whose step it reaches, so it carries the body
  at its own speed. Its swing landing as the body comes down past the spring's neutral point
  with no flight (`swingFoot`), and slowing, landing 0.2 s a m/s it should lose past that point
  (`RAIBERT.brake`): over five draws a trial, under 0.15 m/s 0.48 s sooner (-0.4845 +- 0.0592),
  0.53 m/s more lost in its first second, its falls +0.03 +- 0.03, its value a tie (its landing
  commit). At 0.3 and 0.4, 0.82 and 1.11 s sooner, but falls +0.14 and +0.18. The walk handed the
  stand's height instead, uncrouched or crouched for its pace alone, falls +0.29 and +0.15;
  handing to the walk once it can slow the body is handing at its top, the stride left with a
  stop it does not make. *Shown.*
- **The walk the flying run hands its stop to brakes once its pace stops following the body's
  speed.** A stride that pushes let its walk's pace follow the body past the walk's fastest
  (`paceToward`), slowing too: the pace held at the body's own, and no slower pace's step was in
  reach. Followed only toward a pace asked at least that fast, over five draws a trial: under
  0.15 m/s 1.22 s sooner (-1.2236 +- 0.0579), standing 0.87 s sooner, 2.8 fewer steps, its own
  steps' stubs -0.28 +- 0.04, falls -0.01 +- 0.01, its value +1.13 +- 0.09 (its landing commit).
  On the stride run (`run/stride`), a pushing stride too, its dash over five draws: under 0.15 m/s
  0.20 s sooner (-0.1991 +- 0.0349), standing 0.24 s sooner, but falls +0.019 +- 0.011, its value
  a tie; so it is the flying stride's alone (`StepTuning.flies`), until the stop's falls are
  mended. *Shown.*
- **The flying run's stop waits on the walk's ramp, held to the man's `follow` (0.75 m/s²).** Its
  stride hands the body to the walk about 1.0 s after the order at 1.7 m/s, and the walk took 1.5
  s more to still, its pace ramped toward none no faster than `follow`. A stride that flies
  ramped at its own (`towardWalk`), over five draws a trial: standing 0.45 s sooner (-0.448 +-
  0.0768), under 0.15 m/s 0.25 s sooner, falls +0.006 +- 0.044, its value a tie (its landing
  commit). A stronger braking landing, a wider push lever or a stronger lean ask while slowing,
  or the braking landing's reach capped at 0.15 or 0.25 m, each moved neither the stop's falls nor
  its time past their error. *Shown.*
- **The run's stop still takes about 2.0 s to under 0.15 m/s, its stride's half the most of it.**
  Its stride takes about 1.0 s to slow from near 2.8 m/s to the 1.7 m/s it hands the walk,
  braking 1.25 m/s² a step. Each stop step's landing, lever, bounce time, thrust and lead given a
  known random offset (483 flying steps): a landing 0.01 m further ahead braked 0.045 +- 0.012
  m/s² more and went down no more often; a lead or thrust as much braked as much but sank the
  body or put it down more; a longer bounce braked each step more but, its step longer, each
  second less. Its held swing landing 0.02 m further a m/s past the pace asked (`RUN_BRAKE.land`),
  over five draws a trial: under 0.15 m/s 0.16 +- 0.05 s sooner, standing 0.15 +- 0.07 s sooner,
  falls +0.013 +- 0.028, its value a tie (its landing commit); 0.04 m, 0.28 s sooner with falls
  +0.12 +- 0.04. Every other brake that slows that half sooner cost falls too: a lead 0.05 s per
  m/s or a braking landing gain of 0.3 s, each about 0.33 s sooner at falls +0.11. A hand-back sooner, the stride flying only
  while 2 m/s past the walk's fastest, is no sooner than the walk's ramp alone, its stubs +0.33 +-
  0.07; 2.5 m/s past falls +0.21 +- 0.05 and 3 m/s +0.37 +- 0.05, since the walk cannot take a
  body handed it at 2 m/s or more. *Shown.*
- **A run's stop goes down from a first braking stance that pitches it forward, whatever its
  phase at the order.** Its order arriving in the first third of a flight or a stance, or the
  last third of a flight, 42 of 105 stops went down; mid-flight or past mid-stance, 16 of 136
  (dithered stop dashes and two traces). But no timing of the brake to it fell less, over five
  draws a trial: the whole stop taken only once a bearing sole was behind the centre, falls
  +0.006 +- 0.033; the stance braking from the pace its stride was planned at, stopDown +0.075
  +- 0.028. Stance by stance, its first braking stance lands as far ahead (0.25 m) where it goes
  down as where it stands, but lasts 0.168 s where 0.137, sinks 0.06 m where 0.03, and its
  pitch momentum goes from 8.7 to 15.9 kg m²/s forward where from 6.5 to 7.1, its trunk from 10°
  back to 6° forward where it holds 11° back; the next lands short and the body sinks between
  its feet. Through that stance its leg keeps its pitch momentum (9.2 to 8.7) where a standing
  stop's gives up 3 (9.6 to 6.6), and its trunk and pelvis gain 5.5 where 3; its soles give
  about 300 N more braking than asked either way, and 31 N m less of the pitch moment asked
  where 5. Braking (the stride's pace 0.5 m/s under the body's speed), the stance's weight on
  the ground's pitching moment (`RUN_PITCH_WEIGHT`) at 30 or 100 or on its trunk's hold
  (`RUN_TURN`) at 30 or 100, where 10, put more stops down (+0.013 to +0.075); so did a turn back
  of the carried pitch twice or half as strong, and its plan's braking capped at 2 to 5 m/s²
  read the same. *Shown.*
- **The stride run falls in 1 trial in 20 over draws, not none.** Proved at 0 down in 32 on one
  draw of its dash, over five draws a trial it falls 0.050 +- 0.018 a trial (8 of 160 plays, in 7
  of its 32 trials), 0.025 +- 0.012 in the stop; under 0.15 m/s 2.76 s after the stop's order,
  standing 3.47 s after it. *Shown.*
- **The clip cycle cannot start from a stand, travel below 2.75 m/s, turn on the spot or stop
  quickly.** It replays joint angles by phase with no balance-driven placement; slower clips, a
  capture-point handover and searched braking met 2 of 8 starts, falling on 21 of 24 (`0c959c5a`,
  `4813e84b`, `4582c7c2`). *Repeated.*
- **The clip cycle under its slowest clip's speed hops whatever is scaled.** At 0.6 m/s the
  clip's stance extends on the clock and throws him up off a foot he is not yet over. Its swing
  scaled by the body's speed put 15 to 26 of 32 down (`906c3a20ac40`); its stance's phase read from
  the body's travel over the sole held him 0.45 s on one sole, the other foot hung at 0.48 m, and
  put 22 and 23 down, rolled over (`327b1b2f0a1f`). *Shown.*
- **Balance's walk tops out where its own plan's ceiling is, 1.47 m/s, not where the body does.**
  No joint near its strength, the stance only catching; the ceiling is a steady walk's step within
  the straight leg's reach (`fastestPace`), and opening the reach lifts it to 1.69 (`b088cd019c28`,
  `bc3303fd26b5`). So it cannot carry the body to the cycle's 2.75 m/s. *Shown.*
- **A stop from the run loses its time in three places.** About a second near 2.5 m/s, flights that
  do not brake, and a balance walk that takes the body only under 2 m/s and then needs 0.5 to 0.9 s
  to stand (`840a8ac0`). *Repeated.*
- **Height, lean into acceleration and `flies` timing each fail its-way's entry** (3.6 m/s by 5.0
  s; 24 of 32 miss). The run begins only at 2.5 s, its `first-lift` entry never firing, and each
  probe fell as often or more, 3 to 8 down against 2 (`ed7b943998df`, `550d330a22fa`,
  `7cf7e3ed7d74`). *Shown.*
- **A run looked at alone loses what its learned settings chose for it.** A look drops the actor
  and its-way's `entry` and `trim`; its own `trim` (`after-pace`) gives 6 of 32, none down
  (`891e59869d13`), and its `first-lift` entry falls without the actor (`968fdd2b4448`). *Shown.*
- **The flying run's stance is asked about twice the force it gets, and the over-ask is not what
  holds its speed.** At mid-stance the solve chooses about 3180 N up and the body gets about 1650,
  what its spring's bounce needs at its timings; the rest is the centre's track taking up the body
  sinking behind its plan, which the stance knee, asked up to 1.4 times its strength, cuts off. No
  torque stands past strength after the solve's last pass; every freedom held at its stops, the
  bearing limb's carried torques pinned at strength, or no vertical track each went 15 to 32 down.
  Nor the spine: the arms swung against the legs' turn left it at its stops as often, 11 down. The
  lean is the stance's: its pitch asked of the root's own lean aim, or of a run's pitch momentum
  with the plan's force's moment, or its turn weighed 10 times, each left the trunk 10 to 13
  degrees back or pitched it over (9 to 30 down). Its stance turns the body's way about 21 degrees,
  alternating, 49 N s across a step where a runner's is a fifth of it; Raibert's neutral point
  across, and its walk's step width gone, took that to 17 degrees but not the cell's value. Rolled
  onto its forefoot through the stance, the walk's way, it went 27 and 29 down. *Shown.*
- **No ask row puts the flying stance's pressure point behind the ankle.** With its pitch row off,
  its turn rows off, both, or a lean target asked, it stays 0.05 to 0.12 m behind the sole's middle
  through the stance, the sole flat and rolling back onto its heel late; what puts it there is the
  motion's own pitch momentum (see the swing held from take-off above). A whole-body pitch momentum
  that settles the trunk's lean toward 0.035 rad a m/s, its inertia summed from the segments, moves
  the trunk (median 10 degrees back to 3) but put 15 to 18 of 32 down over settling times of 0.3 to
  1.2 s, and 29 on the take-off hold; the root's own upright aim kept through the solve's later
  passes put 19 and 25 down. *Shown.*
- **its-way's stop falls on the stance after its braking one.** That stance takes 0.9 to 1.3 m/s
  off, but its sole leaves only 0.03 to 0.31 m behind the centre (a run's 0.55) and the next lands
  behind; ten braking, lean and phase rules each went 6 to 14 down (`16c238a67a27`,
  `efb30b02e4cf`). *Shown.*
- **A run's remaining falls in the run are its stance folding on a landing near straight.** At
  top speed the swing's sole is 0.18 m up and 0.28 m ahead as its bearer takes off and the flight
  lasts about 0.07 s, so it dives 2.1 to 2.5 m/s onto the ground; landings under 30 degrees of
  knee (2.4% of flying's at 2.5 m/s or more; 15.6% with the height raised alone) are where the
  stance collapses, about one in ninety. *Shown.*
- **The landing reach, the hold's start and its rise do not cure them.** The reach 0.99 and 0.96
  of the leg put 160 of 160 down; 1.04 and 1.06 ran faster (3 m/s 0.6 s sooner) at 8 to 22 down;
  the hold from 0.5 of the swing put 18 down and from 0.45 159 (it only starts the dive sooner);
  the swing's rise 0.033 changed nothing. *Shown.*
- **A soft landing aimed at or over the floor hovers, and every form of it fell (the landing
  settings, `StepTuning.sinks`, unlisted).** The lift over by the bearer's take-off with the sole
  held at the floor: 160 down, the sole meeting the ground going 4.6 m/s forward
  (`8c95b38e0`); the whole swing quickened by the planned flight: 160 down before pace, the swing
  striking his own bearing leg in strides with no flight (`3d05833ae`); quickened by the flight
  he last had: 160 down (`7099f03e7`). In each the sole stood 0.08 m up at the take-off: the leg
  does not reach an aim it is shown, only one that leads it. Flying's aim is 0.12 m under the
  floor at the body's rate, and that drive brings the foot down and loads the leg; aimed under
  the floor again from the take-off, 6 down, 3 m/s in 2.98 s, knee 47 degrees (`393dd1a69`), a
  line 0.9 of the leg's (0 to 2 cm under) 160. The aim come down at a set 1 m/s fell 160, too
  slow in strides not quickened (`58b1b057a`); bounded by the time left to be 0.05 m under by
  the step's end, 27 down and 2.65 m/s at the touch, harder than flying's (`6629b5381`); the
  sole brought low before the take-off along the quickened swing passed his bearing leg low,
  148 down (`b9d5428f9`). A sole low before the take-off has hurt every time. *Shown.*

**Not yet tried**

- **A learned actor over the flying run** on starts from rest, with the swing foot's landing in its
  action (`840a8ac0`), once the authored run works: a search or a learned layer goes on top of
  authored code that already works, never as the way to make it work (the owner).
- **A longer flight or a lower apex late in it** for a softer landing, where an earlier descent
  has failed every time; and the sprint's falls traced draw by draw (the hub names them,
  `byDraw`): 7 in the stop and 8 in the run of 800.

### The walk

**Works**

- **Balance's walk catches shoves by capture-point steps and walks to about 1.7 m/s**
  (`af46f126`, `62c7a814`); its turns hold near 0.7 m/s (`b61f11d6`).
- **Balance's walk turns on the spot, read from the legs' heading** (`TURN_STEP`,
  `GaitPart.turnsStanding`). A quarter round in 1.7 s, half in 4.3 s, none falling; read from the
  trunk, the punch's twist cut its drill from 9 landings of 11 to 3. *Built.*

**Does not work, and why**

- **Balance holds a constant-height pendulum: no vault, no push-off.** Its ankle does 4
  to 7 % of the positive work against a person's 54 % (`c364198c`); stride tuning and push-off
  never made a run (`5d764177`, `feedaf18`). *Repeated.*
- **Balance's walk takes about a second from a stand to travel.** It waits for the capture point
  over the bearing sole, 1.2 m/s only from 1.5 s, so it cannot step out of an unforeseen blow; given
  1.5 m/s it falls in 4 of 21 (`fd8ec9d56`). *Shown.*
- **A walk braked for the edge of its reach stops outside it and steps again.** Braked for the place
  it arrives at 1.76 s (`30fc95f23`); the Mind so read 0.439 (draws 3 to 8) then 0.507 (9 to 14)
  against braking for the edge. *Shown.*
- **A quick swing turns the pelvis at each touchdown.** On 0.2 s swings the pelvis yawed −51 to +37
  degrees (a person's ±5 to 10); swung in 0.3 s, ±9 (`ee685f78`). *Shown.*

### The walk's height and steps

Deleted (the owner, 2026-12-11): balance's `upright` (`stance/upright` then, `20bd79928`), and the walk's
strides, with their long steps, steady gate, vaulting, knee carriage and swinging arms, and its
footwork, started toward the walk's way (`2765b27ef`). The findings below were read on them; the
code is at `b33960dee`.

**Works**

- **A walk upright (`stance/upright`) or striding comes out of the carriage's crouch.** On
  `stance/stance` the knees bent 46 to 57 degrees; lengthened steps (`GaitTuning.stepLength`) took
  the stance knee 54 → 34 (a person's 5 to 30), none falling more. *Shown.*
- **Long steps fit to the leg's reach (`reachSeconds`) and vaulting (`GaitTuning.vaults`) hold a
  1.39 m/s walk on them.** Paced at their fastest and taken once the body travels, they hold 92 to
  100 % of each walk, stance knee 26.0 (cell +0.089 ± 0.041 for `reachSeconds`). *Shown.*
- **A slow step is a person's length and lands on its heel.** At 0.5 m/s, swung 0.64 s, steps reach
  0.36 m against 0.27; on the heel every strides shape is met, stance knee 29.7 (cell +0.030 ±
  0.066). *Shown.*
- **A walk upright or on a person's steps takes no crouch off its height.** Stance knee 29.7 → 26.7
  and 30.4 → 27.0, cells unmoved; the hip rises 2.0 cm over a stance against a person's 4 to 5.
  *Shown.*
- **A walk's swinging arms hang (`ARMS_HANGING`)**, counter-swing 0.25 to 0.54, the elbow within 6
  degrees of its bend (cell -0.036 ± 0.039). *Shown.*
- **A fighter's guard stands on a boxer's knee, 16 degrees (`kneeLower`), not the carriage's
  0.1 m.** Upright 32 of 32 against 31 (cell +0.28 ± 0.23); the staggered carriage keeps its 0.1 m,
  where the Mind's gait stances were measured. *Shown.*

**Does not work, and why**

- **The long steps top out at 1.23 m/s, capped by their longest step.** Each landing within
  `longest` (0.8 of the leg) binds them where their law asks 0.87; past it the walk falls back to
  crouched quick steps. *Shown.*
- **Long steps taken from a stand keep the pace worse, and a stop braked on them falls.** From a
  stand, cell -0.124 ± 0.058; braking on them felled two, running on to 3.5 m/s. *Shown.*
- **A heel strike and push-off the stance does not make, planned anyway, fails.** The planner then
  allowed landings reached only by yawing the pelvis (its-way's facing gate 8 of 32 failing against
  3); a 20-degree push-off and five other slow-step probes fell more, moved nothing or lost on their
  cell. *Shown.*
- **Height the hip gives back over a straight stance leg runs the walk away.** Raising the swing
  leg's reach cap or letting a slow long-step walk straighten its knee ran it on to 1.44 to 2.5 m/s;
  the plan's constant-height pendulum does not count that height. *Shown*; at 0.3 m/s *suspected*.
- **The guard's arms brought down by the stride's opening fall more** (upright 30 of 32, flight,
  lean and stance knee not met). *Shown.*

### Shoves and standing feet

**Works**

- **Where standing feet go stays two rules**, the idle footing and a carriage's footing; one rule
  for both took the back step from 1 fall in 24 to 3 to 9 (`855e15b25`, `c060d7472`). *Shown.*

**Does not work, and why**

- **Balance's catch holds a shove only while no skill holds the legs.** Shoves felled 146 of 198
  during the kick against 151 of 926 still; letting the catch take over cost the kick its value
  (0.472 against 0.613, `4db78ac2f`). *Shown.*
- **A longer catch holds more shoves and spares none of the bouts' falls** (25.9 % against 29.5 %;
  2.08 a minute against 2.03), which follow light blows during the own kick (`0dfed461f`). *Shown.*

### Where the feet go

The Warrior, Rogue and Skeleton use `balance/push`. The earlier `balance/balance` and
`balance/feet` were retired on 2026-12-16. Both are at `c2696e8de`.

The hub compared push with the previous balance on the Rogue and Skeleton empty-handed,
each against the same character on its old balance, using the same standard Mind and square
walk on both sides. Eleven gaps from 3 to 5 m, each played both ways, gave these totals.
Each pair of counts lists push first.

| Character | Wins / losses / draws for push | Falls | Falls without contact | Foot stubs |
| --- | --- | --- | --- | --- |
| Rogue | 17 / 4 / 1 | 5 / 7 | 3 / 1 | 2 / 7 |
| Skeleton | 13 / 9 / 0 | 22 / 33 | 4 / 5 | 34 / 31 |

These are small checks for regressions. The Rogue draw had no strikes. With push on both
sides, both characters fought at all three gaps checked (3, 4 and 5 m). The Rogue mirror
caught a missing measurement. The old install measured the run straight only. An empty turn
table limits speed to zero for even a small heading correction. Without turns the Rogues
went two minutes at each gap without a strike. Measuring turns restored 94 strikes across
the same three starts without changing the Mind or the gait.

The Warrior’s earlier `balance/feet` added four settings to the old balance (`least`, `follow`, `sooner`,
`ahead`, `c2696e8de`). It was read beside the old balance in
drills and bouts (`src/evaluation/feet.ts`) on the man's run cell, his `balance` cell (a walk asked
60° to one side then the other each half second, 128 trials) and his `paces` cell (a start from a
stand, a walk held, a stop, in four directions at four paces, 128 trials; its 1 m/s is a walk
asked 0.954, where the man's walk hands over to his run).

**Works**

- **A swing no quicker than 0.225 s takes a third off his stubs** (`least`, `ef7d864ed`,
  `508cae637`). In his bouts 1.26 and 1.11 stubs a bout to 0.83 and 0.68, held at other gaps; on
  the run cell balance's own swings stub 0.125 times a trial against 1.281. Past it his falls with
  nothing touching rise with the floor (0.200 a bout at 0.25 s and 0.264 at 0.3 s against 0.118).
  It is the swing's time and nothing the swing asks: a quick swing asked a lower lift stubbed as
  before (`1484f3c82`). *Repeated.*
- **A planned pace that follows the walk asked at 0.75 m/s² takes a third off his falls**
  (`follow`, `d2b2ceb3e`, `416ee9312`). 666 bouts against the old balance: falls 0.240 against
  0.336 (−0.096 ± 0.024), stubs 0.467 against 1.083, the score 0.493 ± 0.019. On the `balance`
  cell 44 of 128 down to 4, by not chasing the ask: the way he holds along it 0.191 to 0.144. At
  1.5 m/s² nothing moved. It costs a start 0.40 ± 0.04 s and a stop a landing. *Repeated.*
- **A walk's step its leg does not reach by its time lands sooner** (`sooner`, `b8283cfb3`), the
  rule a catch already had. 1,350 bouts a side: falls 0.266 to 0.183 (−0.083 ± 0.021), with
  nothing touching 0.107 to 0.081, seconds lying 4.72 to 3.21, stubs as they were. It acts thirty
  times as often as the fault it was made for, and narrowed to the fault it gives up falls and
  buys back no stubs (`edb3814c4`). *Repeated.*
- **A pace that speeds up forward along his facing at the stride's own rate gives back 0.15 s of
  the start** (`ahead`, `d5626d839`, `e8ddcc23e`, `a6d2d0acc`: a change whose across part is met,
  forward only). 1,200 bouts paired: a start asking 0.5 m/s or more 1.066 to 0.914 s, falls,
  stubs, the first blow and the score not told apart. *Shown.*
- **With the four he stubs and falls about half as often as on the old balance and fights it
  even.** 1,200 bouts against the Warrior on the old balance, his Mind pricing his own walk
  envelope, run envelope and stops (`860bca4df`), a bout: stubs −0.526 ± 0.042, balance's own
  −0.412 ± 0.035, falls −0.151 ± 0.020, with nothing touching −0.072 ± 0.013, the score +0.004 ±
  0.014. On the old balance's envelope the same form read the same (the score −0.011 ± 0.020
  between them, the first blow −0.007 ± 0.015). *Repeated.*

- **A walk's step at reach's edge taken on a quicker beat, not handed to a catch, and its
  forecast taking the gap its last landings measured along the walk** (`quicker`, `747bae7cc`;
  `landings`, `4efa241ca`; push alone holds them). On the `ahead` cell none of 128 down where 11
  were, 1.47 m/s held at 1.6 asked where 1.04 was, no catch in a held walk; with the measured
  gap the pace off at 1.2 asked 0.129 to 0.070 and the forecast within 0.7 cm at a landing. It
  costs the stance knee 4°, the rise 0.5 cm and, at 0.5 m/s asked, 0.03 m/s of pace. Under 1 m/s
  asked, a fight's walk, nothing moves on the drill. In 1,200 bouts against the Warrior on feet,
beside feet against itself, the score, falls and stubs are level, catches 0.85 a bout fewer
and steps landed outside 0.064 more. *Shown.*
- **The swinging leg launched in the double support, the trailing foot turned up about its front
  edge, and its swing braking over all that is left of it** (`launch`, `46d3a1595`; push alone
  holds it). A leg thrown from rest after lift pushes the centre on 190 to 370 N and then brakes
  it; launched, the ground's force through the swing is brake then push, a person's. On `ahead`
  none of 128 down, own stubs 3.2 to 0.41 a trial, the twist 12° less, the ankle's share of the
  work at 0.5 m/s 0.08 to 0.21. It needs a foot on one end of its sole to keep the ground it
  stood on (`e8261bb73`), or the swing lands late on a floor read 1 cm high. It costs the start
  0.31 s on the drill and nothing in a fight. A quicker step has no double support and is not
  launched, nor is a step that does not leave by its trailing foot's toes (`0eed36c17`). In
  1,200 bouts against the Warrior on feet the score is 0.601 for 0.506 before it (+0.095 ±
  0.021), own stubs as before it and level with feet's, falls 0.09 a bout more than feet's,
  0.04 of it there before the launch. *Shown.*
- **The launch taken in the stride's own double support, lifting the foot and lengthening
  nothing** (`d660bbad6`: `peak` 0.4, `rise` 1, no seconds of its own), with the walk's envelope
  and stops read on the balance the fighter holds (`0e660dd95`). The longer support the launch
  first asked cost a fight's short walks a fifth of the ground asked (held 0.092 of it for
  0.195) and bought a first wound; without any launch push fights feet level (0.485). The
  Warrior holds it with `walk/upright` (`19c64b2df`, the owner, 2026-12-15: "ok sure, i am ready
  to land it"): against the Warrior on feet and quick-start, three plays of 1,200 bouts, the
  score 0.599 ± 0.009, falls 0.235 a bout for 0.216, with nothing touching 0.104 for 0.089, own
  stubs 0.41 for 0.41, 0.105 of the walk asked held for 0.195. *Repeated.*

**Does not work, and why**

- **The walk's height reckoned on a shorter step, for the crouch** (probes, never on main):
  pricing a step 0 to 0.08 s short takes 3° off the stance knee at 1.2 m/s and nothing at 0.5
  or 1.6, with stubs and falls from 0.06 s. The slow walk's crouch is the height it is asked
  from (`BALANCE_LOWER`, 3 cm, a knee of 31° standing) and the brisk walk's the 0.1 m floor
  its steps need; the walk's `upright` (`10d125de3`) asks 0.7 cm.
- **`walk/upright` is a sixth of a fight's steps, and the run's legs do not take its
  height.** By the lifts of 4,800 bouts a fight's walking seconds are the run's a quarter to a
  third (walked on the run's own legs on balance, in square's carriage), a strike's own step a
  third, staggered 11 to 15, the walk he holds 13 (quick-start) or 2.5 (upright), no step 14; past a second the run's are half to nine tenths. The run's legs
  carried at upright's 0.007: the stance knee 15° straighter at 0.4 m/s on `paces` and none
  down, and in 1,200 bouts falls with nothing touching 0.212 for 0.104 and 0.018 of the walk
  asked held; at 0.022, 4° straighter, no recovery step to 0.8 m/s, and in bouts stubs with
  nothing touching +0.078 ± 0.019 and catches +0.41 ± 0.11. The harm grows with the height; a
  walk held for seconds on a drill does not show it. A strike's own steps are walked in the
  gait his Mind names through them, which it changes every 0.15 s: traced on 44 punches, upright
  0.38 of them, staggered 0.32, the run 0.30, the gait walked not the one asked in half the
  rows, Move changing gait only between steps. So upright walks about 0.15 of his steps and
  staggered 0.31. Holding staggered alone he fights worse (1,200 bouts beside his three plays:
  0.569 for 0.600, falls 0.253 for 0.192, held 0.049 for 0.101). No one walk
  with the run holds his score: quick start 0.496 and upright 0.374 with falls the same,
  square 0.528 with falls 0.278 and own stubs 0.633 for 0.345. The owner, 2026-12-15: a fight's gait may
  be low if that steadies it. *Shown.*
- **A swing paced to the walk, for the shuffle at 0.4 to 0.5 m/s** (`52e4012c6`, out
  `b77b86816`): on every walk and on held walks alone, held −0.012 ± 0.002 on the `fight` cell
  at 3,840 pairs, and in bouts 0.580 and 0.581 for 0.599, falls 0.273 and 0.263 for 0.235.
  *Shown.*
- **A long double support on the first step from a stand** starts no sooner (0.58 s for 0.56)
  and reads level in bouts; **the launched leg's knee bent before the lift** takes 0.44 ± 0.19
  own stubs a trial at 1.2 m/s on `ahead`, a pace a fight gives the run, and nothing on `fight`
  or in bouts (own stubs +0.041 ± 0.026); **the heel rolled off at 0.8 to 1 m/s** falls there;
  **a stop braked harder, a double support lengthened by pace, the forecast's `landings`
  taken out** each lose held or fall on `fight`. Probes, none on main. *Shown.*
- **A transfer that waits on a bounced foot's contact is real and rare.** In 6 of 20 falls kept
  from bouts the foot just landed rests 0 to 5 mm off the floor, the transfer waits 0.2 to
  0.4 s for a planned 0.04 to 0.08 and he tips over it; a catch thrown in that support, or the
  transfer lifting on a sole held down by its height, stands all six, each still up 3 s on. In
  bouts such a support comes 0.83 times a bout and is followed by a fall 0.004 times a bout:
  both mends read level on 1,200 and are not on main. *Shown.*
- **Every step with a double support launched, whichever way it goes** (`46d3a1595`, mended
  `0eed36c17`): a step back or across swung on the launched profile from a foot not turned, and
  paid its longer shift. On `paces` 15 of 128 down for 2, 0.375 falls a trial walking back for
  0.063, 3 to 4 steps toward the other foot walking to a side for none; in bouts 0.07 more
  falls and 0.2 more own stubs. A step is launched only where its way leaves through its
  trailing sole's front edge.
- **Every step of a fast walk given a double support to launch its leg in** (a probe, never on
  main): with 0.10 s of shift before each quicker step too, 12 of 128 trials down on `ahead`
  where none were, 0.88 m/s for 1.2 asked and 1.13 for 1.6. The steps are too short for a
  beat that long to carry the pace.
- **A straight knee at the lift goes with a dragged foot and does not make it.** The swings that
  stay down begin on a knee of 23° against 39°; holding the foot down until the knee bent felled
  23 of 32 and bending it sooner read 2.28 stubs a trial (`02cc14b8a`, `2c28a5229`, reverted). The
  foot lifts unloaded and is pressed down by mid-swing: the solve gives the knee 0.05 of its
  strength and the hip lifts the foot or presses it. *Shown.*
- **Weighing the swinging foot more in the solve takes what holds him up.** A limb's point weighs
  1e-4 against the root's 1; at 10 and 100 times that 6 and 10 of 32 went down (`15534d17a`,
  `dc1b3272c`, reverted). *Shown.*
- **A step taken with the foot on the side the body has gone (`lead`) mends the drill and loses in
  bouts.** The `balance` cell 44 of 128 down to 18; in 332 bouts falls 0.306 to 0.405, and on the
  run cell 7 of 32 down against 1 (`e79d5fb2b`, `90fa41e73`, off). In bouts it seldom fires.
  *Shown.*
- **A catch brought to its place by the time it may land halves the catches that land outside and
  falls more.** A catch ends as its sole meets the ground from 0.8 of its time, 0.16 m short of
  its aim; eased to reach it (`reaches`, not committed) the drill read −0.157 ± 0.037 falls
  beside the wrong null and nothing beside the right one, and 1,350 bouts a side read falls 0.183
  to 0.470. Such a catch is mostly a fall already under way, and a longer catch lands later.
  *Shown.*
- **A stop braked at the stride's own rate is a landing shorter on the drill and falls more in
  bouts.** `paces` 4.39 to 3.42 landings; 1,200 bouts falls +0.045 ± 0.020, +0.036 of it with a
  stop asked in the second before, own stubs +0.154 ± 0.031 (`905203484`, out `2406ba999`).
  Braking every slowing so fell in 44 of the `balance` cell's 128. A fight asks a stop mid-step
  and off his facing; the drill's are straight. *Shown.*
- **A stop's landings are the step under way, landed as a walking step.** Balance's pace is at
  nought 0.2 s after a stop asked at 0.4 m/s and the step in the air goes where it was planned at
  the old pace (`22de91d88`). Aimed at a standstill instead it took no fewer landings (+0.071 ±
  0.055) and 0.365 more after the plan stood. A stop stays 4.4 landings on `paces` (4.2 on the old
  balance), its twist 13 to 14° (22.6°), growing with pace back and to the side. *Shown.*
- **A start taken at the stride's rate wherever the change is more along his facing than across
  it walks him into the first blow.** 0.17 s sooner off the mark and 0.28 m further in by 3 s,
  his own strike no sooner: the first blow his in 0.087 ± 0.015 fewer bouts, the score 0.060 ±
  0.020 lower (`203f165e2`, out `a6d2d0acc`). *Shown.*
- **Thrown into a walk back at 1 m/s at the stride's rate he falls in 4 of 8; eased into it at
  `follow`, in none** (`e8ddcc23e`). *Shown.*
- **His falls with nothing touching are settled 0.75 to 2 s before he is down, before balance
  lifts its first catch.** 106 falls kept 3 s before and played on nudged by 1 mm/s: the same
  fall comes in 0.13 of the plays from 3 s, 0.60 from 1.5 s, 0.94 from 0.75 s (`4602217d4`,
  `83fbb1795`); 59 of 87 were settled before the first catch lifted. Nothing his Mind picks
  stands out before them; after a hard touch balance steps as soon whether he then falls or
  stands (0.19 and 0.20 s). What decides them is a landing that leaves the capture point outside
  its own sole: inside it 17 runs to a fall in 70,446 steps, 0.1 to 0.2 m outside 77%. About a
  fifth of them follow a blow by 1 to 1.5 s, outside the second that counts a touch. *Shown.*
- **Empty-handed he walks 1.7 m/s ahead and 0.7 m/s back where the old balance walks 2 and 1.2,
  and holding the club he falls from 1.2 m/s ahead.** His measured envelope (`9215fb1fc`): at 2
  asked his legs cap the pace at 1.49; back he falls at 1 and 1.2 after 7 to 9 strides. No one
  setting makes it: on `paces` at 1 to 2 m/s ahead and back, 17 of 64 down as it is, `follow` off
  23, `least` off 33, `sooner` and `ahead` never acting, the old balance 28. It was read for
  empty hands alone. His stops measure later at middle brakes (0.57 m past the place against
  0.02 m, 1.08 m against 0.71 m; `860bca4df`). *Shown.*
- **His Mind prices his walk at a pace he does not go.** The envelope's 1.7 m/s ahead is a pace
  held to 0.7 of the ask (`WENT.along`). Asked directly the balance's walk goes 1.26 to 1.35 m/s
  at 1.5 to 2 asked; from a stand, as a fight orders it through Move, 1.08 m/s whether asked 1.2,
  1.6 or 1.7, the balance planning 1.2 to 1.49 and the body behind its plan on steps of 0.32 m at
  3.4 a second that no ask lengthens (`ecc1ef425`, the man's `ahead` cell). Read on feet's
  settings; the old balance's is not read. *Shown.*
- **Past 1.2 m/s asked his walk is not steady: it is caught every fourth step.** In a walk held
  8 s at 1.2 and 1.6 m/s asked, 5 to 6 catches beside 16 to 20 walk steps, the speed swinging
  from 0.5 to 1.4 or 1.6 m/s within a stride about a mean of 1.03 to 1.12: he goes 1.04 m/s
  whatever is asked past it. The catch lands on his capture point, a step to a stand, and takes
  him from 1.27 to 0.8 m/s; the walk's step after it is planned 0.19 m long (0.08 m at 1.6
  asked) for a body 0.4 m/s under its reference; standing on that short step he gains 0.31 m/s
  in the next stride (the speed gained over a step against how far his centre stands ahead of
  the bearing foot at its lift: slope 2.25 ± 0.17, r² 0.79, 46 steps); two strides on the walk's
  step for a body ahead is 0.16 to 0.46 m past the leg's reach, and that calls the catch
  (`31399c8d0`, the `ahead` cell's traces). *Shown.*
- **A walk step past reach landed at reach in place of the catch runs on and falls.** At 1.2 m/s
  asked he goes 1.37 and falls two times in three (falls a trial 0.086 to 0.438 over the cell,
  own stubs +3.8 ± 0.4): the catch holds a walk that would not hold itself. *Shown on the drill.*
- **The walk's correction taking a share of the capture error a step fells him**: at a half he
  falls in 0.75 of the cell's trials, at a quarter in 0.98, where he falls in 0.086. The whole
  error on the next landing is what keeps him up. *Shown on the drill.*
- **The walk going on from a catch at the body's own speed changes nothing but the miss**
  (−0.010 ± 0.003 m): falls 0.094, the pace off 0.312, the catches as many. *Shown on the drill.*
- **A catch on a walk under way that lands as a walk step does holds the pace and crosses his
  feet.** Short of the capture point by the steady walk's offset in place of on it: 1.09 m/s at
  1.2 asked (the pace off 0.073 where it was 0.116), the held walk's speed 0.82 to 1.53 m/s
  where it was 0.49 to 1.60; twice the catches, one every second step; at 1.6 and 1.7 asked
  falls 0.22 and 0.32 a trial against 0.06 and 0.13, the feet crossed +1.47 ± 0.16 a trial, the
  pelvis' twist +25 ± 3°. The swerve does not move. *Shown on the drill.*
- **The pelvis aimed at a forward lean leans that much further.** Walking at 1.2 m/s asked he
  leans 7 to 9° aimed upright, about 11° aimed at 4° and 14 to 18° aimed at 8°: the root's aim
  settles a fixed angle past its target against a steady torque, so its ask, the bearing ankle's
  mid-swing drop and the forecast's gap are as they were, and the cell reads worse. *Shown on
  the drill.*
- **The step piece's forecast is moved back while the foot is in the air, and the carry meets
  the moved one.** The capture point at a landing against the forecast at the lift follows how
  far the forecast moved under way (slope 0.98 ± 0.02, r² 0.99); reach draws no landing in, the
  sole's limit does not explain it, and the double support's model is within 0.005 m. A carry
  run as one pendulum under a higher ceiling doubles it. *Shown.*
- **His walks back and to the side stub ten times as often as his walk up to a run**: 1.25 of
  balance's own stubs a trial on `paces` (2.28 on the old balance) against 0.125 on the run cell.
  Not read why. *Shown.*
- **A start from a stand is 0.04 to 0.06 s slower than the old balance's at 0.4 m/s**, quicker or
  the same at the other paces: the floor raises a catch's swing and the slow starts take a catch
  more. Every start waits 0.58 s on both feet before its first lift, on either balance. *Shown.*
- **Six falls with nothing touching in ten end on a catch of 0.7 m or more thrown 45 to 135°
  aside**, in the Warrior on feet and on push alike (4,800 bouts): such a catch is thrown 0.5
  times a bout and fails 1 time in 10, one under 0.7 m under 1 in 100; at its lift the centre
  is already 0.7 m past a catch's reach, and he is down 0.07 s before it lands. No foe is in
  it: nothing touches him in the second before, and a foe's strike in the two seconds before is
  half as common as at any other time. The chain runs five or six steps over 1.5 s from a
  walk's own step 0 to 0.3 m unheld, mostly as a punch's approach is walked; ten such starts
  come a bout and one in a hundred ends in a fall, 2.25 in a hundred where his Mind asks the
  kick while it runs against 0.51 where it does not. The kick is out of the owner's work
  (2026-12-15) and nothing here is built. *Shown.*
- **A walk thrown past what its feet hold is a catch's, and part of the falls goes with it.** Past
  0.1 m out the walk steps on where only a catch holds; `balance/thrown` (`30ace281f`, `01f622647`)
  gives it the catch. Over 300 shared bouts falls .32 for .45 (-.13 ±.08), none of it on the 120 starts
  only the second play has; wins level. The catch, handed more, falls most where the body is 0.2 to
  0.3 m out (14%). On the search's
  newer Minds the saving does not show. With `balance/push` back on four of its fighters, falls are +.04 ±.08 a bout over
  440 bouts against fighters that fight (untouched +.05 ±.06), and wins level within ten in a hundred: 42 of the 88
  bouts the four pairs played, 22 a pair, and -3.4 ±5.6 on the 352 starts they shared. *Shown.*
- **A step lifted only once its weight is handed over is worse in bouts**, for all that slow steps lifted under load are the
  ones that stagger: wins -8.7 ±7.0 over 300, falls .68 for .49 (+.19 ±.13). Removed (`9ab5ba3ce`).
  It did not do what it was for: beside the fighter that differs in it alone, a walk's step lifted with the weight over .16 m out
  came 3.4 times a bout for 1.8 (+1.6 ±.3), and untouched falls .35 for .25 (+.10 ±.09), of them from a punching step .03 for .02.
  *Shown.*
- **A body out past its standing foot is held by the near foot, not the far one.** Stepped with the far one an untouched fall
  follows within 1 s 24 to 33% of the time at .15 to .25 m out, for 6.6 ±4.4 with the near. A walk takes its feet strictly in
  turn, and a catch may choose only while both feet hold. *Counted*, not tried.
- **Its look is still no** (`238e06ded338`): a deep-kneed crouch, the feet within a foot's length
  and never clearly lifting. Nothing here changes how he stands or how far he steps. *Shown.*

**Not yet tried**

- **The recovery step's catch at .2 to .3 m out**, where `balance/thrown` still loses him 14% of the time: the near foot stepped
  first, or the catch asked while only one foot holds.
- **A landing that keeps the capture point inside its own sole**, for a catch as landing sooner is
  for a walk's step: where most of what is left of his falls begins. Of 4,594 rescue steps 793 landed with the capture point
  outside the sole set down, and a fall followed within 1.5 s 28 ±3% of the time, for 2.0 ±.5% with it inside by up to .2 m. Lifted
  with it over .15 m out, those end .10 m across short of their aim (median) for .03, and half would have it outside even at the aim.
- **The wider test of `ahead` with his Mind pricing his own approach** (`203f165e2`'s two lines).
- **Balance's eight step rules made one**, a cleanup that is to change nothing (the owner,
  2026-12-13).
- **Why the walks back and to the side stub.**

The separate `walk/quick-start` was retired on the owner's word on 2026-12-16. No character
had held it since `19c64b2df`. The upright walk was deleted on the owner's word on 2026-12-19
(`9cf4a5ba1`): the Warrior walks staggered and runs, and rests in the staggered stance. In the
frontier search, given back to the fighter without it and without the clip run, it read 883 at
3.27 times the no-op's compute against 1096 at 2.37, six fighters a play; the 1,200-bout reading
above, staggered alone 0.569 for the pair's 0.600, was on the walks of 2026-12-15.

The long form of every reading is the feet plan at `225b2b4da`
(`git show 225b2b4da:docs/plans/2026-12-11-foot-placement.md`) and the push-off plan at `f60353262`
(`git show f60353262:docs/plans/2026-12-11-push-off.md`).

### In the game

**Works**

- **A gait is in the game only when the game chooses it**: an installed run went unchosen until the
  Braced walk's price and the lowering wrapper were fixed (`b61f11d6`). *Shown.*

**Does not work, and why**

- **The man's walk in bouts trips over itself, mostly by a dragged swing foot.** At `db4dc7ce8`,
  0.82 ± 0.18 stubs a bout in the Warrior's mirror and 1.32 ± 0.30 against the Skeleton; every stub
  of 0.3 m or more was a swing foot lifted under 1 to 2 cm (`2850ca034`). On `balance/feet` he
  stubs half as often ([where the feet go](#where-the-feet-go)). *Shown.*
- **A fresh look at the walk and a turn passed neither.** Largest first: a crouch with the trunk
  back, a shuffle with the feet together, feet set on end, a straddle turning, the back step
  folding, an irregular rhythm. *Shown.*

## Standing up

**Where it stands.** Fighters rise from hands and knees on toes that bend and a sit-back: the
Warrior stood 32 of 32, median 3.3 s, and none without toes (`13684ff1`). The Warrior starts
with Rock up, the Rogue and Skeleton with Knee spring. Each can select either or the earlier
stand-up skills. Brace and Flatten start enabled, Land and Regain disabled.
The Option Mind uses fitted predictions where available and its general estimate
for Rock up and Knee spring (`WAYS`). The Rogue still struggles at 480 Hz. A way off the side
when pinned remains open.

**Works**

- **Toes that bend and the sit-back stand the Warrior from hands and knees.** The toes are the slab
  in `toes.ts`, ankle dorsiflexion to 0.8 rad (`13684ff1`).
- **Carry the turn into the push.** Rock up (`8411b1109`) turns from the back or side, keeps
  the hands and knees bearing weight, then plants both toes quickly. The fighter can no longer
  choose to roll back between turning onto the front and pushing up. On the hub's held-out
  falls, giving Rock up first choice in place of Sit back from the front cut mean seconds down
  from 9.57 to 8.92 at 120 Hz (88 falls, 25 to 17 over 10 s, one failure each) and 9.97 to
  9.16 at 480 Hz (86 falls, 26 to 22 over 10 s, one failure to none). *Shown.*
  Across 22 Warrior vs Skeleton fights with the earlier stand-up skills, Land and Regain
  enabled (3 to 5 m in 0.2 m steps, both sides), adding Rock up
  to the Warrior cut its mean seconds down per fight from 24.2 to 12.4. With both equipped,
  the Warrior spent 10.1 s down and both were down together for 7.2 s against the original
  14.4 s. Time ends at the bell even if still down. These fights can diverge after the first
  recovery, so only the drill compares the same falls (hub readings 507, 533, 534).
- **Draw the heels clear before pressing up.** Knee spring (`4d53a8b5f`, skill key `kip-up`)
  pulls the heels in on a side or swings both legs over a shoulder from the back. From the
  front it levels a low chest on straight arms before drawing the knees in. It unfolds the hips
  as both soles turn down, then uses the shared balance climb. Pulling the knees in too
  soon tipped the body off one shin. Switching shoulders early could repeat the curl.
  In the hub's held-out comparison (`e0d4ed3751ae`, after the shared fall setup in
  `8c37eca12`), the Warrior held one ascent at a time with Brace and Flatten. At 120 Hz
  Knee spring cut the mean from 8.90 to 8.12 s over 88 falls and the count over 10 s
  from 14 to 13. At 480 Hz the mean fell from 9.30 to 8.98 s over 87 falls and the
  count over 10 s from 31 to 27. Both ascents finished every fall. A stand can take
  several attempts. Knee spring needed 117 attempts at 120 Hz and 150 at 480 Hz.
  In the [hub's paired shoves](recipes/skill.md#the-procedure) (`441b03f8b365`), each
  ascent started alone from the same save with both bodies down and legs touching. Both
  fighters had stand orders. Some contacts cleared immediately. At 120 Hz Knee spring
  reached verified standing faster on all eight starts than Rock up. Mean seconds fell
  from 10.17 to 7.09 against the Warrior and 10.09 to 6.73 against the Skeleton (four
  starts each). Where each Warrior had a foot against the other's thigh, time fell from
  18.32 to 8.60 s. At 480 Hz the means fell from 9.92 to 8.85 (two faster) and from
  21.25 to 13.38 (four faster). The latter includes one Rock up that reached standing
  at 27.81 s but ran out of time during the subsequent hold and walk check. These are
  diagnostic starts, with no further attacks.
- **Support the turn or the tuck before springing** (`cb1869ee1`). The Skeleton rolled back
  onto its back repeatedly and stood from none of 88 training falls. It uses its calibrated
  roll through the toe plant. The Rogue keeps the quick turn, takes support on hands and
  knees and sits back before rising. Repeating the knee tuck then tipped her forward.
  Both the Rogue (look `529ab96bc471`) and
  the Skeleton (look `529ab96bc471`) can
  look abrupt between kneeling and standing.
  The hub compared each ascent alone, with Brace and Flatten, on the same empty-handed
  held-out falls (`8e789a587aca`). Each pair below gives Rock up then Knee spring.
  A failed stand costs 30 s and counts among those over 10 s.

  | Body | Hz | Falls | Mean seconds | Over 10 s | Failed |
  | --- | ---: | ---: | ---: | ---: | ---: |
  | Rogue | 120 | 84 | 16.79 → 13.88 | 64 → 33 | 13 → 11 |
  | Rogue | 480 | 84 | 30.00 → 21.60 | 84 → 71 | 84 → 38 |
  | Skeleton | 120 | 89 | 15.93 → 14.10 | 70 → 62 | 10 → 9 |
  | Skeleton | 480 | 87 | 18.39 → 16.04 | 85 → 75 | 16 → 13 |

- **Ground Options are priced by predictors fitted from forks of fights**, in the Option Mind; the
  planned climb.
- **A roll that goes over the other side next time gets free of a foe lying beside the body more
  often.** Rolls from the back of 7 s or more fell from 16.7 % to 8.5 %, falls not stood in 20 s
  with the foe near from 28 % to 19 %, life unmoved (`3f6c4b31c`). *Shown.*

**Does not work, and why**

- **A direct kick from the back into a squat never caught the feet** (`c9208db5e`, 0/32 on
  the motion drill). Knee spring uses the lifted legs to turn instead. It can still kick
  twice without lifting the chest and can jump abruptly from kneeling to standing
  (independent look (look `4075a77adeee`)).
- **A continuous rise still needs support.** Going straight from the push to the toes
  (`4e52aeb62`) let the hips sink again. Keep the stage on hands and knees.
- **A roll can loop even well clear of the other fighter.** With the Warrior on the right at
  4.6 m against the Skeleton, the old route kept turning back after reaching the front.
  Rock up stood that first fall in 9.4 s. At 3.6 m on the left with only the Warrior
  holding Rock up, it tried to rise over the Skeleton and then repeated Roll back with
  an arm caught. Changing the leading shoulder alone did not free it. With both equipped
  at 4 m, Warrior on the left, it got to hands and knees on top of the Skeleton while
  the Skeleton repeated the wind-up of Roll back underneath. Both stayed down to the bell.
- **A faster rise does not come from shorter stages or more strength.** The stages wait on
  balance, so shorter ones fall more, and the joints run well under their strength (`7f3ebcdb`,
  `1a4cfa67`, `317fbf13`, `e8d6c775`). *Repeated.*
- **Without toes no controller here moves the weight from hands and knees onto the feet**
  (`63b74deb`, `13684ff1`, `9e7d7603`). *Repeated.*
- **A scripted rise does not carry to other falls.** A stage machine advancing on contacts stood
  none of the target's falls, and an open-loop rise searched on one fall fails falls 1 to 2
  degrees away (`415480c6`, `a19748a0`, `58f10e91`). *Repeated.*
- **A rise from the back by poses alone stands none**: only a bearing phase carrying the centre of
  mass over the feet rises from there (`58f10e91`, `2f7404b8`). *Shown.*
- **A rise that leaves him facing away costs more than the lying down.** Up within 1.2 m of the foe and past 1.4 rad off it he loses 9 to
  13% of a life over the next 4 s; lying costs .2 to .3% a second. Rock up leaves him 2 rad off, as it turns onto the front.
  Knee spring in its place (`3e5701`) comes up nearer to facing and leads without proof: 92.7% of 300 bouts for 90.0 (+2.7 ±3.9),
  falls +.04 ±.05. It turns him the near way only by chance. A walk that steps round on the spot (`walk/turning`, `3740dbae4`) turns him
  sooner alone, and in bouts is level (-4.7 ±5.3). *Shown.*
- **An assist helps only a feedback controller**; a lift that does the rising is a wire
  (`4ebb4d8d`, `4316eaa2`). *Shown.*
- **Rapier cannot carry a light hinged toe under body weight**, at 120 or 480 Hz (`15e820ce`,
  `76bc29c0`). *Shown.*
- **The Rogue cannot press her chest up**: elbow extension 23 to 27 N m against the Warrior's 57;
  ten stage changes stood no more (`bff75d1b`). *Shown.*
- **A one-step contact predictor agreed with the engine and still made no hold.** Within 0.007 m/s
  of the next step at 120 Hz, its inverse control drifted 90 mm a second and collapsed within
  10 s, where velocity feedback held; deleted by the owner's word (`7c1a2cf9e`, `316db64d2`).
  *Shown.*
- **The life traded in the mirror does not show the seconds a body lies down**: -0.0011 of a bar a
  second over 20 s (895 futures of 60 falls). A way up is read in its seconds and share stood.
  *Shown.*

**Not yet tried**

- **The learned rise**, an actor steering step-up's settings, stood 62 of 64 on its day's target
  (`68e9ea71`); deleted without a reading (`a107a3ee`), not ruled out.
- **A way back off the side and over the other**: a body blocked on its side repeats the roll side
  to front up to eight times of 1.5 s.
- **A Rogue's rise with stronger arms, or by a route that does not push up on them.**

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

**Where it stands.** The Rogue and the Skeleton throw the moving straight punch
(`straight-punch/moving`), the first strike the owner accepted in a fight: 202 blows landed to the
old installed punch's 7 in 48 bouts (`8f55482d5`). The man's head punch (`straight-punch/head`)
closed its task met, +0.113 ± 0.026 a bout over 550 pairs (`129558133`). The Warrior uses
[the low swing](#the-low-swing-at-an-exposed-surface) against standing and fallen opponents.
He still cancels many starts over a fallen body. A third of the head punch's runs end on an
arm or on nothing.

Deleted (the owner, 2026-12-11: "we never had punching a downed foe"): the support fold the
straight punch, head punch and sword thrust struck from, lowering the hips and folding the
trunk, and the `support` role it alone filled (`9f98eb96e`); its code is at `b33960dee`. A
strike's asked height is carried by balance alone.

### The straight punch

- **Works: a strike made apart from the legs.** The owner (2026-11-16): "this is the first time
  we've made real progress on any strike skill". Its own record with the legs let go
  (`e6ac1afc2`), a learned steer trained on blows thrown walking (`c6f963ccb`, `f2b22de19`), its
  window where fighters stand (`2c10a7fbe`, `8f55482d5`) and the walk asked into the blow
  (`deeper`, `e29d81e7d`); half its landed count is the Mind valuing the life it takes over the
  life it loses (`aee4b6342`). *Shown.*
- **Works: a punch begun as the two bodies meet.** `from: "meeting"` (`99a899804`) lets one begin
  where both going on bring the target into its window in 0.25 s: 90.0% of 300 shared bouts for
  71.0 (+19.0 ±6.0), up against each of ten opponents, and +162 and +93 rating on two other
  fighters. It falls .45 times a bout for .31, on its walks. *Shown.*
- **Works: a punch ended once its fist has slowed, not on its clock.** `ends: "slowed"`
  (`3cde67a0d`): falls .35 a bout for .49 (-.15 ±.09) over 300 bouts, wins level (+5.0 ±6.3). A
  head punch that ran to its limit was followed by a fall three times as often. *Shown.*
- **Works: a punch begun from closer in and further to its side.** `from: "close"` (`f04572d98`) on both punches wins
  9.3 ±6.6 more in a hundred over four fighters, 720 bouts beside 720 (`5ffe3e` on `9dd9c4` 72.8% for 60.6). Every punch
  leaves the hips .8 to .9 rad past the foe for about half a second; he is shut out to the side 1.6 times a bout for 5.8,
  and a run of punches is 4.6 long for 3.7. *Repeated.*
- **An aim that weighs every part plays level; a punch that hits whatever is there is not built.** `telling` (`adb659a54`) takes the
  part where a blow has the most life at stake, by how big it looks from the shoulder, which foretells the part met better than
  distance does. It lost 13.3 ±10.3 while it chose parts out of reach; among those the punch can begin at (`edc548baa`) it wins
  65.6% for 63.3 (+2.2 ±10.6). It still scores the body's named parts, so the owner's wish, a punch at whatever happens to be
  there, stays open. *Shown.*
- **No other window and no gate on a poor punch has paid.** Begun .1 m further out -19.4 ±11.4 in a hundred, the head punch
  begun .1 m nearer -6.1 ±10.4 or within its own reach alone -18.3 ±10.2, a punch held until the trunk is unwound -8.3 ±8.7.
  Under 1 m from a standing foe he loses 1.7 to 4.9% of a life a second with no strike running, and gains 1.6 to 1.9 while one
  runs. The settings are gone. *Shown.*
- **Hips turned off the foe do not make a punch poorer.** Over 8,363, net life in the second from its start is +3.3 ±.5%
  (head) and +5.0 ±.8 (moving) at .7 to 1.1 rad, +2.1 ±.5 and +3.8 ±.6 square to the foe. *Counted.*
- **No one place for the other forearm stops the blows on the trunk he takes while punching**: .1 m lower or .2 m across would
  lie near the line of 15 to 20% of the life they cost, for 10% now, the foe taken to strike as it did. *Counted.*
- **A punch thrown by its body's state is level with the clock at best.** Thrown once the trunk is turned and at rest
  (`throws: "turned"`, `718bd9dfc`) it hits a trunk as hard, 52 J for 54, and brings as much (+.08 ±.27% of a life a
  punch over 160 bouts): better after the other hand's punch, worse begun fresh. Thrown while the trunk still turns it
  hit for 34 J; near its fastest, or once the target was in reach, it won 78 and 45 bouts for the clock's 91. *Shown.*
- **Where the foe's arms are seen does not say which punch gets through.** 72% of the moving punches that touch meet an
  arm first. The arm's distance from the line tells those apart by 0.64, 0.71 with the arms where they truly are (0.5 is
  chance), and foretells nothing the range and the trunk's turn do not. *Shown.*
- **Bowing the punch round the foe's arms has little to win: they move before it comes.** 1,520 moving punches in the kept moments
  of 80 bouts: 40% meet an arm first, 32% the body, 28% nothing. Those stopped by an arm alone, 23%, deal .035 of a hit point for .379
  where the body is met first. As the arms stand at the touch, the straight line is clear of them for 43% of the arm's and 68% of
  the body's, and a 5 cm bow clears 17% more of the arm's. But the arm moves 13 cm between the throw and the touch: the least bow
  read at the throw clears 46% for the straight line's 43 (+.6 to +4.4), read .1 s before the touch 49%, and with his own
  forearm counted 33% for 30 either way. The arms are taken as capsules, still while the fist passes. *Counted.*
- **A foe busy with his own punch is no easier to hit.** A punch thrown as he throws deals .06 of a hit point more, all of it for being
  nearer: at one distance -.002 for the head punch (-.021 to +.016) and +.006 for the moving one (-.031 to +.043). *Counted.*
- **A tracking controller cannot throw a blow at a person's speed.** Its lag behind the course is
  the stroke: every tracker reached 4 to 6 m/s against a person's 6.8 (`13439495`, `62420987`,
  `127eb165`, `7d9ee206`, `a340fbac`, `87d13005`). *Repeated.*
- **A controller tuned to one strength or speed cannot use more of either.** Grit and Haste add
  nothing unless it was searched or trained across that range (`94a3f567`, `b21d6687`,
  `e8d6c775`, `1f6b963b`). *Repeated.*
- **A light body cannot meet a mass-scaled strike bar by more speed.** The Skeleton's fist meets
  0.09 to 0.22 kg at any speed (`0c3b4599`, `168a82e6`, `2793a30c`, `ed11435a`). *Repeated.*
- **The learned punch's window (0.89 to 1.01 m) was not where fighters stand (about 0.6 m).**
  Training it on fight moments failed twice (`d664e869`, `d11e7e9d`, `843a8f8b`). *Suspected.*

Not yet tried:
- **The moving punch's own motion** (`man-straight-punch-moving-mxy0i3c5`), the one skill in work. In its drill 14 of 32 land; begun as the
  bodies meet and from close in, 16, the fist at 7.6 m/s for 3.3, but 10 meet nothing; begun only from close in, none miss.
  **What bounds it is the ground**: in the .1 s a blow takes, one foot's push moves him .6 cm, and the push trades against the
  trunk's hold, so a gain has to be speed he brings. No setting of its legs or trunk below has paid. Take errors by bout, as a
  bout's moments overlap (by moment they come out at half to two thirds), and read what was dealt before the throw beside each lead.
  What is wrong with it, counted on the traced fights of `71dc13` (195 of his, 694 thrown at him):
  - **His free hand is flung behind him.** It ends .34 m behind the trunk, where a head punch, which holds it at the
    guard, ends it .19 m before. The head punch it throws next begins .28 m behind the trunk and deals .28 ±.08% of a
    life (17), for 1.60 ±.35% (85) after a head punch. Held at the guard (`f32ad3d5c`), 2,123 moments of fights, 2 s each,
    went worse: he dealt 1.17 ±.36% of a life less and took .40 ±.19% less.
  - **Nothing goes in behind the fist, and he leans back from punch to punch.** The hips go .02 m toward the foe, and the
    trunk is 15 degrees back as the fist is furthest out, for 3 in a head punch; most of that is there before the throw.
    Of 4,165 moving punches of `af70f9`'s, those begun fresh start 3 degrees forward and those after another moving punch
    10 back. At equal distance, 10 degrees more forward at the throw goes with .65 ±.13% of a life more (.45 ±.05 for
    7,813 head punches). In the drill, where he waits to throw, the spine curled forward at full strength rolls the
    pelvis 26 degrees back before the arm goes, for 5 without the curl; thrown at once, the arm tips him.
  - **Mending that roll won the drill and lost the fights.** The solve braces the legs against the waist's whole strength,
    not what it gives. Braced against what it gives and the spine uncurled (`2ca6116bb`, `dc88f505b`), the pelvis stays
    within 5 degrees and 128 drilled punches brought .368 for .205; with the curl left in, .155 for .178. In fights, at
    equal distance and closing, such a punch deals .79 ±.12% less, and .33 ±.14 less with the curl; he deals 1.08 ±.30%
    less in 2 s, and 1.53 to 1.83% less with head punches braced too. Leant from the hips instead (`f3276a836`), no
    better. All of it is taken out. **Judge this punch on fights' moments, not that drill**, which ordered these backwards:
    it throws one punch from upright at a foe that does not hit back.
  - **He leans back in close whatever he throws**: 15 to 20 degrees under .9 m, head punches alike, the foe as much.
  - **A quarter begin with the fist still out** from the same hand's last punch, .57 m before the chest, peak at 2.6 m/s
    for 7 and deal 1.9% for 2.7. The other hand is no mend: at one distance its punch deals about a third as much. Nor is drawing
    the fist back first: at one distance and speed a fist 10 cm further out deals as much in the next .25 s (-.10 ±.10 and
    +.02 ±.06), and it is there sooner.
  - **Half of those from a metre out are thrown as the two part**: where the foe goes back they deal 1.27 ±.19% and 63%
    deal nothing, where both do .38 and 70%; 2.88 ±.23 where neither does, and 4.00 ±.63 where he is going in over .3 m/s.
  - **A walk asked for more under a punch goes no further.** Asked to keep up with a foe going back (`76fadfb37`, taken
    out), it was asked .54 m/s for .28 under a moving punch, and the hips went .05 m/s faster, 1 cm of a blow. Over the
    2,123 moments he dealt .17 ±.20% of a life less and took .21 ±.13% more. The ask is not what holds the walk there.
    The walk stopped as each punch was asked, and begun again .05 s on, is no fault either: gone on through it
    (`c3ee238a0`, taken out), it was asked at the throw of .67 for .12, the hips went no faster, and he dealt .62 ±.40%
    less.
  - **The part it goes at does not tell.** At one distance a punch at the belly is followed by 1.08 ±.18% of a life more than
    one at the chest; but .92 ±.18 more had been dealt in the .4 s before it. The belly is picked where he already does well.
    Read such a lead beside what was dealt before the throw: punches begun with the fist still out, and most else, end there.
  - **What does tell is the chest going in as it is thrown.** From .95 to 1.25 m and at one speed before, punches whose chest
    goes 4 cm on in the first .1 s deal 1.54 ±.27% more after it (head punches 1.11 ±.13), and no more before (-.04 ±.19).
    15% do. It is speed he brings: the push one foot's sole can give adds .6 cm in that .1 s, 1.2 at the most.
  - **A moving punch in a head punch's place brings no more.** Where he chose it from 1.00 to 1.10 m it brought two to three times
    as much a second, but that was the moment and not the punch: with the head punch begun only from close in (`from: "close"`) he
    threw 3.0 moving punches for 2.0 a moment and 3.0 head punches for 4.6, dealt .30 ±.29% of a life less and took .21 ±.20 more.
    He threw at once all the same, so a step in first is not tried by this.
  - **A free choice after each punch makes him worse.** At a punch's last step the hand still counts as held, so only the same punch
    again is on offer, and 80 to 90% of his next punches are that. With the hand read as free there (`after: "let-go"`, `c0ffa493e`,
    taken out) 38 to 48% are, and over the 2,123 moments he deals 1.49 ±.39% of a life less and takes .73 ±.26% more. He throws 1.1
    with the other hand a moment for .2, and those bring no more than they cost; the same hand's other punch, 1.9 for .3, brings
    less a second than the repeat it replaced. What each was priced is what it brought (within .3% of a life), but for the moving
    punch by the other hand, .7 over: too few to be the loss. Prices true throw by throw do not add up to the best run of throws.
  - **He gains no speed under a punch, and neither the plan nor the foot is at fault.** Against steps with no strike, matched as
    the foot lifts, his mass goes 1.8 cm less over a moving punch's step and 2.0 over a head punch's, and the landing is
    drawn back 7 cm to suit. The ground gives .3 to .7 m/s2 less push than the balance asks, where it gives all with no strike;
    10 N missed over a step is 1.1 ±.2 cm of capture point. A step's loss does not foretell the next one's (r +.16, then
    -.15), so there is nothing to learn from past steps.
  - **The balance weighs the push against the trunk's hold about right.** One foot under a punch cannot give both. The push first (a
    missed moment weighed at twice its lever, `99db4d419`), a head punch misses 22 N less and he is .03 m/s faster .4 s on, but
    his pelvis stands 11 degrees further back at the next one: over the 2,123 moments he deals 1.97 ±.37% of a life less and
    takes 2.23 ±.31% more. The trunk first (at half, `afd34302a`), it stands 5 to 11 degrees further forward, and he deals
    1.54 ±.42% less and goes down in 6.6% of the moments for 1.6. Both are taken out.
  - **Letting go sooner does not mend his lean.** Let go as its fist slows, not .08 s after (`ef8a110ef`, taken out), the
    punch lasts .23 s for .28 and he throws 17% more of them, his head as far behind his hips as before. Over the moments
    he dealt .10 ±.19% of a life less and took .13 ±.10% more. After a head punch his head comes forward and his hips go
    back; after a moving one neither does.
  - **Leaning back is not what costs him damage.** Leant 11 degrees forward from the hips with the curl kept (`b2fde7855`, taken
    out), he gets 1 to 3 of them under the blow, and his head stands 4 cm further on at the next throw, as asked. Over the
    2,123 moments he deals the same (-.02 ±.25% of a life), takes .11 ±.19% more and goes down in 2.3% for 1.6%. That a
    further back punch deals less is where it is thrown, not what the lean does. The far punch's roll back is its own curl's:
    punches that touch nothing roll the pelvis as far (4 degrees back to 22), the chest forward and then back past it.
  - **The fist is wound up before it goes out, and that is its speed.** The stroke holds the arm while the trunk goes first, but
    the learned steer adds its own speed to the hold: in a fresh throw 4 to 10 rad/s at the elbow and 8 to 9 at the shoulder,
    so the fist goes 13 cm back and then falls 23 as it goes out. With the arm truly held (`steers: "thrown"`, `e74b97e61`, taken
    out), 50 fresh throws peak at 5.3 ±.3 m/s for 7.9 and no sooner, .19 s; at once 3.6 for 5.9. No bout was played. The throws
    he makes with less wind-up are slower too: 7.2 m/s drawn back 6 cm, 8.1 past 12.
  - **Without its network it loses a third of its damage, and an elbow drawn back wins a third of that back.** On 2,123 kept moments
    of 80 bouts a throw deals .213 HP with the network, .132 by the stroke alone, .161 with the elbow bent
    while the arm waits and again from the touch on (`"drawn"`, `e7c0c088b`); in 2 s he deals .654, .554 and .582 (`drawn` -.101 to
    -.043 beside the network), takes .289, .313 and .313, and goes down in 2.5, 3.8 and 3.3% of them. Bent while it waits alone, at
    the network's pace or flat out, the fist peaked at 5.2 and 6.0 m/s for the stroke's 2.9, but no more was dealt: a punch after one
    that landed still began from a straight arm. Drawn back, it peaks at 6.7 for the network's 6.6. No bout was played. *Shown.*
  - **A copy of its network in 6.6 KB, for its 88, shows no loss** on those moments: one layer of 64 units, 5,322 numbers in 8 bits
    (`steers: "small"`, `7cd11c722`). A throw deals .202 HP for .213 (-.037 to +.012); in 2 s he deals .645 for .654 (-.039 to +.021),
    takes .302 for .289 (-.002 to +.029) and goes down in 2.4% for 2.5; a loss of .054 HP in 2 s could still be hidden. In 300
    bouts beside the network's own on the same starts, ten foes, it wins 90.3% for 92.0 (-1.7 ±4.3), its margin of life +.7 ±4.3 and
    its falls .28 a bout for .26 (±.08); it throws .5 ±.4 fewer moving punches in 10 s. *Shown.*
  - **Half the units fall short.** One layer of 32 units, 2,666 numbers
    (`steers: "small"`, `6c57b1ae6`), fitted to the network's own answers on its 28,114 decisions in those moments and on the same
    moved a little, gives 73% of its pushes on bouts held out. A throw deals .194 HP for the network's .213 (-.043 to +.006) and
    `"drawn"`'s .161 (+.010 to +.056 over it); in 2 s he deals .630 (-.052 to +.004 beside the network), takes .308 (+.003 to
    +.036) and goes down in 2.9% (-.2 to +1.0 points). 16 units give 66%, 64 79%, a weighted sum of 12 inputs changing over four
    moments of the punch 38% with 520 numbers. The legs' 20 angles and speeds, which it does not steer, are worth 9 points at 32
    units, the foe's guard next to nothing. Its weights rounded to 8 bits give the same share, in 3.7 KB. *Shown.*
  - **What its network still adds to `"drawn"` is mass behind a fast fist, and no one joint gives it.** Of the .023 HP (.009 to .038)
    its first blows bring a throw more, .017 is what a blow deals at one speed. Above 4 m/s it meets trunk or head with 3.9 kg for 2.8,
    53 J for 41; with the mass equal too, +.010 HP a blow of +.054 is left. Worked again from each blow's pose and muscles, `"drawn"` given
    the network's strength at the elbow gains .9 J, at every joint 1.0, and its wrist's angle .7. *Counted.*
  - **A blow is worth twice as much with the forearm square behind it, but lining it up first costs more.** Of the network's blows above
    4 m/s, 35 J with the forearm along the surface and 77 square to it, 32 and 57 for `"drawn"`. Yet the more the forearm points along
    the fist's way 25 ms before the touch, the less the blow: 49 to 27 J by thirds, 39 to 25. The elbow's whip is the speed. *Counted.*
  - **Either punch alone wins about as often as the other**, and neither shown to win less than both: over 300 shared bouts the
    moving punch alone 89.2% (-2.8 ±2.4) and the head punch alone 89.3% (-2.7 ±2.3) for 92.0%. He falls .14 times a bout with the
    moving punch, .33 with the head punch (+.19 ±.04), .26 with both.
  - **An arm alone stops 23% of them, not over half.** By what the fist truly touches, of 1,520 in the kept moments 49% reach the
    body (32% before any arm), 23% an arm alone and 28% nothing. The count that stood here, 56% on an arm and 6% on the body, went
    by how near the hand's centre came to a line: on these same punches that rule reads 56 and 13, and 52% of what it called an
    arm had touched the body.
  - **From furthest out he throws as the two part, not on a meeting misjudged.** In the fifth thrown with the chests 1.07 to 1.50 m
    apart, 52% meet nothing and .039 of a hit point is dealt, for .061 just before. In 52% of that fifth the two are not closing as it
    begins, and they part another 11 cm in .25 s. About a quarter could begin only by the meeting (`from: "meeting"`), the still
    window's edge taken from punches begun while not closing. Where it foresees over 5 cm of closing, 13 cm foreseen brings 7.7,
    he 6.0 of his 7.5; yet 40% of those meet nothing too. The fifth deals 4% of this punch's damage. *Counted.*
  - **An aim that asks for an open line would change few.** From the fist to the part it goes at, an arm is already in
    the way of 55% as they are thrown (49% of head punches), and those bring 1.75 ±.21% of a life for 2.83 ±.34% with
    the line open. But another part was open and within .6 m in 6% (13%).

### Measuring a strike

- **A profile the Mind fights by needs about twenty times sparring's 480 starts.** On 480 the draw
  decided whether two Warriors fought at all (91 % of a bout silent against 37 % on its twin)
  (`54dc338cc`). *Shown.*
- **A setting read on twelve bouts is noise.** Replays differ by a third, and the best of several
  read 10.95 landed a bout-minute on its choosing bouts and 5.97 on fresh ones (`8f55482d5`).
  *Shown.*
- **Beyond 1.5 m between roots a 3 s fight reading reads the walk in, not the strike.** Two thirds
  of such forks touch nothing in 3 s; the head punch's reading comes from inside 0.87 m (game
  `73cd53002`). The switch costs (`assets/minds/switch-cost.json`) are 0 for every kind. *Shown.*
- **A strike's first runs in fights read a change as its fights do, at half the error in a quarter
  of the time.** Six changes measured both ways never disagreed (`0adeba08e` to `5511d7d0b`). A
  design of 26 settings only finds what to probe: three that summed to +0.0096 read +0.0007 ±
  0.0019 together. *Shown*, on one skill.

### The kick at a standing foe

The owner chose the front push kick at the middle as the kick likeliest to fell (2026-11-23:
"dynamic and strong, not like today's slow and awkward stomp"). The ordinary front kick
(`kick/front`) was retired on 2026-12-16. Its last version is at `c2696e8de`. The old kick and the
push kick (`kick/push`) were removed on the owner's word (2026-11-30), and most numbers below are
theirs. The old kick hit at a person's pace, 1.03 s at 9.1 m/s (`5b6b53f2f`; trained men 1.08 to
1.14 s, [the reference](reference/human-strike-reference.md#3c-front-kick)), but on the mark in 2
of 32 (`776e9c06e`).

**Works**

- **A skill on one foot reads its feet every step.** Read once, the soles' outline went stale and
  every kick stalled in its transfer; read every step, the Mind with the kick beat the one without
  in 0.590 of bouts against 0.024 (`0b6886eac`, `5b6b53f2f`). *Shown.*
- **A strike that holds the legs gives them back to balance when it is knocked.** 103 of 217
  sparring falls began with a blow in the weight shift; released to balance, none (`6a339ee8f`).
  *Shown.*
- **A drive aimed level at the mark, searched on blows on the mark alone, lands on the mark.** The
  push kick (`466c57285`, `--on-mark` `effcac59c`) landed 11 of 32 against 2 but fell more; the
  Mind with it beat the Mind without in 0.613 of 288 bouts (`research/runs/kick/match/`). The
  owner: "the kick looks better now". *Shown.*
- **The set-down is balance's own catch.** Its falls come as the leg comes back; left to
  balance, which steps, the kicker was down after 65.7 % of drives against 77.6 % and the Mind scored
  0.483 (0.434 to 0.531) against the one before (`research/runs/falls/`). *Shown.*
- **The kicker's loss is the foe's trades, not its own kick**: 38.8 HP to the foe's 91.0 over 93
  kicks, mostly the foe's foot while both kicked (`research/runs/kick-look/`). *Shown.*
- **The old foe model used the kick profile even when the opponent lacked the kick.** The old
  kick's profile made the kicking Mind win less (0.543, `020532cf9`). The [observed estimate](#the-foe)
  reads no strike profiles for the foe. *Shown.*

**Does not work, and why**

- **The table's value pays a foot that meets the thighs, so a search on it sweeps the leg up.** A
  schedule's channels are not aimed and meet the thighs from below (0.65 to 0.9 m against 1.19,
  `89f39640b`); the foot rose above the kicker's head in 42 % of kicks (`research/runs/kick-look/`). The owner, looking at it in the Arena: "the leg sweeps up
  mostly (not really straight toward the opponent)". *Shown.*
- **The drill's falls are not the fights'.** The owner: "reducing falls of the kicker should be the
  main priority now they basically work". A forward lean cut the drill's falls from 10 of 32 to
  2 and left fights at 3.94 downs a bout against 3.88; a set-down at the capture point and a
  re-chamber fell as often (`research/runs/falls/`, `89f39640b`). *Shown.*
- **The centre held ahead of the standing sole cuts falls without a gain**: down after 44 of 94
  kicks against 68 of 103, but the Mind scored 0.469 (0.420 to 0.517) (`research/runs/kick/`).
  *Shown.*
- **A softer brake costs the push kick its value.** At 100 rad/s² against 365 it fell 57 % against
  68 % but reached 0.52 m from the foe's middle against 0.43, the Mind scoring 0.347 (0.299 to
  0.399) (`a5fff57da`). *Shown.*

### The low swing at an exposed surface

The Warrior has `low-kick/swing` by default. His foot folds back, sweeps forward
and returns under the hip. The [shared sweep](../src/skills/perception/sweep.ts)
reads the first crossing in each moving surface's frame. The swing asks
for contact into the surface, still possible a transfer early and late.
It can meet a standing leg or a fallen body. The walk has a window, the
offer needs no particular segment in it, and only the game awards damage.

- **Drive past the crossing from the supporting sole** (`a7d82ee07`).
  Keep the launch estimate while transferring weight (`1844f165e`).
  With no lumbar counterstroke another action can use the trunk
  (`2eadb8b2f`). The reader (look `ae09da70f86e`)
  saw two clean swings, a backward fall and one approach alone.
  At 120 Hz the final drill landed three of six standing and six of
  six lying, with no falls.
- **What the hub measured** (`man-low-kick-swing-mxmqd7fo`, `66f33bd32`).
  Free choices from 428 captured decisions gained 0.0413 ± 0.0075 life
  over six seconds. On the fixed empty-handed Warrior panel, 55 gaps
  each way per Mind, the swing won 127, drew 10 and lost 83 against
  97, 26 and 97 without it. The score gain was 0.100 ± 0.037, almost all
  from Tuned. Tuned committed 72 times, 37 against a downed opponent.
  The foot wounded within a second on 24 of those 37. Outcomes committed
  none. Falls per bout rose from 0.045 to 0.177. The panel still held
  Quick Start, Feet and the ordinary front kick.
- **Longer openings do not guarantee a kick** (`a6f4f3eea`). Removing
  the opponent's direct rise left seven damaging commitments in three
  openings, first hits after 12, 31 and 63 seconds. Doubling both fighters'
  hit points gave 317 seconds upright beside a downed foe and six
  cancellations in six starts. Slowing the opponent's legs gave fewer
  openings. Neither body needed a change to Steadiness.
- **The shared estimate changed the control.** With Upright and Push
  and no ordinary front kick (`bb8981632`), the trial checkout's shared
  Option fit left both fighters without a completed strike for 120 s in
  11 of 22 control bouts. Kept the game's shared fit and installed the
  strike predictor and its two drill rows. The foe reader considers every
  fitted strike on a matching limb, so even a fighter without the skill
  can price its opponent differently.
- **On the merged settings with that installation**, 11 gaps both ways,
  Tuned won 17 of 22 with the swing and 10 without. Outcomes won 10 and
  12 and never tried it. There were no draws. Tuned cancelled 12 of 16
  starts against fallen opponents. The other four completed and hurt in
  two bouts. At 4.6 m, Tuned on the left against Outcomes, the opponent
  fell at 8.16 s. After two light hits the left foot took 28.1% of life
  at 51 s. The long waits and cancellations remain. This smaller check
  cannot establish the same gain as the fixed panel.

#### Repeating the swing while the opponent lies down

- **Walk to mass at the toe's driving height** (`fc2632479`). Where the
  foot has no good crossing, aim for the surface of the heaviest part
  in the requested region at that height. Pass up a bare extremity if
  the order gives a choice. Slow for the transfer and refresh the aim
  from the supporting sole when the weight gets there. Cancelling
  whenever that last forecast lost the crossing led to repeated starts.
- **Keep the value of waiting tied to the threat.** The Mind projected
  damage from concurrent strikes over a long hold. With no opposing
  strike in that posture, use the open Option's own terms. Back Step
  could then take the whole opening. Start its sway only against a
  possible strike or incoming damage. Both changes apply to every foe.
- **Check whole bouts after fitting** (`28a36ca92`, `24160dbad`,
  `9a1547833`). At 11 gaps both ways against Skeleton, the new swing
  wounded within a second on 63 ended kicks at a fallen foe, the refitted
  strike on 47, both refits on 44. Restoring the prices cost 0.0201 ±
  0.0025 life on the refits' first runs. Over six seconds the restored
  swing still gained 0.0216 ± 0.0020 against going without at 964
  decisions. In 128 separate confirmation saves each foot had 14
  offers, ten that hurt. Forcing declined swings found 27 more wounds
  on the left and 18 on the right.
- **Held-out fights** (`man-low-kick-swing-mxqwhhks`, 3.1 to 4.9 m in
  0.2 m steps, both sides, the four changed files restored in the
  control worktree). Count the first wound by the foot in extension
  once per swing, including a finishing blow. A pair needs two such
  swings in one spell with the Warrior up and the opponent down
  ([repeat check](recipes/skill.md), `c0c726b93`). Read both
  fighters in each of the ten mirror bouts.

| Foe | Seconds standing over foe, before → after | Damaging swings | Openings with a pair | Warrior falls |
| --- | ---: | ---: | ---: | ---: |
| Skeleton | 1024 → 506 | 12 → 34 | 3 → 10 | 16 → 29 |
| Rogue | 96 → 104 | 1 → 8 | 0 → 2 | 3 → 8 |
| Warrior | 166 → 86 | 1 → 6 | 0 → 0 | 9 → 18 |
| Rat | 95 → 0.4 | 2 → 0 | 0 → 0 | 4 → 2 |
| Reptile | 270 → 88 | 10 → 4 | 1 → 1 | 0 → 3 |

Against Skeleton, holding and backing off together fell from 810 to
75 seconds. Cancelled kicks at a fallen foe fell from 86 to 26. Seven
of ten pairs came within five seconds, up from one of three. None had
two swings over 5% of life. There were 414 committed punches against
the standing Skeleton in both runs. Rat and Reptile took 34 and 29
damaging drives from swings begun while they stood. All 20 bouts
against each non-mirror foe were wins. At 3.4 m on the development
grid, Warrior left, watch the feet from 15 to 21 s.

- **The finish** (`9a1547833`, table `4369e368a`). The mirror was
  108–112 against going without. At 55 gaps both ways against Skeleton,
  equipped won 110 against 90 without, a gain of 0.182 ± 0.037 per
  bout. In 92 bouts at least one swing hurt a fallen Skeleton, in 55
  two hurt in one opening. Of 262 openings, 143 saw a hit, 60 a pair,
  26 a pair within five seconds and nine two hits over 5% each.
  The median time between first and second hits was 5.9 s.
  Only 16 wins came within a minute against nine without, well short
  of the owner's 75% aim. Of 142 falls, 55 came on the approach to
  kick and 57 during the kick. Without the skill there were 14 falls.
  The drill passed seven of twelve at 120 Hz and nine at 480 Hz.
  The reader recognised the swing but saw a sharp backward lean.
- **Moving the centre 4 cm forward** (`329323294404` in the same
  task) gave more pairs but did not reduce falls. At 12 fresh gaps
  both ways against Skeleton the median delay went from 3.08 to 3.71 s,
  falls from 31 to 34. At the 11 development gaps the mirror's falls
  rose from 10 to 14 and one-second wounds against a fallen Reptile
  dropped from 12 to three. The first runs could not tell the settings
  apart (−0.0019 ± 0.0031 life at 1,684).

#### Falls on the approach and after the swing

With the foe up he walks to a kick he cannot throw: the swing goes straight ahead of the hips and
he stands to punch some 0.65 rad off the foe, so 1.2% of those walks end in a kick and 11% end down
(340 bouts of `1c091c`, December 23). He turns to the kick already sliding: matched on how the body
moved, the kick itself adds 2.2 ±1.4 falls in 100. Without the kick he falls less (.36 a bout for
.45) and wins less, 84.3% for 90.0 (-5.7 ±5.4), so it stays.

**A kick carried to its blow fell one time in four, for a punch thrown before the body had recovered.** Over 180 bouts,
falls 1.42 a bout; .58 once it waits for its standing foot to land and holds the trunk from beginning to end (`landed`,
`trunk`, `f5c6af9be`), 7% of the kicks that reach the blow for 25. `middle` (`e1a03c137`) brings the weight between the
feet as soon as both are down, .54 s for .82, and plays level. `lean` and `ahead` cost the blow (1.40% of a life dealt
for 2.46; 29.4% of bouts won for 43.9) and stay 0. A Mind made to carry every kick through won 36.7% for 51.1 before
these (`begun: "carried"`, `192c5a50c`). *Shown.*

**Its outcome refitted on the mended kick keeps the good ones.** A kick at a standing foe brings +2.1 ±.6% of a life net
for -.5 ±.9 on the old fit, begun .33 times a bout for 1.4; the bouts are won as often (60.0% for 56.7, +3.3 ±9.4). *Shown.*

**At a foe standing, the step in before the kick is what loses.** Where the feet stand too wide and the standing foot must
first step in, 9% of 892 kicks, it takes 1.2 s to the swing for .2 and nets -6.1 ±2.4% of a life, for +.93 ±.35 of the rest. *Counted.*

**He reaches a fallen foe more often when only the last steps are slow, and wins no more by it.** `fallen: "gap"` (`6061fbaa6`),
with the kicking foot kept (`bbfd98a94`): a hit in 66% of the foe's falls for 34 (+31 ±11), his own falls .36 a bout for .31
(+.04 ±.04), wins -2.3 ±2.9. What the kick meets decides what it brings: the trunk or head 15.8% of a life, a thigh 5.7, a shank or arm
3.0, nothing .6, and the part it is sent at does not foretell it. All of it is 1 to 2% of a life a bout. *Shown.*

The earlier change more than doubled time spent walking beside a fallen Skeleton
(364 to 807 s in 42 bouts). Unassisted falls rose from 14 to 25. Of those 25,
12 came on the approach to kick and six during set-down. The hub counts a fall
as unassisted if it recorded no blow or clash in the preceding second. Sustained
contact can escape that count.

Limit travel beside a fallen body over the route's lookahead to the radius
the walk accepts on arrival. During retraction, give the foot back to balance
as soon as the supporting sole loses the transfer's balance point (`d92c8121a`).
Before the motor change, the pace limit alone gave 14 unassisted falls, the
earlier set-down alone 18 and both together ten. On 44 fresh starts both
together gave 13 against 23, with repeat kicks in 25 bouts against 26.

On the merged game (`man-low-kick-swing-mxs4vxka`, 21 gaps from 3 to 5 m
both sides), unassisted falls fell from 22 to 14, repeated in one bout
against three. All falls went from 56 to 41. Repeat kicks hurt in 27 bouts
against 26, with 16 pairs within five seconds against 15. Wins went from
42 to 41, seven inside a minute against three. Walking took 211 s longer
in total. The drill lost a pass (six of twelve) and gained a backward fall.
These changes leave recovery when both fighters are down to the rise skills.

**A kick kept for a foe who is down moves the falls and does not lessen them** (the Option's `foe: "lying"`). On `9d6765` (`dc8bd2`, 300
shared starts) the falls in the kick or on the walk to it go from 85 to 24, while those in the step back go from 40 to 59, on the walk to a punch
from 25 to 36 and in the hold from 3 to 27. All falls are .49 a bout for .51 (-.02 ±.11), wins 86.0% for 89.3 (-3.3 ±5.1), bouts 2.5 ±2.4 s shorter.
On the tail (`69ba79` on `462ac6`, 300 starts) 75 became 19 and all 107 became 93 (-.05 ±.09), wins +2.0 ±6.8. It stays pickable, off by default.
*Repeated.*

Not yet tried:
- **The way to a kick, walked under the state value's leaf or run**: 51 of 107 falls without the step back came on that walk, 87 of the 130 of the
  fighter with the run on that run.
- **The kick's outcome refitted to kicks at a foe who is up**, thrown under the state value's leaf 1.4 times a bout for -2.3 ±1.5% of a life over
  3 s, where a punch nets +.9 ±.6 (`210a6c`): what followed, not what it caused.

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

The owner: "it doesn't have to be a stomp, it can be like kicking a football or anything". The
stomp was removed on the owner's word (2026-12-01: "the point of the low attack work is to replace
the stomp which is not a real attack"). The retired low front kick (`low-kick/front`) aimed at
a lying foe within reach. A landed one took 0.26 to 0.29 of a fallen Warrior's life.

**Works**

- **A kick strikes what its leg reaches, and its profile reads the target's height.** The owner:
  "there were many opportunities where it could clearly have landed but there was no attempt".
  With `Start.height`, a low strike was begun in 14 of 20 downs against 3 of 19. *Shown.*
- **A kick's window drawn in to what its leg reaches at the target's height keeps a lying foe on
  offer.** A low strike was begun in 41.5 % of falls stood over against 13.0 %, knockouts within
  60 s 0.727 against 0.662 (`d667c9199`); but the stander went down beside the body 129 times
  against 18. *Shown.*
- **A way round a body lying swept along the feet's lines trips the walker half as often**
  (`feetClearance`, `32aa236da`): 7 falls against 13, knockouts 0.764 against 0.727. About half
  the rest are the stander's re-falls rising tangled with the body. *Shown.*
- **What the low kick's task kept** (`man-low-kick-front-mxbbtuct`, cell `lying-twin` 1/6 to 5/6):
  a transfer that ends where the kicking foot would catch the body (`715de39e1`); a point where the
  line back from a clear place leaves the body's box (`cb40e4829`); a target no higher than the hip
  (`6ff3bad09`); the knee chambered 0.5 rad past its aim (`dded9529e`); no second lift
  (`retractLift`, `c88c4ce4a`); the standing foot stepping in first (`GATHER`, `34f7eb6ed`).
  *Shown.*

**Does not work, and why**

- **A low kick searched at a lying body took more than the stomp and gave it back in falls.** As
  `stomp/kick` (`4f8a6dbf1`) the Mind scored 0.517 (0.472 to 0.563) and knocked out within 60 s in
  22.6 % against 34.8 %; removed on the owner's word (2026-11-30). *Shown.*
- **A low kick fails at its aim, not its energy.** Of 37 that drove, 7 met the trunk; an aim round
  the arms began 32 kicks against 75, its target flipping as the arms move (`54c738a07`). *Shown.*
- **The window is not what is missing.** Its far edge, wider shares, the front kick's lean, aims at
  legs or head and narrower feet read 2/6 at best: the clear ground beside the body is past where
  the leg reaches a flat trunk (0.73 to 0.93 m against 0.57 to 0.68). *Shown.*

### The head punch

**Works**

- **The head pays: trunk punches decided the fights, and the head takes twice a blow's damage.**
  None of 22 top bouts' deciding blows landed on the head (`c269aae7b`, `Rulebook.life.vital`). Its
  stroke was shaped from the trunk punch's range (`990db8cae`, `2a4418096`, `32b113f04`,
  `30eea3202`). *Shown.*
- **Its arm let go sooner and its rear hand held firm by the face are its largest gains.** `elbow`
  0, `turning` 0.08: mirror 65.4 % from 58.5 % (`f5a5152bd`); the rear hand firm at the guard's
  place (`EffectorGoal.firm`, `9639ffa3f`), 66.4 % (`5511d7d0b`). *Shown.*
- **The face aim, 0.05 m beneath the head's centre, moves hits off the skull** (`FACE`,
  `bb3654f6f`): +0.006 ± 0.002. `lean` 0.15 stops the body pitching forward on the return. *Shown.*
- **It pays where it is thrown before any other strike would be, and nothing where it takes a trunk
  punch's place.** +0.0248 ± 0.0044 where the Mind without it began no strike that second (game
  `b1f6a40cc`); offered from further off (`0adeba08e`), each run was poorer. *Shown.*

**Does not work, and why**

- **A straight punch at the head has no room chest to chest**: the fist rises with the forearm
  upright against the chest, and holding the elbow or stepping in landed fewer. *Shown.*
- **The first face aim fought no better: the guard took what the face gave.** It landed 15 of 91
  fight moments against 28; reverted (`924f51d69`). *Shown.*
- **What a fight moment deals a trial does not carry into a fight.** `longest` 0.35 dealt 14 % more
  there and read +0.0002 ± 0.0009 in fights (`014ad0b7b`). *Shown.*
- **It pushes the body aside, away from its own hand, and that is where its falls come from.** Of 3,249, those that end under
  .3 m/s aside are followed by an untouched fall within 2 s 1.0% of the time, at .6 to .9 19.6%. Begun near still, 4.1%
  end over .5 m/s without the throw's clock for 5.3% with it, so the clock is a small part. *Counted.*
- **Authored settings on the shaped stroke read nothing or worse**, and a cell's +0 ± 0 says a
  setting is unplayed only where its trials play it (`072fe9d9d`, `de729211c`). *Shown.*
- **Its actor trained again reads better on the drill and nothing in fights** (+0.0008 ± 0.0014,
  `a2f989574`), drifting to the trunk its seed was trained on. *Shown.*
- **Nothing recorded at the pick tells a throw that lands from one that does not.** The price
  foretells 0.107 of what a throw deals, any fork fact no more; a run on nothing passes short of
  the head (`e101ea955`, `29177d30f`). *Shown.*

**Not yet tried**

- **A stroke that does not push the body aside**: 19.6% of the head punches that end at .6 to .9 m/s aside are followed by a fall for 1.0%
  under .3. The other hand held at full strength (`guarded`) is not read. It is one bad punch and no build-up: at every place in a
  run of them his hips start at .23 m/s aside and end at .26 to .28. Of 3,278 throws of af70f9's 9.3% end over .6, 6.2% where he
  lost no life in it and 9.9% where he did; of 2,269 moving punches 6.8%. The kept moments hold too few falls to say which of them fell him.
- **The step that begins his falls is a walk's, lifted with his weight off the other foot.** In 23 runs of punches before an untouched
  fall and 8 matched to each of 595 that end well, he goes .32 and .30 m/s half a second before the end, .90 and .35 at it, the walk
  asked the same, .2 to .3 m/s toward the foe. The speed is made in one step: lifted under .45 m/s, landed over .7. Of 836 such
  steps in runs that end well 81 do so, 40% of the fifth whose capture point is furthest out from the standing foot and 1 to 4% of the
  rest; the two parts of that at the lift tell them apart (AUC .94, on the steps it was fitted to). Then he falls freely over the
  standing foot, with .05 m or less left over for anything else, and the foot lands within .1 m of its aim. **With the foot opposite
  the punching hand 16% end so, with the hand's own 2%**, alike for both punches and hands; 16 of the 18 before falls were opposite.
  Over whole bouts (1,126) the weight is misplaced more ways than that: of the last walk's step before 128 falls, punching or on the
  way to a strike, 89 are among the tenth whose capture point is furthest from its usual place, 40 of them too far in over the
  standing foot, 22 ahead, 18 out; a third of the falls begin in a punch, and there the opposite foot falls 2.0 a thousand steps
  for 1.4. Holding every walk's lift until the weight is over lost (`handed`, under balance).
- **The head punch's extra falls are not from where he stands or where his weight is at the lift.** Each punch alone, 300 shared
  starts: a step taken while punching needs a rescue 3.2 ±.4 times a hundred with the head punch, 1.9 ±.3 with the moving one, and
  ends in an untouched fall 2.5 ±1.2 a thousand for .7 ±.6. At the head punch's own distances the moving one's is 2.0, and past
  1.3 m, out of reach, 4.0 ±1.4 for 1.0 ±.7. Of the 1.3 more, 1.0 are steps lifted with the weight in its usual place. It holds
  with and without a touch in the step, and for either foot. The head punch comes sooner after the last (a step lifts over .2 s
  into it 23% of the time for 53%) and in longer runs (the fifth or later 48% for 34%), and at the same place in a run it is still
  about 1.5 times. Two fighters with both punches (`af70f9`, `d75370`, 600 bouts) show it too:
  rescues 3.3 ±.4 for 2.2 ±.4, falls 3.0 ±1.2 a thousand (24) for .5 ±.5 (3). The centre's speed, height and distance from its
  plan over the half second from the commit are within .07 m/s and .004 m of each other. His Mind picks which to throw, so what
  it picks a head punch on may be part of it. *Counted.*
- **He doubles over in a run of punches, and most of its falls follow.** In those 600 bouts 8% of the steps taken while punching lift
  with the upper trunk over 45° forward, the bearing hip bent 51° for 8°, the chest .2 m lower: 2% at a run's first punch, 10%
  from the third. With the head punch 16 ±3 in a hundred of those need a rescue and 18 of the 24 falls follow one; with the
  moving punch 9 ±3, and all 3. Under 30° it is 1.7 and 1.5. The bend is there first: two steps before he leans 7°, his
  weight at the lift is in its usual place, and 94% had no rescue in the second before. The foe stands in nearly all, and the
  punches are sent as high as the others. *Counted.*
  - **The head punch folds him at the hips and leaves him there; the moving one bends his spine and he is up again.** 74 folds in 46
    traced bouts and 39 in 27. As the trunk passes 45° the pelvis is 21° forward under the head punch, 3° under the moving one
    (+12 to +22, bouts redrawn), the lumbar bent 24° and 32°. By .3 s after, the trunk is back under 30° in 23% and 72%; at .5 s it
    is at 43° and 0°. Under neither is the spine asked to curl more than in upright punches, and as he crosses it pulls back at 120 N m.
    His mass keeps its height until he is over.
  - **Bent over on a straight leg is what goes with the rescues.** After a head fold the straighter knee goes from 46° to 14°; after a
    moving one it stays at 35°. In 600 bouts, of the steps lifted past 45° forward, 35% of the head punch's stand on a knee
    under 10° at mid-swing for 14%, and there a rescue follows as often under either, 27 ±6% and 23 ±10%. Given the knee, the
    head punch's extra rescues among bent steps go from 1.9 times (1.3 to 2.8) to 1.2 (.85 to 2.2). The pelvis goes
    first: of 44 head folds where it tips 15° and the knee straightens 15°, it is the earlier in 24, the knee in 8.
  - **No blow does it.** Before 572 folds between two steps the touches are as many and as hard as before upright steps at one
    distance, and 78 have none in the .45 s before; his forearm is on the foe's a little more, 31% for 20%.
  - **His bearing hip lets him go; it is not beaten.** In a head fold it extends at 8% (5 to 11) of the most it can give at its speed
    from .3 to .1 s before the trunk passes 45°, and at 35% (26 to 43) as it does, 47° flexed; past 80% beforehand in 3% of folds.
    The lumbar pulls at 86% (75 to 95) at the crossing, and that is near its most. The other leg's hip gives under 5%
    of its flexion, and is in swing no more than under an upright punch, so no step drags the pelvis on.
  - **What folds him under a head punch is what his legs are braced against.** The solve braces them against the waist's whole
    strength, which the waist does not give. The head punch braced against what it gives (`dc88f505b`, `4439dcac4`, since taken
    out), over the same 2,123 moments of 80 bouts: .85 folds a minute of it for 8.34 (-9.1 to -6.0), as many head punches, and he
    goes down in .85% of moments for 2.50 (-2.95 to -.40), untouched in .38 for .71 (-.95 to +.23). It costs: he deals 12% less
    in 2 s and takes 12% more, both past their error. The moving punch braced so folds no less (2.5 for 2.0). That the hip lets
    him go for this reason is *inferred*: that trial kept no torques.
  - **What the braced head punch loses is forward lean.** It is thrown 8° back for upright. At one distance a throw deals .040 less
    (.026 to .055, of .163); at one lean after the throw, no less (-.006 to +.026). The fist is as fast, 4.4 m/s for 4.3, and
    thrown from 4 cm nearer, but comes 2.5 cm less near. The plain punch deals 42% of its damage leant 15 to 45° forward, in 33%
    of its throws, for 12% of throws braced; folded past 45°, only 12% of it. Whether leaning
    him would bring it back is *untried*: the moving punch asked to lean 11° got 4° more, too little to tell (`b2fde7855`).
  - **Braced alone it wins no more.** Over 300 shared bouts against the ten (`dc88f505b`): won 88.0% for 92.0 (-8.7 to +1.0), margin
    .41 for .45 (-.09 to +.01), falls .20 a bout for .26 (-.14 to +.02). Steps lifted past 45° go from 5.1% to 2.8 (-2.8 to -1.8).
    Upright, its fist is 5 cm higher at full reach: 36% of its throws meet an arm for 32 (+1.7 to +4.7) and 16% the trunk for 18
    (-3.3 to -1.2). A mend of the fold has 8 lost bouts in 300 with an untouched fall to win back. *Shown.*
  - **What the ground cannot give comes before part of them.** From upright under a punch he folds within .5 s 7.8% of the time after
    the tenth of moments that miss the most pitching moment, for 2.5% after the rest (+2.6 to +8.3, bouts redrawn): a quarter of
    the folds. A walk's hips hold the trunk beneath every task (`WholeBodyAsk.turn` 0, a run's 10), so it turns with what is
    missed. That it is why the head punch folds him is *suspected*. The hold on in a walk was tried only leant 11° forward under the moving punch
    (`f3276a836`, `b2fde7855`): he went down in 2.3% for 1.6. Held upright it is untried.
- **The bodies' poses at the pick** (a foe's arm across the line), in the bank's saves alone.
- **A shoulder and hip turn into the blow**, which lookers find missing, and a rear hand that stays
  up after the stroke lets go.

## Guarding

**Where it stands.** The buckler ward meets about 98 % of club and 80 % of sword blows for the
Warrior and the Rogue (`e563ce37`), and one guard covers with what each hand holds (`90dc6d6bc`).
Against punches the Mind has the back step: the Warrior with it wins 0.601 of 288 bouts against
one without (`fd8ec9d56`). It misses both its bars, which the owner accepted as read: its drill
takes 16.8 % of punches where the bar asked half of standing's 18.0 %, and its mirror stands
silent 10 points more where the bar allowed 8.

**Works**

- **The buckler ward**, holding the face between the foe's weapon hand and the body, led through
  the sense delay; the Skeleton falls on 11 to 12 of 50 (`e563ce37`).
- **One guard covers with what each hand holds and wards with a face where an item declares
  one.** While the cover and shield guards were one Option under two names, the Mind took the
  cover guard and the buckler warded nothing (0.845 HP lost a trial at buckler,club against 0.117); refusing it a held face gave
  0.376 (`5baf9e257`, `90dc6d6bc`). *Shown.*
- **The back step (`back-step`), chosen by the Mind, wins**: 0.601 (0.545 to 0.656) of 288 bouts,
  1.33 HP a minute less lost. The owner, 2026-11-19: "i watched it in the browser, honestly it looks pretty good. i compared
  empty handed warrior without staggered/step-back (which is what we started with) vs with both --
  and the two skills fight significantly better." (`fd8ec9d56`). *Shown.*
- **A body already moving away when the punch fires takes fewer**: at 0.5 m/s, 16 % of the Mind's
  punches against 38 % standing (`fd8ec9d56`). *Shown.*
- **The sway aims its capture point over the rear sole's middle**, not 0.1 m past it, which threw
  a body past its catching steps: down in 1 of 48 drill fights against 10 (`fd8ec9d56`). *Shown.*

**Does not work, and why**

- **A cover that waits to see the blow arrives late**: the threat shows 0.14 to 0.16 s before
  impact and the hand needs 0.3 s (`00dd461a`). *Repeated.*
- **A step begun on seeing a punch is too late**: it lands 0.225 s after firing and a body sees
  0.15 s late, so walking away on seeing it takes 20 of 40 against standing's 23 of 41; keeping
  away keeps life only by leaving punching range (`fd8ec9d56`). *Shown.*
- **An older back step a fighter plays level without, and a new one not yet read in fights.** `4fa232`, `406ee9` without it, won
  66.1% for 63.3 (+2.8 ±8.9). `back-step/retreat` leaves by a real step: in its drill a blow landed in 0 of 21
  trials for 8 with the old one and 18 standing still. Asked again and again it is caught between steps, as the next one begins closing and over
  the lead foot, and with the later mends 13 of 21 pass. It rests there, in development. *Shown.*
- **Being opened on costs some 8% of a life a bout, the most a step back can win.** The foe opens on `71dc13` 2.3 times a bout
  from .92 to .99 m, for -3.7 ±1.0% each. The exchanges cost far more: 50 of the 71% he loses go while his own punch drives. *Counted.*
- **A guard and a cover protect no more than a walk does.** Over 223,262 decisions within 1.7 m, life lost in the next second
  beyond what the state says is +.10 ±.22%, +.16 ±.16 and -.06 ±.13 under .9 m. *Counted.*
- **The back step misses its bars.** In its drill (`mind-held`) it takes 16.8 % (14.6 to 19.6)
  against standing's 18.0 %, most as the drill steps it back in; two with it stand silent 15.8 %
  of a bout against 5.8 %, paired 10.0 points where the bar asked at most 8 (`fd8ec9d56`).
  *Shown.*
- **More blocks are not more wins**: a hand at cover is a hand not countering (`8b3c65b8`,
  `1500f2da`). *Repeated.*
- **A threat reader is measured against the blow's truth before a guard is tuned on it**: the
  golem's read "idle" on 82 % of asks after weeks of parry tuning (`ef839a1e`). *Repeated.*

## Minds

**Where it stands.** Every fighter chooses with a tree search over Options: `option-tuned` for the
empty-handed man, the shared settings (`option-standard`) for the rest, `option-aggressive` for the
rat. It prices each Option from measured models (skill predictors fitted on forks of fights, what
Options bring, walk times, falls, ground tries, the foe's pressure and where he goes), backs up the
mean of its lines onto a fitted leaf, and is guided by the search-order prior at 10 runs. It beats the
Mind before that measurement 0.851 on `warrior-drawn` (`5959a6019`), and the shared timings beat
the old ones 0.653 (`f3743dea2`). Not working yet: with the back step on both sides the mirror
stands off (16.6 % silent against 7.3 %, `76f63b6ec`); strikes are priced about 1.5 times what
they give; the Warrior prices the Skeleton as a foe that out-hits him; no learned chooser or
whole-fight learned policy has beaten the tree.

### The objective

Works:
- **Honest prices leave waiting as good as closing; valuing the life taken above the life lost
  (aggression) makes a mirror fight.** Where every trade loses on average five of nine pairings
  threw nothing in 60 s (`c5c1df0fe`, `ef2c002c9`); at aggression 2 two Warriors threw 142 blows
  where 13 had been (`aee4b6342`). *Shown.*
- **A stand-off at an aggression that should fight is a price leaning against closing.** At 2 two
  Warriors stood out of reach 91 % of a bout, a second in reach priced 2.3 times what it took; three
  price repairs had them fight, 46 of 48 knocked out (`b188c2d3f`, `54dc338cc`). *Shown.*
- **Of `option-tuned`'s settings moved a step at a time on the hub, only initiative 0.5 beats it.**
  It won 15–0–7 and rated 1196 at 3.08× no-op compute against 1132 at 4.08×; 0.6 lost 8–0–14
  (`5a8550c23`, `1d389bb9f`; the fight and compute record, `hub/log.jsonl` at `e9e102671`, the hub's record before it left Git). *Shown.*

Does not work, and why:
- **An objective that charges contact without paying damage teaches stand-off** (`a9c7a28c`,
  `c8e7e39a`, `e5196c3c`). *Repeated.*
- **Initiative (a blow now worth more) fights as the game's Mind and does not unlock the back
  step.** From 0.03 to 0.3 the mirror with the back step stayed 11.8 to 12.8 points more silent,
  against 14.5 unset (`ffc71efcc`, `c6c3d95fb`). *Shown.*

### The back step in the mirror

Works:
- **A sway priced by the foe's phase it ends with wins bouts and is waited out in the mirror.**
  The Warrior with it went from 0.549 to 0.618 against one without, the mirror from 7.6 to 9.8
  points more silent (`Leaves.phase`, `4130ed516`). *Shown.*

Does not work, and why:
- **A Mind that can sway back chases its foe, and the mirror stands silent.** 16.6 % against 7.3 %
  (`76f63b6ec`), mostly 1 to 2 m apart walking in on a foe that sways back; no initiative or
  pressure reading moved it past its spread (`e1d6b1d7d`). *Shown.*
- **An Option priced honestly among Options priced over is taken as a wait.** The back step, priced
  near true beside Options priced 1.2 to 1.8 times over, left a mirror 69 to 72 % silent against 27 %;
  an Option that claims to leave the body where it began is run as a cheap place to stand
  (`57b89f611`, `dac468d58`). *Shown.*
- **An Option's profile holds the steps of the foe it was measured against.** Sparred against a foe
  who walks in, the back step read as bringing him 0.25 m nearer, and two Minds with it each waited
  (27 to 31 % silent against 10 to 18 %) (`470e9b2f6`). *Shown.*
- **A profile measured at drawn starts misprices the moments a mind chooses.** Chosen sways fell
  4.4 % of the time, at alike drawn starts 1.5 % (`dac468d58`). *Shown.*
- **Wherever a line's end pays the back step, the mirror with it on both sides is 10 to 12 points
  quieter.** Next-exchange ends won it 0.550 and 0.558; an end that paid it nothing left 1.8
  (`fc29f4f3d`). *Shown.*

### Pricing an Option

**The rules a fighter's models keep** (the owner, 2026-12-21):

- **A few KB each, 32 KB for all a fighter loads.** "there is no conceivable scenario where a 1MB model is usable for a
  mobile game"; "if a few KB is not enough then that's a bug in our code". Size is a limit, never weighed against rating:
  where a larger model wins, the fault is looked for in the inputs, the rows or the fit.
- **No predictor reads another's answer**: "no point in stacking two predictors where one would work". One that needs it lacks an input.
- **One outcome model a body and skill** (`strikeOutcomes`): how long it runs, what it deals and takes and how it leaves the body,
  from one forest whose every leaf holds all its answers (`growJoint`). It reads the foe by what is sensed of him,
  never by name, so models grow with bodies times skills and not with pairings. It is fitted on runs carried through: one his Mind drops
  before its commit is left out, never read as a low outcome. The empty-handed Warrior's strikes have theirs; the hold, the guard, the
  walks and the ways up do not, and none is begun, as a perfect choice would bring little ([the search](#the-search)).
- **The state value reads the two bodies alone.** 11 of its 40 inputs were of the Options on offer, their number and prices among
  them, so one position was worth another number once a skill was added or dropped, which is what the frontier search varies. Without
  them it reads truer past 3 s, .095 for .038 over all, though the one before it was fitted on other bouts.
- **A state the search imagines is read by what came before it.** It has no trunk or limb to read, so the asset keeps each strike's middle
  inputs after nothing or a walk, after the same limb and after another, by the gap since. Read as fresh, a punch after the
  other hand is priced .013 to .015 of a life too high.
- **The empty-handed Warrior's strikes alone, until another body's or an item's are developed**: no bout, fit or fix goes to those before.
- **A data version is a set of these fits named by its content** (`assets/minds/versions/`, written by the hub's
  `POST /predictors/version`), read by a Mind that names it in `data`, and never the default unread.

Works:
- **The strikes' outcomes fitted to strikes of its bouts carry the choice under the state value's leaf.** Without
  them (`strikeOutcomes` none, `0b4af0`) he won 13 of 66 against the frontier's best, rated 1148 and
  1135 on two plays for 1422 and 1429, and no compute saved shows. *Shown.*
- **Prices refitted to the fighter's own bouts, 4 KB each, stand him off less and he falls less.** Both
  punches and the foe's pressure (data `9e0f7a42`): over 300 shared bouts falls .30 for .45
  (-.15 ±.10), down 2.3 s for 5.2, bouts 5.8 ±2.2 s shorter, wins level (+0.7 ±4.8). *Shown.*
- **A price of both punches that rises with his speed as the blows do is truer, and wins nothing more.** At .95 to 1.15 m a
  moving punch dealt .46% of a life coming back and 2.75 coming on fast; `9e0f7a42` said .59 and 2.11, `1443301f`, refitted on
  12 like fighters, .46 and 2.62. On `af70f9` (`d75370`): 92.0% of 300 shared bouts for 92.0 (±2.1), margin +1.1 ±2.4, falls level,
  .6 ±.2 fewer moving punches in 10 s and .6 ±.3 more at the head. It stays pickable. *Shown.*
- **Predictors of 4 KB each play as well as the ones of several MB they replaced.** On ten opponents, 180 shared bouts:
  57.2% on 14 MB for 52.8 on the compact version (`c2781a`), the rest alike (+4.4 ±10.1), and 15.6 ±9.0 fewer than
  a fighter all compact (`5ffe3e`). The foe's pressure alone, 43 KB for 4: 53.9% for 57.8 (-3.9 ±9.6), once the small
  one read both bodies' speeds (`02834202d`). *Shown.*
- **A correction fitted without the price it corrects, its rows weighed by their time, won more**: 56.0% for 49.2 over
  820 bouts (+6.8 ±4.4; `c2781a` for `def24e`). It shrank by the row and had 143 pairings for 122 too, so which did it is
  not told. *Shown.*
- **An act read by its skill's predictor, fitted over every body's trials, fights better than its
  written form.** Dealt RMSE 0.0530 against 0.0594 on 44,889 strikes, 83 KB against 8.1 MB; 0.813
  against `option-original` where the forms' Mind scored 0.747 (`f1c8feeda`). *Installed.*
- **A written form fitted to its trials plays better than its nearest trials.** 0.559, a bout 26 %
  faster (`formReading`, `bc643f6d7`); a coarse table of its answers lost, 0.451 (`5a85cb5f1`).
  *Shown.*
- **A predictor fitted from forks of fights reads better than one from drill profiles.** On 31,884
  forks every skill held out reads truer (`adfba534e`); fitted on the Mind's picks alone the punch
  reads 0.20 high. Installed with the profiles deleted (`2a3f30b39`); the bonk and the bite keep
  their profiles' fits. *Installed.*
- **A foe is read to throw a strike only from a posture a trial of it began in** (`begunIn`,
  `20c0c27b8`, `0bff55ea1`). Before, a lying Skeleton read as dealing 0.06 to 0.13 a second and the
  Warrior held at 57 of 59 decisions; after, the low-kick Mind acted in 188 of 196 forks. *Shown.*
- **A strike priced to its exit, its limb's recovery left off, is truer and no weaker.** A punch had
  been priced 1.11 s against 0.36 s run; 0.537 and 0.535 against the game's Mind (`112545783`).
  *Installed.*
- **The Mind prices the danger near right by range**: 0.89 of what was lost over 11,437 choices.
  *Shown.*

Does not work, and why:
- **The Mind prices a strike about 1.5 times what it gives, because it chooses where its readings
  run high.** A profile read at fight punches' starts gives 1.03, chosen strikes are priced 1.47 (9
  times at 1.25 m), and remade profiles still stood the mirror off. *Shown* (the plan of 2026-11-19,
  step 5).
- **A strike read unselected gives about 0.4 of its reading; pricing it so changes how often the
  mirror strikes, not how well.** 0.500 priced true, 0.483 priced toward the trials' mean. *Shown*
  (the plan of 2026-11-19, steps 9 and 10).
- **A punch priced under nothing is thrown all the same, and turning it down wins nothing.** No Option at rest claims
  the hands, so one began at 81% of the decisions that priced the best below zero, at aggression 5, 3 or 2 alike. Held
  to what is worth more than resting (`beside: "above-rest"`, `950ab53f1`) it began at 29% of them, and won 51.1% for 54.4
  (-3.3 ±10.5); holding walks to it too stood him off. *Shown.*
- **A profile's reading at a start no trial began like is borrowed from trials unlike it.** The
  band 1.0 to 1.19 m was priced 2.5 to 15 times what it takes (`54dc338cc`). *Shown.*

### Bodies and what they hold

Works:
- **A body measured on none fights by another's trials at ranges by stature** (`acrossBodies`).
  The woman's punches answered 1,157 of the man's 1,310 starts against 786 unscaled (`5f394cae0`,
  `b7d2fb56a`). *Shown.*
- **The struck body and what a body holds are numbers on a trial, never what finds one.** Strikes
  went from 51 profiles to 17 (`struckNumbers`, `540ddff7b`), edges from 83 to 17 (`Start.held`,
  `93f128cab`), each loadout's own trials read first (`168168a0f`, `6d4d692ec`). *Shown.*

Does not work, and why:
- **What a struck body loses, read as the nearest measured body, reads worse than its own.** The
  rat's bite dealt 0.027 read so against 0.004 (± 0.006); only three human-shaped bodies were ever
  struck. *Suspected.*

### The foe

Measured predictions default to the [observed estimate](../src/minds/option/predictions/exchange/observed.ts)
so that adding or removing a skill predictor cannot change what the fighter expects from a foe.
It reads movement, posture and equipment from a delayed view. Both it and the simpler independent estimate use
physical reach and a fixed prior for an unfamiliar limb. The fighter's own strikes keep their
predictors. The [regression check](../tests/minds/option/opponent.test.mjs) removes the low swing
predictor to reproduce the failure first seen when removing an unused front kick. The scorecard and
back-step also use physical reach. Their old in-reach counts used the catalogue's trial spans.

The [hub comparison](recipes/skill.md#measuring-what-an-opponent-costs) of 2026-12-15 fitted
26,427 observations from 46 seats and held out 21,561 from 32 seats (28 distinct fights).
It sampled every 0.1 s, including misses and quiet periods. For the error comparison the old
estimate was capped at one life because its fallback sometimes exceeded a whole life.
In the table, totals sum overlapping windows. The last column gives the change in mean
squared error averaged by fight, plus or minus one standard error across fights.

| Within 1.4 m | Windows | Actual life | Predicted | Old MSE | Observed MSE | Paired change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.5 s | 11,885 | 59.6 | 66.3 | .00765 | .00081 | −.00785 ± .00314 |
| 1.65 s | 11,739 | 173.6 | 193.9 | .0282 | .00249 | −.0288 ± .0107 |
| 3 s | 11,539 | 275.8 | 306.3 | .0391 | .00424 | −.0382 ± .0116 |

The largest errors came from armed fights and pricing time down at peak damage. In 202 spells
under a second down, the fitted rates predicted 0.188 life against 0.208 lost. In 70 longer
spells they still overestimated loss (0.162 against 0.018). In empty-handed fights with both
upright the 0.5 s error went from .00089 to .00070. The fit underpredicted the Warrior's
pressure and overpredicted Reflex's. Against Reflex holding then pressing, error rose from
.00020 to .00024. Four fights per behaviour leave that difference uncertain.

Including feet in immediate threat perception caught four more half-second damage windows
and added eleven false alarms. Mean squared error changed by less than 0.000000005.
A per-opponent correction
using completed half-second exposures helped against Reflex but increased overall error at
all three horizons. Neither change went into play. In 20 paired three-second forks the
original model reproduced the observer's final life in every case. Damage changed in 16,
with opposite results across opponents. Use the full fights to choose a default.

**Full fights.** The fixed fit used by `option-tuned` and `option-observed` finished 16–0–8
against 15–0–9 for the previous model. Both won the same six of eight starts against the
reserved controllers. The extra win came from the Rogue. The change in score per start
was +.042 ± .074 (one standard error over 12 matchup/gap pairs, averaging the two sides).
Two gaps per matchup leave the size of any win gain uncertain. A zero spread means the
two gaps agreed, with performance on other starts still unknown.

| Observer against opponent | Previous W–D–L | Observed W–D–L | Score change by gap |
| --- | ---: | ---: | ---: |
| Warrior against Warrior | 2–0–2 | 2–0–2 | 0, 0 |
| Warrior against Skeleton | 4–0–0 | 4–0–0 | 0, 0 |
| Rogue against Skeleton | 0–0–4 | 1–0–3 | +.5, 0 |
| Warrior against waiting Reflex | 4–0–0 | 4–0–0 | 0, 0 |
| Warrior against the outcome-trained Warrior | 2–0–2 | 2–0–2 | 0, 0 |
| Warrior against the armed Warrior | 3–0–1 | 3–0–1 | +.5, −.5 |

The first three used 3.4 and 4.6 m, the others 3.15 and 4.35 m. Mean life dealt went
from .632 to .691 and taken from .437 to .479. Mean longest stretch without contact fell
from 24.0 to 15.7 s, but falls rose from .54 to .75 a fight and life lost down from .004
to .019. On the last three matchups, where both decisions were timed, mean CPU per
decision went from 4.59 to 4.90 ms. The Warrior mirror allocation sample went from 969
to 816 KiB per body per step (ceiling 3,091). The previous fit had no pairing in 33% of
the last three matchups' observations, the new fit in 10% (mean by fight). This includes
opponents down, where the standing estimate is deliberately absent. In the first three
matchups the new fit was absent in 57%, mostly against fallen Skeletons.

The hub records were `5f90f3c4426e` and `f568dc1b3e68` for training, `52b2cfc99793` and
`1cb91c895931` for testing, `c5f931e7d845` for the fit and breakdown, `3a88b12b6016` for
the forks, and `b07086a6c558` and `0b7cc9ce543e` for play, reusing the first test record
for the original three pairings. The Rogue used Base with only pressure changed. The
original three baseline pairings recorded whole-step CPU cost only. Their decision times
cannot be compared separately.

Works:
- **A foe's pressure measured in bouts prices what bouts give; the rate from its strikes did not.**
  The rate priced a second in reach 17 to 20 times its loss, the bouts 0.89 to 1.10, and the mirror
  went from 20 to 12 % silent (`179fa76b9`). *Shown.*
- **A pressure measured in bouts holds the blow coming, so a blow priced beside it counts twice.**
  With it alone (`ExchangePredictor.danger`) Options read 0.7 to 0.9 of what they get. *Shown.*
- **The pressure is one model of both bodies, fitted on every matchup recorded** (`PressureModel`,
  `matchupsIn`). A new body needs bouts against its mirror and one other; rat on man reads 4 to 7
  times off from 6 s on. *Shown.*
- **Where the foe goes is read better from the state than from his velocity, and plays even.**
  0.061 m off 0.5 s on against 0.083; 0.500 installed (`assets/minds/foe-movement.json`). *Installed.*
- **Two foes cost a little less than the sum of each, and the Mind prices two men so** (0.79,
  `16d74daf4`). *Shown.* Skeletons it prices about 20 times over, likely by the strikes' rate
  (*suspected*).

Does not work, and why:
- **The foe's steps, measured or carried on, add nothing by themselves** (`46d7b4e09`,
  `c9b5e7b39`). Carried 0.5 s (`carry`) read 0.592 against 0.646, though on truer own-body models
  it repairs most of their loss (`1c7e0a2df`). *Shown.*
- **Where a body goes is read worse from its Options' models than from its velocity.** 0.204 m off
  from the Option it took against 0.083: it decides again every 0.1 s. *Shown; not built.*
- **How the game's Mind models its foe does not move its play.** No reply, the foe still, pressure
  by rate or a learned onset: 0.469 to 0.498 against itself (`42690292f`).
- **The Warrior prices the Skeleton as a foe that out-hits him and keeps off it while it stands.**
  No record read the Skeleton, so its strikes' rate priced it at 0.06 to 0.13 of a life a second
  within 2.4 m, where men's bouts measured 0.03 to 0.06 in 3 s; read as the nearest body since
  (`313c2d66c`), not yet by bouts. *Shown.*

Not yet tried:
- **Measuring the Skeleton's own bouts.**

### What Options bring, falls and the ground

Works:
- **Every Option dealing and taking what the record's did while it ran, each its own line, beats
  the game's Mind; either alone plays it even.** Trees from the state, never the kind (`optionLifeCorrection`,
  `assets/minds/option-life-correction.json`), read dealt where the price read none; both 0.581 (0.515 to 0.642),
  where one line for Options of one model had won 0.576 before it (`6565b9d93`). *Installed.*
- **A lying body's Options on trees of their own play no worse and price far truer.** A way up
  priced to take 0.0206 a second against 0.0013 taken; 0.577 and 0.611. *Installed.*
- **What an Option takes is priced right on the mean**, 0.0167 against 0.0148, though it reads
  little root to root (correlation 0.347). *Shown.*
- **Falls and their landings measured read the record far better than the clinch and play even.**
  Unstruck falls come from walking fast and the `run` gait; 0.496 and 0.486 (`fallRate`, `75a53e39e`).
  *Installed.*
- **Tries on the ground priced as the record's are truer and play even with the guesses.** Ways up,
  regains, the brace and the roll back forked (2.46 s where the guess said 5) leave no guess
  (`groundTryOutcome`, `56a63959b`, `f4ed97333`). Even again on two of the search's Minds, each 11 of 22 against
  the fighter without it (`160c77`, `893bb7`). *Installed.*
- **The measured models beat the Mind before them on `warrior`**: 0.604, margin 0.114, and 0.510
  on `warrior-drawn` (`e2519b3aa`). *Read.*

Does not work, and why:
- **A far walk's taken is priced low**: 0.030 on its first step against 0.049 to 0.059 in the
  forks' 3 s. *Shown.*
- **A second punch raises a walk's worth through the search's later steps, not in 3 s of fight.**
  1.96 against 1.76 priced, +0.0017 ± 0.0058 forked (`4b3cc5878`). *Shown.*
- **The cover cannot be told from the hold where the blows coming are small** (± 0.0053), so
  `STOPS` stays by hand; it is chosen 5 times in 45,000. *Shown.*
- **With the strikes priced by their own outcomes, the correction is not needed, but then he must be told what rising is for.**
  Without it he wins the same (57.8% each, ±9.3; `b901d6`) and no longer guards out of reach, which it had priced at 1.1%
  of a life a second for .04. He also lay braced: 58% of his spells down ended on his feet for some 90. A tail that walks on to
  a strike only while the body is down (`tail: "risen"`, `b50392f08`) has him up in 85%, wins level (-1.7 ±4.5); walking on
  while he stands too lost 17.8 ±11.0. *Shown.*
- **Foe movement, fall rate and ground tries can all go at once, 13 KB, with no loss shown** (`8982b3` on `406ee9`): -1.7 ±9.8 in a hundred,
  rated 1346 each. The search-order prior cannot go with them: without all four he kicked 38 times for 134 (-9.4 ±9.9). *Shown.*
- **A second down priced by the foe's pressure plays level with one priced by posture** (`downCost: "pressure"`,
  `aa7add154`): -1.7 ±8.1. So one price does for a body up and down. *Shown.*
- **A flatten kept off offer where the body already lies there does not beat it on offer**: 0.483
  (`df9f674d6`). *Shown even.*

Not yet tried:
- **Forking the cover at states with a blow worth covering.**
- **Trees reading what an Option brings itself, by what the Option is.** Fitted on the life a
  second, one fit a body pooled over every Option and foe, reading the Option's own numbers
  (seconds, its price, where it ends) and its kind's place in the asset's `kinds`, its name only
  where it reads clearly better held out (`reads: "the life"`, `OptionLifeCorrectionFit.kinds`).
  No authored baseline beneath them: the price reads what an Option takes (correlation 0.77) but
  not what it deals (-0.01), so it is one feature among the rest; an Option the record never saw
  is read as those like it, an unseen kind at -1 (`optionPlaces`). Not yet rated.

### Walks

Works:
- **A walk timed as the record's walks arrived beats its gait's braking rule.** Held out within
  0.28 s against the mean's 0.52; won 0.614 (`walkArrivalTime`, `assets/minds/walk-arrival-time.json`); forks
  beyond the record's span leave no walk timed by hand. *Installed.*
- **Walk times are read only where both bodies stand, as they were measured** (`67f110d23`).
  Elsewhere by gait: re-picks fell from 16 a fork to 9. *Shown.*

Does not work, and why:
- **A walk to a strike can keep winning after navigation refuses its destination.** The Mind
  prices the walk to the spot or along the way beside the target (`walkTerms`). Only when asked
  to go does navigation check that place against the room and the other fallen bodies. In the
  hub's Rootbound runs (`8dcdb4a8a`, Node, rapier-coordinate, 120 Hz) each Warrior killed one of
  three in 180 s. Against a standing target on seeds 858824858 and 177013, every second from
  104 and 54 s respectively the chosen attack spot lay inside the dead skeleton's clearance. A fresh
  route reached it with the room alone and failed with fallen bodies included. On seed 13 the
  target lay down. From 59 to 180 s, 106 of 122 samples had an unreachable kick approach, 103
  overlapping the dead skeleton's clearance. No strike began in any of these intervals. A lone
  skeleton died to a kick on the ground, though a missed kick and a fall contributed to 23.49 s
  without damage. Of 351.54 s across the three final gaps, 309.41 s reported an unreachable
  walk (`5726a5332`). On 858824858 and 177013 the walking margin overlapped the fallen
  body's box at the start but cleared its individual limb bounds. With collisions intact,
  steering toward the refused spot reached a usable kick on 13 and 177013 before reaching
  the spot. On 177013 steering around also reached a kick and avoided the fall on the direct
  line. Neither way reached a strike in six seconds on 858824858 (`4863a857a`). *Shown.*
- **Asking for the same range around the foe after a failed approach helps some clears
  but leaves stalls.** The walk Option's `blocked: "range"` (`9bc5fcc05`) uses the selected
  navigator to find another angle. With the same tuned Warrior against three unarmed 2 HP
  skeletons, the stock and alternate walk cleared 0 and 1 of 3 diagnosis runs, 0 and 2 of
  3 reserved, 2 and 4 of 6 additional. Gaps over ten seconds fell from 42 to 35, yet the
  only clear without one was stock on 491053. Its longest gap rose from 9.27 to 70.16 s.
  Both won all three single-foe controls, each with stalls in two. The eight matched Arena
  results were unchanged. The walk still prices the original place. *Selectable, off by default.*
- **Truer own-body models do not make the Mind play better.** 0.434, since each old error stood in
  for the foe walking in, which a line's states leave out; with `carry` and braking walks about 0.50,
  kept as correct (`30fc95f23`, `1c7e0a2df`). *Shown.*
- **Between punches the body stands outside the punch's window, and braking is not why.** The window
  is 0.20 m deep and its target moves 1 m/s; braking only as the gait stops lost, 0.433. *Shown.*
- **A punch's window judged at a steady point lost, the point not the one struck** (`Aimed.steady`,
  0.307): the walk's speed holds it.
- **A walk's gait chosen inside its line does not beat the gait searched as a branch.** At a glance
  0.437, as the prior's likeliest 0.498; both removed. *Shown.*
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
- **A walk's time fitted on the walks that arrived is four times too short**, .33 s priced at 0.8 to 1 m for 1.6 s to his
  next strike, as those let go for another choice are left out. On the tail it decides nothing: 52.8% with it for 51.1 on the
  gait's rule, which is twice too long, and refitted to the first strike on offer 55.6% for 57.8 (-2.2 ±9.5). Under the state
  value's leaf it does decide ([below](#the-leaf-and-the-state-value)). *Shown.*
- **A walk that arrives at speed loses, twice.** `arrive: "moving"` cut the wait with no punch on offer from 12.8 s a bout to
  6.9 and won 25 fewer in a hundred: he runs on past the punch's place and backs off. With a nearer window since, -21 ±12 over 95
  bouts. Removed (`8bb849bfb`, `5a07eaa91`). *Repeated.*
- **The run beside the walk ends bouts sooner, wins no more and falls more.** On `af70f9` (`b46053`): 90.7% of 300 bouts for 92.0
  (-1.3 ±4.6), 5.0 ±2.1 s shorter, falls .43 for .26 (+.18 ±.10), 87 of the 130 in a run to a kick. It stays pickable. *Shown.*
- **A walk by one navigator does not beat a walk by either.**
  Both are priced alike, 34% of all he weighs, and without the second he plays level: 51.1% for 52.8 (-1.7 ±10.5,
  `c2781a`). *Shown.*
- **The square walk added beside the walk loses beside the thrown balance.** Rated 1330 for 1446 (`37c2f1` on
  `210a6c`, 6 of their 22 bouts), 1295 for 1429 (`5beb24` on `760dc4`, 7 of 22) and 1421 for 1451 (`c8b629` on
  `faee2a`, 10 of 22), a play each. It takes over most of the walking, and `5beb24` falls .13 times a bout for .36, so
  falls are not why. Beside `balance/push` it ends bouts sooner and is not shown to win more (`4b428d` on `9d6765`, 300 shared
  starts): 30.7 s for 39.6 (-8.9 ±2.3), 8.6 ±2.6 fewer punches, wins 87.7% for 89.3 (-1.7 ±5.2), falls .42 for .51
  (-.09 ±.11). *Repeated.*

Not yet tried:
- **A second round of the truer models**, fitted from a Mind level with the game's.

### The leaf and the state value

Works:
- **The state value read by blows, its postures apart, reads truer and fights no worse; it is the
  game's.** R² at 20 s 0.322 against 0.207; 0.500 against 0.484 (`df9f674d6`). *Shown.*
- **Refitted on `option-tuned`'s own play it read him truer and fought better**: 0.606 against
  0.566 (`91054ef50`). *Counted.*
- **The fitted leaf weighed by when the value says the life comes beats it weighed evenly**
  (`state-value-by-when`): 0.575. *Shown.*
- **Read from the two bodies alone (4 KB) and beside refit walk times, it keeps the tail's wins for a
  fifth less compute.** 93.0% of 300 shared bouts for 92.0 (+1.0 ±4.2), at 2.89 times the no-op's
  compute (2.69 to 3.10) for 3.69 (3.44 to 3.96), rated 1368 (1283 to 1380) for 1430 (1346 to 1436) (`210a6c` for `af70f9`, `d88744954`). They differ in
  data (`23c86232` for `9e0f7a42`) and measured walk times too; the leaf alone is `82db53` beside `760dc4`, below. On walk
  times said too long the same leaf won 6.7% for the tail's 57.8: it charges a line for each second,
  which the tail hid. *Shown.*

Does not work, and why:
- **A reading truer held out is not by that a better guide to choosing.** Refitted on the newest
  play the value scored 0.646 against 0.750 (`b6899c153`); a leaf learns from the play of the Mind
  whose rows it fits. *Shown.*
- **A state's value fitted to what followed reads who is ahead, not which leaf is better.** Across
  one search's leaves it spreads 0.026 to 0.038 against the tail's 0.461; hand-chosen terms do no
  better. *Shown* (the plan of 2026-11-19, step 8).
- **It falls twice as often under the state value as under the tail, and taking the step back away
  does not mend it.** .51 falls a bout for .26 (+.26 ±.10) over 300 shared starts, bouts 9.0 ±2.2 s longer, and 1.3 kicks at a
  standing foe for .01. Falls and get-ups priced from measurement leave .50; without the step back, where 73 of the 154 falls came,
  they move to the walk to a kick (.59). *Repeated.*
- **Weighed by when it says the life comes, he falls as often, elsewhere.** `faee2a` on `210a6c`, with the foe carried on for .25 s for .5:
  .50 falls a bout for .51 (-.02 ±.12), .09 for .24 in the step back and .22 for .08 on the walk to a kick, wins -3.3 ±4.4.
  With that leaf alone changed for the tail (`82db53` on `760dc4`) he falls .24 times for .41 (-.16 ±.09), nearly all of it falls after a touch (.11 for
  .25), his bouts are 4.1 ±2.2 s shorter and wins lean the same way (+4.3 ±4.7). *Shown.*
- **The tree's ranking of a search's root lines is not information about what follows**: slope
  0.0000 ± 0.0026. *Shown* (the plan of 2026-11-19, step 8).
- **A line's end is worth what neither a tail nor a measured leaf gives.** The tail's two errors
  cancel, and mending either stood the mirror off (`df6bd5180`); a leaf from bouts is flat past 3 s
  (`e4225d62a`). *Shown.*
- **An Option run again wherever its model still offers it, not only where a try ends within .04 m of where it began**
  (`reruns: offered`, `01af28a60`): 37.2 % of 180 bouts against 57.8 (-20.6 ±10.2). The .04 m had let the tail repeat one punch
  and not the other; without it the tail counts on 20 s of any strike, and the fighter kicks, steps back and lies braced
  more, and punches 34 times a minute for 60. *Counted.*
- **The leaf judges a position well; where each Option is said to end is what is wrong.** On forks of 20 states the state value
  read at the true ends puts 47 of 54 pairs in order, at the said ends 15, and 31 with only the seconds true. *Counted.*
- **Authored line ends (three numbers, the next exchange) play even at best and quiet the
  mirror** (`cdbe93aba`, `008eb67d9`). Removed. *Shown.*
- **A leaf of each Option's own tries, none leaving, decides three times faster and fights less.**
  Knockouts within 60 s 85.6 % against 93.1 %: the tail's strength is partly in its held leaf.
  *Shown.*

### The search

Works:
- **A state worth the mean of its lines, its leaf fitted, a blow now worth more, beats a state
  worth its best line on the tail.** 0.646 over 576 bouts; the empty-handed man's since
  `e5eacbb22`. Off him it knocked out none; the rat's best line at aggression 5 takes 0.395 of the
  Warrior's life by 60 s. *Shown.*
- **A prior that reads no Option's kind ranks what the selection takes far better than the price**
  (`SearchOrderPriorFit`, `assets/minds/search-order-prior.json`): 1.803 nats against 2.509. *Shown.*
- **PUCT guided by that prior beats the game's Mind and plays as well on 10 runs as on 50.** 0.619,
  margin 0.115; at 10 runs with 10 Options or more on offer the search is a one-step read.
  *Installed.*
- **A warm start that keeps only what its search found past each first step wins**: 0.565, every
  body's 0.552 (`keeps`, `liftOf`); the whole worth kept lost 0.446. *Shown.*
- **A chooser that keeps a running walk's target its second beats keeping none, and no measured
  charge has replaced it.** None 0.397, a measured charge 0.259; charging none is installed on the
  owner's word, the prior winning its loss back. *Installed.*
- **The tree already takes the best its Options offer at every state the data resolves**:
  -0.001 ± 0.005. *Shown* (the plan of 2026-11-19, step 10).
- **A line priced against the foe's replies is as strong and quicker to a knockout**: 0.513, 88.4 %
  against 81.0 %; removed on the owner's word. *Shown.*

Does not work, and why:
- **A perfect choice at each state would bring almost nothing.** 80 states of `406ee9`, every Option forked 16 or 32 times: the best chosen on half
  the forks and read on the other half brings +.4 ±1.0% of a life over 3 s and +.6 ±1.5 over 6 beyond the Mind left free. More wins come from
  what the Options do, as the punch's window and timing did. *Shown.*
- **Unguided, runs buy no strength between 50 and 300**: 0.473 and 0.507. *Shown.*
- **The `valued` chooser as it stands is weaker and dearer than the tree.** It searches every line two Options deep and
  prices it over the horizon, with no leaf and no prior: 1347 at 7.7 times the no-op's compute for 1408 at 3.1, 8 of
  their 22 bouts (`59067b` for `9d6765`, whose tree has the state value's leaf); on an earlier fighter 1054 at 10.9.
  Leaf and search changed together, so it does not say which of the two loses. *Shown.*
- **Nor do more runs or more decisions buy any under the state value's leaf.** 15 runs for 10 rated 1459 for 1466
  on a second play (`2d3cc8` on `210a6c`); 30 decisions a second for 20 rated 1519 for 1512 (`5dea5f`)
  and 1431 for 1421 (`04258d` on `760dc4`, 13 of their 22 bouts), a play each. *Shown.*
- **More runs under the mean drift a state's worth toward an even pick**: 0.368 at 100 against 50.
  *Shown.*
- **Priors from each Option's one step or from where runs went do not make the search
  stronger**: 0.515 and 0.496; both removed. *Shown.*
- **Playing each Option forward does not pick a better one at a cost that can be afforded**:
  +0.014 ± 0.019 at 2 s; 130 to 330 playouts each would be needed (`fdc8705eb`).
- **Pricing a step by all its ends at its first run, or holding an open Option until the Mind
  decides again, loses**: 0.451 and 0.353. On the compact fighters every end priced at the first run (`first: "every"`,
  `e4e43c03c`) is level, +2.2 ±8.3 in a hundred. *Shown.*

Not yet tried:
- **The leaf's optimism read directly**, by depth; **a cost that measures what the keep buys**.

### Timings and cost

Works:
- **The settings every body shares beat the Warrior's old default 0.653 for a third more
  thinking.** 20 Hz and a search every 0.1 s (`option-standard`, `f3743dea2`), 242 ms a simulated
  second against 179; the rat neither gains nor loses by the timings (`a364f4c7c`). *Counted.*
- **The search period is the strongest timing.** Every 0.05 s won 0.807 for 40 % more thinking,
  0.1 s 0.642, 0.25 s 0.389, each against 0.2 s (`0e79d9e37`, `09c2b151d`). *Counted.*
- **20 Hz plays 60 Hz even for about a sixth less thinking.** 0.472 to 0.507, the period on time
  or not (`9d1de3287`, `0a5b7fdd7`). *Counted.*
- **Seeing sooner is worth a little, about as much for each 50 ms.** Reaction 0.1 s won 0.545,
  0.05 s 0.583 (`c8c400ed4`, `dc6b412d5`); 0.1 s with 20 Hz every 0.15 s 0.615 for the same thinking
  (`d90569a87`). *Counted.*
- **The game's Mind beats itself before its rebuild by measurement, at a cost.** 0.851 against
  `option-premeasured`, 15 to 18 % dearer a simulated second (`5959a6019`); at that Mind's timings
  still 0.684 (`5573cfeba`). *Read.*

Does not work, and why:
- **Deciding again as a stroke ends takes the wait and loses.** The next punch began 3.3 steps after a
  release for 5.6; over 300 shared bouts falls .59 for .45 (+.14 ±.12), wins 84.7% for 90.0
  (-5.3 ±5.5). Removed (`4d82b0b6c`). *Shown.*
- **10 Hz loses**: 0.344 against 60 Hz, 0.378 with the period on time. Why is not read. *Shown.*
- **The measured Mind thinks by walking trees, so reading a state once for all its Options saves
  nothing.** Each Option at each state walks 300 trees for dealt and 300 for taken; smaller trees
  read every kind less true (`a2151597c`, `ae9dfe934`). *Shown.*
- **No cache of the search saves time worth reading.** An Option's model asked once a state moved
  no step's time, and only 8.5 to 20.6 % of the last tree's runs lie where the new tree goes. *Shown.*
- **At 100 runs the tree costs about twice the step budget**, its leaf 97 % of the search
  (`7f562d22`); in a page `option-tuned`'s step's 99th percentile is 36 ms. *Shown.*

### Learned choosers

Does not work, and why:
- **A whole-fight learned policy (PPO, NEAT, evolution, cloning) never passed a bar against a
  designed mind**; learning won only on single skills, on the earlier golem physics, untested on
  Rapier (`58afe766`, `c83e592d`). *Repeated.*
- **The learned chooser with balance's walks made the hub frontier only by being cheaper.** 1.62× no-op
  compute and rating 909 against the stock learner's 1.77× and 984, 6–7–9 against it; with authored
  Walk and run 967 at 1.91×, off the frontier (`844cde0e6`, the fight and compute record, `hub/log.jsonl` at `e9e102671`, the hub's record before it left Git).
- **Taught the tree's prices on its own stalled approaches, the learner finds legal strikes but
  wins by drain.** It went from 0 legal strike decisions to 69, chose none, and lost 9–13 to the
  frozen learner at 3.02× no-op compute (`e5d89360b`). Pickable in the Mind editor; [matched replays, held-out fights and timings](plans/2026-12-02-learned-chooser.md#learning-from-the-warriors-stalled-approaches).
- **Option values learned directly from the tuned tree show no advantage over their teacher.** 4 of
  6 and 4 of 8 held-out fights, an outcome update 2 of 6 and 3 of 8 (`e9d705153`; [the learned chooser plan](plans/2026-12-02-learned-chooser.md#pilot-measurements)).

### The frontier of the empty-handed man

A fighter is a configuration: a body, its loadout, its skills and its Mind's settings. The frontier is the fighters no other is both
stronger than (rating) and cheaper than (compute, times the no-op Mind's), on the game as it stands. The hub lists it
(`GET /frontier`) and the game offers it. As listed on 2026-12-23, after a search of 31 one-part changes from `210a6c`, 300 shared
starts for the best and three more rounds of their compute:

| Fighter | Rating | Compute | What it is |
| --- | --- | --- | --- |
| `ce2d73`, `22bfd3` | 497, 501 | 1.02 | the no-op Mind |
| `dfbb15` | 623 | 1.36 | the reflex Mind |
| `d6c5cc` | 838 | 1.48 | the learned chooser, which searches nothing |
| `b9fffc`, `b05c52`, `af9740`, `8982b3` | 1036 to 1087 | 2.23 to 2.77 | the tree on the tail, before the punch waited for the foe (`from: "meeting"`) |
| `b6672d`, `9ef3ed`, `6e95aa` | 1360 to 1382 | 2.84 to 2.99 | the tree on the state value's leaf |
| `210a6c`, not listed | about 1360 | 2.89 | the same, a part or more from each of the three |
| `c8b629`, `b0566f`, `893bb7`, `9d6765` | 1347 to 1391 | 2.78 to 3.06 | the tree on the state value weighed by when |
| `8b3708`, `160c77` | 1401, 1404 | 3.09, 3.29 | the same leaf by when; the first has no prior, the second a turning walk and measured ground tries |
| `af70f9` | 1421 | 3.69 | the tree on the tail, on data `9e0f7a42`, its walk times not measured |
| `eca297` | 1429 | 3.77 | `af70f9` on the newer data `23c86232`, with walk times measured |

Two are named, on the rows above and the shared starts:

- **The cheap one is `210a6c`**: the state value's leaf, 93.0% won, .51 falls a bout. The list goes by the middle figures alone, so it
  shows seven others about his price and not him; none is told apart from him in rating or compute. Of those seven `9ef3ed` and `9d6765` played the shared
  starts, and won 88.3% and 89.3% with the same falls.
- **The steady one is `af70f9`**: the tail, 92.0% won and .26 falls a bout, at 1.22 times the cheap one's compute (.86 to 1.73 on the three rounds
  alone; apart by the hub's intervals over every reading). `82db53` is level with him on wins, falls and compute and has two skills more. `eca297` is level in
  rating and compute and did not play the shared starts.

What was read:

- **No gain is shown for any fighter the search found on a table leaf.** Over 300 shared starts against ten opponents, less `210a6c` (93.0% won,
  .51 falls a bout): `9ef3ed` (the foe carried on .25 s for .5) wins -4.7 ±4.6, falls +.01 ±.10; `faee2a` (and the leaf by when) -3.3 ±4.4, -.02 ±.12;
  `760dc4` -4.7 ±4.6, -.11 ±.11; `9d6765` -3.7 ±4.5, .00 ±.12; `4b428d` -5.3 ±4.9, -.09 ±.12. All five share his 300 bouts, and at 88 to 93% won
  this set reads falls well and strength poorly. The ratings, which read strength, lean the other way on the carry: `9ef3ed` 1385 (1298 to 1403) for
  `210a6c` 1368 (1283 to 1380), fitted over every body. Those intervals overlap, so the two readings lean apart and the carry is unproven. *Shown.*
- **The search's other changes are level or worse in the ratings.** Level: the roll beside the ways up,
  begun twice in 110 bouts; the rest beside the guard, never begun in 132; Rock up beside Knee spring; more runs or decisions; ground tries
  measured. Worse: the strikes' outcomes left out, the square walk beside the thrown balance, the `valued` chooser. *Shown.*
- **`balance/push` is no gain on `balance/thrown` in the ratings**: it rated 1545 for 1550 (`fefdf2` on `210a6c`), 1425 for 1430 (`297a35` on
  `82db53`) and 1410 for 1467 (`11f0e0` on `9ef3ed`), a play each. *Counted.*
- **The tail's gain in rating is not repeated**: 1457 for 1437 on `760dc4` over two plays (`82db53`), 1359 for 1407 on `9d6765` over one (`46c872`, who
  holds `balance/push` and no turning walk). Why is not known. *Counted.*
- **The tail's reach `arrived` is the cheap tail**: over 125 tries of the one-change search it cut the tail's compute by a third and added 28 ±14 points,
  and `b05c52` plays by it. *Counted.*
- **The leaf decides how he falls.** See the state value's leaf above: on the tail he falls about half as often as on a table leaf, with the wins level.
- **The brace shortens a spell down**: without it 3.2 ±2.6 s a bout longer over 44 bouts, wins level (`b0566f`). *Counted.*
- **No prior guiding the runs** (`8b3708`): he costs what `faee2a` costs with it (1.00 times, .85 to 1.19, over three rounds) and wins as much (76 of 154 against strong
  opponents for 75). *Counted.*
- **No leader ever takes the lowered stance** (0 in 172 to 242 bouts each); without it both named fighters play level.
  `210a6c` won 63 of 132 for 59 with it (`a823f3`, 1383 for 1368), `af70f9` 68 for 74 (`3fd90d`, 1412 for 1430), against the same six; no saving shows. *Counted.*
- **One reading of compute misleads.** `9d6765` read 2.52 and 2.67, then 3.22, 3.31 and 3.26; `79d482`, who plays as he does bout for bout, 2.61 and
  2.63, then 3.28, 3.21 and 3.32, which took him off the list; `210a6c` 2.84, 2.83 and 3.29 in the three rounds. Two
  fighters read three times each are told apart past about 10%, so the list's small steps between neighbours are not differences. *Repeated.*

### Measuring a Mind

Works:
- **A fork's label is sure for an Option's seconds and where it leaves the body, not for the life
  it takes.** Its noise against the Options' spread reads 0.08 for seconds, 0.59 for life taken;
  forks showed that Mind's models wrong (a punch modelled 1.1 s ran 0.27 s), since mended. *Shown.*
- **A skill added at a bank is forked cold, so its walks arrive 0.3 to 1.1 s late and its strike is
  seldom on offer.** A skill is forked from a matchup whose fighter holds it. *Shown.*

Does not work, and why:
- **A mind cannot fight better than its skills deliver**: with blows that do not land or wound, no
  chooser, reward or league fixes the fight (`747e9f47`). *Repeated.*
- **A rating a health lead at the time cap can win measures not falling and static blocking, not
  fighting** (`57874d73`). Fight quality reads wounds dealt. *Repeated.*
- **Mirror and self-play pools rank a mind by its own shape**: first in mirrors, 13th of 14 on the
  game's pairs (`87b74cb6`). *Repeated.*
- **A bar read on bouts won needs its spread**: 79 to 65 was 0.549 (0.472 to 0.632) (`fc29f4f3d`).
- **Two fighters' bouts from one start end alike hardly more than by chance** (their wins correlate .09), so 180 shared
  bouts tell a gain of ten in a hundred and no less. A predictor is judged first on tries it was not fitted to, net life beside life dealt and
  taken, then by forks where it changes the choice, and by bouts only against harm. *Shown.*
- **A punch's price is near all a fighter can see of it.** Held out, trees of any size explain 4 to 5% of what one nets; the
  foe's true pose, not the one sensed .15 s late, 7 to 9%. So a strike's outcome gets no more inputs. *Shown.*
- **An early lead shrinks**: +10.6 points of wins at 47 shared bouts was +2.0 ±4.5 at 300. A change
  is read on two plays, and on the starts only the second has. *Shown.*
- **A step of 35 points from one play of 132 bouts is not news.** `b6672d`, `210a6c` with a roll he
  begins twice in 110 bouts, rated 1556 for his 1521 on it, then 1523; `15b208`, `faee2a` with a
  rock-up begun 14 times in 110, 1492 for 1447, then 1460 for 1449. An added skill is called a gain
  once the rows show it run. *Repeated.*
- **A process's first turn reads its compute high**, 3.2 for the 2.8 its later turns settle at: it is
  left out (`warmTurns`, `102136cc0`). *Repeated.*
- **A bar's two halves are one command's protocols**: the back step's bar 1, read met on another
  set-up's defender, was never met; its baseline is `mind-held-standing`. *Shown.*
- **A drill's own orders may make its figure**: 71 of the back step drill's 127 punches taken landed
  while its Commander held the order on. *Shown.*
- **Two sides deciding a fifth of a period apart lean a mirror to one**: the right won 0.542 (z
  7.2); since `3bdd5b168` periods start together (0.479). Why is not known. *Shown.*

Not yet tried:
- **What the chosen moments hold that a start does not** (the foe's action and its progress, the
  seconds since the body's own last action and decision), and the search spread over steps with its
  branch kept. A measurement goes stale and is refreshed from time to time (the owner, 2026-11-25).
- **Named for the testbed and not built.** The owner (2026-11-17): "what i want is a general ai
  testbed, that we can experiment on without being locked in to one way of doing things (unless
  we have a good reason to believe that one way is optimal or dominant)". These were named for
  it; none is built and none is ordered, and which of them is needed is the owner's to say.
  - *A chooser that keeps its work.* The owner: "right now it does 100 per step, and discards
    everything every step. what if we wanted it to be incrementally performing some number of
    search iterations per step, and then not throwing away the work each time." Beside the two
    not yet read above: a table of each rounded situation's worths, kept across decisions and
    bouts (a rounding too coarse joins unlike situations), and the budget handed in as time as
    well as runs. Each is read against the tree at the same budget, by a step's worst
    milliseconds and not its mean.
  - *An outcome model*: a forest; the world itself played forward off the game's clock, the
    truth each other kind is read against.
  - *A line's end*: a line played out by a cheap policy (the owner: "i'm not sure how the
    policy play-out would scale"); an authored evaluation over the state (each side's life,
    range by each one's reach, who is how far into what, who is down, the body's facing,
    whether a strike is on offer), its weights fitted by bouts won and held out. The owner
    (2026-11-18): "my suspition is that the pricing problems can be fixed with a proper
    Stockfish-style authored features + weights design. it's on if we don't have one universal
    best value function, we can have player agency (choosing the Mind config) if it turns otu
    that the fighting performance hasa rock-paper-scissors dynamic (i.e. if there is no single
    dominant strategy)." So a kind that does not beat the game's Mind is not for that alone
    dropped: several with none dominant is an outcome, each a Mind config a player chooses.
  - *The others' model*: the Mind's own choosing in the foe's place, for a foe of any body (it
    was built for a foe of the same body as the reply search, since removed; a foe moved by
    his Options weighted by the prior would be placed worse than `carry` places him, above);
    a body deciding by the search-order prior alone.
  - *One log*: a drill's trial writing the row a bout's decision writes (the fight record's),
    one builder of the strikes' and the sways' tables from those rows, and drawn against
    chosen as a weight on rows.
  - *Readings*: the scorecard and the match by body and by what it holds, on a set of bodies
    and the club crossed that does not exist; several units beyond two men on one (two on two,
    three on one, each body), where the Skeletons priced at about 20 times what they deal are
    likely priced by the rate; a model's table built from half the bouts and read on the rest.
  - *Strikes*: the punch's table measured again counting dealt as its reader does
    (`StrikeReading.dealt`), tried once on `sparring-stances` and not kept (priced right, the
    punch stood off and was walked into, the over-priced punch paying for a stay's unpriced
    cost); a strike's exit split into the body's own change and the foe's, as the back step's
    is (`sways: "own"`).
  - *Whether a long price is made of short ones*: the next 0.2 s by the foe's state, and the
    chance the foe begins a strike.
  - *The ground near as numbers* (room behind, slope, the nearest wall) was struck by the
    owner (2026-11-18): "i don't care about the ground stuff, what I am asking is to remove
    N^2 bottlenecks."
- **One model a skill across bodies in the game**, and a trial crossing a loadout with a skill
  measured without it.
