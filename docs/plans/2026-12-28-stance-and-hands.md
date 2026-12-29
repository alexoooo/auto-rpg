# A front foot the player picks, and measurements that fit any hand

**Planned 2026-12-28.** The owner, before weapons are developed: "I want something simple and general that also supports two-handed and
dual-wield. Maybe the stance needs to be configurable for left/right forward." Of the buckler: "is there a bug in the trial or related code?"

Three faults go first, so that no weapon is trained on top of them. **No weapon is trained here, and no weapon is added.**

## What is true today

| Fault | Where |
| --- | --- |
| One failed turn in 56 says a walk cannot turn at that speed, nor at any faster one | `fastest` (`research/skills/locomotion/walk/walk-envelope.mjs`), `envelopeHolding` (`src/skills/locomotion/shared/measured.ts`) |
| The left foot is always ahead, whichever hand holds the weapon | `CARRIAGES[...].lead`, read by `footingOf` (`src/skills/locomotion/shared/locomotion.ts`) |
| An item 1 g heavier than one measured is unknown to the Mind, and so is the same item in the other hand | `holdsAlike` (`src/skills/framework/profile/numbers.ts`), read by `nearestBody` (`measured-body.ts` beside it) |

What the Warrior's turning was measured at on `balance/wheeling`, rad/s, which he reads today on `balance/quickening` (`MEASURED_AS`), itself
measured nowhere:

| Walking at, m/s | .2 | .3 | .4 | .5 | .7 | 1 | 1.2 | 1.4 | 1.5 | 1.7 | 2 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| empty hands | 1 | 1 | 1 | 1 | 1 | .5 | 0 | .25 | 0 | 0 | 0 |
| club | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 0 | .25 | 0 | 1 |
| buckler | 1 | **0** | 1 | 1 | 1 | 1 | .25 | 1 | 0 | .5 | 0 |
| sword | 1 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 |

- **It is not the buckler's fault alone.** Empty-handed at 1.2 m/s, 54 of 56 held, and that is told as no turn at all.
- **The empty-handed row is already old.** Measured again the same way on 2026-12-29 (`d1a112f8a`, not kept), he turned at 1 rad/s up to 1 m/s, .5 at 1.2 and not at all
  from 1.4, and walked to his right at .77 m/s for .82. So some of what step 1's table differs by is the day it was measured and not the trial: it is set beside these.
- **His legs do not read this table**, since he turns by his steps. His Mind reads it for how fast he may walk while he has a turn to make,
  and the navigator for how fast he takes a corner. So the fault makes him plan too slowly; it does not make him fall.

## The one idea

**A fighter with his right foot forward is the mirror image of one with his left foot forward.** What is stored of strikes and of fights was made
with the left foot forward. So one with the right foot forward reads it with the two sides swapped, and nothing is trained twice.

The walk's limits are the exception: they are measured on a plain walk with no foot ahead. They go by which hand holds what, as today, and not by the front foot.

A hand is then the **front** hand or the **back** hand, never the left or the right one:

| He holds | Front hand | Back hand |
| --- | --- | --- |
| a weapon | empty | the weapon |
| a weapon and a shield | the shield | the weapon |
| two weapons | one, with its front-hand training | the other, with its back-hand training |
| one weapon in both hands | a third grip, when there is such a weapon | |

## The proof, for steps 2 to 4

1. Before the change, `node scripts/fingerprint.mjs --json` and `node scripts/inventory.mjs --json` to files in `.tmp/stance/`. After it, each with
   `--compare`. **No fight may move**, since no case holds anything in the left hand alone or a shield in the right. The rows of the inventory
   that may move are named in each step.
2. `--relay 127`, `npm run check`, `npm test`, `npm run build`, and a look at the Arena and the Crypt where a screen changes.
3. A fresh session gets the diff and is asked to break it: a hand, a stance or an item the old code handled and the new does not.

`hub/focus.json` has the empty-handed Warrior alone, so the hub plays no bout with a weapon in this plan, and none is needed.

## The steps, in order

### 1. A turn is measured as it is asked

