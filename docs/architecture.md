# How Auto-RPG is built

A fighter is a body of rigid segments and joints driven by muscles; a mind writes the muscles'
command, a blow is whatever one body carries into another, and it wounds by the energy it brings.
The pages draw what the physics did.

- **Babylon.js draws; Rapier simulates.** Rapier is vendored
  ([vendor/rapier](../vendor/rapier/README.md)).
- **The core** (`src/core/`) holds physical foundations, exact arithmetic, bodies, the fixed
  world step and data storage. Combat, control, skills and minds build on those foundations.
  Drawing uses Babylon and poses a puppet from the simulated poses (`followBody`,
  `src/app/browser/render/puppet.ts`).

This page is the map: what each layer is, the contracts between layers, and where each lives.
What a module does is in its own comments.

## The layers

A module imports its own layer or one below. Evaluation builds on game; application code
composes their concrete implementations. The gate ranks modules by path prefix (`RANKS`,
`scripts/source-boundary.mjs`, held by `tests/core-boundary.test.mjs`), so folders inside a layer
are ranked too, general below specific.

| Layer | Where | Owns |
| --- | --- | --- |
| Core | `src/core/`, `math/`, `data/`, `physics/`, `bodies/`, `world/` | arithmetic, physics, body descriptions and muscles, clock, state and data store |
| Parts | `src/parts/` | component contracts, scoped configurations, role lookup, the walk over a tree of parts (`eachPart`) and what is read of one (`tree.ts`) |
| Combat | `src/combat/` | blows, wounds, life and rulebooks |
| Control | `src/control/` | motion and support goals turned into muscle commands |
| Skills | `src/skills/framework/`, `reach/`, `perception/`, `locomotion/`, `intent/`, `guard/`, `strikes/`, `recovery/`, `assembly/` | capability contracts, implementations and owned records |
| Minds | `src/minds/`, `catalog/`, `seat/`, `option/`, `command/` | Mind execution, catalogs, decision frameworks and reusable Options |
| Game | `src/game/` | gameplay and world builders receiving an immutable context |
| Evaluation | `src/evaluation/` | cases and readings of the game's worlds |
| Entrants | `src/entrants/<name>/` | a public manifest and private fighter assembly, components, presets and data |
| Application | `src/app/` | the concrete catalogs, registrations, composition and runtime adapters |

Every module outside `node/` or `browser/` is runtime-neutral, including what it imports.
`src/app/node/` reads build identity and hosts Node workers; `src/app/browser/` owns DOM, rendering,
input and browser workers. Gameplay and evaluations receive the `GameContext` (`src/game/context.ts`:
catalog, Commander and script registries, build identity, techniques, default mind and why a model is refused a
mind) as an argument, and what they make of it is made once a context (`perContext`). Registrations of
motors, balances, gaits, guards, executors, techniques, Commanders and scripts live in
`src/app/registration/`.

Shared libraries never import entrants; application composition imports their public manifests.
A skill's variation
(`src/skills/<area>/<skill>/<variation>/`) imports its own folder, the areas' shared code
(`<area>/shared/`) and code outside the areas, never another variation or skill; only its own
skill's code imports it, and shared code imports no skill's.

The public APIs for entrant authors are:

| Entry point | Contract |
| --- | --- |
| `src/core/bodies/index.ts` | body facts, readings, control and kinematic helpers |
| `src/core/math/index.ts` | exact arithmetic, vectors, randomness and numeric learners |
| `src/core/state.ts` | plain memory and freezing |
| `src/core/data/store.ts` | `DataOf` augmentation, typed keys, loaders and reads |
| `src/parts/index.ts`, `src/parts/lookup.ts` | parts, fields, slots and role augmentation |
| `src/minds/index.ts` | Mind construction, controllers and entrant manifests |
| `src/minds/option/index.ts` | Option/chooser contracts and reusable components |
| `src/skills/config.ts` | component-owned configuration maps |
| `src/skills/framework/navigation.ts` | the navigation extension contract |

## Bodies

A `BodySpec` (`src/core/bodies/spec/body.ts`) is a body in its reference pose (metres, +y up, +z forward,
soles on y = 0): segments with mass, inertia, shapes and stiffness; a joint tree, each freedom with
its axis, range and muscle; effectors (a named point on a segment and the ancestor `base` whose
chain moves it); bearing ends; wounds; the down rule (`DownSpec`); and anything held. Its `model`
names a body for everything measured on it.

- **Models** (`BODY_MODELS`, `modelSpec`, `src/core/bodies/models.ts`): the humans are built in
  `src/core/bodies/human/spec.ts`, the quadrupeds in `src/core/bodies/quadruped/spec.ts`.
