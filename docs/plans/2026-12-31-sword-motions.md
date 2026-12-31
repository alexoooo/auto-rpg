# New motions for the sword's slash and stab

**Planned 2026-12-31.** The owner: "i do want new motion for the slash and the stab". The Warrior with a sword and an empty off hand, and nobody else. The slash
goes first: it is the one that looks wrong in the game now, and he throws it more. Not begun. The attack at a foe who is down is
[a plan of its own](2026-12-31-sword-downward-stab.md), and goes between the two.

## The slash today

- **It does not look like one.** Both looks said so: the hand goes out to the side at chest height and never over the shoulder, the trunk turns back little,
  he stoops, and nothing goes on past the hip ([weapon strikes](../approaches/weapon-strikes.md)).
- **It does about a tenth of what it could.** A clean cut in the air was worth 2 of a man's 6 hp on a bare chest (`ba8109a13`). In fights a throw takes .19 on
  average: a third touch nothing, and two in three of those that wound do most to an arm or a hand.
- **Why the turn is small**: asked for all of it in .3 s his chest fell .5 rad behind and the blade strayed up to .44 m; holding the waist too, he fell on a walk
  (`ba8109a13`). So more time, or the hips turned by the feet, is what gives it a body behind it.
- **What may not be lost**: a cut coming down steeply met upright arms and thighs on the flat, edge first in 8 of 100 throws for 27 going across (`0d8eb812e`).
  The wind-up goes up over the shoulder; the cut itself need not be steep.

## The stab today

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

## How each is judged

By [the recipe](../recipes/skill.md): a fresh looker, who did not make it, names what departs from how a person does it, and each fault is mended or shown to cost
nothing. A look holds back no fight, but a motion is not finished while a fault is open or while it does far less than it could and nobody knows why.
The owner is shown the strips of each with the looker's own words.

## The steps

Each strike goes through them by itself, the slash and then the stab. The one he has stays until step 5. The new one is a variation beside it, which no character has.

### 1. Find what is wrong

- **The slash**: its faults are named above.
- **The stab**: a look by the hub, and the 81 that did not go in, each put to one cause: the blade was off the line to its aim; the aim's surface was turned away; an arm or the sword came between; or the foe had
  moved since the arm was let go. About two minutes of traces.

*Goes on* once one or two causes cover most of them. They say what step 2 has to mend.

### 2. The motion, by hand

**The slash**, from how a person cuts: the hand up over its shoulder and the blade back, hips and chest turned with it; they turn back first and the arm follows; the
edge goes through and on past the opposite hip; the trunk stays upright. Its poses and times alone change: the code that throws it stays (`cutExecutor`).

**The stab**, from how a person stabs: the hand drawn back to the hip and the point already on its line; hips and chest turn the shoulder in; the arm opens along that line, the wrist
holding the point on it; the hand comes straight back.

- **Thrown on the walk, with no standing quiet first**, as his moving punch is. Its throw (`MOVING_THROW`) is tried first, with the sword's point for the fist, before any new code.
- **The aim asks for a surface that faces the point**, by the item's own angle. No part of the foe is named.
- It says what it would meet, as [the strike plan](2026-12-29-strike-aiming.md) means strikes to.

*Goes on* once the look's plain faults are mended. After three reworkings the owner sees the strips and says whether to go on.

### 3. Does it do more?

100 throws of each at a standing Warrior and at one walking, the same starts, old beside new: the life the blade takes, and for the stab how often its point goes in.

*Goes on if* it takes surely more life a throw (past the 95 in 100 error, paired) and he falls surely no more. *Stops* after two mends.

### 4. Its timings

Timings and gains only, never the shape, read in fights and not on the drill: the hub's `design`, many settings from one playing of the fight moments. One such reading took the
slash 11 to 34 minutes. Looked at again after, for any fault the tuning brought.

### 5. Is it better than the one he has?

By the hub, new in place of old, on the same starts: 144 bouts against himself, then 144 of the Crypt.

| Read | Then |
| --- | --- |
| surely better in one, not surely worse in the other | he has the new one, at its measured price; the old stays to be picked |
| he has it, and a fault is open or it still does far less than it could | it stays his, and is not called finished: back to step 1 with what was read |
| surely in neither | the owner decides, with the strips and both figures |
| surely worse in either | it stays to be picked, and the approaches say why |

### 6. The documents, and the plan goes

[Weapon strikes](../approaches/weapon-strikes.md) says what was read, each look's answer in its own words. This plan is deleted.