This balance is told the whole turn at once, so the rate asked changes nothing but the time allowed. Five rates are five plays of the same turn.

**The trial** (`turn`, `walk-trials.mjs`): for a balance that turns by its steps, a turn is played once at each speed, with no rate. It answers with
the rate he turned at: how far round he was asked to go, over the time from which he stays within `TURNED` of the way asked. One who falls, or is not
round when the trial ends, turned at 0. A half turn gets 8 s, which is .39 rad/s, and a quarter 4.

**The table** (`walk-envelope.mjs`): every trial of a speed is played, and none given up on. A speed's turn is the rate that at least
95 in 100 of its trials reached: of 56, the third slowest. The share is a guess, kept by name with the other numbers set by hand. All 56 rates
are kept in the row as `turnRates`, so another share can be read later without playing again.

**The reading** (`envelopeHolding`): a row with `turnRates` reads each speed by itself. A row without goes by the old rule, for now.

A balance that is given its heading a little at a time (`push`, `thrown`) is measured as before. It really is slower at a slower rate.

**In what order:**

1. Commit the new trial, table and reading, with a variation `balance/turned` that is `quickening`, the balance he has, under another name. It
   reads its own rows, and all else as `quickening` does (`MEASURED_AS`: `turned: "quickening"`). Nothing holds it, so the fingerprint moves in no case.
   **Look first that `quickening` is still his** (`assets/characters/characters.json`): a copy of any other would be read for its balance and not for its table.
2. `POST /measures { by, body: "man", balance: "turned", fits: ["envelope"], write: true }`. The hub measures him with empty hands alone, as
   `hub/focus.json` has him; armed he goes on reading `wheeling`'s rows. Commit the rows and put the new table in the message beside the one above.
   **His walks are measured with his turns**, now on his own balance. Where a way's fastest walk differs from `wheeling`'s, the message says so: the
   bouts then read the two together, and they are taken or left together.
3. Open it as a `fix`, `balance/turned` for the Warrior against him as he is: 144 starts of `/lapses` with `beside`, and 144 starts of the Crypt.
   About an hour and a half.
4. Where neither reads surely worse, the rows become `quickening`'s and `balance/turned` goes. The old rule of the reading stays for the rows
   without `turnRates`, every armed one among them, and goes when the last of them is measured again: read each speed by itself, they would tell
   one failed turn as a hole in the middle of the table.
5. Where one does read worse, `balance/turned` and its rows go, what was read is told in the approaches, and the steps below go on: none of them
   needs this one.

An item is measured so when the owner adds it to `hub/focus.json`, before its strikes are trained.

*Done when* none of the empty-handed Warrior's turns is 0 because of one or two trials, and a slow speed says nothing of a faster one.

### 2. The front foot is a setting of the fighter

**The rule is one function**, in a new file `src/core/bodies/front.ts`:

```ts
/** The foot a body of `spec` keeps ahead in a stance that has one ahead: its own choice, else by what it holds. */
export function frontOf(spec: Pick<BodySpec, "front" | "held">): Side;
/** Whether `hand` of `spec` is on the side of its front foot. */
export const placeOf = (spec: Pick<BodySpec, "front" | "held">, hand: Side): "front" | "back" => hand === frontOf(spec) ? "front" : "back";
```

Where he has chosen none (`BodySpec.front` absent), the first of these that applies:

1. One hand holds a shield and the other does not: the shield's side.
2. One hand holds a weapon and the other is empty: the other side.
3. The left.

So a right-handed fighter stands as he does today, and a left-handed one is his mirror image without being told.

**Who reads it:** the walk hands it to its legs (`src/skills/locomotion/walk/index.ts`), and `footingOf` reads it there. `Carriage.lead` goes. The back
step and the retreat find the rear foot from where the feet stand, so they need nothing.

**Where it is chosen**, each a word that is left out when nothing is chosen, so every stored fight, fighter and link stays what it was:

