# Weapon strikes

**Where it stands.** The weapon blow in the game is the club swing at the head
(`club-swing/head`), held out 29 of 30 (`9ef3f183`,
`fbd33453`); the buckler's part is its ward, under Guarding. Not yet: it takes 1.9 s to
land, most of it footwork; open-loop blows miss from another start or on a moving target; and the
sword strikes by the thrust alone, because a swung cut fails on its edge.

**A two-handed weapon** waits for an item that says it takes two hands, the second hand closed on its haft, a guard for it, and `both` as a third
place for a record beside `front` and `back`. Two things alone were fitted from fights with a weapon in hand: what a foe with a club or a sword
costs, and what the club swing at the head brings.

**Works**

- **The club swing at the head holds out 29 of 30**: a graded score holding the form, footing and facing set before
  the windup, then CMA over several places at both rates (`9ef3f183`, `fbd33453`).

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
- **A swung sword cut fails on its edge's orientation, not on speed**: the grip lays the blade
  square to the hand (`13ad8999`, `9ca0a63d`). The thrust is suspected of failing on the same
  grip. *Suspected.*

**Not yet tried**

- **A faster swing at the head by fewer or quicker steps.**
- **A steer inside the stroke for a moving target.**
