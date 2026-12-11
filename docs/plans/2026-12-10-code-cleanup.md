# Cleaning up the code

**Begun 2026-12-10.** The owner: "my goal is to have a clean architecture with high quality code,
where things are done in a simple and general way"; "the only reason to sacrifice code readability
is for hot-path performance, for example reducing or eliminating gc pressure in the game loop (Mind
and elsewhere)"; "i want you to examine the key abstractions of this game, so far I've looked at
Mind and I think it's in an OK state"; and of `commandedMind`: "what it does and what it returns
looks more like a de-obfuscation challange that what I would normally think of as \"code\"".

*Status: stage 0 is in. The audit was read at `eba194bc1`, and this plan was then read by three
fresh sessions told to refute it. What they refuted is taken out or made a "read first". A box
ticked is landed; what a step found that this plan did not say is written under its box.*

## What the audit found

Five read-only readings, one a layer, on 2026-12-10. The layering holds and the data at the edges
is good: `Mind`, `src/core/state.ts`, the engine contract, `Quantity`, `BodySpec`, `Rulebook`,
`Intent` and the action records, the Option Mind's five ideas and its small contract types, the
evaluation loop (`playCase`, rows), the worker `Stage`, the registries. The trouble is at the
seams between layers, and it is the same six things each time:

1. **A call order in place of a value.** An interface of one-verb methods that are only right in
   one order, with flags that remember who called what: `CommandLayers` (eleven verbs and
   `state.felt`), the motor's setters then `control`, `Option.aim`, the support's `walks`,
   `carries`, `tick`, `lay`.
2. **One idea in several forms.** A command is a `BodyCommand` and also the motor's setters; a
   motor's capabilities are said three ways; four strike families each keep their actions'
   instances by hand; `TeamBout` copies `Duel`; a setting of a part is declared five times.
3. **A whole module in one closure.** `commandLayers` (200 lines), `driveMuscles`,
   `createRapierPhysics` (870), `straightTechnique` (240), `readStrike` (330), `bootArena` (840).
   Their types are `ReturnType<typeof …>`, 99 times in `src`.
