# Strikes that work on whatever they would meet

**Planned 2026-12-29.** The owner: "I want strikes to work against any opponent in any position, it should be possible to use them as long as
they are able to inflict damage in the current context." And: "I want the strike to do a specific motion, I don't want to move Option decisions
into the strikes." Of this plan: "these should be new versions of strikes, they can re-use the existing strike motions but should be separately
selectable (to compare before vs after)."

Today's strikes are not touched. Each gets a second version beside it, with the same motion and the same training, picked by itself.

## What is true today

| Strike | Where it is aimed | Does it know what it would hit? |
| --- | --- | --- |
| the two punches | any part, the one a blow tells most on, chosen again at every step (`telling`) | no: whether the part is within the arm's reach and height |
| club swing at the trunk, at the head | the named middle, the named head, at its centre | no: whether the arm and the club could reach that height |
| sword thrust | the named middle, by scores for three parts of a human trunk | no, as the punches |
| low kick | any part | yes: it works out its foot's path, the first part that path meets, and how fast |
| bite | any part its teeth meet | yes, in its own way |

- **The choice of a part is spread over four places**: the strike's named regions, its aim (`telling`, `surface`), the kick itself (`driveTarget`
  in `src/skills/strikes/low-kick/leg-swing.ts` walks to the heaviest part of a lying foe) and the Option.
- **What is needed is mostly there.** An Option can already ask a strike about one single part (`Region` of kind `segment`), and the answer already has
  a place for what it would meet and how fast (`Window.strike`: `segment`, `closing`, `seconds`). Only the kick fills it in with what it would really meet.
- **Under these rules almost any touch does some damage** (`blowDamage`: "every blow is priced, however light"). The exception is a bare hand or foot
  struck by a bare one, which shrugs off a light blow (`Rulebook.fist`). So "can do damage" is a low bar, and what the blow is worth has to do the choosing.

## The one idea

**The strike says what its motion would meet. The Option says whether that is worth it, and which part to go for.**

- Asked about one part of a foe, a strike answers with the part it would meet **first**, how fast, and when. That may be another part: a
  thigh in front of the shin. It never picks a part.
- The Option asks about every part the foe has, turns each answer into life lost, and takes the most. No part is named in it, so a rat's
  back, a lying man's thigh and a skeleton's skull are all read alike.
- Where nothing a motion would meet costs any life, the strike is not on offer there.

**It does not make a motion reach where it does not go.** A punch goes no lower than .25 m under the shoulder, so it still cannot hit a rat or a man lying down. That needs a
motion of its own, trained. What this gives is that such a motion works on every foe from the day it is trained.

**What to expect.** Little for the empty-handed Warrior: his kick has most of this, and an aim that weighs every part already played level for his punches. For the kick, neither a truer
forecast nor a place that meets the heaviest part has won more. The gain is meant for weapons, for foes of other shapes, and for not writing an aim for each new strike.

## How the two versions sit side by side

- **One word tells them apart**: `path: "read"` in a strike's config (`StrikeConfig` in `src/skills/strikes/shared/strike-skill.ts`, and the kick's `Config`).
  Without it, every line of today's code runs as it does now.
- **Each new version is a throw of its own** beside the old (`Strike.throws`), so an Option of its own in the Mind editor:

| Old | New | Its label |
| --- | --- | --- |
| `straight-punch` | `straight-punch-any` | Straight punch, any part |
| `head-punch` | `high-punch-any` | High punch, any part |
| `club-swing-head` | `club-overhead-any` | Overhead club swing, any part |
| `club-swing-trunk` | `club-low-any` | Lower club swing, any part |
| `sword-thrust` | `sword-thrust-any` | Sword thrust, any part |
| `low-swing` | `low-swing-any` | Low kick, any part |

  Each names its variation, `path: "read"`, and the region `any`. Its aim only turns one given part into a point: the punches keep `telling`, which with one part
  has nothing to choose; the clubs keep `centre`, which their steering was trained on; the thrust and the kick take `nearest`.
- **No Mind gets one unasked.** A Mind that lists no Options takes every kind on offer (`optionsOf`), and `GOING` in `src/entrants/option/mind.ts` lists every strike.
  So the new ones carry `unasked: false` on their part: the editor offers them, and those two lists leave them out.
- **A preset** to pick in the Arena: "Planner, any part". It is the Warrior's own Mind with his two punches and his kick swapped for the new versions, and every other line the same, made
  by one function that is given the strikes to swap. Before against after is then one pick on each side. A strike with no measured path is never swapped: he would be left without it.
- **Both versions may be in one Mind.** Two things in `src/minds/option/options/strike-kinds.ts` stand in the way today:
  1. `strikeVariations`: a strike that names no variation gives up any that another strike names, so adding the new straight punch would silently take the old one away.
     It gives way only to one with the same `path`.
  2. `strikeSkills`: both would be named `straight-punch/moving`. The new one's executor and action get ", any part" at the end. That also keeps
     its fights out of what is fitted for the old one, since `fittedAs` (`research/minds/rows.mjs`) goes by that name.

