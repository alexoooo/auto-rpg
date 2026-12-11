# Locomotion, a baseline

**Begun 2026-12-11.** The owner: "what i really want is to clean up the architecture, delete old
stuff that's irrelevant, and get the basic locomotion to a good state (in terms of not tripping
over itself, etc.). i want a simple and general locomotion framework that basically works,
something that can serve as a reasonable baceline for future developent."

Before it, the same day: a fighting gait (sturdy) and a travel gait (fast), where the work had grown
"a sprawling number of different concepts (different variations, stance, etc.)" with names that
"are not intuitive"; "i want to rubustly be able to switch from walk to run, and to be able to have
a casual walk and a braced walk. and all of this to be well factored without duplication";
"everything that the fighter selects should be a skill"; "i think a discrete choice of gait makes
sense".

Out of scope until the baseline stands: the low kick, tuning searches and learned actors over a
gait, the tendon, the muscle ceiling's solver patch, and strikes that ask the legs for a turn or a
step.

## Where it stands

The locomotion a fighter holds is spread over three skills, which overlap:

- **`stance`** is the balance engine: it carries the centre of mass over the feet and steps to
  catch it, under every action. It is listed as a skill with two variations, `stance` and
  `upright`, fixed when the fighter is built; the Mind never selects it. `upright` carries any walk
  at the body's own height: it passes its drill 32 of 32, and its fighters lost its mirror
  (−0.152 ± 0.032 a bout) throwing from about 4 cm higher.
- **`stance-walk`** is five settings of the balance engine's walk (braced, footwork, quick-start,
  staggered, strides). A fighter may hold several; Move changes between them on the move, and each
  carries its own height (`GAIT_STANCES`), so the Mind already picks height by picking a walk.
- **`walk-run`** walks by its own stride settings on the balance engine below 0.86 m/s, runs on its
  run cycle above, and hands over inside itself. Its drill passes 6 of 32; the misses are at the
  handovers (16 short of the run's entry, 13 at the stop).

So there are two walks, a height setting on the engine that the fighter cannot select, and a
handover only one gait has. In bouts (the man against himself, 2026-12-08, 22 bouts): 0.14 falls a
bout with nothing touching, 0.82 stubs a bout, 2.3 s a bout walked backwards.

## The framework

| Piece | What it is | Who chooses |
| --- | --- | --- |
| **Balance** | the engine that stands, walks and catches whenever a foot bears: today's `stance`, renamed | no one: always on, internal, not a skill |
| **Run cycle** | the engine that runs, with a flight phase: today's run cycle | no one: used above a walk's top speed |
| **Walk** | one skill whose variations are settings records: height, feet, knee, how the stride grows with speed | the Mind, per move, with the place and the pace |
| **The handover** | walk to run above the walk's top speed, run back to the walk it came from below it; one mechanism for every walk | no one: the pace asked decides |
| **Posture asked** | whichever skill is active asks balance for the posture it needs: a walk record while walking, a guard or a strike while it holds the body | the skill itself |

- Each concern lives once: balance holds posture, a record says how to step, the run cycle runs,
  the handover switches. A new way of walking is a new record, with no code and no seam.
- `upright` stops being a balance setting; its height is a walk record's, so the fighter selects
  it. Walk-run's own walk becomes a walk record; walk-run becomes the run.
- The arms stay the guard's. The legs publish their state (the step's phase, which foot bears, the
  speed) for the guard to read, as agreed for the legs and the rest together on 2026-12-08.
- Two engines, not one: a walk always has a foot bearing, and balance keeps the body over it; a run
  flies, and is held up by where each foot lands. One engine for both is a research project; one
  handover between the two is not.

## The baseline, when it stands

Each bar is what a person does, not a number chosen: a person walking, turning, running or
stopping with nothing touching them does not fall, does not drag or stub a foot, does not walk
backwards when going forwards, and does not twist off their facing when they stop. The bars before
this plan were thresholds far from the work and tangled into one count (the Skeleton knocked out
within 60 s in 75% of bouts; one run trial that enters, holds, stops, settles and faces), so no
change could be seen to move them.

1. **The framework exists**: one balance, one walk of settings records, one run, one handover, no
   second walk, and the old cleared as the owner named.
2. **In the drills, nothing a person never does**: no fall, no stub, no walking backwards and no
   slip off the facing, standing, walking, turning, changing to the run and back, and stopping, on
   the man, the woman and the Skeleton. A drill has nothing else going on, so none is the bar.
