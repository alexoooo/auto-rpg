# A cheaper proxy for full fights

**Begun 2026-12-06.** The owner: "what i really wan is to have an effective way to develop skills
(and other Mind work)... some curricumum of increasingly difficult tests, that are meant to serve
as a cheap proxy for the full feedback cycle. how do we do this in a simple and general way?"; "i
want this done in a general and simple and systematic way. i don't want any hard-coded
assumptions or hacks"; "deally, i want the drills to reflect what happens in real fights. i am
open to get there."; "i want to unify the drill/rung to be unified into a curriculum that can be
used for fast iteratino of skills development"; "ok so i want to have a cheaper proxy to the full
fights, how far are we to getting there?"

*Status: built, exact, and held to the fights once. A probe reads a change in a quarter of an
hour at half a fight reading's error, on a tree not committed; a design reads many settings in
one playing and says what to probe. On the head punch it found one gain (+0.0092 ± 0.0019) that
its fights (+0.012 ± 0.0039) and its mirror (+0.069 ± 0.016 of win rate, to 65.4%) then told.
After it the punch's settings read level with their neighbours, and a frame fault mended (the
rear hand held firm by the face) read +0.0047 ± 0.0019, its fights +0.0049 ± 0.004 and its mirror
66.4% (+0.164 ± 0.011 over a half). The punch's task closed done on that code (`129558133`): its
rate run +0.113 ± 0.026 a bout over 550 pairs against 5 fighters, the record at 1125. Not done: a loop that runs the
stages by itself, a second skill, a bar read from it (below, each with why).*

## What a change costs to read now

From the hub's record (`hub/log.jsonl`): a probe that looks and reads no fights took 95 s at the
median (93 of them, the longest 438 s); a measure with its fights read took 784 s at the median
(59 of them, the longest 7217 s). A skill is developed over tens of changes, so the fights are
what a change waits on.

## Why the levels there were did not serve

