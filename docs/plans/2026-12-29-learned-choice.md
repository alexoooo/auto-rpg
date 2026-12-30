# Is there a better way to choose?

**Planned 2026-12-29.** The owner: "it seems hard to imagine that the way we are choosing Options is anywhere near optimal"; "can we use some radically different
approach to choosing Options (e.g. NEAT or something totally out there), that can be much better than what we have now?"

**The question**: can a network trained on real fights, choosing among the same Options, beat the Planner (`option-tuned`) that it starts as?

It is asked of the empty-handed Warrior against the Planner alone. That is the easiest form of it: one body, one foe that never changes. If nothing is won there, more training against more
foes is not worth its hours. If much is won, there is room, and the last section says what follows.

## What is known

- **The search cannot see a foe change.** In the states it imagines, the foe moves on for half a second and then stands. It never falls, answers or loses life
  (`situationAfter`, [imagined.ts](../../src/minds/option/situation/imagined.ts)). So "knock him down, then finish him" cannot be planned. A network that learns from what followed needs no such picture.
- **It mostly tries each Option once.** It makes 10 runs, and every Option on offer gets one before the prior guides any (`treeSearch`).
- **How much better choosing could be is not settled.** The best of the forks brought +.4 ±1.0% of a life over 3 s ([minds](../approaches/minds.md#the-search)). That is 80 states, one choice changed at a time and 3 to 6 s
  looked at. It cannot show what a different way of fighting would bring, and small gains made every few seconds add up.
- **Learning from outcomes was hardly tried on this body.** The one chooser fitted to them had alternative futures from 18 states (`e9d705153`).
- **A copy of the search starts behind it**: 1015 for the tree's 1139, made from five bouts (`git show e495fb6ec^:docs/plans/2026-12-02-learned-chooser.md`).
- **A network on top of a Mind has won before, on the golems**: 70.5% for its base's 53.1 over 144 new bouts, from 78,000 decisions. Longer runs of an earlier form of it came out 23 points worse on one seed and level on another
  (`git show c83e592dc:research/lab/LEARNING-LESSONS.md`). So seeds matter, and one good one proves little.

## The idea

**The Planner prices each Option as today. The network adds a number to each price, and the selection takes the best as it always does.**

- **All at nought, it is the Planner**, to the bit. Nothing has to be copied first, and what training changes is all its own.
- **It can overrule the search**: the most it may add is enough to put any Option on offer first.
- **It cannot do what the selection would not**: an Option not on offer stays so, and a strike under way is not let go.
- **It is trained by what exists**: PPO (`research/run-train.py`), and the seam every learned part has (`Learner`, [learner.ts](../../src/core/math/learning/learner.ts)).

**Why not the others.** NEAT and other evolution learn from a bout's result alone: 100 candidates, 50 bouts each and 100 generations is 500,000 bouts, two weeks at the 2.5 s a bout the hub's mirrors have taken. A network in place of
the search would think far quicker, but has first to win back what a copy loses. It comes after, if there is room.

**What it is not**: general. It has an output for each Option by name, so it is dead with the next skill, as [a table of prices by name](../approaches/minds.md#choosing-without-a-search) was. That is accepted for a question asked once.

## The steps, in order

Each is committed on main by itself, no default moved, with the checks AGENTS.md names for it.

### 1. A chooser that adds to the tree's prices

- **A new kind, `corrected`**, beside `tree` in [parts.ts](../../src/minds/option/choosers/parts.ts): the tree's config, with `learning` (a trainer answers it). The most it adds is a number of the code's own (`MOST`). A trained network's place in the config comes with the first one worth playing (step 5).
  What makes the tree chooser is split so that both kinds use it. The tree gets no flag.
- **It adds in one place**: to each offer's `worth`, by its Option and target, where the chooser prices it (`Appraise`).
- **What the network reads**, all of it known to the Mind already:

| Input | From |
| --- | --- |
| how the two stand, move and are, their lives, a blow coming | the state value's features (`BODY_FEATURES`, `featuresOf`), less those that read the Options on offer |
| for each Option and target: on offer or not, and its price less the best | the last decision's offers |
| for each Option: whether it runs, and the seconds since it last ended | the set running, and a memory of its own, saved with the Mind |

- **It decides when the Mind does**, every .1 s. What it adds is one decision old at most, in training and in the game alike.
- **`learning` is set by the trainer alone**, as `steered` is for a gait. With no trainer it adds nothing and asks for nothing.

*Done when* a `corrected` Warrior plays a bout to the last digit as the Planner does, with no trainer and with every answer nought, a save made half-way loads and ends the same, and the fingerprint moves no line.

### 2. The fight it learns in

- **The environment is a file**, `research/minds/environments/choice.json`, of the kind `cases` ([case-learning-environment.mjs](../../research/case-learning-environment.mjs)): the `fight` of the `baseline` evaluation, its condition drawn. The foe is
  `option-tuned`, the side either, both empty-handed, the gap anywhere from 2.5 to 5 m, `split` `train`.
- **The learning Mind is made as a learnt gait's is**: the server gives the environment a function that turns the preset into the `corrected` one (`configureMind`, `KINDS`). `presetMind` takes a gait's request alone today, and learns this one.
- **The reward is the score that ranks a checkpoint, and the lead on the way to it**: each decision, how much his life less the foe's has grown; at the verdict, 1 for a win and .5 for a draw. The evaluation gets the one percept that needs, the lead's change a second.
- **A decision counts for about 20 s**, as far as the search looks: `--gamma .995` at ten a second.

*Done when* 20 bouts with every output nought score what the Planner scores from the same starts, bout for bout, played through the environment.

### 3. The hub runs a training

An agent's shell may not start one, and there is no route for it. `POST /trainings { by, environment, seed, decisions }`, `GET /trainings` and `DELETE /trainings/<id>`:

- **On a commit**, in a worktree of its own, so main can move meanwhile. The foe and the learner are of that commit. [The trap about its packages](../traps.md#worktrees-and-packages) is read first.
- **In turns of about half an hour**, each going on from the last one's `model.zip`, so that ratings and skills get theirs between. Stopped, or cut short by a restart, it goes on from its last turn.
- **On no more lanes than the machine allows** (`AUTO_RPG_LANES`), the trainer's own threads counted.
- **At every 500,000 decisions it plays the checkpoint** with no noise from the same 100 development starts, kept out of training, and keeps the score, the lead and the falls.

*Done when* a run of 50,000 decisions, stopped once and gone on with, leaves a checkpoint, its reading and a log `GET /trainings` shows.

### 4. Two numbers set, then the first run

From that short run's own observations, before any longer one:

- **The most it adds** (`MOST`): the gap between the best and the worst price on offer, as wide as 99 in 100 decisions have it, halved.
- **The noise it explores with** (`--log-std`): what changes the pick in about one decision in ten. More would have him change his mind too often to finish a walk.
- **How fast it goes.** At some 250 decisions a bout and the hub's 2.5 to 2.9 s for one, a million is about three hours. That is reckoned, not measured, and slower than [the guide's](../recipes/training.md#the-run) 45 minutes because the search still runs.
  `--profile` says what is the search's and what could be saved.

**The run**: one seed, 2 million decisions, the trainer's defaults otherwise.

| At 2 million, on the 100 development starts | Then |
| --- | --- |
| a checkpoint scores 60% or more | a second seed, and both on for as long as the 40 hours last |
| none does, and he plays differently | one more run with one thing changed, named from what is seen: the noise, the most it adds or the reward |
| none does, and he plays as the Planner | the learning is at fault: the environment is looked at before anything else |

The bar is set against what the learner began as, which scores 55% on these starts (`GET /trainings/7055f35902`, the reading of no decisions): the starts drawn favour it.
One seed goes 1 million decisions in 5.2 hours on the laptop's 8 lanes, so two seeds of 5 million do not fit.

**The first run (`7055f35902`) does not answer this table.** Its best checkpoint scored 61%, at 1 million, and its last 42%, but each of its 15 turns began on the same seed and so played the same starts under the same noise.
A turn now has starts and noise of its own.

**Played again with nothing else changed (`8a44be7a5a`), he learnt to fight worse**: 37% at half a million decisions for the untrained 55%, the reward falling with it, and the run was stopped there. A step of the learner read some 45 bouts, too few to tell a better number from a lucky one.
On a made-up chooser with some prices wrong, four times the bouts a step (`rollout` 1024, `batch` 16384) got closer to the right picks than the defaults on both seeds; learning only from the Options on offer did not help beside it.
So that is the one thing changed, and the next run is the second row's.

**No more than 40 hours of the machine in all.** Past that it ends with what it has.

### 5. The answer

1. **The best checkpoint by the development score** of each seed is installed as data, and picked in the Arena by its chooser's name.
2. **It meets the Planner once**, 150 starts from both sides, none used before (`POST /lapses`, `starts: 150`), on the training's commit. Luck alone moves a score of 300 bouts by 6 points either way, 95 times in 100.

| Score over 300 bouts | Read as |
| --- | --- |
| 60% or more, on both seeds | there is room |
| 50 to 60%, or one seed alone | a little, or luck: 300 more bouts, once |
| 50% or less | none found by this. It does not prove there is none |

3. **It meets the rest of the frontier**, beside what the Planner scores against them. Better against the Planner alone is a trick that works on one foe.
4. **What he does otherwise is watched and counted**: which Options he takes more, what he takes after a foe falls, how often he changes his mind, how often he falls. This is worth having whatever the score. It says what the search fails to see.
5. **A fresh session is asked to break the result**: starts shared between training and test, a foe not the Planner of today, a side favoured.

### 6. Written down

What it came to goes in [the approaches](../approaches/minds.md#choosing-without-a-search). This plan is deleted.
With no room found, `corrected`, its environment and its networks go with it, being settings added for a test. The hub's route stays.

## If there is room

Each is a plan of its own, in this order:

1. **Teach the search what the network found.** If he wins by going after a man he has knocked down, a strike's model can say how often it fells and the search can plan it, for every body and with no network.
2. **One score for any Option**, read from what the Option brings and never from its name, so that a new skill is chosen the day it is made.
3. **A pool of foes**: the frontier, and his own earlier selves.
4. **How an Option is done, beside which**: the aim, the pace of the walk in, the moment of the throw.
5. **No search**: the network alone, for a fighter that thinks for a tenth of the time.

## What could mislead

- **A run that fails says little of the question.** Step 2's twin bouts and step 4's third row are there to tell a broken trainer from a Mind with nothing to gain.
- **The strikes change under it.** [The strike plan](2026-12-29-strike-aiming.md) is at work on the same punches and kick. The training and its answer are both of one commit, so that harms neither, but the network is not one to keep in the game afterwards.
- **Many checkpoints are read on the same 100 starts**, so the best of them reads high. Only the 300 bouts of step 5 count.
