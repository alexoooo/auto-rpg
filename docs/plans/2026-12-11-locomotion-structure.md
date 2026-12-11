# Locomotion, restructured

**Begun 2026-12-11.** The owner: "i want to have locomotion that works in a fight and also works to
get somewhere fast. i want clean code, and i don't want to waste time. that's literally all i'm
saying." And: "what i really want is to clean up the architecture, delete old stuff that's
irrelevant, and get the basic locomotion to a good state (in terms of not tripping over itself,
etc.)"; "let's just do the restructure, and then have separate tasks for skills development";
"everything that the fighter selects should be a skill"; "i don't want dead code"; "this plan
should involve running the hub zero times, i just want to get the code mess untangled, to be in a
position to iterate on a clean state"; a fix to balance is developed "beside the existing balance
... to be able to test old vs new"; "i don't want to have a giant god object that does everything";
"yes i want to fix the balance mess, i want simple and general code".

**The order**: three plans, each begun when the one before lands.

1. [The cleanup](2026-12-11-locomotion-structure.md): code only, the hub run zero times. It ends
   with balance in four pieces (sense, step, swing, carry) and nothing dead.
2. [The push-off](2026-12-11-push-off.md): hub work. The hub's drill measures, then the step piece
   counts height and the carry piece pushes off.
3. [The locomotion skills](2026-12-11-locomotion-skills.md): hub work. The swing foot, one step
   rule, then the run on balance; the run cycle goes.

This plan is the first: a code cleanup that runs the hub zero times. It changes how a fighter moves only where
a step deletes or merges what the owner chose to (step 1's low fold, step 5's back step), each
named by the fingerprint; everywhere else the fingerprint shows nothing moved. Every step below was
read against the code on 2026-12-11.

## Where it stands

The locomotion a fighter holds is spread over three skills, two pickers, a dodge filed as a gait and
a crouch filed as locomotion:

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
- **`support-fold`**, filed under locomotion, crouches 0.5 m for a punch at a low target; no one
  asked for it.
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

What this costs: a fix to how a fighter walks starts by finding which of three skills and two
pickers holds it, and lands in balance's 3,365 lines (`stance.ts`, `gait.ts`, `state.ts` and
beside them), where every function is handed the whole `Stance` and may write what any other
reads, so no piece can be read, changed or tested alone. The push-off and the skills after it each
change one piece of balance; today there are no pieces to change.

## The framework

| Piece | What it is | Who chooses |
| --- | --- | --- |
| **Balance** | the engine that stands, walks and catches whenever a foot bears, in four pieces (below): today's `stance` | the fighter holds one variation, fixed when built; the Mind never switches it |
| **Walk** | the fighting walk: one skill, two records of settings (`square`, `staggered`) | the Mind, per move |
| **Run** | getting somewhere fast: its own walk, the run cycle and the handover between them, under its learned actor | the Mind, per move |
| **Move** | changes to the walk or run the Mind picks, on the move | the Mind's pick |
| **Back step** | a dodge: a skill that shapes the legs goal, its staggered carriage among it, over the walk held (not the run), as a kick does | the Mind |
| **Navigation** | where to walk: straight where clear, or round what it senses | the Mind |

