# Standing up

**Where it stands.** Fighters rise from hands and knees on toes that bend and a sit-back. The Warrior, Rogue and
Skeleton hold Knee spring (`kip-up`); each can select Rock up. Brace and Flatten start enabled. The Rogue still struggles at 480 Hz.

**Works**

- **Toes that bend and the sit-back** (`toes.ts`, `13684ff1`): 32 of 32 stood, and none without toes.
- **Carry the turn into the push.** Rock up (`8411b1109`) keeps the hands and knees bearing weight, then plants both toes
  quickly, and may not roll back between the turn and the push. *Shown.*
- **Draw the heels clear before pressing up.** Knee spring (`4d53a8b5f`) swings the legs over a shoulder, levels a low
  chest, then draws the knees in: 8.12 s for Rock up's 8.90, and 7.09 for 10.17 with a foe's legs touching his. Knees
  drawn in too soon tip the body off one shin. *Shown.*
- **Support the turn or the tuck before springing** (`cb1869ee1`), for the lighter bodies: the Rogue 13.88 s for 16.79.
  *Shown.*
- **A roll that goes over the other side next time** gets free of a foe lying beside the body more often: not stood in
  20 s, 19% for 28 (`3f6c4b31c`). *Shown.*
- **Turning to the side with more of the ground free**, as far as his leg is long (`turnRoom`): with a wall nearer than
  that on the side turned to, 0 of 18 tries went over, for 23 of 23 away from it. Measured about his feet at first; about his
  hips he is up .73 s sooner (±.54, 390 falls in a corner beside a skeleton), .50 of his turns going over for .44. *Shown.*
