# Locomotion, restructured

**Begun 2026-12-11.** The owner: "what i really want is to clean up the architecture, delete old
stuff that's irrelevant, and get the basic locomotion to a good state (in terms of not tripping
over itself, etc.). i want a simple and general locomotion framework that basically works,
something that can serve as a reasonable baceline for future developent"; and, of this plan,
"let's just do the restructure, and then have separate tasks for skills development".

Before it, the same day: a fighting gait (sturdy) and a travel gait (fast), where the work had grown
"a sprawling number of different concepts (different variations, stance, etc.)" with names that
"are not intuitive"; "i want to rubustly be able to switch from walk to run, and to be able to have
a casual walk and a braced walk. and all of this to be well factored without duplication";
"everything that the fighter selects should be a skill"; "i think a discrete choice of gait makes
sense"; "i don't want dead code".

This plan is the restructure alone: the code takes the framework below and computes what it
computes now. Making locomotion work better is skill development, each piece its own hub task
after it ([after the restructure](#after-the-restructure)).

## Where it stands

The locomotion a fighter holds is spread over three skills, which overlap:

- **`stance`** is the balance engine: it carries the centre of mass over the feet and steps to
  catch it, under every action. It is listed as a skill with two variations, `stance` and
  `upright`, fixed when the fighter is built; the Mind never selects it. `upright` carries any walk
  at the body's own height.
- **`stance-walk`** is five settings of the balance engine's walk: braced, footwork (braced, first
  step on the foot nearer the way), quick-start (braced, a lean before the first lift), staggered
  and strides. A fighter may hold several; Move changes between them on the move, and each carries
  its own height (`GAIT_STANCES`), so the Mind already picks height by picking a walk.
- **`walk-run`** walks by its own stride settings on the balance engine below 0.86 m/s, runs on its
  run cycle above, and hands over inside itself.

So there are two walks, a height setting on the engine that the fighter cannot select, and a
handover only one gait has.

## The framework

| Piece | What it is | Who chooses |
| --- | --- | --- |
| **Balance** | the engine that stands, walks and catches whenever a foot bears: today's `stance`, renamed | no one: always on, internal, not a skill |
| **Run cycle** | the engine that runs, with a flight phase: today's run cycle | no one: used above a walk's top speed |
| **Walk** | one skill whose variations are settings records: height, feet, knee, how the stride grows with speed, how it starts | the Mind, per move, with the place and the pace |
| **The handover** | walk to run above the walk's top speed, run back to the walk it came from below it; one mechanism for every walk | no one: the pace asked decides |
| **Posture asked** | whichever skill is active asks balance for the posture it needs: a walk record while walking, a guard or a strike while it holds the body | the skill itself |

- Each concern lives once: balance holds posture, a record says how to step, the run cycle runs,
  the handover switches. A new way of walking is a new record, with no code and no seam.
- The arms stay the guard's. The legs publish their state (the step's phase, which foot bears, the
  speed) for the guard to read, as agreed for the legs and the rest together on 2026-12-08.
- Two engines, not one: a walk always has a foot bearing, and balance keeps the body over it; a run
  flies, and is held up by where each foot lands. One engine for both is a research project; one
  handover between the two is not.

## The restructure

The owner: "clean up the code and don't waste time". Each step lands on main on `npm run check`
and `npm test`; a step that renames what a config names adds `npm run build`, a headless look at
the Arena with the mind editor open, and the inventory. Steps 0 and 1 delete and rename, which the
type check proves, and run no fingerprint. Steps 2 to 4 move logic, and each runs the default
fingerprint (a few minutes), naming every case it moves; the `--full` fingerprint runs once, after
step 4. What a step leaves that nothing uses (a type, a setting, a script, an asset, a test) is
deleted in that step: no dead code stays. A save a step reshapes is a cache: its stale banks are
deleted and rebuilt by the next task that needs one, never replayed up front.

0. **The dead swept first**: every locomotion type, setting, script, asset and test that nothing
   uses today is deleted, found by what imports and reads it, before anything is renamed.
1. **Balance**: `stance` renamed `balance`, its `upright` setting gone to step 2. Balance leaves
   the skill list: a fighter never selects it.
2. **The walk's records**: `stance-walk` becomes `walk`, its variations records of settings, each
   named for what it is:
   - `square`, today's braced: the feet side by side, at standing height, now with quick-start's
     lean before the first lift (`fallsToStart`), which the warrior holds, so the warrior moves as
     before;
   - `staggered`, as it is: one foot ahead, lower;
   - `boxer`, today's strides: staggered feet on a boxer's guard knee, steps lengthening to a
     person's stride;
   - `upright`, today's `stance/upright` over strides: the boxer's steps at the body's own height.

   Footwork and quick-start, each braced with one start setting, go; footwork's first step on the
   nearer foot (`startsToward`), held by none, goes with it. The rogue and the skeleton, which walk
   braced without the lean, take it: the one change to how a fighter moves in the restructure,
   named by the step's fingerprint, not judged in the hub first.
