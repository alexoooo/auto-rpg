# Minds

**Where it stands.** Every fighter chooses with a tree search over Options: `option-tuned` for the empty-handed man, the
shared settings (`option-standard`) for the rest, `option-aggressive` for the rat. The search prices each Option from
measured models (what each strike brought, walk times, the foe's pressure, up and down) and from guesses by hand for
falls and tries on the ground, backs up the mean of its lines, and is guided by the search-order prior at 10 runs.
**Without a search** the Options run by their rank (`option-ranked`) or are drawn by the prior alone (`unsearched`);
neither has beaten the tree, and neither is much cheaper, as the search is the smaller part of what a fighter costs.

## The objective

- **Aggression, the life taken valued above the life lost, makes a mirror fight.** Priced evenly every trade loses on
  average and five of nine pairings threw nothing in 60 s; at 2 two Warriors threw 142 blows for 13 (`c5c1df0fe`,
  `aee4b6342`). *Shown.*
- **A stand-off at an aggression that should fight is a price leaning against closing** (`b188c2d3f`, `54dc338cc`). *Shown.*
- **An objective that charges contact without paying damage teaches stand-off** (`a9c7a28c`, `c8e7e39a`). *Repeated.*
- **A Mind that can sway back quiets its mirror by 10 to 12 points**: an Option priced honestly among Options priced over is
  taken as a wait (`76f63b6ec`, `57b89f611`, `dac468d58`). *Repeated.*

## Pricing an Option

**The rules a fighter's models keep**:

- **A few KB each, 32 KB for all a fighter loads.** Size is a limit, never weighed against rating: where a larger model
  wins, the fault is looked for in the inputs, the rows or the fit.
- **No predictor reads another's answer.** One that needs it lacks an input.
- **One outcome model a body and skill** (`strikeOutcomes`): how long it runs, what it deals and takes and how it leaves the
  body, from one forest whose every leaf holds all its answers (`growJoint`). It reads the foe by what is sensed of him,
  never by name, and is fitted on runs carried through.
- **The state value reads the two bodies alone**, never the Options on offer: with those, one position was worth another
  number once a skill was added.
- **A state the search imagines is read by what came before it**: read as fresh, a punch after the other hand is priced
  .013 to .015 of a life too high.
- **A data version is a set of these fits named by its content** (`assets/minds/versions/`, written by the hub's
  `POST /predictors/version`), read by a Mind that names it in `data`, and never the default unread.

**Works**

- **The strikes' outcomes fitted to strikes of its own bouts carry the choice**: without them the best fighter fell from
  1422 to 1148. *Shown.*
- **Predictors of 4 KB play as well as the ones of several MB they replaced.** *Shown.*
- **A price fitted from forks and bouts, whole, needs no correction over a base price** (`5fcd2ee91`). *Shown.*
- **Rising needs its reason told**: with `tail: "risen"` (`b50392f08`), a line that walks on to a strike only while the body
  is down, he is up in 85% of his spells for 58. *Shown.*
- **A foe is read to throw a strike only from a posture a trial of it began in** (`20c0c27b8`); before, a lying Skeleton held
  the Warrior off. *Shown.*

**Does not work, and why**

- **A truer price of a strike wins nothing more once it is near**: trees of any size explain 4 to 5% of what a punch nets,
  and the foe's true pose 7 to 9%. *Repeated.*
- **The Mind prices what it chooses about 1.5 times what it gives, because it chooses where its readings run high**; priced
  true it strikes at other times, not better. *Shown.*
- **A reading at a start no trial began like is borrowed from trials unlike it**, up to 15 times off (`54dc338cc`). Measure
  where the fighter chooses, not at drawn starts. *Shown.*

## The foe

What the foe will do to him is [one model](../../src/minds/option/predictions/exchange/observed.ts) of movement, posture
and equipment from a delayed view, so adding or removing a skill cannot change what a fighter expects of its foe. His own strikes keep
their predictors.

- **A pressure measured in bouts prices what bouts give; the rate from the foe's strikes did not**, 17 to 20 times its loss
  for .89 to 1.10 (`179fa76b9`). It holds the blow coming, so a blow priced beside it counts twice. *Shown.*
- **Two foes cost .79 of the sum of each** (`16d74daf4`). *Shown.*
- **How he models his foe hardly moves his play**: no reply, the foe still, carried on or measured, .469 to .498 against
  itself (`42690292f`). *Repeated.*
- **Reading truly which way the foe faces wins nothing.** `around` takes a foe that faces him for one showing its back, but the fits learned it so. Fits that read
  the right way (data `c5af072f`, `ff51972d4`) foresee no strike better, and in 144 Crypt starts he won 2.8 in 100 fewer (−10.7 to 5.2). *Shown.*
- **Not yet: the Skeleton's own bouts.** The Warrior reads it as a foe that out-hits him and keeps off while it stands.

## Walks

- **A walk is timed as the record's walks arrived, where both bodies stand** (`walkArrivalTime`, `67f110d23`). Fitted on walks
  that arrived it is four times too short, as those let go are left out. *Shown.*
- **A walk that arrives at speed loses**: 21 to 25 fewer won in a hundred, twice (`5a07eaa91`). *Repeated.*
- **A punch wants him to come in at speed, and his walk asks him to stop first** (`approachPace`). A balance slow to brake hides that: the empty-handed Warrior goes on
  past what he is asked, and his punches begun closing at .7 m/s or more take .44 of a skeleton's life each, those under .3 about .1. On one that turns back as told,
  he took .85 of the foes' life in the Crypt's first 25 s for 1.43. Slowed no further than the strike may start at (`walk-to`'s `arrive`, `entering`): 1.21 there, 1.40 for 1.33 on
  one that starts as told, 1.47 for 1.43 on one that only stops so; 96 starts each, give or take .06. So he enters by default. *Shown for the first 25 s alone.*
- **The square walk beside the walk loses or is level; the run beside it** ends bouts 5 s sooner, wins no more and falls .43
  for .26. A gait chosen inside the walk is level with one searched as a branch. *Repeated.*
- **A place to strike from is picked where the body has room**, by the navigator's own clearance. Picked by the foe alone, it
  stood inside the crypt's sarcophagus or the next skeleton for 249 of 250 refused seconds. One clearance says where a
  walk goes and what it is sent off: a second held it still between the two for two minutes. *Shown.*

## The leaf and the state value

- **The tail, a line played on to 20 s by its own prices, falls half as often as the state value's leaf, at a quarter more
  compute**, and wins as often (92.0% of 300 bouts for 93.0; falls .26 a bout for .51). Nothing tried takes the leaf's falls
  away: they move from the back step to the walk to a kick. *Repeated.*
- **Weighed by when it says the life comes** (`state-value-by-when`, `2dbbce2ff`) the state value beats even weighing. *Shown.*
- **Reading truer held out is not by that a better guide to choosing** (.646 for .750, `b6899c153`): it reads who is ahead, not
  which leaf is better. *Shown.*
- **Where each Option is said to end is what is wrong**, not the leaf: read at the true ends it puts 47 of 54 pairs in order,
  at the said ends 15. *Counted.*
- **Mending one of the tail's errors alone stood the mirror off**, as they cancel (`df6bd5180`). *Shown.*

## The search

- **A state worth the mean of its lines, guided by a prior that reads no Option's kind, at 10 runs.** Mean over best line .646
  of 576 bouts (`e5eacbb22`); the prior .619. *Installed.*
- **A chooser keeps a running walk's target its second** (none .397); no measured charge for switching replaced it, nor
  keeping it while the walk is on time (`17a97f4d5`). Two seconds for one halved his swaps of place in 144 crypts and won 119 for 126. *Shown.*
- **A perfect choice at each state would bring almost nothing**, +.4 ±1.0% of a life over 3 s, over 80 states with every Option
  forked 16 or 32 times. More wins come from what the Options do. *Shown.*
- **More runs or decisions buy nothing**, on the tail or the leaf (15 for 10, 30 a second for 20, 300 for 50; in 144 crypts
  30 won 121 for 126). Nor do priors from each Option's own step, holding an open Option, or playing Options forward. *Repeated.*
- **With a sword, 10 runs lose to 50**: 262 of 582 bouts (45% ±2), for 8 to 16% less time a step (`option-c98ac8` for `option-walking-c95a82`,
  `19646e659`). That more runs buy nothing was read on empty-handed fighters alone. *Shown.*
- **The `valued` chooser, every line two deep with no leaf or prior, is weaker and dearer.** *Shown.*

## Timings and cost

- **20 decisions a second and a search every .1 s**: 20 Hz plays 60 even for a sixth less, 10 Hz loses (.344); a search every
  .25 s lost (`0e79d9e37`, `9d1de3287`). *Counted.*
- **Deciding again as a stroke ends loses**: falls .59 for .45 (`4d82b0b6c`). *Shown.*
- **No cache of the search saves time worth reading**: the time is in walking the predictors' trees (`a2151597c`). *Shown.*

## Choosing without a search

- **Drawing by the search-order prior's chances** (`unsearched`, `5fcd2ee91`) reads an Option by what its first step brings and
  where it leaves the body, never by name. Taking the likeliest instead lies braced for good after his first fall. *Shown.*
- **A table of prices by an Option's name is dead with the next skill** (`e9d705153`). *Shown.*
- **A network that adds a number to each of the tree's prices, trained on whole fights, won nothing over the tree** (`corrected`,
  `e4a609f67`): the empty-handed Warrior against `option-tuned` alone, 2 million decisions of PPO, twice. The eight policies
  kept scored 42 to 61% on the 100 starts where the tree scored 55. The best of them, on 300 new ones, scored 51% for the
  tree's 52 (the gain -1 ±7). It overruled the tree in a quarter of its decisions and felled the foe more, .56 times a
  bout for .43, but learnt to stand off him once down, at 80% of those decisions for the tree's 5. *Shown*, and of one body, one
  foe and some 11,000 bouts a run: it does not prove there is nothing to win.
- **A learner that steps on too few bouts learns to fight worse**: 45 a step took that Warrior from 55% to 37 in half a
  million decisions, and 180 a step kept him level. *Shown.*
- **Of the networks that learnt whole fights (PPO, NEAT, evolution, cloning), two beat the designed mind on new bouts**, both on
  the earlier golem physics, and the rest did not (`58afe766`, `research/lab/LEARNING-LESSONS.md` at `c83e592dc`): one PPO trained
  on top of the mind, 70.5% for its 53.1 over 144 bouts, and one copy of a searching teacher with twin blades, 80.5% for 68.0
  over 128. *Shown.*

## The frontier of the empty-handed man

A fighter is a body, its loadout, its skills and its Mind's settings. The frontier is the fighters no other is both
stronger than (rating) and cheaper than (compute, times the no-op Mind's); the hub reckons it (`GET /frontier`). The Arena
offers those listed by hand in [`hub/frontier.json`](../../hub/frontier.json).

- **Two kinds of fighter are on it**: the tree on the tail and on the state value's leaf. A rating moves with who is in the
  pool.
- **What brought the gain was the punch**: begun as the bodies meet (+19 in a hundred) and from close in (+9). Of 31 one-part
  changes to the Mind none is shown to gain. *Shown.*
- **A gain found by a search shrinks when read again**: call an added skill one only once the rows show it run. *Repeated.*

## The rat

Last read in November 2026: the rat took 1 HP or more from the Warrior of that week in 40 of 48 bouts, won 9 and was alive at
60 s in half. The full record is `git show 04d42b003:docs/plans/2026-11-24-rat.md`.

- **Works: steadiness 25**, 42 of 48 for 17 at none; **its Mind at its best line and aggression 5**, 38 for 29 on the mean; **the
  bite's hold and reach made true to its teeth**.
- **Does not: a foe's pressure read from his strikes' rate** held it off. **A bite at a shin ends with the shin lifted for a
  stomp and the rat rolled**; down, it steps before four paws bear and rolls again.
- **Not yet: a way out of a stomp but its gaits**, and its Mind priced from its own bouts.

## An AI as a file

- **A saved AI fights step for step as the Mind it was made of**, with settings changed too, for 4% more time a step empty-handed and 2%
  with the sword (`0eade575c`, `0666ffc8c`). *Shown.*
- **The Warriors saved in December and today's are one fighter**, empty-handed and with the sword: level in every set the hub played
  (`2d3adbb69`). All that changed between them is the arc's slash, which he does not throw unless it is picked. *Shown.*
- **Not built: AIs from people nobody vouches for.** A file is JavaScript and may do whatever a page's code may, so it is for the owner's
  own and for those they trust. A WASM file would make the same calls and reach nothing else. The owner put it off; its design,
  with a "Save AI" button and an AI's own orders, is in `git show 2d3adbb69:docs/plans/2026-12-29-ai-packages.md`.

## Measuring a Mind

- **Level is read on 300 bouts from shared starts, wins with falls and margin beside them.** 180 tell a gain of ten in a
  hundred and no less; +10.6 at 47 bouts was +2.0 at 300. Read a change on two plays or two setups. *Repeated.*
- **One play's rating of 132 bouts moves 35 points or more by luck.** *Repeated.*
- **Compute is read in three quiet rounds**; two are told apart past about 10%. A process's first turn reads high and is left
  out (`102136cc0`). *Repeated.*
- **A predictor is judged first on tries it was not fitted to**, then by forks where it changes the choice, and by bouts only
  against harm. *Shown.*
- **A mind cannot fight better than its skills deliver** (`747e9f47`), a rating a health lead can win measures static blocking
  (`57874d73`), and mirror pools rank a mind by its own shape (`87b74cb6`). *Repeated.*

**Not yet tried**

- **What the chosen moments hold that a start does not**: the foe's action and its progress, the seconds since the body's own
  last action.
- **A search spread over steps that keeps its work.**
- **A universal value function of authored features.**
- **Several units beyond two on one**, each body and loadout crossed; Skeletons are priced about 20 times what they deal.