3. **In bouts, a ratchet**: the same events counted in the man's bouts against himself
   (2026-12-08: 0.14 falls a bout with nothing touching, 0.82 stubs, 2.3 s backwards), and no
   change may raise one. A bout has blows in it, so it has no bar.
4. **A fresh look** on strips of a walk, a turn, a run and a stop says each moves like a person.

Numbers the framework needs are taken from people: the pace at which a walk changes to a run (near
2 m/s), and a walk stopped in a step or two.

Each change is judged by one question: did it remove an event a person never has, without adding
one anywhere else?

## The hub's part

Every change to a skill is worked as a hub task, and the hub judges a change today by its drill's
passes and value, its look's verdict and its share of fights won. The baseline asks another
question: did it remove an event a person never has, without adding one anywhere? So the hub
gains, each general to every task and none locomotion's own case:

- **H1. A measure is judged on the files it plays.** Today any commit to main marks every running
  measure "not judged, the code moved past it"; the merge of 2026-12-11 threw away all three
  locomotion tasks' readings. The hub keys a measure by the content of the files it plays
  (`codeKey`, `hub/code.mjs`), but those are all of `src/`, and the merge rewrote comments and
  renamed locals across about 420 of them. Each file is keyed by its code with comments and
  whitespace taken out, so a commit that only rewrites comments leaves a measure standing; one
  that renames a local still moves it. Not by the fingerprint: it is a sample, and a measure is
  not skipped on a sample. A measure that plays a snapshot of its commit is the whole mend, and a
  large one.
- **H2. The events a person never has, counted.** Each drill trial counts its falls, stubs, seconds
  walked backwards and slips off the facing, as the bouts' lapses (`hub/lapses.mjs`) count them in
  fights; a measure reports both, its drill's and its fights'.
- **H3. A change judged by them.** A change that raises any count, in its drill or in its fights,
  past that count's error, is reported as worse, whatever its value; one that lowers one and raises
  none is better.
- **H4. A task on a drill, not only on a variation.** A task names the drill it is judged on (a
  piece's: balance, the walk records' battery, the handover, the run), so one task can hold a piece
  that is not one skill's variation.
- **H5. Measured numbers measured again by the hub**: a job that measures a record's numbers (its
  speed limits, height and stance) and writes them where the code reads them, asked when the record
  changes. An agent's shell may not run those scripts; the hub runs them within its budget.
- **H6. A task kept through a rename**: when a skill or a variation is renamed, its task, its
  history and its best follow it.

## The changes, in order

Each lands on its checks before the next; a change that claims no change shows it on the
fingerprint.

1. **The hub's part** (above), H1 to H6, each landed with its tests before the framework moves.
2. **The walks a fighter can pick, listed for the owner**: braced, staggered, strides and the
   rest, each with its rating gap to the frontier and whether it is a lead. A fighter can
   still hold each, so whether it stays is the owner's; the owner names what goes.
