# Each fighter, body, item and strike is written in one place

**Planned 2026-12-28.** The owner, about to add many weapons, items and characters: "I want to clean up the basic architecture of the
game". Of the left hand and the right: "I don't want ad-hoc hard-coding". Of the tests: "we need to delete most of the tests that we even
have now".

This adds no weapon, body, move or screen. **The empty-handed Warrior fights exactly as he does today after every step.**

## What is true today

| To add | Is written in |
| --- | --- |
| a body on a plan we have (an ogre) | 8 code files, 6 of them tables with a line for each body, and 1 data file |
| an item | a closed list and a `switch` (`src/core/bodies/items/carried.ts`), and a second list in the Character Lab |
| a strike with a weapon | 15 to 20 places, from its data's type to the hub's drills |
| a fighter to a screen | the Arena, the Crypt and the Crowd fight each describe and draw their own |

- **A strike finds its weapon by the item's name** (`carriedFaces`), so a mace is no club to it.
- **A record is found by the body alone** (`tunedSettings`), so a second club would be swung with the first one's timing.
- **One strike's sequence is written four times**: `swing.ts`, `straight-drive.ts`, `kick.ts`, `bite.ts`. The bonk and the club blow are one
  swing with the same club, one at the head and one at the trunk, registered as two skills.
- **A weapon strike holds nothing for the left hand**, and the walk's limits are read off the right hand alone (`envelopeIn`,
  `measuredStops`). The straight punch keeps two hands' numbers that are mirror images.

## The proof, for every step

1. Before the change: `node scripts/fingerprint.mjs --fresh --json .tmp/one-definition/before.json`, and
   `node scripts/inventory.mjs --json` to a file beside it.
2. After it: each with `--compare` and its file. **No fight may move.** Its cases have the Warrior with a club and a sword too, so the armed strikes are
   covered. A case that moves is a mistake in the step, looked for and mended, never explained away.
3. `--relay 127`: a fight saved and loaded every 127 steps ends where straight play ends.
4. `npm run check`, `npm test`, `npm run build`, and a look at each screen the step touched.
5. A fresh session is given the diff and asked to break it. Its brief: a body, hand or item the old code handled and the new does not.

**What this does not play**: the Rogue, the Skeleton, the rat and the reptile, since `hub/focus.json` keeps every fight to the Warrior. Their
half of a step is held by the compiler and by the fresh session's reading, and a commit that touches their data says so.

Two outcomes differ from "nothing moved", and each step below says where they are expected:

- **Reshaped**: the fight is the same but what a save holds is not. The hub then plays its kept saves again, an hour or more. Steps 2 and 3
  do this, so they land one after the other with the hub idle, and it plays them again once.
- **Moved on purpose**: only a fighter with something in his left hand, in step 3.

## The steps, in order

### 1. Take out what nothing uses

There is then less to restructure. Four commits.

**The replay check covers the Crypt.** `--relay` plays Arena fights alone. A Crypt run is saved and loaded the same way, one with an enemy
that joins part way included. A throwaway version of this found a real fault this week that all 319 tests passed.

**Most tests go**: 59 files and 9,211 lines today, about 1,500 lines after.

| Stays | Why |
| --- | --- |
| `tests/core-boundary.test.mjs` | the layers, and exact arithmetic |
| `tests/documents.test.mjs`, `tests/script-links.test.mjs` | a citation or a script's import that no longer resolves |
| of `tests/runtime-data.test.mjs` | saving and loading, and data that does not load |
| of `tests/minds/contract.test.mjs` | a fight saved and played on |

The rest go, with the fixtures and harness only they used. `tests/README.md` is rewritten to say what a test is for here: replay, layers and
data loading, nothing else. Documents that cite a deleted test, or a ceiling only a test held, are corrected in the same commit.

**Saved results of subjects that are gone**: about 98 of the 152 in `assets/evaluations/`, such as `stomp`, `option-base` and the rolls. They
rate nothing that can still be played. Results of a skill and a Mind the game still has are kept, however old.

**Settings and variations nothing uses:**

| Goes | Why |
| --- | --- |
| `balance/stepwise`, `stepsround`, `halting`, `starting`, `swerving` | steps on the way to `balance/wheeling`, which holds all of them; no character or rated fighter has one |
| their switches `stepwise`, `roundly`, `halts`, `starts`, `swerves`, `wheels` | only ever all on or all off once those go: one switch in their place |
| `StepTuning.sinks` | set by nothing; its own note says every way tried was worse |

| Stays | Why |
| --- | --- |
| `balance/push`, `walk/square` | the Rogue and the Skeleton use them |
| `balance/thrown`, `walk/staggered`, `rock-up/rock-up` | fighters rated by the hub hold them |
| `run/sprint` | [the Crypt plan](2026-12-24-crypt.md) starts its run from it |
| `back-step/retreat` | held by nobody, but the only step out of reach there is: a separate move, not an old version of one |

The deleted variations' rows go from the walk's measurements with them, and `ONCE_STOCK` (`src/app/hub/ratings.ts`) goes on naming what the
hub's past fights held. The approaches keep what each taught, in a line.

### 2. One strike framework

**The sequence is written once.** A shared executor owns what every strike repeats: claiming its one instance, refusing when down or with no
target, preparing, noticing the request withdrawn or the target lost, the first touch, how it ended, letting go, and what a save holds. A
strike supplies its own movement: when it is prepared, what it does each step, when its stroke is over, and whether it can be let go at once
as it recovers. A hand can; a kicking foot is still in the air.

