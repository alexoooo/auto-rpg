# Standing up

**Where it stands.** Fighters rise from hands and knees on toes that bend and a sit-back: the
Warrior stood 32 of 32, median 3.3 s, and none without toes (`13684ff1`). The Warrior, Rogue
and Skeleton hold Knee spring (`kip-up`); each can select Rock up or the earlier stand-up skills. Brace and Flatten start enabled, Land and Regain disabled. The Rogue still
struggles at 480 Hz.

**Works**

- **Toes that bend and the sit-back** (`toes.ts`, ankle dorsiflexion to .8 rad, `13684ff1`).
- **Carry the turn into the push.** Rock up (`8411b1109`) keeps the hands and knees bearing weight, then
  plants both toes quickly, and may not roll back between the turn and the push: 8.92 s down for 9.57
  over 88 held-out falls. In 22 fights the Warrior's seconds down fell from 24.2 to 12.4. *Shown.*
- **Draw the heels clear before pressing up.** Knee spring (`4d53a8b5f`, key `kip-up`) swings the legs over
  a shoulder, levels a low chest, then draws the knees in: 8.12 s for Rock up's 8.90, and 7.09 for 10.17
  with a foe's legs touching his. Knees drawn in too soon tip the body off one shin. *Shown.*
- **Support the turn or the tuck before springing** (`cb1869ee1`), for the lighter bodies. Alone, on the same
  held-out falls (`8e789a587aca`), a failed stand counted 30 s, Rock up then Knee spring: the Rogue 16.79 →
  13.88 s, the Skeleton 15.93 → 14.10; at 480 Hz the Rogue 30.00 (none stood) → 21.60. *Shown.*
- **A roll that goes over the other side next time** gets free of a foe lying beside the body more often:
  not stood in 20 s, 28% to 19% (`3f6c4b31c`). *Shown.*
- **Off his back, turning to the side with more of the ground free**, of walls and of bodies lying, as far as his leg is long
  (`turnRoom`). With a wall nearer than that on the side turned to, 0 of 18 tries went over, for 23 of 23 away from it; with a fallen body
  there 1 of 8, for 13 of 16. Thrown along a wall 88 times 11 of the 12 falls it changes are 2 to 10 s shorter; beside two skeletons 5 of 7.
  *Shown.*

**Does not work, and why**

- **A faster rise does not come from shorter stages or more strength.** The stages wait on balance and the
  joints run well under their strength (`7f3ebcdb`, `1a4cfa67`, `317fbf13`). *Repeated.*
- **Without toes, or by poses alone, none rises**: only a bearing phase carrying the centre of mass over the
  feet does (`63b74deb`, `58f10e91`, `2f7404b8`). *Repeated.*
- **A scripted rise does not carry to other falls**, 1 to 2° away (`415480c6`, `a19748a0`). *Repeated.*
- **A kick from the back into a squat never caught the feet** (`c9208db5e`, 0 of 32), and going straight from
  the push to the toes let the hips sink again (`4e52aeb62`). *Shown.*
- **Knee spring's roll ended as his turn stops, not after 1.65 s** (`1bfb50966`): of 334 rolls off the back 1 of 88 turned under 40 degrees by
  then went over and 86% of 195 past 60, there from .8 s on. But the wait on his side is not idle: reaching at once 67% of 199 went
  over, 42% of all for 57%, and he lay 9.1 s a fall for 8.2 (+.9 ±1.7). Out. Giving up on the back alone is not tried. *Shown.*
- **A roll can loop**, on a foe under him or well clear of one; another leading shoulder does not free him. *Shown.*
- **A rise that leaves him facing away costs more than the lying down**: up within 1.2 m and past 1.4 rad off
  the foe he loses 9 to 13% of a life in 4 s, for .2 to .3% a second lying. Rock up leaves him 2 rad off. Knee
  spring in its place leads without proof (+2.7 ±3.9 in a hundred over 300 bouts), and turning on the spot after
  it is level. *Shown.*
- **Rock up offered beside Knee spring keeps him down longer among bodies**: thrown onto two skeletons 49 times 10.8 s a fall for 7.8, not up in
  20 s 9 for 1; beside them 8.7 s for 7.1, along a wall 6.8 for 6.3. Both rolls offered as well are level: 7.5, 7.4 and 6.3 s. A way up is
  priced from falls on bare floor, and is marked down only by his own failed tries. *Shown.*
- **What a fallen man touches is what holds him**: of 2,967 tries at Knee spring in 528 crypts .62 stood him up touching neither body nor
  wall, .38 on a body, .33 on a wall and .18 on both. In the 19 of 96 crypts lost he lies 51 s for 16. *Counted.*
- **The Rogue cannot press her chest up**: 23 to 27 N m at the elbow for the Warrior's 57; ten stage changes
  stood no more (`bff75d1b`). *Shown.*
- **An assist helps only a feedback controller** (`4ebb4d8d`), Rapier cannot carry a light hinged toe under
  body weight (`15e820ce`), and a one-step contact predictor made no hold (`7c1a2cf9e`). *Shown.*
- **A way up is read in its seconds and share stood**: the life traded in the mirror does not show the seconds a
  body lies down. *Shown.*

**Not yet tried**

- **Knee spring turning to the foe the near way on purpose**; it does so by chance (`kip-up/toward`, begun, held).
- **The learned rise** steering step-up's settings, 62 of 64 on its day's target (`68e9ea71`), deleted unread.
- **A Rogue's rise by a route that does not push up on the arms.**