- **A character** (`CharacterConfig`, `resolveCharacter`) is a model plus its attributes and its
  skills: a list of each variation of a skill it has, `skill/variation`, several of one skill
  if it likes. The characters are `assets/characters/characters.json`; each model has its own.
  Each variation it has is a skill of its own to its mind.
- **Items** (`src/core/bodies/items/`): `CARRIED` is what a hand may carry; `armedWith` and
  `withLoadout` arm a body. An item's frame is y along the grip or blade, x across, z out.
- **Every number in a spec is a `Quantity`** (`src/core/quantity.ts`): a value, a unit and its
  origin, a leaf `sourced` from an entry of `SOURCES` (`src/core/sources.ts`), anything else
  `derive`d by a named rule.
- **Build** (`buildBody`, `src/core/bodies/build/build-body.ts`) makes an engine body a segment
  and a joint a spec joint, a held item's mass folded into its segment, the body in the pose its
  joints demand.
- **Muscles** (`driveMuscles`, `src/core/bodies/muscle/driver.ts`) turn each freedom's activation
  and speed into a motor target and torque ceilings: activation times the peak torque that way
  times the joint's strength times Hill's force-velocity factor. The driver is three pieces over
  one memory: the joints' readings (`JointReadings`), the muscle law (`MuscleLaw`) and the body's
  level (`BodyLevels`). What a control reads of it is `MuscleReading`; `MuscleDriver` adds the
  command, the memory and the level.