| Place | What it gets |
| --- | --- |
| `Fighter` (`src/game/fighter.ts`) | `front`, laid on the body by `fighterBody` |
| a character (`assets/characters/characters.json`) | `front`, checked as the file loads (`CHARACTER_WORDS`) |
| an address (`src/game/fighter-link.ts`) | `<scope>.front=left` or `right` |
| a bout's recipe (`DuelRecipe`) | `fronts`, a side for each fighter that chose one; read by `duelBody`, written by `duelOf` |
| the hub's fighter (`Configuration`, `boutRefusal` and `boutSearch`, `src/app/hub/facts.ts`; `bodyKey`, `hub/server.mjs`) | `front`, which may be absent. `boutSearch` drops a field it does not list and says nothing, so a bout's link is read to see it there |
| whether a Mind can play a body (`BodyAsked`, `src/game/context.ts`) | `front`, so the body asked about is the one that fights |
| a reel's cases (`SHOWN`, `src/app/browser/arena/case-link.ts`) | `fronts` |
| the player's setup (`src/app/browser/ui/player-setup.ts`) | "Front foot": By what he holds, Left, Right; beside the items, in the Arena and the Crypt |

Picking another character drops the front foot with the skills and the Mind (`pickCharacter`). `duelSpec` builds a body again where a recipe names `surfaces`, and
lays the front foot on it too.

The picker is shown for a fighter whose walk has a foot ahead (`WALK_PART.carriage`). The Rogue and the Skeleton stand square, so they have none.

**What moves:** a fighter with a weapon in the left hand alone, or with a shield in the right hand and none in the left. That is meant.

Until step 3 lands, a fighter with his right foot forward is read by his Mind as if it were his left. So the two land one after the other, and are tried out after both.

*Done when* no file under `src/skills/` or `src/minds/` says which foot leads.

### 3. What is stored is read by front and back hand

**One helper beside `frontOf`** swaps a limb's name for a body with its right foot forward, and leaves it for the rest:

```ts
/** `name`, a limb of `spec`, as it is called on the body everything was measured on, which has its left foot forward. */
export const asMeasured = (spec: Pick<BodySpec, "front" | "held">, name: string): string => frontOf(spec) === "left" ? name : opposite(name);
```

It is used where a stored number is looked up by its side, and nowhere else. The limb he strikes with stays the real one:

| Reading | Where |
| --- | --- |
| what a body holds, and in which hand | `carriedNumbers` (`src/skills/framework/profile/numbers.ts`), so trials are written so too |
| which limb a strike is thrown with | `predicted` (`src/skills/framework/outcomes.ts`), where the predictor is chosen by its limbs as well as where it is read, so the choice moves to where the body is known; and the rows it is fitted from (`research/skills/predictors.mjs`) |
| how far one foot stands ahead | `carriageNumbers` (`src/skills/perception/carriage-numbers.ts`): the front foot's lead, and no longer the left's |
| to which side of the foe he stands | `readingAt` (`src/minds/option/predictions/value/state-value.ts`): `around` and `facing` count to the right, so their sign turns |

Already right, and left alone: the punch's steering and a strike's stance (`strikeStance`), which are read from the real limb's side, and the rises,
which were measured lying on either side and have no front foot.

**A weapon strike's record says which hand it was trained in.** The records are kept by body, item and then `back` or `front`
(`CarriedStrikeRecords`), and so are the lists of who has one (`.meta.json`) and the tool that writes them (`skill-records.mjs`, `--hand`).
Its readers go with it: `recordOf` there, `fork-bank.mjs` and `skill-search.mjs`. Today's three
(the two club swings and the sword thrust) become `back`: nothing says what stance they were first searched in, but it is how the Warrior has thrown them since
he took to the staggered walk. Numbers stay stored for the right hand and mirrored for the left (`handed`).

**A hand with no record does not strike**, and says so: "the sword thrust is not tuned for man with a short sword in the front hand". The Warrior with two
clubs then swings the back one alone. Today he swings both, the front one on timings nobody ever tried there. Punches and kicks have one record for both sides and lose nothing.

**Two cases more in the fingerprint**, so that the mirror is watched from here on: the drill cells of the thrust and of the club swing at the head, with
the item in the left hand and nothing in the right. The table has no left-handed cell, so they are written out as `RUNG_CASES` are, under names that begin with
`table man`, which the focus plays.

