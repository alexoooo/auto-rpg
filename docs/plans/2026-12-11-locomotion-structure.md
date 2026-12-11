# Locomotion, restructured

**Begun 2026-12-11.** The owner: "i want to have locomotion that works in a fight and also works to
get somewhere fast. i want clean code, and i don't want to waste time. that's literally all i'm
saying." And: "what i really want is to clean up the architecture, delete old stuff that's
irrelevant, and get the basic locomotion to a good state (in terms of not tripping over itself,
etc.)"; "let's just do the restructure, and then have separate tasks for skills development";
"everything that the fighter selects should be a skill"; "i don't want dead code"; "this plan
should involve running the hub zero times, i just want to get the code mess untangled, to be in a
position to iterate on a clean state"; a fix to balance is developed "beside the existing balance
... to be able to test old vs new".

This plan untangles the code and runs the hub zero times. It changes how a fighter moves in one
place, named in step 3; everywhere else the fingerprint shows nothing moved. Making locomotion work
better is skill development, each piece its own hub task after it
([after the restructure](#after-the-restructure)). Every step below was read against the code on
2026-12-11.

## Where it stands

The locomotion a fighter holds is spread over three skills, two pickers and a dodge filed as a gait:

- **`stance`** is the balance engine: it carries the centre of mass over the feet and steps to
  catch it, under every action. Its variations `stance` and `upright` are fixed when the fighter is
  built; the Mind never selects it.
- **`stance-walk`** is five settings of the balance engine's walk: braced, footwork, quick-start,
  staggered and strides. The warrior holds quick-start and staggered, the rogue and the skeleton
  braced; no fighter holds footwork or strides.
- **`walk-run`** walks on the balance engine by its own stride, runs on its run cycle above its
  record's switch speed (the man's 0.95 m/s), and hands over inside itself, under one learned actor
  that corrects both. Its variations: walk-run (every character's), quick-start, authored and
  its-way.
- **`move`** and **`gait-choice`** are two locomotion parts that both wrap the gaits by the same
  `move()`; `gait-choice` is Move without an `otherwise`, with its own idle legs.
- **`back-step`** sways the body back out of reach and in again. It is filed as a gait
  (`travels: false`) only to get the legs, and builds its own staggered walk inside.

Beneath them the words cross: **stance** names the engine (`src/control/stance/`, `StanceGoal`,
`StanceTuning`, `StanceControl`, `StanceReading`, `BodyView.stance`), the feet (`StanceFeet`, and
`stanceFeet` in `src/control/support.ts` beside `stanceFeetOf` in
`src/skills/locomotion/shared/stance-feet.ts`) and the bearing phase of a step; **gait** names the
engine's stepping (`gait.ts`, `GaitTuning`), a config role (`GaitPart`), Move's choices (`Gait`,
`GaitName`, `MoveGait`) and pieces of the run (`gait-assist.ts`, `gait-scale.ts`). What a walk
can do, measured, is read by four files (`control/stance/stance-envelope.ts`,
`shared/stance/envelope.ts`, `shared/envelope-table.ts`, `walk-run/walk-run/envelope.ts`) beside
`stops.ts` and `GAIT_STANCES` in code.

## The framework

| Piece | What it is | Who chooses |
| --- | --- | --- |
| **Balance** | the engine that stands, walks and catches whenever a foot bears: today's `stance`, renamed | the fighter holds one variation, fixed when built; the Mind never switches it |
| **Walk** | the fighting walk: one skill, two records of settings (`square`, `staggered`) | the Mind, per move |
| **Run** | getting somewhere fast: its own walk, the run cycle and the handover between them, under its learned actor | the Mind, per move |
| **Move** | changes to the walk or run the Mind picks, on the move | the Mind's pick |
| **Back step** | a dodge: a skill that shapes the legs goal over the walk, as a kick does | the Mind |
| **Navigation** | where to walk: straight where clear, or round what it senses | the Mind |

- Each concern lives once. A new way of walking is a new record, not new code.
- **Balance stays a held skill with variations**, so a better balance is built as a second
  variation beside the old one, both picked per fighter in the mind editor and compared on the same
  drills by the hub. Walk, Run and Back step run on whichever balance the fighter holds.
- A fix that helps every walk (a start, a foot's lift) goes into balance or into Walk's shared
  settings, never into a new record.
- The run keeps its own walk: its learned actor corrects the walk's height and heading as well as
  the run, so the two are one skill. The walk changes to the run by pace inside the run; Move
  changes between skills by the Mind's pick, at double support.
- The arms stay the guard's. The legs publish their state (the step's phase, which foot bears, the
  speed) for the guard to read.

**One vocabulary**, used in code, configs and documents:

- **balance**: the engine, its goal, tuning, control and reading (`src/control/balance/`,
  `BalanceGoal`, `BalanceTuning`, `BalanceControl`, `BalanceReading`).
- **steps**: balance's stepping (`gait.ts` → `steps.ts`, `GaitTuning` → `StepTuning`).
- **stance** and **swing**: only the two phases of a step ("stance knee", "swing foot").
- **feet**: the ends a body stands on (`Feet`, one `feetOf`).
- **gait**: only a way of travelling Move switches to: Walk's records, Run, a quadruped's trot or
  crawl. Anything else named gait is renamed by what it is.
- **carriage**: how the body stands while it walks (feet apart, staggered, lowered).
- **record**: the settings of one of Walk's or Run's variations.

## The restructure

Each step lands on main on `npm run check` and `npm test`. A step that renames what a config names
adds `npm run build`, a headless look at the Arena with the mind editor open, and the inventory (a
rename moves the measured minds' read stamps). A step that moves logic runs the default fingerprint
(a few minutes) and must show nothing moved, or names each case it moves and why; the `--full`
fingerprint runs once, after step 10. What a step leaves that nothing uses is deleted in that step.
A renamed skill gives its fighters new hub ids (`hub/fighter.mjs` hashes the config): their
ratings and banks are caches, rebuilt by the next hub task that needs one. The hub's open tasks on
what this plan deletes (its-way, strides, upright, the run's quick-start and authored) are closed
by the first hub session after it; this plan runs no hub.

0. **The dead swept, by rule, not by list.** Deleted: every optional knob, field and flag no config,
   asset or test sets, its default kept as a constant where its code stays; every branch behind
   one; every `export` used only in its own file; every `research/` script no hub recipe
   (`hub/recipe.mjs`) or test runs, then the knobs only it set. Read on 2026-12-11 and so already
   in: `TurnStartup` and its plumbing, the `turnLimit` and `turnStep` knobs; the stance part's
   `kneeBend`, `soleMargin`, `supportInset`; `ankleSpare` (set only by
   `research/skills/recovery/witness/crouch-regain.mjs`, which no recipe runs); the run cycle's
   `pitchPlace` and `pitchLead`; walk-run's stop lookup, which `stops.json` has no row for, and
   that file's unused `runs` header; `research/skills/locomotion/locomotion-run.mjs` and
   `person-gait.ts`; the exports `BodyCarriage`, `CARRIAGES`, `kneeLower`, `STANCE_STOPPING`,
   `STANCE_LAG`, `STANCE_STOPS`, `StanceWalkSettings`, `stopsTable`, `cornerRoom`,
   `WalkRunRecord`. No fingerprint: a knob nothing sets moves nothing.
1. **The vocabulary**, applied everywhere: `stance` renamed `balance` (the skill, `src/control/stance/`
   and every type of the engine), its `upright` variation gone, `balance` its one variation; the
   feet one type and one function; balance's stepping `steps`; every other gait name renamed by
   what it is. Renames only; proved by the type check.
2. **Move is the one picker**: `gait-choice` folded into Move (a Move with no gait held stands on
   idle legs), its part, registration and labels gone.
3. **The walk's two records**: `stance-walk` becomes `walk`, its variations two records of
   settings:
   - `square`, today's braced;
   - `staggered`, as it is.

   Both start by quick-start's lean before the first lift (`fallsToStart`), set by Walk for every
   record, not by a record. The run's walk does not take it. `square` takes quick-start's measured
   stop row (`stops.json`), so the warrior, who holds quick-start, moves as before; the rogue and the
   skeleton on `square`, and the warrior on `staggered`, take the lean: **the one change to how a
   fighter moves in this plan**, landed alone, its fingerprint naming each case it moves.
   `GAIT_STANCES`' rows keyed `walk/square` and `walk/staggered`.

   Deleted, the owner's word (2026-12-11): footwork (`FOOTWORK_STEPS`, `startsToward` and its
   branch in `gait.ts`, `START_EVEN`, its stop row), quick-start as a variation, strides and
   upright, with the code only they use: `stepLength`, `steadyAfter`, `steadyWithin`, `swingMost`,
   `vaults`, `steadyGait` and the lengthened-step branches in `gait.ts` and `stance.ts`,
   `STRIDES_CARRIAGE`, `GUARD_KNEE`, the carriage's knee lowering if nothing else sets it, and
   `STRIDES_ARMS`. Their findings stay in [the approaches](../approaches.md#the-walks-height-and-steps),
   with the commit that deleted them. `docs/architecture.md`'s line on footwork goes.
4. **The back step is a skill, not a gait**: it shapes the legs goal (`centre`, `swing`, `footing`,
   `heading`) over the walk Move holds, as a kick sets `footing`, and its Option asks Move for
   `staggered` while it sways. Its own walk inside, its `GaitPart`, `BACK_STEP_GAIT` and
   `SWAYS_FROM` go. The walk's state is now the walk Move holds, not one of its own; the fingerprint
   names any case that moves by it.
5. **The run**: `walk-run` becomes `run`, its own walk and learned actor kept. Its handover, the
   walk-to-run and run-to-walk decision now inside its goal (`walk-run.ts`), becomes one function
   of the walk and the cycle inside the run. Its-way goes (the owner, 2026-12-11): its record
   (`its-way.json`), its `onItsWay` path and the run-cycle options only it sets (`cycle-run.ts`),
   keeping `stepBrake`, which the run's stop reads. The run's quick-start and `authored` go, with
   `authored.json`, their gait entries, their rows in `stance-stops.mjs` and `stance-trials.mjs`,
   and `tests/skills/variations.test.mjs`' test built on them, rewritten on the run that stays.
   Its-way's finding is written in [the approaches](../approaches.md#travel).
6. **What a gait can do, measured, is read in one place**: one module under
   `src/skills/locomotion/shared/` reads each gait's speeds and turns (today's two envelopes),
   its stops (`stops.json`) and how it stands (`GAIT_STANCES`, moved from code into an asset beside
   them), each by the measured body nearest, through one lookup. The four envelope files and
   `stops.ts` go. The inventory shows no row moved.
7. **The legs say what they can do in one record**: `Locomotion`'s ten optionals one required
   report with nulls, each null meaning what absent means now
   (`src/skills/framework/locomotion-part.ts`); `GaitPart` and `PawGaitPart` one part, looked up by
   one export in `assembly.ts` and `src/minds/option/options/places.ts`.
8. **A step of balance is one value**: a union by phase that says whose step it is, in place of
   `reading.phase`, `reading.own`, `step.swing` and the step's flags, and `reset`'s twenty fields
   (`src/control/balance/state.ts`, `steps.ts`, `balance.ts`, about 140 uses). It reshapes what a
   body remembers: fingerprint with `--relay 127`, nothing moved.
9. **A goal's kind is a field**: `EffectorGoal`'s thirteen optionals and `BalanceGoal`'s and
   `SwingGoal`'s six each a union by kind; one path per goal by an id it carries, not a compare of
   its fields. A path restarts exactly where it restarts now; nothing moved.
10. **The motors say once who drives what**: who drives a freedom written once per motor
    (`motor.ts`, `paw-motor.ts`, `supported-motor.ts`), keeping the paw motor's dropping of
    `path.firm` as a stated difference; a motor's reading is not balance's (`MotorControl.reading`,
    `BodyView.stance`, about 115 reads in 35 files), the paw motor keeping the phase it makes up so
    the quadrupeds do not move. Then the `--full` fingerprint.

Done when balance, Walk's two records, the run, Move as the one picker and the back step as a skill
stand; the vocabulary holds (no `stance` outside a step's phase, no `gait` outside what Move
switches to); step 0's rule run again finds nothing; the `--full` fingerprint shows nothing moved
but step 3's lean and what step 4 names; and the hub was not run.

## After the restructure

Skill development, each its own hub task, in this order, for the empty-handed warrior alone (the
owner, 2026-12-11: "first we need to get one thing to work before we waste time on others"): the
man with both hands empty, his drills, his looks and his mirror. The other bodies only keep
building and passing the checks. Each task is judged first on direct measures (minutes), then a
look, then the mirror once at the end, only to show no bout got worse. Its status opens with
whether its fault measurably improved, against its target.

1. **The hub counts what a person never does in a drill**: in every drill trial, as the lapses
   count them in bouts (`hub/lapses.mjs`): falls with nothing touching, stubs (a foot sliding past
   0.25 m once down), walking backwards when going forwards, twists off the facing at a stop, and
   the swing foot's lift at its middle, in cm. A task is judged by them, and may be judged on a
   named drill, not only its variation's.
2. **The swing foot stops dragging**, in balance, as a second variation beside the old: in bouts
   the warrior stubs 0.82 ± 0.18 times a bout, every long slide a foot lifted under 1 to 2 cm where
   its walk asks 5. Target: no stubs in the walk's drill, the lift at least 5 cm.
3. **Balance stops as a person does**: a walk follows a stop at no more than 0.5 m/s² now
   (`stops.json`), where a person stops a walk in a step or two; a sidestep's stop yaws about 23°.
   Target: a walk stopped within two steps, its yaw under 10°.
4. **The run starts and stops**: today it cannot start from a stand, go below 2.75 m/s or stop
   quickly. Built as [the approaches](../approaches.md#starting-and-stopping-the-run)' untried
   capture-point stepper that accelerates to the cycle's pace, its learned actor over it. The walk
   changes to the run at 2 m/s, where people change; the run's drill asks paces up to its measured
   top speed (4.0 m/s); one drill per piece (the walk's battery, the run, the handover both ways).
   Target: 4 m/s from a stand within 2 s, and a stop from it within 1.5 s, none falling.
5. **Measured numbers from the records**, measured again by the hub when a record changes.

## Beside it

Cleanups outside locomotion's structure, each its own task, each a change of behaviour or saved
state as noted:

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
