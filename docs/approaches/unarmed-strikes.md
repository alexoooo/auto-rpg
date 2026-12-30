# Unarmed strikes

**Where it stands.** The Warrior throws two punches, `straight-punch/moving` and `straight-punch/head`, and
[the low swing](#the-low-swing-at-an-exposed-surface) at standing and fallen opponents; the Rogue and the Skeleton
throw the moving punch. No punch is thrown at a downed foe.

## The straight punch

**Where it stands.** Each punch is a stroke authored apart from the legs with a learned steer on the arm, begun as the
bodies meet and from close in. Either alone wins about as often as the other (89.2 and 89.3% of 300 bouts, 92.0 with
both).

**Works**

- **A strike made apart from the legs** (`e6ac1afc2`), its steer trained on blows thrown walking (`c6f963ccb`), its window
  where fighters stand (`2c10a7fbe`), the walk asked into the blow (`e29d81e7d`). *Shown.*
- **A punch begun as the two bodies meet** (`from: "meeting"`, `99a899804`): 90.0% of 300 bouts for 71.0. *Shown.*
- **Begun from closer in and further to its side** (`from: "close"`, `f04572d98`): +9.3 ±6.6 in a hundred over four
  fighters. *Repeated.*
- **Ended once its fist has slowed, not on its clock** (`ends: "slowed"`, `3cde67a0d`): falls .35 a bout for .49, wins
  level. *Shown.*
- **A small copy of its network** (one layer of 64, 6.5 KB for 328; `7cd11c722`, `e6953f3fe`) wins as often: −.2 ±3.3 in a
  hundred over two setups. One setup alone read −3.8 and the other +3.3, so a copy is read on both. *Shown.*
- **What its network adds**: without it a throw deals .132 HP for .213; most of the rest is mass behind a fast fist, and no
  one joint gives it. *Shown.*

**What bounds it**

- **The ground.** In the .1 s a blow takes, one foot's push moves him .6 cm, and the push trades against the trunk's hold
  (`99db4d419`, `afd34302a`). A gain has to be speed he brings: a chest that goes 4 cm on in the first .1 s goes with
  1.54 ±.27% of a life more, and 15% of his punches do. *Counted.*
- **The arms.** Of 1,520 moving punches 49% reach the body, 23% an arm alone and 28% nothing. The arm moves 13 cm between
  the throw and the touch, so where it is seen foretells little. *Counted.*
- **From over 1 m half are thrown as the two part**, and 63 to 70% of those deal nothing. *Counted.*
- **A fresh throw's wind-up is its speed**: with the arm truly held it peaks at 5.3 m/s for 7.9. *Shown.*

**Does not work, and why**

- **No gate on a poor punch, and no other window, has paid**: further out −19 in a hundred, held until the trunk is
  unwound −8. Under 1 m he loses life with no strike running and gains while one runs. *Shown.*
- **No clock, trunk or leg setting has paid either**: thrown by the body's state, the free hand held at the guard, the
  spine uncurled, the trunk leant from the hips, let go sooner, the walk asked for more, a free choice of the next
  punch. *Repeated.*
- **The drill orders these backwards**: it throws one punch from upright at a foe that does not hit back. Judge a punch on
  moments of fights. *Shown.*
- **A lead counted on fights is mostly the moment, not the punch**: read what was dealt just before the throw beside it,
  and take errors by bout. *Repeated.*
- **An aim that weighs every part plays level** (`telling`, `edc548baa`): it still scores the body's named parts. *Shown.*
- **A controller tuned to one strength or speed cannot use more of either** (`94a3f567`, `b21d6687`), and a light body
  cannot meet a mass-scaled bar by speed (`0c3b4599`). *Repeated.*

**Not yet tried**

- **A punch at whatever is there**, not at a named part of the body.
- **The moving punch's own motion**, by speed he brings into it: a step in first, then the throw.

## Measuring a strike

- **A profile the Mind fights by needs about twenty times sparring's 480 starts**: on 480 the draw decided whether two
  Warriors fought at all (`54dc338cc`). *Shown.*
- **A setting read on twelve bouts is noise**: the best of several read 10.95 landed a bout-minute on its choosing bouts
  and 5.97 on fresh ones (`8f55482d5`). *Shown.*
- **Beyond 1.5 m between roots a 3 s fight reading reads the walk in, not the strike** (`73cd53002`). *Shown.*
- **A strike's first runs in fights read a change as its fights do, at half the error in a quarter of the time**
  (`0adeba08e` to `5511d7d0b`). *Shown*, on one skill.

## The kick at a standing foe

Every front kick is gone (the last at `c2696e8de`). What they taught:

- **A skill on one foot reads its feet every step.** Read once, the soles' outline went stale and every kick stalled in its
  transfer: .590 of bouts for .024 (`0b6886eac`). *Shown.*
- **A strike that holds the legs gives them back to balance when it is knocked, and the set-down is balance's own catch**:
  103 of 217 falls began with a blow in the weight shift; released, none (`6a339ee8f`). *Shown.*
- **A drive is aimed level at the mark and searched on blows on the mark alone** (`effcac59c`): paid for any damage, a
  search sweeps the leg up. *Shown.*
- **The drill's falls are not the fights'**: a forward lean cut the drill's from 10 to 2 of 32 and left the fights'. *Shown.*

## The low swing at an exposed surface

**Where it stands.** `low-kick/swing` is the Warrior's one low attack, at a standing leg or a fallen body: the foot
folds back, sweeps forward and returns under the hip, asking for contact into whatever surface it first crosses
([the shared sweep](../../src/skills/perception/sweep.ts)). It costs falls and wins more: without it he falls .36 a
bout for .45 and wins 84.3% for 90.0.

**Works**

- **Drive past the crossing from the supporting sole** (`a7d82ee07`), walk to mass at the toe's driving height, not to a
  bare extremity (`fc2632479`), and slow only for the last steps (`fallen: "gap"`, `6061fbaa6`). *Shown.*
- **A kick carried to its blow must wait for its standing foot to land and hold the trunk throughout** (`landed`, `trunk`,
  `f5c6af9be`): 7% of those that reach the blow fall, for 25. *Shown.*
- **The body stood over the sole's own middle, its toes' share in** (`d9bfad9d9`): 46 of 48 crypts won for 40. *Shown.*
- **Beside a fallen body, travel limited to the radius the walk accepts, and the foot given back as soon as the sole loses
  its balance point** (`d92c8121a`): untouched falls 14 for 22. *Shown.*
- **A place beside a fallen foe is held while it is good, and no harder.** Not let go for a limb (`4e6c37652`), nor for a way
  with less room (`ab86808d3`): 128 of 144 crypts won, then 119, then 107. *Shown.*
- **A step in that ends as its foot lands** (`3eb7ca4ec`): steps in cut in the air .36 a start for .74. *Shown.*
- **Stuck by a wall, two causes**: a weight shift onto the foot by the wall never ended (`df3cba50e`), and a hand pressed in
  at a joint of the Crypt's walls was held there (`229c00573`). With both mended none of 24 starts froze. *Shown.*

**What it pays**

- **By how near his place he begins it**: .11 of a life within .3 m of it, .047 over .5 m off, and walking on pays no more
  a second. A walk to a kick is mostly its start, and he is slow because he goes sideways or back. *Shown.*
- **A standing foe pays three times a fallen one a second**, and waiting for a fallen one to stand would not pay. *Shown.*
- **By what it meets, which the part it is sent at does not foretell**: trunk or head 15.8% of a life, a thigh 5.7, a
  shank or arm 3.0. *Shown.*

- **Its foot stepped back to where it stood** (`homes` .2, his default), while the body, falling about the standing foot, would be within .2 m of
  the line between the two. The balance counts a foot the drive left out ahead as one that holds him and presses it down there: it had stood on
  clear ground 96 times in 100 and came down on the body 66, where he fell 7.3 times in 100 for 2.6. Falls .49 a start fewer at a lying skeleton (.30 to
  .68, 384 starts), .37 a run in 288 crypts (about .16 to .58), time level (1.6 s sooner, 9 sooner to 6 later), 192 of 384 bouts. Always stepped back,
  before it stood so well (`b207cee32`), it fell more in fights. *Shown.*
- **Begun only where he would come to rest near the line of his feet** (`rests` .07): his capture point within .07 m of that line, or he goes
  on settling at his place. Of 5,360 kicks in 576 crypts .15 were given up as the weight went over, 1.5 s each, with a fall after .15 of them for .02 of
  the rest. Of the tenth begun with that point furthest off, over .12 m, .78 were given up, half of all that were; of the tenth begun fastest .25. Falls
  .47 a run for .76 on 288 new crypts (.10 to .49 fewer), 3.5 s less of them down (.6 to 6.4), 6.1 s sooner (13.1 sooner to .9 later), 144 of 144 won for
  141; on the 144 starts asked first .44 for .69, and .48 at .10 m. Against himself .27 falls a bout for .25. *Shown.*
- **The outline of both soles in place of that line** told nearly nothing: .12 of kicks still given up, on 24 starts. *Read, not shown.*

**Does not work, and why**

- **Forecasting the swing as far as the foot really goes** (`fb15a8a06`): fewer kicks met nothing, but he stood nearer, his
  leg on the foe before it drove: 36 of 48 crypts won for 44. **A place where the kick meets the heaviest part**
  (`fa4fc56a0`, `96a94e001`) won no more either. *Shown.*
- **The swing forecast is not the swing thrown.** .07 s into 2,461 drives begun clear, the toe is .04 m up, .27 ahead of the standing sole and .23 to its
  side, for a forecast .27, .54 and .18: he stands crouched, and the foot, begun at .15 m for .30, skims the floor, where hands and forearms lie. What a kick
  first meets decides what it takes: the upper trunk .37 of a life, 1 in 10 of them; a head .10, a forearm .10, a hand .08, a foot .05; nothing, 1 in 10.
  From how all lay as the drive began, the forecast names that part in .25, the foot's mean path in .41. *Counted.*
- **That mean path as the forecast**, alone or with a place whose swing meets the trunk looked for first, and such a place by today's forecast: .10 to .12 of
  a life a kick for .11, 70 to 73 s for 67, on 24 starts each. Knowing the part better does not have him meet a better one. *Read, not shown.*
- **The leg lifted higher in its fold** (`chamberLift` 1.25 for .95): 10 of 14 won. *Read, not shown.*
- **At a standing foe the step in before the kick is what loses**: −6.1 ±2.4% of a life each for +.93 ±.35 of the rest.
  *Counted.*
- **Its falls are on the way to it**: with the foe up 1.2% of those walks end in a kick and 11% down. Kept for a fallen foe
  (`foe: "lying"`) it moves the falls elsewhere and lessens none. *Repeated.*
- **The foot passes outside the point it is aimed at**, .08 m to its own side: the drive is solved once, from the pelvis as
  it starts, and the pelvis then rolls away. Within .1 m outside a kick does .12 of a life, past .2 m .065. Not mended.
  *Counted.*
- **`lean`, `ahead`, and a Mind made to carry every kick through** each cost the blow or the bouts. *Shown.*
- **Driven .32 m past its target after a fold of .18 s, stepping in beside its foot and following it down**, it is the record's own now: over 432 Crypt starts
  6.3 s sooner (13.3 sooner to .8 later), .18 fewer falls (.42 fewer to .06 more), nothing worse in bouts. *Shown* not to harm.

**Not yet tried**

- **The way to a kick, walked under the state value's leaf or run**, where about half such fighters' falls come.
- **The kick's outcome refitted under that leaf**, where it is thrown 1.4 times a bout for −2.3 ±1.5% of a life.

## The low kick at a lying foe

The stomp and `low-kick/front` are gone. *Worked*: a window read at the target's height and drawn in to what the leg
reaches there (`d667c9199`); a transfer that ends where the kicking foot would catch the body (`715de39e1`). *Did not*: it
failed at its aim, not its energy, and the clear ground beside a body is past where the leg reaches a flat trunk. *Shown.*

## The head punch

**Works**

- **The head pays**: it takes twice a blow's damage (`c269aae7b`). It pays where no other strike would be thrown and
  nothing in a trunk punch's place (`b1f6a40cc`). *Shown.*
- **Its arm let go sooner and its rear hand held firm by the face** are its largest gains: 65.4% of mirrors for 58.5
  (`f5a5152bd`, `5511d7d0b`). *Shown.*

**Does not work, and why**

- **It has no room chest to chest**, where the forearm stands upright against the chest. *Shown.*
- **It pushes the body aside, and its falls come from there**: ended under .3 m/s aside 1.0% fall within 2 s, at .6 to .9
  19.6%. The speed is made in one walking step, mostly by the foot opposite the punching hand. *Counted.*
- **He doubles over in a run of punches, and most of its falls follow**: 18 of 24, where 8% of steps lift with the trunk
  over 45°. The bearing hip lets him go, and he is left bent over a straight leg. *Counted.*
- **The fold mended wins no more** (`dc88f505b`): folds .85 a minute for 8.34, falls .20 a bout for .26, wins 88.0% for
  92.0, as he loses the forward lean his damage comes from. *Shown.*
- **What a drill or a fight moment deals does not carry into fights by itself** (`014ad0b7b`, `a2f989574`), and nothing
  recorded at the pick tells a throw that lands from one that does not (`e101ea955`). *Shown.*

**Not yet tried**

- **A stroke that does not push the body aside**, or a step under it begun by the foot on the punching hand's side.
- **The trunk held upright by the hips through a walk's step under a punch** (`WholeBodyAsk.turn`).
- **A shoulder and hip turn into the blow.**
