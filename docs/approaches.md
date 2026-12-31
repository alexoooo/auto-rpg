# Approaches

What each approach has done and has not, and why, by area:

| Area | |
| --- | --- |
| [travel](approaches/travel.md) | the run, the walk, where the feet go |
| [standing up](approaches/standing-up.md) | the ways up from the ground |
| [unarmed strikes](approaches/unarmed-strikes.md) | the punches, the low kick, how a strike is measured |
| [weapon strikes](approaches/weapon-strikes.md) | the club swing, the thrust, the cut |
| [guarding](approaches/guarding.md) | the ward, the cover, the back step |
| [the Crypt](approaches/crypt.md) | what made the empty-handed Warrior clear it sooner, what did not, how a change is read there |
| [minds](approaches/minds.md) | what a Mind is after, how it prices and searches, how one is measured |

A finding names its cause, its deciding numbers and its commits (`git show <commit>` reads the story), and
one a later reading contradicts is replaced. *Repeated*: shown three or more times. *Shown*: once or twice,
plainly. *Counted*: from what was recorded, with nothing changed. *Suspected*: the cause inferred.
Every reading in full: `git show 50587ec9e:docs/approaches/<area>.md`.

## What is broken

What the skills do wrong in the game as it stands (read 2026-12-24).

- **Both punches aim at a named part of the body** and not at what is in the way, and 28% of the moving punch's touch nothing
  ([the straight punch](approaches/unarmed-strikes.md#the-straight-punch)). The owner wants a straight one and a high one, told apart by motion and height.
- **The head punch pushes him aside and folds him over**, and most of its falls follow ([the head punch](approaches/unarmed-strikes.md#the-head-punch)).
- **The low kick**: of 12 tries in its drill 7 landed and 2 fell, on the way to it. He still wins no less with it
  ([the low swing](approaches/unarmed-strikes.md#the-low-swing-at-an-exposed-surface)).
- **The low kick is given up before it swings** in 6% of the Crypt's kicks, his weight not over the standing foot within the second it is
  given: .8 s a run. Over all he begins there, these too, a kick takes .12 of a skeleton's life.
- **Knee spring does not come up off bones**: with a skeleton's body under him it stands him up in .38 of its tries for .62 on bare floor, and
  .18 with a wall as well. Tried again and again there it has kept him down up to 78 s, going round between its curl and its peel: 10
  times in 34 s on one start, and 28 peels stalled in 78 s on another ([standing up](approaches/standing-up.md#standing-up)).
- **The back step** is caught between steps when asked again and again: 13 of 21 of its drill's trials pass. Its worth in fights is unread.
- **A step going round the standing foot is asked metres aside** early in its swing, 226 of 27051 steps by .5 m or more. Mended (`4e69e6d6c`) it
  saved no falls that show: at most 3 in 100 such steps, 6 in 100 of the falls after them. So it is not worth taking up again for the falls.
- **Balance under a push** stops and settles short: 31 of 128 trials pass, none falls.
- **A Warrior with a sword or a club and the other hand empty mostly punches.** With the club he only punched, one bout against the still opponent.
  With the sword he thrust now and then, one bout against that opponent and one against himself, and his point went in three times. A blade's blow is guessed
  as a blunt one (`blowLife`), so his Mind takes a thrust for no better than a punch. With a sword and shield he uses the sword.
- **The woman, the skeleton and the reptile, empty-handed, did not beat the still opponent** in 90 s, one bout each. They were never developed.
- **The woman and the skeleton under their own Minds do not get up** from the back or the front, one throw each way and 20 s
  to rise in; from a side both did. The skeleton's Options run by rank had it up each way in 10 to 15 s, the woman's in 8 to 17.
- **A skeleton laid limp on bare floor and then let go gets up about half the time**: 11 of 20 from its back within 30 s, 6 of 20 from its
  side. Those that rise take about 7 s and most of the others never leave the floor. A bandit, on the man's body, was up in 5 s in 20 of 20.