## The proof, for every step

1. `node scripts/fingerprint.mjs --json` and `node scripts/inventory.mjs --json` before, to `.tmp/aiming/`, and `--compare` after. **No existing case may move, in any step.** The new
   preset adds cases of its own.
2. `--relay 127` from step 4 on, when there is a case of the new versions to try it on: the Option then remembers a part. `npm run check`, `npm test`, `npm run build`.
3. A fresh session gets the diff and is asked to break it.

## The steps, in order

### 1. The path of each motion is measured

A punch, a thrust and a swing are muscles pushed on a schedule and steered by a small network. Where the fist goes cannot be worked out ahead, so it is recorded.

**The trial** (new, `research/skills/strikes/stroke-path.mjs`): the body throws the strike at a point in the air, with no foe there and no Mind. The skills take such a target already
(`TargetRef` of kind `point`). It is thrown with the settings its throw runs. About 30 throws: five heights over the band it was trained at, three distances over its window, standing and
walking in. At each step from the blow's start it notes where the striking face is; for a club or a sword, two points down its length too, since a club that comes in shaft first is a real fault.

**What is kept**, beside the settings in the body's record, in one of two forms:

| Motion | Kept | Made into a path by |
| --- | --- | --- |
| goes where it is aimed (`straight-drive.ts`: punches, thrust) | how much of the way from the hand to the aim is done, by time, and past it | drawing that line from the hand to the point |
| goes where it goes (`swing.ts`: club) | the points themselves, by time, seen from the body and the way it faces; for a swing that places its feet, seen from the target's place | putting it down at the place and facing |

Beside it is kept how far the 30 throws strayed from it, m. A drive that strays more than 5 cm from the straight line at the middle throw is kept as points by height instead.

**The hub plays it**: `POST /measures { by, body, strike, write: true }`, a form to be added beside the one for a balance; with `read: true` it plays step 2's comparison. It refuses a body and items outside `hub/focus.json`, as all else does.
So the two punches are measured now, and the club and the sword when the owner adds them there.

**The kick keeps the path it works out.** Its foot passes .08 m outside it, but foretelling the kick as far as the foot really goes has been tried and lost: 36 of 48 Crypts won for 44 (`fb15a8a06`).

*Done when* the punches have a path, and the commit message says how far they stray.

### 2. A strike answers with what it would meet

**One new file**, `src/skills/strikes/shared/stroke-path.ts`: the kept path and where the body stands in, `SweepSample[]` out. The kick's own tools do the rest (`firstCrossing`, `src/skills/perception/sweep.ts`).
With `path: "read"`:

- **Ready**: `Window.strike` is the first part met from where he stands now.
- **Not in place** (`position`): it is the first part met from the middle of the window, facing the target. So the Option can choose where to walk by what he would hit there.
- **It would meet nothing**: `beyond`, "its path meets nothing there". For a swing this takes the place of `placedHeightFits`, which asks what the arm could reach and not where the club goes. A drive keeps its height band: outside it the punch was never trained.
- **How the foe moves**: as he goes on now, as the kick reads it. A swing that places its feet reads him standing still, since it strikes where he stood when it began. Its misses on a moving foe are that motion's fault, and stay.
- **A punch looks past the guard.** It is built to drive through a hand or a forearm (`touches`, `moving/stroke.ts`), and where the arm is seen foretells little: it moves 13 cm before the fist comes. So a punch
  answers with the first part met that is none of the foe's guards (`marks.guards`), unless it was asked about one of them. No gate on a poor punch has ever paid, and this must not become one.
- **Asked about `any`**, as the menu of the Arena and the drills ask (`menuOf`), it answers for the part its aim picks, as today, and tells what it would meet there.

The kick answers the same way:

- What it foretells may be any part, bare hands and feet among them, which it no longer leaves out itself.
- Its check that the blow still lands a little sooner or later (`transferSeconds`) asks for any part and not for the one asked about. Else a thigh now and a shin .2 s later would be refused, which today's kick allows.
- Asked about one part, `driveTarget` has nothing to choose.
- Its last correction, through the point it foresees (`intercept`), stays: that is how its foot lands.

**Is the answer right?** The same tool, asked to `read`, throws each strike at a still and a walking foe, standing and lying, and compares the part foretold with the part met, beside today's guess, which is the part aimed at. The foes are the Warrior and the Crypt's skeleton.

*Done when* the foretold part is met more often than the aimed one, for the kick and for each punch. Where a punch's is not, its new version is still built, and the message says so: step 5 decides, not this.

### 3. The Option picks the part

In `src/minds/option/options/strike.ts`, for a strike with `path: "read"`:

1. **Which parts**: every one the foe has. Where a player's order names a region, those of that region (`regionSegments`).
2. **What each is worth**: the life lost at the part it would **meet**, at the speed told. That is `blowLife`, less what a bare hand or foot shrugs off, as a function beside it (`src/combat/blow-life.ts`). `blowLife` itself stays, because today's `telling` reads it.
3. **Which it takes**: of those he can strike now, the one worth most; where there is none, of those he could walk to, the one worth most, the nearer of two alike. A part he could strike now for nothing, a bare hand in the
   way of a kick, counts as one he is not in place for: so he still has somewhere to walk, as today.