4. **Objects put together by grafting and sniffing.** `Object.assign` onto another object, a
   literal of closures that forward to a class, a member looked for to learn a kind
   (`made.body`, `"view" in body`, `Locomotion`'s nine optionals), 128 `as unknown as` in `src`.
5. **An experiment's field in the thing every kind shares.** `DuelRecipe`'s optional fields, the
   straight drive's flags, the strike rungs, the biped stance's types standing for any motor.
6. **Dense text.** About 4,000 of 94,000 lines of `src` are over 140 characters; several
   statements and several declarations share a line; `held` means six things; names are bare
   participles (`seated`, `made`, `given`, `took`); comments say how things relate and not what
   the thing is.

Performance pays for almost none of it. The numerics of the solve, Rapier's contact arrays, the
flat sense frames and the rise tables are dense for a reason and stay.

## What every step keeps

- **No step changes what the game computes.** Each is proved by the fingerprint: read before the
  step's first edit, compared after.

  ```powershell
  node scripts/fingerprint.mjs --json .tmp/cleanup/before.json
  npm run check
  npm test
  node scripts/fingerprint.mjs --compare .tmp/cleanup/before.json
  ```

  `--compare` fails on a pose. It names a case whose saved state changed shape ("reshaped")
  without failing: a step says which cases it means to reshape, and no other is named. A step
  that moves what a Mind or a skill remembers adds `--relay 127`. A step that moves what a Mind
  reads to price a fight adds the inventory (`node scripts/inventory.mjs --json` before,
  `--compare` after, no row moved). A step that changes what a config resolves to adds
  `npm run build` and a headless look at the Arena with the mind editor open. A step in the
  step's dear path keeps the allocation ceilings (`tests/core-step-cost.test.mjs`).
- **The fingerprint's sample plays no mind run apart and no Crypt save.** A step that touches
  one of those adds its case to the fingerprint first, in a commit of its own, or names the
  test that covers it. It plays two short crowd fights and a duel played back from its tape and
  from its order sheets since step 5.1.
- **A step that cannot be made without moving a pose is not made here.** It is written under
  [left out](#left-out) with the case it moved.
- **What is kept on disk keeps its shape**, because kept things are found by it:
  - a recipe (`DuelRecipe`) is in every bout case's key (`src/evaluation/run.ts`) and in a
    save's identity: reshaped, about 14,500 kept rows (`.cache/evaluations`) are no longer
    found and every bank save (`.cache/bank`, 2.6 GB) is refused;
  - a skill's record under `assets/skills/` is in the key of every case its body plays;
  - a row's kept numbers (`played.kept`) are in its digest.
- **A step that reshapes what a body's save holds says so.** `Duel.load` refuses a save whose
  body's memory is not shaped as the loading bout's, so the banks are played again. Steps 1.5
  and 8.1 do; they land in one run. *Read first, at the first of them*: what the hub does with
  a bank whose saves are refused (`hub/fights.mjs`). If it does not bank again by itself, the
  step waits for the hub's part below.

  *Read.* It did not: a matchup with a whole bank was never banked again (`banked` counts
  bouts), its forks failed on `Duel.load`'s refusal, and the task went on with "its fights are
  not read". Now the fight reader banks a matchup again on the game in hand, once, where its
  forks fail on a bank of another game (`fightReader`, held by `tests/hub-skill.test.mjs` with
  the scripts stood in; not run for real, since no hub runs here). A mind's memory built
  otherwise is not refused: that mind starts fresh from the saved bodies, so steps 1.3 and 1.4,
  which reshape only the Mind's part of a save, refuse no bank. Step 1.5 reshapes the body's.
- **A piece of state that moves keeps its path where it can.** Research scripts read saved
  state by path (`state.mind.layers.motor…` in `research/skills/locomotion/` and
  `research/step-time.mjs`), and a grep for a name does not find them.
- **`Mind` and `MindHandle` stay as they are** (`src/minds/mind.ts`): the owner has read them.
- **Nothing a person can pick, and nothing measured or collected, is removed.** Dead code (an
  export with no importer) is.
- **No flag, cast, optional parameter or second copy is added** to get a step through
  ([the code recipe](../recipes/code.md#what-a-change-does-not-add)). The old form is deleted in
  the commit that lands the new one.
- **`research/`, `scripts/` and `tests/` are `.mjs` and the type check does not read them.** A
  step that renames or reshapes anything greps all three for the old name and mends each use.
- **A step's "read first" comes first.** The claim it rests on was read and not proved; the step
  proves it, or is dropped and why is written here.

## Beside the hub's work

This plan develops no skill and no Mind, so it is no change of a hub task. It does move the code
the hub measures, and the hub has one code for every task: the content of every file its look and
its fights read (`repository`, `hub/code.mjs`; "a commit moves every task's code",
`hub/recipe.mjs`). Nearly all of `src` outside the pages is among them. So a commit of this plan:

- drops the judgement of a change waiting to be measured ("not judged, the code moved past it");
- begins again a measure under way;
- has each open task measured again when it is next read, a look and, for a task ready to tune,
  about an hour of fights, and the move judged as a change (`by: "moved"`, in the name of
  whoever holds the task). If that reads short of the task's best, the task's next line tells
  its worker to go back to its best code by `git revert`.

Four tasks are open on 2026-12-10: `man-stance-walk-strides`, `man-stance-upright` and
`man-walk-run-its-way` on this machine's hub, and `man-low-kick-front` on the laptop's
(`ao-d2`), which this machine's hub does not show.

No hub runs on this machine on 2026-12-10 (the owner: "it's not running here, that's not a
problem"). While none does, a step is edited in the main checkout and committed on main as any
work is, and its cost to the open tasks falls when a hub next reads them, here or on the laptop
after it pulls.

While a hub does run on this machine (step H.1 of [the hub's part](#the-hubs-part), which
would have ended these two rules, is dropped):

- **Edits are made in a tree of their own** (`git worktree add --detach .tmp/cleanup/tree`;
  [the traps](../traps.md) on worktrees read first), not in the main checkout: a file changed
  and not committed there stops every measure (`unclean`, `hub/skill.mjs`).
- **A stage reaches main as one run of commits**, rebased onto main's head in the tree and taken
  by main with `git merge --ff-only`, at the moment the hub's own instruction gives its workers:
  when no task is being measured or a measure has just begun, and no task is at `measure` with
  a change waiting, a probe, a tune or a run under way. That is read from the running hub
  (`GET /tasks`, port 5190). No second hub is started to ask: a hub takes up its searches and
  writes as it starts.

Hub or no hub:

- **A stage that rewrites a file a task's worker is changing waits for that task**, and another
  stage is done meanwhile: stage 8 and step 3.4 for the stance's and the walk's tasks, the kick
  in step 3.1 for the low kick's.
- **Once a hub has read the open tasks on a stage's code, each task's next line is read.** A
  move the hub tells apart from its baseline means the stage changed the game: the stage is
  reverted and the cause found. A move told apart by chance alone is said on the task
  (`report`), so that no worker reverts the stage to get back to its best.

## Order

Stage 0, then the hub's part, then the stages in number order, a stage held by an open task
skipped and come back to. Within a stage the steps are in order, each landable alone. Stages 5 to
7 depend on none of 1 to 4. Each stage ends with the plain-source pass on the folders it touched
(stage 9's rules).

[Deciding apart](2026-12-09-deciding-apart.md) works in the same class (`CommandingMind`) and the
same queue (`CommandLayers.decided`, `take`); its step 1 splits the same Mind state steps 1.1 and
1.4 touch, and its step 2 names `CommandLayers.dropDecisions` (`forget` before 1.4). Its boxes are all open.
Whichever of the two reaches `commanding-mind.ts` second reads the other's commits first and
mends this paragraph or that plan's step.

## 0. Rules and openers

- [x] **The rules the audit's six break, in [the code recipe](../recipes/code.md#code)**, so that
  what is cleaned stays clean. Each in one sentence, with the example this plan removes:
  - What a function makes is one named thing: a class, or a plain record with a declared
    interface. Not a literal of closures that forward to a class made a line above
    (`commandedMind`), and not `ReturnType<typeof …>`.
  - An object is not widened by `Object.assign`, a spread with getters, or a cast, and a kind is
    not learnt by looking for a member (`"view" in body`). What one kind has and another has not
    is a required field that is null where it has none.
  - Where calls are only right in one order, the order is written once, in one caller, and each
    call does one job. A flag that remembers which call came first is state with a name and a
    comment that says who sets it and who clears it.
  - A closure over more than a screen of locals is a class or several functions, each named for
    its one job.
  - One statement a line, one name a declaration, a line at most 140 characters, a function's
    parameters as named fields past three (already a rule). The step's dear path may keep
    scalars, and says so.
  - A name says what the thing is: a function a verb and its object (`createScriptedMind`), a
    value a noun. One word has one meaning in a layer.
  - A comment says first what the thing is, in a short sentence, as the comments of
    `src/minds/mind.ts` do.
- [x] **`scoped` and `scopedAsync`, beside `constructionScope`** (`src/core/construction.ts`).
  Sixteen places make a scope and write `let complete = false; try { … } finally { if
  (!complete) scope.dispose(); }` around it (`grep -rn "constructionScope()" src`). Nine of them
  await inside the try, and seven return a refusal from inside it, which disposes the scope
  today. So there are two, and a refusal disposes:

  ```ts
  /**
   * Runs `make` with a scope that owns what it builds.
   * If `make` throws or answers with a refusal, everything the scope owns is disposed.
   * Otherwise the scope belongs to what was made, which disposes it later.
   */
  export function scoped<T>(make: (scope: ConstructionScope) => T): T {
    const scope = constructionScope();
    let kept = false;
    try {
      const result = make(scope);
      kept = !isRefused(result);
      return result;
    } finally {
      if (!kept) scope.dispose();
    }
  }

  /** `scoped` for a maker that awaits: the scope is kept only once the promise has an answer that is no refusal. */
  export async function scopedAsync<T>(make: (scope: ConstructionScope) => Promise<T>): Promise<T> {
    const scope = constructionScope();
    let kept = false;
    try {
      const result = await make(scope);
      kept = !isRefused(result);
      return result;
    } finally {
      if (!kept) scope.dispose();
    }
  }
  ```

  `ConstructionScope` is the declared interface of what `constructionScope` returns; `isRefused`
  is `src/core/refusal.ts`'s. A site whose `finally` does more than dispose its scope
  (`src/app/browser/lab/main.ts`) keeps its own. The four places that write the same flag over
  something that is no scope (`duel-stage.ts`, `mirrorDriven`, `apart.ts`,
  `src/app/node/minds.ts`) are not touched. The fingerprint sees neither a failed build nor a
  refusal: `tests/layer-lifetimes.test.mjs` gets a case of each, a maker that throws, one that
  refuses and one that rejects, each leaving nothing undisposed.

  *Landed*: the fifteen sites, and `buildBody`, which wrote the same with a `catch`. Three keep
  a scope of their own: the constructors of `Duel` and `TeamBout`, which set `readonly` fields
  a callback cannot, and `src/evaluation/rising.ts`, whose world is disposed when its trial
  ends whatever it returns.
- [x] **Dead code deleted**: `src/skills/strikes/shared/effector-strike.ts` (no importer in any
  tracked file); `SegmentBody.engineMass`, `hullVertices` and `setMassProperties`
  (`src/core/physics/engine.ts`, and their bodies in `rapier.ts`; no caller).
- [x] **The plain-source gate**: `scripts/plain-source.mjs`, a scan of the parsed source like
  `scripts/hand-set.mjs` (`@babel/parser`), held by a test in `tests/core-boundary.test.mjs`.
  In each folder of its list it refuses a line over 140 characters, two statements on one line,
  a declaration of two names, `ReturnType<typeof` and `as unknown as`. A file of dense numerics
  or tables this plan keeps is named in the gate with why. Its list is empty now; a folder
  joins it in the commit that cleans it and never leaves. Its test feeds it one of each fault,
  spelt as `src` spells them, and sees each refused.

  *Landed*: a `for` loop's head may declare its counters together. Run on a folder
  (`node scripts/plain-source.mjs src/minds`) it lists what is left there: 9,748 faults in
  `src` as it joined, the most in `src/skills` (2,582) and `src/app` (1,794).

## The hub's part

What the cleanup needs of the hub, built as the hub's own work (`hub/`, held by
`tests/hub-skill.test.mjs`), each a route an agent calls and the hub runs within a budget.

- [ ] **H.1 A move that moves no pose is not judged.** Reported with its commits
  (`POST /refactors { by, from, to }`), the hub reads the fingerprint at both
  (`scripts/fingerprint.mjs --json`, `--compare`), and plays each open task's look on the new
  code. Where no pose moved and each look reads as its baseline's, trial for trial, each open
  task's baseline and best are read as the new code's: no fights are played, nothing is judged
  in anyone's name, and no next line tells a worker to go back. Where a pose or a look moved,
  the report is refused with the cases, and the move is judged as any other. The fingerprint
  and the gate join the referee's files (`REFEREE`). *Read first*: `measured` and `stepAt`
  (`hub/skill.mjs`), `nextOf` (`hub/recipe.mjs`) and how a bank is found for a code
  (`hub/fights.mjs`). If carrying a baseline to a new code takes more than one rule there and
  its test, this step is dropped, the landing rules above stand, and why is written here.

  *Dropped.* Read at `aee10d732`. A task's code is compared in many places: its step
  (`skillStep`, `src/app/hub/skill-task.ts`), what it has already read (`lookedAt`), its best, its
  `final` runs (`ranOf`) and the files that keep each trial's and each fight state's value
  (`.tmp/hub/<task>/drill-<code>.json`, `fights-<code>.json`). So a baseline is carried by one
  rule only as an alias where the key is made (`codeKey`, `hub/code.mjs`), and that rule is not
  the step. The step is also a route, a fact in the record so that a hub started again knows
  the alias, a fingerprint at two commits (the hub makes no tree of the commit before), and a
  look a task. Two things more stand against it. The fingerprint's compare fails on a pose and
  only names a case whose saved state changed shape. `Duel.load` starts a mind fresh where its
  saved memory is built otherwise, and refuses a save where a body's is, so the fights forked
  from a bank after such a move are not the fights the carried baseline read. And a hub
  measures only the tasks it opened (`mine`, `hub/skill.mjs`), each trial's value kept on its
  own machine, so this machine's hub cannot check the laptop's task. The landing rules above
  stand.
- [x] **H.2 A route that reads the step's time** (`research/step-time.mjs`, which an agent's
  shell is refused), on the commit named and the one before it: for step 4.1 and stage 8.

  *Landed.* `POST /step-times { by, before, after, args, hours }` (`hub/step-times.mjs`), its
  log under `.tmp/step-times/`, `GET /step-times` the one running. It names two checkouts and
  no commit: `.` is the main one, anything else a worktree's path from it. The hub makes no
  tree, so whoever asks checks the code before out in a worktree first (`git worktree add
  --detach .tmp/worktrees/<name> <commit>`, then `npm ci` in it). It plays the script on the
  code before, the code after and the code before again, and refuses while a file is changed
  and not committed in either. `args` are the script's own flags, the same for the three. A
  play is one thread unless `--minds` asks for more, and it is alone on the hub's queue. The
  runner that `POST /measures` had is now `hub/logged-runs.mjs`, and both routes use it. A
  script played in a worktree is started without the hub's build identity, so it names the
  code it plays. Held by `tests/hub-logged-runs.test.mjs` with the script stood in; the route
  itself has not been run, since no hub was started to land it.
- [x] **H.3 A route that plays kept rows again** on the commit named and says which digests
  moved (`npm run evaluate -- <id> <subject> --fresh`, refused to an agent's shell): for stage
  6, whose readers the fingerprint plays one trial of.

  *Landed.* `POST /replays { by, tree, evaluation, protocol, subjects, minutes }`
  (`hub/replays.mjs`), its log under `.tmp/replays/`, `GET /replays` the one running. `tree` is
  a worktree that holds the change, with `npm ci` run in it: the evaluation is played there, so
  its rows go to the worktree's own `.cache/evaluations/` and the main checkout's are only
  read. The main checkout itself is refused. A row is held to four things, its reading, how
  long it played, its fault and its digest, since a reader rewritten over the same trace keeps
  the digest and can move the reading. The log names each row that moved and which of the four
  moved, then counts the rows played, those with a kept row and those moved. A case with no
  kept row is counted and not compared, and none compared is said in so many words. `protocol`
  is always named: the evaluation writes one protocol's rows to its `--json` file, so the
  baseline, which plays every protocol, is asked one at a time. `minutes` is the evaluation's
  own budget. Held by `tests/hub-logged-runs.test.mjs` with the evaluation stood in; the route
  itself has not been run, since no hub was started to land it.

## 1. A body under a mind

The seam `commandedMind` sits on. A body takes a mind through `embody`
(`src/minds/seat/embodiment.ts`); a mind that commands its body does so through the command
layers (`src/minds/motor-layers.ts`), the motor (`src/control/motor.ts`) and the delay lines
(`src/core/bodies/command-delay.ts`).

- [x] **1.1 The scripted Mind is made plainly** (`src/minds/scripted-mind.ts`,
  `commanding-mind.ts`). `CommandingMind` holds what every commanding Mind has: `name` (its
  layers'), `body` (the body under its layers), `holder()` (`"nobody"` while its body is away,
  else its name) and `dispose()`. `ScriptedMind` overrides `holder()` for its sub-minds and
  keeps `drive`. One function in `commanding-mind.ts` gives any commanding Mind's handle, and
  `isCommanding(handle)` is its predicate:

  ```ts
  /** The handle of a commanding Mind: the mind, and the body under its command layers. */
  export interface CommandingHandle<M extends CommandingMind<unknown>> extends MindHandle<M> {
    readonly body: Body;
  }

  export function createScriptedMind(own: OwnBody, options: LayerOptions, clock: Clock,
    makers: readonly SubMindMaker[] = []): CommandingHandle<ScriptedMind> {
    return scoped((scope) => {
      const layers = scope.own(commandLayers<unknown>(own, options, clock));
      const subs = makers.map((make) => scope.own(make(own, layers.view, clock, layers.body.afterPhysics)));
      layers.firstLook();
      return commandingHandle(new ScriptedMind(layers, subs), scope);
    });
  }
  ```

  `buildOptionMind` (`src/minds/option/assembly/build.ts`) makes its handle by the same
  `commandingHandle`, its `holder` no longer written apart. In the classes, `thinks`, `acts`,
  `gives` and `leaves` are named for what they do (`thinkOwnTurn`, `actOwnTurn`, `giveUpBody`);
  `BodyDriver`'s function form is wrapped where it is registered, so `carried` and its cast go.
  `HOST` and `NOBODY` stay numbers: they are saved. Checks add `--relay 127`.

  *Landed*, simpler than the sketch: a commanding Mind's handle is a plain `MindHandle`, with
  no `body` of its own. `isCommanding(handle)` narrows the handle's Mind, and the body is the
  Mind's (`CommandingMind.body`). What a Mind lets go of as it is shut down is its `shutDown`,
  which its handle calls before it disposes the scope the Mind was built in. `OptionMind.skills`
  is public, so the builder no longer passes the skills out beside the handle.
- [x] **1.2 A commanded body is a declared thing** (`src/minds/seat/host.ts`, `hosted-body.ts`,
  `physical-body.ts`). `PhysicalBody` gets `readonly commanded: Body | null`, set as it is made
  from `isCommanding(handle)`. `commandedOver`, both `Object.assign` calls and the
  `made.body ? … : …` cast go. `CommandedBody` is `PhysicalBody` with `commanded: Body`;
  `HostedBody` adds `mind: ScriptedMind`. A use of `.view`, `.envelope`, `.afterPhysics` or
  `.drive(…)` on one becomes `.commanded.view` and `.mind.drive(…)`: about 35 files, most of
  them tests and research scripts. The four places that ask `"view" in body`
  (`src/evaluation/back-step/read.ts`, `strike/read.ts`, `fall.ts`, `src/game/lab/actor.ts`)
  ask `body.commanded !== null`; the last two still pass the type check if missed, and then the
  fall's ground meter reads null and the Lab refuses every actor. `seated` is named `seatMind`.

  *Landed.* `physicalBody`, a function that returned a literal of closures, is the class
  `SeatedBody`, and a scripted body is its subclass with the Mind. `physicalReading` has a
  declared return type (`PhysicalReading`). The untyped scripts were found by type-checking
  them once with `checkJs` (a config under `.tmp/`): 112 reads in 19 files that the type
  checker could name, and 30 more in 12 files found by reading. The research scripts cannot
  be played from an agent's shell, so theirs are mended by reading alone.
- [x] **1.3 A motor takes a command** (`src/control/motor.ts`, `motor-part.ts`,
  `whole-body-motor.ts`, `supported-motor.ts`, `quadruped/paw-motor.ts`):

  ```ts
  export interface MotorControl {
    /** The goals it can carry out beside a posture and pushes. */
    readonly carries: readonly MotorGoal[];
    /** Reads the body as it stands, before its mind decides. */
    read(): void;
    /** Carries out `command` this step. Null keeps the goals of the last command. */
    step(command: BodyCommand | null, control: BodyControl, dt: number): void;
    /** Forgets every goal but the posture. */
    reset(): void;
    …
  }

  export interface MotorMaker {
    readonly carries: readonly MotorGoal[];
    make(body: { readonly built: ReadBody; readonly muscles: MuscleReading }, options: MotorOptions): MotorControl;
    …
  }
  ```

  The setters (`setPosture`, `setPushes`, `setPoints`, `setStance`, `setSupport`, `setPaths`,
  `reach`, `release`) leave the interface; the motors keep them inside, with the diffing of
  effector goals (`sameEffectorGoal`) `obey` does today. What is read of a motor (`effectors`,
  `pointToRef`, `path`, `standing`, `supported`, `stance`) stays on `Carrying<G>` until step
  8.2. `MotorOptions` is `{ seconds, posture, stance, assist }`, the assist null where a motor
  is made with none today (`recovery/shared/staged/techniques.ts`, `righting-routes/…/routes.ts`),
  and `routes.ts` no longer passes `clock.dt` as a servo's time. `MotorMaker.requirements` is
  read from `carries`; `SUPPORT_REFERENCE` stays apart. A refusal's words stay as they are.
  The setters' callers: `motor-layers.ts`, `src/skills/recovery/regain/regain/regain.ts`,
  `recovery/shared/staged/regain.ts`, `recovery/righting-routes/righting-routes/routes.ts`,
  `research/skills/recovery/witness/climb.mjs`. `regain.ts` sets a posture on some steps and
  steps the motor on others: it keeps the posture it last asked in its own saved state.

  *Landed.* The motor's command is `MotorCommand` (`src/control/motor.ts`), which
  `BodyCommand` extends: a motor reads nothing of the layers' own fields. **This step reshapes
  a body's save**, which the plan did not say: each effector's goal as last commanded was the
  layers' (`layers.goals`) and is the motor's (`layers.motor.commanded`), since the motor now
  tells a goal that changed from one that did not; and the regain's state has a `posture`. It
  lands in the same run as 1.5. The layers no longer give a rest command as they are made: a
  motor is made holding its options' posture and no goal. `stanceRegain` takes the posture it
  holds as an argument.
- [x] **1.4 The command layers are named pieces** (`src/minds/motor-layers.ts`). With 1.3 in,
  `obey` is the checks and a call. The 200-line closure becomes:
  - `BodyViewReader`, a class (`src/control/body-view.ts`): what is built of the view, and
    `read(time)` and `show(senses)`;
  - `DecisionQueue<D>`, a class (`src/minds/decision-queue.ts`): `push`, `due`, `clear`;
  - `checkCommand(command, motor)` (`src/control/body.ts`): the refusals `obey` throws, alone.

  The order of the calls stays, since each writes what the next reads (`born` as a decision
  comes due, `resumed` until the next is queued, `released` while another has the body, `held`
  from the last command, and `felt`, a saved flag that `show` clears). What changes is where it
  is written: `CommandLayers` keeps one call for each thing a step or a change of holder does,
  and `CommandingMind`'s `act` and `think` are the one place their order is read. The state
  keeps its paths (`layers.motor`, `layers.pending`).

  *Landed.* `CommandLayers` is a class. `layers.motor` keeps its path; the view's fields are
  under `layers.view` and the queue's under `layers.decisions.pending`, since each piece owns
  its memory and a load puts a new array in a slot whose length changed, which the queue must
  reach through its own state. `checkCommand` takes the body's spec as well, for the ends a
  stance bears on. The scripted Mind no longer overrides `think` and `act`: it overrides whose
  turn it is (`thinkTurn`, `actTurn`). `groundReading`, `uprightness` and
  `effectorFeedback` got declared return types, which the view reader's fields need.
- [x] **1.5 The muscles' and the configurations' delay is one line**
  (`src/core/bodies/command-delay.ts`, `command-pipeline.ts`, `muscle/driver.ts`). The two
  lines advance and reset together; each has its own ring and counter. The assist's line does
  not: it stands still while the assist is off (`assist.ts`). *Read first*: a test in
  `tests/minds/contract.test.mjs` that pins, at a world delay of 1, 2 and 3, the step on which
  a decision's muscles, its assist and its configuration requests each reach the body, the
  decision queue's wait (`own.delay`) and the rings' (`keptSteps`) counted apart. Then one ring
  whose slot holds a step's activation, velocity and requests, made once; the assist joins it
  only if the test shows its line can advance while it is off and apply the same. Reshapes a
  body's save (see above).

  *Landed.* One `CommandRing` a body (`command-delay.ts`), made by the seam (`mirrorDriven`) and
  given to the driver and to `commandPipeline`. A slot holds the step's activation, velocity,
  assist ask and configuration requests. The driver alone advances and empties it; `delayLine`
  and the two other rings are gone. The assist joined: off, it writes and gives nothing as
  before, and an assist that is off stays off (a ceiling is fixed and `withdraw` is undone only
  by a load, which loads the ring too), so its line standing still was never read. The test
  withdraws the assist mid-run and the other two parts keep their steps. `CommandPipeline` and
  `BodyAssist` are declared, so `embodiment.ts` spells no `ReturnType`.

  *Found by the test.* At a world's delay of d a commanding Mind's decision reaches its body
  2d − 1 steps after it is made: d in the Mind's queue (`OwnBody.delay`) and d − 1 in the body's
  ring (`keptSteps`). That is the world's delay only at 1, the delay every fight plays at. It is
  pinned as it is and not changed: `Decisions the owner may want to reverse` names it.

  *The save.* A body's memory is now `muscles.ring` in place of `muscles.line` and
  `muscles.sent`, `posed` is `{ asked }`, and the assist's has no `line` or `sent`. `Duel.load`
  refuses the banks' saves, and the hub banks such a matchup again when its forks fail (above).
- [x] **1.6 The muscle driver's reading is a type of its own**
  (`src/core/bodies/muscle/driver.ts`). `MuscleReading` is an interface, which `MuscleDriver`
  extends, not `Omit<MuscleDriver, …>`. `driveMuscles` becomes the joints' readings, the muscle
  law (the per-channel loop as it is) and the body's level, three named pieces in the one
  maker. Its options stay: `research/humanoid/posture/posture-trials.mjs` calls it on its
  defaults. *Read first*: what `src/game/dungeon/run.ts` reads of `driver.dynamics` where the
  game makes its drivers with `dynamics: false`.

  *Landed.* `run.ts` reads the root segment's pose (`dynamics.root.segment`), which is the
  body's structure and no reading, so a driver made with `dynamics: false` still makes its
  dynamics and only does not update them. The pieces are `JointReadings`, `MuscleLaw` and
  `BodyLevels`, over one declared `DriverState` whose shape is the save's as before. The file
  is plain source.

## 2. Loading a world

- [x] **A load is one function** (`src/core/world/world.ts`). `physics.load`, `loadState`,
  `senses.show()` and `world.loaded()` are called in that order by `Duel.load`
  (`src/game/arena/duel.ts`), `src/evaluation/lone.ts`, `tests/harness/core-stand.mjs` and
  `scripts/skills/recovery/righting/righting-worker.mjs`, with the comment "whoever loads the
  state calls this" on `show`. One `loadWorld(world, senses, root, saved, kept)` beside the
  world runs the four; the root stays the caller's, and `Duel.load` passes what it keeps for
  fresh minds as now. The senses hub does not register a load hook of its own: hooks run in
  the order they were made, and a hub is sometimes made after the bodies. Checks add
  `--relay 127`.

  *Landed.* It is `loadWorld(world, saved, { root, senses, kept })`: named fields past three
  positionals, as the code recipe asks. `tests/harness/core-stand.mjs` called three of the
  four: a stand has no senses hub, so `senses` is null there. `BuiltLone` gives its `senses`
  in place of a `loaded()` of its own. `Run` (`src/game/dungeon/run.ts`) shows its senses in a
  load hook of its own; no tracked file loads a Crypt run, so that hook does not run. It is
  left as it is.
- [x] **Sense frames by named offsets** (`src/core/world/senses.ts`,
  `src/minds/seat/mirror-channel.ts`). The layout written three times as matching `k++` runs
  (`frameLength`, `read`, `show`) is one table of offsets, as `rapier.ts` has for its contacts.
  The arrays stay flat. Minds run apart read these frames: the test that plays a bout apart
  and in one thread to the same poses is named in the commit, or written first.

  *Landed.* There was no such test, so it was written first (`tests/minds/contract.test.mjs`,
  "a bout plays to the same poses with its minds on worker threads as in the world's thread").
  There are two layouts and so two tables: the hub's frame holds a segment's configuration
  last, the mirror's numbers hold it first, and both are saved state, so making them one
  would reshape every fight's save. A vector is written to and taken from an array by
  `toArray` and `fromArray` (`src/core/math/vector.ts`), Babylon's members. The mirror's other
  runs (its own segments, joints, assist, contacts, sensed objects) are still counted by hand.

## 3. Skills

Registration is already one shape (`Part`, `asSkill`, `variations`). Running is seven:
`Executor`, `GuardSkill`, `Locomotion` and `LowSupportSkill` extend `Skill`
(`src/skills/framework/skill.ts`, one method, `resume`); `Navigator`, `Aim` and `TechniqueRun`
extend nothing. The audit proposed one contract for all seven. Read closely, they are not one
thing: within a step the navigation rewrites the Intent, the actions step, the legs take an
action's legs goal and the support's as input, and the defaults are laid one over another. So
this stage does not merge them. It takes out what is copied and makes each one readable.

- [x] **3.1 An executor's bookkeeping is the framework's.** Each strike family keeps its
  instances by id, passes each its request, and turns what happened into `LifecycleUpdate`s, by
  hand: `strikes/shared/straight-drive.ts`, `swing.ts`, `kick.ts` and
  `recovery/shared/skills.ts`, with `sideOf` and `AIM_SPEED` written in each of the first two
  and the same prepare limit under two names (`PREPARE_LIMIT`, `SWING_PREPARE_LIMIT`). *Read
  first*: the four `update` bodies side by side. What is the same in all four is what the
  runner takes, and nothing more: the families differ in what ends a phase (a drive and a swing
  end at once when withdrawn in release, a kick runs to its plant; a kick has seven stages with
  a limit each; a drive counts only its throw's touches; a way up has neither touch nor
  limit), and each keeps its own stages, limits and touch rule. The runner
  (`src/skills/framework/`) implements `Executor` over a stroke:

  ```ts
  /** One kind of action as its family writes it. The runner keeps the instances and reports them. */
  export interface Stroke<S> {
    needs(action: string, effector: string): readonly Resource[];
    /** Runs every step, with an instance live or not: what `readiness` reads. */
    read(view: BodyView, around: ActionAround): void;
    readiness(view: BodyView, action: string, effector: string, target: TargetRef, around: ActionAround): Readiness;
    /** A new instance's memory, plain data, kept under the executor's `state`. */
    begin(view: BodyView, request: ActionRequest, around: ActionAround): S;
    /** One step of one instance. `request` is null once it is withdrawn. */
    step(view: BodyView, state: S, request: ActionRequest | null, around: ActionAround, dt: number): StrokeStep;
    command(view: BodyView, state: S, around: ActionAround): ActionClaim;
  }

  /** Where an instance stands after a step, or how it ended. */
  export type StrokeStep =
    | { readonly phase: Phase; readonly stage: string; readonly holds: readonly Resource[]; readonly aim: readonly [number, number, number] | null }
    | { readonly ending: ActionEnding };
  ```

  One family a commit, the straight drive first. If the read finds the four share less than the
  instance map, the step is `sideOf`, `AIM_SPEED` and the prepare limit exported once from
  `strikes/shared/`, and no runner. Checks add `--relay 127`.

  *Landed* as the smaller step: no runner. Read side by side, no family keeps a map of
  instances. Each keeps one slot (`state.live`) and refuses a second. What the four `update`
  bodies share is three lines: none live returns nothing, the instance's request is looked for
  in `continued` by its id, and one update is returned under that id. Every other use of the
  slot differs. A drive and a swing remember a withdrawal and a way up ends on it at once. A
  way up keeps the id and not the request. Letting go is the technique's end, the learner's
  stop, nothing, or the run's end and the shared ground body's drop. A kick cannot be
  interrupted. A way up's readiness does not wait on the slot. A drive reads its technique
  with none live. A stroke written for the runner would have had the executor's seven members
  and two more (what ends an instance, what a resume drops), to save about six lines a family.
  So `strikingHand`, `moveAim` (the aim's speed and its cap) and `PREPARE_LIMIT` are exported
  once from `strikes/shared/striking-hand.ts`, and the drive and the swing read them. The kick
  is not touched: its `sideOf` names a foot.
- [ ] **3.2 A way up comes in by the door strikes do.** `TechniquePart` and `TechniqueRun`
  (`recovery/shared/technique.ts`) reach the skills through `makeSkills`' `more` parameter
  (`src/skills/assembly/assembly.ts`, from `groundSkills` in `build.ts`), because
  `TechniquePart.make` needs two things `ExecutorMaking` has not: the mind's motor and guard,
  and the one ground body every technique shares. *Read first*: whether every executor's maker
  can be given those two as what every executor is given (a strike reads neither). If so the
  ways up register in the executors' config (`SkillParts`, `src/skills/config.ts`), after the
  configured ones as now, and `more`, `MoreSkills` and `NO_MORE` go. If it takes a field only
  ways up read, the step is dropped and that is written here.

  *Dropped.* Read at `19b3dc2b5`. It takes fields only ways up read, and three of them. A
  technique's maker (`TechniquePart.make`) is given the mind's motor and guard (`MotorAndGuard`:
  what makes a motor, the first posture, a guard made for a body, the parts) and the one ground
  body's own body and its `afterPhysics` (`groundBody`, `recovery/shared/skills.ts`). An
  executor's maker is given a guard's posture (`ExecutorMaking.guard`) and no motor, and no
  strike reads more. The motor and guard are made from the mind's tuning (`motorAndGuardOf` in
  `build.ts`), which `makeSkills` and the skills' config do not hold, so they would be a new
  parameter of `makeSkills` and a new field of `ExecutorMaking` for the ways up alone. The
  ground body is one for all the techniques and is made before any of them, with the list of
  every run so that each forgets when another begins: it has no place in a maker that makes
  one executor. And a technique is a part of role `technique`, named in the mind's config
  beside the executors and not among them, so the lookup an executor is found by
  (`parts.of("executor", …)`) does not find it. `more`, `MoreSkills` and `NO_MORE` stay.
- [x] **3.3 The arbiter's step reads as its stages** (`skillSet.command`,
  `src/skills/framework/arbiter.ts`, 130 lines). It becomes named functions in the order it
  runs today: the navigation rewrites the Intent; the actions step; the legs take the actions'
  legs goal and the support's; the defaults are laid in their order (guard, legs, support, arm
  swing); the command is checked and frozen (`immutableCommand`). The support's four calls in a
  set order (`walks`, `carries`, `tick`, `lay`) become one. The order, the layering and the
  freeze are behaviour and do not move. The two types named `SkillParts` (`arbiter.ts`,
  `src/skills/config.ts`) get two names.

  *Landed.* `command` is its stages by name, in the order they ran: `chooseServices`, `routed`,
  `stepActions`, then the layers over one step's `CommandDraft` (`layGuard`, `layLegs` with
  `layOwnDrive`, `laySupport`, `layArmSwing`, `layClaims`), then `checkedCommand`,
  `settleOwners` and the freeze. The support's acting calls are one, `carry` (a goal it does
  not carry comes back as it is). `walks` stays beside it as a reading: it is asked twice a
  step, before the actions step and as the legs' goal is made, and the services may begin
  again between the two. The arbiter's type is `MadeSkills`; the config's keeps `SkillParts`.
- [ ] **3.4 Legs say what they can do in one record** (`src/skills/framework/locomotion-part.ts`).
  `Locomotion`'s nine optional members become one required report with nulls. The two types
  named `Gait` are different things (there a record of a gait on offer, in
  `locomotion/shared/quadruped/parts.ts` a running skill) and get two names. The roles stay
  two (`GaitPart`, `PawGaitPart`: they are made from different bodies), and the lookup that
  tries one then the other, written in `assembly.ts`, `gait-choice/index.ts` and
  `src/minds/option/options/places.ts`, is one exported function. Held until the walk's tasks
  close.
- [x] **3.5 The straight drive is a class** (`strikes/shared/straight-drive.ts`).
  `straightTechnique` is a closure of 240 lines that returns thirteen functions, typed
  `ReturnType<typeof straightTechnique>`, with a nine-verb `Throw` called in order. It becomes a
  class with named fields and a declared interface, and `Throw` the fewest calls its order
  allows. Its settings (`StraightDrive`: 18 optional fields, six of them flags that combine)
  keep their stored shape: a record on disk keys the rows kept for it.

  *Landed.* `StraightTechnique` is a class: its memory is `state` (`DriveMotion`, the same keys
  in the same order), its parts are fields, and it keeps its skill's steer, so no caller hands
  one in. `limbOf` is a function of its own. `Throw` went from nine verbs to seven calls. What
  is fixed for a hand is data (`holds`, `leaves`), and `effectors` is required and null where
  a throw gives none. The seven stay apart because each is asked at its own time: `quiet` each
  step of the preparation and `begin` once as the commit begins; `touches` and `done` each
  step of the commit, the executor counting the touch between them; `drive`, `effectors` and
  `legs` as it commands. The executor is the one caller and the order is written there.
  `StraightDrive` is not touched.
- [x] **3.6 A strike's skill is declared by one helper.** `strikes/straight-punch/index.ts` is 86
  lines of wiring over nine hand-composed helpers (`src/skills/framework/variations.ts`). One
  `strikeSkill({ name, label, variations, records, fits })` there composes them, and each
  strike's `index.ts` is its call. The Option kinds (`src/app/registration/option-kinds.ts`)
  stay a list written in order: the order is what a Mind that names no Options takes them in,
  and a strike's folder cannot import the Mind's layer.

  *Landed.* `strikeSkill` is in `strikes/shared/strike-skill.ts`, not the framework: it names
  the strikes' group and the support they stand on. A strike gives its kind, label, picture,
  variations, settings, fits, effectors and what it strikes with, and the helper makes the
  part. The punch's `index.ts` is its call, and `carriedStrikePart` is another, so the bonk, the
  club blow and the sword thrust go through it too. One config type, `StrikeConfig`, replaces
  the punch's own and `HeldStrikeConfig`. The kick and the low kick keep their own parts: the
  low-kick task is open on them. The bite keeps its own: its variations read no record each.

## 4. The Option Mind

- [x] **4.1 What a decision rebuilds for its report** (`src/minds/option/option-mind.ts`).
  `state.said.details` and `state.said.reads` are built again every decision. *Read first*:
  their share of a decision's time ([step cost](../reference/step-cost.md)'s method). Under one
  part in a hundred, the step is dropped. Otherwise they are built only on a decision that
  changed what they are built from, and stay saved state holding the same values (an
  engagement is compared by identity, so a getter that makes a new array each read would say
  it changed every answer). The same read for `strike.ts`'s `structuredClone` of the target
  each step of a blow.

  *Landed.* Read with Node's profiler on the fingerprint (`node --cpu-prof scripts/fingerprint.mjs
  --fresh --workers 1 --only` on `arena man v woman` and `mirror man, empty, 1.2 m`), not by the
  hub's route: no hub runs here. Of the 3,459 samples in a decision (`choose`), `readsAt` took 70
  (2.0%), `unmetDetail` 2 (0.06%) and the strike's `structuredClone` 2 (0.06%). So the clone is
  left as it is, and the report is built only on a change, after which it takes 14 of 2,960
  (0.5%). A Mind decides every step and prices only every `rethink` s, so most decisions built
  the list and read the foe's pressure for nothing else. What the reads are built from is the
  focus's body, the posture it is in and how late the senses show it; the detail, the legs'
  fields left undone and the motor's pushes and points. `Option.reads` and `Pressure.reads` now
  say so. Every fight of the fingerprint was played once with each decision's report compared
  with one built afresh, and none differed. What the lists were built from is kept beside the
  state, and a load writes saved values into the state's own lists, so a bout put back to its
  save kept the report of the step it was put back from
  (`tests/minds/contract.test.mjs` caught it). The lists are now frozen: a load puts another
  list in the slot of a frozen one (`loadState`), and a list is kept only while the slot holds
  the one built last.
- [x] **4.2 A config is resolved once** (`assembly/controller.ts`, `build.ts`). `resolvedFor`
  runs again in `faults`, `fits`, `describe`, `strikes`, `obeys` and `create`, and `skillsOf`
  in three of them. Two of the six are given no spec, so there are two things: the resolved
  config (no spec), made once a config and kept by the config's identity, and an
  `OptionMindPlan` made once in `create` from it, the spec and the parts. `Predictors`' six
  `((body) => X | null) | null` fields are resolved for the body in the plan, so `build.ts`
  reads values. The two functions named `optionsOf` (`assembly/config.ts`, `options/kinds.ts`)
  get two names. Checks add the build and the headless Arena with the mind editor open.

  *Landed.* The resolved config is kept by the lookup and then the config, not by the config
  alone: a Mind runs on a lookup of its own tree (`treeLookup`), which leaves out the kinds the
  tree does not name, so the config alone does not say what it resolves to. A tree lookup is
  made for each Mind and for each description, so `create` and `describe` still resolve once a
  call; `faults`, `fits`, `strikes` and `obeys`, asked on the catalog's lookup, share one. It
  is frozen, since one object now goes to all of them. The
  plan is `assembly/plan.ts` (`optionMindPlan`): the config, the motor, legs and guards under
  the skills, what the Options name of the skills, and the predictors. `Predictors`' six fields
  are values: a predictions part makes them for a body (`PredictionsPart.make(config, body)`),
  so the plan holds no second record of them, and they are made before the body is taken.
  `skillsOf` still runs once in `fits`, once in `describe` and once in the plan: the first two
  are given a spec and no host, and each is asked on its own. The `optionsOf` of
  `options/kinds.ts` is now `makeOptions`; the one in `assembly/config.ts` keeps its name, which
  the research scripts and the evaluations import.
- [x] **4.3 An Option's target is an argument** (`contract/option.ts`). `aim(index)` moves a
  cursor that changes what `name`, `entry` and `status` answer, and `claims` is a getter over a
  value `entry` wrote. `entry`, `status`, `begin` and `model` take the target; `entry` answers
  with its claims; `aim` and the cursor go:

  ```ts
  export interface Option {
    readonly kind: string;
    /** Its memory, plain data: what it keeps while it runs and between runs. */
    readonly state: object;
    /** The targets it may run at, by name. One with no choice has one. */
    readonly targets: readonly string[];
    name(target: number): string;
    /** Whether it can begin or go on at `target` now, and what it would hold. */
    entry(now: Situation, target: number): { readonly readiness: Readiness; readonly claims: readonly Resource[] };
    model(at: Situation, target: number, ask: Ask): Terms | null;
    begin(now: Situation, target: number): void;
    status(now: Situation): Status;
    step(now: Situation, dt: number): Step;
    end(): void;
    …
  }
  ```

  An Option stays one object with its `state`: a strike writes what it has learnt while it is
  priced and not running (`state.sides`, `state.leaves`), and prices a blow under way from its
  state. The optional members (`rest`, `bound`, `open`, `sites`, `reads`, `rate`) are required,
  with null or false where a kind has none. `options/selection.ts`'s wrapping by spread goes
  with the cursor. *Read first*: what the second `appraiseAt` of `select-set.ts` rebuilds when
  another foe's situation wins; it stays where it does more than aim. Checks add `--relay 127`
  and the inventory.

  *Landed.* An Option with no choice of target has no targets, not one, and is asked and run at
  target 0. The selection keeps a target (`aims`, `since`, the keep, the same-place cost) only for a
  choice that has a choice of them, and the learned chooser prices a target by its name, so one
  unnamed target would have changed what both read. `status` and `step` take no target: an Option
  runs at the target `begin` last told it, and `begin` is called again when a running choice is
  chosen at another target. A walk's saved `at` is therefore the target it runs at, where it was the
  target last priced: the fingerprint names 55 cases reshaped, and two bouts' saved states compared
  path by path differ in walks' `at` and nowhere else. What a choice claims is kept by the selection
  for one decision, as its entry answers (`Running.claims`), and `Appraise` is handed it. Nothing of
  it is kept between decisions: where the kept target needs a choice's claims before the choice is
  priced, its entry is asked there (a relay every 127 steps differed in 35 fights until it was). A
  walk whose Mind names no site is asked its entry at a search's root, as any Option with no targets
  is; it was never on offer either way. The second `appraiseAt` prices every offer, value and order
  again at the situation that won, so it stays. `research/option-fork-hook.mjs` and
  `research/minds/chooser-sample.mjs` rewrite the selection's source by its text: their anchors and
  what they put in were mended by reading, with `rollouts.mjs`, `minds/record-worker.mjs` and
  `minds/foe-placement.mjs`, and none of the five was run.
- [x] **4.4 A situation is a class** (`situation/percepts.ts`, `reader.ts`, `imagined.ts`). A
  percept's getter is defined on an object made by `Object.create(base)` and cast to
  `Situation`, through one shared mutable descriptor. `Situation` becomes a class with a lazy
  field a percept (the `PERCEPTS` table stays) and an imagined one that holds its parent and
  what it overrides. Which percepts the last decision read stays (`asked`): it is behaviour,
  since a Mind is woken only by the cues its Options read. It becomes a field of the situation,
  not a closure's variable. `cues.event` compares fields in place of `JSON.stringify`.

  *Landed.* A situation read from the senses is a `SensedSituation`, with a lazy field a percept
  and its predictions a `SensedPredictions`; an imagined one is an `ImaginedSituation`, which holds
  its parent, its own sight, time, predictions and grace, and a field for each percept it overrides
  (`AS_BEFORE` where it does not). The predictions an imagined state reads past a blow, at a stance
  and through one search are small classes over their parent's (`PastDanger`, `StancedPredictions`,
  `SearchPredictions`), so the tree search no longer builds its root by `Object.create`. Which cued
  percepts were asked for is the `bits` field of the one `AskedCues` every situation of a reader
  holds (`Situation.cues`): an imagined state asks its parent's percepts, so they count there as
  before. What a situation reads from is a `SeenAt` holding its step and what the reader shares.
  `cues.event` still compares one JSON text: it is saved as text (`state.event`) and is part of the
  event another foe's price is held by (`held.ts` compares a text), so comparing fields would
  reshape every Option Mind's save and want a second text form; each cue is a boolean, a string or
  null, so the text is exact. The sight read past an Option's actions and the focus placed later are
  still made by `Object.create`: `Sight` and `BodySense` are other layers' types. Timed by hand, a
  situation made and read 160 times took 352 ns before and 320 now; one read through two imagined
  states 18 µs before and 2.9 µs now.
- [x] **4.5 A setting is declared once** (`src/parts/parts.ts`). A part's setting is written in
  its interface, `keys`, `fields`, `faults` and `make` (worst: `predictions/part.ts`,
  `choosers/parts.ts`). One schema a setting (key, label, kind, default, its own check), from
  which the keys, the defaults, the editor's field and that setting's fault are read; `faults`
  stays for what relates two settings. How a part holds parts (`slots`, read with no config;
  `children`; `supplies`, parts the config does not name; the flags `optional`, `skills`,
  `picked`) is decoded in two places of `src/parts/tree.ts` in two ways: one function there
  that both call. Checks add the build and the headless Arena with the mind editor open.
  *Landed*, smaller than the sketch: a field carries its setting's own check (`PartField.fault`),
  which its maker derives (a choice from its options, a number from its range or what it
  `holds`: `MORE_THAN_NONE`, `NOT_NEGATIVE`, `WHOLE`, `COUNT`). `treeValidation` reads it, prefixed
  with the key (`settingFaults`), so a part's `faults` keep only what relates two settings or a
  setting no field shows. A choice says the value an absent key means (`preset`), which made the
  obedience and leaf fields plain choices. `keys` stays: the compiler holds it to the config's
  interface (`KeysOf`), which a list read from the fields would lose. `defaults` stays: no setting
  was written twice there. How a part is held is one type (`Holding`, `holdingOf`), read by
  `leftOut`, `partRequirements` and `fitRefusal`. A probe of 6,236 configs (each preset, each
  part's defaults, each key set to 35 values) refuses what it refused before but 30 junk values:
  `considers` had no check and is now a count, and the few terms no longer read null or an empty
  string as their preset.
- [x] **4.6 The chooser's pieces are classes** (`choosers/select-set.ts`, `space.ts`): a
  `Selection` and a `SearchSpace` with named fields and declared interfaces. The scratch arrays
  stay.

  *Landed.* The selection is a class, `Selection`, with its memory a declared record
  (`Remembered`) and its scratch arrays fields; the long closures are methods, and the pricing of
  one choice (`appraiseChoice`) and what a running choice's letting go adds (`letGoAt`) are methods
  of their own. The search space is a class, `SearchSpace`, with its tables fields and its pieces
  methods; its two weights are one method, `weight(side, from, span)`, which is what `again` and the
  leaves read. `Space` (a `ReturnType`) is gone. `research/option-fork-hook.mjs`,
  `research/minds/chooser-sample.mjs` and `research/minds/fitted-value-hook.mjs` rewrite these by
  their text: their anchors and what they put in were mended by reading (the first two read the
  selection's fields through `this`), each anchor checked to be there once and the rewritten source
  checked to parse; none was run.
- [x] **4.7 The folders import one way.** `optionApplies` moves from `assembly/config.ts` to
  `options/`; the walk's timing (`WALK_STARTS`, `options/walk.ts`) to `predictions/`; `RETHINK`
  to `contract/`; `predictions/data/registration.ts`'s type from `choosers/learned.ts` to
  `contract/`. [The architecture](../architecture.md#minds)'s sentence about three imports the
  other way goes, and it says four chooser parts. `RETHINK` is a hand-set entry and the
  registry is in load order: checks add the inventory.

  *Landed.* `optionApplies` is in `options/kinds.ts`, beside `makeOptions`, its one user in the
  Mind; the mind editor imports it from there. The walk's start rules are
  `predictions/walk-start.ts`. `RETHINK` and `OptionValues` are in `contract/chooser.ts`. Every
  import in `src/minds/option/` now reads its own folder or one above it in the architecture's
  table; `index.ts` and `option-mind.ts`, at the top, read any. The inventory names no row moved:
  `RETHINK` registers from its new module with the same value.
- [x] **4.8 A Commander's config is typed** (`src/minds/command/kind.ts`). `CommanderConfig`'s
  `[setting: string]: unknown`, with key checks and casts written by hand in `party.ts` and
  `drill.ts`, becomes a config type a kind, checked through one generic maker as a mind's
  kind is (`controller`, `src/minds/catalog/controller.ts`). A Commander is not a part: it is
  fitted to no body. The drill's phase, written into `MemberReport.task` as a string and read
  back out of it by `src/evaluation/strike/read.ts`, is a field of the report.

  *Landed.* A kind of Commander is a `CommanderEntry<C>` of its own config type, written through
  `commanderEntry` (`src/minds/command/kind.ts`), which freezes it; it holds the keys its config may
  hold (`keys`, a `KeysOf<C>` as a part's), and `commanderFaults` names every other key once for
  all kinds, so `kindOnly` and the hand-written key lists of the party, the drill, the sway and the
  beats are gone. Its own `faults` and `create` read a `C`, with no cast. `CommanderConfig` is
  `{ kind }` alone; a place that builds a config writes its kind's type (`PartyConfig` is exported
  for the Arena's led side). No cast is needed to hold a `CommanderEntry<C>` as a
  `CommanderEntry`: its members that take a config are methods. A party config's faults now list
  stray keys before a bad `picks`, where they came in the config's order. A member's report has a
  `drill` field, `DrillStatus` (its phase and reason) under a drill and null under any other; the
  strike evaluation reads it (`drillOf`) and no longer parses `task`, which stays the text a
  person reads.

## 5. Fights

- [x] **5.1 One fight under `Duel` and `TeamBout`** (`src/game/arena/duel.ts`, `team-bout.ts`).
  The end rules' set-up, `lifeOf`, who is out and why, the verdict and the contact labels are
  written in both. *First, in a commit of its own*: a crowd fight, and a duel recorded and
  played back from its tape, join the fingerprint's cases; it plays neither today. Then a
  `Fight` of sides with any number of members holds what is written twice. It is given each
  member's id by its caller and owns neither the seeds nor the layout of the saved state: a
  duel seeds by `side` and a crowd by `left-0`, a duel counts `downFor` and a crowd does not,
  and a duel's state names its save's parts. Those stay where they are.
  *Landed.* `Fight` is in `src/game/arena/fight.ts`, with `CAP_SECONDS` and `Verdict`, which
  left `duel.ts`; `DuelEnding` is `FightEnding` there. The fight's memory is the first three
  slots of its bout's state (`start`, `startStep`, `verdict`), and the bout lays out the rest
  after them (`Fight.stateWith`), so no saved path and no key's place moved. The fight adds no
  hook to the world: its bout judges it after each step, as it did itself. `TeamBout`'s `Member`
  is `FightMember`, and its `sideLife`, which nothing read, is the fight's own. The fingerprint's
  duel from its tape is also played back from its order sheets.
- [x] **5.2 A fall's bed returns one thing** (`src/evaluation/fall.ts`). Its two beds return
  `actor: Actor | null; combatant: Combatant | null`; they return a union by kind. The other
  ways a body gets its mind stay as they are: the Lab's actor (`src/game/lab/actor.ts`) has no
  pool and reads the clock's senses, and a way up's drill (`src/evaluation/rising.ts`,
  `technique.ts`) drives a sub-mind with no mind config, so neither is an `enlist`.
  *Landed.* `BuiltFall` is `StandBedFall | FallBedFall`, and each bed returns its own. The
  untyped readers read `combatant` through `??` or from the fall bed alone, so none changed.
- [x] **5.3 The context is the game's, not the Arena's.** `GameContext` and `perContext` move
  from `src/game/arena/context.ts` to `src/game/`, which the dungeon, the Lab and evaluation
  read them from. `createBout` stays in `src/evaluation/bout.ts`: it is made of evaluation's
  types (`CaseWorld`), and the game ranks below evaluation.
  *Landed.* The whole file moved to `src/game/context.ts`: `BodyAsked` is a part of the context's
  shape, and `mindFaultsOf` is made of `perContext` and reads nothing of the Arena.

## 6. Evaluation

The fingerprint plays one trial of each reading. A step here that rewrites how a reading is
taken is proved by the hub's route H.3: kept rows played again, no digest moved.

The hub was not running, so the fingerprint proved these steps in place of H.3: every trial of
every Strike reading (`--trials 8`), the rungs no cell reads and a fight's strikes, each with no
digest moved, and the whole table's one trial a reading.

- [x] **6.1 `readStrike` is observers and a judge** (`src/evaluation/strike/read.ts`): a
  330-line closure over about sixty locals and flat arrays read at numbered offsets. Each
  watch (the chamber, the contact, the fall) is a small observer with a named sample record; the
  outcome is one function with early returns; the bonk's watch leaves the shared reader.
  *Landed.* The bonk's watch is its own module, `strike/overhead.ts`. No trial is struck between
  its let-go and its limb back at guard (`letGo.opening` above 0): that sum is proved by reading alone.
- [x] **6.2 A rung is a named type** (`strike/cases.ts`): `stillCases` takes
  `typeof STILL & { … }` with nine optional fields; one `Rung` interface, one function for the
  limbs (built four times today), no `as unknown as StrikeSubject`. The cases it makes keep
  their keys: the test for it compares every case's key before and after.
  *Landed.* The keys were compared by a throwaway script, not a test: a test needs a regression
  seen (tests/README.md). A rung whose starts are drawn is its own type, `DrawnRung`.
- [x] **6.3 A judge is an object** (`table/judge.ts`): four switches over `Judge`, and a kept
  array whose places mean something else for each. One object a judge with `keep`, `value` and
  `figures`, which names the places of its own array. The array a row keeps (`played.kept`)
  stays as it is: it is in the row's digest.
  *Landed.* Each judge reads its reading by a plain `as` from `Json` in place of `as unknown as`,
  and `strike/index.ts` needs no cast to keep a trial. No test file but `swap.test.mjs` was run:
  `npm test` is left to the session that lands it.
- [x] **6.4 An evaluation's type is erased once** (`evaluations.ts`): seventeen
  `as unknown as Evaluation`. One `defineEvaluation` that checks the description against its
  own types and gives the erased form.
  *Landed.* The types cannot say the erasure: one cast stays inside `defineEvaluation`, a plain
  `as Evaluation`. `crowd/index.ts` still erases its protocols by `as unknown as`, which this step
  did not name.

## 7. The application

- [x] **7.1 The hub's record is its own folder.** `src/app/hub-record.ts` (996 lines: about
  twenty kinds of fact and everything worked out from them) becomes `src/app/hub/` with
  `facts.ts`, `ratings.ts` and `skill-task.ts`. `REFEREE` (`hub/recipe.mjs`) matches by the
  start of a path and names the folder in the same commit. A hub that is running keeps the
  list it started with: the commit message says it is to be started again.

  *Landed.* `facts.ts` has each kind of fact, the record read from its text, and a fighter's
  link and entrant's name (`boutSearch`, `entrantOf`), which read one fact alone. `ratings.ts`
  has what is fitted from the bouts: the pool, the ratings, compute, the frontier and the
  panels. `skill-task.ts` has what the hub says of a change and a task's state and step. Each
  is a run of the old file's lines, unchanged but for `Said`, which moved to the facts that
  hold it. `skill-task.ts` imports nothing of `ratings.ts`, nor it of `skill-task.ts`.
- [x] **7.2 The Arena page is named functions over a page**, as the Crypt's is
  (`src/app/browser/dungeon/main.ts`, `DungeonPage`): `bootArena`
  (`src/app/browser/arena/main.ts`) is one function of 840 lines. Before the first edit, what
  the page does is written as a list in `.tmp/cleanup/` (each control, each panel, the mind
  editor, a link opened, a fight recorded and played back) and walked headless before and
  after.

  *Landed.* The page is a class, `ArenaPage`, whose state is its fields and whose functions are
  its methods, the longest about sixty lines. Four parts left it for modules beside it: a
  side's setup (`SideSetup`, `side-setup.ts`: the eleven tables by side are one object a
  side), the level shown (`LevelView`), the bodies drawn (`BoutCast`) and the HUD (`BoutHud`,
  `HudColumn`). What the page makes is named: `Contender`, `Arena`, `ArenaWorld`,
  `MindInspector`, `TrialOverlay`. The walk is thirty stops (each picker, the mind edited,
  the level, each view, leading either side, pause, the verdict, the three replays, a link
  opened, a reel's trial to its end and left). Walked twice before, it differed from itself
  in seven leaves, all timing; walked after, it is the second walk to the leaf. Not walked:
  the pause on a choice, a pointer's order, and a reel's auto-play.
- [x] **7.3 Rapier's cold code leaves the closure** (`src/core/physics/rapier.ts`): the save's
  checks and `canChangeShape` become modules beside it. The contact loop stays as it is.

  *Landed.* `rapier-save.ts` has the save's layout, `WorldMakeup` (what the world holds and its
  digest), `writeSave`, `readSave` (a load's checks, which leave the world untouched where they
  refuse) and `restorePoses`. `rapier-shape.ts` has `ShapeChanges`. `rapier.ts` is 150 lines
  shorter and exports `RapierBody` and `Link` for the two to read.

## 8. The stance and the motor's insides

Held until no task is open on the stance or the walk. Every step here is arithmetic every bout
runs: its fingerprint is `--full`, it keeps the allocation ceilings, and it reads its time
before and after by the hub's route H.2. The fingerprint plays no rat's fight with a mind run
apart and no Crypt save: a step that touches the paw motor names the test that covers it.

- [ ] **8.1 A step of the stance is one value** (`src/control/stance/state.ts`, `gait.ts`,
  `stance.ts`). The step is kept in `reading.phase`, `reading.own` and `step.swing`, with
  `stride`, `striding`, `catching`, `recovering`, `lifted`, `pivoted` and `met` beside them, and
  `reset` clears about twenty fields by hand. One `step` in the state, a union by phase that
  also says whose step it is: a swing a skill commanded has no owner and a step the gait took
  has one, and the kick and the back-step read that difference. The reading is worked out
  from it. Reshapes a body's save. Checks add `--relay 127`.
- [ ] **8.2 A motor's reading is not the stance's.** `MotorControl.reading: StanceReading`,
  `BodyView.stance`, `Body.envelope` and `LayerOptions.stance` put the biped's stance in every
  motor's type, and the paw motor makes one up (`quadruped/paw-motor.ts`). The motor reads a
  `SupportReading` (the centre of mass and what bears the body); what only the stance has
  (phase, step, strides) is a reading its skills ask of the stance. `Carrying<G>`'s readers
  (step 1.3) move to it, and the regain reads the stance through it.
- [ ] **8.3 A goal's kind is a field.** `StanceGoal` (pose, walk or swing, by which optional is
  there), `SwingGoal` and `EffectorGoal` (thirteen optionals for three kinds of path) become
  unions. Whether two effector goals are one path is an id the goal carries, not a compare of
  thirteen fields a step.
- [ ] **8.4 Who drives a freedom is written once a motor** (`src/control/motor.ts`,
  `paw-motor.ts`, `supported-motor.ts`). A chain such as
  `path(i)?.angle ?? owned(i)?.[0] ?? pose[name] ?? 0` is written for the angle, the rate, the
  acceleration, the seconds and the firmness, and makes closures every step. The five are not
  one rule: the angle falls through path, tracker and pose and yields to the stance; the
  seconds stop at a path and do not ask the stance; the rate and the acceleration ask neither
  the pushes nor the stance; and the paw motor's seconds do fall through. *Read first*: the
  five chains of each of the three motors written out as a table in this step. Then each
  motor fills one table by channel once a step, into arrays made once, each column by its own
  rule as written out. Where a motor's rule differs from another's with no reason found, it is
  left and named under [left out](#left-out).
- [ ] **8.5 One Cholesky** (`src/core/math/flat.ts`, `src/control/solve.ts`). The bearing's
  solve (`dampedSolveTo`, over J Jᵀ + d²E) and the stance's (`solveRows`, over AᵀWA + dE) each
  write the factoring and the two triangular solves out. They are not the same problem and
  stay two solves. *Read first*: that the two write the same operations in the same order. If
  so the loops are one function in `flat.ts` both call; if not, the step is dropped.

## 9. Plain source, folder by folder

The pass each stage ends with, and here for the folders no stage touched. A folder joins the
gate's list (stage 0) in the commit that passes it.

- [x] One statement a line, one name a declaration and lines within 140 characters, by hand: a
  long line is usually a signature to turn into named fields or an expression to name, not a
  line to wrap.
  *Landed*: every file under `src/` passes, so the gate's list is the one entry `src/`, and no
  file is kept. No cast goes through `unknown`; a plain cast is left where a worker's `self` is
  its port and where a measured asset is read (`stops.ts`). No pose moved in any
  fingerprint, the wider run over the table's cells and Strike rungs included.
- [x] One meaning a word. `held` is an item in a hand, a body's level, the steps a ring keeps, a
  part in a config and a variation a character has: each gets its own word (`carried`, `fixed`,
  `kept`, `chosen`, `has`). `Part` is a mind's component and never a body's segment. A function
  named by a bare participle or noun (`seated`, `carried`, `embody`'s `given`) is named for
  what it does. A word that is a key of saved state or of a stored file keeps its spelling
  there.
  *Landed*: an item in a hand is `carried` (`items/carried.ts`, `Carried`, `CarriedSpec`,
  `carriedStrikePart`); a variation a character has, `variationsItHas`; a part in a config, a
  `Place` (`placesOf`); a level kept, `fixed` (`BodyLevel`); what a ring keeps, `kept`
  (`keptSteps`); a body a skill drives, `DrivenBody`; a reading trusted, `TrustedReading`; and
  each other sense its own word, the locals included. `held` is left to the choice a chooser
  holds a while (`src/control/held.ts`, the jaw aim's), to plain English (a key held down, a
  guard held up, the world held as a pause, what an action holds) and to stored keys, which keep
  their spelling: `BodySpec.held`, the skill records' and predictors' `held`, the rows' and
  readings' `held`, the saves' `held` fields and the hand-set `HELD_*` names the inventory
  lists. Three functions named by a participle say what they give (`groundTorque`,
  `paceOfTurn`, `situationAfter`). No body segment is called a part. No pose moved, the relay
  held, and no inventory row moved.
- [x] A comment's first sentence says what the thing is. A sentence about another layer
  (`embody` in a core comment) goes or moves to that layer.
  *Landed*: about 25 comments in core, parts, combat and control spoke of a higher layer: each
  says its own layer's terms, or its fact moved up into the comment of the code it describes;
  21 first sentences that said where or by whom a thing is used say what it is. A scanner of the
  source's tokens proved those commits change comments only.
- [x] [The architecture](../architecture.md) is corrected as each stage lands, in the same
  commit: what a type is and where it lives.
  *Landed*: read claim by claim against the code at the end of stage 9 (about 450 names, 180 of
  them in depth); eight places were mended where a type had moved or changed.

## Left out

What the audit proposed and a closer reading refused, so that it is not proposed again unread.

- **A recipe as its sides.** `DuelRecipe`'s nine records by side would read better as
  `sides: Record<Side, SideRecipe>`, with what only a drill sets in one block. The recipe is
  in every bout case's key and every save's identity: the change orphans about 14,500 kept
  rows and 2.6 GB of banks. It is the owner's to ask for, with those played again.
- **One contract for every running skill** (step 3.3): the seven are not claims of equal
  standing; the step's order among them is behaviour.
- **A straight drive's variations as kinds** (step 3.5): its flags combine, and its stored
  settings key kept rows.
- **A strike registered in one place** (step 3.6): the order of the Option kinds is behaviour,
  and a strike's folder cannot import the Mind's or evaluation's layer.
- **Every body through `enlist`** (step 5.2): the Lab's actor and a way up's drill are not
  fighters with a mind config.
- **One floating-base solve for every body** (step 8.5): two problems; it would change what
  the game computes.

## Decisions the owner may want to reverse

- **This plan opens no hub task** and proves each step by the fingerprint. A cleanup cannot be
  a skill task: one closes only when it fights better. A stage that lands costs each open task
  a measure: step H.1, which would have spared it, is dropped.
- **`Mind` and `MindHandle` are kept**, so a commanding Mind's handle is still a record made by
  one function. Letting a Mind be its own handle would remove that record and `plainHandle`'s
  twelve users' wrapping.
- **The gate is a scan of our own, fixed by hand,** not a formatter. Prettier would do the line
  rules in one commit; it also sets blank lines its own way, where the owner sets them by hand
  (`src/minds/mind.ts`, an edit under way on 2026-12-10).
- **140 characters.** The owner's eye decides the number.
- **Kept rows and banks are worth more than a recipe's shape** (left out, above).
- **Steps 1.5 and 8.1 have the banks played again**, once, together. Step 1.5 landed while
  stage 8 is held, so a matchup's bank is played again by the hub the first time its forks are
  read after 1.5, and once more after 8.1.
- **A decision waits 2d − 1 steps at a world's delay of d** (step 1.5's test): d in the Mind's
  queue and d − 1 in its body's ring. Every fight plays at d = 1, where the two agree. A study
  at another delay gets more than it asks for; making it d is a change to what the game
  computes there and is not made here.