- **No flatten where he lies flat already** (`already`: not, the man's default): another .76 s sooner (±.57), 2 of the 390 not up in 65 s for 9.
  With no foe left a way up is worth 0 to him and a flatten a hair more, so he lay on. *Shown.* In the Crypt 8 runs, of
  3,196 falls, ran out of time flattening with all three killed; whether the setting mends each is not known. *Counted.*
  In 1,200 ordinary fights with himself he wins as often (.500) and falls .259 a fight for .250, .280 and .223 over three plays
  without it: no more. *Shown.*
- **Pushing up from his hands and knees where a try begins there**: Knee spring turned him over from there as off a side, and threw him
  flat off what he bore on already, on 10 of 204 falls against himself. The hub found nothing worse in 192 starts of ordinary fights;
  72 crypts each way, 67.5 ± 6.0 s for 72.5 ± 6.1 and .38 ± .16 falls for .57 ± .18, which 72 do not tell apart. On a heap of
  skeletons a try begins there once in 360 throws: what keeps him down there is the turn off his back stalling, 240 of 360. *Counted.*

- **No brace where he can get up** (`able`, `rise.ts`). Felled by a swordsman who stands off, the empty-handed Warrior braced to the end of
  the bout: lying costs nothing there, and rising into reach was priced a hair below it. Against the slash alone, 200 bouts each way, 3 ran
  to the clock for 30 and he was down 2.2 s a bout for 10.8; he wins .265 for .317 ± .048, being finished where he was not before.
  Against himself and the default swordsman no different. Over 96 crypts, 69.5 s for 75.8 (−19.7 to 7.0) and won all for .958, which 96 do
  not tell apart. *Shown.* Played with the change on him alone; fallen skeletons brace less too, and what that does to a crypt is not read.
- **Hands kept apart as he turns over and rises** (`handsApart`, `kip-up.ts`). An arm raised overhead comes in over the head, its hand past the middle of the body,
  so both lay across each other, and a buckler and a sword caught there: in two fights followed he was still down at 60 s, and is up in 3.6 s or less. Nothing else
  came out different: the empty-handed Warrior against the slash was down 3.6 s a bout for 4.1 and scored .175 for .138 ± .019 over three plays of 200; the Crypt
  with a sword, 48 starts each way, .50 falls for .50, won .94 for .92, 94 s for 92 (`a05537b6b`). *Shown.* A buckler with a sword is not played by the hub.

**Does not work, and why**

- **Arms opened wide and turned out to keep the hands apart do not press him up.** Overhead, opened 1.2 rad and turned out as far, they cleared each other, but the
  empty-handed Warrior against the slash was down 18.2 s a bout for 4.4, and 44 bouts of 200 went to the clock for 3 of 100 (`7288f9dc5`, `776c3f0f5`). The
  Warrior with a sword alone had not shown it. Opened .8 and not turned out, they do press. *Shown.*
- **A faster rise does not come from shorter stages or more strength**: the stages wait on balance and the joints run
  well under their strength (`7f3ebcdb`, `1a4cfa67`, `317fbf13`). *Repeated.*
- **By poses alone none rises**: only a bearing phase carrying the centre of mass over the feet does (`63b74deb`,
  `58f10e91`, `2f7404b8`). *Repeated.*
- **A scripted rise does not carry to other falls**, 1 to 2° away (`415480c6`, `a19748a0`). *Repeated.*
- **Land and Regain**, holding the command as he lands and climbing from a crouch by balance alone, changed nothing in the
  Crypt: won .958 of 144 starts with them and without, 89.6 s for 89.7, 1.19 falls a run for 1.15. Deleted. *Shown.*
- **A way up in parts**, a roll onto the front or the back, a step down to hands and knees and a sit-back, each an Option of
  its own, is one Rock up plays through without a pause between. The rolls gained nothing in the Crypt
  ([travel](travel.md)). Deleted. *Shown.*
- **A kick from the back into a squat never caught the feet** (`c9208db5e`, 0 of 32). *Shown.*
- **Knee spring's roll ended as his turn stops** (`1bfb50966`): the wait on his side is not idle, and reaching at once 42%
  went over for 57. Giving up on the back alone is not tried. *Shown.*
- **A rise that leaves him facing away costs more than the lying down**: up within 1.2 m and past 1.4 rad off the foe he
  loses 9 to 13% of a life in 4 s, for .2 to .3% a second lying. *Shown.*
- **Rock up offered beside Knee spring keeps him down longer among bodies**: 10.8 s a fall for 7.8 on two skeletons. A way
  up is priced from falls on bare floor, and is marked down only by his own failed tries. *Shown.*
  Thrown onto a lying skeleton 168 times, the empty-handed Warrior was 2.6 ± 1.5 s longer down with both to choose from, and 9.5 ± 2.6 s with Rock up
  alone, 13 of them still down at the end. *Counted.*
- **The turn off the back curled up further and twisted harder** (`CURL_LEFT`): of 24 sets of its angles drawn at random, the best three were tried again on 308 new falls onto a
  lying skeleton, and all three got him up .6 to 1.0 s sooner; the one kept, .94 ± .37 s, .64 of its turns over for .51. On bare floor, 480 falls, .11 ± .08 s sooner,
  .98 for .86. *Repeated.*
- **The push off the front begun sooner, arms in and knees driven further up** (`WHIP`): of 24 sets of angles and times drawn at random, one was sooner again on new throws.
  As it stands, .53 ± .30 s sooner over five lying skeletons and .43 ± .11 on bare floor, 392 throws each. No more of the pushes bring his knees under him, .76 for .73,
  and .78 for .75 the other way on others: he is up sooner, not surer. The press up from hands and shins kept its own angles (`TUCK`): given the push's, .94 of them rose for .97. *Repeated.*
  On the same 144 crypts he is down 5.0 s a run for 5.5 to 6.8 before; in ordinary bouts he falls .27 times (± .03), as before. 24 more sets drawn about it gave none surely sooner,
  the best .40 ± .83 s over 96 throws.
- **What a fallen man touches is what holds him**: of 2,967 tries at Knee spring .62 stood him up touching neither body
  nor wall, .38 on a body, .33 on a wall and .18 on both. *Counted.*
- **What a wall held was his foot, under its edge** (`addSolid`): thrown down by a wall 86 times, .30 of his turns went over and
  5 falls outlasted 65 s; with the wall sunk in the floor .87 of 81, none past 20 s. Before that was seen, a turn looked to
  need 1.2 m past his feet, and folding his legs, drawing them in and pushing off the wall gained little or nothing. *Shown.*
- **The Rogue cannot press her chest up**: 23 to 27 N m at the elbow for the Warrior's 57 (`bff75d1b`). *Shown.*
- **An assist helps only a feedback controller** (`4ebb4d8d`), and Rapier cannot carry a light hinged toe under body
  weight (`15e820ce`). *Shown.*
- **A way up is read in its seconds and share stood**: the life traded in the mirror does not show the seconds a body lies
  down. *Shown.*

- **Another choice of side for Knee spring's turn off the back, among bodies**, is no sooner: 320 throws over limp skeletons, the nearer side and
  keeping to the other after a stall within .3 s of today's, by his bank 1 s later, always the fuller side 2 s later. *Shown.*
  In a corner beside one skeleton, keeping to the other side after a stalled turn is as slow (.18 s later, ±.42). *Shown.*
- **A shorter curl for Knee spring** in the same corner: cut from 1.65 s to .8 he is up .57 s later (±.25), to 1.1 s .06 later (±.13),
  to 1.4 s .08 sooner (±.10). *Shown.*
- **It is a body under him that stops his turn there**: of the turns that failed, 63% had a body against him and no wall. With trunk and
  leg both on it .24 go over, with the trunk alone .45, with the arms alone .63. *Counted.*
- **What he can tell of a try that will fail did not say what to do instead.** Over a heap of skeletons he fails the same way again
  and again (the Crypt: 163 of 854 falls hold a get-up that pitched him back, the longest 51 in a row). His whip from the front gets
  his knees under him .88 of the time with his chest up as it starts, 1 in 35 with his head the lower; and still on his back as his
  curl ends, he goes over 5 times in 81, on a side by then .75. *Counted.* Thrown on five limp skeletons, 168 throws, none of these is
  sooner: after a failed whip the same side again, the side with more room, the whip again in place, no whip with his head low, a
  whip at a higher rate; pulling himself headward, .2 to .7 s later; and, still on his back as the curl ends, the other side at
  once 1.1 s later (±.6), giving up there 5.7 later (±2.2), 14 never up: the reach that turns nothing over still moves him.
  Pushing his chest up for .6 s of a whip and not .36 was .7 s sooner on the throws it was picked by and .1 later (±.3) on 336 others. *Shown.*

**Not yet tried**

- **Knee spring turning to the foe the near way on purpose**; it does so by chance.
- **The learned rise** steering step-up's settings, 62 of 64 on its day's target (`68e9ea71`), deleted unread.
- **A Rogue's rise by a route that does not push up on the arms.**
- **A kip-up entered with no weight on the trunk.** A man held off the floor by a foot, a forearm and a thigh on a heap reads as on his feet to `GroundReading.onFeet`, which asks no lean, and as down to the Mind's `onFeet` (`rise-memory.ts`), which does. One meaning, with the lean, leaves him lying all the same: the kip-up still refuses him, by its need of the trunk's weight (`onTrunk`) it is thought, untested.
