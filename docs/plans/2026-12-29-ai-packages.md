# Fighter AIs as files of their own

**Planned 2026-12-29. Steps 1 to 4 are built, 2026-12-31; steps 5 to 8 are not.** The owner: "what if i wanted to save the current AI into some kind of WASM or other file, and then be able to fight it vs something from
a different version of the game, or to compare 2 AIs developed by different people." Of what the game knows of it: "wouldn't the plug-in AI be a black box?"
Of its settings: "if it has a bunch of skills that it knows about and the player might select between them, or if there are some parameters like aggression."

Two kinds of file, one way in:

| | Made of | For |
| --- | --- | --- |
| JavaScript | today's AI, bundled as it is | the owner's own versions, and people they trust: it may do whatever a page's code may |
| WASM | any language that compiles to it | anyone's: it is handed numbers and can reach nothing else |

Steps 1 to 6 are the first kind, and are worth having alone. Step 7 is the second. Nothing in the game is rewritten in another language.

## What is true today

- **An AI already runs on numbers alone.** The world writes a body's numbers, the Mind reads them from a mirror of its body and writes its muscles' command
  back (`MirrorChannel`, `src/minds/seat/mirror-channel.ts`). In the Arena each Mind has a worker of its own; in Node it runs beside the world, on the same mirror.
- **The seat it is made in already has the few calls a file needs** (`SeatAsk`, `src/minds/seat/apart.ts`): make, step, go idle, go.
- **A Mind is found by its config's `kind`** (`Controller`), and the config travels in links, bouts and the hub's record as plain data. A page loads the data it needs by key before a fight (`treeData`, `loadData`); in Node every lane loads one fixed list as it starts (`tests/harness/preload-data.mjs`).
- **It bundles into one file.** Tried on 2026-12-31: `seatHost`, the whole catalog and all its trained data, through Vite, as one script; 1.5 MB, .54 compressed, nothing left outside,
  read as text and ready in Node in .1 s from a folder outside the repository. No fight was played with it: that is step 3.
- **A body's description is plain data**: the Warrior's is 148 kB as text, 24 kB compressed, once what says where each number came from (`provenance`) is left out. Only the making of a body and the shape of a save read that.
- **What the game knows of an AI's skills**: a character's list of them, the Skills panel and the Mind editor, orders that name one, the names shown in a fight, and the hub's readings of strikes. Damage knows nothing of them: it comes from what hits what, and how hard.

## The one idea

**A package is a Mind like any other**, `{ kind: "package", file, settings }`, whose data is the file itself.

So links, both screens, replays, workers, Node and the hub carry one as they carry any Mind. One thing is new to all of them: **the file has to be there before the config is judged**, since only the file can say whether a body suits it (step 1).
A package runs wherever a Mind runs. `file` is the first 16 digits of the SHA-256 of the file's bytes, so a name means one AI for good.

**Today's Minds do not go through it.** They stay as they are, and a package of one has to fight exactly as it does: that is the proof that nothing was left out.

## What goes in and out

New, `src/minds/package/format.ts`: types and one number, `FORMAT`. Everything is plain data or arrays of numbers.

| Call | Given | Answers |
| --- | --- | --- |
| `about`, the file's first line | | the format it was made for, its name, when it was made and from which commit, the bodies and items it was made for, whether it takes orders |
| `check` | a body, settings | it can, with the posture it starts in, and a note if it likes ("I'll ignore the shield"); or it cannot, and why |
| `settings` | a body | what a player may set (step 5) |
| `start` | a body, settings, and all else a Mind is made from today | one fighter's AI |
| `act` | the clock, the new numbers, what is newly met | writes the muscles' command it chose last |
| `think` | its orders | chooses the next |
| `idle`, `end` | | drops what it was doing; lets go |
| `says` | | what it wants known of itself (below) |

