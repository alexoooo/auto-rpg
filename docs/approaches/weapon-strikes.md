# Weapon strikes

**Where it stands.** The club swings at the head (`club-swing/head`), held out 29 of 30 (`9ef3f183`,
`fbd33453`); the sword thrusts, and slashes at whatever its path meets (`sword/slash`, `d219022cc`); the
buckler's part is its ward, under Guarding. Not yet: the club's swing takes 1.9 s to land, most of it
footwork; it misses from another start or on a moving target; and a slash takes less than half of what a thrust does.

**A two-handed weapon** waits for an item that says it takes two hands, the second hand closed on its haft, a guard for it, and `both` as a third
place for a record beside `front` and `back`. Three things alone were fitted from fights with a weapon in hand: what a foe with a club or a sword
costs, what the club swing at the head brings, and what the slash brings.

**Works**

- **The club swing at the head holds out 29 of 30**: a graded score holding the form, footing and facing set before
  the windup, then CMA over several places at both rates (`9ef3f183`, `fbd33453`).
- **The slash clears the Crypt sooner**: a Warrior with a sword and an empty off hand, 144 starts with it and without, 95 in 100:
  97.4 s for 111.3 (-13.8 ± 7.6), 141 won for 134 (+.049 ± .049), .71 falls for .92 (-.22 ± .23). Against himself it is not surely
  either way: a score of .563 for .493, .563 and .528 in three plays without it (`d219022cc`). *Shown.*
- **A cut written by hand brings its edge round**: two poses of the arm and trunk, wound up and at its end, each joint asked
  only for what it can follow, the legs left to walk. In the air the edge led within its 37 degrees in 30 of 30 throws, its middle at
  10 m/s, a throw worth about three punches or more on a bare chest, and nobody fell (`ba8109a13`, `0d8eb812e`). *Shown.*
- **More across than down**: coming down steeply it met upright forearms, upper arms and thighs on the flat, edge first in 8 of
  100 throws from anywhere; going across, in 27 (`0d8eb812e`). *Shown.*
- **Its path is foretold from his own joints and masses**, his body giving way to the swing: before that the blade went up to .3 m
  off. Over 200 throws it met the part foretold, edge first, in 51, and the part nearest the blade in 31 (.100 ± .031
  more often); 75 met edge first, 122 blunt, 3 nothing (`0d8eb812e`, `9b576feb4`). *Shown.*
- **A guessed blow is priced by its edge or its point**, not as a blunt one: he thrusts 2.65 times a bout for .83, and scores .462
  against himself for .417, .497 and .431 without it (`beb0f8f85`). *Shown.*

**Does not work, and why**

- **A blow that tracks a declared path carries a tenth of a swing's energy**: 2 to 7 J
  (`456313f3`, `80e47c7c`, `30a776e0`). *Repeated.*
- **An open-loop swing works only from the start it was searched from**: 1.5 cm of foot took one
  at the head from 96 to 63 J (`9ef3f183`); searched at one rate, it misses at the other (`a6e778e2`).
  *Repeated.*
- **An open-loop blow strikes where the target stood when it committed**; walking in, the club
  mostly meets the head with the shaft (`ac95c74d`, `7ed3c982`). *Shown.*
- **The swing at the head's time is its footwork's steps, not its footing**: 1.36 of its 1.9 s at a 1 m gap.
  Placing within 8 cm cut the footwork from 2.0 to 1.6 s without landing more; without its footing
  the swing lands 1 of 16 (`c460c637`, `f61dd813`). *Shown.*
- **A sword swung as a club fails on its edge's orientation, not on speed**: the grip lays the blade
  square to the hand (`13ad8999`, `9ca0a63d`), so the wrist has to bring the edge round, as the slash's does. *Shown.*
- **A slash takes less than half of what a thrust does**: over 144 bouts against himself, foes standing, .031 of a life for each of 1,335
  thrown, for .077 for each of 720 thrusts. Life was taken while it ran in 57% of the slashes, more than a twentieth of one in 16%, and
  in 84% and 31% of the thrusts. *Counted.* In three bouts watched blow by blow the slash's worst wounds were of its tip and its
  edge's were next to nothing; in three before them its edge took .40 to .66 hp from forearms and hands. That it is
  mostly met by a guarding arm, and seldom edge first, is *Suspected*.
- **What the hub says a strike with a weapon touched is wrong** ("a run with 1 s of the fork left": the slash 73% on nothing, the
  thrust 94%): a held item's blow is kept by its region, "edge" or "tip" (`research/rollouts.mjs`), and looked for by the limb's
  name (`research/skills/fight-runs.mjs`), so only the hand's own touches count. Its gap and the prices fitted read all the life dealt,
  and are not touched by it. *Shown.*
- **Its measured price is not shown to be better than the guess** (`0beba2e88`, 3,250 forks): the Crypt 3.3 s sooner, ± 7.7, but the
  hub's reading of a fight's next 6 s .016 ± .009 behind (standard error). He has the measured one. *Shown.*

**Not yet tried**

- **A faster swing at the head by fewer or quicker steps.**
- **A steer inside the stroke for a moving target.**
- **What makes most slashes take little in a fight**, read from what the edge meets and how: the first thing to do for it.
- **A low cut** for a foe lying down, **a cut back the other way** after the first, a level and an overhead one: each a new
  variation of `sword`, its own angles and the same code.
- **The slash with a buckler, or in the left hand**: he may pick it there, and neither has been played.
