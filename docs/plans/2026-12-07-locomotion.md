# Locomotion: what is noted for it

**Begun 2026-12-07, not yet worked.** It is the work after the head punch
([the cheaper proxy's plan](2026-12-06-a-cheaper-proxy-for-fights.md) holds that one). Until it
is taken up this file only gathers: what work on other skills finds wanting in how a body
travels, and ideas for it. What each approach to travel has done and has not, with its evidence,
is [the approaches' Travel](../approaches.md#travel); nothing there is repeated here.

## The owner's words

On 2026-12-07: "Re the hip turn, after the face punch the next work item will be locomotion. So
please note and locomotion deficiencies that you stumble across (or any other locomotion related
ideas that mind be useful)."

No goal is set yet: its bar and its first step are the owner's to give when it is taken up.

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
  measured. The stroke's part in it was read and is not the whole: its lumbar goal (`lean`)
  from 0.15 to 0.05 took the fold out for one looker and left "leans back as the punch starts,
  then folds forward" for the next, who also saw a dragging rear foot. A back-then-forward
  trunk under a walking throw is what both saw, so what is left is the walk's carriage under a
  blow. `lean` is not free to set for it either: it is in the reach the punch is admitted by,
  and under 0.15 it costs about an error of the punch's worth (-0.0024 to -0.0029 ± 0.0023 at
  2775 first runs in fights).
- **No step and no shift of weight goes into the blow.** A fresh looker on the punch with its
  rear hand held firm (look `b29f4615dfab`; 15 landed, 13 elsewhere, 3 guarded, 1 missed of 32;
  "looks false"): the stance stays narrow, the trunk leans back away from the target as the arm
  goes out ("head behind the hips", "nothing drives forward from the hips and feet"), and in one
  strip the body falls forward into the foe. The fourth looker in a row to name the trunk going
  back under the arm; this one never saw the fold forward. Seen in frames, not measured. It is
  the second item above from the other side: the stroke cannot ask the legs for a step into the
  blow without taking them from the walk.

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
