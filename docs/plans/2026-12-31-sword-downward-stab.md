# A stab down at what lies there

**Planned 2026-12-31.** The owner: "i want a new sword attack that will target downed opponents". The Warrior with a sword and an empty off hand, and nobody else. Not begun.
One of two plans for his sword, each run and ended by itself: this one and [the stab's new motion](2026-12-31-sword-stab-motion.md). The slash's has ended ([weapon strikes](../approaches/weapon-strikes.md)).

## The chance there is

**In the Crypt it is most of the fight.** Counted a second at a time in 144 kept runs of the Warrior with the slash (`0beba2e88`, starts 41001 to 41144):

- **His target is lying for 59 s of a run**, 71% of the time he is on his feet with one, and in every run.
- **He spends 59% of that walking to where the low kick is thrown from**, and 24% kicking. So a strike that reaches from more places gains even where it hits no harder.
- He stabs in 3% of it: his stab and slash are nearly always refused there (`blocked`, `beyond`).
- About half of all the life the skeletons lose, they lose while his target lies.

**Against himself it is rare.** Counted in 288 kept bouts of the Warrior against himself (`0beba2e88`, one with the slash and one without):

- **A foe is down .24 times a bout for each of them, a middle 5.9 s.** 56 of the 138 times he took no wound while he lay there.
- **What is thrown at him then** was made for other things:

| | Thrown | Touched | Life a throw |
| --- | --- | --- | --- |
| low kick | 124 | 72% | .058 |
| stab | 52 | 73% | .056 |
| moving punch | 28 | 21% | .006 |
| head punch | 17 | 24% | .007 |
| slash | 14 | 50% | .028 |

**So the low kick is what it has to beat**, and a point that goes in takes up to .25. The rules take a point in a skeleton as in a man.

## Why a stab down, and not a cut

- **A lying trunk faces up**, so a point coming down meets it square, which is what most of his stabs lack.
- **A point needs little force**: about 5 J is nearly as deep as counts. A cut needs a long swing, and near the floor there is no room to go on past.
- **A cut meets the floor**: the slash's way ends at his hip, over a lying foe.

## A range, and it tracks

As [the strikes' plan](2026-12-29-strike-aiming.md) has it, with the code the slash gets there, so that comes first:

- **Its range** is where the point comes down: a patch of the floor ahead of him, by how far and how far to a side, and how steeply. It takes the place where the point would do most to whatever is there.
- **It tracks**: through the step and the raising of the hand the place moves with what lies there, one who rolls or gets up. As the arm drives, only small corrections are left. Where nothing is worth it any more, he lets it go before the arm drives.
- **It wounds with its point.** What the blade's side takes is counted apart.

It is a strike of its own and not the low end of the stab: bending down over a point held under the hand is another motion.

## What it never names

It does not ask whether a foe is down. It is a stab whose way goes downward; it says what that way would meet, and where nothing is under it, it is not on offer. So it is as good
against a low beast as against a man on the floor, and no use against one standing.

## The motion

From how a person does it: a step up beside the body, the front knee bending and the hips going back so the back stays long; the hand up, the point down under it; the arm and the
weight of the trunk drive it straight down; it comes straight back up. The sword is .62 m from hand to point, so he has to go down to a lying trunk: that bend is what is new
here, and what may fell him.

## What holds at every step

- **No step waits for the owner.** The strips of each look, with the looker's own words, are sent as they come, and the work goes on.
- **"Surely"** is past the 95 in 100 error of the same starts, paired. Falls stop a step only where they are surely more.
- **A look names faults**, by [the recipe](../recipes/skill.md). Each is mended, or shown by a measurement to cost nothing and written down.
- It is a new skill, which no character has until step 5.
- **No result counts until he is seen to use it.** Each set of games says in how many runs he threw it, how often, and at whom. Thrown in fewer than half the runs, the set says nothing of
  whether it is good: what kept him from it (its price, its reach, where he stands) is found and mended first, twice at most.
- Each change is committed on local main with the checks of `AGENTS.md`. No push.

## The steps

### 1. Can he reach?

The bend alone, no foe: 90 of them at places drawn over a patch .4 m deep and .4 m wide, half standing and half off a walk, beside the low kick thrown the same way.

*Goes on if* the point comes to within .1 m of the floor, which is inside a lying trunk, and of the place asked, and he is upright again after, in at least 9 of 10, and he falls surely no more than with the kick. *Stops*
after three reworkings, each for a cause seen in a trace.

### 2. The motion, by hand, and its look

At a lying Warrior, and at one getting up. *Goes on* once the look names no plain fault, or after three reworkings: what is open then is measured in step 3.

### 3. Against the low kick

200 starts of each, half at a Warrior and half at a skeleton, each lying in half of them and getting up in the rest, from 1 to 2 m off and any side, 10 s each, the same starts: the life taken, the walk there counted in, since most of
the kick's time is that walk.

*Goes on if* its point takes surely more life than the kick does and he falls surely no more. Else it is mended, twice at most, each time for the cause that costs most, and read on new starts. *Stops* after that.

### 4. Does he pick it?

His Mind prices it by what it would meet. Read on the hub's start with one skeleton lying on open ground (`fallen`, `hub/fallen-play.mjs`), with it beside without it, 144 starts. A change to the hub
comes first, a commit of its own: that start takes what he holds, as the Crypt's sets do, and counts every strike and not his low kicks alone.

*Goes on if* he throws it in at least half the starts and the skeleton is surely not dead later. Else its price or its reach is mended, twice at most. After that it stays to be picked.

### 5. The Crypt decides

By the hub, 144 starts with it beside without it: runs won, then the time to clear. And 144 bouts against himself, only to see that it costs nothing there: too few lie down for more.

| Read | Then |
| --- | --- |
| the Crypt surely better, his bouts not surely worse | he has it, at its measured price |
| the Crypt surely neither, his bouts not surely worse | 144 new Crypt starts, once, and both sets read together; still neither, it stays to be picked |
| surely worse in either | it stays to be picked, and the approaches say why |

## How it ends

In one of three ways, each written up in [weapon strikes](../approaches/weapon-strikes.md) with its figures, each look's words and any fault still open, and this plan deleted:

1. He has the downward stab.
2. It stays to be picked.
3. It stopped at step 1 or 3, and nothing new is in the game.

**He may have it and it still not be finished**: where a fault is open, or where the throws that did little are not put to causes that cover most of them, the approaches say so and name the next
thing to mend.