3. **The run and the handover**: walk-run's own walk becomes the walk record `travel`, `walk-run`
   becomes `run`, and the handover moves out of it into the shared layer, one for every walk. Its
   versions: `run`, today's default, and `run-new`, today's its-way (it runs only on a way a run
   can take, with its own arms, lean and placing). The run's quick-start (its walk's lean, now the
   record's) and `authored` (the run with its learned corrections off, held by no fighter) go.
   Nothing else moves.

After it: balance, internal; the walk's `square`, `staggered`, `boxer`, `upright` and `travel`; the
run's `run` and `run-new`. `boxer`, `upright` and `run-new` are in development: each skill task
ends with one of what it was built to beat, so the run task leaves one run and one walk to travel
in, and no name says "new".
4. **The legs' and the motor's insides**, each on the allocation ceilings (arithmetic every bout
   runs), a step that touches the paw motor naming the test that covers it:
   - **The legs say what they can do in one record**: `Locomotion`'s nine optionals one required
     report with nulls (`src/skills/framework/locomotion-part.ts`); the two types named `Gait`
     (that file's and `locomotion/shared/quadruped/parts.ts`'s) two names; the lookup that tries
     `GaitPart` then `PawGaitPart` (`assembly.ts`, `gait-choice/index.ts`,
     `src/minds/option/options/places.ts`) one export.
   - **A step of balance is one value**: a union by phase that says whose step it is (a skill's
     swing has no owner, the gait's has; the kick and the back-step read it), in place of
     `reading.phase`, `reading.own`, `step.swing` and seven flags beside them, and `reset`'s twenty
     fields (`src/control/stance/state.ts`, `gait.ts`, `stance.ts`). It reshapes what a body
     remembers, so its fingerprint runs with `--relay 127`.
   - **A motor's reading is not balance's**: a motor reads its support (the centre of mass, what
     bears the body), and phase, step and strides are asked of balance (`MotorControl.reading`,
     `BodyView.stance`, `Body.envelope`, `LayerOptions.stance`, `Carrying<G>`'s readers; the paw
     motor makes one up, `quadruped/paw-motor.ts`).
   - **A goal's kind is a field**: `StanceGoal`, `SwingGoal` and `EffectorGoal` (thirteen optionals)
     unions, and two effector goals one path by an id they carry, not a compare of their fields.
   - **Who drives a freedom is written once a motor** (`src/control/motor.ts`, `paw-motor.ts`,
     `supported-motor.ts`): the angle, rate, acceleration, seconds and firmness chains, each its
     own rule, written out first as a table of the three motors, then filled by channel once a
     step into arrays made once.

Done when the framework stands, the fingerprint shows nothing moved but what a step named, and no
dead code is left. The three hub tasks on the old names (its-way, strides, upright) close then;
what they found is in [the approaches](../approaches.md#travel).

## After the restructure

Skill development, each its own hub task, judged by what a person never does: a
person walking, turning, running or stopping with nothing touching them does not fall, does not
drag or stub a foot, does not walk backwards when going forwards, and does not twist off their
facing when they stop. In a drill, none of these is the bar; in bouts, no change may raise one.
The tasks as they stand now, the bars first:

- **The run's bars from people**: the walk changes to the run at 2 m/s, where people change (0.86
  m/s now); the run's drill asks paces up to its measured top speed (4.0 m/s), not a fixed 3.6.
- **The hub counts those events** in every drill trial, as the lapses count them in bouts, and
  judges a change by them; a task may be judged on a named drill, not only a variation's.
- **One drill per piece**: balance (standing, pushes, catches); every walk record by the same
  battery; the handover both ways from every walk; the run. Today's walk-run drill asks one trial
  to enter, hold, keep its corridor, stop, settle and face, so its 6 of 32 hides which is short.
- **Measured numbers from the records**, measured again by the hub when a record changes
  (`GAIT_STANCES` today cannot be measured again).
- **Balance stops as a person does**: a walk follows a stop cleanly at no more than 0.5 m/s² now
  (`assets/skills/locomotion/stops.json`), where a person stops a walk in a step or two.
- **Not tripping over itself**, and **the handover made robust** (the run's entry and its stop).

## Beside it

- **A fight's recipe by its sides**: `DuelRecipe` as `sides: Record<Side, SideRecipe>`. A saved
  fight row or bank is a cache of what the game plays, never a reason to keep a worse shape; a kept
  row no replay can make again is converted to the new shape.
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
