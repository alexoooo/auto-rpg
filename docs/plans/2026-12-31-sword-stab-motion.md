# A new motion for the sword's stab, whose point goes in

**Planned 2026-12-31.** The owner: "i do want new motion for the slash and the stab". The Warrior with a sword and an empty off hand, and nobody else. Not begun.
One of two plans for his sword, each run and ended by itself: this one and [the downward stab](2026-12-31-sword-downward-stab.md). The slash's has ended ([weapon strikes](../approaches/weapon-strikes.md)).

## What is true today

Read from 101 stabs that swung, in 24 bouts against himself of at most 60 s without the slash (seeds 1 to 24, `952d128a1`).

- **One stab in five goes in, and those do 83% of the damage.** What the 101 did:

| | Stabs | Share of the damage |
| --- | --- | --- |
| the point went in | 20 | 83% |
| the point met trunk, limb or head, but not squarely | 31 | 6% |
| the blade's side met him first | 22 | 11% |
| it met his sword first | 8 | 0% |
| it met nothing | 20 | 0% |

- **It is not short of power.** A point wounds where the surface it meets faces it within 37 degrees (`alignment` .8, `src/core/bodies/items/sword.ts`), then by its depth
  (`pointWound`): about 5 J is nearly as deep as counts. Those that went in had a middle 8 J. Those that met the trunk and did not had 4.5 J, and a middle 64 degrees.
- **He stands and waits.** The arm moves only once he has stood quiet for .53 s, counted again from nothing after each step (`settle`, `handStroke`).
  25 of the 101 waited .5 s; the 52 that stepped twice waited a middle 2.1 s. He goes .05 m meanwhile: he is not closing in.
- **Nobody has looked at it.** The hub has no look of the Warrior's stab on record. Its schedule was searched up to 3 November, on the body as it was then.

## What holds at every step

- **No step waits for the owner.** The strips of each look, with the looker's own words, are sent as they come, and the work goes on.
- **"Surely"** is past the 95 in 100 error of the same starts, paired. Falls stop a step only where they are surely more.
- **A look names faults**, by [the recipe](../recipes/skill.md). Each is mended, or shown by a measurement to cost nothing and written down.
- The stab he has stays his until step 5. The new one is a variation beside it, which no character has.
- Each change is committed on local main with the checks of `AGENTS.md`. No push.

## The steps

### 1. Why the point does not go in

A look at today's stab by the hub. And 100 stabs traced as the 101 were, each that did not go in put to one cause: the blade was off the line to its aim; the aim's surface was turned away; an arm
or the sword came between; the foe had moved since the arm was let go; or it was out of reach.

*Goes on* once every one has a cause. The two that cost most are what step 2 mends.

### 2. The motion, by hand, and its look

From how a person stabs: the hand drawn back to the hip and the point already on its line; hips and chest turn the shoulder in; the arm opens along that line, the wrist holding the point on it;
the hand comes straight back.

- **Thrown on the walk, with no standing quiet first**, as his moving punch is. Its throw (`MOVING_THROW`) is tried first, with the sword's point for the fist, before any new code.
- **The aim asks for a surface that faces the point**, by the item's own angle. No part of the foe is named.
- **It has a range, and it tracks**, as [the strikes' plan](2026-12-29-strike-aiming.md) has it, with the code the slash gets there, so that comes first. Its range is how high the point goes and from which side its line comes. It takes the line on
  which the point would do most to whatever is there, and keeps the point on it as the foe moves, until it lands.
- **It wounds with its point.** What the blade's side takes is counted apart, and never as a gain: a cut is the slash's.

*Goes on* once the look names no plain fault, or after three reworkings: what is open then is measured in step 3.

### 3. Does it do more?

200 throws of each, half standing and half walking, the same starts, old beside new, at a Warrior who stands, goes past and gets up, a third each: the life its point takes, and how often it goes in.

*Goes on if* its point takes surely more life a throw and he falls surely no more. Else it is mended, twice at most, each time for the cause that costs most, and read on new starts. *Stops* after that.

### 4. Its timings, once it tracks

Timings and gains only, never the shape, read in fights and not on the drill: the hub's `design`, many settings from one playing of the fight moments, once. One such reading of the slash took
11 to 34 minutes. What it moves is looked at again, for any fault it brought. Where no setting is surely better, they stay.

### 5. Is it better than the one he has?

By the hub, the new in place of the old, on the same starts: 144 of the Crypt, by runs won and then the time to clear, and 144 bouts against himself, by score.

| Read | Then |
| --- | --- |
| surely better in one, not surely worse in the other | he has the new one, at its measured price; the old stays to be picked |
| surely in neither | he has whichever has fewer faults open; the other stays to be picked |
| surely worse in either | he keeps the old one; the new stays to be picked, and the approaches say why |

## How it ends

In one of three ways, each written up in [weapon strikes](../approaches/weapon-strikes.md) with its figures, each look's words and any fault still open, and this plan deleted:

1. He has the new stab.
2. It stays to be picked, and he keeps the old one.
3. It stopped at step 3, and nothing new is in the game.

**He may have it and it still not be finished**: where a fault is open, or where the throws that did little are not put to causes that cover most of them, the approaches say so and name the next
thing to mend.