4. **For how long**: the parts are weighed afresh every .1 s, and in between the part taken is asked about alone, which costs what today's does. **The part he walks to is held** until it has no window or no place left, or another is worth half as much again
   (a guess, kept by name). Without that he would turn from one to the next: letting places beside a lying foe go sooner has cost Crypts before (128 won of 144, then 119, then 107).
5. **Through a blow** the part stays: the request already holds it (`ActionRequest.target`). Today's punch may change its part in mid-air; the new one follows its part and does not switch. When a blow is let go at its exit and the next is thrown, the part is chosen anew.
6. **Lying foes**: the place beside him is found for the part taken. What the strike foretells and what a place must strike are then two lists, where today's kick has one (`strikes` in `leg-swing.ts`): every part, and the part taken (`Window.swing.strikes`). `aimsOn` still tries places about the heavier parts, and
   keeps only one from which the part taken is struck.
7. **An order at a region**: the blow now names one part, so two comparisons that ask for the same region (`bound` in `strike.ts`, `adopts` in `src/evaluation/scripts/drill.ts`) ask whether the part is in it. Else a firm order would be dropped as its blow began.

**What the blow is worth against everything else he could do** is priced as today: by what was fitted, where something was, else by the Mind's guess, which already reads the part and the speed told. The fits do not know which part is struck. So
under "Planner" both versions of a punch are priced alike, and what is compared is the aiming and nothing else. Under "Standard", which has no such fits, a punch that foretells its hit is priced as the kick is
there, by its price as it was launched (`state.launch`).

*Done when* `src/minds/option/options/strike.ts` and the strikes name no body part for the new versions.

### 4. They can be picked

The throws, the preset and the two mends of `strike-kinds.ts` above. Then a look in a browser:

- the Arena with the mind editor open: both versions listed, added side by side, taken away;
- "Planner" against "Planner, any part";
- a player's order, "strike the head with the punch", with each version;
- the Crypt with the new preset.

A strike with no measured path on a body with that item does not fit it, and the editor leaves it out of the list, as it leaves out one that was never trained there. So the new weapon strikes, and the Rogue's and the Skeleton's punch, show up
only with step 6.

*Done when* the two can be set against each other in the Arena with one pick each, and a decision takes at most a tenth longer: `POST /compute`, which reads only fighters the hub has rated, so the new one is rated first.

### 5. Before against after

On the empty-handed Warrior, by the hub:

1. `POST /lapses` with "Planner, any part" `beside` "Planner", "Planner" the opponent: 144 starts.
2. The Crypt, 144 starts, "Planner" given whole, and three `changes`: the straight punch, the high punch and the kick, each on in half. The same word can be set on the old Option
   (`mind: { options: { "strike-low-swing": { skill: { path: "read" }, aim: { kind: "nearest" } } } }`), so the hub needs nothing new, and each strike is read by itself.

About an hour and a half together. What is read: score, falls, time to clear, and the share of blows that cost the foe life.

**What follows:**

| Read | Then |
| --- | --- |
| surely better | it goes into "Planner" as the default, that change alone in its commit |
| level | both stay to be picked. New strikes are written the new way, since they need no aim of their own |
| surely worse | the default stays; what was read goes into the approaches, with the reason if the bouts show one |

**Nothing old is taken out** in any of the three. That is the owner's word to give.

### 6. The weapons, and the other characters

The same with a club and with a sword, once the owner adds them to `hub/focus.json`: measure the path, read whether it foretells, then armed bouts, before against after. The code is there from step 4, but **until a path is measured the new version of a
strike cannot be picked**. A preset "Standard, any part" comes with the first of them, and the Rogue's and the Skeleton's punch the same way.

It is worth doing **before** a new weapon is trained: a weapon's score then counts what the blow does to whatever it meets, not whether it met a named part. Where the plan for the front and the back hand has landed by then, the path is
kept with the record of its hand.

Today's weapon training is weak whatever the aim: in the fingerprint's drill cells on 2026-12-29 the club at the head landed 5 of 16 and the thrust none of 16, most of the rest on the mark but too weak to count. Aiming does not mend that.

### 7. The documents, and the plan goes

- [The architecture](../architecture.md) and [the skill recipe](../recipes/skill.md): a strike says what its motion would meet; the Option picks. A new strike brings a motion and its path, and no aim.
- [Unarmed strikes](../approaches/unarmed-strikes.md): what step 5 read. "A punch at whatever is there" is no longer untried.
- This plan is deleted.

## Not in this plan

- **New motions**: a punch or a swing at something low.
- **The bite**, which already picks by what its teeth would meet, and has one place to look for it.
- **A fit that knows the part struck.** Worth it only where step 5 reads better.
- **Two blows chosen together**, a feint or a guard drawn away.
