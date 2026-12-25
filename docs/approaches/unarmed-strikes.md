# Unarmed strikes

**Where it stands.** The Warrior throws two punches, `straight-punch/moving` and `straight-punch/head`, and
[the low swing](#the-low-swing-at-an-exposed-surface) at standing and fallen opponents; the Rogue and the Skeleton
throw the moving punch, the first strike the owner accepted in a fight (`8f55482d5`). No punch is thrown at a downed foe.

## The straight punch

**Where it stands.** The Warrior throws `straight-punch/moving` and `straight-punch/head`, each a stroke
authored apart from the legs with a learned steer on the arm. Both begin as the bodies meet and from close
in. Either alone wins about as often as the other (89.2 and 89.3% of 300 bouts, 92.0 with both).

**Works**

- **A strike made apart from the legs** (`e6ac1afc2`), its steer trained on blows thrown walking (`c6f963ccb`),
  its window where fighters stand (`2c10a7fbe`), the walk asked into the blow (`e29d81e7d`). Half its landed count is the Mind valuing the
  life it takes over the life it loses (`aee4b6342`). *Shown.*
- **A punch begun as the two bodies meet** (`from: "meeting"`, `99a899804`): 90.0% of 300 bouts for 71.0. *Shown.*
- **Begun from closer in and further to its side** (`from: "close"`, `f04572d98`): +9.3 ±6.6 in a hundred over
  four fighters; he is shut out to the side 1.6 times a bout for 5.8. *Repeated.*
- **Ended once its fist has slowed, not on its clock** (`ends: "slowed"`, `3cde67a0d`): falls .35 a bout for
  .49, wins level. *Shown.*
- **Its network is a copy of the one trained, one layer of 64 units, 5,322 numbers in 8 bits** (both punches,
  `7cd11c722`, `e6953f3fe`; the trained ones are `git show 9a0c4bfec:assets/skills/strikes/straight-punch/moving.bin` and
  `head.bin`): 6.5 KB for 328. Over two setups, 600 bouts beside 600 on the same starts, wins −.2
  ±3.3 in a hundred, falls +.03 ±.06, compute 3.6 times the no-op's for 3.7. It gives 78% of the network's pushes. One setup alone read −3.8 and the
  other +3.3 (±4.6), so read a copy on both. 32 units (73%) deal a tenth less a throw. *Shown.*
- **What its network adds**: without it a throw deals .132 HP for .213. An elbow drawn back wins a third of that
  back (`e7c0c088b`, deleted); the rest is mass behind a fast fist, and no one joint gives it. *Shown.*

**What bounds it**

- **The ground.** In the .1 s a blow takes, one foot's push moves him .6 cm, and the push trades against the
  trunk's hold: weighed to either side he deals 1.5 to 2% of a life less in 2 s (`99db4d419`, `afd34302a`).
  A gain has to be speed he brings: a chest that goes 4 cm on in the first .1 s goes with 1.54 ±.27% of a life
  more, and 15% of his punches do. *Counted.*
- **The arms.** Of 1,520 moving punches 49% reach the body, 23% an arm alone and 28% nothing. The arm moves 13 cm
  between the throw and the touch, so where it is seen foretells little, and a 5 cm bow round it clears 3
  punches more in a hundred. *Counted.*
- **From over 1 m half are thrown as the two part**, and 63 to 70% of those deal nothing. *Counted.*
- **A fresh throw's wind-up is its speed**: with the arm truly held it peaks at 5.3 m/s for 7.9. A tracking
  controller never reached a person's 6.8 m/s, its lag being the stroke. *Shown.*

**Does not work, and why**

- **No gate on a poor punch, and no other window, has paid**: further out −19 in a hundred, held until the trunk is
  unwound −8. Hips turned off the foe, his own punch under way and the part aimed at do not make a punch poorer;
  under 1 m he loses life with no strike running and gains while one runs. *Shown.*
- **No clock, trunk or leg setting has paid either.** Each was read on 2,123 moments of fights and taken out: thrown by
  the body's state and not the clock (level at best), the free hand held at the guard, the spine uncurled or the
  legs braced for less, the trunk leant from the hips, let go sooner, the walk asked for more or gone on through it,
  a free choice of the next punch (−1.49 ±.39% of a life). He leans back 15 to 20° in close whatever he throws,
  and leaning back is not what costs him. *Repeated.*
- **The drill orders these backwards**: it throws one punch from upright at a foe that does not hit back. Judge a
  punch on moments of fights. *Shown.*
- **A lead counted on fights is mostly the moment, not the punch**: read what was dealt just before the throw beside
  it, take errors by bout, and expect prices true throw by throw not to add up to the best run of throws. *Repeated.*
- **An aim that weighs every part plays level** (`telling`, `edc548baa`, +2.2 ±10.6). It still scores the body's named
  parts, and is the default aim of both punches. *Shown.*
- **A controller tuned to one strength or speed cannot use more of either** (`94a3f567`, `b21d6687`), and a light
  body cannot meet a mass-scaled bar by speed: the Skeleton's fist meets .09 to .22 kg (`0c3b4599`). *Repeated.*

**Not yet tried**

- **A punch at whatever is there**, not at a named part of the body. No aim built so far does it.
- **The moving punch's own motion**, by speed he brings into it: a step in first, then the throw.

Each reading in full, with every number: `git show 04d42b003:docs/approaches.md`.

## Measuring a strike

- **A profile the Mind fights by needs about twenty times sparring's 480 starts.** On 480 the draw
  decided whether two Warriors fought at all (91 % of a bout silent against 37 % on its twin)
  (`54dc338cc`). *Shown.*
- **A setting read on twelve bouts is noise.** Replays differ by a third, and the best of several
  read 10.95 landed a bout-minute on its choosing bouts and 5.97 on fresh ones (`8f55482d5`).
  *Shown.*
- **Beyond 1.5 m between roots a 3 s fight reading reads the walk in, not the strike.** Two thirds
  of such forks touch nothing in 3 s; the head punch's reading comes from inside 0.87 m (game
  `73cd53002`). What letting a running Option go costs, read from
  such forks, was 0 for every kind (`884771168`), so the Mind keeps a target a while (`Deciding.keep`) and reads no cost. *Shown.*
