# How Auto-RPG is built

A fighter is a body of rigid segments and joints driven by muscles; a mind writes the muscles'
command, a blow is whatever one body carries into another, and it wounds by the energy it brings.
Rapier simulates; Babylon.js draws what the physics did.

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
| Minds | `src/minds/`, `catalog/`, `seat/`, `option/`, `package/`, `command/` | Mind execution, catalogs, decision frameworks, reusable Options and AIs from files |
| Game | `src/game/` | gameplay and world builders receiving an immutable context |
| Evaluation | `src/evaluation/` | cases and readings of the game's worlds |
| Entrants | `src/entrants/<name>/` | a public manifest and private fighter assembly, components, presets and data |
| Application | `src/app/` | the concrete catalogs, registrations, composition and runtime adapters |

Every module outside `node/` or `browser/` is runtime-neutral, including what it imports. Gameplay and
evaluations receive the `GameContext` (`src/game/context.ts`) as an argument. What a config can name is
registered in `src/app/registration/`.

Shared libraries never import entrants; application composition imports their public manifests.
A skill's variation (`src/skills/<area>/<skill>/<variation>/`) imports its own folder, the areas' shared
code and code outside the areas, never another variation or skill.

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

- **A body is one entry** of `assets/characters/characters.json` (`bodies`), and each layer reads its own part: the core its
  anatomy, hit points, steadiness and own character (`BODY_MODELS`, `modelSpec`, `src/core/bodies/models.ts`); the game what it
  holds, how it looks and what the Crypt asks of it; the app the Mind it plays. To add one on an anatomy there is (`ANATOMIES`:
  the humans of `src/core/bodies/human/spec.ts`, the quadrupeds of `src/core/bodies/quadruped/spec.ts`), write its entry and its
  character: the Arena then offers it, and the Crypt too where `crypt.hero` says so. A name in it that is no anatomy, item, art,
  skill or Mind is refused as the file loads. It has the skills measured for it and no others: what was trained on another body
  is not lent to it, so its strikes wait on its own training. A new anatomy is its own shapes and joints, and its row in
  `ANATOMIES`; new art its row in `ARTS` (`src/app/browser/render/dress.ts`); a new garment its meshes and its entry in `garments`
  ([clothes](art/characters.md#clothes)).
- **A character** (`CharacterConfig`, `resolveCharacter`) is a body plus its skills: a list of each variation of a skill it has,
  `skill/variation`, several of one skill if it likes, each a skill of its own to its mind. It can have attributes, items,
  a Mind, an art (`artOf`) and clothing (`wornBy`) of its own, each its body's where it says nothing, and one marked `foe` is offered as no hero of
  the Crypt. The characters are in the same file (`characters`); each body has its own. To add one: its entry there.
- **An item is one definition** (`ItemSpec`): its shapes and mass, in a frame y along the grip or blade, x across, z out, and its
  `type` (`ItemType`: a club, a sword, a shield), stated and never worked out from its shape. `armedWith` and `withLoadout` arm a body.
  To add one: a file in `src/core/bodies/items/` and its row in `ITEMS` (`carried.ts`), which the loadouts, the pickers and the labs
  are read from. A strike asks for a type, so a mace is a club to it; it needs a record of its own with each body that swings it, and
  until it has one the body holds it and does not strike with it.
- **Every number in a spec is a `Quantity`** (`src/core/quantity.ts`): a value, a unit and its
  origin, a leaf `sourced` from an entry of `SOURCES` (`src/core/sources.ts`), anything else
  `derive`d by a named rule.
- **Build** (`buildBody`, `src/core/bodies/build/build-body.ts`) makes an engine body a segment
  and a joint a spec joint, a held item's mass folded into its segment, the body in the pose its
  joints demand.
- **Muscles** (`driveMuscles`, `src/core/bodies/muscle/driver.ts`) turn each freedom's activation
  and speed into a motor target and torque ceilings: activation times the peak torque that way
  times the joint's strength times Hill's force-velocity factor.
- **A body runs at a level** (`BodyLevel`): `full` (mind stepped, motors driven), `limp` (motors
  released, no mind), `fixed` (released, every segment fixed). The level is the rules'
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
  that imports one. A new engine is read by `CORE_ENGINE=<name> node scripts/fingerprint.mjs`; how
  Rapier was chosen: [the bake-off's report](../research/physics-bakeoff/REPORT.md).
- `rapier.ts` implements it ([vendored](../vendor/rapier/README.md)), its solver conditioning named
  `SOLVER`; `rapier-save.ts` holds a save's layout and what a load checks.

## Motor control

Motor control (`src/control/`) turns a `BodyCommand` (a posture, effector goals, timed pushes,
driven points, a balance goal) into muscle commands.

- **The command layers** (`CommandLayers`, `src/minds/motor-layers.ts`) are what a mind builds on its own
  body, read each step through a `BodyView` (`src/control/body.ts`): the motor, the reader of the view and
  the queue of decisions waiting the command's delay. They are independent of skills and of whatever
  decides. The order of their calls in a step is written once, in `CommandingMind`.
- **The motor** is a part of role `motor` (`MOTORS`); the game's is the whole-body solve (`motor.ts`,
  `solve.ts`): the bearing solve and the servo in one weighted least-squares problem. The angles that put a
  hand or a foot at a place are the reach solver's (`reach.ts`). Its solvers are written in Rust (`native/lib.rs`,
  `solvers.ts`): the reach, the least squares and the ground's wrench shared among the feet (`contact-wrench.ts`). Built with
  them is what a stroke goes through of a body (`native/sweep.rs`, `src/skills/perception/sweep.ts`), asked of many swings at once. A
  body on paws has the paw support (`src/control/quadruped/paw-motor.ts`). A motor is given a step's whole
  command at once (`MotorCommand`) and says which goals it carries (`carries`); whoever gives the command refuses a goal it
  does not. Each says once a step who drives each freedom (`FreedomDrives`, `drives.ts`).
- **Effector goals** (`EffectorGoal`, `effector-tracker.ts`): named points of an effector follow
  minimum-jerk paths to places in the root's frame, a point's (`PointGoal`) or a line's (`LineGoal`);
  a goal of the path under way (`path`, the same points and time) goes on along it.
- **Balance** is a part of role `balance` (`BALANCES`): the centre of mass kept inside the support by forces
  the ground can give, steps placed from the capture point. Its engine (`src/control/balance/`) is four
  pieces, each handed only the records it reads: sense, step, swing and carry. It is a skill a character
  holds in a variation, stepping by its step settings (`StepTuning`) or a walk's.
- **Each way of travelling is a gait**, named by the legs' part that walks it (`GaitPart.gaits`), and a body
  walks by those its character has (`stockGaits`, `src/skills/locomotion/move/gaits.ts`). An Option Mind has
  one walk Option, which prices each way by every enabled gait and goes by the one its rule picks
  (`WalkConfig.picks`, `GAIT_RULES`): the quickest there, or the one worth most with what is on offer
  where it arrives.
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
- **Skills live in an area** of `src/skills/` (`guard/`, `locomotion/`, `strikes/`, `recovery/`), a folder a
  skill: its part names its variations, and what skills share is in the area's `shared/`.
- **Tuned per body**: a skill that reads a record has its settings as its body's record (`SkillRecord`),
  read as mind data by model from `assets/skills/`, and by the item held and the hand it is in,
  front or back, where a strike is thrown with one.
  A body with no record does not use the skill, and says what it is not tuned for.
- **Neither side is special; front and back are.** A fighter has a front foot (`frontOf`): the one he chose, else a shield goes in front and
  a lone weapon behind. One with the right foot ahead is the mirror image of the one everything was measured on, and what is stored is
  written and read for him with the sides swapped (`asMeasured`). What one hand does is stored for the right, and the left does its mirror
  (`handed`, `src/skills/strikes/shared/hands.ts`). A walk's limits are read for what each hand holds, the left's mirrored, and the slower
  of the two holds. What an item is in one hand it is mirrored in the other, a shield's face before the knuckles of either. A way up has no front
  foot: it is measured lying on either side. A stop is measured with empty hands alone; a body holding anything reads the unmeasured one.
- **An item is read as the nearest of its type** (`heldApart`): what was measured with a sword in the front hand is read for any sword held there,
  by its mass and its reach, and says from how far. A sword is never read as a club, nor a weapon as an empty hand. A strike's own training is
  kept by the item's name, and is read for no other.
- **Locomotion** (`Locomotion`): legs take one goal (`LegsGoal`) and say what they left undone (`LegsUnmet`).
  `move` goes by the gait its goal names, else by its config's `otherwise`. A new way of walking is a
  record of a walk's settings, not new code. A skill shapes the legs only through the goal's physical
  fields, never by naming another skill. The legs publish their state (`LegsState`, `BodyView.legs`) for
  any skill to read; balance's own reading (`BodyView.balance`) is read only by balance, its walk and the
  measuring tools.
- **Learned decisions** (`Learner`, `src/core/math/learning/learner.ts`): a learned controller
  calls `act` before its step's commands and `ask` after them. An answer acts from the control
  step after its request until the next answer, so native play and training step alike; every
  training environment steps through `research/learner-adapter.mjs`.
- **Strikes** (`src/skills/strikes/`): a punch or a thrust drives the arm at a contact pose on a timed schedule
  (`TimedPush`), steered by its body's network where its record has one; a club is
  swung on an arc (`shared/swing.ts`); the low kick forecasts a foot swing (`low-kick/leg-swing.ts`). What every strike
  repeats, from its request to its end, is one executor (`shared/strike-executor.ts`), and each supplies its movement.
- **A strike is one definition** (`strike`, `shared/strike.ts`): its part, its records, and each way it is thrown: with
  which limbs, where it is aimed, and the cell and the drill opponent it has. To add one: a folder with its definition, its
  records in `assets/skills/strikes/`, and its line in the list (`STRIKES`, `src/skills/strikes/index.ts`), which the
  executors, the data, the Mind's Options, the drills and the table's cells are read from.
- **Stand up** (`src/skills/recovery/`): a body down rises by techniques (`TECHNIQUES`): the ways
  up, each with the postures it begins from and reaches (its `edges`), and the modes of the ground
  (brace, flatten). A posture (`Position`) names what bears the body, read each step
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

**An AI from a file** (`src/minds/package/`) is a Mind like any other, `{ kind: "package", file, settings }`, whose data is a script that
plays the body. `file` is the first 16 digits of the SHA-256 of its text, so a name is one AI for good.

- **The format** (`format.ts`) is the calls the game makes of it: whether it can play a body, what a player may set, and then a fighter that
  is given the numbers a body's mirror is read from and writes the muscles' command. The game never learns its skills: what it says of
  itself is text to show, or what a Commander reads of any fighter.
- **Its file is there before its config is judged**, since only the file can say whether a body suits it: a page, a worker, a lane and the
  hub each load what a fight names first (`loadPackages`, `src/app/package/named.ts`).
- **`node scripts/pack-ai.mjs --character warrior`** makes today's AI into one, its code and its data as they are (`src/app/package/program.ts`).
  Those everyone is offered are in `assets/ai/`, listed in `src/app/package/kept.ts`; one a person adds is kept in their browser.
- **What a player may set** is listed by the AI (`PackageSetting`) and drawn by the names it gives. Only what differs from its start is kept.
- **It may do whatever a page's code may**, so a person is asked before one they add is first run.
- **Its fight is neither saved nor forked**, and what reads a Mind's decisions reads none of it.

**Option Mind** (`src/minds/option/`) is the game's decision framework, for the humanoids and
the bodies on paws alike. It is two classes and five ideas.

**Two classes.** `CommandingMind` (`src/minds/commanding-mind.ts`) is a Mind that runs its body through the
command layers: it queues what it decides, and when a decision comes due, after the command's delay
(`World.delay`), has the motor carry it out. `OptionMind` (`option-mind.ts`) is one subclass: each decision
it reads its situation, chooses among its Options by what they are predicted to bring, and asks its
skills to carry out what the chosen Options ask. `ScriptedMind` (`src/minds/scripted-mind.ts`) is the
other, its deciding a driver registered from outside.

**Five ideas**, the first four interfaces in `contract/`, which imports nothing from the rest of
the folder, and the fifth the skills' own:

| Idea | Interface | Says |
| --- | --- | --- |
| What I know | `Situation` (`situation.ts`) | the body's knowledge at one moment, real or imagined |
| What I can do | `Option` (`option.ts`) | a skill applied to one of its `targets`, each asked by its index (`entry`, `name`, `model`, `begin`): whether it can be played there (`Readiness`), the resources it claims, what it is predicted to bring (its model, `Terms`: duration, what it deals and takes, the ways it ends), and what it asks of the skills each step |
| What I cannot see from my own Options | `ExchangePredictor`, `ValuePredictor` (`predictors.ts`) | what the foe and the body do to each other; what a state is worth where a line stops |
| How I pick | `Chooser` (`chooser.ts`) | picks Options, reading the future only through the two rows above |
| How I act | `Skills` (`src/skills/framework/skills.ts`) | turns what the chosen Options ask into a body command |

**Six folders** beside `option-mind.ts` and `index.ts`, each importing only from those above it here:

| Folder | Holds |
| --- | --- |
| `contract/` | the interfaces above and the roles a Mind's parts have (`parts.ts`) |
| `situation/` | what reads the body's situation each decision, and the state an Option is imagined to leave |
| `predictions/` | what prices an Option, the foe and a state, and the numbers set by hand (`by-hand.ts`) |
| `options/` | each kind of Option (`kinds.ts`, `strike-kinds.ts`) and what Options share |
| `choosers/` | the chooser parts (`parts.ts`), the searches, the leaves, the objectives |
| `assembly/` | what makes a Mind from a config (`controller.ts`, `plan.ts`, `build.ts`) |

**Its memory is one tree.** A part that remembers has a `state`, one plain object it makes and
owns; the Option Mind's constructor points its own `state` at its parts' (`OptionMindState`), and
nothing else adds to the tree. [The code recipe](recipes/code.md#state-and-saves) says the three kinds of
memory and what checks them.

- **Predictions** (a part of role `predictions`, `predictions/part.ts`) price an Option from its skill's
  predictor (`Predictor`, `src/skills/framework/predictor/predictor.ts`), fitted from forks of fights:
  each Option on offer at a banked fight's state, held to its exit. A predictor is found by its skill and
  variation and read for any body by its numbers. Where nothing measured reads, a number set by hand
  answers (`BY_HAND`). Every reading says where it comes from (`Source`).
- **The chooser** (`CHOOSERS`): the tree chooser, the application's default, prices each Option by a Monte
  Carlo tree search over the models (`treeSearch`); the valued chooser searches one or two deep; the ranked
  chooser prices nothing and takes firm orders first, then the first Option on offer. Every drill and
  skill search runs `option-ranked`, on the ranked chooser.
- **Its config is Options** (`OptionMindConfig`) in rank order: each strike its own kind
  (`strike-<throw>`, `STRIKE_OPTIONS`), one Option a limb; each way up and mode of the ground an Option naming its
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
  equal kinds, registered in `COMMANDERS`: Level-clearer, Mob, Watch, Independent and Led by you, whose
  leader keeps near where its person left it and whose companions keep with the leader. A Watch's members
  notice only what is ahead of them or close by, and tell their group (`MemberPost.group`). A destination must never track a foe to position a fighter
  for a blow.
- [PlayerOrders](../src/minds/command/player-orders.ts) keeps what a person told each member:
  sent somewhere, set on a foe, held, turned or steered by the keys. It is no Commander and leads
  nobody. The person can name a skill, limb or aim. A hold lasts until cancelled or replaced.
- A person's live input is a [PlayerLead](../src/minds/command/senses.ts): the keys, the point aimed at, and
  whether the side goes on by itself where they tell it nothing (`auto`). A team a person may lead is given two
  Commanders (`TeamLeaders`), and `auto` picks between them each step. The aim is laid over whatever orders the
  member has, so each [control mode](../src/app/browser/ui/control-mode.ts) is only who walks and who aims.

Only the team turns an objective into [orders](../src/minds/orders.ts). One to fight becomes
exactly `{ foes: [ids], face: null }`: fight these and no other. Omitting `move` leaves footwork to the Mind, and a null move
would ask it to stop. The Mind chooses which of them to fight, its skills, range, facing and timing, and its navigator
finds a route. Each side of a Crypt run is a team. So is an Arena side a person leads
([ledSide](../src/game/arena/led-side.ts)), whose Commander is Independent in Auto and Led by you
otherwise, and whose orders go on the bout's tape.

A drill's opponent and its subject are led by no Commander. Each is given its orders by a
**script** ([OrderScript](../src/game/arena/order-script.ts)): Drill, Stand, Sway and Beats, in
`src/evaluation/scripts/`, registered in `SCRIPTS` and named by a bout's recipe
(`DuelRecipe.scripts`).

An expedition can bypass a fight. In a battle the last enemy's defeat opens the gate; where its `leave` says "any time", it opens
before that to a member a person sends or steers to it.
An upright survivor must cross it to win.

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
- **The world in a worker.** The Arena's, the crowd fight's and the Crypt's worlds step in a Web Worker each
  (`src/app/worker/`), built headless as Node builds them. The worker writes each step's frame into the
  page's ring of frames (`frame-ring.ts`), and the page poses a puppet of each body between the two frames it
  shows. Where the page is cross-origin isolated, an Arena fighter's mind runs in a worker of its own,
  kept between bouts and released on leaving; elsewhere the world's worker runs both minds.

## Bouts, tapes and replay

A bout (`Duel`, `src/game/arena/duel.ts`) is built from a recipe (`DuelRecipe`), plain data: bodies,
minds, loadouts, seed, end rules and the rest. A bout is deterministic: a recipe plays the same to
the bit in Node and in the page (`buildBout`, `src/evaluation/bout.ts`).

- **Verdict** (`Fight`, `src/game/arena/fight.ts`, which a duel and a team bout, `TeamBout`, each
  have): a body is out by the first end rule that puts it out (`END_RULES`, the game's
  `GAME_ENDS`), and a side is beaten when every body of it is out. Both on one step is a draw; at
  the cap the side with more life wins.
- **Aftermath** (`aftermathLeft`, `src/game/aftermath.ts`): a page plays a bout, a team bout or a Crypt run on for a few
  seconds once it is decided, under the menu that says how it ended (`GameHud.showEnd`), and then holds it.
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
  (`crippleLimb`); an edge strong enough severs (`cutOff`), by its damage or by how deep it goes
  (`Rulebook.cuts`). A body is out when slain, beheaded or maimed.
- **Levels** (`levelsOf`, `src/game/levels.ts`): a body with nothing to do and nobody near is `fixed`; any
  other is `full` in the fight and `limp` out of it. Where the level says so (`DungeonMap.passable`, a choice at the start
  panel) the living go through the dead once their fall has ended, and the page fades those (`FadedBodies`).

### A lived-in level

The Robbed Crypt (`src/game/dungeon/robbed/`) is one building of 250 to 400 m² cut into areas that open on each other, by one
of three layouts (`cut`, `dug`, `blocks`). A level that breaks a rule of its own is refused and drawn again.

- **Who waits where, and what he does there**, is the map's (`DungeonMap.posts`, `postsIn`): at the fire, on watch, talking, on his
  rounds, asleep, or dead among the tombs. A foe is held at his post until something calls him.
- **What he notices** is his Commander's (`WATCH`, `src/minds/command/watch.ts`): what is ahead of him or close by, along a clear
  line. He tells his group, and shouts to others. At most `MOST_CALLED` are called at once, so few fight whatever the level holds.
- **What there is to win** is `DungeonMap.yields`, each held by the groups about it. It is counted once, when he has left (`haulOf`).
- **The gate opens** to all when every foe is dead, and before that to one a person sends or steers past it (`DungeonBattle.leave`).

## The screens

`src/app/browser/` is Vite's browser root. Its `index.html` holds the app shell; `app.ts` mounts each
screen's HTML from beside its UI code, selected by `?play=` (`src/game/route.ts`). The Character
Lab has its own `index.html`.

The Arena, the crowd fight and the Crypt play under one HUD, `src/app/browser/ui/game-hud.ts`: the bar
(pause, clock, settings, step rate), the menu under it for the pause and the end (`GameMenu`), and a column at
each side, where a body shows as its damage figure until a click opens its details (`HudColumn`). A
change to it is a change to every one of them; a screen fills it and adds only what is its own.

What comes before a game is shared likewise (`src/app/browser/ui/`): the setup's layout (`setup.css`), the buttons in a
screen's top corners (`corners.css`: the way back at the left, the help and the sound at the right) and the help (`help.ts`).

| Screen | Where | What it is |
|---|---|---|
| Arena | `src/game/arena/` | two bodies under a `Duel`, to a verdict; a person may lead a side |
| Crowd fight | `src/app/browser/arena/crowd.ts` | two teams (`crowdFight`, `TeamBout`) |
| Crypt | `src/game/dungeon/` | an expedition or a single battle (`DungeonRun`), each side a team under a Commander; a level that somebody lives in, as [below](#a-lived-in-level) |
| Lab | `src/game/lab/` | one body in a scenario (`scenarios.ts`) |
| Ratings | `src/app/browser/ratings/` | each evaluation's results; a drill's trials open in the Arena as a reel |

- **A fighter** (`Fighter`, `src/game/fighter.ts`) is who fights, wherever the fight is: a character, and what this fight
  changes of it, which is attributes over its own, skills in place of its own, what each hand holds and its Mind. How it looks is
  kept beside it, as looks change no fight. `admitFighter` makes its body, armed, or says why it cannot fight. A Crypt run
  (`RunFighters`) and a team bout (`TeamRecipe`) take lists of them, so two enemies on one body can differ. A bout's recipe
  keeps a shape of its own, by which every fight played is found: `duelFighters` reads its two, `duelOf` writes it. To field
  one: name a character (`plainFighter`) and change what the fight changes. Nothing is added for it anywhere.
- **An address says a fighter one way** (`src/game/fighter-link.ts`), under the name of its place there: `left.` and `right.` in
  the Arena, `hero.` in the Crypt. So one set up in the Arena is the same fighter in the Crypt once its `left.` is written
  `hero.`. The Crypt's setup makes the hero alone: who waits in a level is the level's (`defaultFighters`).
- **A fighter is drawn one way** (`DrawnFighter`, `src/app/browser/render/drawn-fighter.ts`): its skin, its plain shapes, what it
  holds, its shade and its life bar.
- **Links are recipes.** An Arena address is its bout's recipe (`recipeOf`); a reel (`#reel=`)
  plays a result's trials again from their subject and conditions.
- **The arena's solids are colliders** (`arenaSolids`), the same on the page and the stand; the
  visible room is checked against them (`validateSolidVisuals`). The Arena and the crowd fight
  stand in that one room: its walls carry their firelight baked in, its floor and the fighters are
  lit by the fires as the page runs ([the forge kit](../assets/forge/README.md)).
- **What hides a fighter is seen through one way** (`SeeThrough`, `src/app/browser/render/see-through.ts`), in the Arena, the
  crowd fight and the Crypt, in both views: a scene attaches it to the materials of what stands there, and shows it the camera
  and the fighters each frame. The line round a body is `Outlines`'.
- **Drawing** (`src/app/browser/render/`): a skin reads only segment poses; art comes through the
  asset pipeline ([assets](art/assets.md)).
- **Input, view and sound** are shared by the screens: `src/app/browser/ui/player-controls.ts`
  (orders: the left button or a lone finger), `ui/camera-controls.ts` (orbit and zoom: the middle
  or right button and the wheel, or two fingers), `ui/view-controls.ts` and `src/app/browser/audio/`.
- **A fight's sounds** are recordings ([their sources](art/sounds.md)): a touch says what met, how hard and how heavy
  (`src/game/audio/`), and `GameAudio` plays each layer of it, never the same one twice running.
- **Music** (`src/app/browser/audio/music.ts`) is one player the shell holds across screens. A screen sets its mood,
  calm or a fight; the Dungeon's is a fight while the party sees a standing enemy ([the pieces](art/music.md)).
- **The volumes** (`src/app/browser/audio/volumes.ts`) are one saved set for every screen. Each screen that can be heard shows
  the same `soundMenu` (`ui/sound-menu.ts`): in its bar, or where its markup keeps a place (`data-sound`).