- **A body runs at a level** (`BodyLevel`): `full` (mind stepped, motors driven), `limp` (motors
  released, no mind), `held` (released, every segment fixed). The level is the rules'
  ([Rules and wounds](#rules-and-wounds)).

## Arithmetic

A bout is the same double for double in every JavaScript engine. An engine's own `Math.sin` and
kin differ between engines in the last bit, so the core, and whatever builds a case's world,
computes with `+ - * /`, `Math.sqrt` and its own functions (`src/core/math/real.ts`, fdlibm's kept
operation for operation; `turn.ts`). A power is written as products. `EXACT_MATH` in
`tests/core-boundary.test.mjs` names the members of `Math` allowed. What a step takes in time
and memory: [step cost](reference/step-cost.md).

## The engine

The engine contract (`src/core/physics/engine.ts`) names no engine's types: a fixed step that
writes every body's `Pose`; bodies that never sleep; a motor as a velocity constraint with a
torque ceiling each way; contacts with the solver's impulse; a joint that comes apart; grips; a
whole-world save and in-place load, refused by a world built otherwise.

- `engines.ts` lists the engines (`ENGINES`, the game's `DEFAULT_ENGINE`) and is the only module
  that imports one. A new engine runs the core's tests by `CORE_ENGINE=<name> npm test`; how
  Rapier was chosen: [the bake-off's report](../research/physics-bakeoff/REPORT.md).
- `rapier.ts` implements it, its wasm loaded once a realm (`rapierModule`), its solver
  conditioning named `SOLVER`. Beside it are what a step does not run: a save's layout, the
  digest that names the world it was made in and a load's checks (`rapier-save.ts`), and
  whether a collider can take another shape where it is (`rapier-shape.ts`).

## Motor control

Motor control (`src/control/`) turns a `BodyCommand` (a posture, effector goals, timed pushes,
driven points, a balance goal) into muscle commands.

- **The command layers** (`CommandLayers`, `src/minds/motor-layers.ts`) are what a mind builds
  on its own body, read each step through a `BodyView` (`src/control/body.ts`); they are
  independent of skills and of whatever decides. They are three pieces and the calls that join
  them: the motor, the reader of the view (`BodyViewReader`, `src/control/body-view.ts`) and the
  queue of decisions waiting the command's delay (`DecisionQueue`,
  `src/minds/decision-queue.ts`). A command is checked before it is obeyed (`checkCommand`).
  The order of the layers' calls in a step is written once, in `CommandingMind`.
- **The motor** is a part of role `motor` (`MOTORS`); the game's is the whole-body solve
  (`motorControl`, `motor.ts`; its problem `solveBody`, `solve.ts`): the bearing solve and the servo in one weighted least-squares
  problem. A body on paws has the paw support (`pawMotor`, `src/control/quadruped/paw-motor.ts`).
  A motor is given a step's whole command at once (`MotorControl.step`, `MotorCommand`, which a
  `BodyCommand` extends) and says which goals it carries (`carries`); whoever gives the command
  refuses a goal the motor does not carry. A skill that holds the body with a motor of its own (a
  way up's regain) steps it the same way. Each motor says once a step who drives each freedom
  (`FreedomDrives`, `drives.ts`): a push its muscles, a solve of its own, or the servo toward a
  path's, an effector's path's or the posture's angle; the servo, its firm freedoms and the paws'
  support solve read that.
- **Effector goals** (`EffectorGoal`, `effector-tracker.ts`): named points of an effector follow
  minimum-jerk paths to places in the root's frame, a point's (`PointGoal`) or a line's (`LineGoal`);
  a goal of the path under way (`path`, the same points and time) goes on along it.
- **Balance** is a part of role `balance` (`BALANCES`); the game's is `balance`
  (`BALANCE_PART`, `src/skills/locomotion/balance/`): the centre of mass kept inside the support
  by forces the ground can give, steps placed from the capture point. Its engine
  (`src/control/balance/`) is four pieces, each handed only the records it reads: sense (`sense.ts`,
  the reading), step (`step.ts`, the step under way and the pace), swing (`swing.ts`, the foot's
  path) and carry (`carry.ts`, the planned centre and the aims); `balance.ts` runs them in turn. It is
  a skill a character holds in a variation (`balance`), stepping by its step settings (`StepTuning`) or a walk's. Each
  way of travelling is a gait, named by the legs' part that walks it (`GaitPart.gaits`: square,
  staggered, run and others), and a body walks by those whose variation its character has
  (`stockGaits`, `src/skills/locomotion/move/gaits.ts`). Option Mind builds one walk
  Option, which prices each way by every enabled gait and goes by the one its rule picks (`WalkConfig.picks`,
  `GAIT_RULES`): the quickest there, or the one worth most with what is on offer where it arrives.
- **The assist** (`Assist`, `src/core/bodies/assist.ts`) is a force at the root and a moment that no muscle gives:
  asked by the mind, shortened to the body's ceiling, metered. The ceiling is the character's
  steadiness (`Rulebook.steadiness`); with none it gives nothing.

## Skills

A skill set (`skillSet`, `src/skills/framework/arbiter.ts`) turns an `Intent`
(`src/skills/framework/intent.ts`) into a `BodyCommand` each step: locomotion and guard
beneath, executors running discrete actions over them. What a mind holds is one object (`Skills`,
`skills.ts`): `command` and `release`, its `state`, and what the mind reads and asks of each skill.

- **An action** (`ActionRequest`, `action.ts`) has an id, a name, an effector and a sensed target
  region. Admission reads readiness and reserves resources; actions overlap where reservations
  allow. An executor runs `prepare`, `commit` and `release` and ends once (`Ended`). It never
  closes distance; the mind does.
- **Skills live in an area** of `src/skills/` (`guard/`, `locomotion/`, `strikes/`, `recovery/`),
  a folder a skill: the skill's part (`straight-punch/index.ts`) names its variations, and a
  variation with code of its own keeps it in its own folder (`bite/bite/`). Code that skills
  share is in the area's `shared/`. A skill's part fits only a body whose character has the skill
  and runs the variation it chose.
- **Tuned per body**: a skill that reads a record has its settings as its body's record
  (`SkillRecord`), read as mind data by model from `assets/skills/` (`dataOf`). A body with no
  record does not use the skill. A strike variation's settings are
  `assets/skills/strikes/<skill>/<variation>.json`. A hand's strike says what is its own in one
  call (`strikeSkill`, `strikes/shared/strike-skill.ts`), which makes its part; its config is a
  `StrikeConfig`.
- **Locomotion** (`Locomotion`): legs take one goal (`LegsGoal`) and say what they left undone
  (`LegsUnmet`). `move` goes by the gait its goal names, else by its config's `otherwise`;
  `walk` walks within its walk envelope; `run` hands over to a run cycle fitted
  to motion capture, steered by a learned actor where its record has one. A body on paws holds
  its trot and crawl in Move as two gaits over one `paw-legs`, which changes between them by
  its own rule. A new way of walking is a record of a walk's settings, not new code; balance's
  settings are numbers that tune its one step rule, and only `StepTuning.fallsToStart` selects a
  code path. A skill shapes the legs only through the goal's physical fields (`walk`, `heading`,
  `footing`, `centre`, `height`, `carriage`, `pose`, `swing`, `halt`), never by naming another
  skill: `LegsGoal.gait` is the Mind's pick reaching Move. The back step is such a skill, an
  executor over the walk. The legs publish their state (`LegsState`, `BodyView.legs`: the centre
  of mass, the facing, the ground, each sole, the step under way, the pace) for any skill to
  read; balance's own reading (`BodyView.balance`) is read only by balance, its walk and the
  measuring tools, so a piece of balance changes without touching its readers.
- **Learned decisions** (`Learner`, `src/core/math/learning/learner.ts`): a learned controller
  calls `act` before its step's commands and `ask` after them. An answer acts from the control
  step after its request until the next answer, so native play and training step alike; every
  training environment steps through `research/learner-adapter.mjs`.
- **Strikes** (`src/skills/strikes/`): the straight punch drives the arm at a contact pose on a
  timed schedule (`TimedPush`), steered by its body's network where its record has one; the sword
  thrust is the same drive with the blade's point; the club blow and the bonk are one swing
  (`shared/swing.ts`). The low kick forecasts a foot swing (`low-kick/leg-swing.ts`).
  The bite is a strike cycle of its own.
- **Stand up** (`src/skills/recovery/`): a body down rises by techniques (`TECHNIQUES`): the ways
  up, each with the postures it begins from and reaches (its `edges`), and the modes of the ground
  (brace, land, regain, flatten). A posture (`Position`) names what bears the body, read each step
  by the ground reading (`groundReading`).

## Minds

A `Mind` (`src/minds/mind.ts`) requires `state`, `act(control)`, `think(senses)` and
`interrupt()`. Its memory is plain saved data in `state`. A person gives `Orders`
(`src/minds/orders.ts`), never muscle commands.

A body is a different type to each holder:

| Type | Where | Who holds it | What it is |
| --- | --- | --- | --- |
| `BuiltBody` | `src/core/bodies/build/build-body.ts` | the world's side | the body in the engine, with what acts on it |
| `ReadBody` | `src/core/bodies/read-body.ts` | a mind and its skills | the built body's readings alone; nothing in it moves a body |
| `OwnBody` | `src/core/bodies/own-body.ts` | a mind's maker | what a mind is made with: the spec, the readings, the muscles' and assist's reading side, the first senses |
| `Body` | `src/control/body.ts` | a mind's skills, a skill or a script | the body under motor control: a view to read; the Mind that owns its command layers hands them each command (`CommandingMind`, `src/minds/commanding-mind.ts`) |
| `PhysicalBody` | `src/minds/seat/physical-body.ts` | a fight | the body whatever its mind: the built body, whether it is down, who has it, its level, its saved state, its disposal, and the body under its mind's command layers where there is one (`commanded`, else null; `isCommandedBody`, `CommandedBody`, `hosted-body.ts`). One class makes it for every mind (`SeatedBody`); a scripted body adds its Mind (`HostedBody.mind`) |

- **Made by its config.** A `MindConfig` is plain data tagged by kind; `createMind`
  (`src/minds/seat/create-mind.ts`) makes it by the kind's `Controller` found in a `Catalog`
  (`src/minds/catalog/catalog.ts`). The maker is given only a `BodyHost` and takes the body once
  (`BodyHost.take`).
- **Stepped in two phases.** On each control step the body's hook calls `answer` and then `think`
  (`execution.ts`): `answer` calls `Mind.act`, which writes the command decided on the step
  before; `think` reads the senses and calls `Mind.think`, which decides the next.
- **Senses** (`Senses`, `src/core/bodies/senses.ts`): the clock, its side and life, and every other body, read
  once before any mind, others as late as its body's reaction time (`AttributeSpec.reaction`). They are all a mind knows of another
  body: never its mind, nor the skills its character holds (a sensed spec has none,
  `sensedSpec`). A mind's source reaches neither the world nor the characters' registry
  (`tests/core-boundary.test.mjs`).
- **The report** (`MindReport`, `report.ts`) says what a mind is engaged in, weighing and doing,
  and the skills always on that run now (`Running`: its gait, its guard).
  Screens and Commanders read the report, never a mind's kind or state, and reading it moves
  nothing.
- **A mind is a tree of parts** (`Part`, `src/parts/`), each with a role, slots and defaults,
  saying why a body cannot carry it out (`fits`) and what is wrong with its config (`faults`).
  A slot's config is typed by its role (`ConfigFor`, `lookup.ts`).

**Option Mind** (`src/minds/option/`) is the game's decision framework, for the humanoids and
the bodies on paws alike. It is two classes and five ideas.

**Two classes.** `CommandingMind` (`src/minds/commanding-mind.ts`) is a Mind that runs its body
through the command layers: each step it reads the senses into the layers and queues what it
decides, and when a decision comes due, after the command's delay (`World.delay`), it turns the decision into
a body command and has the motor carry it out. A subclass says what it decides (`decide`), how a
decision becomes a command (`carry`) and what it lets go of when its body is taken from it
(`released`) or it is shut down (`shutDown`). `OptionMind` (`option-mind.ts`) is one subclass:
each decision it reads its situation, chooses among its Options by what they are predicted to
bring, and asks its skills to carry out what the chosen Options ask. `ScriptedMind`
(`src/minds/scripted-mind.ts`, made by `createScriptedMind`) is the other: its deciding is a
driver registered from outside (`drive`). Both get their handle from one function
(`commandingHandle`), and `isCommanding` tells a handle whose Mind has a body under the command
layers (`CommandingMind.body`).

**Five ideas**, the first four interfaces in `contract/`, which imports nothing from the rest of
the folder, and the fifth the skills' own:

| Idea | Interface | Says |
| --- | --- | --- |
| What I know | `Situation` (`situation.ts`) | the body's knowledge at one moment, real or imagined |
| What I can do | `Option` (`option.ts`) | a skill applied to one of its `targets`, each asked by its index (`entry`, `name`, `model`, `begin`): whether it can be played there (`Readiness`), the resources it claims, what it is predicted to bring (its model, `Terms`: duration, what it deals and takes, the ways it ends), and what it asks of the skills each step |
| What I cannot see from my own Options | `ExchangePredictor`, `ValuePredictor` (`predictors.ts`) | what the foe and the body do to each other; what a state is worth where a line stops |
| How I pick | `Chooser` (`chooser.ts`) | picks Options, reading the future only through the two rows above |
| How I act | `Skills` (`src/skills/framework/skills.ts`) | turns what the chosen Options ask into a body command |

**Six folders** beside `option-mind.ts` and `index.ts` (what the folder publishes):

| Folder | Holds |
| --- | --- |
| `contract/` | the interfaces above, the roles a Mind's parts have (`parts.ts`), and how often a chooser rethinks unless its config says (`RETHINK`) |
| `situation/` | what reads the body's situation each decision (`reader.ts`, `percepts.ts`), the state an Option is imagined to leave (`imagined.ts`), and what the reader remembers of reach and of rising |
| `predictions/` | the kinds of predictions (`part.ts`), the numbers set by hand (`by-hand.ts`), the exchange predictor read from the skills' predictors (`exchange/`), how a walk is priced as starting (`walk-start.ts`), the state value (`value/`), how far a limb reaches (`limb-reach.ts`), the kept data both read (`data/`) |
| `options/` | each kind of Option (`kinds.ts`, `strike-kinds.ts`), and what Options share: readiness, outcomes, limbs |
| `choosers/` | the four chooser parts (`parts.ts`), the one policy over a search's prices (`Selection`, `select-set.ts`, made by `chooser.ts`), the searches (`SearchSpace`, `space.ts`), the leaves, the objectives |
| `assembly/` | what makes a Mind from a config: `controller.ts` (`optionController`), `config.ts`, `description.ts` (what a config builds), `plan.ts` (what a Mind is built from on one body, `OptionMindPlan`), `build.ts` (what makes the running Mind from a plan) |

Each folder imports from those above it in the table, and `contract/` from none.

**Its memory is one tree.** A part that remembers has a `state`, one plain object it makes and
owns; the Option Mind's constructor points its own `state` at its parts' (`OptionMindState`), and
nothing else adds to the tree. [The code recipe](recipes/code.md#code) says the three kinds of
memory and what checks them.

- **Predictions** (a part of role `predictions`, `predictions/part.ts`) price an Option from its
  skill's predictor (`Predictor`, `src/skills/framework/predictor/predictor.ts`), one a skill in
  each table (the strikes', the back step's, the ways up's, `assets/skills/`), fitted from forks of
  fights (`research/skills/predictors.mjs`): each Option on offer at a banked fight's state, held
  to its exit. A predictor is found by its skill and variation and read for any body by its
  numbers (its stature and mass, and what it holds as an item's mass and reach), nearest those it
  was fitted on. Where nothing measured reads, the kind `measured` answers by a number set by hand
  (`Guesses`, `BY_HAND`), all of them in `predictions/by-hand.ts`; the kind `prior` reads no
  predictor. Every reading says where it comes
  from (`Source`, `src/skills/framework/profile/source.ts`), and so does each answer of a price
  (`Terms.from`, a line's `foe` and `end`; an offer's six in the Mind's report,
  `OfferTerms.from`). A measured row can name what it was measured from (`Origin`: its body's and
  its skill's digests, and each Mind that played its trials with what that Mind read, `Played`).
  A field is absent where the row's tool did not write it: the measured pressure and the state value
  name only Minds.
- **The chooser** (`CHOOSERS`): the tree chooser prices each Option by a Monte Carlo tree search
  over the models (`treeSearch`) and is the application's default; the valued chooser searches one
  or two deep; the ranked chooser (`RANKED_CHOOSER`) prices nothing and takes firm orders first,
  then the first Option on offer. Every drill and skill search runs `option-ranked`, on the ranked
  chooser; the Arena offers it as Dummy with the rise and rest alone, and the hub's Reflex with the run besides.
- **Its config is Options** (`OptionMindConfig`) in rank order: each strike its own kind
  (`strike-<skill>`), one Option a limb; each way up and mode of the ground an Option naming its
  technique (`options/rise.ts`); one walk, whatever its gaits, to the sites the other Options name.

**Entrants.** An `Entrant` (`src/minds/catalog/entrant.ts`) is one AI: its kinds of mind, parts and
presets, each kind scoped `<name>:`, listed in `ENTRANTS` (`src/app/entrants.ts`).

### Adding an entrant

1. A folder `src/entrants/<name>/` whose `index.ts` exports its manifest, a line in `ENTRANTS`,
   and any data it owns under `assets/entrants/<name>/`, under
   [the code recipe](recipes/code.md#simulation-and-source-boundaries)'s import rule.
2. Most entrants are presets: configs of the `option` kind over the toolkit's parts and their own.
3. A part of its own, of any role, is a module and a line of its manifest's `parts`, kind
   `<name>:<kind>`.
4. A kind of mind of its own is one `controller({ ... })`: a config type, defaults, faults and a
   maker that takes the body once (`host.take`) and returns its `state`.
5. Declare owned data in `DataOf` and provide its loader in the manifest.

## Command

A [Team](../src/minds/command/team.ts) gives its members' Minds their orders each step. A member
obeys what its person told it, if anything, and otherwise its Commander's objective. One with
neither stands. An order that is done with, or that the navigator cannot carry out, gives way
once the Commander has an objective for that member.

- A [Commander](../src/minds/command/commander.ts) reads its members' positions, health and
  progress, the foes they see (`TeamView`) and the level (`TeamLevel`), and names each member's
  `Objective`: fight some foes, go to a place, hold one or follow a teammate. It is one interface with
  equal kinds, registered in `COMMANDERS`: Level-clearer, Mob, Independent and Led by you, whose
  companions keep with the leader. A destination must never track a foe to position a fighter
  for a blow.
- [PlayerOrders](../src/minds/command/player-orders.ts) keeps what a person told each member:
  sent somewhere, set on a foe, held, turned or steered by the keys. It is no Commander and leads
  nobody. The person can name a skill, limb or aim. A hold lasts until cancelled or replaced.

Only the team turns an objective into [orders](../src/minds/orders.ts). One to fight becomes
exactly `{ foes: [ids], face: null }`: fight these and no other. Omitting `move` leaves footwork to the Mind, and a null move
would ask it to stop. The Mind chooses which of them to fight, its skills, range, facing and timing, and its navigator
finds a route. Each side of a Crypt run is a team. So is an Arena side a person leads
([ledSide](../src/game/arena/led-side.ts)), which has no Commander and whose orders go on the
bout's tape.

A drill's opponent and its subject are led by no Commander. Each is given its orders by a
**script** ([OrderScript](../src/game/arena/order-script.ts)): Drill, Stand, Sway and Beats, in
`src/evaluation/scripts/`, registered in `SCRIPTS` and named by a bout's recipe
(`DuelRecipe.scripts`).

An expedition can bypass a fight. In a battle the last enemy's defeat opens the gate.
An upright survivor must cross it to win.

The hub's `GET /tasks/rootbound` lists the sets for `POST /tasks/rootbound`. Send `by` and `set`
(one of them, or the seeds of a few starts to look into, `"1112,1147"`),
optionally a Warrior `mind` config, the `party`'s Commander config and a `tree` (a worktree on a commit of main) to play that
checkout's game with the same diagnostics. Compare the 24 `development` starts against the
previous commit. The smaller `diagnosis`, `reserved` and `additional` sets have all been read.
Keep `reserved` out of tuning and save the 20 unseen `fresh` starts for final validation.
The log records gaps over ten seconds from the start through the last kill, each fall, gate
opening and exit. A fight still active after 180 seconds is incomplete. The controls are
`single` (one active skeleton), `cover` (an obstructed stationary opponent) and `arena`
(free combat paired with target assignment). Keep controls separate from clears.
See the [comparison procedure](recipes/skill.md#rootbound-comparisons).

## One world step

`createWorld(engine)` (`src/core/world/world.ts`) makes a world with one fixed step (`PHYSICS_HZ`). A
step runs, in order: the sensing hooks (`World.sense`); the preparing hooks (`World.prepare`:
hands' and toes' shapes, each mind's mirror answer and decision); dispatch to minds apart; the step
hooks (`World.beforeStep`: carry the answer into each body's `driveMuscles` and set the motors);
one solver step and the clock; the post-physics observations
(`World.afterPhysics`); the after-step hooks (`World.afterStep`: blows, readings). A page advances
by real time (`World.advance`).

- **State.** Bouts serialize their registered state roots through `saveState`
  (`src/core/state.ts`). A world is put back by `loadWorld` (`world.ts`), which writes the order
  of a load once: the physics, the state roots (`loadState`), the senses shown again, then the
  load hooks (`World.onLoad`). Durable simulation values must be reachable from those roots;
  runtime links and derived caches are rebuilt from the restored values.
- **The command delay.** What a mind sends is applied `World.delay` steps later (`COMMAND_DELAY`,
  one step in the game), through a ring that is state, so a bout forks with commands in flight.
  A body has one ring (`CommandRing`): a slot holds all a step sends, the muscles' command, the
  assist's ask and the configuration requests, so the three keep the same step at any delay.
  Each mind reads a mirror of its body (`mirrorBody`).
- **Minds apart.** Given a place for minds (`World.minds`), minds run on other threads and a bout
  is the same step for step, but not saved or forked.
- **The world in a worker.** The Arena's, the crowd fight's and the Crypt's worlds step in a Web
  Worker each (`src/app/worker/`), built headless as Node builds them. The worker writes each
  step's frame into the page's ring of frames (`frame-ring.ts`), memory both share where the page
  is cross-origin isolated; elsewhere it posts the frame and the page writes it in. The page
  poses a puppet of each body between the two frames it shows.
  On a cross-origin isolated page, Arena fighter selection starts one nested worker per side
  and preloads the selected mind's data there. Fight and Replay use the same two workers.
  The world puts each batch of asks for a fighter's worker in a shared box and counts it on a
  shared counter, which the fighter's worker sleeps on; a batch with shared numbers or a body's
  spec comes by message instead, marked in the box so the order holds.
  Each fighter writes its motor command into a fixed shared buffer and signals readiness before
  preparing its report. The world worker can sleep until that signal. The HUD receives changed
  fields, including the phase. An open inspector fetches the detailed engagement when it changes.
  Each bout owns fresh minds, message ports and shared buffers. Leaving the Arena releases all
  three workers. Where shared memory is unavailable, the world worker runs both minds.

## Bouts, tapes and replay

A bout (`Duel`, `src/game/arena/duel.ts`) is built from a recipe (`DuelRecipe`), plain data: bodies,
minds, loadouts, seed, end rules and the rest. A bout is deterministic: a recipe plays the same to
the bit in Node and in the page (`buildBout`, `src/evaluation/bout.ts`).

- **Verdict** (`Fight`, `src/game/arena/fight.ts`, which a duel and a team bout, `TeamBout`, each
  have): a body is out by the first end rule that puts it out (`END_RULES`, the game's
  `GAME_ENDS`), and a side is beaten when every body of it is out. Both on one step is a draw; at
  the cap the side with more life wins.
- **Tape** (`Duel.tape`): every order with its step; recipe and tape are the whole bout
  (`Duel.play`). **Order sheets** (`SheetLog`) replay a bout with no mind (`replayedBody`).
- **Save** (`Duel.save`, `Duel.load`) loads into a bout of the same recipe less its minds and the
  same physical conditions (`RecordingIdentity`), on whatever build made it. A mind is the loading
  bout's own: its settings are that bout's, and its memory is the save's where it is built as the
  save's was; otherwise the mind starts fresh from the saved bodies and `load` returns the sides
  it did so for.
- **A recording keeps the build it was made on** and is played by the code that loads it
  (`requireRecordingIdentity`): its protocol, its recipe and its physical conditions are what
  refuse it.

## Evaluations

Every question of how well something does is an evaluation (`src/evaluation/`, `EVALUATIONS`), one
path for Node, its workers and a page; `scripts/evaluate.mjs` runs it.

- **A case module** (`<id>/cases.ts`, `Cases`) gives each protocol's conditions, the world of a case
  (`CaseWorld`, `WORLD_BUILDERS`) and its reader; **a description** (`<id>/index.ts`, `Evaluation`)
  the question, subjects, figures and a drill trial's `outcome`.
- **A case's key** is the digest of the question it answers: everything it plays but its code,
  and what its world's bodies load of mind data. A row (`Row`) is kept with where it came from
  (`RowOrigin`) in `.cache/evaluations/<id>/` (`rows.ts`), outside Git and outside what
  `npm run clean` deletes, and is found again by its key whatever commit it was played on. So a
  record or a predictor changed under a subject plays its cases, and a change to the code plays
  none. `--fresh` plays a named subject's cases again. `--write` keeps the run's results in
  `assets/evaluations/<id>.bin` (`results.ts`), from rows of the commit it names alone.
- **A subject's variations**: a subject name may end in one or more `+<skill>/<variation>`
  (`option+straight-punch/moving`); its bodies' characters then have those variations in place
  of their own. `+<skill>/-` leaves that skill out entirely, so a hub task can bank a control
  without a default strike. Two variations of one skill are read against each other as two subjects on the
  same cases, one the other's `--previous`.
- **Drills**: a drill's trials pass or fail, its rungs its protocols. A drill's struck target
  stands with its arms lowered, so a failed trial is the striker's. A strike against a foe
  fighting back is read on the `sparring-` protocols, from starts drawn at random; in a fight, on
  the `fights` protocols. Each has a `-twin` drawn on another stream, for research to tune on
  while it stays held out.
- **Contests**: `match` (two minds, each on each side, one digest), `tournament` (each subject
  plays the panel selected by `--against default` or repeated `--against <id>`, with Bradley-Terry
  ratings from `rating.ts`), `unseen`.
- **The table** (`src/evaluation/table/`): the drills' Option Mind (`option-ranked`) on every body
  by loadout by skill, each trial valued in the game's terms by its judge (`JUDGES`), a fall at a fixed
  price (`FALL_PRICE`), a cell compared with its baseline paired by condition
  ([the table](reference/the-table.md)).
- **Falls** (`fall.ts`): one body felled on one bed (`buildFall`); each way up is read on the
  [way-up drill](reference/rising.md#the-way-up-drill), a mind's whole rise on the [owner's
  target](reference/rising.md#the-owners-target).

## Rules and wounds

The rules (`src/combat/`) are one rulebook for the Arena and the Crypt (`Rulebook`), free of
any page.

- **Down** is the spec's rule (`DownSpec`, `src/control/ground.ts`): a human is down when a
  segment but its `bearers` is near its lowest point; a quadruped when it tips or sinks.
- **A blow has no striker** (`watchBlows`, `blows.ts`): two segments of two sides the solver pushes
  apart while closing have met (`watchTouches`), its energy half the reduced effective mass
  (`contactMass`) times the closing speed squared (`impactEnergy`). The surfaces share it as springs
  in series (`energyShares`); two rigid items meeting clash. Stiffness tables and the fist's
  threshold: [wounds](reference/wounds.md).
- **Damage**: a side's share times its mechanism's worth over `Rulebook.unit` (`sideDamage`). A
  held point breaches `Rulebook.layers` and goes in against `resistance` as deep as its energy
  drives it (`pointWound`). A bite wounds by the impulse it brings beyond a threshold load
  (`pointLoadDamage`).
- **Life** (`pool.ts`): one bar a body and one a limb. An empty limb bar cripples it
  (`crippleLimb`); an edge strong enough severs (`cutOff`). A body is out when slain, beheaded or
  maimed.
- **Levels** (`levelsOf`, `src/game/levels.ts`): a body with nothing to do and nobody near is `held`; any
  other is `full` in the fight and `limp` out of it.

## The screens

`src/app/browser/` is Vite's browser root. Its `index.html` holds the app shell; `app.ts` mounts each
screen's HTML from beside its UI code, selected by `?play=` (`src/game/route.ts`). The Character
Lab has its own `index.html`.

| Screen | Where | What it is |
|---|---|---|
| Arena | `src/game/arena/` | two bodies under a `Duel`, to a verdict; a person may lead a side |
| Crowd fight | `src/app/browser/arena/crowd.ts` | two teams (`crowdFight`, `TeamBout`) |
| Crypt | `src/game/dungeon/` | an expedition or a single battle (`DungeonRun`), each side a team under a Commander |
| Lab | `src/game/lab/` | one body in a scenario (`scenarios.ts`) |
| Ratings | `src/app/browser/ratings/` | each evaluation's results; a drill's trials open in the Arena as a reel |

- **Links are recipes.** An Arena address is its bout's recipe (`recipeOf`); a reel (`#reel=`)
  plays a result's trials again from their subject and conditions.
- **The arena's solids are colliders** (`arenaSolids`), the same on the page and the stand; the
  visible room is checked against them (`validateRoomPlacements`).
- **Drawing** (`src/app/browser/render/`): a skin reads only segment poses; art comes through the
  asset pipeline ([assets](art/assets.md)).
- **Input, view and sound** are shared by the screens: `src/app/browser/ui/player-controls.ts`
  (orders: the left button or a lone finger), `ui/camera-controls.ts` (orbit and zoom: the middle
  or right button and the wheel, or two fingers), `ui/view-controls.ts` and `src/app/browser/audio/`.