- **A strike's first runs in fights read a change as its fights do, at half the error in a quarter
  of the time.** Six changes measured both ways never disagreed (`0adeba08e` to `5511d7d0b`). A
  design of 26 settings only finds what to probe: three that summed to +0.0096 read +0.0007 ±
  0.0019 together. *Shown*, on one skill.

## The kick at a standing foe

Every front kick is gone: `kick/push` on 2026-11-30, `kick/front` on 2026-12-16 (at `c2696e8de`). What they taught:

- **Works: a skill on one foot reads its feet every step.** Read once, the soles' outline went stale and every
  kick stalled in its transfer: .590 of bouts for .024 (`0b6886eac`). *Shown.*
- **Works: a strike that holds the legs gives them back to balance when it is knocked, and the set-down is
  balance's own catch.** 103 of 217 falls began with a blow in the weight shift; released, none (`6a339ee8f`). *Shown.*
- **Works: a drive aimed level at the mark, searched on blows on the mark alone** (`effcac59c`): 11 of 32 on it for
  2, .613 of 288 bouts; the owner: "the kick looks better now". Paid for any damage, a search sweeps the leg up. *Shown.*
- **Does not: the drill's falls are not the fights'.** A forward lean cut the drill's from 10 to 2 of 32 and left
  fights at 3.94 downs a bout for 3.88; holding the centre ahead of the sole, or a softer brake, bought fewer falls
  with fewer wins. *Shown.*

## The low swing at an exposed surface

**Where it stands.** `low-kick/swing` is the Warrior's one low attack, at a standing leg or a fallen body: the foot
folds back, sweeps forward and returns under the hip, asking for contact into whatever surface it first crosses
([the shared sweep](../../src/skills/perception/sweep.ts)). It costs falls and wins more: without it he falls .36 a
bout for .45 and wins 84.3% for 90.0 (−5.7 ±5.4).

**Works**

- **Drive past the crossing from the supporting sole** (`a7d82ee07`), walk to mass at the toe's driving height, not to
  a bare extremity (`fc2632479`), and slow only for the last steps (`fallen: "gap"`, `6061fbaa6`): a hit in 66% of the
  foe's falls for 34. That wins no more by itself. *Shown.*