In order: the swing and the straight drive, whose sequences are nearly word for word the same; then the kick, whose seven stages stay its
own; then the bite, whose cycle (`strike-cycle.ts`) becomes its movement. **If the shared part needs to ask which strike it is running, that
part goes back to the strike.** The kick or the bite staying partly apart is a fine outcome; a shared executor full of switches is not.

**The bonk and the club blow become one club swing**, `club-swing/head` and `club-swing/trunk`, as the straight punch already has `/moving`
and `/head`. Each keeps its own trained numbers and its steering unchanged. Every stored use of the old names is rewritten in that commit:
the characters, the hub's rated fighters and facts, the predictors, the evaluation results and the documents.

**A strike is one definition.** It says its kind, what it strikes with, where it aims, its movement and its data. The lists that repeat it
today (the data's registration, the executors, the Option kinds, the drills, the table's cells) are read from the list of strikes. The Mind
still makes its own Option of a strike, from what the definition says, since a skill may not know a Mind.

*Done when* a new weapon strike is a folder with its definition and data, one line in the list of strikes, and its paragraph in
[the approaches](../approaches.md).

### 3. Weapon types, and neither hand special

**An item is one definition**: shape, weight, and its **type**, one of club, sword, spear or shield. The loadout's names, the pickers and the
labs all read the one list, and the `switch` goes. `spear` is not written until there is one.

**The type is stated, never worked out from the shape.** A shield may have a boss that hits like a club and is still a shield.

**A strike names a type; its training names the weapon.** The club swing asks for a club. Its records are kept by body and then by item: the
Warrior's, with this club. A mace is then a club the swing knows, refused with "the club swing is not tuned for the Warrior with a mace"
until it is trained. Punch, kick and bite are kept by body, as now.

**Training is stored for one hand and mirrored for the other**: the other arm's channels, with the trunk's lean and turn the other way.

- The straight punch keeps one hand's numbers. The left's are already the mirror of the right's, so nothing moves; the commit checks that
  they are equal to the bit before it deletes them.
- The Warrior can then swing and thrust left-handed. **That is new for a left-handed loadout, and untrained**: the feet and the guard are
  mirrored with the blow, but no drill has read it. How well it lands is the first weapon's own work, not this plan's.
- The walk's limits are read for what each hand holds, the left's mirrored (its right is their left). With both hands measured, the slower
  holds. Nothing in the right hand alone, or in neither, moves.

*Done when* no file under `src/skills/` or `src/minds/` names an item, and none reads one hand and not the other. The staggered stance still
leads with the left foot whichever hand is armed: that is one setting of the stance (`CARRIAGES`), and everything he does was trained on it.

### 4. One definition of a body

A body becomes one entry in one data file, beside its characters: its family, hit points, steadiness, default items and Mind, clothing, tint,
portrait angle and art. Each layer reads its own part, so the core still knows nothing of art. These tables go: `DEFAULT_MINDS`,
`DEFAULT_BODIES`, `EQUIPMENT`, `MODEL_DISPLAY`, `ART`, `PORTRAIT_ANGLES`, `CRYPT_MODELS`, `WORN`, the Crypt's list of heroes, and the switches
on the body in `attributes.ts` and `wounds.ts`. The list of bodies is the entries of that file.

What the Crypt needs of a body (its radius) is worked out from its shape by one rule for every body. If that moves a humanoid's radius from
today's shared one, the entry carries today's number and says so.

A new **plan** of body, a spider's, still needs code: its anatomy, its walk and its art. That is not a table to remove.

A character also gets attributes, items and a Mind of its own, each optional and each its body's where absent. An attribute written there is
ignored today. A name that is no skill, item or Mind is refused as the file loads.

*Done when* an ogre, as a trial that is not committed, is one entry on the human plan, its body builds, and the Arena and the Crypt both offer it.
No fight of it is played.

### 5. One description of a fighter

```ts
/** Who fights: the character, and what this fight changes of it. */
interface Fighter {
  readonly character: string;
  readonly attributes: AttributeOverrides;
  readonly skills: SkillChoices | null;
  readonly loadout: Loadout;
  readonly mind: MindConfig;
}
```

One function makes a fighter's body and Mind of it, or says why not. How it looks is kept beside it and not in it, as now: looks never
change a fight.

- **The Crypt and a team take fighters**: `CryptRoster`, the four functions of `DungeonRunOptions` and `TeamSide` become lists of them. Two
  enemies on one body can then differ, which the Crypt's roster cannot say today.
- **A bout's recipe keeps its shape** (`DuelRecipe`), since every fight the hub has played is found by it. One function reads its two
  fighters, and one writes it.
- **One way to read and write a fighter in an address**, `left.…`, `hero.…`. The links in the documents and the hub are rewritten in the
  commit. An older bookmark to an Arena pairing opens the default one.
- **One way to draw a fighter**: the puppet, its skin, what it holds, its shade and its life bar, written once for `BoutCast`, the Crowd
  fight and `RunView`. The Crowd fight stays the timing tool it is.

*Done when* a fighter set up in the Arena can be pasted into the Crypt's address and is the same fighter there.

## When it lands

The architecture document says how each of the four is added, in a paragraph each. This plan is deleted, and `.tmp/architecture/` with it.

## Not in this plan

A new weapon, character or strike; training; team fights in the Arena; armour, poison, thrown or two-handed weapons; how the Mind prices a
weapon. The first weapon comes after step 3 and can be started without waiting for 4 and 5.
