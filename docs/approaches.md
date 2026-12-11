# Approaches

What each approach to travel, standing up, weapon strikes, guarding and minds has done and has
not, and why. Each entry names the mechanism, what it could not do, the cause and the commits
that show it (`git show <commit>` reads the story). An entry changes only when new evidence
contradicts it, cited the same way. How a skill is made and judged is
[the skill recipe](recipes/skill.md); this holds what was found on the way.

Confidence: *repeated* (shown three or more times), *shown* (once or twice, plainly), *suspected*
(the cause inferred, not isolated).

## Travel

Works: **the clip cycle (`cycle-run`) under one learned actor, at running pace.** On flat feet it
held 4.64 m/s (`1e4dd787`); on toes the restored actor reaches 4 m/s from rest on the forward order
and holds 4.73 (`10097fac`). **The torque stance's walk** stands, catches shoves by capture-point
steps and walks to about 1.7 m/s straight (`af46f126`, `62c7a814`).

- **The clip cycle cannot start from a stand, travel below its slowest clip (2.75 m/s), turn on the
  spot or stop quickly.** It replays joint angles by phase with no balance-driven foot placement;
  below its slowest clip it is chaotic, a 3e-5 rad change of lean turning a stop into a fall.
  Slower clips (CMU 16_15, 16_21), a foot landing turned, a capture-point handover at the stop and
  searched braking met 2 of 8 starts and no short place, falling on 21 of 24 (`0c959c5a`); slow
  orders fell before (`70b08c6a`); a jog clip scored lower (`bf9cbbc0`); harder braking never
  stopped a 4 m/s run within 2 s (`4813e84b`, `840a8ac0`, `4582c7c2`). A stop from the run loses
  its time in three places: below the slowest clip the run holds near 2.5 m/s for about a second,
  each braking stance is followed by a flight that does not brake, and the stance's walk takes the
  body only at a landing under its own top pace (handed one above 2 m/s it falls) and then needs
  0.5 to 0.9 s to stand (`840a8ac0`). These phases need a
  controller that places feet by balance. Untested candidates, authored first: a capture-point
  stepper built to accelerate to the cycle's pace; then, once it passes half its drill alone, a
  learned actor trained over it on starts from rest with the swing foot's landing in its action.
  The man's run alone, its actor off, holds -0.17 m/s at its slowest rolling second on the travel
  drill against 1.10 with its actor, and loses 13.4 s against the orders against 6.8 (685 and 692
  cases, at `9b780db09`): the cycle and its handovers do not carry the body forward. *Repeated.*
- **An authored run with no actor closed the opening sooner than the trained one.** The man's
  `walk-run/authored` (`9b12a9c87`, `c51bf5999`), the run's cycle with three of its actor's mean
  corrections as settings and a wider landing, runs at 2.6 m/s with flight and passes none of its
  travel cell's 32 trials (4 m/s not reached). Held by the Warrior in the mirror (216 bouts each,
  at `7d7c00c2f`): first within reach at 3.10 s against 4.00, first strike 3.55 s against 4.52,
  knockouts within 60 s alike (0.870, 0.875), falls from a run gait 36 against 19; against him
  with the trained run, 0.462 (0.402 to 0.523) over 132 units. Read toward 4 m/s, every change
  that sped it up threw it down: the swinging sole crossing behind the bearing leg, then a
  sideways sway each landing turns back a little faster; its actor's mean by phase carried the
  pace (10 of 32 reached it) and fell in 20, its balance being its answer to the legs' own state.
- **A run lost to a body change was restored by retraining its actor, not by searching the
  cycle's settings.** Three sessions searched the settings
  after toes moved the ankle stop from 0.36 to 0.8 rad, the stop the flat-foot settings leaned on
  (`13c30286`, `d0b0b724`, `9c26d2f1`, `f1da4e97`); the one-actor retrain restored 4.73 m/s
  (`7db04797`, `10097fac`). A retrain is tried only once the authored run, its actor off, is
  shown working on its cell and in a look (the skill recipe's training gate); the retrain at
  `979a07ec7` skipped that and every checkpoint lost to the actor it started from. *Repeated.*
- **The torque stance holds a constant-height pendulum: no vault, no push-off**; its ankle does 4 to
  7 % of the positive work against a person's 54 % (`c364198c`). It cannot become a run by tuning:
  17 stride settings each moved it about 0.03 m/s (`5d764177`); push-off was tried three times
  (`3feca57b`, `a097ddb8`, `feedaf18`). Its turns hold a routed walk near 0.7 m/s (`b61f11d6`).
  *Repeated.*
- **SIMBICON and spring-mass hop runs did not fly on these bodies**: every push-off structure fell
  within a second, the ankle stop bounding lift (`8dc29686`, `02530940`). Shown on flat feet;
  unread on toes. *Shown.*
- **Timing a gait faster than its controller places feet falls** (Haste: `f1014a27`, `65e674be`,
  `b21d6687`). *Repeated.*
- **The stance's walk takes about a second from a stand before the body travels**: half a second
  with both feet down while the weight goes 10 cm onto one foot (the shift waits for the capture
  point over the bearing sole), a first step in place, the centre 0.00 m gone at 1.0 s ordered
  away, 0.06 m ordered forward, and 1.2 m/s only from 1.5 s. It cannot step out of a blow it has
  not foreseen by a second. Given 1 m/s by no muscle of its own the body is caught at once and
  stands half a metre off in half a second; given 1.5 m/s it falls in 4 trials of 21
  (`fd8ec9d56`). *Shown.*
- **A walk braked for the edge of its reach stops outside it and steps again**: navigation asked
  the speed rule to stop at the place's distance less its reach. The braced walk stops about 5 cm
  out, and each braced step swings the centre 0.1 to 0.24 m across first, so a 0.3 m braced walk
  never came within 5 cm in 3 s. Braked for the place (`30fc95f23`) it arrives at 1.76 s; the run
  0.15 s sooner; staggered alike. The game's Mind braking so read 0.439 (0.392 to 0.490) against
  itself braking for the edge on draws 3 to 8 and 0.507 (0.451 to 0.563) on 9 to 14. A back step
  falls within 1.5 s about as often under either (5 of 51 against 4 of 53 over 6 mirrors). What
  else leant on the old braking is not known. *Shown.*
- **A gait is in the game only when the game chooses it**: an installed run went unchosen until the
  Braced walk's price and the lowering wrapper were fixed (`b61f11d6`). The Dungeon's and the
  Lab's gait choice shows it. *Shown.*
- **The stance's catch holds a shove while no skill holds the legs; a catch let take over a pose
  cost the game's kick its value**: shoves of 0.8 to 2.0 m/s given the Warrior's Mind standing
  still in its bouts felled 151 of 926 with nothing under way, 146 of 198 during the kick and 70
  of 114 during the stomp, since a skill's supported pose takes no step. A pose on both feet let
  go once its capture point ran away past them felled 84 of 270 during the kick, but the bouts'
  falls held (2.04 a minute against 2.03) and the Mind with it scored 0.472 (0.406 to 0.531)
  against itself without a kick, where it had scored 0.613; let go on one foot too, the kick's
  drive was let go and its leg pressed down (`4db78ac2f`). *Shown.*
- **A longer catch holds more shoves and spares none of the bouts' falls**: 78 % of the catch's
  landings are cut short of their aim, half at its longest step and half by the leg's reach from
  hips it plans 0.1 m lower than the stance holds them. Hips asked down while a catch runs changed
  nothing; the longest catch 1.4 of the leg, not 1.2, felled 25.9 % of shoves against 29.5 % and
  the bouts' falls held (2.08 a minute against 2.03). The bouts' falls after a blow follow light
  blows taken during the own kick, not shoves (`0dfed461f`). *Shown.*
- **Where standing feet go stays two rules**: the idle footing (the square carriage's, about the
  sole that stays, after a second still) and a carriage's footing about the centre at once. One
  rule for both moved the back step's evaluation from 1 fall in 24 to 3 to 9 (`855e15b25`,
  `c060d7472`). The idle footing does not cost balance: in 768 falls none began within 2 s of a
  placement. *Shown.*
- **The stance walk turns on the spot, where it is asked to face within a facing**: standing and
  asked to face a way within a facing (`LegsGoal.facing`, `Intent.facing`) its legs' heading is
  not within, each placement of either standing rule is made about a heading up to 1.6 rad round
  (`TURN_STEP`), within what the idle footing would step for, and the next made as its feet are
  set. The empty-handed man in the guard faces a quarter round in 1.7 s by three steps, half round
  in 4.3 s by six, the staggered carriage a quarter round in 3.0 s, none falling; at 1 rad a step a
  quarter round took 3.0 s, and settling between placements 1.3 s more. Before it the legs turned
  only walking, so a walk to a strike's window turned the wrong way chased the exact spot to turn
  (its nearness 0): the owner saw a Warrior beside a fallen foe step a long roundabout way and
  arrive as he rose. A walk now stands within its window's nearness and asks its window's facing
  there, by any gait that turns standing (`GaitPart.turnsStanding`). Turning wherever the facing
  asked was 0.2 rad off, as the idle footing reads a sole, the man stepped round in his guard and
  before a strike: in the punch's drill at a still target he landed 3 of 11 against 9, the trunk
  twisted by the punch read as facing wrong. So the turn is read from the legs' heading, and only
  an asker that names a facing has one. *Built.*
- **The pelvis's yaw at a walk is set at the touchdowns, and a quick swing is what turns it**:
  its-way's walk, stepping by its run's stride (each swing 0.2 s), turned its pelvis −51 to +37
  degrees off the face asked at 1 m/s and its chest −35 to +28, against a person's ±5 to 10; its
  soles met the ground before their swing's end, at up to 0.75 m/s down, again 0.02 s later, and
  the body's spin about the vertical jumped 1 to 2 kg m²/s at each. The trunk turned against the
  pelvis's yaw, or against the whole body's spin, only moved that spin between chest and pelvis;
  the pelvis's turn asked slower fell at 3 s. Swung in 0.3 s, the pelvis held within ±9 and the
  chest ±7 (`ee685f78`). The stance's own walks, at 0.2 s and 0.45 s, held it within ±20. *Shown.*
- **A carriage's lowering is held through a walk unless the stance walks upright or strides**: the
  staggered carriage lowers the stance 0.1 m, and on `stance/stance` the strides walked bent 46 to
  57 degrees at both knees, which a look read as a deep crouch and a shuffle. `stance/upright` raises
  the walk out of it (the centre 0.99 to 1.015 m against 0.91, the bearing knee −8 to +28 degrees);
  so does any walk while its steps are lengthened as a person's (`GaitTuning.stepLength`), its
  footwork crouched in the carriage: the strides' stance knee on their look's steady travel went
  from 54 to 34 degrees (a person's 5 to 30), none falling more. The strides lift each foot 0.1 m,
  clear as a person's. *Shown.*
- **A person's step lengthens only as far as the leg reaches it; past that it quickens**: the
  strides' long steps were held to `longest` of the leg (0.8 of thigh and shank, about 0.53 m from
  the bearing sole), so their fastest walk 22.5 degrees from ahead was 0.96 m/s, and at 1.39 the
  body, past that, went back to the quick steps after one long step, bent 44 to 47 degrees. Neither
  the reach reserve (no change) nor `longest` 0.85 (1.03 m/s, a 1.39 walk falling) mends it. A
  lengthened step no longer than the leg reaches, its time cut to fit (`reachSeconds`), held them
  at 1.39 for the whole walk at the quick steps' 1.23 m/s, the centre 0.92 to about 0.97 m, its
  cell better by 0.089 ± 0.041 over 32 trials, none falling more. *Shown.*
- **A slow walk's stride is a person's length, held through its surge**: swung 0.45 s at most,
  the strides at 0.5 m/s stepped 0.27 m and a look read small lifts in place under the hips; swung
  as long as a person's step at the pace (0.64 s, 0.36 m), their steadiness read over the step
  under way and held while the body goes no faster than the long steps walk, they kept them to
  each 0.5 m/s walk's end, stance knee 22 to 30 degrees, step time 0.71 s, landing 0.19 to 0.24 m
  ahead, none falling more (cell -0.057 ± 0.037). Held at a walk faster than the long steps take,
  a 1.39 m/s walk slowed, surged to 2.1 m/s and fell. *Shown.*
- **A walk's swinging arms hang, the guard yielding them whole**: swung at the shoulder alone,
  the strides' elbows held the guard's 74 degrees, and a look read the arms as locked in the guard;
  hanging (`ARMS_HANGING`) on the long steps, counter-swing 0.25 to 0.54, stance knee 31.9 to
  27.6 degrees pooled, none falling more (cell -0.038 ± 0.038). Hanging as the arms lowered hang,
  the trunk stopped each upper arm short and the hip swinging by pressed the forearm straight to
  its stop; held 0.2 rad further out, the elbow keeps its bend within 6 degrees (cell -0.036 ±
  0.039). Turning the pelvis into a diagonal walk's way did not
  lengthen the 1.39 m/s diagonals' steps (knees 46 to 54 against 40 to 49): their long steps top
  out about 1.24 m/s at the crouch's hip height whichever way the pelvis faces. Read at the height
  the long steps stand up to (`StanceGoal.lowered`), the gate held one 1.39 diagonal on them 47% of
  its walk (knee 37) and another 13% (knee 48), its fastest there still under 1.39; none fell more
  (cell -0.025 ± 0.036). *Shown.*
- **A walk's long steps vault over the bearing leg; their longest step caps them**: read with the
  hips level at the walk's height, a long step lengthened only by crouching, and crouched less (0.05
  m) the strides' long steps topped out at 0.58 m/s; read with the hips fallen to where the legs
  reach the soles straight (`GaitTuning.vaults`, as the plan already lets them fall), one 1.39 m/s
  diagonal held its long steps 45% of its walk against 13%, none falling more (cell +0.003 ±
  0.007). Their fastest stayed 1.23 m/s at the diagonals: each landing within `longest` (0.8 of the
  leg) of the bearing sole binds it, lifted 1.38 to 1.41, while their own step-length law asks 0.77
  m (0.87 of the leg) there. *Shown.*
- **A walk asked past its long steps is paced at their fastest, not handed back its crouch**: the
  strides asked 1.39 m/s, past their long steps' 1.23, fell back to quick crouched steps for most
  of their way (knees 41 to 52 degrees); paced at the long steps' fastest, read at the height they
  stand up to both where the pace is held and where the gate holds them, the 1.39 diagonals held
  them 52 to 62% of their way, knees 36 to 47, none falling more (cell -0.007 ± 0.042). The gate
  holding there with the pace read at the crouch's height felled one (cell -0.28 ± 0.26): the pace
  and the gate must read one fastest. Braking a stop on the long steps felled two, running on to
  3.5 m/s. Taken once the body travels rather than once it has come up to their pace, the long
  steps begin a step or two into each walk and hold 92 to 100% of it, stance knee 26.0 pooled and
  27 to 32 on the 1.39 diagonals, every shape met, none falling more (cell -0.038 ± 0.049); taken
  from a stand, the first step fell a long step's way before lifting, 0.6 s, and the walks kept
  their pace worse (cell -0.124 ± 0.058). *Shown.*
- **A slow stride a person's length, landing on its heel**: the strides' slow
  steps were cut at their longest swing with the gait's transfer, 0.35 m every 0.70 s at 0.5 m/s
  where a person's walk ratio (huber-2022) steps 0.42 m every 0.85, and a look read them as a
  shuffle. A slow step's time past its longest swing spent on both feet steps them 0.46 m every 0.80
  s, but the stance knee rose to 31.5 pooled (29 to 33 on the 0.5 walks), out of a person's 5 to 30:
  the walk crouches 2.5 to 5 cm to keep the steps within its reach, the landing leg's and the
  trailing leg's equally. Read to the sole's end toward the body, the foot a link at the ankle's stop
  (a heel strike and a push-off), the crouch fell to 0 to 0.5 cm and every strides shape was met,
  stance knee 28.1; but the stance makes neither: it lands a step ahead as flat as plantar flexion
  lets it, and rolls the trailing foot onto its front with the ankle at its dorsiflexion stop. The
  planner then allowed landings the leg reached only by yawing the pelvis: its-way's stopping step
  landed 0.82 m against 0.72, the pelvis yawed 0.47 rad, and its walks' facing gate failed 8 of 32
  against 3, its 5 passes to none. A catch read to its sole's end landed further than its flat foot
  takes, and two of the man's rising attempts failed. A step ahead that lands on its heel, its ankle
  no further plantar flexed than it stands, answers the knee with the planner's reach unchanged:
  every strides shape met, stance knee 29.7, none falling more (cell +0.030 ± 0.066); upright's
  counter-swing fell to 0.14, out, and its-way passed 6 of 32 against 5, two falling against none.
  Its foot is laid flat at the swing's constant: at the height's, it bore on its heel half a slow
  step and braked the walk, and a slow walk fell; a foot on its toes laid flat that fast failed the
  man's and woman's rises. Not kept: the planner reading where a heel landing holds the ankle (its-way
  0 of 32, five falling); a push-off at a person's 20 degrees (strides two falling, upright's lean
  and knee out). Not kept either: the hips vaulting over the bearing leg until the
  landing nears (nothing moved: the height is held by the walk's crouch, not the landing leg); a
  stride's steps along the walk's way within the hips' turn (the 0.5 walks' knees unmoved, the 1.39
  diagonals' to 50 degrees, cell -0.094 ± 0.073); no reach kept in reserve (every shape met, cell
  -0.103 ± 0.086, more walks running on past their stop). *Shown.*
- **A walk on a person's steps takes no crouch off its height**: the walk's crouch, which keeps the
  steps within the legs' reach, lowered the height's ceiling over the whole stride, where only the
  spread legs need it, and each leg's own reach already lowers it there. Traced on upright's walk on
  the strides' steps, its hip moved 1.3 cm over a stance against a person's 4 to 5, and the knee bent
  most, 28 degrees, as the foot passed under the hip (49 % of the stance), landing at 20: stance knee
  30.4, out. Walking upright or on a person's steps, the ceiling takes no crouch, the footwork's
  keeps it: strides' stance knee 29.7 to 26.7 and upright's 30.4 to 27.0, every shape met on both,
  neither cell moved (-0.030 ± 0.092, -0.0007 ± 0.060), its-way the same to the digit (6 of 32, two
  falling, 6.901). The hip then rose 2.0 cm, the knee 24.9 as the foot passed under, 14.5 landing:
  still short of a person's vault. What then caps the hip over the stance leg is the swinging leg's
  reach at its landing, held as the ceiling the whole swing: the stance leg alone reached 4 cm
  higher (traced with the ceiling's parts, the goal's never binding, the plan 0.7 cm under it). Not
  kept, each probed: that reach raised by how far the stance leg's arc carries the hip down by the
  landing (strides' stance knee 22.0 and upright's 24.9, the hip rising 2.7 cm and landing on a knee
  of 6; but a fall more on each, cell -0.36 ± 0.31 and -0.18 ± 0.21: the plan ran over its falling
  ceiling with both knees at their straight stop, the hip dropped 10 cm in a quarter second to a long
  step's landing and the walk ran on from 1.2 to 2.5 m/s); and that fall given only as far as the
  height's response comes back in the swing's time left (the knees back to 27, upright's 0.3 m/s walk
  standing 4 cm taller over its long swing and tipping forward from 0.03 to 1.44 m/s with no step
  landed). A height the ceiling gives and takes back is energy the plan's pendulum, of a constant
  height, does not count: a person's vault trades speed for height over the stance leg and back. *Shown.*
- **A slow walk on long steps runs away off a straight stance knee**: asked 0.3 m/s, upright's walk
  on the strides' steps (every-twin d0743d12) swings each long step about 0.6 s, and over it the
  stance knee goes to its straight stop under a hip standing 1.04 to 1.08 m. Main holds it narrowly
  (31 of 32 passing); three unrelated changes each tipped it the same way. The vault given back as far
  as the height's response comes back: the hip 4 cm taller, from 0.03 to 1.44 m/s with no step
  landed. The guard brought down by the stride's opening, the arms swinging only 9 to 14 degrees at
  that pace: from 4.26 s the right knee at -6 to -8 degrees, the hip down from 1.036 to 0.893 m in
  0.45 s as the body ran from 0.25 to 2.1 m/s, a swing landing short and down at 5.16 (upright
  -2.98 to -12.28; on the strides' own walk a stumble 3 s after its stop). And the vault's first form
  ran the same way on 23970097, at 1.2 to 2.5 m/s. Height the hip gives up over a straight stance leg
  is forward speed the plan's pendulum, of a constant height, does not count. *Suspected.*
- **A fighter's guard stands on a boxer's knee, not the staggered carriage's crouch**: both fresh
  lookers at the strides read the crouch as too deep. The staggered carriage's 0.1 m holds the man's
  knees at 52 to 57 degrees, where a striker's measured guard bends them 13 to 31 (a boxer's rear knee
  at the ready 16, Cheraghi et al. 2014; a karateka's start 13 to 22; a taekwondo kicker's 30 at the
  kick's onset); only a fencer's lunge and a side-on stance reach 40 to 55. The strides' own carriage
  stands on the boxer's 16 degrees, its lowering read on each body's legs over the stagger
  (`kneeLower`): 3.2 cm on the man. Upright 32 of 32 against 31 (the slow walk d0743d12 standing,
  cell +0.28 ± 0.23), strides 31 of 32 (+0.06 ± 0.13), every shape met on both; the arms brought down
  by the stride's opening on top of it fell more (upright 30, flight, lean and stance knee not met).
  The staggered carriage keeps its 0.1 m, the stance the Mind's gait stances were measured in.
  *Shown.*
- **A run's landing lead is set by its speed term, not by where its placing aims**: its-way's run
  at 3.1 to 3.3 m/s against a pace of 4 lands its ankle 0.11 to 0.16 m ahead of its centre, where
  its clips' lead asks 0.20 and they land 0.16 to 0.28 from the hip. The swing's phase reaches its
  landing as the sole lands (`flies` times it to the flight), and 0.05 s before, its foot is 0.25 to
  0.27 m ahead with the shank upright, as the clip's is, but still 4 to 6 cm up; from 0.92 of its
  phase (`late`) the hip comes back 0.15 rad more than the clip's own retraction, as its speed
  feedback asks, 0.28 × (3.2 − 4.0) rad: under its pace, it sets the foot back to speed up. In the
  air the placing aims the ankle down to the bearing leg's ankle (`a`, the leg whose own phase is
  under a half), which by then has left the ground behind and risen. Aimed instead at the ground
  the bearing ankle last stood on, or at the lowest sole with the swinging ankle's own height over
  it, the landing lead moved 2 to 6 mm (0.087 to 0.089 and 0.093) and 5 and 4 more runs fell (0/32
  each; its cell's probes `a384ad46109f`, `a84d9b3db8d7`). The aim stays as it is. *Shown.*
- **A run held at 3.9 m/s stands partly on a muscle ceiling read where the step begins**: with
  its clips' lean (`clipLean` 1), its-way runs 3.9 m/s and falls in 15 of its cell's 32 trials.
  The stance hip's extension pull alternates from step to step: a step begun slow (−3.4 rad/s)
  reaches its asked speed under a ceiling read there (379 N·m); the next, begun at that speed
  (−5.5), reads its ceiling there (298), saturates, and the joint falls back. Its mean pull was
  214 N·m over the run's right stances, 7 to 10 s of trial `fc705d46`. The muscle driver reads
  the force-velocity curve at the speed a step begins with and the solver holds that ceiling for
  the step. Read instead by the solver on the curve's tangent at the speed the step ends with
  (Rapier motor bounds sloped in the joint's velocity, solved within the joint row; package
  `0.21.0-auto-rpg.13`, kept unlanded), the alternation fell (the pull's change from step to step
  74 → 48 N·m), and so did the pull, 214 → 126: the hip ends each step faster than it began, so
  the old ceiling gave more than the curve does at the speed reached. The run then held 3.1 to
  3.3 m/s and passed none of 32 (11 down with the clips' lean, 1 without; probes `c56b630e227a`,
  `9d46c4e0de5d`, on `4aa252347`, where the run passes 5 or 6). Under the game's law it moved 88
  of the fingerprint's 104 cases, the table's man cells from (old → solved): run 5.52 → 6.43, walk
  0.825 → 1.41, staged roll 1.53 → none, staged down 1.33 → 1.25, sit back 3.57 → 3.28, front sit
  back 4.87 → 4.42, punch 0.98 → 0.77, kick 0.099 → −0.019, bonk 0.19 → 0.51, buckler cover 0 →
  0.337, thrust 1.13 → 0.67. Physics at 240 Hz halves the lag too, and the clips' lean then
  fell in 3, but every controller's timing moves with the rate and it ran 2.2 to 2.75 m/s
  (`ecc12f6cc33d`). *Shown*; the solved ceiling waits as a world `actuation` law for the owner.
- **A run with nothing holding its height sinks stance by stance until one cannot lift**: its-way
  with its clips' lean (`clipLean` 1, on `4aa252347`: 6 of 32, 14 down, probe `1f0fe7fac7a1`)
  lands lower each stride as its speed grows, 0.99 → 0.956 m over 4 s with the landing knee 23 →
  37°, its stance knee the clip's angle and a constant `kneeAdd`. Then one stance ends at 0.942
  m rising 0.01 m/s (the stride before, 0.969 and 0.28) with its joints within 5° of the stride
  before's, the next swing lands 0.17 of a cycle early with its knee bent 56°, and each landing
  after is lower and earlier until it falls (trial `941d249a`, 9.4 to 10.5 s; `fc705d46` the same
  at 15.9 s). `flies` does not act there: its fall is to the height the centre last landed at, and
  a centre below it reads no fall time, so the swing stays on the clock exactly in the low stride.
  Acting from the bearing sole's leaving as well changed nothing (`54c2cf5989d1`, 6 of 32, 14 down,
  the trace the same). *Shown.*
- **Holding the run's height, leaning into its acceleration and timing `flies` from the ground
  each fail to buy its-way's entry**, which needs its 1-s speed 3.6 m/s by 5.0 s from rest at 1
  s, and which 24 of its cell's 32 trials miss. On `4aa252347` (its-way 6 of 32, 2 down):
  - *the stance ankle's push grown by the last flight's shortfall from the clip's own* (half its
    period less its `leaves`), 3 rad/s: with the clips' lean, 14 → 9 down, and in the traced
    trials, landings held at 0.962 to 0.966 m with flights of 0.09 to 0.105 s, where without it
    one sank to 0.919 and fell. On its own run it went 6 down, or 4 counting only a shortfall
    (probes `ed7b943998df`, `917880918750`, `426cb721b9e8`). At 6 rad/s, 16 down.
  - *the lean of a body accelerating as asked, atan(a / g) over `lean`*: on the pace ramp's rate,
    capped at the body's speed and `ahead`, the mean lean rose 12.6 → 13.4° (6 down); on the
    ramp's `accel` scaled by how far short of the pace the body is over `ahead`, to 19.8° (6 down,
    `550d330a22fa`, `3dc1e4efc5e2`). That run then holds 3.64 to 3.85 m/s from 6.5 s where its
    own holds 3.0 to 3.3, but gains 0.9 m/s² from 2.5 s and is at 2.7 to 2.8 m/s at 5.0 s.
  - *`flies` timed to the swinging sole's fall* slows every swing, its sole raised by its own
    swing (8 down, `e63d2d12db7c`); *at its fastest when no fall is left*, 3 down
    (`7cf7e3ed7d74`).

  The run begins only at 2.5 s: from 1.0 s the walk start creeps at 0.05 to 0.25 m/s, faces the
  way asked from 1.1 s, and its `first-lift` entry (the first swing clear of the ground once faced
  0.6 s) never fires in its two swings from 1.54 and 1.88 s; the landing entry takes it at 0.9
  m/s. *Shown.*