- **A kick carried to its blow must wait for its standing foot to land and hold the trunk throughout** (`landed`,
  `trunk`, `f5c6af9be`): 7% of those that reach the blow fall, for 25. `middle` (`e1a03c137`) brings the weight back
  between the feet in .54 s for .82. *Shown.*
- **Its outcome refitted on the mended kick keeps the good ones**: +2.1 ±.6% of a life each for −.5 ±.9, begun .33
  times a bout for 1.4, bouts won as often. *Shown.*
- **Beside a fallen body, travel limited to the radius the walk accepts, and the foot given back as soon as the sole
  loses its balance point** (`d92c8121a`): untouched falls 14 for 22. *Shown.*
- **The body stood over the sole's own middle, its toes' share in** (`d9bfad9d9`): the kick had read the foot's box and held him 30 mm
  behind it. On the 48 `wide` crypt starts 46 won for 40, 25 s in gaps over 10 s for 39 (−14 ±11); falls 2.21 a run for 2.69 (−.48
  ±.64) and 300 mirror sides (.223 falls for .217) not told apart. *Shown.*
- **A place beside a fallen foe is held while it is good, and no harder.** Not let go for a limb (`4e6c37652`), nor for a way with less
  room (`ab86808d3`): 128 of 144 crypts won, then 119, then 107. One place for both sides (`fc6f7b56c`): 78 of 96 for 87. *Shown.*
- **A walk to a kick is mostly its start**: .01 to .15 m/s along his way in its first second, .35 after three, and most are over by then.
  Told to face its way (`3eff1b956`) he closes no faster; he is slow because he goes sideways or back. *Shown.*
- **A step in that ends as its foot lands** (`3eb7ca4ec`): steps in cut in the air .36 a start for .74. *Shown.*
- **A kick at a fallen foe pays by how near his place he begins it**: .11 of a life within .3 m of it, .047 over .5 m off, and walking on
  pays no more a second. *Shown.*
- **A standing foe pays three times a fallen one a second**, and waiting for a fallen one to stand would not pay. *Shown.*
- **Stuck by a wall, two causes**: a weight shift onto the foot by the wall never ended, his hips held 2 cm short of it (`df3cba50e`); and a
  hand pressed in at a joint of the Crypt's walls was held there (`229c00573`). Of 24 starts by a wall 12 froze with the second mended
  alone, none with both. *Shown.*

**Does not work, and why**

- **Waiting until he is not tipping back over the standing foot**: before that mend it could not come to pass, and 1,248 of 1,554 weight
  shifts ran out their second (24 of 48 crypts for 40). After it, no gain: 43 won for 46, 2.21 falls for 2.21. Taken out. *Shown.*
- **Forecasting the swing as far as the foot really goes**: he kicks from a crouch, hips behind the standing sole, so the foot is .09 to
  .20 m short of its forecast. Forecast 150 mm shorter (`fb15a8a06`), fewer kicks met nothing (12% for 17%), but he stood nearer, his
  leg more often on the foe before it drove (176 of 499 kicks for 145 of 474), and each did .084 of a life for .107: 36 of 48 crypts
  won for 44 (−.17 ±.15). Taken out. *Shown.*
- **With it, a place where the kick meets the heaviest part it is about** (`fa4fc56a0`): the chest was still met first in 8%, 38 of 48
  won. With the forecast as it was (`96a94e001`), 36 won for 44 (−.17 ±.12), 2.8 falls a start for 2.3. Taken out. *Shown.*
- **At a standing foe the step in before the kick is what loses**: 9% of 892 kicks, 1.2 s to the swing for .2, −6.1
  ±2.4% of a life each for +.93 ±.35 of the rest. *Counted.*
- **What it meets decides what it brings, and the part it is sent at does not foretell it**: trunk or head 15.8% of a
  life, a thigh 5.7, a shank or arm 3.0. All of it is 1 to 2% of a life a bout. *Shown.*
- **Its falls are on the way to it**: with the foe up 1.2% of those walks end in a kick and 11% down; the kick itself
  adds 2.2 ±1.4 in 100. Kept for a fallen foe (`foe: "lying"`) it moves the falls to the back step and the punch's walk
  and lessens none; off by default. *Repeated.*
