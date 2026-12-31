# A sword stab

**For the owner to read before anything is built. Not begun.** The Warrior with a sword and an empty off hand, at a foe in front of him. One attack, one plan: it leans on no other.

## What was asked for

These are the owner's words, and the whole of what "done" means. They open the hub task as its `requirements`.

1. "i do want new motion for the slash and the stab"
2. "it shouldn't just be a pre-recoded motion, it needs to track the target and adjust accordingly -- it needs to be a dynamic motion"
3. "the strike being a motion (the "what") with several variations, and then it picks among those (the "how") is what i want"
4. "i don't want strike targetting to be body part specific." "i want strikes to work in a general way, without any hard-coded assumptions like this"
5. "stab damage is fine too, but it would be good to separate stab vs slash": it wounds with its point.

And it must look like a stab, checked in the game first, as was asked of the slash. The strike does not control locomotion.

## What a good stab looks like

*For the owner to correct. This is what I and the reviewer hold the frames against.*

- **Draw**: the hand comes back beside the ribs, and the point is already on its line to the foe. The blade does not droop.
- **Drive**: the hips and chest turn the shoulder forward and the arm shoots out straight behind the point. His weight goes **into** it.
- **Point first**: hand, blade and point run along one line, so it goes in and not across.
- **After**: the hand comes straight back to guard.
- It comes off a walk as well as from a stand, with no stop to get ready.

## What there is today

**It is broken too.** I watched four of today's stabs in the game on 2026-12-31, one fight, from the side:

- He leans **away** as the arm goes out, chest and head going back. In the first his head is thrown right back.
- The hand drops to the hip and pushes out low, with nothing of the body behind it.
- In the first he stands with the sword held out for about half a second before he drives. The code asks for .53 s of standing quiet each time.

Measured earlier, 101 stabs in 24 bouts (`952d128a1`): 20 went in and did 83% of the damage. 31 touched him too far from square, 22 met him with the blade's side, 8 met his sword and 20 met nothing. The point goes in only within 37 degrees of
square, and about 5 J is nearly as deep as counts. So it needs aim and not force.

It is aimed at the trunk by name, and its schedule was searched on 3 November on the body of that time. It stays in the game to compare with.

## The steps

### 1. It looks like a stab

The motion is made from the line the point travels, with the arm's angles worked out from it each step. The moving punch is thrown that way already, on the walk (`MOVING_THROW`), so its code is tried first, with the sword's point
in place of the fist.

I watch it in the game myself, standing and walking in, on a foe and at nothing, from the side and the front. Then someone who did not make it answers the hub's question from its strips: would whoever asked for this know it as what they asked for?

**Nothing else starts until both answers are yes.** There is no number of tries after which it goes on anyway. The frames go to the owner then, and the owner's no puts it back here whatever was said before.

### 2. It picks its line, and it tracks

- **Picks**: as he draws back it works out what several lines, higher or lower, more from the left or the right, would meet on the foe as he is, and takes the one whose point would do most: a surface that faces the point with no arm or sword before it. Never a named part.
- **Tracks**: the point stays on that place as the foe moves, until it lands.
- **Lets go**: where no line would go in any more, he drops it before the arm drives.

Looked at again in the game, by me and by the reviewer: a foe who stands, steps aside, walks past, crouches or is getting up, and the highest, lowest and widest lines. Every one must still look like a stab.

Measured by throws at those same foes, beside the same stab with its choice and tracking off, and beside today's: how often the point goes in, and the life the **point** takes, the blade's side counted apart.

*Goes on* once it visibly follows a foe who moves, and its point goes in more often than with both off and more often than today's.

### 3. Fights

Only now. By the hub, the same starts with it and with today's stab: bouts against himself, and the Crypt.

- **Better, or no worse**: he gets it.
- **Worse, or he falls more**: the owner is told so, the cause is found and mended, and it is looked at again.

## When it is done

When every requirement above is shown by frames from the game, and he has it. Otherwise it is **not done**, and the report's first line says what is missing. If I get stuck I say so and stop; the plan does not end by itself.

Anything found on the way that conflicts with the words at the top stops the work until the owner has answered.
