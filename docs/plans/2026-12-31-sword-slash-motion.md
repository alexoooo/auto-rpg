# A new motion for the sword's slash

**Planned 2026-12-31.** The owner: "i do want new motion for the slash and the stab". The Warrior with a sword and an empty off hand, and nobody else. Not begun.
One of three plans for his sword, each run and ended by itself: this one, [the downward stab](2026-12-31-sword-downward-stab.md) and [the stab's new motion](2026-12-31-sword-stab-motion.md).

## What is true today

- **It does not look like one.** Both looks said so: the hand goes out to the side at chest height and never over the shoulder, the trunk turns back little,
  he stoops, and nothing goes on past the hip ([weapon strikes](../approaches/weapon-strikes.md)).
- **It does about a tenth of what it could.** A clean cut in the air was worth 2 of a man's 6 hp on a bare chest (`ba8109a13`). In fights a throw takes .19 on
  average: a third touch nothing, and two in three of those that wound do most to an arm or a hand.
- **The turn is nearly none**: his record winds the chest to .38 rad and ends the cut at .28, a turn back of .1 (`thoracic rotation right`, `slash.json`). Asked for all of it in .3 s his chest fell .5 rad behind and the blade strayed up to .44 m; holding the waist too, he fell on a walk
  (`ba8109a13`). So more time, or the hips turned by the feet, is what gives it a body behind it.
- **What may not be lost**: a cut coming down steeply met upright arms and thighs on the flat, edge first in 8 of 100 throws for 27 going across (`0d8eb812e`).
  The wind-up goes up over the shoulder; the cut itself need not be steep.

## What holds at every step

- **No step waits for the owner.** The strips of each look, with the looker's own words, are sent as they come, and the work goes on.
- **"Surely"** is past the 95 in 100 error of the same starts, paired. Falls stop a step only where they are surely more.
- **A slash cuts.** The owner: "the sword slash must actually be able to generate cutting damage -- otherwise it's blunt damage which is not really the point of having a sword." So the life its edge
  cuts is what counts. What its flat, its hilt or its point takes is counted apart, and never as a gain.
- **A look names faults**, by [the recipe](../recipes/skill.md). Each is mended, or shown by a measurement to cost nothing and written down.
- The slash he has stays his until step 5. The new one is a variation beside it, which no character has.
- Each change is committed on local main with the checks of `AGENTS.md`. No push.

## The steps

### 1. Can his body do it?

30 in the air, no foe, half standing and half walking, beside today's: how far his hips and chest turn, how high the hand winds up, how fast the edge goes and how square, and whether he falls.

*Goes on if* the hand winds up over the shoulder, the chest turns back at least .5 rad over the ground through the cut, the edge is within its 37 degrees over the middle half of at least 9 cuts in 10,
and he falls surely no more. *Stops* after three reworkings, each for a cause seen in a trace.

### 2. The motion, by hand, and its look

From how a person cuts: the hand up over its shoulder and the blade back, hips and chest turned with it; they turn back first and the arm follows; the edge goes through and on past the
opposite hip; the trunk stays upright. Its poses and times change first, thrown by the code there is (`cutExecutor`), which leaves the legs to the
walk. Where step 1 shows the turn needs the hips brought round by the feet, that is added to it as a setting, which today's slash leaves unset and plays the same.

*Goes on* once the look names no plain fault, or after three reworkings: what is open then is measured in step 3.

### 3. Does it do more?

200 throws of each at a Warrior, half standing and half walking, the same starts, old beside new: the life the blade takes, and what the blade met.

*Goes on if* its edge cuts surely more life a throw and he falls surely no more. Else it is mended, twice at most, each time for the cause that costs most, and read on new starts. *Stops* after that.

### 4. Its timings: left for later

Not done here, by the owner's word of 31 December: tracking will change what its best timings are ([the strikes' plan](2026-12-29-strike-aiming.md)), and they are read once it tracks.

### 5. Is it better than the one he has?

By the hub, the new in place of the old, on the same starts: 144 of the Crypt, by runs won and then the time to clear, and 144 bouts against himself, by score.

| Read | Then |
| --- | --- |
| surely better in one, not surely worse in the other | he has the new one, at its measured price; the old stays to be picked |
| surely in neither | he has whichever has fewer faults open; the other stays to be picked |
| surely worse in either | he keeps the old one; the new stays to be picked, and the approaches say why |

**What is judged here is a swing that does not track.** Lost, it says nothing against one that does.

## How it ends

In one of three ways, each written up in [weapon strikes](../approaches/weapon-strikes.md) with its figures, each look's words and any fault still open, and this plan deleted:

1. He has the new slash.
2. It stays to be picked, and he keeps the old one.
3. It stopped at step 1 or 3, and nothing new is in the game.

**He may have it and it still not be finished**: where a fault is open, or where the throws that did little are not put to causes that cover most of them, the approaches say so and name the next
thing to mend.