- **The foot passes outside the point it is aimed at**: .08 m to its own side as it gets there, over .1 in 4 of 10 (913 kicks at a fallen
  foe, 96 crypts, `745f12235`). The drive is solved once, from the pelvis as it starts, and the pelvis then rolls away from the kicking
  leg: about half of it. Within .1 m outside a kick does .12 of a life, past .2 m .065. Of 972 that drove 302 did no harm: 158 met nothing,
  93 of them past .1 m outside, and 82 had the leg on him already. Read only, not mended. *Counted.*
- **`lean`, `ahead`, and a Mind made to carry every kick through** each cost the blow or the bouts. *Shown.*

**Not yet tried**

- **The owner's aim that a bout against the Skeleton ends within a minute**, in three of four: 16 of 110 when last read, a fallen
  foe hit twice in 60 of 262 falls (`9a1547833`).
- **The way to a kick, walked under the state value's leaf or run**, where about half such fighters' falls come.
- **The kick's outcome refitted under that leaf**, where it is thrown 1.4 times a bout for −2.3 ±1.5% of a life.

## The low kick at a lying foe

The stomp and `low-kick/front` are gone (2026-12-01). *Works*: a window read at the target's height and drawn in to
what the leg reaches there, begun in 41.5% of falls stood over for 13.0 (`d667c9199`); a way round the body swept along
the feet's lines, half the trips (`32aa236da`); a transfer that ends where the kicking foot would catch the body
(`715de39e1`). *Does not*: it fails at its aim, not its energy (of 37 that drove 7 met the trunk), and the clear ground
beside a body is past where the leg reaches a flat trunk, .73 to .93 m for .57 to .68. *Shown.*

## The head punch

**Works**

- **The head pays**: it takes twice a blow's damage, and trunk punches decided the fights (`c269aae7b`). It pays where no
  other strike would be thrown (+.0248 ±.0044 a throw) and nothing in a trunk punch's place (`b1f6a40cc`). *Shown.*
- **Its arm let go sooner and its rear hand held firm by the face** are its largest gains: 65.4% of mirrors for 58.5
  (`f5a5152bd`, `5511d7d0b`); the face aim, .05 m under the head's centre, +.006 (`bb3654f6f`). *Shown.*
- **Its network is a small copy**, 6.5 KB (`e6953f3fe`): [the straight punch](#the-straight-punch).

**Does not work, and why**

- **It has no room chest to chest**, where the forearm stands upright against the chest; holding the elbow or stepping in
  landed fewer. *Shown.*
- **It pushes the body aside, and its falls come from there**: ended under .3 m/s aside 1.0% fall within 2 s, at .6 to .9
  19.6%. The speed is made in one walking step, lifted with his weight off the other foot, mostly the foot opposite the
  punching hand (16% end so for 2). *Counted.*
- **He doubles over in a run of punches, and most of its falls follow**: 18 of 24, where 8% of steps lift with the trunk
  over 45°. The bearing hip lets him go, at 8% of what it can give, and he is left bent over a straight leg; a moving
  punch bends his spine and is up again in .5 s. No blow does it. *Counted.*
- **The fold mended wins no more.** The legs braced against what the waist gives and not its whole strength (`dc88f505b`):
  folds .85 a minute for 8.34, falls .20 a bout for .26, wins 88.0% for 92.0 (−8.7 to +1.0), as he loses the forward
  lean his damage comes from. Taken out. *Shown.*
- **What a drill or a fight moment deals does not carry into fights by itself** (`014ad0b7b`), its actor trained again
  included (`a2f989574`); and nothing recorded at the pick tells a throw that lands from one that does not
  (`e101ea955`). *Shown.*

**Not yet tried**

- **A stroke that does not push the body aside**, or a step under it begun by the foot on the punching hand's side.
- **The trunk held upright by the hips through a walk's step under a punch** (`WholeBodyAsk.turn`): a quarter of the folds
  follow moments that miss the most pitching moment. That it is why he folds is *suspected*.
- **A shoulder and hip turn into the blow**, which lookers find missing.
