# Locomotion: what is noted for it

**Begun 2026-12-07, taken up the same day, not yet worked.** It is the work after the head
punch ([the cheaper proxy's plan](2026-12-06-a-cheaper-proxy-for-fights.md) holds that one). It
gathers what work on other skills finds wanting in how a body travels, and ideas for it. What
each approach to travel has done and has not, with its evidence,
is [the approaches' Travel](../approaches.md#travel); nothing there is repeated here.

## The owner's words

On 2026-12-07: "Re the hip turn, after the face punch the next work item will be locomotion. So
please note and locomotion deficiencies that you stumble across (or any other locomotion related
ideas that mind be useful)."

On 2026-12-07, taking it up: "when i observe two warriors fighting, or even more so when it's
warrior vs skeleton, the foot placement is just terrible. sometimes the fighters will randomly
stub into the ground and fall, other times their placement is very awkward like walking
backwards, etc. in man vs skeleton, the skeleton falls easily but the man is unable to attack it
while it's down, instead of just walks around in a very strange way for a long time and typically
never attemps to attack a downed opponent (even when it has the low kick equipped). even when just
walking, the body posture looks very strange, not at all like how a human walks, it kinda looks
like it's about to topple forward sometimes. fighters always look like they're about to fall, and
they frequently do (even without anything touching them). also, attacking can sometimes require
the moving the hips or stepping in, and running might require a certain arm motion to work
better, but the legs and arms are independent -- it would be nice if there was a way to give a
hint from one to the other to make them more coordinated."; "i want to work on the locomotion --
perhaps with some kind of unified step/footwork layer and hits from legs to rest of body and vice
versa -- all within the hub skills development workflow (which might need to be expanded, and
also we can use man vs man or vs skeleton)."; "i think the low kick is not just ineffective
because of bad locomotion, but also i see very many ooportunities where it could be used but
instead the fighter just kinda hovers -- perhaps it's trying to aim at some paticular point
instead actually just trying to do damage to whatever happens to be within hitting opportunity."

## The way, as proposed

Each step lands on main and can be picked in the game before it is judged.

1. **Count what the owner sees, in fights** (the Warrior against itself and against the
   Skeleton): falls with nothing touching the body, stubs (a swinging foot touching the ground
   before its landing), the share of travel made backwards, and the seconds from a foe going down
   to the first blow at it. None is counted now: a fall is only `body.down`
   (`src/evaluation/locomotion/read.ts`), and nothing reads a stub.
2. **A travel task in the hub.** Its task machinery assumes a strike: a fork is banked where an
   Option named for the skill is on offer (`fork-bank.mjs`), a run is matched by a strike's name
   (`ownRun`) and scored by what its limb dealt and took (`runOf`, `fight-runs.mjs`). A gait's
   task reads the counts above as its level before its fights, and its fights and its mirror as
   a strike's do.
3. **One footwork layer.** Every placing of a foot asks the stance's stepper
   (`src/control/stance/gait.ts`), in place of the swings each skill makes on its own (listed
   below), taken first where the counts are worst.
4. **Hints between the legs and the rest.** An optional field any live claim may add to the legs'
   goal (a turn, a lean, a step in) without holding the legs, and the walk's phase given to the
   actions on the arms, as the walk's own arm swing already is (`Locomotion.arms`).
5. **A strike priced at what it reaches**, beside this work: a strike is priced at one point, the
   centre of the nearest segment of its first region, and thrown only inside a window about it
   (below), not at whatever part of the foe it could reach now.

## How to add to it

One item a finding: what was seen, where (a file and line, a look, a reading with its error), and
what work met it. An item says whether it was measured or only seen. An idea is marked as one and
says what would have to be read before it is built. Anything here that turns out wrong is
corrected or deleted.

## Found wanting

- **A heading asked beside a walk is dropped, so nothing turns the pelvis under a walk.** The
  gait leaves a goal's `heading` out whenever the goal walks and sets no footing
  (`src/skills/locomotion/shared/locomotion.ts`, "A heading asked beside a walk is not carried
  out: the walk's steps turn the stance to its own"; the heading is reported unmet). Standing or
  placing its feet, the body does turn to a heading asked. Met by the head punch: a fresh looker
  saw "no hip or shoulder turn into the blow" (look `bebe6e24e88f`), and a punch thrown on the
  way cannot turn its hips into it. The record's `hips`
  is dead for the moving throw for this reason. Read in code, not measured: what a hip turn would
  be worth to a blow is not known.
- **Only the action holding the stance writes the legs' goal** (`stanceClaim`, `legsGoal`,
  `src/skills/framework/arbiter.ts`). An action on the arms cannot add anything to the gait
  under it (a turn, a lean, a shorter step, a slower pace) without taking the legs, and taking
  the legs ends the walk running beside it: a strike is thrown "on the way" only because its
  executor claims no legs (`onTheWay`, `src/minds/option/options/strike.ts`). So a moving strike
  and the walk under it cannot be shaped together; each plays as if the other were not there.
- **A strike begun too close cannot make room.** A throw admitted inside its range shoved a bent
  arm into the foe's chest (the same look: 9 of its 32 trials landed elsewhere than the head).
  The stroke holds no legs, so it has no step back of its own; the back step is another Option
  the Mind must pick first, and its evaluation has no result yet (the Ratings page, "The back
  step"). Seen in frames; whether the fist's line crossing the chest when close is the cause is
  to be read on the runs' nearest passes to the head (the proxy's plan, "Where the throws on
  nothing go").
- **The trunk leans back through a punch thrown walking** (the same look). The stroke's own
  settings for it (`lean`, `rise`, `trunkSpeed`) each read nothing over their ranges in a
  screening of 26 settings (± 0.0035 at 2775 first runs in fights), so the lean is not the
  stroke's to set there. Whether it is the stance keeping its balance against the arm thrown is
  not read.
- **A punch is admitted only under a walking speed** (`pace`, the stroke's readiness;
  `driveReadiness`, `src/skills/strikes/shared/straight-drive.ts`). Set at 0.9 or 1.1 where the head
  punch holds 1.021, it changed 9 of 1350 moments, 7 of them at 0.9; from 1.021 to 1.1 it read
  -0.0036 ± 0.0035, nothing. So the limit seldom binds today. It will if the walk gets faster:
  a body arriving at a run has to shed speed before its hand may go, and nothing prices that.
- **Thrown walking, the body bows forward after its arm and tips on the way back.** A second
  fresh looker, on the punch with its arm let go sooner (look `f75e65afd977`; 14 landed, 15
  elsewhere, 3 missed of 32; "looks false"): in both walking strips the trunk folds at the waist
  and the head drops to shoulder height as the arm goes out, and on the return a foot lifts and
  the body tips toward the foe. In the standing strips neither shows. Seen in frames, not
  measured; the stroke's part in the bow (`lean`, `through`, `follow`) is read by the head
  punch's work, and what is left of it is the walk's carriage under a blow.

- **A fighter walks backwards at random, the foe behind it as often as not** (the owner: "it just
  randomly does it sometimes even when the opponent is behind -- it looks quite discombobulated").
  Read in code, not yet seen in a reading: a walk goes the way it is asked at once, in the frame
  of the legs' heading, while the heading turns toward the face asked no faster than the body's
  measured turn (`walking`, `src/skills/locomotion/shared/locomotion.ts`; `turnAt`,
  `stance-envelope.ts`). The Warrior's stance walk turns 1 rad/s up to 0.7 m/s and none faster
  (its walk-run the same, 0.7 rad/s at 1 m/s); the Skeleton's 1 rad/s up to 0.4 m/s
  (`stance-envelope.json`, `walk-run-envelope.json`). So a way that swings behind the body is
  walked backwards for the three seconds a half turn takes, and the Mind picks again every 0.2 s,
  each pick its own way and its own face. A walk to a strike's window also faces the foe, not
  its way (`approachSpot`, `src/skills/intent/action-window.ts`; the ordered mind asks
  `travelFacing`, the Option Mind does not). What the first count reads of each backwards second:
  the way walked, the face asked, the heading's lag behind it, the foe's bearing, and whether
  the pick changed.
- **The stance walk holds the pelvis upright and never hinges the hip.** Its root is aimed upright
  at the heading with no pitch (`aimRoot`, `src/control/stance/stance.ts`); the spine is held at
  whatever posture is given, the reference pose where none is; "A lower stance needs the hip to
  hinge, which the stance does not do" (`stance-tuning.ts`). Whether this is the toppling look
  the owner sees is not read.
- **A swing clears the ground by 5 cm at its middle**, a bump peaking half way
  (`src/control/swing-path.ts`), and a foot stepping back meets the ground toes first short of
  its landing (`stance.ts`). Whether these are the stubs is not read: nothing counts a stub.
- **Six ways to place a foot**: the stance's own steps and catches (`gait.ts`), the locomotion
  wrapper's settling, carriage, turning and footing swings (`locomotion.ts`), the back step's
  swings (`back-step/index.ts`), the run's clip cycle (`cycle-run.ts`), the kick's gather and the
  weapon swing's footing (`kick.ts`, `swing.ts`), and the rise's own (`lowering.ts`).
- **The Skeleton has no walk record of its own**: the defaults scaled to its leg, no actor, its
  run's envelope under its stance's, so it only walks. The gait stances and the back step's
  predictors are measured on the Warrior's body and read by every body.
- **A low kick is priced at one point and hovers.** Its target is the centre of the nearest of
  the foe's middle segments (`targetsOf`, `strike.ts`; `centre-aim.ts`), priced as thrown now
  only inside a window about it, standing near still and facing within 0.5 rad; anywhere else it
  is priced as a walk to a spot in the window. The spot is picked again every 0.2 s and moves
  with each stride ([the low kick's plan](2026-12-05-low-kick.md), "He walks, and does not
  arrive"). Read in code.

## Seen, not understood

- **What holding the head punch is worth in a bout changes with how far apart the two start.**
  Over 1760 bouts of the Mind against itself without the punch, by opening gap from 3.0 to 5.0 m
  in five bands: +0.114, +0.071, +0.045, +0.077, +0.119 of win rate (± 0.027 each; the whole
  +0.085 ± 0.012). The middle band is about two errors under the ends. One reading, not played
  again; if it holds, something about where the approach puts the body when it comes into reach (which
  foot, which phase of the step, at what speed) decides how the first exchange goes.

## Ideas

- **An offset any live claim may add to the stance's goal**, a turn first: one optional field on
  a claim, added to the heading the stance is given whoever holds the legs. General (any action
  that wants the hips turned under it), and nothing where no claim sets it. It needs the gait to
  carry a turn asked beside a walk first (the first item above), which is a change to the gait
  itself. To read before building: what share of a fight's throws are made walking against
  standing, from the picks the fights keep, since the offset already acts wherever the body
  stands.
- **Keep the walk's state at the moment a strike begins** (speed, which foot is down, the phase
  of the step) with each first run the fights keep. It costs one more column in what a fork
  holds, and it would say whether a run's worth depends on the step it was thrown from: the
  reading the gap bands above ask for, and what an approach that arrives ready would be judged
  on.