- **A body** is its `BodySpec` without `provenance` and **without `skills`**: those are the AI's own affair. It holds the parts, joints, muscles, attributes, items and the foot he keeps ahead, where one is chosen. An opponent's is the same, as its senses have it today.
- **What a Mind is made from today** is its recipe without the config (`MindRecipe`: seed, phase, rules, the world's step), what its mirror is told once (`MirrorStatics`: gravity, the names of parts and joints in order, the delay), the arrays of
  numbers, and everything its mirror has been told so far. `phase` is easily missed: it is 0 for the left side and for the hero, so only a fighter on the right shows it gone.
- **The numbers are the mirror's own**, in its order. No second layout is written.
- **No answer names a skill to the game.** A note is text the game shows and never reads.
- **`says` is what a Commander and the screen need of any fighter**, in the form they read today: whom it fights, the way it faces, the limits of each way it walks (`GaitLimits`, by which a led party keeps together), how its walk is getting on
  (`NavigationReport`), who has its body, and a few words for what it is doing. Each may be missing. A Commander already takes a fighter that says nothing.
- **Orders go in as they are**: whom to fight, where to go, hold. An order naming a skill is passed on, and an AI that does not know the name leaves it.

**When the format changes.** `FORMAT` goes up in the commit that changes it, and that commit also writes what turns the new numbers into the old ones, while a package kept in the repository reads the old.
This is the one place the game keeps something for an older version, because fighting older versions is the point. A package of a format the game cannot write is refused in words: "made for an older version of the game".
More keys in a body's description do not change the format; a key gone or a number moved does.

## The proof, for every step

1. `node scripts/fingerprint.mjs --json` before, to `.tmp/packages/`, and `--compare` after. **No existing fight may move, in any step.**
2. **A package fights as the Mind it was made of, to the last digit.** Step 3 adds two cases, each the twin of one there is: `mirror man, packaged`, two Warriors who are both packages, so that the right side is shown too; and `crypt, two led by a person, packaged`,
   a package as the hero of a led pair, given orders by hand. Their packages are made from the working tree as the run begins. The poses, verdict and blows must equal the twin's.
   The Warrior of the first is empty-handed and the hero of the second has his sword, each with the Mind he plays so: both must be proved.
3. **A kept package goes on working.** The two of step 4 fight each other in a third case, `mirror man, kept packages`, so no change to today's Mind moves it. A change that moves this line and no other has broken the format.
   The three have a function of their own: a package's fight cannot be saved, so they record no state, are left out of `--relay`, and name the variations of the Mind they were made of. Their names are ones `hub/focus.json` already plays.
4. `npm run check`, `npm test`, `npm run build`, and for steps 4 to 7 a look in a browser. No test is added: the rules keep features out of them, and the three cases show more.
5. A fresh session gets the diff and is asked to break it.

## The steps, in order

### 1. The format, and a Mind that is a file

- **`src/minds/package/`**, a rank of its own beside `src/minds/option/` (`RANKS`, `scripts/source-boundary.mjs`): the format, how a body is described (each spec once), and the controller of kind `package`.
- **The controller** passes each call on: `fits`, `builtIn` and `obeys` from `check`, `create` from `start`. Asked about a config that names no file, or one not loaded, `fits` refuses in words and does not throw. A Mind's maker is given its numbers beside its body
  (`BodyHost.take`), so `MirrorChannel` and `MirrorStatics` move to `src/minds/mirror.ts`. What the package writes is copied into the body's control, so the seat, its delay and its order sheets stay as they are.
- **What is newly met is read by a count of its own.** The seat's mirror moves the channel's (`heard`) before the package is asked, so a package that shared it would never learn a foe's name.
  It starts from nothing each time a Mind is made: a fight may make one again on another thread as it first steps (`place`, `src/app/apart/host.ts`).
- **Orders are asked for in `think`**, once the senses are fresh, as an Option Mind does. Asked in `act` they would stop a step late.
- **A yes stands for the entry rules** (`attacks`, `uses-held`): the game cannot see what a black box strikes with, so the controller names every limb and every held item.
- **The file is data**, under the key `package@<file>`: the store learns one loader for that family of keys, given by the application, and does not freeze what it yields; `Part.reads` may name such a key. A file whose bytes are not what its name says is refused.
- **It is one script, read as text and run by `new Function`**, the same in a page, a worker and Node. Not by `import()`: `scripts/closure.mjs` refuses any module that imports what it names by no literal, and with it the fingerprint and the hub would not start.
- **Loaded before it is judged**: one function finds every package a link, a recipe or a job names and loads it. It is called before a page reads its address (`readFighter`), before a worker builds, and in Node as each lane takes a job (`hub/play.mjs`, the fingerprint).
  An evaluation takes none yet: its case's key digests the data its Minds load (`loadsOf`), which for a package is its file's name.
- **Its fight is neither saved nor forked** part-way, as with any Mind apart (`MIND_APART`, which the controller gives as its state). Replays play from the start and work.

*Done when* a hand-written package that does nothing stands where the No-op Mind stands, and falls as it falls.

### 2. Today's AI, made into a file

- **What goes in** (new, `src/app/package/`): `seatHost` over the game's catalog, behind the format's calls. It puts the chosen skills back on the body's description before it makes the Mind, **in their character's order**, which is the order the Mind weighs them in.
- **What makes it**: `node scripts/pack-ai.mjs --character warrior [--mind <preset>] [--loadout left,right] [--name "..."]`. It bundles that code with Vite as tried above, into `<file>.ai.txt`, and writes into the same file the fighter's Mind and skills as its settings to start from, and
  the data of **every skill the body can use**, not only those ticked, since a player may tick another. Loaded values are written as `encodeExact` writes them, so no digit is lost.
  They are read from their files with `readData` (`scripts/data-file.mjs`), some JSON and some packed `.bin` files, and written in place of each `dataAsset(new URL(...))`: a script has no address of its own to find a file from.
  What a module needs as it loads is written in by the build's own plugin (`dataInCode`, `scripts/data-assets.mjs`).
- **It says where it came from**: the commit, and whether anything was not committed. The first line of the file is a comment holding `about`, so it can be read without running the file. It is said there and nowhere else.
- **It remembers the body it was made for**, by its description. Given another, `check` still says yes where the skills fit, with a note from the first difference that counts: "Made for a lighter Warrior", "Made for empty hands".
  A body's name is not enough: an old AI would call a heavier Warrior its own.
- **Its entry is named with `new URL("...", import.meta.url)`**, which the closure follows. A bare path would let the fingerprint read an old answer back after the package's code had changed.
- Files go to `.cache/packages/`, a line in `.gitignore`; `npm run clean` leaves them.

*Done when* the file loads in Node from a folder outside the repository, where nothing it might have forgotten can be found.

### 3. It fights exactly as it did

The fingerprint's first two cases, above. Where a line differs, the first step that differs names what was left out. The likely ones: something of the recipe, a setting taken from the character's file, orders read a step sooner or later.

Its cost: the body's mirror is read twice, by the seat and by the package. The case and its twin are timed in turn on one lane (`POST /compute` reads only fighters the hub has rated, which is step 6); where the package costs over a tenth more, the seat leaves its own reading out for a Mind that reads the numbers itself.
**Read 2026-12-31**, two Warriors, seven pairs of turns: 4% more a step empty-handed and 2% with the sword. The seat stays as it is.

*Done when* both cases match.

### 4. Picking one, and the first one kept

- **On both setup screens**, since they share one card (`src/app/browser/ui/player-setup.ts`): packages are listed under Controller by name and date, and "Add AI..." opens a file. The Skills panel and the Mind editor are hidden for one, as nothing in them is its own.
  The card knows a Mind only as a preset (`MINDS[control]`, there and in `src/game/fighter-link.ts`: `controlsFor`, `defaultControl`, `controllerLabel`), and would call a package "Custom": both learn that a choice is a preset or a package.
  **It is listed by the bodies and items in its `about`**, for which nothing is run; `check` is asked once it is picked, and its refusal or its note stands where "Takes no orders" stands today.
- **Kept in the browser's own storage** (IndexedDB) by `file`; the page, the world's worker and the Minds' workers each read it there. A link naming one the browser has not got says which it needs, and never fetches it.
- **Before a JavaScript file is run for the first time**, the game says so and asks: "This AI can run code in your browser. Only add it if you trust where it came from." It has read `about` from the first line, and run nothing.
- **Today's Warrior is packed twice and kept in the repository**, `assets/ai/`: empty-handed and with his sword, the two `hub/focus.json` names. A package holds one Mind, and he plays another with each (`option-tuned`, `option-walking`). Everyone is offered them, each by its hands and
  the month it was packed, as "Warrior with a sword, December 2026". Two of one name and month are told apart by their files' first digits. Loaded only where picked, as a data asset is. They are the fingerprint's third case, and the first old versions to beat. The sooner the better: he has had the sword slash since 2026-12-31, and more strikes are on their way.

A look in a browser: the Arena with the package against today's Warrior, the list, a file added, a link to a missing one, and the Crypt with it as the hero.

*Done when* the owner can save an AI with one command and fight it from the Arena's own menu.

### 5. Settings the AI offers

A package lists what may be set, and the game draws it knowing nothing of what it means.

| Kind | Holds | Drawn as |
| --- | --- | --- |
| `switch` | on or off | a tick box |
| `number` | least, most, step, unit | as the Mind editor's |
| `choice` | one of some named values | a list |

Each has an id, a name, a group and what it starts at. **The list is asked for a body**, so a sword's moves are there only with a sword in hand.

- **What a player chose is kept by id**, one flat object of ids and values, in the Mind's `settings`: a list in another order would be another fighter to the hub. It is written only where it differs from the start. An id a package does not know is dropped. Names and groups may change from one version to the next, ids may not.
  Another AI picked starts from its own.
- The game holds a value to its kind and range; the AI answers for what goes with what, in `check`: "Pick at least one strike".
- **Text and numbers only.** The game draws everything as text, so a file can put nothing of its own on the page.
- **What today's AI offers**: each skill the body can use, a switch, under its heading and name (`src/game/skill-names.ts` where the strikes' plan has landed it, else the part's label); and Aggression and Initiative, which its objective already has (`FEW_TERMS_PART`). The rest of the Mind editor is
  for building an AI and is not offered.

*Done when* a kick unticked in a package is never thrown, and Aggression at 1 and at 5 are two different fights, each equal to the game's own Mind set the same.

### 6. Old against new, by the hub

- **A fighter whose Mind is a package** is taken wherever the hub takes a whole Mind (`POST /tasks/ratings/result`, `/lapses`), its `skills` written as none. The hub finds the file in `.cache/packages` or `assets/ai`, loads it before it asks whether the body fits (`boutRefusal`), and refuses one it has not got.
  **A missing file is this machine's lack and not the fighter's end**: it counts as `refusedHereAlone`, or `pruneTraced` would throw that fighter's rows away first.
  `hub/focus.json` holds as ever: the Warrior, empty-handed or with his sword.
- **What is read** is all that is seen from outside: who won, the score, life left, falls, blows. What a package keeps to itself is left blank and never counted as none: strikes begun, how each ended, what it was running as it fell.
- **The first comparison**: each kept Warrior rated beside today's with the same hands. Where his skills and Mind have not changed since he was packed they are one fighter, so the two must read level, and a difference is a fault of this plan. Where they have, it is a real question.
- [The hub's page](../reference/hub.md) says how to ask for it.

Both fight in today's world: today's weights, today's physics. An old AI that does worse may have been beaten, or may no longer suit its body, and its note from `check` says which to suspect.

*Done when* `POST /lapses` with a kept Warrior as the opponent answers.

### 7. AIs from other people

A WASM file makes the same calls, a body and settings passed as text in its memory and the numbers copied in and out. The game keeps the only JavaScript that touches it (`src/minds/package/wasm.ts`).

- **It may ask for nothing.** A file that names any import is refused before it runs. So it has no network, no storage, no clock and no chance but its seed. Its bouts play the same again on the same computer. On another kind of processor a last digit may differ, which WASM allows (relaxed SIMD, the bits of a NaN), so more is not promised.
- **It is read before it is compiled**, by its sections: one memory, with a most it may grow to, at most 256 MB; tables with a most; function types only. No imports does not limit any of these, and a page cannot stop a memory in the middle of a call.
- **Only a WASM file is taken.** The JavaScript that many tools write beside one is refused: running it would undo all of the above.
- **Its command is checked** each step, in one place, for both kinds of file: a value that is no finite number ends its part in the fight.
- **It may hang, so it runs in a worker of its own**, never in the page's thread or the world's, nor in one another fighter shares: today's workers seat several (`src/app/apart/host.ts`), and one that fails stops them all.
  The hub plays its Minds beside the world, so for these files it seats them apart as well (`mindWorkers`, `src/app/node/minds.ts`). Where a page cannot run Minds apart (`crossOriginIsolated`), they are refused.
- **`check` and `settings` are asked ahead**, in such a worker, and kept by file, body and settings. The world too asks `check` as it admits and builds a fighter (`admitFighter`, `builtAngles`), so the kept answer is sent to it with the fight, beside the recipe and not in it. Until there is one the card shows it is still asking.
  This changes what steps 1 to 5 built, and only for these files.
- **One that hangs or fails loses the bout**: its worker is stopped, its fighter goes limp, and the page says which AI and why. Today the world waits 120 s and then stops with an error (`WORLD_WAITING`). For these files it waits 2 s for a step, so slow is allowed and stuck is not.
  A bout ended by the clock on the wall is not one that can be played again to the bit, so the hub counts it as failed and not as lost.
- **For their authors**: `docs/reference/ai-format.md`, the calls, a body's description, the numbers in their order; and a small example in Rust under `examples/ai-rust/`, which holds its joints and stands or falls as they allow. It is there to show the way in, not to win.

*Done when* the example fights in the Arena and by the hub, and four bad files are each refused or stopped as above: one with an import, one that never returns, one that writes no number, one that sets no limit to its memory.

### 8. The documents, and the plan goes

[The architecture](../architecture.md): a package under Minds, and `src/minds/package/` among the layers. [The code recipe](../recipes/code.md): when `FORMAT` goes up, and what the commit that does it also writes. This plan is deleted.

## Not in this plan

- **A "Save AI" button in the game.** The command is enough to begin with. The page could do it later: the code is one built file, and the data is already in its hands.
- **Orders for an AI's own moves**, and their names in the list of orders: an AI would offer them as it offers settings.
- **Ready-made styles** ("Brawler", "Cautious"): named sets of settings, once there are enough settings to need them.
- **Sharing files between players** through the game, or fetching one from a link.
- **A thinking budget that is the same on every machine.** An AI that thinks for longer has an edge, and the hub already reads what each costs (`POST /compute`), so a slow one is seen. A fair limit needs its work counted and not timed.
- **Today's Minds moved behind the format.** Worth asking once a package has shown it costs nothing.
- **AIs from before step 2**, the Warrior from before the slash among them. Steps 1 and 2 added to a checkout of an older commit may well pack one; nobody has tried.