- **A run looked at alone loses what its learned settings chose for it**: a look runs a skill
  with a learned actor without it (`research/look.mjs`, unless `--actor`), and alone the walk and
  run drop their learned settings, its-way's `entry` (`first-lift`) and `trim` (`after-pace`)
  with them, so its cell has run on the defaults, a landing entry and a continuous trim. Its
  record's own `trim`, `after-pace`, took it to 6 of 32 with none down, value 6.462, against 6,
  2 down and 6.9 (`891e59869d13`), and is how its-way runs. Its record's own `first-lift` entry
  hands over at 1.6 s at 0.1 to 0.2 m/s, and the authored run falls from there by 3.4 s (6 of
  32, 9 down, `968fdd2b4448`): its learned actor carried that start. The stance's start that
  falls to its first step (`fallsToStart` in its-way's own `stride`) has its walk at 0.47 m/s by
  2.0 s against 0.15 and its run from 2.3 s, and passed 8 of 32 with 4 down (`121cb66d02f2`); with
  `rampLean` as well, 8 with 6 down (`56f216c3e67b`). Its run then gains 0.8 m/s² and is at 2.55
  to 2.68 m/s at 5.0 s. *Shown.*
- **Its stop at speed falls on the stance after its braking one** (on that quick start, `trim`
  as main): the stop's first landing puts the sole 0.41 to 0.51 m ahead where the run's land 0.25
  to 0.31, and that one stance takes 0.9 to 1.3 m/s off the body; but the sole leaves by the
  cycle's clock 0.03 to 0.31 m behind the centre where a running stance leaves it 0.55, the body
  drops 0.97 → 0.74 m and pitches to 49° in the 0.36 s after, and the next sole lands behind it.
  Not mended by: the stop's lean on `rampLean` from `brake` (14 down, `16c238a67a27`) or from the
  body's own braking over a step (9 down, `c478aa14f279`); the stop's pace stepped down by gravity
  times the landing's lead over the centre's height, with the lean on the same (`leadBrake`, 14
  down, `cf249cbe6fa8`); `braking` taking the run's `travels` (9 down, `5fe7044203e3`); or a
  bearing sole's phase on by where the sole is, to the trail its clip's stance leaves it (`passes`,
  run and braking): at the asked pace's clip, the held run settles at 3.1 m/s (7 down,
  `5bcd462f6438`); at the body's own speed, a slow start pushes before its hip passes and never
  gathers speed (7 down, `388dec02fc40`); at most the slowest clip's, 6 down (`89401ac124de`); and
  so but no faster than the clock, 13 down (`ef30ccbef325`). Each saved some of the stop's falls
  and lost others. Its held run sits at 3.1 to 3.5 m/s with its pace at 4 (its dips under 4 all
  the run's own `ahead` over the body, never `braking`'s), short of the eased bar's 3.6 m/s at
  the stop's order in 23 of the 24 that reach it; its `paceGain` trim (0.002 rad per m) takes
  minutes to act. With `rampLean` the run holds 3.64 to 3.85 m/s and 10 of the 24 miss
  (`56f216c3e67b`), and its falls are all in the stop. Each stop step's pace set from the body's
  speed as its sole lands less what it lost over its last stance (`stepLoss`, in place of
  `stepBrake`'s 1.2) times each swing for the body there, and 7 fall (`efb30b02e4cf`): each
  braking stance still takes 1 m/s off over a stance knee straightening to 6 to 15°, the hip
  rising to 1.04 m and the trunk pitching 10 → 25°, and the next sole lands behind. `braking`
  taking the run's `pitchLean` as well, 9 down (`05e2bce1db19`). *Shown.*
- **The man's walk in bouts trips over itself, mostly by a dragged swing foot**: read on the game
  at `db4dc7ce8`, the Arena's Warrior against itself in 22 bouts (`POST /lapses`, the lapses fact
  of `cb3f6aa26`), each a bout's mean: 0.14 ± 0.08 falls with nothing touching, 0.82 ± 0.18 stubs,
  2.30 ± 0.26 s walked backwards; against the Skeleton 0.32 ± 0.17, 1.32 ± 0.30 and 1.09 ± 0.20.
  Every fall with nothing touching in the mirror came on a walk to a kick's window. A stub is a
  foot that slides along the ground once on it, past 0.25 m (`hub/lapses.mjs`, `2850ca034`,
  `b447244c0`), set by three fresh lookers on thirty touches drawn close: every touch that slid
  0.3 m or more was a swing foot dragged flat or heel first, lifted under 1 to 2 cm; every one
  under 0.1 m a step that held its place; a foot meeting the ground fast, or far from its aim,
  told none apart. A fresh looker on the walk and a turn said no to both, the faults largest
  first: a crouch with the trunk back, a shuffle with the feet together, feet set on end, a
  straddle on straight legs turning, the back step folding, an irregular rhythm and a pick
  flipping every panel or two. *Shown.*

## Standing up

Works: **toes that bend (the slab in `toes.ts`, ankle dorsiflexion to 0.8 rad) and the sit-back**:
from hands and knees the Warrior stood 32 of 32, median 3.3 s; without toes, none (`13684ff1`).
**Ground Options priced by predictors fitted from forks of fights** in the Option Mind; the planned climb. The learned
rise (an actor steering step-up's settings) stood 62 of 64 on the target of its day (`68e9ea71`);
it was deleted without a reading (`a107a3ee`), not ruled out.

- **A rise of timed poses cannot be made fast by changing its times**: its stages wait on balance,
  so shorter stages fall more and a gain on one set of falls is lost on the next (`7f3ebcdb`,
  `14ccd6d1`, `1a4cfa67`, `e8d6c775`). *Repeated.*
- **Every route stalls moving the weight from hands and knees onto feet under the centre of mass;
  without toes no controller here makes it** (`63b74deb`, `13684ff1`, `9e7d7603`). *Repeated.*
- **More strength does not shorten a rise**: the joints run well under their strength (`317fbf13`,
  `94a3f567`, `e8d6c775`). Grit is not a torque surge. *Repeated.*
- **An assist helps only a feedback controller; a lift that does the rising is a wire** (`4ebb4d8d`,
  `4316eaa2`). *Shown.*
- **A stage machine advancing on contacts stands none of the target's falls** (`415480c6`,
  `9d1571a6`, `a19748a0`). *Repeated.*
- **An open-loop rise searched on one fall fails falls 1 to 2 degrees away** (`58f10e91`).
  *Repeated.*
- **A rise from the back by poses alone stands none**: only a bearing phase carrying the centre of
  mass over the feet rises from there (`58f10e91`, `2f7404b8`). *Shown.*
- **Rapier cannot carry a light hinged toe under body weight**, at 120 or 480 Hz (`15e820ce`,
  `c6c3eb6f`, `76bc29c0`). A different toe changes the slab. *Shown.*
- **The Rogue cannot press her chest up**: elbow extension 23 to 27 N m against the Warrior's 57;
  ten stage changes stood no more (`bff75d1b`). Her rise needs stronger arms or a route that does
  not push up on them. *Shown.*
- **A one-step contact predictor agreed with the engine on a slab and did not make a hold**: built
  as a diagnostic of stand-up's contact mismatch (a held point at a flat hand's middle leaves free
  what the ground prevents), it predicted the next step's contact and joint-stop impulses through
  the body's coupled mass, applying nothing (`7c1a2cf9e`, `fb88770c7`, `afabc97c7`, `82912bc53`).
  On its fixtures, Node core stand, `rapier-coordinate-coulomb`, the next step's velocity came
  within 0.007 m/s and 0.042 rad/s of the engine's at 120 Hz, landing included; at 1920 Hz a
  landing missed by 0.17 m/s and 0.40 rad/s. An inverse control built on it, on the Warrior's
  all-fours witness at 120 Hz, rejected no step yet drifted 90 mm in a second, its first step off
  by 0.14 m/s and 2.0 rad/s, and with it every weighting tried collapsed within 10 s; independent
  velocity feedback held all fours (2026-10-05 analysis, recovery support). The game never ran
  it: it moved to research (`316db64d2`, its equipment and constrained mass after it,
  `fc5d1e492`) and was deleted by the owner's word. A solve's
  convergence is not the engine's agreement. *Shown.*