**Two checks that the mirror is one.** Something that fails either still knows left from right; it is found and mended before step 4.

1. `node scripts/fingerprint.mjs --only "^table man" --trials 40`. Each of the two has the mean value of the same cell in the right hand, and as
   many of each outcome, within what 40 trials can tell. The physics is not a mirror to the last digit, so the poses will differ.
   **Landing alone would not do**: the thrust landed none of 16 on 2026-12-29, so a mirror that fails would read 0 beside 0. Nor is a check known to see a
   fault until it has seen one: it is played once with `frontOf` always answering the left, not committed, and must tell that from the right hand. Where it
   cannot for one of the two, that one is compared by where its striking face passes the mark, m, trial by trial, its sides swapped.
2. `POST /lapses` with the empty-handed Warrior, his right foot forward, `beside` himself as he is, 144 starts. Neither his wins nor his falls are surely
   different.

*Inventory:* rows of a body holding something in its left hand alone. *Done when* a left-handed Warrior is offered and priced every strike a right-handed one is.

### 4. An item is known by its type and its nearest numbers

**The rule** (`bodiesApart`, `measured-body.ts`): two bodies hold alike where the same hands, front and back, hold items of the same **type**. How far apart
they are is the farthest of stature, mass and each item's mass and reach, each in its own span. The spans for items are there already (`HELD_SPANS`:
1 kg, .1 m). The nearest is taken, however far, as for stature and mass today.

- **A sword is never read as a club, nor a weapon as an empty hand.** Those stay unknown, and the Mind falls back as it does now.
- **The distance is told.** Where the same hands hold the same types, `bodySide` adds each item's mass and reach to its gaps, and elsewhere nothing, so the page and the inventory show what was borrowed and from how far.
- **The rows need the type.** `MeasuredBody.held` gains it. The two assets that hold any items (`assets/minds/observed-foe-pressure.bin`,
  `assets/skills/strikes/strike-predictors.bin`) are written once with it, by a script in `.tmp/` that knows the club and the sword by their numbers. No fitted number changes.
- `bodyOf` (`predictor.ts`) and `measuredBody` say the same thing twice, and become one.

The strikes' own predictors go on reading the nearest body whatever it holds (`nearestOf`), since a punch is a punch with a club in the other hand.

*Inventory:* the made-up item is a sword of another size. "Does not read the foe's fighting, in bouts" leaves `scripts/inventory-known.json`. Its two rows of the sword
thrust stay: a strike's training is kept by the item's name, and a new sword waits on its own. *Done when* what a foe costs is read for a sword a gram heavier as for the sword.

### 5. The documents, and the plan goes

- [The architecture](../architecture.md): "Neither hand is special" is told by front and back, with no exception left. A fighter has a front foot. An item is read as the nearest of its type.
- [The skill recipe](../recipes/skill.md): a weapon's strike is trained in the back hand first, then in the front, each a record of its own.
- [The approaches](../approaches/travel.md): how a turn is measured, and what step 1 read.
- This plan is deleted.

## What each weapon then brings itself

- **Its strikes**, each trained in the hands it is meant for: back, front, or both hands.
- **Fights with it, for the Mind.** Two things alone were fitted with a weapon in hand: what a foe with a club or a sword costs, and what the club swing at the head brings. All else is from empty-handed fights.
  Steps 3 and 4 let armed measurements be used widely; they do not make any. The weapon is first added to `hub/focus.json`, which is the owner's to change.
- **For the first two-handed weapon**, what is missing: an item that says it takes two hands, the second hand closed on its haft, a guard for it, and `both` as a
  third place beside `front` and `back`. None is written until there is such a weapon, but nothing above has to be undone for it.

## Not in this plan

- **The Mind changing its front foot in a fight.** The setting makes it possible. It is worth trying once two stances differ, and for an empty-handed fighter they do not.
- **The walk's own speeds**, which also ask that every trial holds. A caller may already accept a share of them (`envelopePace`), and there are few to a speed.
