# Minds

**Where it stands.** Every fighter chooses with a tree search over Options: `option-tuned` for the
empty-handed man, the shared settings (`option-standard`) for the rest, `option-aggressive` for the
rat. The empty-handed man's is among the strongest the hub has rated (`option-eca297`, 1339 at 3.63 times the
no-op's compute, 2026-12-24, its punches on their small networks); `option-8b3708` is level with it at 1328
and 3.11. It prices each Option from measured models (what each strike brought, walk times, the foe's
pressure, up and down) and guesses by hand of falls and tries on the ground, follows a line that ends lying
on to its feet, backs up the mean of its lines, and is guided by the search-order prior at 10 runs.
**Without a search**: the Options run by their rank (`option-ranked`; the Arena's Reflex, with the run) rate 1180 at 2.85,
won all 44 bouts against a foe that stands or collapses and 7 to 9 of 22 against each tree fighter; drawn by
the search-order prior alone (`unsearched`, `option-e30e01`) they rate 1084 at 2.90 and won 5 of 22 against
the default's tree. Neither has beaten the tree, and neither is much cheaper than it: the search is the
smaller part of what a fighter costs. **The still opponent** (`still`) is the rise and rest run by
rank. Both stand up in 5 to 7 s from the back, the front and a side, as the default does. A reflex Mind of its own before
them asked for the first ground skill in its kit's order, always to brace: of 40 falls in a round it rose
from none, and rated 685. No fighter has knocked the still one down in 154 bouts: it dies on its feet. With the back
step on both sides an earlier default's mirror stood off (16.6 % silent against 7.3 %, `76f63b6ec`);
this one's has not been read for it.

## The objective

- **Works: aggression, the life taken valued above the life lost, makes a mirror fight.** Priced evenly every trade loses on
  average and five of nine pairings threw nothing in 60 s; at 2 two Warriors threw 142 blows for 13 (`c5c1df0fe`, `aee4b6342`).
  Initiative .5, a blow now worth more, was the one other setting whose move beat the default (`5a8550c23`). *Shown.*
- **A stand-off at an aggression that should fight is a price leaning against closing**, a second in reach priced 2.3 times what
  it took; three price repairs had them fight (`b188c2d3f`, `54dc338cc`). *Shown.*
- **Does not: an objective that charges contact without paying damage teaches stand-off** (`a9c7a28c`, `c8e7e39a`). *Repeated.*
- **A Mind that can sway back quiets its mirror by 10 to 12 points**, however its foe is modelled or its line's end pays the sway:
  an Option priced honestly among Options priced over is taken as a wait, and one that claims to leave the body where it began is
  run as a cheap place to stand (`76f63b6ec`, `57b89f611`, `dac468d58`). *Repeated.*

## Pricing an Option

**The rules a fighter's models keep**:

- **A few KB each, 32 KB for all a fighter loads.** "there is no conceivable scenario where a 1MB model is usable for a
  mobile game"; "if a few KB is not enough then that's a bug in our code". Size is a limit, never weighed against rating:
  where a larger model wins, the fault is looked for in the inputs, the rows or the fit.
- **No predictor reads another's answer**: "no point in stacking two predictors where one would work". One that needs it lacks an input.
- **One outcome model a body and skill** (`strikeOutcomes`): how long it runs, what it deals and takes and how it leaves the body,
  from one forest whose every leaf holds all its answers (`growJoint`). It reads the foe by what is sensed of him, never by name.
  It is fitted on runs carried through: one his Mind drops before its commit is left out. The empty-handed Warrior's strikes have
  theirs; the hold, the guard, the walks and the ways up do not, as a perfect choice would bring little ([the search](#the-search)).
- **The state value reads the two bodies alone**, never the Options on offer: with those, one position was worth another number once
  a skill was added.
- **A state the search imagines is read by what came before it**: read as fresh, a punch after the other hand is priced .013 to .015
  of a life too high.
- **A data version is a set of these fits named by its content** (`assets/minds/versions/`, written by the hub's
  `POST /predictors/version`), read by a Mind that names it in `data`, and never the default unread.

**Works**

- **The strikes' outcomes fitted to strikes of its own bouts carry the choice.** Without them the best fighter fell from 1422 to 1148
  (`0b4af0`). Refitted on the fighter's own bouts they cost nothing and he falls .30 a bout for .45 (`af70f9`). *Shown.*
- **Predictors of 4 KB play as well as the ones of several MB they replaced**: +4.4 ±10.1 in a hundred. *Shown.*
- **A price fitted from forks and bouts, whole, needs no correction over a base price**: the correction, the measured fall rate, the
  measured tries on the ground and the measured foe movement each read truer than the guesses by hand and won nothing (three at once
  −1.7 ±9.8). All are gone (`5fcd2ee91`). *Shown.*
- **Rising needs its reason told**: with `tail: "risen"` (`b50392f08`), a line that walks on to a strike only while the body is down,
  he is up in 85% of his spells for 58. Walked on while standing too it lost 17.8 ±11.0. *Shown.*
- **A foe is read to throw a strike only from a posture a trial of it began in** (`20c0c27b8`); before, a lying Skeleton held the
  Warrior off at 57 of 59 decisions. *Shown.*
- **One price does for a body up and down** (`downCost: "pressure"`): level with posture's own. *Shown.*

**Does not work, and why**

- **A truer price of a strike wins nothing more once it is near.** Refitted to rise with his speed as the blows do it won 92.0% for
  92.0; trees of any size explain 4 to 5% of what a punch nets, and the foe's true pose 7 to 9%. No more inputs. *Repeated.*
- **The Mind prices what it chooses about 1.5 times what it gives, because it chooses where its readings run high**; priced true it
  strikes at other times, not better (.500, .483). *Shown.*
- **A punch priced under nothing is thrown all the same**, 81% of such decisions, and turning it down wins nothing (`950ab53f1`). *Shown.*
- **A reading at a start no trial began like is borrowed from trials unlike it**: the band 1.0 to 1.19 m priced 2.5 to 15 times what it
  takes (`54dc338cc`). Measure where the fighter chooses, not at drawn starts. *Shown.*
- **A strike's price for a struck body never measured is a guess**: read as the nearest, the rat's bite .027 for .004. *Suspected.*
  What a body holds and who is struck are numbers on a trial, never what finds one (`540ddff7b`).

## The foe

What the foe will do to him is [one model](../../src/minds/option/predictions/exchange/observed.ts) of movement, posture and equipment
from a delayed view, so adding or removing a skill cannot change what a fighter expects of its foe
([the check](../../tests/minds/option/opponent.test.mjs)). His own strikes keep their predictors.

- **Works: a pressure measured in bouts prices what bouts give; the rate from the foe's strikes did not**, 17 to 20 times its loss for
  .89 to 1.10 (`179fa76b9`). It cut the squared error within 1.4 m by nine tenths and fought level or a little better. The two
  readings by the catalogue of strikes are gone (`597964b61`). *Shown.*
- **It holds the blow coming, so a blow priced beside it counts twice.** *Shown.*
- **Two foes cost .79 of the sum of each** (`16d74daf4`). *Shown.*
- **Does not: how he models his foe hardly moves his play.** No reply, the foe still, carried on or measured: .469 to .498 against itself
  (`42690292f`); replies searched, .513, removed; a per-opponent correction raised the error. *Repeated.*
- **Not yet: the Skeleton's own bouts.** The Warrior reads it as a foe that out-hits him and keeps off while it stands.

## Walks

- **Works: a walk timed as the record's walks arrived, where both bodies stand** (`walkArrivalTime`, `67f110d23`): .614 when new, and in the
  Warrior's default. Fitted on walks that arrived it is four times too short, as those let go are left out, and on the tail it
  decides nothing; under the state value's leaf it does. *Shown.*
- **Does not: a walk that arrives at speed**: 21 to 25 fewer won in a hundred, twice (`5a07eaa91`). *Repeated.*
- **The square walk beside the walk loses or is level**, a play each 1330 for 1446, 1295 for 1429 and 1421 for 1451; over 300 bouts −1.7 ±5.2
  with bouts 8.9 s shorter. **The run beside the walk** ends bouts 5 s sooner, wins no more and falls .43 for .26. Both stay
  pickable. *Repeated.*
- **One navigator is level with two**: over 300 bouts the Warrior's default wins .51 ±.06 without Local clearance, the fighter that does
  not search .45 ±.06. Local clearance found a route only where the way was straight, so it is gone. *Shown.*
- **A gait chosen inside the walk is level with the gait searched as a branch.** *Shown.*
- **A place to strike from is picked where the body has room**, by the navigator's own clearance: of the solids and of every other
  fallen body. Picked by the foe alone, it stood inside the crypt's sarcophagus or the next skeleton for 249 of 250 refused
  seconds. One clearance says where a walk goes and what it is sent off: a second, .9 m about a fallen body, held it still between
  the two for two minutes. *Shown.*

## The leaf and the state value

- **The tail, a line played on to 20 s by its own prices, falls half as often as a table leaf, at a quarter more compute.** The state value read
  from the two bodies alone (4 KB) with refit walk times wins 93.0% of 300 bouts for the tail's 92.0 at 2.89 times the no-op's compute
  for 3.69, and falls .51 a bout for .26. Nothing tried takes those falls away: they move from the back step to the walk to a kick. So the
  frontier holds one of each. *Repeated.*
- **Weighed by when it says the life comes** (`state-value-by-when`, `2dbbce2ff`) it beats even weighing, .575, with as many falls. *Shown.*
- **Does not: reading truer held out is not by that a better guide to choosing** (.646 for .750, `b6899c153`). It reads who is ahead, not which
  leaf is better: across one search's leaves it spreads .03 for the tail's .46. It learns from the play of the Mind whose rows it fits.
  *Shown.*
- **The leaf judges a position well; where each Option is said to end is what is wrong**: read at the true ends it puts 47 of 54 pairs in
  order, at the said ends 15. *Counted.*
- **Mending one of the tail's errors alone stood the mirror off**, as they cancel (`df6bd5180`); authored line ends play even at best
  (`cdbe93aba`), and an Option run again wherever it is still offered lost 20.6 ±10.2 (`01af28a60`). *Shown.*

## The search

- **Works: a state worth the mean of its lines, guided by a prior that reads no Option's kind, at 10 runs.** Mean over best line .646 of 576
  bouts (`e5eacbb22`); the prior .619, as strong at 10 runs as 50. Warm starts keep only what a search found past each first step (.565).
  *Installed.*
- **Works: a chooser keeps a running walk's target its second** (none .397); no measured charge for switching replaced it. *Shown.*
- **Does not: keeping it while the walk is on time by its own price** (`17a97f4d5`), so he would not go from one foot's kick to the other's:
  as much of the fight went on changed walks (25% for 27), for the spot jumped too and put him behind. 37 of 48 crypts won for 128 of 144
  (−.12 ±.13), mirror falls .233 for .210 a side ±.06: neither told apart. Taken out, as it did not do what it was for. *Shown.*
- **Does not: a perfect choice at each state would bring almost nothing**, +.4 ±1.0% of a life over 3 s, over 80 states with every Option forked 16
  or 32 times. More wins come from what the Options do, as the punch's window and timing did. *Shown.*
- **More runs or decisions buy nothing**, on the tail or the leaf (15 for 10, 30 a second for 20, 300 for 50). Nor do priors from each Option's own
  step, every end priced at the first run, holding an open Option, or playing Options forward. *Repeated.*
- **The `valued` chooser, every line two deep with no leaf or prior, is weaker and dearer**: 1347 at 7.7 times the no-op's compute for 1408 at
  3.1. *Shown.*

## Timings and cost

- **20 decisions a second and a search every .1 s**: 20 Hz plays 60 even for a sixth less, 10 Hz loses (.344); a search every .05 s won .807
  against .2 s, .25 s lost (`0e79d9e37`, `9d1de3287`). Seeing 50 ms sooner is worth about .04. *Counted.*
- **Deciding again as a stroke ends loses**: falls .59 for .45 over 300 bouts (`4d82b0b6c`). *Shown.*
- **No cache of the search saves time worth reading**, and reading a state once for all its Options saves nothing: the time is in walking the
  predictors' trees (`a2151597c`). *Shown.*

## Choosing without a search

- **Works: drawing by the search-order prior's chances** (`unsearched`, `5fcd2ee91`). It reads an Option by what its first step brings and where
  it leaves the body, never by name. He beats the opponent that stands and the one that collapses, 7 of 7 inside 90 s. Taking the likeliest
  instead lies braced for good after his first fall, as what is taken at many looks hides what is taken at one. Its rating waits
  for the hub's plays. *Shown.*
- **Does not: a table of prices by an Option's name is dead with the next skill** (`e9d705153`): it never went to a foe that waits. Gone.
- **A whole-fight learned policy (PPO, NEAT, evolution, cloning) never passed a bar against a designed mind**; learning won only on single
  skills, on the earlier golem physics (`58afe766`, `c83e592d`). *Repeated.*

## The frontier of the empty-handed man

A fighter is a configuration: a body, its loadout, its skills and its Mind's settings. The frontier is the fighters no other is both
stronger than (rating) and cheaper than (compute, times the no-op Mind's), on the game as it stands. The hub reckons it (`GET /frontier`).
The Arena offers the few the owner chose, listed by hand in [`hub/frontier.json`](../../hub/frontier.json); no rating changes that list. What the search of
December 2026 left:

- **Two kinds of fighter**: the tree on the tail (`eca297`, 1339 at 3.63 times the no-op's compute, .26 falls a bout) and on the state
  value's leaf (`b0566f`, 1254 at 2.92, .51 falls). A rating moves with who is in the pool: before the still opponent and the reflex got up
  they read about 1420 and 1370. The Warrior's default is `eca297`'s setup.
- **What brought the gain was the punch**: begun as the bodies meet (+19 in a hundred) and from close in (+9). Of 31 one-part changes to the Mind
  from `210a6c`, none is shown to gain. *Shown.*
- **Level, so left to choice**: `balance/push` for `balance/thrown`, the roll and Rock up beside the ways up, the lowered stance (never taken), the
  brace (3 s less down a bout), the prior on the leaf. Worse: strikes' outcomes left out, the square walk, the `valued` chooser. *Counted.*
- **A gain found by a search shrinks when read again**: call an added skill one only once the rows show it run. *Repeated.*

## The rat

Last read in November 2026, on the Warrior of that week: the rat took 1 HP or more in 40 of 48 bouts, won 9 and was alive at 60 s in half.

- **Works: steadiness 25**, 42 of 48 for 17 at none; **its Mind at its best line and aggression 5**
  (`option-aggressive`), 38 for 29 on the mean; **the bite's hold and reach made true to its teeth**, 16 of 16 in its drill.
- **Does not: a foe's pressure read from his strikes' rate** held it off, .73 of its life a second for .04 measured. **A bite at a shin
  ends with the shin lifted for a stomp and the rat rolled**, whatever the hold's length or the neck's level. Down, it steps
  before four paws bear and rolls again. No Mind setting keeps it alive longer: killed within 60 s in 17 to 29 of 48 under each.
- **Not yet: a way out of a stomp but its gaits**, and its Mind priced from its own bouts.

The full record is `git show 04d42b003:docs/plans/2026-11-24-rat.md`.

## Measuring a Mind

- **Level is read on 300 bouts from shared starts, wins with falls and margin beside them.** 180 tell a gain of ten in a hundred and no less; +10.6 at
  47 bouts was +2.0 at 300. Read a change on two plays or two setups, and on the starts only the second has. *Repeated.*
- **One play's rating of 132 bouts moves 35 points or more by luck**: 1521, 1556 and 1523 for one fighter, and `1e7a48`'s 1541, whose 121 wins were 112 on
  the ratings it met. *Repeated.*
- **Compute is read in three quiet rounds**: one fighter read 2.52 to 3.31; two are told apart past about 10%. A process's first turn reads
  high and is left out (`102136cc0`). *Repeated.*
- **A predictor is judged first on tries it was not fitted to**, life dealt and taken beside the net, then by forks where it changes the choice,
  and by bouts only against harm. A fork's label is sure for seconds and place, not for life. *Shown.*
- **A mind cannot fight better than its skills deliver** (`747e9f47`), a rating a health lead can win measures static blocking (`57874d73`), and
  mirror pools rank a mind by its own shape (`87b74cb6`). *Repeated.*
- **A drill's own orders may make its figure**, and a bar's two halves must be one command's protocols. *Shown.*

**Not yet tried**

- **What the chosen moments hold that a start does not**: the foe's action and its progress, the seconds since the body's own last action.
- **A search spread over steps that keeps its work.**
- **A universal value function of authored features.**
- **Several units beyond two on one**, each body and loadout crossed; Skeletons are priced about 20 times what they deal.