- **A roll repeated over the same side stays stuck against a foe lying beside the body; over the
  other side it gets out more often**: within one attempt the roll changed sides only after it
  ended, so a roll that left the body on its back played again over the same side, about 4.1 s a
  try, up to the 16 s limit. A roll from the back with the foe's centre within 1.5 m took 7 s or
  more in about 27 % of runs, against 0.7 % with it farther off (60 falls of the empty-handed
  Warrior's mirror, each forked 16 times for 20 s). With the next roll over the other side
  (`3f6c4b31c`), on 58 of those falls forked 9 times before and after: rolls from the back of 7 s
  or more fell from 16.7 % to 8.5 %, the falls not stood in 20 s with the foe near from 28 % to
  19 % (-0.09 ± 0.07), the life lost and dealt unmoved. Not fixed: a body blocked on its side
  repeats the roll from its side to its front, up to eight times of 1.5 s; it needs a way back
  off the side and over the other. *Shown.*
- **In the mirror, the life traded does not show the seconds a body lies down**: within a fall,
  each second more to stand went with -0.0011 of a bar of life net over 20 s (895 futures of 60
  falls). Which fall it was explained 66 % of the spread in the time to stand, a 0.5 N s nudge
  the rest. A change to a way up is read in its seconds and its share stood, not in life.
  *Shown.*

## Weapon strikes

Works: **the bonk**: a graded score holding the form, the footing and facing set before the windup,
then CMA over several places at both rates: 29 of 30 held out (`9ef3f183`, `fbd33453`). The buckler
ward (below).

- **A blow driven by tracking a declared path carries a tenth of a swing's energy**: placed blows,
  blade actions at 0.8 m/s, the bonk's course at 2 to 7 J (`456313f3`, `80e47c7c`, `30a776e0`).
  *Repeated.*
- **An open-loop swing works only from the start it was searched from**: 1.5 cm of foot took one
  bonk from 96 to 63 J (`9ef3f183`); a blow searched at one rate misses at the other (`a6e778e2`).
  *Repeated.*
- **An open-loop blow strikes where the target stood when it committed**: moving targets need a
  steer inside the stroke (`ac95c74d`, `79b2631c`); walking in, the bonk mostly meets the head with
  the shaft before the swell (`7ed3c982`). *Shown.*
- **The bonk's time is its footwork's steps, not its footing.** From the action's start to contact
  at a 1 m gap takes 1.9 s, 1.36 s of it the two steps that set the feet, each a weight shift and
  a swing. A foot arriving from a walk is never within the 2 cm a placed foot needs
  (`PLACING.near`), so both feet step wherever the footing is. A search of the footing alone found
  none faster, and placing within 8 cm cut the footwork from 2.0 to 1.6 s without landing more;
  the swing without its footing lands 1 of 16 (`c460c637`, `f61dd813`). A faster bonk takes fewer
  or quicker steps. *Shown.*
- **A swung sword cut fails on its edge's orientation, not on speed**: with the wrist turning the
  edge onto its path through the stroke, the grip lays the blade square to the hand
  (`13ad8999`, `8b2fee9e`, `9ca0a63d`). The game strikes with the sword by the thrust alone. The
  thrust is suspected of failing on the same grip. *Suspected.*

## Unarmed strikes

Works: **A strike made apart from the legs** is the first strike the owner accepted in a fight
(`straight-punch/moving`, 2026-11-16: "this is the first time we've made real progress on any
strike skill"). Its own record, begun as the installed strike's with the legs let go
(`e6ac1afc2`); a learned steer of its stroke (`c6f963ccb`), trained on blows thrown while the
walk goes on, its episodes from the moment it is ready (`f2b22de19`); its window set where the
fighters stand (`2c10a7fbe`); the walk asked into the blow through its Option's site, no gait's
code changed (`deeper`, `e29d81e7d`); a narrower window for the weight (`8f55482d5`). Against the
installed punch in the same 48 bouts: 202 landed to 7, a median 1.05 hp. The landed count is as
much the Mind's as the stroke's: the same networks landed half as often before the Mind valued
the life it takes over the life it loses (`aee4b6342`). The drive it was begun from
(`straight-punch/drive`) was removed on the owner's word (2026-11-30), and the Rogue and the
Skeleton, who threw it, throw this one since. *Shown.*

- **A tracking controller cannot throw a blow at a person's speed**: a tracker following a
  declared course runs behind it by its response time, and at a blow's speed that lag is the
  stroke. Effector paths, whole-body and greedy solves, an arm-tracking layer and a point-driven
  fist reached 4 to 6 m/s against 6.8 (`13439495`, `62420987`, `127eb165`, `7d9ee206`,
  `a340fbac`, `87d13005`). *Repeated.*
- **A controller tuned to one strength or speed cannot use more of either**: its activations
  overdrive or mistime the larger muscle. Grit as a strength surge and Haste as faster muscles add
  nothing to a controller that was not searched or trained across the attribute's range
  (`94a3f567`, `b21d6687`, `e8d6c775`, `1f6b963b`). *Repeated.*
- **A light body cannot meet a mass-scaled strike bar by more speed**: the Skeleton's fist meets
  0.09 to 0.22 kg whatever its speed (`0c3b4599`, `168a82e6`, `2793a30c`, `ed11435a`).
  *Repeated.*
- **The learned punch's window (0.89 to 1.01 m) is not where fighters stand** (about 0.6 m, the
  foe's guard over the mark); training on fight moments failed twice (`d664e869`, `d11e7e9d`,
  `843a8f8b`). *Suspected.*
- **A profile the Mind fights by rests on twenty times sparring's starts**: on `sparring`'s 480 the
  draw decided whether two Warriors fought at aggression 2 (91 % of a bout silent on one draw, 37 %
  on its twin), and either large draw alone moved a reading at one range by half; `sparring-drawn`
  and `sparring-judge` together fought in 46 of 48 bouts (`54dc338cc`). *Shown.*
- **A strike's setting read on twelve bouts moves by a third between neighbouring settings** and
  replays of one record (6.28 and 7.32 landed a bout-minute); the best of several read on one set
  of bouts fell on fresh gaps (`moving`'s band 0.15: 10.95 on the choosing bouts, 5.97 on fresh
  ones, `8f55482d5`). A checkpoint read by another's profiles at 12.11 landed a bout-minute read
  6.96 with its own (`8f55482d5`). *Shown.*

**The kick, a strike on one foot**: the front push kick at the middle, the owner's choice as the
kick likeliest to fell (2026-11-23: "dynamic and strong, not like today's slow and awkward
stomp"); on sparring-feet it fells the foe after 26 % of its starts. The weight shifted onto
the standing foot, the leg folded up to the mark's height and driven out level at it (the push
kick, `kick/push`) or, as the old kick did, on a searched schedule, the foot set down by the
stance's own step and the body recentred by its own standing (`src/skills/strikes/kick/`). The
figures that follow, to the findings, are the old kick's, which was removed on the owner's word
(2026-11-30). The game's Mind with it beat
the same Mind without it in 0.590 of 288 warrior-drawn bouts (`7b2e9dc9f`). Its table cell, on
the Strike drill's `middle` rung: 0.776 hp a second empty-handed against the punch's 1.563, 2 of
32 on the mark at 15 m/s, 4 fallen (`776e9c06e`). Dynamic, the owner's first bar: on that rung
the record lands 1.03 s from the order at a median 9.1 m/s (`5b6b53f2f`), against the punch's
0.22 s, the stomp's 2.60 s at a body lying, and a person's front kick at a target, 1.08 to
1.14 s and 8.6 to 9.6 m/s for trained men (sub-elite and elite)
([the reference](reference/human-strike-reference.md#3c-front-kick)): a person's pace,
though it lands on the mark in few trials. What it found:

- **A skill on one foot reads its feet every step.** The kick read its soles' outline once, when it
  was made; after any walk its centre was never over the stale sole, so every kick the Mind walked
  in for stalled at its transfer's deadline. Read every step, and searched again, the Mind with
  the kick went from winning 0.024 of its bouts against the Mind without it to 0.590
  (`0b6886eac`, `5b6b53f2f`). *Shown.*
- **A strike that holds the legs gives them back to the stance when it is knocked.** A blow during
  the weight shift carried the centre off both feet while the kick held them planted; 103 of 217
  sparring falls began there. Released to the stance's own standing, which steps, none did
  (`6a339ee8f`). *Shown.*
- **A schedule's channels are not aimed**, so a schedule that drives the hip and knee early decides
  where the foot goes: the kick meets the target's thighs from below (0.65 to 0.9 m against the
  mark's 1.19 m) before its aimed chamber has begun. With those pushes held at none the aim owns
  the leg and lands on the mark more often (14 of 32 at 480 Hz), but falls in half its trials,
  in the set-down (`89f39640b`). *Shown.*
- **Its set-down falls are the stance's catch failing**: the drive turns the pelvis about 40°, and
  as the leg comes back the standing foot leaves the ground and the body runs backward. For that
  kick a set-down timed by its way, one left to the stance's catch, and a re-chamber before it
  each fell as often or more on the drill (`6a339ee8f`, `89f39640b`); for the push kick in
  fights the stance's catch is the better set-down (below). *Shown.*
- **A man's kick profile changes every Mind that prices a man**, since a foe is modelled by every
  strike measured on its body (`foeModel`); measured, they made the Mind with the kick win less
  (0.543), so they were kept out of the asset then (`020532cf9`). It holds the front kick's
  now, which the Warrior holds. *Shown.*
- **The table's value pays a foot that meets the thighs**, so a search on it finds a leg that sweeps
  up. The owner, looking at it in the Arena: "the leg sweeps up mostly (not really straight
  toward the opponent)". In the Warrior's own bouts the foot rose above his own head in 42 % of
  kicks and came no nearer the foe's middle than 0.55 m (`research/runs/kick-look/`). The aimed
  drive made a push kick, chambered until the foot is up and then driven out level
  (`466c57285`), and searched on the table's value, still landed on the mark in none of 32
  trials. Searched with only blows on the mark counting (`--on-mark`, `effcac59c`), it lands
  in 11 of 32 at 120 and at 480 Hz against the old kick's 2 and 0; it falls more (10 and 15
  against 4 and 6), and its foot goes over the kicker's head in 13 % of kicks. The Warrior held it
  (`kick/push`) until the front kick (`kick/front`, the kicker's falls, now the Warrior's basics plan); the old kick was
  kept as a variation of its own (`ecf5182ef`) until it was removed on the owner's word
  (2026-11-30), and the push kick too, the same day. The owner, looking at the push kick: "the
  kick looks better now".
  Its table cells read worse in every loadout, 0.19 to 0.30 hp a
  second against 0.40 to 0.78, landing on the mark in 7 to 13 of 32 where the old kick landed in
  2: the old kick's value was traded off the mark. In the game's Mind it costs nothing measured:
  with it the Mind beat the Mind without a kick in 0.613 of 288 warrior-drawn bouts (the old
  kick 0.590), and scored 0.455 (0.396 to 0.510) against the Mind with the old kick
  (`research/runs/kick/match/`). *Shown.*
- **The kicker's own loss is the foe's trades, not its own kick**: over 93 kicks the kicker lost
  38.8 HP to the foe's 91.0, most of it the foe's foot on its trunk while both kicked; its own
  foot meeting a body costs it almost nothing, as the fist's (`research/runs/kick-look/`).
  *Shown.*
- **The push kick's falls are set before its set-down's catch; holding its centre ahead cuts them
  without a gain**: at the set-down's start the capture point is past the standing heel, by more
  than the longest catch reaches, where the kicker goes down (`research/runs/capture/`). The
  centre held 0.1 m ahead of the standing sole (`ahead`) left the kicker down after 44 of 94
  kicks in fights against 68 of 103, but the drill's search placed it at 0.02 m for no gain
  (0.254 against 0.251), and in 288 warrior-drawn bouts the Mind with it scored 0.469 (0.420 to
  0.517) against the Mind without; the records hold 0 (`research/runs/kick/`). *Shown.*
- **The push kick's falls are its own drive's, and its hard brake is its value**: in fights a kick
  that misses falls as often as one that lands (13 of 13 against 63 of 81); the standing foot
  leaves the ground late in the drive as the leg is braked onto its goal. Braked at 100 rad/s²
  against the record's 365, the kicker was down after 57 % of kicks against 68 % but its foot came
  no nearer the foe's middle than 0.52 m against 0.43, and in 288 warrior-drawn bouts it scored
  0.347 (0.299 to 0.399) against the record (`a5fff57da`). A schedule's pushes on the standing
  leg never acted while the stance stood on it, the stance driving its own legs over a push
  (`src/control/motor.ts`), and are gone from the kick's schedule and its search. *Shown.*
- **The low kick takes more from a body lying than the stomp and gives it back in falls**: the
  owner on the low attack, "it doesn't have to be a stomp, it can be like kicking a football or
  anything". The stomp lands 2.7 s from the order and a foe laid down who fights back is mostly
  up by then (`sparring-laid`: landed 0.148, 0.004 hp a second of its cycle). The kick's
  executor with the push kick's record, its height band lowered to a lying trunk and the rest
  searched on `lying-twin`, was the stomp's variation `stomp/kick` (`4f8a6dbf1`): on the same
  trials 0.082 hp a second, 1.00 s to contact at 38 J, landed 0.158, fell 0.315 against 0.277.
  In the game's Mind's bouts a downed foe lost 1.11 hp a minute against 0.67, but the kicker went
  down more, and the Mind holding it scored 0.517 (0.472 to 0.563) against the Mind with the
  stomp and knocked out within 60 s in 22.6 % (15.7 to 31.5) of its mirror bouts against 34.8 %;
  the Warrior did not hold it. Searched again at a foe that fights back (48 of `sparring-laid`'s
  trials), the schedule read flat for twenty generations (`research/runs/low/`). It was removed
  on the owner's word (2026-11-30); the low front kick (`low-kick/front`) is the low attack in
  hand. The stomp itself (`stomp/stomp`), about 2.5 s of weight shift and chamber before a 0.3 s
  stroke, was removed on the owner's word (2026-12-01: "the point of the low attack work is to
  replace the stomp which is not a real attack"); the Warrior's low attack is the front kick,
  which admits a lying foe its leg reaches, and the Rogue holds none. *Shown.*
- **A kick strikes what its leg reaches, and its profile reads the target's height**: the owner,
  "there were many opportunities where it could clearly have landed but there was no attempt".
  A kick refused a target outside a height band set by hand (the front kick's 0.9 to 1.15 of the
  leg's reach, the stomp's top 0.4), so a foe sitting up or on all fours was nobody's, and the
  profiles, keyed on no height, read a kick at a lying trunk as one at a standing middle. Now a
  kick admits a target its leg reaches, not below its sole (its window drawn in, below), and the
  stomp one under its own chamber (`lift`); a trial records the height of its window's target
  over the striker's lower sole (`Start.height`), and the Mind asks its profile at that height,
  an optional coordinate of the nearest reading. Measured again on `sparring-feet` and
  `sparring-laid`, the man at the man alone (a strike subject's `bodies`): the front kick at a
  laid foe began 49 of 80 and dealt in two thirds, 1.75 s from its start against the stomp's
  5.7; the stomp began 35 against 19. Over 24 of `option-tuned`'s mirror bouts, a low strike was
  begun in 14 of 20 downs against 3 of 19, the stander ending 0.84 m from the foe against 1.60.
  *Shown.*
- **A kick's window drawn in to what its leg reaches at the target's height keeps a lying foe on
  offer**: with its window tuned at a standing foe (the man's front kick from 0.763 of the leg's
  reach), the near-edge rule left no trunk under about 0.28 m to a 0.90 m hip, so a foe flat on
  the ground (0.10 to 0.20 m) was out of reach at 1,652 of 2,215 decisions with him down, the kick
  on offer only while he sat up; of 41 runs of walks to it, 23 ended on its readiness going
  `beyond` and 4 reached it (24 of the mirror's `warrior-drawn` bouts at `d667c9199`). The
  window's shares are now of the leg's reach or, where at the target's height it reaches less far
  along the ground than the far edge, of what puts that edge there: a standing target's window as
  it was (the kick's own cells did not move), a flat trunk's about 0.44 to 0.54 m, near the low
  front kick's authored 0.40 to 0.68. On those bouts the kick was on offer at 2,312 of 2,865 such
  decisions, 19 of 91 runs reached it and 17 kicks were begun at a body down against 3; over the
  scorecard's 216, a low strike was begun in 41.5 % of the falls stood over 2 s or more against
  13.0 %, knockouts within 60 s 0.727 (0.664 to 0.782) against 0.662, the kicker down after 6 of
  73 kicks at a body down. But the stander went down beside the body lying 129 times against 18
  (on his front 69 against 6), both down 46.0 % of the time down against 5.6 %, and a fall stood
  over cost 0.069 of a life against 0.183, the one down exposed alone for less of it. *Shown.*
- **A way round a body lying swept along the feet's lines trips the walker half as often**: a
  place beside a body lying keeps each foot `LYING.footRadius` clear of it, but its way there was
  swept along the centre's line alone, the feet standing about 0.1 m either side; in 9 of 13 walks
  ending in the walker's fall beside the body (72 of the mirror's `warrior-drawn` bouts at
  `32aa236da`) his soles were 0 to 0.10 m from it for most of the second before, and in the other
  4 the body was rolling or rising into him (its limbs at 2 to 3.7 m/s). Swept along two lines as
  far either side of each leg as the soles stand from the centre (`feetClearance`), 7 such falls
  against 13. Over the scorecard's 216: the stander down beside the body 94 times against 129,
  both down 35.3 % of the time down against 46.0 %, a low strike begun in 49.3 % of the falls stood
  over 2 s or more against 41.5 %, a fall stood over costing 0.097 against 0.069, knockouts within
  60 s 0.764 (0.703 to 0.816) against 0.727. Of the falls beside a body still lying, about half
  were the stander's own re-falls rising beside it, tangled with it. *Shown.*
- **A low kick fails at its aim, not its energy, and an aim round what covers the trunk kicks
  less**: of 75 front kicks begun at a foe down (72 of the mirror's `warrior-drawn` bouts at
  `54c738a07`), 29 were let go in their transfer and 9 ended with the kicker down; of the 37 that
  drove, 7 met the trunk and took 0.06 to 0.28 of a life (61 to 150 J at 8 to 9 m/s, past the 36.8 J
  a bare foot spares), 11 met nothing and the rest first met an arm over the chest, a raised thigh
  or the head (34 to 117 J spent there): 0.035 of a life a kick against the drill's 0.299 a start.
  Aimed at the nearest of its region's segments whose line from the hip crosses none of the foe's
  limbs or head (an "open centre" aim, not kept), more of those that drove met the trunk first and a
  kick took 0.051, but it began 32 against 75 and took 1.64 lives in all against 2.63: the segment
  it takes flips as the arms move, and the window's target with it. *Shown.*
- **A kick's transfer from a stance wider than the body's own does not end, and one that ends
  where the kicking foot catches the body does**: the transfer waited for the place the centre is
  going to be over the standing sole exactly. A walk round a lying body is made sideways and ends
  with the soles 0.40 to 0.54 m apart (the man's own stance is 0.31); from 0.46 m, both feet
  planted, the centre stopped with that place 0.027 m outside the sole, still, for the transfer's
  whole 2 s, and the kick was let go (a trace of the low kick's drill at `c88c4ce4a`, each trial
  told apart). Ended also where that place is off the sole by so little that, falling about the
  sole's nearest point for as long as the kicking foot is in the air, it does not pass where that
  foot stands (`715de39e1`, no new number, every kick's), the drill read 2/6, 0 down, value 0.142
  against 0.128, and in fights the Mind holding the low kick was 0.0049 ± 0.0021 of a bar ahead
  of the one without against 0.0015 ± 0.002. *Shown.*
- **A way round a lying body by the corners of one box about it has no way to a clear place
  inside the box**: a place beside the trunk on a flank the limbs do not reach was clear from the
  walk's first second and never offered, since no corner saw it along both feet's lines, and the
  corners stood the foot's radius out while the feet are swept their spread either side, so the
  nearer foot of a walk along the box's side passed inside that radius of the collider that makes
  the side. With a point where the line straight back from such a place leaves the box, and the
  box grown by the spread (`cb40e4829`), the low kick's drill read 4/6, 0 down, value 0.212
  against 2/6 and 0.142. It needs the transfer's rule under it: without, five kicks were begun,
  two were let go in the transfer and one kicker fell (2/6, 1 down, value 0.058). In fights the
  gap fell to 0.0024 ± 0.002, by about its error, and which forks lost is not read. *Shown.*
- **The low kick at a lying body, what its task kept** (`man-low-kick-front-mxbbtuct`, judged by
  the hub each against the code before it, its cell `lying-twin` of six trials). Each kept, the
  cell from 1/6 passed to 5/6, the fights' gap between holding it and not never more than twice
  its error: the kick strikes only a target no higher than its kicking hip (`6ff3bad09`, so it is
  no longer thrown at a standing trunk from inside punching range; in fights +0.0023 ± 0.0024);
  the chamber lifts the knee 0.5 rad past its aim in place of 0.2, so the foot comes down on the
  body and not along the ground into its arm (`dded9529e`, 2/6, value 0.137 from 0.057; 0.8 rad
  read 0.072); the retraction its own setting (`retractLift`), the low kick's none, so the leg is
  folded where it was driven and not lifted a second time (`c88c4ce4a`, 2/6, 0.128 against
  0.137, the same two trials landing); and the standing foot stepping in first where the weight
  stands further to its side than half the body's own stance (`34f7eb6ed`, `GATHER`, every
  kick's: 5/6, value 0.187; against the Skeleton +0.0025 ± 0.001 at 322 states). A landed low
  kick on a fallen Warrior's trunk took 0.26 to 0.29 of a life (five forks), so four end a bout.
  *Shown.*
- **What did nothing for the low kick at a lying body** (probed on its cell, not committed): its
  window's far edge from the hip as the kick holds it, lowered and ahead of the standing sole
  (1/6 at best, and the front kick's 68 fingerprint cases moved with it); the front kick's window
  shares or wider ones (more kicks begun, more kickers down); the front kick's lean and reach
  ahead (0/6); the aim at the legs first (0/6, 2 down) or at the head (2/6, 1 down, a third
  never in the window, and a kick on a lying head takes about a thirtieth of one on the trunk);
  the place's feet kept 0.13 m clear in place of 0.18 (0/6); a place's feet set a fixed width
  either side of it, in place of where the soles stand mid-stride (2/6, value 0.063); the
  retraction slower (0.2 and 0.35 s, the cell does not tell them apart). A walk goes to its
  window's middle, so a longer window moves the kicks that land out to the leg's full stretch,
  and the lays that keep the kicker 0.8 m off still read far: the window is not what is missing.
  Beside two of the cell's three lays the clear ground is 0.73 to 0.93 m from the trunk's middle,
  where a leg of 0.966 m from a hip at 0.80 to 0.88 m reaches a flat trunk 0.57 to 0.68 m along
  the ground; every trace sample that had arrived beside the body stood past the window's far
  edge (78 of 78). *Shown.*
- **The drill's falls are not the fights', and the set-down is the stance's own catch**: the owner,
  "reducing falls of the kicker should be the main priority now they basically work". On the
  drill's middle rung every push kick throws the pelvis back as the hip drives (its forward
  vector 0.56 high) and puts the standing hip on its extension stop; leaning the trunk forward
  in the drive cut its falls from 10 of 32 to 2 (lean 0.45), but in fights it changed nothing:
  3.94 downs a mirror bout against 3.88, and 0.477 against the game's Mind. In fights 97 % of
  the game's Mind's kicks meet the foe, from 0.8 m centre to centre, and the kicker was down
  after 77.6 % of those that drove (304 of 392); the falls come in the set-down, a third after a
  blow. The set-down stepped the foot back to where it stood, wherever the body was going;
  aimed at the capture point instead it read flat (308 of 400), and a re-chamber under the pose
  before it fell in 24 and 32 of 32 drill trials. Left to the stance's own standing, which
  steps to catch the body as the recentre does, the kicker was down after 65.7 % (286 of 435),
  the Mind knocked out within 60 s in 38.9 % (32.6 to 45.5) of its mirror bouts at 3.64 downs a
  bout against 34.7 % and 3.88, and scored 0.483 (0.434 to 0.531) against the Mind before it.
  The set-down is that (`research/runs/falls/`). *Shown.*
- **A straight punch at the head has no room chest to chest.** The man's head punch
  (`straight-punch/head`) is aimed at the centre of the foe's head, re-aimed each step of its
  drive. In the fight forks of game `73cd53002`, near states by the ground distance between the
  two roots, its hands touched the head within 1 s in 10 % of forks at 0.35 m or less, 11 % to
  0.59 m and 16 % to 0.87 m, and the chest in 30 %, 31 % and 27 %, against the head in 1 to 2 %
  without it. On the drill's fight moments, 13 of its 15 blows that touched the body but not the
  head met the upper trunk. The strips show why: thrown chest to chest, the fist rises to the
  foe's face with the forearm upright against the chest (look `3c5f699ba5fa` strip 2, and
  `1e82977a42e9` strip 1). Holding the elbow longer (0.1 s from 0.05) cut the rail's chest touches
  from 5 to 3 but made fight moments worse, 21 landed of 88 against 28 of 91, the guard met more
  and misses twice as far off: a later fist meets a foe that has moved. A step in at the fire
  claimed the legs from the walk that carries a moving throw (its needs are fixed when the skill is
  built), and the body stood while it punched: the rail's landed fell from 28 to 17 and to 2 of
  36. *Shown.*
- **Aimed at the face below the brow, the head punch fought no better: the guard took what the
  face gave.** The head's centre of mass is where its skull begins, so the centre aim strikes the
  brow, and in the fight forks of game `73cd53002` 196 of 384 of the head punch's head-region
  touches at 0.36 to 0.87 m between roots were on the skull, at 0.021 of a life a touch against
  the face's 0.037. Aimed at the head's centre clear of its skull (the centre aim's `point:
  "clear"`, 0.049 m lower and 0.035 m forward on the man, `4cfb40f2b`), a drill trial traded
  0.158 against 0.128 and a landed one 0.24 against 0.19, but fight moments landed 15 of 91
  against 28, the guard met in 22 against 14. Over 963 fight states the punch read +0.0023 ±
  0.0027, −0.0025 ± 0.0029 beside the brow at the 760 states both read: at 0.36 to 0.87 m the
  face touches rose from 188 to 226 and the skull's fell from 196 to 143. Reverted
  (`924f51d69`); the fights follow the fight-moment rung, not the drill. *Shown.*
- **The head punch's drive, how long and how far: what fight moments deal, not what the pads do.**
  A look's trades by outcome (`c47daad8c`) read what each of a rung's trials dealt and took. On
  the standing head punch (look `3c5f699ba5fa`) a landed trial deals 0.174 hp in the cell and
  0.207 on the moving rail, but 0.132 in a fight moment, where one that meets the chest instead
  deals 0.205: a fight moment's head blow is a third softer than a pad's. Each probed alone:
  `through` 0.2 (the trunk punch's) leaves the pads' landed dealt as it was and lands 20 of 88
  fight moments against 28 of 91, 0.073 hp a trial against 0.085; `reach` 0.7 (toward
  `f6d921d00`'s 0.6) deals 0.224 a landed cell trial but 0.188 on the rail, 0.081 a fight-moment
  trial; neither kept. `longest` 0.35 (the trunk punch's, from 0.456) leaves the pads as they
  were and deals 0.175 a landed fight moment, 0.097 a trial (+14%): the late, soft landings come
  out missed or guarded instead (`014ad0b7b`). Over 966 fight states it read +0.0032 ± 0.0027,
  +0.0002 ± 0.0009 beside the code before: what a fight moment deals a trial does not carry into
  a fight. *Shown.*
- **Beyond 1.5 m between roots a 3 s fight reading reads the walk in, not the punch.** At game
  `73cd53002`, 432 of 966 fight states are past 1.5 m: two thirds of their forks touch nothing
  within 3 s, held or not (34 % against 35 %, first touch at 2.01 s against 2.12), and they read
  −0.0021 ± 0.0031, from taken +0.0027 ± 0.0024 and dealt +0.0006. From 0.87 to 1.5 m both touch
  in 83 % and the head punch reads +0.0032 ± 0.0066; inside 0.87 m it carries the reading
  (+0.0158 and +0.0154 in the two bands past 0.355 m). Where the Mind holding it opens with a walk
  to its window at 0.87 to 1.5 m and never touches the head, it still takes 0.072 a fork against
  the Mind without's 0.085: its way in is safer than the trunk punch's at that range. Split by
  the first pick (a head Option, or the Mind without's own) the gap reads ±2 errors in that band
  and reverses in others, chance in a table of fifteen cells. The switch costs
  (`assets/minds/switch-costs.json`) are 0 for every kind. *Shown.*
- **Why the head, and the stroke that first fought no worse.** Over 22 bouts of the two
  highest-rated fighters at `c269aae7b`, every blow that decided a fight was a straight punch on
  the trunk (0.3 to 0.56 of a bar), none landed on the head, and the head takes twice a blow's
  damage (`Rulebook.life.vital`); at 275 of 359 trunk punches over 0.1 hp the line from the
  shoulder to the head passed more than 6 cm from the foe's arms. The head punch's stroke was then
  shaped, each change measured whole: thrown from the trunk punch's range (`990db8cae`, `reach`
  0.8 and `band` 0.15, from 0.6 and 0.098); its chest no longer held risen (`2b222ff40`, reverted
  by `c467e9b09`: 4 of 32 landed, the fist at the shoulder); the elbow opened `elbow` s after the
  upper arm lifts (`2a4418096`, `0b7a4d317`: the moving stroke had never read it, and 0.05 s put
  the fist on the head); `rise` 0.07 (`32b113f04`, from 0.15; 0 let two of 32 fall), +0.0077 ±
  0.0052; driven 0.1 m through (`30eea3202`). Each authored idea on that stroke after it, probed
  alone, landed fewer fight moments or dealt less a trial than the standing 27 of 94 at 0.097:
  `elbow` 0 and 0.025, `rise` 0, `chamber` 0.05 to 0.15 (0.05 measured −0.0031 ± 0.0013 paired,
  taken back by `072fe9d9d`), `above` 0.3 (refused walking in), the face aim and halfway to it
  (squarer, under the head), and `NEARER` 0.2; the moving stroke does not read `lead` or `fire`.
  *Shown.*
- **The head punch fights better with its other arm driven to the guard through the blow.**
  The off arm was the guard's while the punch ran, held by the guard's posture alone against a
  trunk driven flat out to its turn stop, and three of five lookers named it flung back behind the
  body. With `guarded` (`4dc1336ac`, a straight drive's option the head punch's record names) the
  moving throw holds the other hand and drives that arm to its guard pose through the blow, and an
  arm it holds is not left as one the body bears on (the man's hands are among his `ends`). The
  bare stroke's landed blows on its cell rose from 7.9 J at 5.97 m/s to 13.6 J at 7.98 (moving in,
  12.9 to 20.1 J), 27 of 32 with one down: a walking target it pitches into a second after the
  blow. In fights, held against not, 0.0039 ± 0.0028 became 0.0068 ± 0.0029 at 968 states
  (+0.0029 ± 0.0014 beside the code before); a throw with a third of its fork left dealt 0.0394
  (from 0.0362), took 0.0447 (from 0.0473), net −0.0053 ± 0.0024 (from −0.0111 ± 0.0025), level
  with a punch thrown without it. In bouts, 60-28 against its base's 53-35 over the same 88, and
  each of five holders ahead of its base, +0.089 ± 0.033 a bout over 440 pairs; the task closed met
  at `b912015fc`. *Shown.*
- **What did nothing for the head punch: the hand held without its pushes, `through`, and its
  actor trained again.** The other hand held at the guard's posture, not driven (`06bdea465`),
  read +0 ± 0 at 968 fight states and its throws to the digit, its strips byte for byte the
  standing look's: the posture is the one the guard already gives it. It was reverted
  (`de729211c`). Its first probe, the arm's posture stripped as borne, left the arm limp and read
  +0.1722 ± 0.0755 on fights-twin: a forced throw with no guard of its own side running, so on a
  limb the throw does not use fights-twin is not the fight. `through` 0.2 left the bare blow as it
  was (8.0 J at 6.01 m/s) and the drill with its actor worse (−0.069 ± 0.042): the stroke steers the
  fist to the nearer of the target plus `through` and 0.2 m ahead of where it is, so near contact
  `through` does not bind. Its actor, seeded with the trunk punch's and trained 5.2 M decisions on
  the head punch's cases (`fb5b0ace8`, `c17391193`, written at `cb316c440`), read every level of
  its drill better trial by trial (its whole drill +0.2131 ± 0.0574) and its fights +0.0008 ±
  0.0014 beside the code before (`a2f989574`): a throw dealt 36.2 against 31.5 thousandths of a
  bar, at half a throw a fork too little to see, and on the drill it drifted to the trunk the seed
  was trained on (head struck 22 to 10 of 32). *Shown.*
- **The head punch pays where it is thrown before any other strike would be, and nothing where it
  takes a trunk punch's place.** Over the 2274 forks of game `b1f6a40cc` (6 s, 849 states) in
  which the Mind holding it ran it with a second left, the second from its first run set beside
  the same second of the same fork not holding it: +0.0101 ± 0.0026 (dealt less taken, +0.0065
  against −0.0036), the rest of the fork another +0.0101 ± 0.0043. Where the Mind without it began
  a strike within half a second of that moment or had one begun in the half second before (71 % of
  them), every group reads within two errors of nothing (−0.0060 ± 0.0071 where it began one within
  0.1 s); where it began none for half a second, +0.0504 ± 0.0096 (10 %), and none in the whole
  second, +0.0248 ± 0.0044 (19 %). By where most of what the second dealt went: the head 16 % of
  throws, net +0.064; the trunk 33 %, +0.017 to +0.042; the skull 11 %, +0.008; a forearm or an
  upper arm 26 %, −0.03; nothing 12 %, −0.021. Offered from further off (`band` 0.25 from 0.15,
  with `lean` 0.15 and `follow` 0.03, `0adeba08e`) it was begun 6757 times against 4539 and
  ran in 83 % of forks against 71 %, each run poorer (dealt 0.0335 against 0.0374, net −0.0081 ±
  0.0011 against −0.0033 ± 0.0013), and its fights read +0.002 ± 0.0048 beside the code before at
  743 states: more throws from further off are not the earlier throws that pay. *Shown.*
- **The head punch's lean and hold, for its look; what else its first runs in fights read as
  nothing.** Probed on the working tree to its first runs in fights (2070 to 2274 moments of game
  `b1f6a40cc`, each second set beside the same second under the code before). `lean` 0.15 (from
  0.355), against the body pitching forward at the hips on the return: +0.0003 ± 0.0024, its cell
  27 to 30 of 32 and its fall gone; with `follow` 0.03 (from 0.08), +0.0022 ± 0.0024. With the
  band above (`0adeba08e`) a fresh looker said its strips show the motion, where the code before
  was said not to: the fist back to the guard and the body standing, still leaning back at full
  extension and the other hand dropped. Read as nothing or worse, each reverted: `deeper` 0 (no
  walk sent past its spot into the blow; its fall was a walk on into the foe), −0.0036 ± 0.0029;
  the surface aim at its reader's defaults (an opening on the head, a lane the guard blocks
  costing), −0.0032 ± 0.0024, its cell 10 of 32. Kept: the face (`bb3654f6f`, `FACE`), the centre
  aim 0.05 m beneath the head's centre, +0.006 ± 0.002 at 2775, a sixth of its first runs' skull hits
  moved to the upper trunk; its fights +0.0022 ± 0.0041 beside its baseline's at 816 states, the gap
  0.0185 to 0.0229 (read through the moments' old pairing it was −0.001, that pairing's offset). Dead
  on this body, each +0 ± 0 at every moment: `recover` 0.2 (the Mind lets the punch go as its stroke
  ends, so its return is never played) and `pace` 1.5 (its stroke never reads it). A cell's +0 ± 0 says a
  setting is not played only where the cell's trials play it: `deeper` read +0 ± 0 on its cell and
  moved its fights' moments. On its cell's bare blow (12.2 J at 7.41 m/s) neither `rise` 0.03
  (11.7 J) nor `elbow` 0 (11.9 J, 20 of 32 landed) gave more force; on the head the two strokes
  deal within 10 % (0.084 a run against a trunk punch straying there, 0.092). *Shown.*
- **The head punch's first runs in fights read each change the way its fights did, at half their
  error in a quarter of the time.** Over six changes measured both ways (`0adeba08e`,
  `bb3654f6f`, `e101ea955`, `b29bc9ad6`, `f5a5152bd`, `5511d7d0b`) the two never disagreed, and
  the fights told one past twice their error, which the first runs had told an hour before and
  its mirror then carried. Fewer moments do not come free: a state's four nudges are near
  independent draws, so the error falls with the root of the moments. A design of 26 settings
  tells only a setting worth about 0.007 between its ends, near the largest gain measured on the
  punch, so it finds what to probe and a probe decides; and a design whose points average well
  under its centre stands near a top, where slopes mislead: three that summed to +0.0096 read
  +0.0007 ± 0.0019 probed together. One skill. *Shown.*
- **The head punch's arm let go sooner and its rear hand held firm by the face: its largest
  gains, found on its first runs.** With its stroke's timing and speeds made its record's
  (`55bed1dc9`), a design read `elbow` and `turning` lower worth about 0.007; probed together
  (`elbow` 0, `turning` 0.08) with the other hand left to the guard (`guarded` false, no worse
  and simpler), +0.0092 ± 0.0019 at 2775 moments, its fights +0.012 ± 0.0039 at 847 states and
  its mirror 65.4 % of 1760 bouts from 58.5 % (`f5a5152bd`). The rear hand, flung back in the
  swing under the guard's joint angles, tracked firm at the guard's own place by the face
  (`EffectorGoal.firm`, `9639ffa3f`): +0.0047 ± 0.0019, its fights +0.0049 ± 0.004, its mirror
  66.4 % (`5511d7d0b`, `a4e519a5f`); a hand before the face takes blows off it. Its task closed
  met on that code (`129558133`), +0.113 ± 0.026 a bout over 550 pairs. A second design about
  that point read every setting level with its neighbours to ± 0.002, and any `lean` under 0.15
  cost about an error. *Shown.*
- **Open on the head punch**: a third of its runs end on the foe's arm or on nothing, dealing
  under 0.01, and a tenth on the skull at half a head's worth; its lookers fault no shoulder or
  hip turn into the blow, the trunk leaning back at full extension and the other hand dropping.
  Nothing recorded at its pick tells a throw that lands from one that does not: over the 5283
  forks of a bank of `bb3654f6f`, held out by state, the price as played foretells 0.107 of the
  variance of what a throw deals, boosted trees on what the price reads 0.122 and on every fact a
  fork line holds (range, each body's velocity, facing, guard, contact, both lives and stances)
  0.102; of what it takes 0, 0.06 and 0.08; of the two's difference nothing, in the forks thrown
  as in all. So the price, fitted again or given a new column from those facts, is no lever: its
  fit on that bank (`e101ea955`) read -0.0028 ± 0.0017 on its first runs and -0.004 ± 0.0038 in
  its fights, and its Options' brings fitted after it (`b29bc9ad6`) gave that back, +0.005 ±
  0.0026 and +0.0071 ± 0.0054, the gap 0.0216 ± 0.0049 against the face's 0.0229 ± 0.0045. The
  bodies' poses at the pick (a foe's arm across the line) are in the bank's saves alone, untested.
  A run on nothing is not aimed wrong: 96 % pass short of the head, about half a metre off along
  their own line (`passes`, `29177d30f`), and how near a limb came does not foretell a run's
  worth (r −0.11 ± 0.03 over 981 moments). Once the stroke lets go, the rear hand drops again
  under the guard's joint angles, and a fresh looker still says no.

## Guarding

Works: **the buckler ward**, holding the face between the foe's weapon hand and the body and led
through the sense delay: the Warrior and the Rogue meet about 98 % of club and 80 % of sword blows;
the Skeleton falls on 11 to 12 of 50 (`e563ce37`).

- **A cover that waits to see the blow arrives late**: the threat shows 0.14 to 0.16 s before
  impact and the hand needs about 0.3 s (`00dd461a`). A guard is placed before the blow shows.
  *Repeated.*
- **A punch misses a body that has left, and a step begun on seeing it is too late**: the
  Warrior's moving punch reaches to 1.0 m centre to centre (the defender that far 0.225 s after
  the fire, 1 of 128 took 0.5 hp; nearer, 341 of 841), and lands 0.225 s after it fires where a
  body sees 0.15 s late. A defender walking away on seeing the punch takes what one standing
  does (20 of 40 against 23 of 41); one walking in takes it double; one that only walks or keeps
  away keeps its life by not being in the fight (in punching range 4 to 11 % of the time). A
  body given 0.5 m/s away at once takes 16 % of the Mind's punches where one standing takes
  38 % (`fd8ec9d56`). The step that does it, the back step (`back-step`), is in the game's Mind,
  its bars the owner's, read on gaps no setting was chosen on:
  - **In its drill, ordered** (`npm run evaluate -- back-step option-ranked --protocol mind-held`,
    beside `mind-held-standing`, the same 48 fights standing in the carriage): of the Mind's
    punches it takes 16.8 % (14.6 to 19.6) against standing's 18.0 % (16.7 to 19.5), where the
    bar asked half; 4.05 HP lost a fight against 6.02; down in 2 of 48; back in reach after 64 %
    of the punches it left against standing's 67 % (of 33). The sway itself takes 9.8 % while it
    goes back and 15.5 % as it comes in; the drill's order then steps it in and follows for
    1.6 s more, 20 to 21 %, and 71 of the 127 taken land there. Against the drilled attacker 0 of
    42 against 23 of 40 (`drilled-held`). Not met against the Mind, accepted as read by the owner.
  - **Chosen by the Mind** (`npm run match -- option --previous option --ablate
    options.steps-back=null --protocol warrior-drawn`): the Warrior with it wins 0.601 (0.545 to
    0.656) of 288 bouts against one without, 1.33 HP a minute less lost (0.75 to 1.89).
  - **The mirror** (`npm run evaluate -- scorecard --previous option --ablate
    options.steps-back=null --protocol warrior-drawn`): two with it stand silent 15.8 % of a bout
    against 5.8 % without, paired 10.0 points (8.2 to 11.7) over 216 gaps, every bout a knockout,
    where the bar asked at most 8. The owner accepted it as read at 9.9, the same bouts counted
    over time on the 144 held out (time pooled, the mean of each bout's share here).
  - **Watched** by the owner, 2026-11-19: "i watched it in the browser, honestly it looks pretty
    good. i compared empty handed warrior without staggered/step-back (which is what we started
    with) vs with both -- and the two skills fight significantly better."
  - **Swayed by its capture point**: a sway that asked the centre 0.1 m past the rear sole, for
    the stance to clamp, threw a body already going back past what its catching steps held (one
    traced, no blow taken: the capture point 0.09, 0.17, then 0.5 m out, the man at 2.07 m/s and
    down). Asked where its capture point comes over the rear sole's middle instead, it falls in 1
    of 48 drill fights against 10 (`mind-held`), takes 0.295 of the punches against 0.317, loses
    5.39 HP a fight against 4.42, the bodies standing longer; the scorecard's knockouts within
    60 s 0.667 (0.601 to 0.726) against 0.597.
  *Shown.*
- **More blocks are not more wins**: a hand at cover is a hand not countering (`8b3c65b8`,
  `1500f2da`). A guard is judged on life kept and taken. *Repeated.*
- **A threat reader is measured against the blow's truth before a guard is tuned on it**: the
  golem's stroke reader read "idle" on 82 % of asks after weeks of parry tuning (`ef839a1e`).
  *Repeated.*
- **Two guards told apart by a held face were one skill**: the cover guard and the shield guard
  differed only in warding with a face where a hand held one. From `5baf9e257` (2026-11-14) a
  buckler holder carried both; their Options were one Option under two names, so the game's Mind
  priced them alike (the Covers tied in 19 of 19 rankings in four Arena bouts) and took the first
  registered, the cover guard, on every step, as the drill's ranked chooser did, and the buckler's
  face warded nothing. The man's cover lost 0.845 HP a trial at buckler,club and 1.293 at
  buckler,sword, against 0.117 and 0.271 before. Refusing the cover guard a held face
  (`90dc6d6bc`) gave 0.376 and 0.464, within noise of 2026-11-13 on every buckler cell, and the
  man's bonk at buckler,club back from 0.019 to 0.112 HP a second. Now one guard covers with what
  each hand holds and wards with a face where an item declares one, the same on every loadout.
  *Shown.*

## Minds

- **Of `option-tuned`'s settings tried one at a time, only initiative 0.5 beats it.** The
  empty-handed Warrior with `walk-run/authored` (`option-tuned-52e431`, rated 1161) was the base.
  Each preset changed one `LEAN` setting by one step either way: aggression 3 and 5, initiative
  0.15 and 0.5, best 0.5 and 1, runs 5 and 20, carry and keeps 0.25 and 0.75, rethink 0.05 and
  0.2 s, and rate 10 and 40 Hz. Aggression 6 is refused on the Warrior. A preset counted as
  better only if it won more than half of its hub bouts against the leader; ratings alone were
  not used because each preset met a different frontier. Initiative 0.5 beat the base 15–0–7
  and became the leader. It rated 1196 at 3.08× no-op compute, against the base's 1132 at 4.08×.
  Every later preset won 6 or 7 of 22 against it, even the ones rated 1159 to 1179. Initiative
  0.6, the game's limit, lost to 0.5 by 8–0–14. The worst ratings came from rethink 0.2
  (970) and rate 10 (1068). [Fight and compute record](../hub/log.jsonl) (`5a8550c23`,
  `771fd980a`, `72310aeed`, `1d389bb9f`). *Shown.*

- **Movement skills change the price and strength of the same learned chooser.**
  The empty-handed Warrior with the original Learned from tree weights and both stance walks,
  with Walk and run deselected, made the hub frontier at 1.62× no-op compute and rating 909.
  The stock learner was at 1.77× and 984 after the same rating update. Over six opponents,
  eleven starting gaps from 3 to 5 m and both sides, the new configuration won 36, drew 45 and
  lost 51. Against the stock learner it won 6, drew 7 and lost 9. The timing is the hub's
  whole 4 m mirror. Replacing the original gait with authored Walk and run instead split its
  22 bouts against the stock learner evenly. Across eight opponents it rated 967 at 1.91×,
  off the frontier. After those bouts the stance-walk configuration was still on the frontier
  at 919 and the stock learner at 985. [Fight and compute record](../hub/log.jsonl) (`844cde0e6`).

- **Teaching the tree’s prices on the learner’s own stalled approaches** (`e5d89360b`).
  At 4 m against Bare, the unarmed Warrior went from zero legal strike decisions to 69.
  It chose none of those strikes and won by drain after movement contact took life.
  Across the hub’s 22 bouts against Bare it went from 4/17/1 to 13/6/3 (wins/draws/losses).
  The new chooser reached rating 1099, lost 9–13 against the frozen learner and measured
  3.02× no-op compute, above Tuned with At rest at 1135 and 2.88×. The fit is pickable
  in the Mind editor. [Matched replays, held-out fights and timings](plans/2026-12-02-learned-chooser.md#learning-from-the-warriors-stalled-approaches).

- **Directly learned Option values in the unarmed Warrior** (`e9d705153`). Fitting the tuned
  tree's root values on five whole bouts produced an Arena chooser that prices offers from the
  fighter's observations and the Option's descriptors. It won 4 of 6 side-swapped fights against
  its teacher at 4 m and 4 of 8 on a shard of `warrior-drawn`. An update from 52 completed forks
  won 2 of 6 and 3 of 8 respectively. Neither held-out score established an advantage over the
  teacher. At seed 0 the tree mirror ended by wounds at 24.7 s, the imitation mirror by drain at
  107.0 s, and the outcome-trained mirror in a draw by drain at 120 s. The longest imitation
  training fight was 47.0 s. The pilot measurements, data split and per-opponent digests are in
  [the learned chooser plan](plans/2026-12-02-learned-chooser.md#pilot-measurements).

- **A mind cannot fight better than its skills deliver**: with blows that do not land or wound, no
  chooser, reward or league fixes the fight (`747e9f47`: the punch landed 0 of 16 in fights).
  *Repeated.*
- **An objective that charges contact without paying damage teaches stand-off** (`a9c7a28c`,
  `c8e7e39a`, `e5196c3c`). *Repeated.*
- **An objective that prices waiting at nought and a trade by its mean net stands a mirror to the
  bell**: where every trade loses on average, as with a foe modelled by every strike measured on
  its body, five of nine pairings threw nothing in 60 s (`c5c1df0fe`). A draw costing as much as
  a loss late, and each side of a trade read at the bell apart, had all nine fight; the Skeleton
  mirror threw 9 blows where it had thrown 29 (`ef2c002c9`). In a 120 s Arena bout that is one
  exchange mid-bout: between two bodies alike a trade is even at best, so honest prices alone
  leave waiting as good as closing. Valuing the life taken twice the life lost (aggression 2) had
  two Warriors fight from the first seconds, 142 blows where 13 had been (`aee4b6342`). *Shown.*
- **A stand-off at an aggression that should fight is a price leaning against closing, not a
  want of aggression**: two Warriors at aggression 2 stood a step out of reach for 91 % of a bout
  (2 of 24 knockouts), the life a second in the foe's reach priced at 2.3 times what the fight
  took and a punch's dealt at 1.3 (`06e5bec91`, `b188c2d3f`). Aggression 4 made them fight (37 %,
  20 of 24) with the error still in. Three price repairs, each read on two draws of the profiles,
  had them fight at 2 (31 and 40 % silent, 46 of 48 knockouts) with the two errors 1.2 and 1.5
  (`54dc338cc`): a foe's measured strikes read as one profile, their trials pooled, not the most
  of each one's noisy reading; a hold priced with the body still, as holding leaves it, where the
  closing speed it had when it chose to stop was carried through the whole horizon; and profiles
  on twenty times sparring's starts. *Shown.*
- **A profile's reading at a start no trial began like is borrowed from trials unlike it**: the
  pressure at 1.0 to 1.19 m apart, four tenths of a Warrior's seconds in reach, is read from the
  drill's approach trials, begun there closing at 0.6 to 1.1 m/s, which deal three to four times
  a start at 0.9 m; a fighting mind is offered its punch there 1 % of the time, so that band is
  priced 2.5 to 15 times what it takes and 0.7 to 0.9 m, where the foe throws 1.3 to 2.1 blows a
  second, below it (`54dc338cc`). Ten times the starts on another draw moves a reading at one
  range by half (the moving punch's right hand at 0.70 m, 7.4 and 14.5 % a second); more of the
  nearest trials (20, 30) and reading the foe over every place in its window moved neither error.
  *Shown.*
- **An Option priced honestly among Options priced over is taken as a wait**: the back step,
  priced near what it gives (0.028 of life a sway against 0.025), beside walks, punches and a
  second in reach priced 1.2 to 1.8 times what they lose, took a third of a Warrior mirror's time
  and left it 69 to 72 % silent against 27 % without it, 5 to 11 knockouts in 24 against 24
  (`57b89f611`, `dac468d58`). An Option that says it leaves the body where it began, where it does
  not, is run again and again as a cheap place to stand (`57b89f611`). *Shown.*
- **A profile measured at drawn starts misprices the moments a mind chooses**: the back step's
  sways chosen by the Mind fell 4.4 % of the time, those ordered at alike starts (stagger, width,
  speed, the foe's phase, its own punch under way) 1.5 %; held out by gap, a profile pooling both
  read the chosen sways' falls at 2.7 % against 4.5 % and their life at 1.46 times, one of the
  chosen alone 5.1 % and 1.03 (`dac468d58`). Such a profile moves with the mind's prices and is
  read again when they change. *Shown.*
- **A strike's profile read where its blow begins prices it; the Mind's choosing on that reading
  overprices it**: the man's moving punch, the profile remade from sparring (2026-11-19's rows),
  read at the starts of 1,789 punches begun in fights reads 1.03 of what they dealt (1.01 on
  sparring's own), the profile made 2026-11-17 1.34. Read where the Mind asks the blow it is the
  profile's reading; but a strike choice is priced about 1.5 times what it gives, and what it gives
  rises at about 0.4 of its price over five price bands: the Mind chooses where the nearest trials
  read high, part of which is their noise. Remade, the profiles still read 1.40 in play and the
  mirror stood off (0 of 216 knocked out within 60 s); measured in fights instead, a profile
  measures the Mind as much as the punch (0.212 hit points a punch at 100 runs, 0.159 at 50), not
  built. *Shown* (the plan of 2026-11-19, step 5).
- **A state's value fitted to what followed reads who is ahead, not which leaf of a search is
  better**: trees fitted to what each side dealt and took over 3, 8 and 20 s from 644,338 played
  Warrior mirror states read it held out at R² 0.073, 0.076 and 0.129 where the tree's tail
  correlates 0.03 to 0.05 at a level five times over; but across one search's leaves the fit spreads
  0.026 to 0.038 (sd) against the path's price 0.048 and the tail 0.461, and the Option class chosen
  beside the state adds nothing (R² 0.108 either way at 20 s, the classes 0.004 to 0.006 apart at a
  state, a state's noise 0.50). As the leaf in place of the tail it halves the step and the mirror
  ends 64.8 to 75.9 % of its bouts within 60 s at aggression 2 to 5 against the tail's 93 %. A copy
  of the tail cheaper than it misses the tail's best leaf (59 to 63 % against the one-try rate's
  71 %): that leaf is worth what repeating the best Option leads to, which only running the models
  again reads. *Shown* (the plan of 2026-11-19, step 8).
- **The tree's ranking of a search's root lines is not information about what follows**: in 480
  Warrior mirror bouts where one search in ten took a root line drawn at random (29,797 such),
  what followed (less a state value fitted on other bouts) against the drawn line's worth less the
  top line's, the part beyond its first step's price (sd 1.12), reads a slope of 0.0000 ± 0.0026 over
  20 s and -0.0001 ± 0.0012 over 3 s; its first step's price 0.020 ± 0.012. The tail's weight against
  the path's price moves how much the mirror fights (half the weight 91.7 % within 60 s, a tenth 75.9
  %) and not how well (half the weight 0.492 against the whole). *Shown* (the plan of 2026-11-19,
  step 8).
- **Playing each Option forward does not pick a better one at a cost that can be afforded**
  (2026-11-28, on the game at `fdc8705eb`; one-off scripts, not kept). At 18 decisions of the
  Warrior's mirror with both up, each of about 7 Options was forced and held to its exit, then the
  Mind played on, under 12 draws of 8 s: a nudge, and the foe's next Option drawn among its
  near-best. The Option picked on half the draws, scored on the other half, less the Mind left to
  itself on those draws: +0.014 ± 0.019 of a bar at 2 s, 0.000 ± 0.016 at 4 s, +0.005 ± 0.029 at
  8 s. Scored on the draws it was picked on it reads +0.058, the pick's own luck. A playout's
  worth spreads 0.09 to 0.18 where the Options' means spread 0.02 to 0.04: 130 to 330 playouts
  each to tell two apart. A forced Option ran 0.59 s at the median, and by 4 s no life had changed
  in 81 % of playouts. So forks measure what an Option does, and do not say which was best.
- **A fork's label is sure for an Option's seconds and where it leaves the body, and not for the
  life it takes** (2026-11-27, `research/minds/run-sureness.mjs`: 100 states of the mirror's bank
  at `fdc8705eb`, every Option on offer forced under 8 nudges of 0.5 N s). At a state, the noise
  of an Option's mean over the nudges against the spread of the Options' means, the median over
  states (about 1 where Options do not differ): seconds 0.08, place 0.17 to 0.26, range 0.24,
  heading 0.28, bearing 0.35, velocity 0.35 to 0.37, life taken 0.59 (17 % of one fork's life
  taken is which Option it was). Strikes are few: six states had two or more on offer. The model
  was wrong by more than twice its mean's noise for 90 % of Options in seconds, 76 % of strikes
  in life dealt, 65 to 70 % in place and 56 % in life taken. That Mind was the one before the
  walks, the ways up and what an Option brings were read from the record. *Shown.*
- **Each Option's model against what it did, forked, on that Mind**
  (`research/minds/run-models.mjs`, the same forks). A roll was priced at 5.0 s by hand and ran
  2.6 s. A punch was modelled at 1.1 s and ran 0.27 s, a kick 2.8 to 2.9 s against 1.1 to 1.4 s:
  the model counted the recovery, which the Option does not run. A punch's life taken was
  modelled at 3 times what it took and what it dealt at 1.9 times. Walks to a punch's window ran
  about the seconds modelled, to a kick's or a stomp's 0.3 to 0.6 of them, and ended moving
  where modelled still. The cover ends of itself in 0.05 to 0.1 s and is priced as the hold. The
  back step ran 1.57 s against 1.24. *Shown*; the roll, the walks and a strike's seconds were
  mended after it (all below).
- **A skill added at a bank is forked by name, its Mind starting cold; its walks arrive late and
  its strike is seldom on offer** (`research/minds/fork-bank.mjs --skill`, 200 states of the bank
  at `fdc8705eb` each, 8 nudges; `run-models.mjs --added`). A fork into a bout built each time
  cost 4.66 worker-seconds against 0.69 into a kept one. The cold start loses a strike under way
  (0 of 8 landed against 7) and leaves the body 0.11 m nearer the foe; the rest is within the
  nudges' noise.

  | Added | Its Options a state | Walks, modelled → run, s | Strikes read | Strike, modelled → run, s | Dealt, modelled → done |
  | --- | --- | --- | --- | --- | --- |
  | the low front kick (`low-kick/front`) | 3.3 | 0.74 → 1.05 | 5 | | 0.078 → 0.009 |
  | the push kick (`kick/push`) | 1.3 | 0.83 → 1.38 | 13 | 1.69 → 1.46 | 0.085 → 0.114 |
  | the old kick (`kick/kick`) | 3.2 | 0.82 → 1.17 | 11 | 0.60 → 1.71 | 0.043 → 0.107 |
  | the stepping kick (`kick/stepping`) | 0.3 | 0.72 → 1.80 | 10 | 0.60 → 1.28 | 0.043 → 0.018 |
  | the low kick (`stomp/kick`) | 3.0 | 0.68 → 1.00 | 5 | 0.92 → 1.69 | 0.049 → 0.003 |

  Every added skill's walks arrive 0.3 to 1.1 s later than modelled, each by more than 4
  standard errors: the walk times are fitted on walks to the held skills' windows, and none of
  their features says which window a walk goes to. A strike added is read at 5 to 13 states, its
  price off either way. The old kick, the stepping kick and the low kick were removed on the
  owner's word (2026-11-30). *Shown.*
- **Forked against the hold, the cover cannot be told from it where the blows coming are small**:
  at 200 states of the bank at `fdc8705eb` where both were on offer, each held 1 s under 4
  nudges, the cover lost 0.0003 less of the body's life than the hold (± 0.0053 at 95 %), where
  their models said 0.0001 less. So neither the measure nor the model sets what share a cover
  keeps off (`STOPS`), and it stays by hand until states with a blow worth covering are forked.
  *Shown.*
- **A strike's reading, unselected, gives about 0.4 of itself; pricing it so changes how often
  the mirror strikes, not how well**: 12,239 strikes drawn at random among those offered and run
  gave, read as the scorecard reads a choice, 0.0044 of a life and 0.39 of their written form's
  reading (R² 0.051 held out by bout; the reading as it is -0.186), and the form's own terms refitted
  on them read more (0.059), with the seconds since the foe's last strike and its own more again
  (0.079). The sparring trials' mean is five times what fight blows give (the man's moving punch 0.085
  of a life a trial): trusted toward it, strikes are priced higher and the mirror fights more (95.8 %
  within 60 s) at 0.483 against today's; read as half the reading and a tenth of the trials' mean,
  priced 0.93 of what they give (today 1.49) at 0.500. Drawn, a strike's cost is priced as it
  falls (the body's loss over it 0.029 of a life, its model's taken 0.031); what it gives moves with
  the foe's timing and its cost little (the lead 2 given - lost -0.003 within half a second of the
  foe's strike, +0.060 and +0.084 at 1 to 2 and 2 to 4 s; lost 0.031 against 0.028 and 0.024). *Shown*
  (the plan of 2026-11-19, steps 9 and 10).
- **The tree already takes the best its Options offer at every state the data resolves**: in the
  Warrior mirror, a root line drawn at random against the search's own choice at like states where
  that class was offered (range band × the foe's phase × the seconds since its last strike × the body's
  own state), what followed in the lead (2 dealt - taken) over 3 s: every class within noise (a strike
  +0.003 ± 0.016, a walk to a window +0.002 ± 0.003, a guard +0.002 ± 0.007, 29,797 drawn in 480
  bouts); of 92 cells × classes, none better at z 3 and two at z 2, what chance gives; 14,321 strikes
  drawn in 240 bouts against the search's own where a strike was offered, -0.001 ± 0.005. Strength
  against this Mind is not to be had by choosing otherwise among these Options; a chosen strike that
  gives more than a drawn one does so by its state. *Shown* (the plan of 2026-11-19, step 10).
- **A foe's pressure measured in bouts prices what bouts give; the rate from its strikes did
  not**: priced by its best strike's dealt over its cycle, a Warrior's second in reach with the
  foe throwing nothing was 17 to 20 times what it lost at 0.2 s and 0.8 with a punch committed.
  Read from bouts' moments by range and what the Mind read the foe doing, held out by bout, it is
  0.89 to 1.10 at every horizon, and the Warrior mirror went from 20 to 12 % silent, 24
  knockouts in 24 (`179fa76b9`). The table must be labelled by the reading that reads it: labelled
  by the foe's attempts (wind-up to recovery) where the Mind reads a blow coming, a hold was priced
  77 to 225 times over. Read beside the rate of the foe's strikes by their predictors
  (`research/minds/pressure-read.mjs`), the table reads truer where it holds: the rate's squared
  error higher by 0.00008 ± 0.00002 over the next second and 0.00228 ± 0.00010 over three, 69,595 roots of 122 bouts, though over every
  root the rate is unbiased, 0.0141 priced against 0.0142 taken in a second. *Shown.*
- **An Option's profile holds the steps of the foe it was measured against**: the back step's
  sways, sparred against a Warrior without it, end the two nearer from 1.25 to 1.5 m apart (that
  foe walks in 0.25 m while the subject sways; one with the back step 0.09), so the Mind read the
  back step as bringing the foe in for nothing, and two Minds with it each waited for the other
  (27 to 31 % silent against 10 to 18 %). The foe's closing speed at the start does not tell the
  two foes apart (a foe standing came 0.08 m, one closing 0.09 to 0.16, each band's spread
  0.2 m); its own body's change alone lost against the foe that comes (21 wins to 27), and the
  two sparrings pooled stood the mirror off as before (28 %) (`470e9b2f6`).
  What the foe does meanwhile is the foe's Mind's, not the Option's. *Shown.*
- **A sway priced by the foe's phase it ends with pays, and the mirror waits for it**: a placed
  state took the foe's phase from the decision, so a sway begun at a striking foe was priced to
  its line's end as if the foe struck on. Each sway's trial now records the share of them ending
  at a foe striking, and the Option's outcomes leave the phase they end with (`Leaves.phase`; of
  157 sways begun at a striking foe, 145 ended with it clear). The Warrior with the back step
  went from 0.549 (0.472 to 0.632) to 0.618 (0.542 to 0.694) against one without, and the mirror
  with it in both from 7.6 (5.2 to 9.9) to 9.8 points more silent than without; 142 of 144 bouts
  moved (`4130ed516`). Priced truly, the Mind sways where it pays, which wins bouts and is waited
  out in the mirror: the same change met one bar and left the other. *Shown.*
- **A line's end is worth what neither a tail nor a measured leaf gives**: in the tree chooser,
  a punch reads as leaving the bodies where they stood, so a line's tail runs it about fifteen
  times (too good), and the body is valued holding in reach after a try that leaves (too bad); the
  two cancel, and mending either alone stood the mirror off (first punch at 55 s, most bouts
  drained) (`df6bd5180`). A leaf read from bouts' moments, the life each side lost in the seconds
  left, held out 0.91 to 1.14, but past about 3 s it is flat over range (34 to 38 % of a life in
  20 s from 0.8 to 2 m), and a search reading it found a wait as cheap as a closing: the mirror
  with the back step 72 to 79 % silent, read nearest-first, over a span, or sharp to 3 s and
  pooled past (`e4225d62a`, `470e9b2f6`). It is the old Minds' value, which a search that changes
  their policy is off. *Shown.*
- **A pressure measured in bouts holds the blow coming; priced beside it, the blow counted twice**:
  its moments read the foe's phase, a blow under way's landing among them, and every Option but
  the back step (its trials' own taken) added the blow's life (`Predictions.danger`) on top. In
  the Warrior mirror, in reach at a foe striking, a walk, a hold at reach's edge and a punch were
  priced 7 to 8% of a life taken against about 3% given, the back step 3.9% against 2.0%; a sway
  read 4 points better than the rest where it was 1. With the measured pressure holding it
  (`ExchangePredictor.danger`) they read 0.7 to 0.9 of what they get, and the old pricing scored 0.503
  (0.451 to 0.556) against the new on `warrior-drawn`. A cover is priced as a hold there; it was
  chosen 5 times in 45,000 decisions. *Shown.*
- **The Option Mind's prices ran over what a fight gives**: in Warrior mirror bouts it expected
  2.4 times the life it lost in reach and 3.0 times what its punches dealt (`aee4b6342`, on one
  draw, its reader counting damage, not life). *Shown.*
- **The tail's best line prices the danger near right by range and a strike's blows about half
  again over**: the scorecard over 72 mirror bouts, each choice's price read against what followed
  over the window it was priced for (11,437 choices): taken 0.89 of what was lost (0.80 to 1.19 from
  0.5 to 2 m), a strike priced to deal 1.47 times what it gave (1.22 to 1.35 in reach, 2.2 at 1 m,
  9 at 1.25 m: the written form prices blows that do not land at the reach's edge), a stomp at a
  downed foe 12 times (17 choices). Each choice is read for the share of its window it held, a
  Mind choosing again within a fraction of a second. *Shown.*
- **The tree chooser at 100 runs costs about twice the step budget**; fewer runs fit it and stand up
  from fewer falls (`7f562d22`). Of a bout of the tail's best line, deciding is 38.7% and the search
  31.1%, its leaf 97% of that: predictions 49% of the search, making the states a model leaves 17%,
  the price 14%, the tree's own choosing and backing up 1.5%. So a change to how the tree chooses
  is judged on strength, not speed. With the fitted leaf the leaf's trees were a third of a bout
  until they were walked from typed arrays (7dace5cec), 9.3% after. *Shown.*
- **A whole-fight learned policy (PPO, NEAT, evolution, cloning) never passed a bar against a
  designed mind**; learning won only on single skills (`58afe766`, `c83e592d`). Shown on the earlier
  golem physics; untested on Rapier. *Repeated.*
- **A rating that a health lead at the time cap can win measures not falling and static blocking,
  not fighting**: the embodied policy, the arena path fighters (591 of 600 at the cap), the
  10-hour tournament (65 %), Vanguard, the Option Mind twin match (88 of 120 drained, `57874d73`).
  Fight quality reads wounds dealt and is watched. *Repeated.*
- **Mirror and self-play pools rank a mind by its own shape**: the league-trained mind first in
  mirrors, 13th of 14 on the game's pairs (`87b74cb6`). A mind is read against the bodies and minds
  the game draws. *Repeated.*
- **An act read by a written form, its weights fitted to its trials, plays better than its
  nearest trials**: each outcome a quadratic in range and straight in the start's velocity, by
  least squares (`formReading`). Held out it erred as the ten nearest or less on every Warrior
  profile; against the nearest trials 0.559 (0.503 to 0.615) on `warrior-drawn`, a bout 26%
  faster; the game's (`bc643f6d7`, `ba17ae71c`) until each skill's predictor replaced it
  (`f1c8feeda`), and kept as the reading tool's baseline until the profiles were deleted.
  The same answers kept by a start rounded to a cell, a coarse table, ran 12% faster and lost,
  0.451 (`5a85cb5f1`): removed, no Mind taking it. *Shown.*
- **An act read by its skill's predictor, one fitted over every body's trials, fights better than
  its written form, the value, the prior and `brings` fitted again on its play**: the written form
  widened (`src/skills/framework/predictor/`, `research/skills/predictors.mjs`), each number, and
  each level of the phase, both postures, the limb and which limbs hold, moving the curve and
  bending it in range; it reaches as far as its trials began. Held out on the man's drill trials,
  every quantity within twice its standard error of the forms' but the ways up's seconds, 0.25 ±
  0.12 worse over 66 trials; on the mirror's record, 44,889 strikes, dealt 0.0530 RMSE against the
  forms' 0.0594, and it answers every strike, where the profiles left 1,766. 83 KB where the
  profiles were 8.1 MB a copy, the first step 193 ms against 843. The foe's strikes read by it too
  (`predictedFoe`), each with each limb that holds as on a body it was fitted on, as one by their
  mean. Installed (`f1c8feeda`): against `option-original` over the 288 bouts of `warrior-drawn` 0.813
  (0.764 to 0.858), where the forms' Mind scored 0.747 (0.694 to 0.799), paired 0.066 ± 0.034.
  Played under the `brings` fitted on the forms, its mirror held in 82% of decisions, `brings`
  reading a standing hold as dealing 0.124 a run against 0.0005 dealt. *Installed.*
- **A predictor fitted from forks of fights reads better than one fitted from the drills'
  profiles, on every skill the Warrior's mirror holds**: each fork of a bank's fight state, every
  Option on offer there held to its exit (`research/minds/fork-bank.mjs`), a row; fitted as the
  profiles' were (`research/skills/predictors.mjs`). Held out by state on the empty-handed
  mirror's 31,884 forks (`adfba534e`), forked less in place: the punch dealt −0.00061 ± 0.00006
  (the one in place read it 0.019 of a life bar high), done −0.038; the back step every quantity,
  seconds −0.097; the kick done −0.52, dealt +0.00005 ± 0.00002, at its forks' mean; flatten done
  −0.89; the low kick, from the mirror of a Warrior holding it (6,094 forks), done −0.47, dealt
  −0.0072. Fitted on the Mind's picks alone, the punch's done read 0.20 high: a Mind picks a
  strike where it did well. A skill the Warrior lacks is forked from a matchup whose fighter holds
  it, its Minds warm, not added cold at each state. On the hub, Tuned fighters reading them rated
  below their originals (7-0-15) until what Options bring was measured on their prices, then
  even (11-0-11, three of them); the imitator 13-0-9, the outcomes learner 82 points higher.
  Installed with the profiles deleted (`2a3f30b39`); the club's bonk and the rat's bite, which no
  bank forks, keep the predictors their profiles fitted. *Installed.*
- **Initiative, a blow now worth more than one later, fights as the game's Mind and does not
  unlock the back step**: life dealt counting less by a rate a second the later in a line it
  comes and more sooner, scaled to count as itself over the horizon on the mean; life taken as
  itself (`ffc71efcc`). Unscaled, life dealt fading at 0.2 a second made every trade
  worth less than waiting: two Warriors waited out every bout. At 0.1 against the game's Mind,
  the Warrior empty-handed: the match 0.531 (0.451 to 0.615) on `warrior` and 0.451 (0.396 to
  0.510) held out on `warrior-drawn`; on the scorecard's 72 bouts, standing silent 4.3% against
  5.4% (paired -1.1 points, -3.4 to 1.3) and 0.40 falls a bout against 0.19 (paired 0.21, -0.03
  to 0.49), every bout a knockout. With the back step on both sides it met neither of its bars:
  0.517 (0.434 to 0.597) won, and standing silent 16.2% against 8.1% (`c6c3d95fb`). At 0.03, 0.2
  and 0.3 neither: the mirror with the back step on both sides against without, 72 gaps, 12.0,
  12.8 and 11.8 points more silent (the least, 9.0 to 14.5) where unset is 14.5 (11.2 to 17.7).
  Removed, no Mind taking it, then restored on the owner's word (2026-11-20), unset, the leaf fitted
  to what followed weighed by it too. *Shown.*
- **A Mind that can sway back chases its foe**: two Warriors with the back step stand silent 20.2%
  of a bout against 7.2% without it (216 gaps, paired 13.0 points, 11.1 to 14.9, at `9b0fcc618`),
  nearly all of it 1 to 2 m apart, walking in on a foe that sways back from it. About 3.7 of those
  points were a written form reading a start within its trials' span: a start closing or parting
  faster than any trial priced as if no faster, and weighed by where it stood in the window and
  how the bodies stood (`e1d6b1d7d`); read as asked, 16.6% against 7.3%, 9.3 points (7.6 to
  11.0; `76f63b6ec`), the scorecard's Mind as before. None of these moved
  it past its spread on 72 of the gaps: Initiative from 0.03 to 0.3 (above); the measured pressure
  read at a foe down or rising (13.7 points) or past the range it measured (15.0), both priced
  nothing before; and the falls, more with it (0.68 a bout against 0.35), carry about 1.8 of the
  points. *Shown.*
- **The search's runs buy no strength between 50 and 300, and 25 begins to cost it**: the game's
  Mind at 300 runs against itself at 100, about 0.473 (0.435 to 0.511) over 576 bouts held out; at
  50 against 100, about 0.507 (0.472 to 0.542), its deciding step's 99th percentile 1.8 times
  less: the game plays 50 (`RUNS`; the empty-handed man 10 since, below). At 25 against 100, about 0.464 (0.425 to 0.502), its 99th a
  third less again, its mirror standing silent 18.8% (16.0% at 50): about three and a half points
  for the speed, left to the owner. *Shown.*
- **A prior from each Option's one step does not make the search stronger**: PUCT below the root
  (each Option's prior its one step's worth at the state, a softmax in units of their spread;
  AlphaZero's bound), the root as it was, at 50 runs: about 0.515 (0.479 to 0.550) over 576 bouts
  held out against the game's Mind, its mirror knocking out within 60 s in 93.1%. *Shown.*
- **A prior fitted to where searches' runs went does not make the mean's search stronger**: PUCT
  below the root guided by the move prior (Prior "Fitted to runs", 7f7b33aff; boosted trees over a
  state's lines, 2.482 nats a root held out against the price's 2.629), on the fitted mean at
  initiative 0.3 at 50 runs: 0.496 against the tail's best line over 576 bouts held out, below the
  same Mind without it (0.646), and head to head against that Mind 0.313 to 0.405 at exploration 1
  to 8. An even prior reads the same, and on the best line PUCT and UCT tie (0.503): the loss is
  PUCT spending a thin state's runs unevenly under the mean backup. A search costs three times
  as much. *Shown, then removed: the priors and the prior asset are gone from the game, the fit
  still read by research/minds/move-prior.mjs.*
- **A prior that reads no Option's kind ranks what the selection takes far better than the
  price**: the action prior (`ActionPrior`, `assets/minds/action-prior.json`, fitted by
  `npm run measure -- <entrant> --fits prior`; `research/minds/prior-fit.mjs`), boosted trees over a
  root's state as the fitted value reads it less its features that read a kind and each Option
  weighed there as its model prices its first step (open, seconds, dealt, taken, price, the price
  less the best, dealt and taken a second, how far its end leaves the body from where it stands and
  from the foe, how many are on offer), a softmax over the root's. Fitted on the Warrior mirror's
  record (814,366 roots by target, a fifth of the conditions held out): to the Option the
  selection took, 1.803 nats a root held out against 2.509 for a softmax of the price and 2.605
  uniform, the taken one its likeliest at 40.9 % against 24.0 % (2 to 4 on offer, 0.627 nats and
  83.2 %; 31 and more, 2.558 and 28.3 %); to where the search's runs went, 2.204 against 2.362
  and 2.445, the runs' own entropy 1.880. *Shown.*
- **PUCT guided by the action prior beats the game's Mind, and plays the keep's Mind even**: the tree's runs
  guided by the prior (`prior`, `treeSearch`: past the root's first runs, each Option's bound its
  worth, an untried one its state's leaf, and exploration times its state's spread of worths, its
  chance and the root of the state's runs over one more than its own), `option-tuned` otherwise as
  it is, over 29 units of `warrior-drawn` at `4a006629c`: the prior of what the selection took
  0.621 (0.500 to 0.724), margin 0.159 (0.060 to 0.259), knocking out within 60 s in 58.6 %;
  of where the runs went 0.603 (0.466 to 0.741), margin 0.128; that with a state's mean weighing
  its lines by the prior's chances 0.569 (0.431 to 0.707), margin 0.044. In full,
  the prior of what was taken scored 0.619 (0.555 to 0.678) over 118 units, margin 0.115 (0.060 to
  0.167), knocking out within 60 s in 54.7 % of bouts, at the same thinking (2.03 s a simulated
  second, both sides); and against the Mind that kept its target (before `c7a1fe364`) 0.483 (0.416
  to 0.546) over 119, margin -0.021 (-0.073 to 0.028): what letting the keep go lost, the prior
  wins back. Every body's (`prior` took), a search guided where the prior was fitted on both its
  bodies; the fingerprint moves the 25 cases of the empty-handed man's mirror alone. So guided, it
  plays as well on fewer runs: at 25 against itself at 50, 0.481 (0.419 to 0.547) over 129 units,
  margin -0.024; at 10, 0.496 (0.444 to 0.548) over 135, margin 0.013 (-0.037 to 0.060), a bout of
  one side at 10 and one at 50 taking 1.84 s a simulated second against 2.03 at 50 each. The
  empty-handed man searches 10 runs (`option-tuned` `runs`), his mirror's searches guided.
  Refitted on its own play (the measuring bouts played again at `3ba714a06`, the newest play
  counting double), the prior read its held-out takes at 1.554 nats against the asset's 1.613
  (1.803 on the old Minds' play): too little to move a match, so not written. Its exploration
  other than the tree's own 1 (`exploration`, `EXPLORATION`), 10 runs, against the game's Mind over 29 units each:
  0.5 scored 0.431, 2 0.466, 4 0.466, 8 0.440, each margin under 0 (-0.051 to -0.076): the
  tree's own holds. A search runs at least once each line at its root (`treeSearch`: as many
  runs as the root has lines, where that is more), so at 10 runs most of its runs are the root's
  first, and the prior guides the few past them. Those few count: at 1 run, the root's lines
  once each and no deeper, it scored 0.391 (0.335 to 0.447) against 10 over 117 units, margin
  -0.113 (-0.165 to -0.063), knocking out within 60 s in 28.2 % against 34.2 %, at the same
  wall time a simulated second (1.58 s, both sides). At 10, the state's mean weighed by the
  prior's chances scored 0.507 (0.457 to 0.553) over 141 units, margin 0.016
  (-0.016 to 0.046). The empty-handed man is offered every Option kind that fits him (all but
  holding at a place, which no Mind offers), one skill of each: 27 Options in his mirror's
  record, up to 35 lines at a root; so he is the wide body the plan named. A guided run taking an
  Option no run has taken as worth its state's worth so far, not its leaf, scored 0.486 (0.444
  to 0.528) over 144 units, margin -0.023 (-0.056 to 0.008). The prior of where the runs went,
  the mean weighed by the prior's chances and the untried Option's worth so far were removed on
  the owner's word (2026-11-30): the prior of what the selection took is the one that guides a
  search. *Installed.*
- **At 10 runs the search is a one-step read wherever 10 Options or more are on offer**: 2,802
  searches of three 40 s bouts of `option-tuned`'s empty-handed mirror, each root read by a probe
  put in `treeSearch` for the run and taken out. With 10 Options or more at the root (78 % of
  searches, a median 27, 82 % of them walks) no run went past its first Option, and the pick was
  the best of each Option's ends weighed by their chances, each worth its leaf, in 99.5 %. The
  ends are near certain as modelled (the likeliest's chance a median 1.000, a tenth under 0.986),
  and the kept lift was not zero for 1.1 % of the Options that had one. With fewer than 10 (22 %:
  a guard and a hold alone in half, a brace with ways up and regains in most of the rest) 18.5 %
  of runs went deeper, up to 8 Options, the ends uncertain (a way up 0.70 to 0.30), and the pick
  was not the one-step read's in 15.7 % (another kind in 6.5 %, mostly a way up for a brace or a
  regain). *Shown*, on three bouts.
- **Where a body goes is read worse from its Options' models, by the prior or by what it took,
  than from its velocity**: over 111,021 held-out roots of the mirror's record at `3ba714a06`
  (`research/minds/prior-placement.mjs`), the body's place 0.5 s on is a median 0.083 m (mean
  0.098) from its velocity kept 0.5 s (`carry`), 0.106 from standing, 0.164 from its Options each
  moved along its first step to its likeliest end and weighted by the prior's chances, 0.193 from
  the prior's likeliest, and 0.204 from the Option it took; 1 s on, 0.160, 0.192, 0.217, 0.248 and
  0.248. The body decides again every 0.1 s, so no one Option's path is the way it goes. A foe
  moved by his Options weighted by the prior (step 8) would be placed worse than `carry` places
  him. *Shown; not built.*
- **Where the foe goes is read better from the state than from his velocity, and plays even**:
  boosted trees over the state alone (the fitted value's features that read no Option on offer,
  and both bodies' velocities along the line between them and across it) fitted to how far the
  foe had moved 0.25, 0.5, 1, 2 and 3 s on (`assets/minds/goes.json`, `research/minds/goes-fit.mjs`),
  over 110,465 held-out roots of the mirror's record, place him a median 0.061 m off 0.5 s on
  against his velocity kept 0.5 s's 0.083, 0.125 against 0.159 1 s on, 0.342 against 0.414 3 s
  on. A search moves him along that path, read once from the first state that places him, as a
  line's seconds add up (`placing`, `predictions.goes`). Against `option-tuned` as it was it
  scored 0.524 (0.465 to 0.587) over 144 units of
  `warrior-drawn` and 0.500 (0.431 to 0.569) over 72 of `warrior`, margin 0.039 (-0.025 to
  0.101), on trees 300 rounds deep 6 (6.7 MB); trees of 200 rounds, depth 5 and
  400 roots a leaf read the same held out to a millimetre at every horizon in 2.4 MB, and those,
  installed, scored 0.500 (0.434 to 0.559) over 144 units of `warrior-drawn`. *Installed.* On
  the mirror played again by the game's Mind at `c7a180243`, the going in place reads 0.25 to
  1 s on as well as it did (0.076 m off 1 s on, the velocity 0.091) and 2 and 3 s on worse than
  the velocity (0.378 and 0.537 m against 0.174 and 0.243): that Mind's foe moves less. Refitted
  with that play (0.144 and 0.204 at 2 and 3 s), `option-tuned` scored 0.726 (0.677 to 0.774)
  against `option-original` over 144 units of `warrior-drawn`, where the going in place scored 0.778
  (0.726 to 0.826): no better, so not written.
  Installed, the empty-handed mirror under `option-tuned` threw no blow in 30 s from the Arena's
  4 m start, nor from 5 m (from 2.7 m 34, from 3.5 m 111; with the going off, 79 from 4 m). The
  going was not what held it: the value and `brings` of then, fitted on play before it, valued a
  hold at 0.43 to 0.58 and every walk in at 0.31 to 0.36 at each of its decisions in the first 3 s.
  Fitted again on play with each skill's predictor (`f1c8feeda`), the mirror lands 162 blows in
  30 s from 4 m, the first at 2.7 s; with either file of then put back alone, 72 or 99 (the
  prior's makes no difference), and with both, none.
- **What an Option takes is priced right on the mean and reads little root to root**: over 81,040
  held-out roots of the mirror's record at `3ba714a06` where a standing body ran an Option
  (`research/minds/pressure-read.mjs`), the life its line priced it as taking (the blow coming and
  the foe's pressure, `pressure` measured) over its own seconds (at most 3 s) against what it took:
  0.0167 against 0.0148, correlation 0.347; a walk 0.0075 against 0.0070 (correlation 0.093), a
  strike 0.0391 against 0.0387 (0.215), a hold 0.0063 against 0.0079 (0.320), a guard 0.0795
  against 0.0572 (0.126). Trees fitted to it from the state alone (the fitted value's features
  that read no Option on offer) and the line's own numbers read it at 0.433, a walk at 0.295 and
  a guard at 0.265 with its mean right (0.0560): the price leaves much that the state says.
  *Shown.*
- **Every Option dealing and taking what the record's dealt and took while one ran, each its own
  line, beats the game's Mind; either alone plays it even**: each Option's price as a search reads
  it (`brought`, `SearchSpace`), its dealt and taken read as boosted trees read the life a standing body
  dealt and took each second the Option it ran ran on (until it took another or went down, no
  longer than its seconds), from the state alone and the Option's own price, seconds and end,
  times its seconds (`brings` measured, `assets/minds/brings.json`, `npm run measure -- … --fits
  brings`; never its kind or name). Held out, over the seconds each ran on: taken 0.0037 against
  0.0034, correlation 0.284 (as priced 0.0039, 0.130; a guard 0.0083 against 0.0056, priced
  0.0130); dealt 0.0041 against 0.0039, 0.380, where the price read 0.0007 and -0.002: a blow's
  life lands after its strike has handed on, so a walk is read to deal (0.0043 against 0.0041)
  where its model says none. Against `option-tuned` as it was (at `6914f12a7`) over `warrior-drawn`:
  `brings` measured alone 0.511 (0.449 to 0.573) over 137 units, margin 0.016; Options made on one
  model searched apart alone 0.489 (0.431 to 0.544) over 137, margin -0.010; both
  0.581 (0.515 to 0.642) over 132, margin 0.069 (0.015 to 0.120), knocking out within 60 s in
  48.5 % against 34.5 %, at 1.74 s a simulated second against 1.64 for the two Minds apart. The
  both were found by mistake: the measurement first wrapped each Option's model in one of its own
  (`fc1166215`), which the search's sharing of a model's line keys on, so it searched each apart;
  that read 0.575 (0.512 to 0.632) over 144, and moved the man's fights against the woman, where
  the asset reads nothing. Read over each Option's whole seconds instead, which counts what the
  body did after it, the taken alone (`3ba714a06`'s record) played even, 0.511 (0.453 to 0.569)
  over 137. Both are every body's (the settings every body shares: `brings` measured, read where
  it was fitted on both bodies, and each Option searched as its own line, the one way since the
  one-line search was removed on the owner's word, 2026-11-30). *Installed.*
- **A lying body's Options dealing and taking what the record's did, on trees of their own, play
  no worse and price far truer**: the measured bringing read where the body lies too, its span
  ending where the Option changes or the body gets up, on trees fitted apart from a standing
  body's (`lying` of `assets/minds/brings.json`; the standing trees as they were, byte for byte).
  Held out, a way up was priced to take 0.0206 a second against 0.0013 taken, correlation 0.235,
  and its trees read 0.0013, 0.326; a brace 0.0092 against 0.0007, its trees 0.0013; what a way
  up deals, priced none, its trees read at correlation 0.495. Against `option-tuned` as it was at
  `6914f12a7`: 0.577 (0.518 to 0.636) over 136 units of `warrior-drawn`, margin 0.088, and 0.611
  (0.528 to 0.694) over 72 of `warrior`, margin 0.065, where reading a standing body alone read
  0.581 and 0.576. One set of trees for both instead read 0.508 and 0.542, though no less true
  held out on a standing body: its standing trees were another draw. *Installed.*
- **A foe is read to throw a strike only from a posture a trial of it began in** (`begunIn`,
  `predictedFoe`; `20c0c27b8`). A predictor holds a level only for what its trials varied, and
  no strike's trials began with its striker down, so asked of a foe on its back it answered as
  of one standing: the Warrior's Mind read a Skeleton lying braced as dealing 0.06 to 0.13 of a
  life a second anywhere within 2.4 m, and stood and held at 57 of 59 of his decisions from 80 to
  100 s of the hub's bank of that matchup. With the rule a foe on the ground is read to throw
  none, every body and every strike alike; a blow already coming is read at the posture its
  striker is sensed in, so a lying foe's limb closing on the body is priced at its real closing
  speed (`0bff55ea1`). On the low kick's task the Mind holding the kick then
  began one of its Options in 188 of 196 forks against the Skeleton, where it began one in 5 of
  192, and its fights read the same: holding the kick 0.0022 ± 0.0021 ahead at 240 states,
  -0.0002 ± 0.003 against the code before at the 181 both read. The target's posture is not
  held to that rule: a predictor is read along its levels at whatever posture the target is in,
  and where no trial began at it the predictor answers as of the postures its trials did begin
  at. Under the profiles a strike was read only at the pair of postures it was measured at, and
  that played even: 0.566 (0.503 to 0.628) against `option-tuned` as at `6914f12a7` over 144
  units of `warrior-drawn`, where a guess in its place read 0.567. *Shown.*
- **The game's Mind against itself before its rebuild by measurement** (`option-premeasured`: the fitted
  leaf, the foe carried on, ten looks a second, nothing the rebuild measured), both on the game and
  the assets at `c3b4f64cf`, so its code and its assets are today's: `option-tuned` scored 0.847
  (0.806 to 0.885) over 144 units of `warrior-drawn`, margin 0.401 (0.359 to 0.443), knocking out
  within 60 s in 61.5 % of bouts against 4.5 %; and 0.750 (0.681 to 0.819) over 72 of `warrior`,
  margin 0.293 (0.225 to 0.362), knocking out in 56.3 %. Each against itself over a fifth of
  `warrior-drawn`, 1,463 ms a simulated second against 1,481, the world's step and both minds.
  Part of it is the rate: at 10 Hz the Mind before lost 0.344 to itself at 60. Read again at
  `5959a6019` (the roll back forked, the stances by numbers, every added variation forked): 0.851
  (0.813 to 0.889) over 144 units of `warrior-drawn`, margin 0.402 (0.359 to 0.444), knocking out
  within 60 s in 63.9 % of bouts against 6.6 %; and 0.813 (0.750 to 0.868) over 72 of `warrior`,
  margin 0.338 (0.276 to 0.398), knocking out in 58.3 % against 8.3 %. Each against itself at
  `716563541`, over two fifths of `warrior-drawn` one after the other on a quiet machine: 1,581
  and 1,677 ms a simulated second against 1,374 and 1,418, so 15 to 18 % dearer, where the first
  reading had them even. A simulated second's cost is the fight's as much as the Mind's: at 10 Hz,
  as the Mind before senses, `option-tuned`'s mirror cost 1,834 and 1,966 on the same fifths, and
  it scored 0.436 (0.382 to 0.491) against itself at 20 Hz over 144 units, margin -0.046
  (-0.090 to -0.002), knocking out within 60 s in 21.5 % against 28.1 %: dearer and weaker. Profiled
  over 40 s of one mirror bout, the measured models read at each state of the search take the
  most: the boosted trees 11.4 % (the bringing's two of 300 trees at each Option and state 7.1,
  the walk times 2.5), the profiles' nearest trials 7.8 %. The bringing fitted at a third of
  the rounds, three times the rate, reads a little less true held out (the correlation of what an
  Option deals 0.165 against 0.184) to save at most about 5 % of a bout: a cheaper copy, not
  kept. The search's runs are not where the time goes either: `option-tuned` at 20 runs a decision
  against itself at 10, over 144 units of `warrior-drawn`, cost 1,827 ms a simulated second
  against 1,833 and scored 0.491 (0.443 to 0.540), margin -0.031 (-0.065 to 0.003), knocking out
  within 60 s in 12.2 % against 15.6 %: even, so a walk dropped on one run (the low attack's
  plan) is not what a second sample would mend. *Read.*
- **At the old Mind's timings the game's Mind is still the stronger, and still the dearer**:
  `option-tuned` at 10 Hz searching every 0.2 s, as `option-premeasured` does, scored 0.684 (0.628 to
  0.740) against it over 144 units of `warrior-drawn` at `5573cfeba`, margin 0.242 (0.189 to
  0.295), knocking out within 60 s in 52.4 % of bouts against 16.0 %. Each against itself over
  the same two fifths, interleaved, fresh: 1,803 and 1,608 ms a simulated second against 1,458
  and 1,545. Profiled over one mirror bout each, the thinking with the world's step 547 ms a
  simulated second against 375: the boosted trees 54 against 3 (the bringing's, read for every
  Option at every state the search makes, about 40 with its own reading; the walk times 16), the
  profiles' nearest trials 26 against 14, the rest the fight's own (the balance's recovery
  network 27 against 4, the bodies down more). The state's reading and features made once a
  state for the bringing saved nothing: the cost is the trees walked, one pair an Option.
  *Read.*
- **The game's Mind against its settings before what Options bring was measured**, both on the
  game and the assets at `e2519b3aa`: `option-tuned` against the same with no `brings`, `falls`,
  `ground`, `strikesTo` or `goes` (the switch, the walks, the prior and the sways as now) scored
  0.510 (0.458 to 0.563) over 144 units of `warrior-drawn`, margin 0.039 (-0.007 to 0.084),
  knocking out within 60 s in 44.4 % of bouts against 40.3 %; and 0.604 (0.528 to 0.681) over 72
  of `warrior`, margin 0.114 (0.042 to 0.183), knocking out in 52.1 % against 26.4 %. *Read.*
- **The measured Mind thinks by walking trees; a state read once for all its Options saves
  nothing**: one mirror case of `option-tuned` at `a2151597c` profiled (`node --cpu-prof`, the
  fingerprint's 1.5 m), its decisions 5.7 s: walking boosted trees 29 % of that by itself and 35 %
  once the bringing's own share is seen to be its walks, the profiles' nearest rows 10 %, the
  fitted value's reading 4 %. Each Option at each state walks 300 trees for what it deals and 300
  for what it takes, each leaf the value's, each root line the prior's. Reading the bringing's
  state once a state, not once an Option, moved no pose and thought 5.66 s against 5.73: the
  walks are the cost, so thinking shrinks with fewer or shallower trees, not with less reading.
  Not kept. Nor are the bringing's trees larger than their truth needs: fitted with a third of the
  rounds (100 at 0.15), or 100 at depth 7, they read every kind a little less true held out
  (taken by a strike 0.297 and 0.317 against 0.331, a lying body's taken 0.239 and 0.192 against
  0.249). *Shown.* Profiled again at `ae9dfe934`, the same case (27.7 s with its start): the
  decisions 32 % of it, the tree search 26 %, the Options' models 19 % (what each brings 8.3 %, a
  walk's 6.9 % of which its measured arrival 3.0 % and its falls 1.3 %, the ground's 3 %, a
  strike's 0.7 %), the leaf 5.9 %, where the foe goes 0.3 %; the trees' walk alone 8.7 %, in
  typed arrays already.
- **A state worth the mean of its lines, its leaf fitted to what followed, a blow now worth more,
  beats a state worth its best line on the tail**: the tree chooser's fitted leaf, each state worth
  its leaf once and each line by its runs (`best` 0), at aggression 4 and initiative 0.3, at 50
  runs: 0.646 (0.606 to 0.686) over 576 bouts held out against the tail leaf's best line, its
  mirror knocking out within 60 s in 81.0% (91.2%). By the owner's word, the empty-handed man's
  default since e5eacbb22 (`DEFAULT_BODIES`, by his model and what he holds), the body it was measured on. Every
  other body but the rat kept the Mind before it then (`option-original`; `option-standard` now,
  below): off the empty-handed man its
  fitted models stand aside (`fittedOn`), and the mean backup with initiative 0.3 on the tail's
  leaf knocked out in 0.0% on the Warrior. The rat (steadiness 25 %) plays `option-aggressive`,
  each state worth its best line at aggression 5 and initiative 0.3: against the empty-handed
  Warrior in the tournament's `gaps` it took 0.395 (0.323 to 0.470) of his life by 60 s, at least
  1 HP in 40 of 48 bouts, its pressure tables measured on its own bouts (38 of 48 on
  `option-base`'s), against `option-base`'s 0.238 and 29 of 48 and `option-original`'s 0.119 and 8. Without
  initiative it read 19 of 44; at initiative 0.6, 32 of 46; at aggression 4, 36 of 46. *Shown.*
- **A line priced against the foe's replies as well as the foe standing is as strong and quicker
  to a knockout**: each root line worth the mean of a tree search's price with the foe standing and
  with the foe running each reply over the line's first step, a foe of the body's build
  replying as the body's own lines move it, reversed. One reply, the foe closing:
  0.513 over 1,152 bouts against the Mind above, 88.4% of mirrors knocked out within 60 s (81.0%),
  its step's 99th percentile 17.89 ms (17.38). Two: 0.498 over 576, 90.7%, 20.63 ms. Four: 0.513
  over 576, 93.5%, 20.68 ms. (Before the trees were walked from typed arrays, 7dace5cec: 23.01,
  32.56 and 44.26 against 17.45.) By the owner's word, one reply was the empty-handed man's default
  from f53f66070 until `option-tuned` (below). The reply search and the presets that ran it were
  removed on the owner's word (2026-11-30); the Mind above stays pickable (`option-base`). Each
  reply's search
  cut to a share of the own search's runs, so more replies cost what one does, waits: four at a
  quarter, about 0.444 (0.403 to 0.485) against one reply over 576, 47.2% within 60 s; two at a
  third, about 0.460 (0.419 to 0.501), 62.5% (removed, 3717fb776). Each Mind's own bouts give its
  step's 99.9th percentile as noise (89 and 129 ms for two and four); timed at the same roots
  instead (7,418 decisions of the default's mirror, each search in turn), a decision's search at
  the median, 99th and 99.9th percentiles: none 3.3, 7.3 and 11.8 ms; one 6.7, 15.5 and 20.9;
  two 9.3, 17.0 and 23.3; four 14.6, 29.4 and 45.7. *Shown.*
- **More runs under the mean drift a state's worth from its leaf toward an even pick of its next
  Options, and play worse**: the Mind above at 100 runs against itself at 50, 0.368 (0.309 to
  0.431) on 288, as the tail's best line was at 100 (0.451). The chosen line is about two Options
  deep at 25, 50 and 100 runs (1.98, 2.05, 2.06): the tree is wide, and more runs go to its
  breadth. A root Option's worth less its leaves' falls with its runs (-0.11 at 2 to 3 runs, -0.38
  at 32 or more, at 100), more than the 0.05 the root's Options differ by: below the root each
  Option is tried once first, so a well-run state's mean nears an even pick of what follows it.
  None of these recovered it: the mean counting each line past its first run (0.330 at 50 runs,
  0.417 at 100, against the Mind above), the leaf weighed as 3 or 6 runs (0.392, 0.319 at 100),
  the best line's weight 0.5 (0.319, 0.285). The first two were removed in the settings' tidy-up
  (2026-11-22). Untried: the leaf's optimism read directly, a state's leaf against what its bouts
  brought, by its depth. *Shown.*
- **Truer own-body models do not make the Mind play better**: a walk starting at its speed along
  its way, and a sway leaving the body where its own steps took it (not where its trials ended,
  the trial foe walking in), cut walks' median placement error from 0.066 m (standing) to 0.053 and
  the back step's bias from -0.241 to -0.058. That Mind read 0.434 (0.378 to 0.490) against the
  Mind above on 288. The walk's start alone kept the body to the back step at 8,973 roots and ran
  57 of 144 mirrors to 60 s. A leaf fitted to that Mind's own 432 bouts played it at 0.372 on 288;
  one fitted to the Mind above's rows of the same bouts read 0.440, so the leaf learned from the
  weaker play. The objective tuned again on the truer models (aggression 2 or 5, initiative 0 to
  0.6) reached 0.488 at best. Why: each old error stood in for the foe walking in, which a line's
  states leave out (the foe stands where it is). The old back step expected the range to close
  0.24 to 0.33 m where it held, and the walk's whole-speed start charged a stance gait's lag going
  away. Made true, nothing carries the foe's approach, and a start at the speed along the way
  (`along`, removed on the owner's word, 2026-11-30), forgetting a body going away, priced a
  braced walk 0.50 s ahead of the run there, where walked it was not ahead
  (`research/runs/movement-fault/`). On draws 9 to 14 against the Mind above, the truer models
  read 0.396 and with the foe carried 0.5 s (`carry`) 0.479 (0.417 to 0.538); carry gave the Mind
  above itself none (0.524), and 1 s read 0.444. A start going on away for the gait's lag
  (`signed`) read 0.458 alone, `along` 0.465 (`1c7e0a2df`). Signed, own sways and carry 0.5
  together read 0.451 on draws 9 to 14 and 0.497 on 3 to 8: level with the Mind above, not
  better. With walks braking for the place (`30fc95f23`) they read 0.542 (0.483 to 0.601) on 3 to
  8 and 0.462 (0.406 to 0.517) on 9 to 14, about 0.50 pooled. Level, correct models win the tie:
  they were the empty-handed man's Mind (a preset removed with the reply search), and are in
  the one that is (`option-tuned`, below). Its bar 2 is 80.1 % of bouts knocked out
  within 60 s against the Mind above's 88.4 %, 1.20 downs a bout against 0.75, and standing
  silence 12.5 % against 14.2 %. At the same roots its step times the same (5.8 against 5.7 ms
  median) and allocates the same; in its own bouts it allocates about twice as much a step, from
  the states it plays into. Untried: a second round fitted from a Mind level with the game's.
  The leaf was removed in the settings' tidy-up (2026-11-22), the Mind above with the reply
  search (2026-11-30). Its extra downs, read over 40 mirrors each
  (`research/runs/movement-fault/falls/`): it falls 1.22 a bout against 0.97 (16 against 15 with
  a blow in the 1.5 s before, 23 against 16 with none; those are not read to a cause). Over all
  blows taken standing the two fall
  alike, 36 of 512 against 34 of 523, but a blow mid back step fells it more: 10 of 84 down
  within 2 s against 2 of 51, the stance's catch stepping a second or more as the body runs back
  to 2.3 m/s. The blow's size does not tell (7 % of the smallest, 10 % of the largest); the speed
  it leaves does (0.50 m/s against 0.26 for those that stood). It is the stance's limit under a
  push (Travel, above), met more often: this Mind is struck mid back step 122 times against 69. The rows are kept in
  `research/runs/foe-placement/` and `research/runs/fitted-value/corrected/`. *Shown.*
- **Two sides deciding a fifth of a period apart lean a mirror to one**: over 7,425 saved match
  bouts the right side won 0.542 (z 7.2), and the same Mind on both sides 0.541. The chooser's
  rethink phase (`Deciding.phase`) had the right decide 0.618 of a 0.2 s period after the left
  (12 to 15 steps). Swapping the phases leaned it to the left (0.465), and both at one phase read
  0.507 and 0.486; enlisting the right first did not move it (0.573). Since 3bdd5b168 every body's
  periods start at one time, the mind's step offset alone keeping two bodies on neighbouring
  steps: the right 0.479 on 288. The duel's mean step rose from 1.77 to 2.17 ms, the crowd's fell
  from 30.5 to 21.3, and a page drops no frame it did not before. Why a stagger leans, and to which
  side, is not known. *Shown.*
- **An open Option's model asked once a state saves no time worth reading**: a held leaf asks the
  same answer about nine times (436 asks on 56 pairs a search), yet kept per state it read a
  99th-percentile step of 16.59 ms between the unchanged code's 17.51 and 16.66 in one quiet
  session. *Shown.*
- **A kept branch has little to keep**: searches come every 0.2 s, mid-Option; of the previous
  tree's runs, 8.5% and 20.6% (two mirror bouts) lie under states the new tree's same Option
  reaches near, before those are priced again for the new path. Not built. *Counted.*
- **A search that starts from its last decision's worths wins by fighting less**: each Option's
  worth at the last root kept as as many runs, fading by half each 0.5 s (a warm start), won
  0.635 (0.580 to 0.691) held out at the same runs, but silent 16.2% of a bout against 9.4%: an
  Option worth more at the last root stays chosen. Unset (`c1cdbe73d`), then removed, no Mind
  taking it, restored on the owner's word (2026-11-20), and removed again on the owner's word
  (2026-11-30): what a warm start keeps is the lift below. *Shown.*
- **A warm start that keeps only what its search found past each first step wins**: the whole
  worth kept (`keeps` 0.5 on `option-tuned`, 2026-11-28) cut the gait flips 4.5 times (3.85 to
  0.86 a side-second) and lost, 0.446 (0.373 to 0.510, 102 units): a line's first step, priced
  afresh by the models at every root, was kept as it stood at the last, and before a fall the
  kept side ran a line a cold search would leave about twice as often. Kept as its lift instead
  (`keeps`, `liftOf`: the worth of the states its ways of ending lead to less their
  leaves'), each first step run afresh before its lift counts, it won 0.565 (0.496 to 0.630, 115
  units), knockouts within 60 s 50.0 % against 35.7 %, at the same 50 runs. Every body's,
  installed in the shared settings (`option-standard`): on 58 bouts of `warrior-drawn` against
  `option-tuned` before it, 0.552 (0.431 to 0.672), knockouts within 60 s 43.1 % against 37.9 %.
  *Shown.*
  At 25 runs it played even with `option-tuned` at 50: 0.524 (0.460 to 0.588, 125 units). *Shown.*
- **Between punches the body stands outside the punch's window, and braking is not why**: half
  of the time `option-tuned`'s mirror stands within 1.5 m of its reach (49.6 %, 8 bouts) it begins
  no strike for a second or more, a walk to the punch's window running between punches. The
  punch's limb reads "position" at every such decision: the window's along band is 0.20 m deep,
  the body a median 0.08 m too far, the window's target point moving about 1 m/s, and the walk,
  braked to close what is left in a second (`approachPace`), closing at 0.04 m/s. Braked only as
  its gait stops, at the site's pace (the walk's `arrive` "stopping": the place request's
  `drift`, `travelSpeed` stopping against it), it closed no faster (0.05 m/s), its miss centred
  on the band but spread both ways (too near 22 % to 41 % of those decisions), stalls fell to
  45.3 %, it began fewer strikes (36.9 to 30.9 a side-minute) and lost, 0.433 (0.369 to 0.500,
  109 units). A band 0.20 m deep read where the bodies stand now, as the target point moves 1 m/s,
  is the gate. Pickable, unset. *Shown.*
- **A punch's window judged at a steady point lost, the point not the one struck**: the surface aim
  re-picks its opening about 4.2 times a side-second, the window's point jumping 0.13 m on one
  segment. Judged instead at the surface nearest the striking hand, which moves only as the foe
  does (`Aimed.steady`, the strikes' readiness), `option-tuned` lost 0.307 (0.250 to 0.373, 114
  units of `warrior-drawn`): it stood for the upper trunk (342 of 406 starts) and struck the
  middle trunk's opening (275), 0.045 m nearer and 0.11 m lower. On the chosen opening's own
  segment, 0.326 (0.271 to 0.382, 144). The walk's speed, not the two nearnesses, holds it: at 92 %
  of the decisions between punches the walk is still under way 0.24 m from its spot at 0.18 m/s,
  the pace that closes the distance in a second (`approachPace`), and arrived at 8 %. Not kept.
- **A walk timed as the record's walks arrived beats its gait's braking rule**: the rule priced a
  walk as setting off at speed and braking to a stop at the measured stopping rate the whole way,
  over a way the closing foe shortens, about 1.1 s long on a punch's window, the walk arriving
  moving at about 0.2 m/s. Boosted trees for each gait, over the way to the spot, the body's speed
  along and across it and the foe's closing (`walks` measured, `assets/minds/walk-times.json`,
  `npm run measure -- … --fits walks`), fitted on the walks of `option-tuned`'s mirror that arrived
  (the same limb's strike taken next), read held-out walks within 0.28 s (run) and 0.29 s (quick
  start) at the mean, against the mean's 0.52 and 0.74. A walk so timed leaves the body moving
  along its last leg at the arrival speed. `option-tuned` so changed won 0.614 (0.555 to 0.673)
  against it over 110 units of `warrior-drawn`, margin 0.127 (0.080 to 0.177); with strikes priced
  to their exit too, 0.583 (0.526 to 0.640). Its mirror knocked out within 60 s in 85.6 % (80.3 to
  89.7) of 216 against 72.7 %, downs 1.20 a bout against 1.69; `option-tuned`'s since
  (`walks` measured). A fork that holds a walk ends it where its site
  flickers (the other hand's punch holding the trunk, the punch's height band), where the Mind
  takes it again at once, so the forks do not time a walk. *Shown.* The staggered walk was fitted
  on ways to 1.52 m alone, the Mind taking it only near its window, so a longer one was timed by
  its gait's reckoning. Its walks forked where the record has none (`walk-fit.mjs`
  `forkedWalksOf`: 600 states of the bank at `fdc8705eb`, 8 nudges, `fork-bank.mjs --only
  '^staggered to '`; 9,600 forks, the way read to the spot its model left it at, as the record's
  line keeps it), 844 of them beyond the record's span, now time it to 4.89 m: from 2 m on about
  3.7 s, the slow gait over a long way. Refitted with the record's newer plays (`c7a180243`),
  `option-tuned` scored 0.792 (0.747 to 0.837) against `option-original` over 144 units of
  `warrior-drawn`, margin 0.305 (0.260 to 0.348), knocking out within 60 s in 68.1 %, where the
  walk times in place scored 0.748 (0.694 to 0.797), margin 0.296, 63.2 %: no worse. *Installed.*
  A body standing exactly still, as at a bout's first decision, was still outside the staggered
  span, a fork's nudge moving every fork; the bank's 144 first decisions forked as they stood
  (`fork-bank.mjs --before 0 --nudge 0 --nudges 1`, 288 forks, 2.6 min), 134 more walks beyond
  the span, bring it in, so the empty man reads no walk by hand: 0.753 (0.705 to 0.799) against
  `option-original`, margin 0.292, knocking out within 60 s in 64.6 %; even with the 0.748 before any
  forked walk and within the spread of the 0.792 without these. *Installed*, a number by hand
  replaced by a measured one.
- **Walk times are read only where both bodies stand, as they were measured** (`67f110d23`,
  every body's and every foe's). Fitted on walks with both standing, they are flat past about
  1.5 m (the run 4.03 s at 1.5 and 2 m, 3.77 s from 3 to 4.5 m), since in the mirror a far foe
  walks in. Read at a body lying, a walk's way round it was scaled to those seconds: a step
  nearer was priced as no nearer and the far side as the near, and the Warrior holding the low
  kick picked a walk to a kick's window afresh about 16 times a 6 s fork (of one pick to the
  next the gait changed at 97%, the foot at 60%, the side of the body at 34%). A walk where
  either body does not stand is now timed by its gait along its way: about 9 picks a fork, a
  kick begun from 2 to 3 m in 64 of 760 forks against 19 of 840, a foot of his meeting the
  Skeleton in 32 of 1,084 against 6; the gap of holding the kick against the Skeleton +0.0027 ±
  0.001 at 322 states, where it was -0.0001 ± 0.0007. *Shown.*
- **The Warrior prices the Skeleton as a foe that out-hits him, and keeps off it while it
  stands** (read from the hub's bank of that matchup at `0a16afdb6`, 12 bouts). Before about 40 s
  the Skeleton walks at him and he backs off (a walk to the edge of its reach or a hold at 9 in
  10 of his decisions, a blow at 11 of 1,328); it is down at none of 236 decisions before 20 s,
  so before 50 s there is almost nothing low to kick. A walk in to a punch's window read -0.65
  against the Skeleton and +0.45 against a man: no fitted record of the Mind read the Skeleton,
  so its pressure was its strikes' rate, its strikes the man's, each read as thrown again the
  moment it ends, 0.06 to 0.13 of a life a second anywhere within 2.4 m, against the 0.03 to
  0.06 in 3 s inside 0.8 m bouts measured. That reach is the head punch's and the low kick's,
  whose predictors' trials began as far as 1.36 and 1.46 statures off. With every record read
  from the nearest body however far (`313c2d66c`; the pressure's entry, below), he prices the Skeleton as a man; the
  fight reading forks states banked before it, so only bouts played since can show what it
  changed. *Shown*; the fix by measuring the Skeleton's own bouts is not run.
- **An open Option held until its Mind decides again loses to one held to the horizon**, read again
  once walks were timed as they arrive and the value read by blows: at the scorecard's first
  decisions the walks in stayed above a hold and a guard (1.10 against 0.86 at 2.65 m), yet
  `option-tuned` so changed scored 0.353 (0.276 to 0.431) against it over 58 units of
  `warrior-drawn`, margin -0.119 (-0.185 to -0.051). The setting was removed on the owner's word
  (2026-11-30). *Shown.*
- **Options made on one model searched as one line win**: a walk by each navigator to a site is
  the same model (`walkModel`, `6565b9d93`), so the tree's twins tied in price yet split its runs
  and changed places by its draws. Searched as one line, each priced as it,
  `option-tuned` scored 0.576 (0.509 to 0.638) against itself over 112 units of `warrior-drawn`,
  margin 0.041 (-0.019 to 0.099), knocking out within 60 s in 47.8 % of bouts against 35.3 %.
  Searched apart they won once what an Option brings was measured (above), and the one-line
  search was removed on the owner's word (2026-11-30). *Shown.*
- **A chooser that keeps no target loses to one that keeps it its second**: the keep (`keep`, `KEEP`
  1 s) prices a running Option and those claiming what it claims at its target alone; of the walks
  to a lying foe hold cut (306 on the mirror at `df9f674d6`), it bound 2 %, the window gone at 94 %
  (the stomp's readiness at a lying trunk flipping on its height band, step to step). Keeping none
  (`keep` 0), `option-tuned` scored 0.397 (0.335 to 0.459) against it over 121 units of
  `warrior-drawn`, margin -0.077 (-0.130 to -0.029). *Shown.*
- **A running walk charged what the values miss over its best rival loses to the keep**: forked
  from 1000 states of the mirror's bank at `fdc8705eb` where a choice ran on, kept against its best
  rival that claims what it claims (`research/minds/fork-switch.mjs`), a walk the selection would
  let go (635 states, the rival valued 0.155 above it) measured -0.028 kept over 6 s: the rival's
  edge is the best of several valued with error, 0.127 (0.091 to 0.163) of it missed, at 3 s held,
  3 s once and 6 s alike; the values rank the forks' outcomes little (kept on valued, slope 0.1).
  Charging a running walk that, its target no longer kept (`switches` measured,
  `assets/minds/switch-costs.json`, `research/minds/switch-costs.mjs`), `option-tuned` scored 0.259
  (0.155 to 0.379) against it over 29 units of `warrior-drawn`; keeping none, 0.414 (0.293 to
  0.552). A fork of one choice against another measures no commitment: past it, both arms are the
  same Mind. Forked by policy instead from 1000 states with a walk running, the Mind its own for
  6 s under each (`research/minds/fork-keeps.mjs`), none measured apart from the keep: keeping none
  +0.006 (± 0.046), 0.1 while the walk has run under 1 s +0.005, 1 so +0.015, though they began
  from 3.80 walks a second to 0.94 (to another window 2.07 to 0.61) against the keep's 3.35, and
  strikes alike (0.68 to 0.70). Not installed. *Shown.*
- **No charge for letting a running Option go measures better than none, and the keep's worth is
  in where play goes, not at a state**: forked by policy from the mirror's bank at `fdc8705eb`
  (`research/minds/fork-keeps.mjs`), a strike, a way up, a brace and a back step running played
  the same to the bit under the keep, none and 0.1 while under 1 s (388 to 400 states each): the
  keep binds a running walk's target alone. From the first engagement's walk states (8 to 20 s,
  1000), keeping no target of any kind gained -0.001 (± 0.060) over 10 s, the same to the bit as
  keeping none for walks alone. Yet over the bouts it loses, 0.434 (0.357 to 0.505), margin -0.075
  (-0.142 to -0.007), over 91 units of `warrior-drawn` at `9491c1866`: 97 % of it lands by 30 s, in
  10 s swings of 0.4 or more (46 against, 21 for). Every kind measured is charged none
  (`assets/minds/switch-costs.json`), every body's in the keep's place (`switches` measured), on
  the owner's word that the general mechanism replaces the hand-set one whatever its first
  reading; the keep stays pickable. So installed, `option-tuned` scored 0.421 (0.356 to 0.486)
  against the Mind it replaced over 108 units of `warrior-drawn` at `26c410434`, margin -0.058
  (-0.118 to 0.003), knocking out within 60 s in 35.6 % of bouts against 48.1 %: what the keep
  buys lies past the forks' 6 s and 10 s, where a cost that measures it is still to be found.
  Forked so over 30 s from 1988 of the first engagement's walk states (the game at `c7a1fe364`),
  keeping none gained -0.025 (± 0.058): the fork does not resolve what the bouts do. *Installed.*
- **A walk's gait chosen inside its line at a glance loses to the gait searched as a branch**: the
  tree searching the ways of doing one thing as one line, the way
  whose first step's likeliest end its leaf values most taken at each state, picked the root's
  own best gait at 81.8 % of sites (the worker's 13 bouts at `c7a1fe364`, a mean 0.008 of root
  worth lost; the shortest step 76.7 %, the least taken 72.7 %). `option-tuned` so set scored 0.437
  (0.378 to 0.504) against it over 119 units of `warrior-drawn`, margin -0.030 (-0.087 to 0.028),
  knocking out within 60 s in 32.8 % of bouts against 43.7 %. Forked by policy from 400 walk
  states over 6 s it gained 0.032 (± 0.064), beginning 1.93 walks a second against 3.23 (to
  another window 0.44 against 0.90, another gait 1.29 against 2.14: the glance flips too) and
  0.61 strikes against 0.67. What a gait sets up past its first step, which the search sees and a
  glance does not, is worth its branch. Not installed. *Shown.* Chosen as the prior has the
  search likeliest to take it (the manner the prior gives the greatest
  chance, the chances shared among the lines kept; at a glance where the prior reads nothing),
  which was fitted on what searches seeing past the first step took, at `dbdfb4fc5` it scored
  0.498 (0.436 to 0.559) against `option-tuned` over 144 units of `warrior-drawn`, margin 0.019
  (-0.008 to 0.048), knocking out within 60 s in 12.2 % of bouts against 8.7 %; its mirror played
  a fifth of them at 1,443 ms a simulated second against the game's mirror's 1,478 (two runs of
  each, interleaved): even, and 2 % cheaper, every manner still priced at each state. Both ways
  were removed on the owner's word (2026-11-30). *Shown even.*
- **A step priced at its first run by every way it ends loses to one drawn**: a walk to a low
  attack with the foe down was dropped a median 0.10 s after it began, 5 of 2,348 reaching their
  strike (the record's plays at `c7a180243`), and where it was dropped with its window still on
  offer it had had one run, its worth that of the one way of ending the run drew. Each step's
  every end made at its first run, so a step is worth its
  ends by their chances from then on: `option-tuned` so set scored 0.451 (0.408 to 0.497) against
  it over 144 units of `warrior-drawn`, margin -0.009 (-0.030 to 0.010), knocking out within 60 s
  in 10.8 % of bouts against 11.1 %, at 2,236 ms a simulated second against 2,241: as cheap, and
  a little weaker. A draw's noise is part of what the search explores by. Removed on the owner's
  word (2026-11-30). *Shown.*
- **A walk by one navigator does not beat a walk by either**: in the open arena both navigators
  price a walk to a site the same (seconds, life taken and its spot within a centimetre at 73,978
  pairs), so each site was weighed six ways where three gaits differ (the best other gait a median
  0.061 below the walk taken), two thirds of every root's lines. By visibility alone (the walk's
  `navigation`, taken in 87 % of walks), `option-tuned` scored 0.405 (0.319 to 0.483) against it over
  58 units of `warrior-drawn`, margin -0.003 (-0.076 to 0.067), on a loaded machine: fewer twins
  give walks fewer of the search's runs. *Shown.*
- **A flatten kept off offer where the body lies on its lie already does not beat it on offer**: a
  flatten from the back goes to the back (0.08 s, every try ending there in the mirror's record),
  and was taken again every 0.1 s while the foe lay too. Once the fitted value was read by blows
  (`df9f674d6`) those loops fell from 2.38 s a side-bout to 0.57, the time lying with the foe down
  not moving to the brace. Off offer there (the Flatten Option's `already`, not), `option-tuned`
  scored 0.483 (0.455 to 0.512) against it over 121 units of `warrior-drawn`, margin -0.010
  (-0.026 to 0.007). *Shown even.*
- **A try on the ground priced as the record's tries did neither beats nor loses to its drill's
  profile and the guesses**: the guesses priced a way up no drill measured from where it lies at
  5 s, done 0.7 (a roll from the back ran 2.78 s in the mirror's record, 80 % ending on the
  front), and a regain done 0.9 (from between its feet 25 % stood, 75 % still between). Each way
  up and regain by its Option and the posture begun lying in, from 20 tries up, its seconds at
  the mean and the share ending in each posture (`ground` measured, `assets/minds/ground-tries.json`,
  `npm run measure -- … --fits ground`), the profiles' cells read within a few tenths of a second.
  `option-tuned` so changed scored 0.500 (0.459 to 0.541) against it over 97 units of
  `warrior-drawn`, margin 0.018 (-0.009 to 0.045): the guesses' errors cost no fights. Not
  installed then: its readings are of one pairing, found by the bodies' names, where the profiles
  are read by numbers. Against the game's Mind once it read what Options bring and the falls
  measured (`56a63959b`): 0.500 (0.458 to 0.538) over 106 units of `warrior-drawn`, and 0.542
  (0.500 to 0.590) over 72 of `warrior`, margin 0.041 (0.011 to 0.073); measured where guesses
  stood, so every body's, read where fitted (a roll from the back still a guess: too few tries).
  *Installed.* The brace read so too: the empty-handed man's brace while tumbling was the
  woman's profile (no drill fall of his braced), where his mirror's record holds 41 to 496 tries
  of it from each lying posture but a crouch and on all fours (from between his feet 0.51 s, 40 %
  ending on the back; from the back 0.17 s). Its tries read as a regain's are (it yields, so taken
  again it goes on; `ground-fit.mjs`), refitted with the ways up on the record at `b6899c153`,
  `option-tuned` scored 0.750 (0.701 to 0.799) against `option-original` over 144 units of
  `warrior-drawn`, margin 0.267 (0.220 to 0.312), where the asset before scored 0.750 (0.705 to
  0.795), margin 0.287. *Installed.* The roll back, begun on the front, was the one way up still
  priced by the guess: the mirror's record holds 3 tries of it, since the Mind seldom takes it. So
  its cell is read from the forked record where the record's has too few (`ground-fit.mjs`
  `forkedTriesOf`): the roll back forked to its exit at the 938 states of the bank at `fdc8705eb`
  where it was on offer, under 8 nudges (`fork-bank.mjs --only '^roll-back$'`; 7,501 taken in
  21 min). 2.46 s at the mean, 78 % ending on the left side, where the guess said 5 s and done
  0.7. Refitted with the record's newer plays (`c7a180243`), `option-tuned` scored 0.748 (0.694 to
  0.797) against `option-original` over 144 units of `warrior-drawn`, margin 0.296, where the asset
  before scored 0.778 (0.726 to 0.826), margin 0.308: even, a guess gone. *Installed.*
- **A body's falls holding or walking, measured, read the record far better than the clinch**: the
  clinch (`CLINCH`) has a body within 0.65 m of its foe go down 0.2 times a second and never
  outside it; over the mirror's record at `3ba714a06` a body fell unstruck (no blow taken in the
  0.5 s before) about 0.007 times a second holding or walking, not in a clinch at all but walking
  fast (1.25 a second above 1.5 m/s, 0.001 under 0.5) and in the `run` gait (0.038 against 0.004
  and 0.001 for the others). Boosted trees over where the two stand and move, the body's posture
  and stance and the Option's seconds and end (`falls` measured, `assets/minds/falls.json`,
  `npm run measure -- … --fits falls`; never its kind or name), fitted on a Poisson loss over
  122,103 tries, read the 31,715 held out at -0.0056 a try against -0.0091 for one rate and
  -0.0348 for the clinch, which expected 25.4 falls of 15.6.
  `option-tuned` so changed scored 0.481 (0.427 to 0.534) against it over 103 units of
  `warrior-drawn`, margin -0.000 (-0.042 to 0.042), knocking out within 60 s in 40.8 % against
  43.7 %: the clinch's errors cost no fights, as the walk's falls are rare either way. Not
  installed then, as the ground tries are not: one pairing, found by the bodies' names; installed
  with the landings below. *Installed.*
- **Every fall lying as the record's came to rest plays even with every fall on the back**: the
  guess (`FALLEN`) lays every fall on the back; the mirror's 473 fitted falls came to rest on the
  back 35.1 %, the front 23.6 %, the left 19.7 %, the right 15.2 %, crouched 5.6 % (the 143 held
  out: left 27.1 %, back 25.9 %, front 22.0 %, right 21.8 %), the first posture read down that is
  not tumbling (`landingsOf`, `fall-fit.mjs`). With them (`Falling.lands`, the same `falls`
  measured), each Option's fall, a strike's and a back step's too, is one outcome a posture. The
  falls and their landings measured scored 0.479 (0.431 to 0.528) against the game's Mind over
  144 units of `warrior-drawn`, margin -0.005 (-0.043 to 0.032), knocking out within 60 s in
  41.3 % against 42.7 %. Against the game's Mind once it read what Options bring measured, each its
  own line, standing or lying (`75a53e39e`): 0.496 (0.456 to 0.535) over 114 units of
  `warrior-drawn` and 0.486 (0.424 to 0.556) over 72 of `warrior`; even, and measured where the
  clinch was set by hand, so every body's (the settings every body shares), read where fitted on
  both bodies. *Installed.*
- **A strike priced to its exit, its limb's recovery left off, plays no weaker than priced until
  the limb is back, once walks are timed truly**: a strike's Option ends at its release and hands the limb on, and its skill takes
  it again at once (a same-hand punch 0.62 s after a release at the median, the early ones landing
  as well), yet its price counted the recovery its profile measured (a punch 1.11 s against 0.36
  run, a kick 2.71 against 1.49). Priced to its exit (`strikesTo` exit), `option-tuned` scored 0.454
  (0.388 to 0.522) against it over 103 units of `warrior-drawn`; its mirror knocked out within
  60 s in 79.6 % (73.8 to 84.5) of 216 against 72.7 %, downs 1.38 a bout against 1.69. Read while a
  walk is priced at about twice its run, so a strike priced true beside it is not yet the fix read
  alone. With walks timed as measured on both sides, even: 0.518 (0.456 to 0.580) over 113 units,
  margin 0.003 (-0.050 to 0.056). Against the game's Mind once it read what Options bring, the
  falls and the ground tries measured (`112545783`): 0.537 (0.472 to 0.603) over 107 units of
  `warrior-drawn`, 0.535 (0.451 to 0.618) over 72 of `warrior`; a truer price, no weaker, so
  every body's. *Installed.*
- **The fitted leaf weighed by when the value says the life comes beats it weighed evenly**: the
  leaf counted what the fitted value says follows a state as traded evenly from that state to the
  horizon, so under initiative (0.3 a second) a state 0.1 s into a line had its 20 s of trading
  counted nearly whole and one reached by a 3.5 s walk had it counted at 0.41. Weighed span by span
  between the value's own horizons (3, 8 and 20 s; `fitted-when`), `option-tuned` so changed won
  0.575 (0.505 to 0.645) against it over 93 units of `warrior-drawn`, its mirror knocking out within
  60 s in 72.7 % (66.4 to 78.2) of 216 against 74.1 %, downs 1.69 a bout against 1.64. Without
  initiative the two read the same to the bit. *Shown.*
- **A line's end written as three numbers plays as the tail and the hold at 40% of their time**:
  each side trading life at a rate falling straight with how far apart the two stand, its shape from bout rows and one scale by bouts won: 0.503 at half the
  rows' rate, 0.417 at it, 0.434 at a quarter; 20.1 ms a deciding step against 49.6; with the back
  step in both minds 13% standing silent against 5% without, the most any kind moved that. It
  reads no walk to a site. A half-life on life traded later, both sides alike, won nothing held
  out (0.483) (`d87df83c2`, `eb2876fb1`). With the blow held once, 8.1% against 6.3% on 216 gaps, paired 1.8
  points (0.2 to 3.4), and 3.6 at 1,000 runs: crediting by distance alone, it pays any cheap way
  to stand near, and a deeper search finds more of them (`cdbe93aba`). Credited instead from when
  a strike can begin, it pays standing far off with a walk to a window ahead, and both stand off:
  17.6% against 11.3%; by both together 12.0% against 7.1% (`008eb67d9`, `fc29f4f3d`). A leaf
  from those bouts by range and a strike on offer is flat past 3 s as before (`42a69f3b9`).
  *Shown.*
- **A line's end read from the next exchange plays even, and pays the back step, but quiets the
  mirror**: each side trading at the rate of the best try begun from where the line ends, by its
  own model, a walk to a site counted with the best try where it arrives, at that rate as priced: 0.497 (0.441 to 0.552) against the game's Mind on `warrior-drawn`; the Warrior
  with the back step against one without won 0.550 (0.501 to 0.597) over 432 bouts, 0.44 HP a
  minute less lost (-0.07 to 0.94); but the mirror standing silent 8.6% without it (6.4% with the
  game's tail) and 18.7% with it, paired 10.1 points (8.1 to 12.0). *Shown.*
- **The next exchange counted once pays the back step most and quiets the mirror most**: its life
  dealt and taken, a walk counted with it, nothing after, open Options none, at the scale best against the tail on `warrior` (0.451 at 1, 0.507 at 3, 0.451 at 6): held out on
  `warrior-drawn` 0.490 (0.431 to 0.542). The Warrior with the back step against one without
  0.63 HP a minute less lost (0.20 to 1.07), won 0.558 (0.514 to 0.604) over 432 bouts; the
  mirror standing silent 9.8% without it and 21.6% with it, paired 11.8 points (9.9 to 13.7).
  Where the back step pays (the exchange's rate, once: won 0.550 and 0.558), the mirror with it in
  both is 10 to 12 points quieter than without; where it pays nothing (by distance, 0.521), 1.8.
  Both exchange ends leave the mirror without it quieter than the tail (8.6% and 9.8% against
  6.4%). These three line's ends, none the game's, are removed; the tail was the search's one leaf then.
  *Shown.*
- **A leaf of each Option's own tries, none leaving, decides three times faster and fights less**:
  each run Option at a leaf priced by its own model's terms alone, its tries to the horizon each
  ending where it began (no states made after, no held leaf where a try leaves), held Options as
  the tail holds them, no walk to a site at a leaf. Its deciding steps about three times cheaper
  (99th percentile 8.3 ms against 26.7, six mirror cases, one worker). Against the game's Mind on
  `warrior-drawn` at the same 100 runs: 0.490 (0.434 to 0.542) over 288 bouts and 0.476 (0.424 to
  0.528) over 288 on gaps never played (draws 9 to 14), about 0.483 (0.446 to 0.520) pooled, not
  told from even; at 300 runs 0.503 (0.448 to 0.559). But its mirror on `warrior-drawn` ended in
  a knockout within 60 s in 85.6% (80.3 to 89.7) of 216 bouts against the tail's 93.1%, standing
  silent 18.9% against 15.8%; and the walker, a valued chooser looking one Option ahead, stopped
  short of its place on a plain hold, a leaf no longer walking on to it. The leaf's time is the
  tail's `line` (held Options priced to the horizon and walks to sites, 22 of its 30 points of a
  bout) more than its tries run again (8). Dropped on the knockout bar. With the walks to sites
  kept at a leaf (a whole leaf reads every pair, a walk run on to its arrived leaf, as the tail
  does): the 99th-percentile step 16.3 ms against the tail's 30.3, the median 1.47 against 1.35;
  its mirror knocked out within 60 s in 78.2% (72.3 to 83.2) of 216 bouts against the tail's 91.7%
  on the same code, standing silent 24.1% against 15.6%. It fought less again, not more. What is
  left cut, the state each try leaves and the held leaf there, is the tail's own. At the same
  states the staying leaf picks the tail's best 91% of the time (2,413 decisions, four bouts);
  where they part it walks on where the tail strikes and steps back where the tail closes: the
  tail repeats at a leaf only an Option whose try stays. The tail with only its held leaf cut (a
  leaving try priced as it stands): the 99th-percentile step 8.1 ms against 30.2, knocked out
  within 60 s 95.4% against 91.7%, and weaker, 0.434 (0.397 to 0.472) over 576 held out. The
  tail's time is in its held leaf, and so is a part of its strength. *Shown.*
- **A value of a state fitted by hand-chosen terms does not stand in for the tail**: fitted to the
  life each side lost from a search's root to the bout's end, it is the two lives and the time
  left (R² 0.62 held out, every term of range or posture under 0.05 of a life); fitted to the
  tail's own worth at the tree's leaves, it orders two leaves of one search as the tail does 55%
  of the time (R² 0.12 held out), and 64% with each Option's one-step model at the leaf among its
  terms. The tail's worth is mostly its best Option's one-try rate: that alone, unfitted, orders 77%
  of pairs as the tail and picks its best leaf in 85% of searches. *Shown.*
- **A bar read on bouts won needs its spread**: the back step's Warrior against one without won
  79 to 65 on the game's Mind, 0.549 with 0.472 to 0.632 over bouts, and 0.521 (0.472 to 0.567)
  over 432 under the written line's end: neither a win (`fc29f4f3d`). *Shown.*
- **The foe's steps, measured or carried on, add nothing**: the foe's own steps by range and what
  the body does, from bout rows, left the walk's time and the back step's exit to them: standing
  silence 20% with the back step as without them; its velocity carried on had the walker 0.9 m
  past its window and the mirror fell apart (`46d7b4e09`, `c9b5e7b39`). Removed, no Mind taking
  either. Carried on its velocity over a line's first step in a search's states (`carry`, up to
  2 s), 0.5 s read 0.592 against the game's Mind, below the foe standing's 0.646, and 0.465 head
  to head, on own-body models whose errors already carried the foe's approach. The field was
  removed in the settings' tidy-up (2026-11-22) and is back (`1c7e0a2df`): on the truer models it
  repairs most of their loss (above). *Shown.*
- **A body measured on none fights by another's trials at ranges by stature**: a profile records
  its body's stature; with none on its own body, the nearest body's in stature is read scaled and
  its price says coarse (`acrossBodies`). Held out, the woman's punches answered 1,157 of the
  man's 1,310 starts by stature against 786 unscaled, near his own trials' error. Every other
  body's pooled and read as a written form beat the nearest body in 11 of 18 sets, 9 of 12 where
  the others had hundreds of trials, and lost where they had about 60, as the man's do
  (`5f394cae0`, `b7d2fb56a`). *Shown.*
- **The struck body is numbers on a strike's trials**: a profile is found by the striker's body,
  skill and limb, never by the body struck; each trial records the body it struck (its stature,
  mass, Steadiness and Haste, `struckNumbers`), and a reading takes the trials struck at the
  measured body nearest in stature and mass (spans 0.1 m and 10 kg), saying so
  (`ProfileReading.source`). The strikes went from 51 profiles to 17 and the empty-handed mirror
  played 24 of 24 to the bit (`540ddff7b`). The nearest body can be far: the reptile (0.325 m,
  8 kg) reads as the skeleton (1.62 m, 15 kg). *Shown.*
- **What a struck body loses read as the nearest measured body is not settled.** A struck body's
  trials are taken away and priced from the rest, against what its own trials give
  (`struck-held-out.mjs`, nothing played, deleted with the profiles). Pooled over
  every profile it read landed 0.313 against 0.170 (`08c342acd`, `e5fee3269`), which showed
  nothing of borrowing: over half those trials were the woman's and the skeleton's punch, a
  skill developed on the man alone, and the man's moving punch mixed two drills (its trials at
  the man record a stance, those at the woman and the skeleton none). A profile is there for
  every body its drill ran on, developed there or not. Read one striker at a time, a held-out
  body from another drill left out: the man's drive punch, bonk and stomp, 168 trials, landed
  0.236 as the nearest against 0.178 as its own (0.058 ± 0.037 worse), dealt 0.0070 against
  0.0054 (0.0016 ± 0.0017); the rat's bite, 115 trials, landed 0.227 against 0.155
  (0.072 ± 0.032), dealt 0.027 against 0.004 (0.023 ± 0.006). The rest pooled as a written
  form, the struck body's numbers among its terms, read worse than the nearest on landed in
  both (0.312, 0.302). Three bodies were ever struck, all human-shaped, and Steadiness and Haste
  are 0 on every trial. That the nearest body's trials price worse than a body's own:
  *Suspected.*
- **What a body holds is numbers on a trial, and a reading merged across loadouts moved a body
  that had its own**: an item's mass and its reach past the hand are read from its spec (the
  short sword 0.75 kg and 0.62 m, the club 1.16 kg and 0.70 m, the buckler 0.90 kg and 0.23 m;
  `Start.held`, `bodyNumbers`), their spans (1 kg, 0.1 m) set on no reading. No loadout finds a
  profile: the edges went from 83 profiles to 17 (`93f128cab`). A foe's limb is read throwing a
  strike only where it holds as its trials' limb held (`limbHoldsAsMeasured`). That commit's
  claim that the empty-handed cases played to the bit rested on the fingerprint alone and was
  wrong: the empty-handed mirror (24 gaps 2.65 to 5.41 m, 120 s) moved in 5 of 24 bouts, the
  winners the same, a body reading every loadout's falls where its own began from no such
  position (the flatten, from the front, the right side and the crouch). The fingerprint's
  empty-handed cases end before a fall's price matters. A loadout's own trials read where it had
  any put the mirror back to 24 of 24 (`168168a0f`); the cleanup then read what is held one way,
  as numbers among the trials' (`6d4d692ec`), so the written form fits every loadout's falls at
  once and the edges' readings moved again: in the fingerprint the 13 cases where a body holds
  an item and, empty-handed, `option-back-step`'s man against woman, not read by bouts since. A
  Warrior holding a sword then priced its foe by the rate from measured strikes, not by hand,
  and the walker's bout at a sword allocated 789 KiB a step against the ceiling's 570, the
  nearest search's distances boxed as numbers; written to arrays, 382. *Shown.*
- **The pressure is one model of both bodies, not a table a pairing**: what a foe's fighting
  took from a body in bouts is boosted trees a phase of the foe and a horizon (`PressureModel`,
  `research/minds/pressure-fit.mjs`) reading the range and both bodies' stature and mass, fitted
  on every bout recorded; a pairing reads each body as the one it was fitted on nearest it, however far
  (`pairPressure`, `nearestBody`; within a tenth of a metre and 10 kg until 2026-12-06), and is
  priced by its strikes' rate where a body holds what none of them held, as is a phase of fewer
  than 200 moments (rising, 56). So a new body needs bouts against its mirror and one other, never
  against every body. Fitted on 13 bouts of man on man and 26 of rat against man, its held-out
  error a horizon over that of tables made the old way from the same bouts: man on man 0.94 to
  1.04 with the foe clear, 0.84 to 1.18 striking, 0.51 to 1.00 down; man on rat 0.99 to 1.07; rat
  on man 0.98 to 1.12 to 3 s, but 4 to 7 from 6 s on: a held-out rat standing off at 3.2 m, a
  start the fitted bouts did not hold, is read as losing 0.07 by 6 s where it lost 0.002, the trees'
  range bins shared with the man's moments there where a table reads the same pairing's nearest.
  The phase as one number among the features instead read a downed foe as dealing 0.02 to 0.04 by
  1.65 s where it dealt 0.001, and the 25 mirror bouts of the fingerprint lost 0.24 of life a bout;
  a model a phase, 0.48, as tables from the same bouts (0.44), where the tables it replaced,
  measured on older code, lost 0.67. *Shown.*
- **A learned estimate is fitted on every matchup recorded**: `npm run measure` fits each asset on
  every matchup the fight record keeps of the Minds played (`matchupsIn`), each matchup's
  held-out reading said apart, the asset's `bodies` all of theirs; no fit is refused for moving
  another pairing's reading, since one model of both bodies moves every pairing by design. On the
  one record on this machine the fitting code gave its assets byte for byte as before. *Shown.*
- **Two foes cost a little less than the sum of each, and the Option Mind prices them so**: a man
  in an open Crypt room lost 0.79 (0.65 to 0.96) of what two men took from him alone, summed, and
  the Mind's expectation of each foe fell with two as the loss did, within about 15%; skeletons
  summed plainly, but it expected about 20 times what they took (`16d74daf4`, its script
  `research/minds/two-on-one.mjs` since deleted). *Shown.*
- **Not built**: the ground as numbers (room behind, slope, the nearest wall: nothing reads it);
  one model a skill across bodies in the game (the nearest body's trials scaled is). What a body
  holds is numbers on a profile's trials (`Start.held`) and no part of what finds one, but no
  trial yet crosses a loadout with a skill measured without it: a body holding a sword reads its
  punches' and its stomp's empty-handed trials, coarse; the measured pressure is read only by bodies
  holding as its fitted bodies held (`holdsAlike`, `pairPressure`). The skeletons' overprice two on
  one is likely their pricing by rate: the measured pressure was fitted on no skeleton, so it
  is priced by the most its strikes could deal at reach (`ProfileExchange.ratePressure`); not
  isolated. The kinds were fitted by bouts on the Warrior empty-handed
  alone, the stature reading went into the game on held-out trials with no bouts, and the
  written form into it with no look in a browser. *Suspected* where a cause is named.
- **The game's Mind's play does not move with how it models its foe; its search's runs move it**:
  in 288 warrior-drawn bouts a match against itself it scored 0.498 with no reply searched, 0.474
  with the foe held still in the states searched, 0.493 pricing the foe's pressure by its strikes'
  rate, 0.469 and 0.477 deciding 30 and 20 times a second against 60, and 0.491 with a clear foe's
  first half second priced by a learned onset at the root (`42690292f` and its plan's readings),
  each within noise; at 10 runs, not 50, it lost 0.299. A foe's strike onset is predictable from
  what a body sees of it (within 0.5 s: AUC 0.94 held out by bout, 0.87 from distance alone), and
  the fitted leaf already reads the same quantities. Deciding 10 times a second with no reply
  searched (`option-tuned`) thinks 135 ms a simulated second against 251 and plays as well. On
  the scorecard it knocks out within 60 s in 45.1 % of its mirror bouts against 38.6 %
  (`b207cee32`); it is the empty-handed man's Mind.
- **The rate alone saves a sixth of the thinking, and 10 Hz loses**: `option-tuned` with no kick,
  at `9d1de3287`, its rate the only change. The search comes every 0.2 s (`RETHINK`) and at once
  on a change it watches at any rate; the rate is how soon a change is noticed, on top of the
  senses' 0.15 s, so the 60 Hz checks between searches are cheap. Thinking, both bodies, in eight
  Warrior mirror bouts each, interleaved on the performance cores: 216 ms a simulated second at
  60 Hz, 207 at 40, 172 at 30, 168 at 20, 179 at 10 (30 and 20 flattered: their mirrors ran
  longer, and a long bout thinks less a second); the 99.9th percentile step 12 ms at 60 Hz, 20 ms
  at 10. Against 60 Hz over the 288 bouts of `warrior-drawn`: 40 Hz 0.495 (0.438 to 0.552), 30 Hz
  0.507 (0.451 to 0.566), 20 Hz 0.495 (0.434 to 0.559), 10 Hz 0.344 (0.295 to 0.392), 60 Hz then
  knocking out within 60 s in 48.6 % of bouts against 24.0 %. Why 10 Hz loses is not read. *Shown.*
- **Seeing sooner is worth a little, about as much for each 50 ms**: the same Mind at 60 Hz with
  no kick, one side's character at a shorter reaction time (`AttributeSpec.reaction`) than the
  other's 0.15 s, over the 288 bouts of `warrior-drawn`. At 0.1 s (`c8c400ed4`): 0.545 (0.493
  to 0.597), knocking out within 60 s in 33.7 % of bouts against 29.9 %, taking 72.2 % of the
  other's life by 60 s against 69.1 %. At 0.05 s (`dc6b412d5`): 0.583 (0.524 to 0.642), 41.3 %
  against 28.5 %, 74.5 % against 67.9 %. The quicker side's own skills and profiles were tuned
  and measured at 0.15 s (its readings say they are stale), so this is what seeing sooner gives a
  body that does not yet use it. Noticing up to 100 ms later (10 Hz, above) costs far more than
  this gains; why is not read. *Counted.*
- **The search period is the strongest of the timings: every 0.05 s wins 0.807 for 40 % more
  thinking**: the same Mind at 60 Hz with no kick, one side's tree chooser searching every so
  often against the other's 0.2 s, over the 288 bouts of `warrior-drawn`, played while the
  period was the chooser's setting and a timed search waited for a look (at 60 Hz up to a step
  late; `OptionMindConfig.rethink` since `0a5b7fdd7`, on time). Score, then knockouts within 60 s and the other's life taken by 60 s, each
  against the 0.2 s side's: 0.05 s 0.807 (0.757 to 0.852), 48.6 % against 9.4 %, 77.5 % against
  49.5 %; 0.1 s 0.642 (0.587 to 0.698), 37.8 % against 18.8 %, 73.7 % against 58.1 % (both at
  `0e79d9e37`); 0.15 s 0.554 (0.500 to 0.611), 38.5 % against 22.6 %, 72.1 % against 62.9 %;
  0.25 s 0.389 (0.337 to 0.448), 27.1 % against 39.2 %, 64.8 % against 72.6 % (both at
  `09c2b151d`). Thinking, both bodies, the mean of eight Warrior mirror bouts each, interleaved
  on the performance cores: 296 ms a simulated second at 0.05 s, 242 at 0.1, 211 at 0.15, 211 at
  0.2, 186 at 0.25; the 99th percentile step 10 ms at 0.05 s, 7 to 8 ms at the rest. Down to
  0.15 s a search comes mostly at once on a change it watches, so the period costs little; below
  it the timed searches tell. *Counted.*
- **Seeing at 0.1 s, deciding at 20 Hz and searching every 0.15 s beats today's timings for the
  same thinking**: the same Mind with no kick on both sides, one side's character at a reaction
  time of 0.1 s, its Mind at 20 Hz searching every 0.15 s, against 0.15 s, 60 Hz and 0.2 s, over
  the 288 bouts of `warrior-drawn` at `d90569a87`: 0.615 (0.563 to 0.667), margin 0.099 (0.050
  to 0.146), knocking out within 60 s in 42.7 % of bouts against 28.5 %, taking 75.2 % of the
  other's life by 60 s against 65.1 %. Each as a Warrior mirror, eight bouts, interleaved on the
  performance cores: thinking, both bodies, 219 ms a simulated second against 218 (the means of
  bouts 232 against 221), the 99th percentile step 7 ms at each; the mirrors at the new timings
  ran 381 s against 310, three of eight drained against none. The 20 Hz rate did not show the
  saving its own reading did here. Played while a timed search waited for a look: at 20 Hz each
  came up to 0.05 s late. *Counted.*
- **Searching every 0.1 s, 20 Hz still plays 60 Hz even and 10 Hz still loses, the clocks apart**:
  the same Mind with no kick, both sides searching every 0.1 s (`OptionMindConfig.rethink`) at
  `0a5b7fdd7`, a timed search on time whatever the rate, over the 288 bouts of
  `warrior-drawn` against 60 Hz: 20 Hz 0.472 (0.420 to 0.528), knocking out within 60 s in 27.1 %
  of bouts against 28.5 %; 10 Hz 0.378 (0.326 to 0.434), 22.6 % against 41.7 %. Thinking, both
  bodies, the mean of eight Warrior mirror bouts each, interleaved on the performance cores: 270 ms
  a simulated second at 60 Hz, 229 at 20 (the mirrors 492 s and 498 s long), 250 at 10 (268 s:
  short bouts think more a second). So with the search period on time, noticing a watched change
  within 0.05 s is as good as within 0.017 s and a sixth cheaper, and within 0.1 s is not.
  *Counted.*
- **The rat neither gains nor loses by the timings: 20 Hz and every 0.1 s hold on it**: the rat's
  default Mind (`option-aggressive`) at four timings against the empty-handed Warrior's
  (`option-tuned`, 10 Hz, every 0.2 s), over the 288 bouts of the tournament's `gaps-drawn` each,
  at `a364f4c7c`. Score, then the man's life taken by 60 s and knockouts within 60 s: 60 Hz every
  0.2 s, today's, 0.149 (0.108 to 0.191), 0.355, 4.9 %; 20 Hz every 0.1 s 0.149 (0.111 to
  0.188), 0.315, 2.8 %; 60 Hz every 0.1 s 0.167 (0.125 to 0.212), 0.354, 6.9 %; 20 Hz every 0.2 s
  0.149 (0.108 to 0.194), 0.328, 4.9 %. The rat took a sixth of the man's bar by 60 s in 234,
  223, 222 and 221 of the 288 bouts, and was killed within 60 s in 134, 127, 116 and 129. Against
  today's, bout by bout at the same gap and side, the life taken by 60 s differs by -0.040
  (-0.075 to 0.006) at 20 Hz every 0.1 s, -0.001 at 60 Hz every 0.1 s and -0.027 at 20 Hz every
  0.2 s. The tournament's `gaps`, 48 bouts each, had read these timings from 0.125 to 0.292.
  *Counted.*
- **The settings every body shares beat the Warrior's old default, 0.653, for a third more
  thinking**: the empty-handed Warrior's default (`option-tuned`) on the shared settings
  (`option-standard`, `f3743dea2`: 20 Hz, every 0.1 s, his own backup, aggression and initiative)
  against it as it was (10 Hz, every 0.2 s), over the 288 bouts of `warrior-drawn`: 0.653 (0.597
  to 0.705), margin 0.134 (0.086 to 0.183), knocking out within 60 s in 25.7 % of bouts against
  13.9 %, taking 64.9 % of the other's life by 60 s against 52.8 %. Thinking, both bodies, eight
  Warrior mirror bouts each, interleaved on the performance cores: 242 ms a simulated second
  against 179, over the five and six bouts whose physics read the machine's usual 62 ms a second
  (the rest read 109 to 150, the machine busy). The rat's default, on the same shared settings,
  against him over the 288 bouts of the tournament's `gaps-drawn`: 0.208 (0.163 to 0.253), the
  man's life taken by 60 s 0.355, against 0.149 and 0.355 before both changed. *Counted.*
- **The fitted value refitted to `option-tuned`'s own play reads it truer and fights better.** The
  measuring command (`npm run measure -- option-tuned/man/empty,empty`, `91054ef50`) played his
  mirror's 144 bouts of the tournament's `measuring` draws in 18.6 min on 18 workers (145
  worker-seconds a bout), 164,537 decision states, 305 MB of record. Fitted on 130,731, read on
  the 29 bouts held out, R² of dealt, taken and 2 dealt less taken: 0.144, 0.139, 0.047 at 3 s;
  0.193, 0.195, 0.049 at 8 s; 0.234, 0.219, 0.060 at 20 s. The fit it replaced (1044 bouts of the
  old `option-base`, 623,767 states) read the same states 0.125, 0.108, 0.040; 0.132, 0.119, 0.032; and
  -0.011, 0.010, -0.022 at 20 s, where it read nothing of how this Mind's bouts go on. In play,
  `option-tuned` against `option-original` (which reads no fitted value) over the 288 bouts of
  `warrior-drawn`: 0.606 (0.552 to 0.660) on the new fit against 0.566 (0.514 to 0.622) on the old,
  margin 0.142 against 0.108, knocking out within 60 s in 51.7 % of bouts against 45.1 %, taking
  0.828 of the other's life by 60 s against 0.787. Two matches against one opponent, not one
  paired: every figure moved the same way, each by less than its interval. It is the game's.
  *Counted.*
- **Refitted on the record's newest play, the fitted value reads truer and fights worse.** At
  `b6899c153` the mirror's record (plays at `df9f674d6` to `3ba714a06`, 416,977 states) refits it
  to R² of dealt held out 0.160, 0.238, 0.372 at 3, 8 and 20 s, where the asset in place (369,074
  states of the plays at `4d44b5579` to `292eb8155`) reads the same states 0.128, 0.187, 0.320.
  In play, `option-tuned` against `option-original` (which reads no fitted value) over the 144 units
  of `warrior-drawn`: 0.646 (0.594 to 0.698), margin 0.151, on the refit, against 0.750 (0.705 to
  0.795), margin 0.287, on the asset in place; with the walk times and the prior refitted too,
  each reading truer held out (walks' mean error 0.39 s a gait against 0.41 to 0.44, the prior's
  takes 1.554 nats against 1.613), 0.632 (0.576 to 0.691). A reading truer held out is not by
  that a better guide to choosing; why this one is worse is open. *Not written.* The walk times
  and the prior so refitted without it, the brace read as measured (`f4ed97333`), scored 0.778
  (0.726 to 0.826), margin 0.308 (0.255 to 0.357), where the assets in place scored 0.750 (0.701
  to 0.799), margin 0.267: truer and no worse. *Those two written.* The refitted value knocks out
  less (52.1 % within 60 s against 62.8 %), as if it priced attacks lower; at aggression 5, on the
  two written, it scored 0.707 (0.653 to 0.757), margin 0.220, knocking out in 59.7 %, against
  the value in place's 0.778 at 4: retuned, still worse.
- **The fitted value read by blows, its postures apart, reads truer and fights no worse.** It
  read every lying posture as one (its code listed "lying", which no position is), so it could not
  tell the back from the front a way up leads to; and its targets were the lives the end rule
  drains alike from 60 s, which at aggression 4 a step that takes its seconds forfeits as gain, so
  the shortest step wins (a flatten from the back to the back taken again every 0.1 s, 2,056 s of
  the mirror's record). Coded by every position (`POSITIONS`) and fitted on what blows dealt and
  took, the drain taken out (`followed`, `drainOf`), on the mirror's 432 bouts: R² held out of
  dealt, taken and 2 dealt less taken 0.174, 0.170, 0.055 at 3 s; 0.238, 0.237, 0.065 at 8 s;
  0.322, 0.317, 0.086 at 20 s, where the fit in place read them 0.140, 0.136, 0.044; 0.168, 0.165,
  0.036; 0.207, 0.213, 0.029. In play, `option-tuned` against itself on the tail leaf (which reads
  no fitted value) over `warrior-drawn`: 0.500 (0.422 to 0.572) on the new against 0.484 (0.406 to
  0.565) on the old, over 83 and 77 units; two matches against one opponent. On the tail leaf
  `option-tuned` plays its fitted leaf even either way. It is the game's. *Shown.*
- **`option-tuned`'s decisions in a page**: its decision lands in the one step it is made in: with the
  minds on worker threads as a page runs them, a step's 99th percentile is 36 ms (the
  reply-searching Mind before it, 202 ms), its dearest steps a multiple of its 12 steps a
  decision apart, and deciding is 38 % of a bout's CPU against the physics' 22 %, the profiles'
  nearest lookup the largest part (`research/runs/lean-time/`). *Shown.*
- **A bar's two halves are one command's protocols.** The back step's bar 1 was written met for two
  days against a standing defender read by a research script on another set-up (33.6 %); the
  evaluation's own standing defender read 20.4 % there, so the bar had never been met. Its baseline
  is now the evaluation's protocol beside the skill's (`mind-held-standing`), a Mind without a
  skill named by a setting's path (`--ablate options.steps-back=null`). *Shown.*
- **A drill's own orders may make its figure.** In the back step's drill the sway took 9.8 % of the
  punches thrown while it went back, against standing's 19.7 %; the drill's Commander then held the
  order 1.6 s more, stepping it in and following, and 71 of the 127 punches taken landed there.
  *Shown.*
- **A value fitted to bouts** (`assets/minds/fitted-value.json`, `FittedValue`, fitted by
  `research/minds/fitted-value.mjs`): R² held out does not order leaves by play (a leaf of a Mind
  with truer own-body models read higher at 8 and 20 s and played worse, 0.372 against 0.434); a
  leaf learns from the play of the Mind whose rows it fits (that Mind's 432 bouts fitted a weaker
  leaf than the game's Mind's rows of the same bouts, 0.440; one round of fitting to a Mind's own
  play bought nothing); its R² is spent on who is ahead (0.026 to 0.038 across one search's leaves
  against the tail's 0.461). What made it play was the mean backup and initiative. *Shown.*
- **A second punch raises every walk's worth through the search's later steps, not in 3 s of
  fight.** At the 253 fight states of game `73cd53002`, each Mind's first decision priced as its
  search priced it (`offers.jsonl`, `4b3cc5878`): a walk's first step is worth 0.03 to 0.15
  (4 × dealt − taken) and the same for a walk to the head punch's window or the trunk punch's;
  the rest of its 1.4 to 1.9 is the line through the steps after it. The Mind holding the head
  punch prices the same walk to the trunk punch's window higher than the Mind without it, 1.96
  against 1.76 at 0.35 m or less between roots, 1.69 against 1.54 to 0.59 m and 1.50 against 1.42
  to 0.87 m, while the fight forks read the punch held +0.0017 ± 0.0058 a state ahead after 3 s.
  The Mind's surest head-punch states (its best Option over the best other, top quarter) are
  near ones, 0.93 m against 1.47, and read −0.0092. *Shown.*
- **A far walk's taken is priced low.** At the same states past 0.87 m between roots, a walk to a
  strike's window is priced at taken 0.030 on its first step for the head punch and 0.031 for the
  trunk punch, against 0.059 and 0.049 taken in the forks' 3 s; its own model's taken, 0.023 and
  0.017, is raised by brings. Dealt is priced near what the forks did (0.018 to 0.054 priced on
  the first step against 0.06 to 0.10 over 3 s). *Shown.*
- **Not yet read**: the search spread over steps and the branch kept (each rests on a kept worth
  standing for a situation since moved, as the warm start's does); what the chosen moments hold
  that a start does not (the foe's action and its progress, the seconds since the body's own
  last action ended and since it last decided). A value read from bouts is the Minds' that
  fought them, and a table is not kept true as the Mind reading it changes: by the owner's word
  (2026-11-25) a measurement is a best effort that goes stale as others are made, and is
  refreshed from time to time.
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
    a body deciding by the action prior alone.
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