- Each concern lives once. A new way of walking is a new record, not new code.
- **Balance's settings are numbers that tune its one step rule; no setting selects a code path.**
  What a walk wants either helps every walk, and goes into balance for all, or the walk asks for it
  through the request (`centre`, `swing`, `height`), as the strikes and the back step do. Today
  `GaitTuning` holds eight optional flags, each added for one walk and each a branch in `gait.ts`
  and `stance.ts` (`startsToward` footwork's; `fallsToStart` quick-start's; `stepLength`,
  `swingMost`, `steadyAfter`, `steadyWithin` and `vaults` the strides'), beside
  `StanceTuning.upright` and `StanceReading.lengthened`: walks built into the engine beneath them.
  Step 1 deletes all but `fallsToStart`. That one stays, named, because removing it moves how
  the warrior starts; the skills plan's one step rule ends it, every walk leaning to start or none.
- **Balance is four pieces, each a function of only what it needs**, not one state every function
  reads and writes (today's `Stance`, about 100 fields, passed whole to every function):
  1. **sense**: the body and the feet's memory → where the centre of mass is, how it moves, which
     feet bear;
  2. **choose the step**: that reading and the request → which foot steps next, where it lands and
     when, or stand;
  3. **swing the foot**: the step → the foot's path from lift to landing;
  4. **carry the body**: the reading, the step and the request → the height, the centre's place,
     the trunk's pose and the bearing leg's push, handed to the motor, which solves the torques.

  **The request is the whole legs goal** (`LegsGoal`), not only a walk: the step piece takes its
  `walk`, `heading`, `footing`, `swing` and `halt`, the carry piece its `centre`, `height`,
  `heading` and `pose`. It is how a strike or the back step shapes the legs today (the straight
  drive's hip turn, weight shift and lowering, a kick's footing), and it stays their one path.
  A skill shapes the legs only through the request's physical fields (`walk`, `heading`,
  `footing`, `centre`, `height`, `carriage`, `pose`, `swing`, `halt`), never by naming another
  skill: `LegsGoal.gait` is the Mind's pick reaching Move, and nothing else sets it.

  **Balance's memory is four records, each owned by one piece**, as `StanceState` holds them today:
  - the step under way (the step piece): whose step, which foot, where and when it lands, its
    phase, with the walk's stride and the step counts;
  - the pace (the step piece): the walk's speed, carried toward the one asked at the walk's
    acceleration;
  - the planned centre (the carry piece): the centre of mass's planned place and velocity, what the
    ground missed of the force last asked, and the crouch the walk holds;
  - each foot's memory (`FootMemory`): which edge of its sole bears, its hip as last read.

  Everything else in `StanceState` is work within one control step (`aim`, `helped`, `tasks`, the
  scratch), not memory. Walk and Run are settings of pieces 2 to 4.
- **Balance stays a held skill with variations**, so a better balance is built as a second
  variation beside the old one, both picked per fighter in the mind editor and compared on the same
  drills by the hub. Walk, Run and Back step run on whichever balance the fighter holds.
- A fix that helps every walk (a start, a foot's lift) goes into balance or into Walk's shared
  settings, never into a new record.
- The run keeps its own walk: its learned actor corrects the walk's height and heading as well as
  the run, so the two are one skill. The walk changes to the run by pace inside the run; Move
  changes between skills by the Mind's pick, at double support.
- The arms stay the guard's. The legs publish their state for any skill to read: the centre of
  mass and its velocity, the facing, the height of the ground it stands on, each sole's place and
  whether it bears, the step under way (which foot, where and when it lands), the pace. The guard times by it, and a strike that steps into its punch will time its
  drive to the landing by it. Balance's own reading is private to it: nothing outside balance reads
  more than that state, so a piece of balance changes without touching its readers (today about 40
  files outside balance read its reading through `BodyView.stance`, most only its centre and velocity).

**One vocabulary**, used in code, configs and documents:

- **balance**: the engine, its goal, tuning, control and reading (`src/control/balance/`,
  `BalanceGoal`, `BalanceTuning`, `BalanceControl`, `BalanceReading`).
- **sense**, **step**, **swing**, **carry**: balance's four pieces (`src/control/balance/`), their
  settings `StepTuning` (today's `GaitTuning`).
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
fingerprint runs once, after step 13. What a step leaves that nothing uses is deleted in that step.
A renamed skill gives its fighters new hub ids (`hub/fighter.mjs` hashes the config): their
ratings and banks are caches, rebuilt by the next hub task that needs one.

The hub keeps one task per body's variation. The three open on what this plan deletes, the man's
`stance/upright`, `stance-walk/strides` and `walk-run/its-way`, were closed on 2026-12-11
(`d5a691083`, `502f6b16a`, `c2a981038`), so no worker changes the code under the restructure; the
run's quick-start and `authored` had none. This plan runs no hub.

0. **The dead swept, by rule, not by list.** Deleted: every optional knob, field and flag no config,
   asset or test sets, its default kept as a constant where its code stays; every branch behind
   one; every `export` used only in its own file; every `research/` script no hub recipe
   (`hub/recipe.mjs`) or test runs, then the knobs only it set. The rule is run by a script in
   `.tmp/locomotion-structure/`, deleted when the plan lands: it lists every `export`, every
   optional field of a config, tuning or goal type under `src/`, and every `research/` script, and
   searches `src/`, `assets/`, `hub/`, `scripts/`, `research/` and `tests/` for each outside its
   own file (the type check already refuses an unused local). Each it finds unused is read before
   it goes, since a config can reach a field by a string. Found by hand on 2026-12-11: `TurnStartup` and its plumbing, the `turnLimit` and `turnStep` knobs; the stance part's
   `kneeBend`, `soleMargin`, `supportInset`; `ankleSpare` (set only by
   `research/skills/recovery/witness/crouch-regain.mjs`, which no recipe runs); the run cycle's
   `pitchPlace` and `pitchLead`; walk-run's stop lookup, which `stops.json` has no row for, and
   that file's unused `runs` header; `research/skills/locomotion/locomotion-run.mjs` and
   `person-gait.ts`; the exports `BodyCarriage`, `CARRIAGES`, `kneeLower`, `STANCE_STOPPING`,
   `STANCE_LAG`, `STANCE_STOPS`, `StanceWalkSettings`, `stopsTable`, `cornerRoom`,
   `WalkRunRecord`; `inCarriage` (`src/minds/option/assembly/config.ts`), which nothing calls, and
   its hard-coded `legs.kind === "stance-walk"` with it. No fingerprint: a knob nothing sets moves
   nothing.
1. **What the owner chose to delete goes**, before anything is renamed, so no step renames what a
   later one deletes. Each is its own landing, with the code only it uses:
   - balance's `upright` variation and `StanceTuning.upright`;
   - the walk's footwork (`FOOTWORK_STEPS`, `startsToward` and its branch in `gait.ts`,
     `START_EVEN`, its stop row) and strides (`stepLength`, `steadyAfter`, `steadyWithin`,
     `swingMost`, `vaults`, `steadyGait`, the lengthened-step branches in `gait.ts` and `stance.ts`
     with `StanceReading.lengthened`, `STRIDES_CARRIAGE`, `GUARD_KNEE`, the carriage's knee
     lowering if nothing else sets it, and `STRIDES_ARMS`), the owner's word (2026-12-11, standing
     over the revert `5d311d047` that had kept strides, upright and its-way); `docs/architecture.md`'s
     line on footwork. Their findings stay in
     [the approaches](../approaches.md#the-walks-height-and-steps), with the commit that deleted
     them;
   - the run's its-way (the owner, 2026-12-11): its record (`its-way.json`), its `onItsWay` path
     and the run-cycle options only it sets (`cycle-run.ts`), keeping `stepBrake`, which the run's
     stop reads; its finding is written in [the approaches](../approaches.md#travel). The run's
     quick-start and `authored` (the owner, 2026-12-11), with `authored.json`, their gait entries,
     their rows in `stance-stops.mjs` and `stance-trials.mjs`, and
     `tests/skills/variations.test.mjs`' test built on them, rewritten on the variation that stays;
   - **the low fold** (the owner, 2026-12-11: "we never had punching a downed foe, i think that's
     some hallucination an LLM came up with"): `support-fold`, a 2 s crouch 0.5 m down that the
     straight punch, the head punch and the sword drive took under them when their target was low.
     With it go the `support` role and every piece only it fills: `LowSupportPart`,
     `LowSupportSkill` and `LowSupportReport` (`src/skills/framework/low-support.ts`), the
     arbiter's carry and its wait on a fold, the strikes' `support` slot (`strike-kinds.ts`), its
     registration and assembly (`src/app/registration/supports.ts`,
     `src/skills/assembly/supports.ts`, the Option assembly's support lines), and its line in each
     character and in `assets/minds/`. The strikes' asked height stays, carried by balance alone.

   Each landing is fingerprinted and names each case it moves or removes.
2. **The vocabulary**, applied everywhere, with the three skills' ids in the same landing, so the
   build, the Arena look, the inventory and the fighters' new hub ids are paid once: `stance`
   renamed `balance` (the skill, `src/control/stance/` and every type of the engine), `balance` its
   one variation; `stance-walk` renamed `walk`, its `braced` variation `square`; `walk-run` renamed
   `run`, its variation `run`; the feet one type and one function; balance's settings
   `StepTuning`; every other gait name renamed by what it is. The measured stops (`stops.json`) and
   `GAIT_STANCES` are keyed by the new names. Renames only: proved by the type check, the build, the
   Arena with the mind editor open, and the inventory, whose rows change only their names and read
   stamps.
3. **Move is the one picker**: `gait-choice` folded into Move (a Move with no gait held stands on
   idle legs), its part, registration and labels gone.
4. **The walk's two records**: `walk`'s variations become two records of settings, `square`
   (today's braced) and `staggered`, as it is.

   Quick-start is square with one difference, the lean before the first lift (`fallsToStart`), so
   the lean becomes a setting of Walk's config beside `carriage`, off where a config sets nothing,
   not a record, and the quick-start variation goes: the warrior holds `square` leaning (today's
   quick-start) and `staggered`, the rogue and the skeleton `square`. Nothing moves, and the
   fingerprint and the inventory show it. The measured stops (`stops.json`) are keyed by what makes
   them differ: `walk/square` square's, `walk/square` leaning quick-start's, `walk/staggered` its
   own; `GAIT_STANCES` is keyed `walk/square` and `walk/staggered` until step 5 keys it by
   carriage. Whether every walk starts by the lean is the skills plan's to measure, in its one step
   rule.
5. **The back step is a skill, not a gait**: an executor, as a kick is, that leaves the arms alone
   and shapes the legs goal (`centre`, `swing`, `footing`,
   `heading`, and `carriage` from its own config, staggered) over the walk Move holds, as a kick
   sets `footing`. It names no other skill and sets no `gait`, so a fighter holding only `square`
   sways in the staggered carriage as the warrior does. It does not work over the run (the owner,
   2026-12-11): the run carries out no carriage (the fields it leaves, `walk-run.ts`), so the back
   step's Option is offered only where the gait Move holds carries out `carriage`, read from what
   the legs say they can do in place of today's `goesBy`, never by naming the run. Its own walk inside, its
   `GaitPart`, `BACK_STEP_GAIT` and `SWAYS_FROM` go. The staggered carriage is named in `CARRIAGES`
   beside `square`. A carriage the request names holds while the request names it; where it names
   none, the walk's record's carriage stands, so a fighter returns to its own carriage when the back
   step ends. Today a carriage asked replaces the walk's and stays (`shared/locomotion.ts`, where
   `state.carriage` is set), and no skill asks one yet, so the rule moves nothing outside the back
   step's cases. How a walk stands (`GAIT_STANCES`) is keyed by
   its carriage's name (`square`, `staggered`), not by the walk, since a lean to start does not
   change how a carriage stands; the back step's Option reads its readiness from the staggered
   carriage's row and orders the back step's executor, not a gait; it keeps the name `back-step`,
   so its measured profiles still match it. The walk's state is now the walk Move holds, not one of its
   own. The fingerprint and the inventory name each case that moves: those of the back step, and
   the warrior's leaning `square`, which read no measured stance and now reads the square
   carriage's.
6. **The run's handover**: the walk-to-run and run-to-walk decision, now inside its goal (today's
   `walk-run.ts`), becomes one function of the walk and the cycle inside the run, its own walk and
   learned actor kept. Fingerprinted; nothing moved.
7. **What a gait can do, measured, is read in one place**: one module under
   `src/skills/locomotion/shared/` reads each gait's speeds and turns (today's two envelopes),
   its stops (`stops.json`) and how each carriage stands (`GAIT_STANCES`, keyed by carriage since
   step 5, renamed by what it is and moved from code into an asset beside them), each by the
   measured body nearest, through one lookup. The four envelope files and
   `stops.ts` go. The inventory shows no row moved.
8. **The legs say what they can do in one record**: `Locomotion`'s ten optionals one required
   report with nulls, each null meaning what absent means now
   (`src/skills/framework/locomotion-part.ts`); `GaitPart` and `PawGaitPart` one part, looked up by
   one export in `assembly.ts` and `src/minds/option/options/places.ts`. With one gait part,
   `paw-move` folds into Move: a quadruped's Move holds its trot and crawl as a person's holds its
   walk and run, and `pawLegs`' rule for when it changes gait is kept as those gaits' own, so the
   quadrupeds do not move.
9. **The legs publish their state; balance's reading is private** (the framework's): one record of
   what the legs publish, and every reader outside balance moved onto it from balance's whole
   reading (`MotorControl.reading`, `BodyView.stance`, read in about 100 files, most only for the
   centre and its velocity), the paw motor making
   the same record and keeping the phase it makes up, so the quadrupeds do not move. It comes before
   the four pieces so that they reshape what balance holds without touching a reader. Fingerprinted;
   nothing moved.
10. **Balance's goal by kind**: `BalanceGoal`'s and `SwingGoal`'s optionals each a union by kind
    (a posed goal, which refuses a walk and a swing, apart from a stepping one), since they are what
    the step and carry pieces take. Proved by the type check where nothing else changes; a goal
    whose path restarts restarts exactly where it does now.
11. **Balance in four pieces**: today's `stance.ts`, `gait.ts` and `state.ts` moved into sense, step,
    swing and carry (the framework's four), each taking only its inputs and returning its output in
    place of reading and writing `Stance`. Four landings, each reshaping what a body remembers, so
    each fingerprinted with `--relay 127`, and a case that moves is found in one landing, not in all
    four. The bar for each: every pose hash identical, the general rule's "or names each case it
    moves" not applying here; a save that differs in shape is expected, and the relay must pass. A
    pose that moves is a fault in the landing, fixed by restoring the order of operations before it
    lands; where keeping that order would make a piece's code worse, the old order is kept and the
    change is left to a task that measures it:
    1. **Balance's memory in its four records** (the framework's): the step under way a union by
       phase that says whose step it is, in place of `reading.phase`, `reading.own`, `step.swing`,
       the step's flags and `reset`'s twenty fields (about 140 uses); the pace, the planned centre
       and the feet's memory each its own record. `Stance` keeps only what the body fixes when it is
       built.
    2. **Sense**: the reading made from the body and the feet's memory alone.
    3. **Swing**: the foot's path made from the step under way alone.
    4. **Carry and step**: the carry piece made from the reading, the step and the request; what
       remains is the step piece. Every step rule there now (`settleStep`, `walkStep`,
       `transferStep`, `recoveryStep`, `catchStep`, `ownStep`, `fallsToStart`, `startingSide`)
       lands in it as it is, side by side, merged later (the skills plan). The step piece's
       settings are numbers, `fallsToStart` the one flag, named (the framework's).
12. **An effector's goal by kind**: `EffectorGoal`'s thirteen optionals, whose valid combinations
    only its comments say ("one point only"), a union by kind; one path per goal by an id it
    carries, in place of `sameEffectorGoal`'s compare of fourteen fields. A path restarts exactly
    where it restarts now; nothing moved.
13. **The motors say once who drives what**: who drives a freedom written once per motor
    (`motor.ts`, `paw-motor.ts`, `supported-motor.ts`), keeping the paw motor's dropping of
    `path.firm` as a stated difference. Then the `--full` fingerprint.

Done when balance in four pieces, Walk's two records, the run, Move as the one picker (for people
and quadrupeds) and the back step as a skill stand; the effector goal is a union by kind with one
path per id, and each motor says once who drives what; the vocabulary holds (no `stance` outside a
step's phase, no `gait` outside what Move switches to); no setting of balance selects a code path
but `fallsToStart`; nothing outside balance reads more than the legs publish; no skill names
another in a legs goal; step 0's search run again finds nothing; the
`--full` fingerprint shows nothing moved but what steps 1 and 5 name; and the hub was not run.
