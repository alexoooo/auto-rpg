# Changing code

The rules a change to code keeps. [The architecture](../architecture.md) says what each layer is and where
it lives, [the traps](../traps.md) what has bitten in Rapier, Babylon, a browser and Windows, and
[the test rules](../../tests/README.md) what a test may be.

## Simulation and source boundaries

- **[The layers](../architecture.md#the-layers)' boundaries are a gate** (`scripts/source-boundary.mjs`):
  which layer imports which, runtime-neutral code outside `node/` and `browser/`, exact arithmetic
  (`EXACT_MATH`), engine access, and what a Mind may read and do.
- **A Mind is an entrant** ([adding one](../architecture.md#adding-an-entrant)); it imports published
  library APIs and itself, never another entrant.
- **Simulation code uses the core's vectors**, drawing code Babylon's. A module that does both is split.
- **A spec's number is a `Quantity`** read from a `SOURCES` entry (`src/core/sources.ts`) or derived by a
  named rule that writes no factor.
- **A table a program writes is a packed file** (`.bin`, `scripts/data-file.mjs`); JSON is for what a person
  edits. A stored file has one shape: when it changes, the file is rewritten in the same commit.
- **Tuning is immutable**: an experiment passes an override in; nothing mutates a global.
- **`scene.render()` never advances the world**: [one world step](../architecture.md#one-world-step) owns
  physics, the clock and its hooks.
- **Rapier is vendored** (`vendor/rapier`), its wasm loaded once a realm through `rapierModule`: two `init`s
  make two instances whose worlds cross. Everything runs the game's `DEFAULT_ENGINE`.
- **Motor control's solvers, and what a stroke goes through of a body, are Rust** (`src/control/native/lib.rs`), their
  WebAssembly kept built beside them: a change of the Rust is built with `npm run native`, and both are committed. Nothing
  else needs Rust.
- **A body's level** comes from where the bodies are, never from the machine.
- **Neither solver conditioning (`SOLVER`) nor an assist (`Assist`) is anatomy**: both are named so and kept
  out of the body's numbers. A skill is read unassisted.
- **A muscle's strength and speed come from a source where one pins them**, else are tuned for a named
  result, never raised for feel.
- **Cosmetics never carry authority**: the visible room is not the collision arena
  (`validateSolidVisuals`).
- **A controller cannot require the state it exists to bring about.**

## Code

- **Simple and general.** Every body and every Option goes through the same code: no seam, hardening or
  declaration for a consumer that does not exist, and nothing kept for backwards compatibility. A smell
  met along the way is fixed in the work, as a rule applied everywhere rather than a shim.
- **What a function makes is one named thing**: a class, or a plain record with a declared interface. Not
  a literal of closures that forward to a class, nor a type spelt `ReturnType<typeof …>`.
- **An object is not widened** by `Object.assign`, a spread with getters or a cast, and a kind is not
  learnt by looking for a member (`"view" in body`). What one kind has and another has not is a required
  field that is null where it has none.
- **Where calls are only right in one order, the order is written once**, in one caller.
- **A closure over more than a screen of locals is a class or several functions**, each named for its job.
- **Source is plain**: one statement a line, one name a declaration, a line at most 140 characters
  (`scripts/plain-source.mjs`).
- **A name says what the thing is**, and one word has one meaning in a layer. In locomotion: **balance** the
  engine, its pieces **sense**, **step**, **swing** and **carry**; **stance** and **swing** the two phases
  of a step; **feet** the ends a body stands on; **gait** a way of travelling Move switches to;
  **carriage** how the body stands while it walks; **record** the settings of one of a walk's variations.
- **What is built in steps that can fail is built in a scope** (`scoped`, `scopedAsync`,
  `src/core/construction.ts`).
- **Switch on a union with a `never` default.**
- **An expected refusal is a returned value.** A throw is a defect; a catch only at a reporting
  boundary, keeping the error's message.
- **A module that owns a rule exports its predicate.** A published field needs a reader; an export needs
  an importer.
- **Comments say what the code is**, and why where not obvious, the first sentence short. In `src/` they
  carry no date, commit hash, plan citation or "the owner" (`tests/documents.test.mjs`).
- **Every page is in `vite.config.ts`'s `rollupOptions.input`**; one missing works in dev and is absent
  from `dist`.
- **`research/`, `scripts/` and `tests/` are `.mjs` the type check does not read**, and some read saved state
  by path (`state.mind.layers.motor…`). A rename or a reshape greps all three.

### What a change does not add

- **A fix adds no flag, cast, optional parameter or second copy.** A field every maker gives is required;
  what two modules need is one export of the module that owns it.
- **An experiment is a kind behind its contract**, selected by a config; never a flag in the code every kind
  shares.
- **A list beside a registry is the registry**: what the registered parts offer is read from them, never
  written again by hand.
- **A script or flag made for one reading goes when the reading is done.**
- **A new need is not a new trailing parameter.** Past three positionals, or at the first boolean mode, a
  function takes named fields. Only a kernel on the step's dear path keeps its scalars, and says why.
- **Text on a screen that explains or repeats what the screen shows**: no caption or hint that says a control's
  name again or how a thing works. A screen holds names, readings, errors and keys. What a short name or a
  picture leaves out is the control's `title`, seen under the pointer.

## State and saves

- **What changes step to step is plain data in one `state` object** per module (`src/core/state.ts`), so a
  bout forks by copying its state. A class or a closure holds three kinds of memory:
  - **parts**: `readonly` fields, made once and never replaced;
  - **memory**: `state`, which a parent points at and never copies. A load writes back into the objects a
    state holds, but puts a new object in a slot that was null, frozen, of another length or shared, and
    such a slot is reached through `state` each time;
  - **caches**: a field or a module's map whose comment says what it is keyed by and why that never
    changes, so dropping one changes no result.
- **`node scripts/fingerprint.mjs --relay 127` checks that** for what a Mind, a skill or a crypt remembers: each arena
  fight and each crypt is played again from its save every 127 steps by a fresh one, which must end each leg on straight
  play's save. It does not drop a module's map.
- **A "reshaped" case is a change to what a save holds**, and every kept bank of saves refuses it: a change
  that moves nothing keeps the old shape for every body it does not change. One that must reshape it
  costs the hub an hour or more to bank again.
- **An AI's file is played for good**, so what it is given keeps its shape (`src/minds/package/format.ts`). Where a number of the mirror moves,
  or a key a file is given goes, `FORMAT` goes up, and the same commit writes what turns the new into the old for the files of `assets/ai/`.
  This is the one thing kept for an older version. A key more changes nothing. The fingerprint's `mirror man, kept packages` shows it:
  a change that moves that line and no other has broken the format.
- **A `DuelRecipe`, a skill's record and a row's kept numbers keep their shape**: they are what a played row
  or a save is found by ([evaluations](../architecture.md#evaluations)).

## Speed

- **The step's dear functions work in arrays made once**. A speed rewrite does the same operations in the same order, moves no
  fingerprint, and reads its time before and after ([step cost](../reference/step-cost.md)).
- **The fingerprint plays a sample**, a few minutes in all. `--full` plays every loadout, 25 ranges and every
  table reading, over half an hour: for a change to arithmetic every bout runs. `--trials <n>` plays that
  many of each table reading's trials, for a change to how a trial is judged.

## Numbers that price a fight

- **One set by hand is a registry entry** (`handSet`, `src/core/hand-set.ts`) where the code reads it: its
  name, its sort and a sentence that says what it is. A scan fails one written any other way
  (`scripts/hand-set.mjs`, whose header lists what it cannot see).
- **A reading and a price say where they come from** (`Source`,
  `src/skills/framework/profile/source.ts`): measured, by hand, given, or not priced.
- **The inventory lists them** as a bout begins (`node scripts/inventory.mjs`). Its failing rows are held to
  `scripts/inventory-known.json`: a mended row leaves the list, and one joins it only with the change that
  says why.
