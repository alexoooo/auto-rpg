# Changing code

The rules a change to code keeps, read before the first edit. [The architecture](../architecture.md)
says what each layer is and where it lives; [the traps](../traps.md) what has bitten in Rapier,
Babylon, a browser and the tools on Windows; [the test rules](../../tests/README.md) the rules
of a test.

## Simulation and source boundaries

- **[The layers](../architecture.md#the-layers)' boundaries are a gate**
  (`scripts/source-boundary.mjs`, held by `tests/core-boundary.test.mjs`): which layer imports
  which, runtime-neutral code outside `node/` and `browser/`, exact arithmetic (`EXACT_MATH`),
  engine access and what a Mind may read and do.
- **A Mind is an entrant** ([adding one](../architecture.md#adding-an-entrant)); it imports
  published library APIs and itself, never another entrant.
- **Simulation code uses the core's vectors** and plain poses; drawing code uses Babylon's, and a
  page poses a puppet from the simulated poses. A module that does both is split.
- **A spec's number is a `Quantity`** read from a `SOURCES` entry (`src/core/sources.ts`: a paper,
  an asset, or tuned with what it is set for) or derived by a named rule that writes no factor.
  A spec never spreads another family's.
- **A table a program writes is a packed file** (`.bin`, `scripts/data-file.mjs`): measures, fits,
  networks, results. JSON is for what a person edits: settings, layouts, lists.
- **Tuning is immutable**: an experiment passes an override in; nothing mutates a global.
- **`scene.render()` never advances the world**, and a test never steps by rendering:
  [one world step](../architecture.md#one-world-step) owns physics, the clock and its hooks.
- **Rapier is vendored** (`vendor/rapier`); never the npm SIMD package. Its wasm loads once a realm,
  only through `rapierModule`: two `init`s make two instances whose worlds cross.
- **One engine**: training, tuning, evaluation and tests run the game's `DEFAULT_ENGINE`; a
  script names another only to compare engines. A setting tuned on one engine is not read on
  another.
- **A body's level** comes from where the bodies are, never from the machine; a body is not
  rebuilt to save a step.
- **Solver conditioning is not anatomy**: an iteration count, inertia floor or damping for the
  solver is named so (`SOLVER`) and kept out of the body's numbers.
- **An assist is not anatomy** (`Assist`, [motor control](../architecture.md#motor-control)): a
  skill is read unassisted, and a figure read under an assist names each side's steadiness.
- **A muscle's strength and speed serve the owner's goal**: from a source where one pins them,
  tuned for the result asked for where none does, never raised for feel.
- **Cosmetics never carry authority**: the visible room is not the collision arena
  (`validateRoomPlacements`).
- **A controller cannot require the state it exists to bring about.**

## Code

- **Clean, simple and general.** A smell met along the way (needless complexity, two concerns in
  one module, dead code) is fixed in the work, as a rule applied everywhere rather than a shim.
  General means every body and every Option through the same code: no seam, hardening or
  declaration for a consumer that does not exist. Nothing is kept for backwards compatibility,
  and third-party projects are not patched upstream.
- **Saved fights, fits and banks are caches**: rebuilt by playing again, and never a reason to keep a
  worse shape of code.
- **A page leads with a chart or a figure**: tables and explanations are folded, a caption is one line,
  and no wall of text is on screen.
- **What a function makes is one named thing**: a class, or a plain record with a declared
  interface. Not a literal of closures that forward to a class made a line above, and not a type
  spelt `ReturnType<typeof …>`.
- **An object is not widened** by `Object.assign`, a spread with getters or a cast, and a kind is
  not learnt by looking for a member (`"view" in body`). What one kind has and another has not is
  a required field that is null where it has none.
- **Where calls are only right in one order, the order is written once**, in one caller, and each
  call does one job. A flag that remembers which call came first is state with a name, and its
  comment says who sets it and who clears it.
- **A closure over more than a screen of locals is a class or several functions**, each named for
  its one job.
- **Source is plain**: one statement a line, one name a declaration, a line at most 140
  characters. The step's dear path may keep its scalars, and says so. A folder cleaned so is held
  so (`scripts/plain-source.mjs`, held by `tests/core-boundary.test.mjs`; run it on a folder to
  read what is left in it).
- **A name says what the thing is**: a function a verb and its object (`createScriptedMind`), a
  value a noun. One word has one meaning in a layer. In locomotion: **balance** the engine, its
  pieces **sense**, **step**, **swing** and **carry**, its step settings `StepTuning`; **stance**
  and **swing** only the two phases of a step; **feet** the ends a body stands on; **gait** only a
  way of travelling Move switches to (a walk's record, the run, a trot or a crawl); **carriage**
  how the body stands while it walks; **record** the settings of one of a walk's variations.
- **What is built in steps that can fail is built in a scope** (`scoped`, `scopedAsync`,
  `src/core/construction.ts`): a throw or a returned refusal disposes what was made so far.
- **Switch on a union with a `never` default.**
- **An expected refusal is a returned value.** A throw is a defect; a catch only at a reporting
  boundary, keeping the error's message.
- **A flag fixed for a caller is set when it builds.**
- **A module that owns a rule exports its predicate.** A published field needs a reader; an
  export needs an importer.
- **A name is filed by what it is**, whoever reads it, one idea a file; a default is in the file
  of the part it is a default of.
- **What changes step to step is plain data in one `state` object** per module
  (`src/core/state.ts`), so a bout forks by copying its state; a constant a state points at is
  frozen. A class or a closure holds three kinds of memory, told apart by where each sits:
  - **parts**: `readonly` fields, made once and never replaced;
  - **memory**: `state`, which a parent points at and never copies. A load writes back into the
    objects a state holds, so an owner may keep hold of one; it puts a new object in a slot that
    was null, frozen or of another length, or whose object another state read earlier shares,
    and such a slot is reached through `state` each time;
  - **caches**: a field or a module's map whose comment says what it is keyed by and why that
    never changes (a spec, a data table, a config, none written after it is made; one step's own
    reading), so dropping one changes no result.
- **The fingerprint's relay checks that** (`node scripts/fingerprint.mjs --relay 127`): each arena
  fight is played again with a fresh bout, its Minds new, taking over from a save every 127
  steps (a count no decision period divides, so the handovers fall at every phase of a Mind's
  decisions), and must end on straight play's save. A fresh bout drops what a Mind or a skill
  keeps in a field or a closure outside `state`. It does not drop a module's map; it plays only
  the arena's fights; it compares only the saves the two end on; and it loads only into a bout
  that has not played. It found three ways the rule above breaks: a punch that kept one commit's
  memory in a closure (`MOVING_THROW`); an empty posture every motor's state pointed at that
  was not frozen, so a load wrote one motor's pose into all of them (`initialGuardPosture`);
  and a goal that held the state's arrays from when it was made, where a load had put new ones
  (`rightingByRoutes`). *Shown.*
- **The step's dear functions work in arrays made once**, which carry nothing between calls,
  under the step's allocation ceilings (`tests/core-step-cost.test.mjs`); a
  speed rewrite does the same operations in the same order, moves no fingerprint, and reads its
  time before and after ([step cost](../reference/step-cost.md)).
- **The fingerprint reads a change bout by bout**: its fixed fights and scenes, a fight of every
  mind, the game's Mind against itself over the ranges it fights at, two short crowd fights, a
  duel played back from the orders it kept and from its order sheets, and a trial of each skill's
  drill on each body, each a case `--compare` names where it moved. That is its sample, sized to
  be run on every such change: fights of 6 s, a few minutes in all, and nothing played where the
  code and data are those of a run already kept. `--full` plays every loadout, 25 ranges and
  every table reading with fights of 30 s, over half an hour, for a change to arithmetic every
  bout runs: a few fixed bouts alone missed a change that moved only states they never reach
  (`98bbd2ae8` moved 3 of 144 mirror bouts by rounding). *Shown.*
- **A "reshaped" case is a change to what a save holds**, and every bank's saves were made on the
  old shape: a fight reading forks from them and refuses each one (`Duel.load`, "built otherwise
  by this code"). A change that reshapes a body's state where it moves nothing keeps the old
  shape for every body it does not change (a tendon's memory only in a body with a tendon). One
  that must reshape it (a physics package, a part's memory) costs every bank: the hub's fight
  reading banks its panel again where a fork refuses its saves (`hub/fights.mjs`), an hour or
  more before the first task's fights read. A driver that kept every body's tendon memory left
  one measure's fights unread (`aac6a3951`, mended in `1248ea932`). *Shown.*
- **A number set by hand that prices a fight is a registry entry** (`handSet`,
  `src/core/hand-set.ts`): where the code reads it, with its name, its sort (a guess of what
  happens in a fight, a preference a player sets, or the Mind's own working) and a sentence that
  says what it is. A scan of the parsed source fails one written any other way in the code that
  prices a fight (`scripts/hand-set.mjs`, held by `tests/core-boundary.test.mjs`). The scan's
  header lists what it cannot see, among them a guess of 0, 1 or 2 that is no constant of its
  own, a number not written as one, and a guess imported from outside the code it reads.
- **A reading and a price say where they come from** (`Source`,
  `src/skills/framework/profile/source.ts`): measured (whose rows, found by numbers, by a name or
  by a rule, and how far off), by hand (which registry entries), given, or not priced. None is
  built without one: an Option's price carries its four (`Terms.from`), a priced line the foe's
  and its end's, and the Mind's report all six for each offer. The inventory
  (`node scripts/inventory.mjs`) lists them as a bout begins and plays no bout: each body in
  front of the empty-handed man, and him in front of each. Its rows that fail, each guess in the
  registry among them, are held to the list known today with the standings each fails for
  (`scripts/inventory-known.json`, checked by the full `node scripts/inventory.mjs` run). A mended row
  leaves the list, and a row joins it only with the change that says why. The price of an Option that is
  not on offer as a bout begins is not on the list: the bout trace counts its answers
  (`research/skills/strikes/strike-bouts.mjs`).
- **A screen is an explicit argument**, never inferred from a state machine. Pause freezes the
  world, not the camera.
- **Two watchers on one body**: set a flag in the callback; act on it at the next control step.
- **Every page is in `vite.config.ts`'s `rollupOptions.input`**; one missing works in dev and is
  absent from `dist`.
- **A played row is found by the question it answers**, never by the code it was played on:
  nothing a tool keeps holds the commit or the build in what finds it
  ([the architecture](../architecture.md#evaluations)). What is under work plays and everything
  else is found; a row is played again when there is reason to believe it misleads a decision
  (`npm run evaluate -- <id> <subject> --fresh`; for an agent the hub plays them in a worktree and
  names each row that moved, `POST /replays`, `hub/replays.mjs`). What finds a kept thing keeps
  its shape: a `DuelRecipe` is in every bout case's key and every save's identity, a skill's
  record in the key of every case its body plays, a row's kept numbers in its digest.
- **`research/`, `scripts/` and `tests/` are `.mjs` the type check does not read**, and some read
  saved state by path (`state.mind.layers.motor…`). A rename or a reshape greps all three and
  mends each use, and state that moves keeps its path where it can; type-checking them once with
  `checkJs` (a config under `.tmp/`) finds most reads.
- **Comments say what the code is**, and why where not obvious. A comment's first sentence says
  what the thing is, and it is short (`src/minds/mind.ts`). Name the construct, not a line
  number. A comment about a code path is a hypothesis until the path has run. A comment in `src/`
  carries no date, commit hash, plan citation or "the owner": `tests/documents.test.mjs`.

## What a change does not add

- **A fix adds no flag, cast, optional parameter or second copy.** A field every maker gives is
  required; what two modules need is one export of the module that owns it; a cast a type could
  carry is that type (a generic over the config, a type guard).
- **An experiment is a kind behind its contract**, selected by a config, or it is deleted on the
  owner's word; never a flag, a string or an optional parameter in the code every kind shares.
- **A list beside a registry is the registry**: what the registered parts offer (a Mind's Options,
  Move's gaits) is read from them, never written again by hand, so a part registered is a part in
  use; a test guards only what structure cannot.
- **A script or flag made for one reading goes when the reading is done**, its finding kept in the
  document that holds its kind; a case a command already takes gets no script of its own.
- **A stored file has one shape.** When the shape changes, the file is rewritten or made again in
  the same commit; no reader allows for the old one.
- **A new need is not a new trailing parameter.** A function written, reshaped or added to takes
  named fields past three positionals or at its first boolean; a boolean that is the value itself
  (what a setter sets, an outcome recorded) is a value, not a mode. A kernel on the step's dear
  path (balance's geometry, the swing leg's reach) may keep its scalars, and its comment says
  why: an object a call there is allocation the step's ceiling counts.