3. **The framework, with nothing moved**: balance renamed from `stance`; walk records as the walk
   skill's variations; `upright` as a walk record; walk-run's walk as a walk record; the handover
   moved out of walk-run into the shared layer. What it leaves that nothing uses (walk-run's own
   walk, balance's `upright` setting, and every script, asset and test only they needed) is
   deleted in the same step: no dead code stays. How a walk starts is every walk's, not a pick:
   the footwork's start on the foot nearer the way (`startsToward`) and the quick start's lean
   before the first lift (`fallsToStart`), a person's without choosing, each kept for every walk
   where its drill shows it removes a stumble or a slip and dropped where not; the `footwork` and
   `quick-start` variations, then braced's twins, go with it. Each step claims no change and the fingerprint
   shows none, but `upright`'s, whose fighters now select it. With it, the legs' and the motor's
   seams, each on the `--full` fingerprint and the allocation ceilings (arithmetic every bout runs),
   a step that touches the paw motor naming the test that covers it:
   - **The legs say what they can do in one record**: `Locomotion`'s nine optionals one required
     report with nulls (`src/skills/framework/locomotion-part.ts`); the two types named `Gait`
     (that file's and `locomotion/shared/quadruped/parts.ts`'s) two names; the lookup that tries
     `GaitPart` then `PawGaitPart` (`assembly.ts`, `gait-choice/index.ts`,
     `src/minds/option/options/places.ts`) one export.
   - **A step of balance is one value**: a union by phase that says whose step it is (a skill's
     swing has no owner, the gait's has; the kick and the back-step read it), in place of
     `reading.phase`, `reading.own`, `step.swing` and seven flags beside them, and `reset`'s twenty
     fields (`src/control/stance/state.ts`, `gait.ts`, `stance.ts`). Reshapes a body's save, so the
     banks are played again; `--relay 127`.
   - **A motor's reading is not the stance's**: a motor reads its support (the centre of mass,
     what bears the body), and phase, step and strides are asked of balance
     (`MotorControl.reading`, `BodyView.stance`, `Body.envelope`, `LayerOptions.stance`,
     `Carrying<G>`'s readers; the paw motor makes one up, `quadruped/paw-motor.ts`).
   - **A goal's kind is a field**: `StanceGoal`, `SwingGoal` and `EffectorGoal` (thirteen optionals)
     unions, and two effector goals one path by an id they carry, not a compare of their fields.
   - **Who drives a freedom is written once a motor** (`src/control/motor.ts`, `paw-motor.ts`,
     `supported-motor.ts`): the angle, rate, acceleration, seconds and firmness chains, each its
     own rule, written out first as a table of the three motors, then filled by channel once a
     step into arrays made once.
   - **A fight's recipe by its sides**: `DuelRecipe` as `sides: Record<Side, SideRecipe>`. A saved
     fight row or bank is a cache of what the game plays, never a reason to keep a worse shape;
     a kept row no replay can make again is converted to the new shape.

   Every change in this step that reshapes a save lands together, so the banks are played again
   once.
4. **One drill per piece**, each a hub task on its drill (H4): balance (standing, pushes,
   catches); every walk record by the same battery; the handover both ways from every walk; the
   run. A miss names its piece. Today's
   walk-run drill asks one trial to enter, hold, keep its corridor, stop, settle and face, so its
   6 of 32 hides which is short.
5. **Measured numbers from the records**: each record's speed limits, height and stance measured by
   one battery and measured again by the hub whenever the record changes (H5); nothing measured is typed into code
   (`GAIT_STANCES` today cannot be measured again; walk-run's copied envelope was stale).
6. **Not tripping over itself**: the falls with nothing touching and the stubs, each traced to its
   piece by the drills and the bouts' ledger (`hub/lapses.mjs`), and mended there.
7. **Balance stops as a person does**: a walk now follows a stop cleanly at no more than 0.5 m/s²
   (`assets/skills/locomotion/stops.json`), where a person stops a walk in a step or two. Mended in
   balance, it mends every walk's stop and the run's handback together.
8. **The handover made robust**: the run's entry and its stop, under step 4's handover cells.
9. **Sourced bars**: the walk-to-run pace (0.86 m/s now; people change near 2 m/s) and the run's
   top-speed bar (3.6 m/s now) from what people do and what a fighter needs.

## The owner's to decide

- Which pickable walks go (step 2).
- The run's top-speed bar (step 9).
- The names, once the framework stands: balance, walk, run, and each walk record's.

## Beside it

- **Ways up by the strikes' door** (`TechniquePart`, `makeSkills`' `more`,
  `src/skills/assembly/assembly.ts`): read and held back at `19b3dc2b5`, since a technique needs
  three things no executor's maker has (the mind's motor and guard, the one shared ground body,
  a role of its own).
- **One Cholesky** (`src/core/math/flat.ts`, `src/control/solve.ts`): the bearing's solve and the
  stance's each write the factoring and the two triangular solves; if the operations and their
  order match, one function in `flat.ts`. They stay two solves.
- **The hub's two workflows one shape**: the ratings task behind `skillWorkflow`'s `list`, `take`
  and `result` (`hub/server.mjs`, `hub/skill.mjs`), so the routes are one.
- **A strike searched on its first runs in fights**: the design is built (`hub/design.mjs`); a
  search scored on that level, with the tune's budget, stop and confirmation, is not.
- **A bar read from first runs**: whether a skill can reach its bar, read before its fights.
- **The guard holds a free hand firm at its rest place** (`guardRestOf`, `GUARD`,
  `src/skills/guard/shared/guard.ts`), as the head punch's stroke does: after a blow the hand
  drops under joint angles alone. It moves every body's guard.
