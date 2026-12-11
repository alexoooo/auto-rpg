# Locomotion, restructured

**Begun 2026-12-11.** The owner: "i want to have locomotion that works in a fight and also works to
get somewhere fast. i want clean code, and i don't want to waste time. that's literally all i'm
saying." And: "what i really want is to clean up the architecture, delete old stuff that's
irrelevant, and get the basic locomotion to a good state (in terms of not tripping over itself,
etc.)"; "let's just do the restructure, and then have separate tasks for skills development";
"everything that the fighter selects should be a skill"; "i don't want dead code".

This plan is the restructure, then the hub's measure that makes the skill work after it fast to
judge. The restructure changes no fighter's movement but where it names one. Making locomotion work
better is skill development, each piece its own hub task after it
([after the restructure](#after-the-restructure)). Every step below was read against the code on
2026-12-11.

## Where it stands

The locomotion a fighter holds is spread over three skills:

- **`stance`** is the balance engine: it carries the centre of mass over the feet and steps to
  catch it, under every action. It is listed as a skill with two variations, `stance` and
  `upright`, fixed when the fighter is built; the Mind never selects it.
- **`stance-walk`** is five settings of the balance engine's walk: braced, footwork, quick-start,
  staggered and strides. The warrior holds quick-start and staggered, the rogue and the skeleton
  braced. Move changes between held walks on the move, each at its own height (`GAIT_STANCES`).
- **`walk-run`** walks on the balance engine by its own stride, runs on its run cycle above its
  record's switch speed (the man's 0.95 m/s), and hands over inside itself, under one learned actor
  that corrects both. Its variations: walk-run (every character's), quick-start, authored and
  its-way.

## The framework

| Piece | What it is | Who chooses |
| --- | --- | --- |
| **Balance** | the engine that stands, walks and catches whenever a foot bears: today's `stance`, renamed | no one: always on, internal, not a skill |
| **Walk** | the fighting walks: one skill whose variations are records of settings (height, feet, knee, stride, start) | the Mind, per move |
| **Run** | getting somewhere fast: one skill, its own walk, the run cycle and the handover between them, under its learned actor | the Mind, per move |
| **Move** | changes to the walk or run the Mind picks, on the move | the Mind's pick |

- Each concern lives once. A new way of walking is a new record, not new code.
- The run keeps its own walk: its learned actor corrects the walk's height and heading as well as
  the run, so the two are one skill. The walk changes to the run by pace inside the run; Move
  changes between skills by the Mind's pick, at double support. They are two mechanisms because
  they do two things.
- The arms stay the guard's. The legs publish their state (the step's phase, which foot bears, the
  speed) for the guard to read.

## The restructure

Each step lands on main on `npm run check` and `npm test`; a step that renames what a config names
adds `npm run build`, a headless look at the Arena with the mind editor open, and the inventory
(it names the measured minds' read stamps a rename moves). Steps 0 and 1 delete and rename, which
the type check proves, and run no fingerprint. Steps 2 to 4 move logic, and each runs the default
fingerprint (a few minutes), naming every case it moves; the `--full` fingerprint runs once, after
step 4. What a step leaves that nothing uses is deleted in that step. A renamed skill gives its
fighters new hub ids (`hub/fighter.mjs` hashes the config): their ratings and banks are caches,
rebuilt by the next task that needs one, never replayed up front.

0. **The dead swept first** (about 12 files edited, 4 deleted):
   - `TurnStartup`, set by nothing, and its plumbing (`shared/locomotion.ts`,
     `shared/stance-walk.ts`, `stance-walk/index.ts`); the `turnLimit` and `turnStep` knobs no
     config sets, their defaults kept as constants.
   - walk-run's stop lookup, which `stops.json` has no row for, and that file's unused `runs` header.
   - the stance part's `kneeBend`, `soleMargin` and `supportInset`, set by nothing.
   - `research/skills/locomotion/locomotion-run.mjs` and `person-gait.ts`, which nothing runs.
   - `export` dropped from what only its own file uses (`BodyCarriage`, `CARRIAGES`, `kneeLower`,
     `STANCE_STOPPING`, `STANCE_LAG`, `STANCE_STOPS`, `StanceWalkSettings`, `stopsTable`,
     `cornerRoom`, `WalkRunRecord`).
1. **Balance**: `stance` renamed `balance`, and it leaves the skill list: a fighter never selects
   it. Its `upright` setting moves to step 2's record.
2. **The walk's records**: `stance-walk` becomes `walk`, its variations records of settings:
   - `square`, today's braced with quick-start's lean before the first lift (`fallsToStart`) and
     quick-start's measured stop row (`stops.json`), so the warrior, who holds quick-start, moves
     as before; the rogue and the skeleton take the lean, the one change to how a fighter moves,
     named by the step's fingerprint;
   - `staggered`, as it is;
   - `boxer`, today's strides: staggered feet on a boxer's guard knee, steps lengthening to a
     person's stride;
   - `upright`, today's `stance/upright` over strides: the boxer's steps at the body's own height.

   Footwork (`FOOTWORK_STEPS`, its stop row, a copy of braced's) and quick-start as a variation go,
   with `startsToward` and its branch in `gait.ts` (`START_EVEN`). `docs/architecture.md`'s line
   on footwork goes with it.
3. **The run**: `walk-run` becomes `run`, its own walk and learned actor kept. Its handover, the
   walk-to-run and run-to-walk decision now inside its goal (`walk-run.ts`), becomes one function
   of the walk and the cycle inside the run. Its-way goes (the owner, 2026-12-11): its record
   (`its-way.json`), its `onItsWay` path and the nine run-cycle options only it sets
   (`cycle-run.ts`), keeping `stepBrake`, which the run's stop reads. The run's quick-start and
   `authored` go, with `authored.json`, their gait entries, their rows in `stance-stops.mjs` and
   `stance-trials.mjs`, and `tests/skills/variations.test.mjs`'s test built on them, rewritten on
   the run that stays. Its-way's hub task closes with its finding in
   [the approaches](../approaches.md#travel).
4. **The legs say what they can do in one record**: `Locomotion`'s ten optionals one required
   report with nulls, each null meaning what absent means now
   (`src/skills/framework/locomotion-part.ts`); the two types named `Gait` (that file's and
   `locomotion/shared/quadruped/parts.ts`'s) two names; the `GaitPart`-then-`PawGaitPart` lookup in
   `assembly.ts` and `src/minds/option/options/places.ts` one export.
5. **The hub counts what a person never does in a drill**: in every drill trial, as the lapses
   count them in bouts (`hub/lapses.mjs`): falls with nothing touching, stubs (a foot sliding past
   0.25 m once down), walking backwards when going forwards, twists off the facing at a stop, and
   the swing foot's lift at its middle, in cm. A task is judged by them, and may be judged on a
   named drill, not only its variation's. Built and read for the man first.

Done when balance, the walk's four records and the run stand, the fingerprint shows nothing moved
but what a step named, no dead code is left, and step 5 reads the walk and the run. The strides
and upright tasks are opened again under `boxer` and `upright`.

## After the restructure

Skill development, each its own hub task, in this order, for the empty-handed warrior alone (the
owner, 2026-12-11: "first we need to get one thing to work before we waste time on others"): the
man with both hands empty, his drills, his looks and his mirror. The other bodies only keep
building and passing the checks. Each task is judged first on step 5's direct measures (minutes),
then a look, then the mirror once at the end, only to show no bout got worse. Its status opens with
whether its fault measurably improved.

1. **The swing foot stops dragging**, in balance's stepping, so every walk takes it: in bouts the
   warrior stubs 0.82 ± 0.18 times a bout, every long slide a foot lifted under 1 to 2 cm where
   its walk asks 5. Why the lift falls short is the first reading.
2. **Balance stops as a person does**: a walk follows a stop at no more than 0.5 m/s² now
   (`stops.json`), where a person stops a walk in a step or two; a sidestep's stop yaws about 23°.
3. **The fighting walk**: `boxer` and `upright` against `staggered` and `square` on the same
   measures, ending with the records the fighters hold; the rest go.
4. **The run's handover made robust**: its entry from a stand and its stop. The walk changes to the
   run at 2 m/s, where people change; the run's drill asks paces up to its measured top speed (4.0
   m/s), not a fixed 3.6; one drill per piece (the walk's battery, the run, the handover both ways)
   in place of one trial that asks all of them.
5. **Measured numbers from the records**, measured again by the hub when a record changes
   (`GAIT_STANCES` today cannot be).

## Beside it

Cleanups outside locomotion's structure, each its own task, each a change of behaviour or saved
state as noted:

- **A step of balance is one value**: a union by phase that says whose step it is, in place of
  `reading.phase`, `reading.own`, `step.swing` and the step's flags, and `reset`'s twenty fields
  (`src/control/stance/state.ts`, `gait.ts`, `stance.ts`, about 140 uses). Reshapes what a body
  remembers: fingerprint with `--relay 127`.
- **A motor's reading is not balance's** (`MotorControl.reading`, `BodyView.stance`, about 115
  reads in 35 files). The paw motor makes up a phase that strike windows, steering and percepts
  read: changes quadrupeds unless an equal one is kept.
- **A goal's kind is a field**: `EffectorGoal`'s thirteen optionals and `StanceGoal`'s and
  `SwingGoal`'s six each as unions; one path per goal by an id it carries, not a compare of its
  fields, which changes when a path restarts.
- **Who drives a freedom is written once per motor** (`motor.ts`, `paw-motor.ts`,
  `supported-motor.ts`): the three motors handle firmness differently today (the paw motor drops
  `path.firm`), so one table changes behaviour unless it keeps the differences.
- **A fight's recipe by its sides**: `DuelRecipe` as `sides: Record<Side, SideRecipe>`. A saved
  fight row or bank is a cache, never a reason to keep a worse shape.
- **Ways up by the strikes' door** (`TechniquePart`, `makeSkills`' `more`,
  `src/skills/assembly/assembly.ts`): held back at `19b3dc2b5`, since a technique needs three
  things no executor's maker has (the mind's motor and guard, the one shared ground body, a role
  of its own).
- **One Cholesky** (`src/core/math/flat.ts`, `src/control/solve.ts`): one factoring function if the
  two solves' operations and order match.
- **The hub's two workflows one shape**: the ratings task behind `skillWorkflow`'s `list`, `take`
  and `result` (`hub/server.mjs`, `hub/skill.mjs`).
- **A strike searched on its first runs in fights** (`hub/design.mjs` built; the search not).
- **A bar read from first runs**: whether a skill can reach its bar, read before its fights.
- **The guard holds a free hand firm at its rest place** (`guardRestOf`, `GUARD`,
  `src/skills/guard/shared/guard.ts`): moves every body's guard.