Over the head punch's task no level of its drill (its cell, a target moving, a foe stepping,
guarding, punching back, the strike forced at drawn moments of fights, `fights-twin`) told a
change the way its fights then did: 21 to 31 changes read on each, none agreed (`foretold`,
[the hub's record](../../src/app/hub/skill-task.ts)), and its training raised every level with its
fights unmoved. A plain sample of the fight states does not serve either: 480 of the 968 told the
change that won in 28% of draws.

## The proxy: the moments a skill first runs in its fights

A fight reading forks banked fight states and plays each on for a few seconds, the Mind holding
the skill ([`fork-bank.mjs`](../../research/minds/fork-bank.mjs)). A fork is one state under one
nudge, so the first run of the skill in a fork of the baseline's is one moment of a real fight,
chosen by its Mind, that any code can be played through: what its side dealt less what it took
over the second from that pick (`firstRunsOf`, `SPAN`,
[`fight-runs.mjs`](../../research/skills/fight-runs.mjs)), named by its state and its trial, the
window the baseline's under every code.

Over the head punch's saved forks (3 s forks, a 1 s span), each moment set beside the same moment
under the code before:

| The change | The moments | Its whole forks |
| --- | --- | --- |
| the arm that won it (`cb316c440` to `4dc1336ac`) | +0.0076 ± 0.0030 at 1023 | +0.0029 ± 0.0013 |
| the training that did nothing (`cc3e8333a` to `cb316c440`) | +0.0012 ± 0.0029 at 1023 | +0.0008 ± 0.0014 |
| an earlier gain (`6e2fe0f3f` to `cc3e8333a`) | +0.0130 ± 0.0039 at 546 | +0.0025 ± 0.0020 |

The punch ran in 36% of the forks and a moment is a third of one: the moments are about an eighth
of what the side holding the skill plays, and a fight reading plays each state again not holding
it. Played by themselves they would be an eighth of a fight reading's play or less. That is
arithmetic, not yet a measured time.

## What is done

- [x] The moments read as a level of a skill's drill (`FIRST_RUNS`, "its first runs in fights"),
  from the forks its fights already play, kept with the code's drill and held to its fights on
  the task's page with every other level (`foretold`). It plays nothing more. It also fixed the
  low kick's runs being read as none (`ownRun`). `969a5573d`
- [x] One curriculum for a skill, named on its task (`curriculum`): its cell, its first runs
  in fights, its fights. A probe to a level before its fights (`POST /tasks/<id>/probe { "by",
  "to": <level> }`) reads no fights. `65b2cd775` The scripted rungs it first held past the cell
  (a target moving, a foe stepping, guarding, punching back, `fights-twin`; the low kick's laid
  foes) have left it,
  and with them a look's ladder and a change's judgement on its drill's counts: they told none of
  the head punch's 31 changes or the low kick's 12 the way their fights did. A change is judged
  on its fights and, where they do not tell, on their first runs. Their protocols (`moving`,
  `stepping`, `guarding`, `punching`, `fights-twin`, `lying-sampled`, `sparring-laid-twin`)
  have left the Strike drill as well.
- [x] **A cheaper reading in whole bouts, before the trial** (the owner, 2026-12-07, of the
  fighter against itself without the skill: "given that it's easier to see the effect there,
  perhaps that should be a cheaper tier of testing? i.e. we can have that to give us a faster
  answer, before we go on to the final trial. this would go along with the idea of having
  different increasingly expensive and accurate proxies of the full expesnsive test."): a task's
  `mirror` run ([the skill recipe](../recipes/skill.md)). The tiers, cheapest first: its first
  runs in fights (a probe, a quarter of an hour, a second after each throw); its fights (an hour,
  6 s forks against its panel); its mirror (minutes at 220 bouts, whole bouts against itself
  without it, ±0.034 a bout, less at more bouts); its trial (its strongest fighter against its
  panel, 110 pairs, ±0.07); its finish (every fighter of its panel, ±0.03). What the mirror
  foretells of the trial and the finish is read from the record as each is run. The first of each
  on one code (`b29bc9ad6`): its mirror +0.102 ± 0.033 a bout over a half in 220 bouts (132-1-87),
  551 s; its trial +0.055 ± 0.06 a bout over 110 pairs (79-0-31 against its base's 73-0-37),
  827 s. The same way: the mirror three of its errors up, the trial under one of its own, in two
  thirds of the trial's time. At 1760 bouts on that code the mirror read +0.085 ± 0.012 (1029-2-729,
  the punch's side winning 58.5%; 5018 s): what a later version's mirror is set beside. Its
  bouts start at 880 gaps 2 mm apart, each from both sides, and are independent draws all the
  same: a bout's outcome follows its neighbour's by -0.05 to +0.03 at one gap's remove and no
  more at twenty (0.034 is one error of that), the two sides at one gap by 0.02, and the error
  counted over blocks of 8, 16 and 32 neighbouring gaps is 0.011 to 0.013.

This machine's hub runs main (2026-12-07); main is pushed as far as `57d77ac19`.

## What is left

- [x] **Run what is landed.** A hub on this code reads an open task's baseline again once, with
  its first runs (the head punch's, 320 s, its forks kept).
- [x] **Play them by themselves** (the owner, 2026-12-07: "push, restart the hub, and build it
  now"). A probe to "its first runs in fights" plays, on the tree as it stands, committed or not,
  each fork of the baseline's fights in which its Mind ran the skill, from the fork's own save and
  under its own nudge, no further than a span past the baseline's first run of it (`fork-bank.mjs
  --moments`), read as a whole fork is and named the same, so it is set
  beside its baseline's as every level is (`drillSaid`). No moment is saved apart: a fork is the
  same fight up to the skill's first run, so playing it again to there is the moment, with a Mind
  that got there as the fight's did, where a save loaded mid-fork starts its Mind cold. It costs
  the forks the skill ran in, each to its first run and a span, and none of the forks not holding
  the skill.
- [x] **Its check, exact.** A change that moves nothing the game computes, probed to that level,
  reads +0 ± 0 at every moment asked: a comment in the punch's stroke, on
  `man-straight-punch-head-mxctgs8j`, +0 ± 0 at each of 2070 moments asked and read
  (2026-12-07); and again once each fork was read over its baseline's window and stopped at its
  end, +0 ± 0 at each of 2274, all 2274 come to by the baseline's own picks.
- [x] **Time it.** On that task the baseline's reading (its banks, its look, 6 s forks of 849
  states, the punch run in 2070 of their 3396 forks holding it) took 4162 s; that probe took
  1090 s, 5 minutes of it its look climbing every level and 13 its moments. By simulated time the
  moments are 19% of the forks. A probe to the level now plays its cell of the look alone, hands
  the moments out in longer batches and plays a second past each run: 816 s and 808 s, 2 minutes
  of it the look and 12 the 2274 moments, the load near 100% but for a few seconds where each
  opponent's forks begin.
- [x] **A change that moves when the skill is run.** A moment was first named by every pick
  before its run too, the same fight to the pick, and the first change tried on the new task (the
  trunk's lean, which the punch's reach reads) set 410 of 2070 beside the baseline's, ± 0.007: no
  reading. Read over the baseline's window in every fork instead, whatever the code does there,
  the saved forks' two changes that moved when the punch was thrown read +0.0115 ± 0.0034 and
  +0.0165 ± 0.0036 at 926 (546 by the old names, +0.0130 ± 0.0039 and +0.0173 ± 0.0042; their
  whole forks +0.0025 ± 0.0020 and +0.0063 ± 0.0020), the 380 forks that moved alone +0.0094 ±
  0.0062 and +0.0152 ± 0.0064, and the two that moved none as before. A probe's fact says in how
  many forks the code came to the run by the baseline's own picks (`moments.same`).
- [x] **Where the runs landed.** A probe to the level says, of the runs begun at the baseline's
  moment, what a run's limb dealt and its side took and the place most of it went, each beside
  the baseline's (`moments.landed`). Over the saved forks the wider window (`0adeba08e`) took
  the head punch's first runs most on the head from 17% to 12%, on nothing from 21% to 26% and
  never touching from 14% to 19%, five errors of a share, where a first run's value fell from
  +0.0065 to -0.0001, two and a half of its own; a touch within a quarter second went most on
  the head 20% of the time (+0.017 a run), one later than 0.4 s on an arm 43% (-0.03).
- [x] **A change kept is the next baseline over its own windows.** The first change measured was
  read over its baseline's windows and those values kept as its own level, so the next probe set
  1829 of its 2775 moments beside them, over other seconds where the two differed. A code keeps
  its first runs over its own windows, and apart those over the windows of the reading it is set
  beside (`fight-reading.mjs`'s `besideRuns`, `keepBeside`). Its check: the head punch's `pace`
  at 1.5, which changes nothing it does (2767 of 2775 moments come to by the same picks), read
  -0.0087 ± 0.002 at 1829 before and +0 ± 0 at all 2775 after, in 896 s. What the two probes
  before it read through the old pairing (its face aim, -0.001 ± 0.0027 at 1829) carries that
  offset and is read again.
- [x] **How long past the run.** A second, where it was a third of the fork (2 s of 6): over
  the saved forks a change is as far past its error by the moment over one second as over two
  (the arm that won 0.08 of a moment's spread at each; the earlier gain 0.14 and 0.08), a second
  is a third less to play, and more runs have one left: the new task's baseline has 2274 moments
  for 2070.
- [x] **Whether fewer moments would do.** They would not for free: over the head punch's saved
  forks the four nudges of one state are near independent draws (the error of a change counted by
  state was within a tenth of that counted by moment, six pairs of codes), so the error falls
  with the root of the moments played, 0.09 to 0.10 a moment at 3 s forks.
- [x] **Put it in each curriculum**, the level before its fights (a task's `curriculum`).
  `fights-twin`, which told nothing of the head punch's fights, has left with every rung past
  the cell, on the owner's word (2026-12-07: "everything that is broken and can't possibly work
  must be deleted").
- [ ] **Hold it to the fights** over the changes to come (the owner, 2026-12-07: "i want you to
  keep going until the cheaper proxy works effectively. in order to validate it, continue
  improving the high-punch, i want to get its win rate as high as possible vs not having it --
  with the help of the cheaper proxy"; its task, `man-straight-punch-head-mxctgs8j`), on each
  skill worked (the low kick next), at the fights' length now (6 s forks; the table above is of
  3 s forks). The tally is the task's page (`foretold`). Tried on the moments so far and not
  committed, none up: the trunk's lean 0.355 to 0.15, +0.0003 ± 0.0024 at 2274 (411 by the
  baseline's own picks; its cell 27 to 30 of 32); no walk on past its spot (`deeper` 0.3 to 0),
  -0.0036 ± 0.0029 at 2070; `recover`, never played; its aim by the surface reader, -0.0032 ±
  0.0024 at 2274 (65 by the baseline's own picks); `follow` 0.03 on that lean, +0.0022 ± 0.0024.
  The first change measured (`0adeba08e`: that lean and `follow`, and `band` 0.25, which is of
  when it is thrown and went to its fights with no probe): its first runs +0.0029 ± 0.0025 at
  2025, its fights +0.002 ± 0.0048 beside its baseline's at 743 states, in 3321 s. They agree and
  neither tells: nothing moved. The level's error is half the fights', at a quarter of the time.
  The second (`bb3654f6f`: its aim at the face, 0.05 m beneath the head's centre), the first the
  level called better: its first runs +0.006 ± 0.002 at 2775 on its probe (861 s) and +0.0061 ±
  0.0021 at 2650 on its measure, its fights +0.0022 ± 0.0041 beside its baseline's at 816 states
  (its gap 0.0229 ± 0.0045 from 0.0185 ± 0.0046, a run's net -0.0058 ± 0.0011 from -0.0081), in
  3332 s. The same way, and the fights do not tell it: a gain of this size is under what a fight
  reading can confirm, so a change its fights do not tell is judged on this level (`judge`). Its
  probe's landing line said why: a run dealt 0.0332 against 0.0297 and took the same, most on
  the skull 6% against 9%, on nothing 26% against 28%, on the upper trunk 24% against 21%, on
  the head 11% against 12%. `pace` and `recover` read +0 ± 0 at every moment: settings this punch
  never plays. The third (`e101ea955`: its price fitted again, on 5283 forks of a bank played on
  the face aim): its first runs -0.0028 ± 0.0017 at 2683, its fights -0.004 ± 0.0038 at 833
  states (its gap 0.0184 ± 0.0045 from 0.0229), in 3230 s. The same way a third time, neither
  telling. On those forks no fact a fork line holds at the pick foretells a throw's net (trees
  held out by state: below none; its dealt 0.11 of its variance by the price as played, 0.12 by
  trees on what the predictor reads, 0.10 on every fact), so the price is not where its gain is:
  the stroke is, which this level reads. The fourth (`b29bc9ad6`: what it brings, read again on
  that price): its first runs +0.005 ± 0.0026 at 2200, its fights +0.0071 ± 0.0054 at 659 states
  (its gap 0.0216 ± 0.0049 at 847), in 3403 s. The same way a fourth time, neither telling; kept,
  level with the face aim alone and what an install's own fit and brings write. Tried on the
  moments since, one setting a probe, none up and none committed: its aim leading the head
  (`lead` 0.15), +0.0009 ± 0.0023 (274 of 2775 by the baseline's own picks); `through` 0.1 to
  0.15, +0.0007 ± 0.0007, every moment by the same picks and every landing share as it was;
  `deeper` 0.3 to 0.5, -0.0001 ± 0.0015, the same. Three settings of the stroke that move
  nothing, at a quarter of an hour each: one setting a probe is not how its gain is found.
- [ ] **Search on it.** No strike is searched on its drill: the searches that scored one there
  are gone ([`skill-search.mjs`](../../research/skills/skill-search.mjs) keeps the ways up,
  scored on their seconds to rise), since a drill told none of a strike's changes as its fights
  did. A search scored on a strike's first runs in fights is the work in hand; the tune's budget,
  resume, stop, confirmation and its best's look and write stay in the hub for it. Its first
  step is built and not yet played: a probe to the level takes a design (`{ "design": [[place,
  low, high], ...] }`, [the skill recipe](../recipes/skill.md)), plays each moment with every
  setting named at its low or its high, and reads what each setting's high is worth over its low
  from the one playing (`hub/design.mjs`): on made-up moments of the punch's spread, 25 settings
  each at ± 0.0035 in the quarter of an hour one took. The stroke's own timing and speeds, fixed
  numbers until now, are its record's to set (`nearer`, `turning`, `speed`, `ahead`,
  `armSpeed`, `trunkSpeed`), so a design steps them on the head punch alone (`55bed1dc9`, a
  refactor: its cell, first runs and fights read as its baseline's, each moment the same). Its
  check, played (`pace` 0.9 or 1.1, `recover` 0.3 or 0.45, its aim's `below` 0 or 0.05; 872 s):
  with `below` where it stands, 1341 of 1350 moments were its baseline's own, exactly, so the
  config path a point takes is faithful; the other 9 are `pace`, which is the speed its
  admission allows (7 of them at 0.9, under the 1.021 it stands at), so that setting is not dead
  beneath where it stands. `below` read +0.0019 ± 0.0027 where its paired probe had +0.006 ±
  0.002: the same way, and not a confirmation. The screening, played (26 settings, 64 points,
  2775 moments, 1564 s beside a test run and a fingerprint, each setting's high over its low at
  ± 0.0035): `elbow` 0 to 0.1 -0.0075
  and `turning` 0.08 to 0.2 -0.0074, both saying the arm let go sooner is worth more; nothing
  else past 1.2 errors (`turn` +0.004, `band` -0.0039, `pace` -0.0036 the largest), `lean`,
  `rise` and `trunkSpeed` among them. Two of 26 past twice their error is what chance gives:
  the two together go to one paired probe before they are believed. The points' mean was -0.0066
  ± 0.0023 under the baseline (on nothing 33% against 27%, the head 10% against 15%): its
  settings thrown about are worse than where they stand. **Its limit**: at 26 settings a
  playing tells only a setting worth more than about 0.007 between its ends, and the largest
  gain measured on this punch is 0.006; a paired probe of settings read after the pick tells
  0.002 to 0.003 (± 0.0007 to 0.0015). So a design finds what to probe, and a probe decides.
  **The first gain found so**: the pair probed together (`elbow` 0.05 to 0, `turning` 0.14 to
  0.08: the arm let go sooner) read +0.0068 ± 0.0018 at 2775, every moment by the same picks,
  where the screening had said about +0.007; a run dealt 0.0433 against 0.0360 and its side took
  the same, on nothing 19% against 23%. On it, the other hand left to the guard's own point
  through the blow (`guarded` false, the looker's dropping rear hand): +0.0092 ± 0.0019 over the
  baseline, +0.0025 ± 0.0019 over the pair moment by moment, its side taking 0.0468 against the
  pair's 0.0481; kept, the simpler way and no worse. On those, `turning` 0.04: -0.0017 ± 0.0017
  under 0.08, so 0.08 stands. Four probes, an hour and a quarter from the screening's end. What
  goes to its fights and to a 1760-bout mirror is `elbow` 0, `turning` 0.08, `guarded` false:
  the largest reading this level has given. **Its fights told it** (`f5a5152bd`, measured in
  3200 s): +0.012 ± 0.0039 against its baseline at 847 states, its gap 0.0337 ± 0.0049 from
  0.0216, every opponent's up; the punch's own runs there dealt 0.0442 against 0.0381 and took
  0.0443 against 0.0452, net -0.0001 ± 0.0012 from -0.0071. The first of five changes measured
  that the fights tell, and the level had said it an hour before: found by a design in one
  playing, confirmed by a probe in a quarter of an hour, then by its fights. **Its mirror told
  it too**: over 1760 bouts the Mind holding the punch against itself without it, +0.154 ±
  0.011 over a half (1151-0-609, 65.4%), where the punch before read +0.085 ± 0.012 (58.5%):
  +0.069 ± 0.016 of win rate, 4.3 errors, in 4149 s. So a gain this level reads carried to its
  fights and to whole bouts. Two points of how they scale, no more: a fights gap of 0.0216 with
  +0.085 of win rate and 0.0337 with +0.154; the step between them +0.0092 of first runs,
  +0.012 of gap, +0.069 of win rate. By that step the ± 0.002 this level resolves is about
  0.015 of win rate, under what a 1760-bout mirror tells. A design asked again now reads with its earlier playings as one, its points drawn
  anew each time (`835ae0743`): four playings read every setting at the error of a change
  probed alone. **The second screening**, the same 26 settings about the point that stands,
  played twice (5550 moments, each setting ± 0.0025, 44 minutes): `above` 0.35 to 0.65 +0.0075
  (the same in both playings), `ahead` 0.015 to 0.03 -0.0065, `trunkSpeed` 14 to 26 -0.0051;
  under twice their error `reach` 0.7 to 0.9 +0.0045, `settle` 0 to 0.05 -0.0044 (it holds 0),
  `longest` 0.28 to 0.45 -0.0043, `turning` and `brake` ±0.0034; the rest within an error, the
  trunk's `lean`, `rise`, `through` and `follow` among them, so those four are free to set by
  the frames. `chamber` read +0.0053 in the first playing and +0.0009 over both: one playing's
  1.5 errors is nothing. The design's points average -0.0139 ± 0.0017 under the point that
  stands, so its settings do not simply add and what stands is near a top; the three past twice
  their error went to one paired probe together (`above` 0.65, `ahead` 0.015, `trunkSpeed`
  14) and read **level**, +0.0007 ± 0.0019 at 2775, where their slopes summed to +0.0096: not
  kept. **What a design cannot say**: its two levels read a setting's slope across its whole
  range, the others scattered, and a point that already stands on the high side's flat (the low
  end worse, the middle and the high end alike) reads the same as a steady rise. A design's
  mean well under its centre is the sign of it, and there only a design stepped one way from
  the point that stands (each setting's low what it holds) reads what a step from it is worth.
  The settings under twice their error are not probed. At this point the punch's settings are
  level with their neighbours to what the level tells (± 0.002); what is left to it is code.
- [ ] **Where the throws on nothing go.** 23% of the head punch's first runs touch nothing, and
  a run that touches nothing leaves no blow to say how near it came. A fork now keeps each run's
  nearest pass of its limb to the foe's head (`passes`), and a probe's landing line says, of the
  runs on nothing and on the places most were on, how far off the head and whether short of it,
  past it, wide, high or low (`near`). Its first probe held none: the limb was read from the
  last word of a run's name, which ends in its support, so every pass was null. Mended
  (`29177d30f`), and a probe keeps each moment's pass beside its value, to read whether how
  near a limb came foretells what the run was worth before anything is scored on it. **Played**
  (the second screening): of the runs on nothing 96% pass short of the head, 0.52 m off it
  (along -0.46), where the baseline's do the same; of those on the upper trunk 66% short and
  20% low, 0.23 m off; on a forearm 89% short, 0.36 m. So a run on nothing is not aimed wrong:
  it ends half a metre before the head along its own line. **How near does not foretell what a
  run is worth**, so nothing is scored on it: over the 981 moments of the two playings that
  kept a pass, distance against value r -0.11 ± 0.03, and not one way. By fifths of distance:
  0.09 to 0.16 m, +0.032 ± 0.007; to 0.23 m, 0.000; to 0.33 m, -0.025; to 0.46 m, -0.028;
  beyond, -0.011 ± 0.004. A throw that ends far short costs little; the costly ones end 0.2
  to 0.45 m from the head, inside the foe's reach and on its arms or chest. What the reading is
  for is saying which runs to mend: those a hand's length short, not those that touch nothing.
- [ ] **What a fresh looker saw** (look `bebe6e24e88f`: 22 landed, 9 elsewhere, 1 missed of 32;
  "looks true, with faults"), and what each takes: the trunk leaning back, within the settings'
  reach (`lean`, `rise`, `turning`, `trunkSpeed`; the screening read none of them); no hip
  turn into the blow, code (the moving throw gives the legs no goal, so `hips` is dead for it);
  the rear hand dropping to the belly, in the swing's frames: `guarded` held it by the guard's
  joint angles off a chest turned a radian, where at rest the guard holds it by a point before
  the head; left to the guard through the blow it read no worse and is kept (above); a throw
  begun inside its range shoving a bent arm into the chest (the 9 elsewhere): not the
  admission's inner bound, which `reach` moves further than any step of it and the screening
  read at nothing; the line from the shoulder to the head crossing the chest when close is the
  reading to check, on the nearest passes.
- [ ] **Better in its fights and false in its frames.** A fresh looker on the punch its fights
  tell as better (look `f75e65afd977`: 14 landed, 15 elsewhere, 3 missed of 32) says it does not
  look like the motion: thrown walking, the trunk folds forward at the waist after the arm, a
  dive where the punch before it leaned back; the rear hand hangs at the waist (left to the
  guard, as it dropped when held by joint angles); the arm is slow back; a foot lifts on the
  return; chest to chest the arm never extends and pokes the chest. The level reads what a run
  is worth and nothing of how it looks, so each fault is worked as its own change and read here:
  the rear hand held at the guard's own point through the blow (code, being written); the bow
  by whichever of the stroke's settings the second screening reads as flat, which are free to
  set by the frames; the close range by the nearest passes. A look's no holds no search, write
  or install back (the owner, 2026-12-07; [the recipe's step 2](../recipes/skill.md#2-look-at-it)). **Probed** (each at 2775 moments, on a tree not
  committed): the rear hand held at the guard's cover point toward the target's head, +0.0015
  ± 0.0018, level, its side taking 0.0460 against 0.0468; on it `lean` 0.05, -0.0024 ± 0.0023
  moment by moment under the hold alone; `lean` 0.05 with `through` 0.05, -0.0029; `lean`
  0.1, -0.0029. `lean` is in the reach the stroke is admitted and timed by, so it moves the
  picks (889 to 1006 of 2775 by the baseline's) and what a run deals (0.040 against 0.044):
  any lean under the 0.15 it holds costs about an error, and 0.15 stands. In frames `lean`
  0.05 took the fold forward out for one fresh looker ("looks true, but marginal": the trunk
  10 to 25 degrees back) and left a lean back then a fold for the next ("looks false"), on trees
  one setting apart. Both saw the rear hand drop in the throws begun close: the cover point,
  0.3 m from the head toward the target's head, sends that hand into the exchange when the two
  heads are 0.4 m apart. What replaced it is the place the guard's own pose puts the hand, held
  from the head as it stands and turned by the body's heading alone: +0.0013 ± 0.0018, level,
  and the hand still flung back in every strip's swing. Three goals for it, one result: it was
  never where the goal was. The chest and the waist are driven a radian each at 20 rad/s and
  the hand's goal was tracked at the tracker's ordinary strength. **Tracked firm**
  (`EffectorGoal.firm`), the same goal holds: the hand by the face in every swing and return
  frame, and its first runs +0.0047 ± 0.0019 over the baseline, +0.0033 ± 0.0018 over the same
  hold not firm, every moment by the same picks, a run dealing the same (0.0441 against 0.0443)
  and its side taking 0.0438 against 0.0468. A frame fault mended that the level read as a gain:
  the hand before the face takes blows off it. Committed on that (`9639ffa3f`) and measured (`5511d7d0b`): in its fights +0.0049 ± 0.004
  against its baseline at 847 states (the gap to not holding it 0.0385 ± 0.0048, from 0.0337),
  the hub's "better, its best now"; its first runs had said +0.0047 ± 0.0019. The second change
  whose first runs and whose fights read the same size, this one inside the fights' own error.
  Its mirror (`a4e519a5f`): +0.164 ± 0.011 over a half in 1760 bouts, 1168-2-590, 66.4%, from
  +0.154 ± 0.011 (65.4%); the +0.01 ± 0.016 between them is the size its first runs foretold
  and under what a mirror of 1760 bouts can tell. A fresh
  looker still says no (the trunk back as the arm lands, the bent arm at the neck when close,
  the hand dropping once the strike is over and the guard has it again). That last one is the
  guard's, read in code and not measured: once the stroke lets go, an unthreatened hand has no
  goal of its own, only the guard's joint angles (`GUARD`, `src/skills/guard/shared/guard.ts`)
  at the posture's ordinary strength, the same form as the first hold that lost the hand, so
  the arm rides the chest as the trunk unwinds from its turn. The guard holding that hand at
  its rest place firm, as the stroke now does (`guardRestOf`), would be the same mend; it moves
  every body's guard, so it is a change of its own, not made here.
  **Do lookers agree?** Three fresh lookers given the same strips, none told of the others:
  three noes, and the same faults named strip by strip. The yes and the no of two lookers
  before them were of two trees, each shown by its own four trials of 32. So on one set of
  strips the verdict held; what a look is unsteady in is which trials its strips show.
- [ ] **A bar read from it**: whether a skill can reach its bar, read from this level before its
  fights are.
- [ ] **Moments keyed on an event**, for [footwork and the low
  attack](2026-12-07-footwork-and-the-low-attack.md), whose changes are to how a body walks and
  what a strike is priced at, not to one strike. The level plays the moments a strike first ran;
  the same machinery keyed on an event (a walk begun whose way turns past a right angle, a foe
  going down, a limb coming into reach) plays the moments each line of that plan's ledger is made
  in, and each line gets a cell that makes its event at will. The task machinery assumes a
  strike: a fork is banked where an Option named for the skill is on offer (`fork-bank.mjs`), and
  a run is matched by a strike's name and scored by what its limb dealt and took (`ownRun`,
  `runOf`, `fight-runs.mjs`). A task keyed on an event banks where its event happens and reads
  the ledger's lines beside a run's value.

## What it cannot tell

- What the skill brings where a change runs it and the baseline did not: a fork the baseline
  never ran it in has no moment. Its whole fights read that.
- What a run brings after its second.
- A setting the game never plays reads nothing at the price of a whole probe (the head punch's
  `recover`, 18 minutes). A probe to its cell first, a minute or two, shows it only where the
  cell's trials play the setting: `deeper` read +0 ± 0 on its cell, which has no walk under way,
  and moved the moments.
- A skill the Mind seldom takes gives few moments.
- Where the head punch's gain is, it reads least: the gain is in the throws made before any other
  strike would be ([the approaches](../approaches.md)), and a change that makes more of those makes
  them where its baseline made none.
- The evidence is one skill and three changes.
