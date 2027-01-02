# He keeps facing his foe through a back step

**Noted 2027-01-01, not begun.** The owner asked for it to be kept track of. The back step is its own skill, so this is its own task of the hub.

## The fault

Seen in one bout of the Warrior with a sword against the empty-handed Warrior, watched in the Arena: twice, for over a second each, the foe
walked round him while he was in a back step and stood 40 to 69 degrees off the way he faced. He could not throw a swing at that angle.
*One bout, watched: how often it happens is not counted.* Left without the back step, the same bout and two others went much the same way,
so it was not what decided them.

## What the code shows

- The back step (`src/skills/locomotion/back-step/index.ts`) asks for a turn toward the foe at 2 rad/s (`SWAY.turn`), which would be enough,
  but only while he sways out and back, 1.2 s.
- He then steps in and stands until 1.65 s, where he is not asked to turn.
- Both feet stay planted while he sways, so what turns is what the hips allow over planted feet. An order of 2 rad/s is not a turn of 2 rad/s.

**What is supposed, not shown:** that the planted feet hold him, more than the time in which no turn is asked.

## To do

1. **Count it** through the hub: over his bouts, how far off the foe is from the way he faces at each moment of a back step, and how much of a
   turn asked is turned.
2. **If the stand after is the cause**, he is asked to face the foe through the whole of it. **If the planted feet are**, he lands the lead
   foot's step in already turned to the foe, as a walking step is ([the turn's plan](2026-12-26-turn.md)).
3. **Or he lets it go** once the foe is further round than he can turn, and walks.

**Done when** he ends a back step facing his foe at least as well as he does when he walks, falls no more often in its drill, and wins no fewer
bouts.
