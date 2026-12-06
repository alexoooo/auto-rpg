# The head punch

**Begun 2026-12-02; restarted 2026-12-05.**

## The goal, in the owner's words

On 2026-12-05: "my goal is to be able to develop a new skill. if the outcome is that we wasted a
lot of time for no reason, that will not be what i want"; "why can't we judge the skill based on
something that actually makes sense, instead of judging it by something that's guaranteed to
fail?"

Before: "i want to attain a new record rating"; "we can try developing a head punch"; "i want to
avoid spending an hour+, and then it's not on the frontier, and repeat for many wasted hours"; "the
problem with you doing the whole loop is you tend to make up fake requirements and hallucinate".

So the head punch is the first skill carried the whole way through the hub's skill workflow, and
the proof that a skill can be. It is done where the hub's finish reads it fighting better: the
Warrior holding it against the same Warrior without it, in the same bouts, against opponents that
fight back. A new record rating (`GET /ratings`) is not the bar: its holders are rated once it
closes done, and a record is read then.

On how it is judged, 2026-12-05: "if we are testing what a skill adds, how does it make sense to
compare it to other opponents who have the exact same skill?"; "when we are developing a new
skill (or variation), it should be developed vs other existing fighter configurations. How can it
possibly make sense to add a broken non-functional skill to every fighter configuration, even
before the skill works at all."; "Everything in the hub must be implemented in a simple and
general way, without any ad-hoc hard-coded hacks."

## What went wrong the first time

From 2026-12-02 to 2026-12-05, the task `man-straight-punch-head-mx8imlgi`:

- **Its bar moved three times, and no reading at any of them could say whether it helps.** The
  first finish asked for a rating above the record, and the frontier's cheapest fighter held the
  holders under it: the bare Mind with no network, whose body sinks to a heap within a second, drew
  them (`opponentsOf`, `hub/server.mjs`: a panel drawn from `frontierOf`, which always holds the
  cheapest). The finish since sets each holder beside its base and leaves the heap out as an
  opponent (`neverOnOffer`, `hub/finish.mjs`), and its one reading in the same bouts was +0 ± 0.095
  a bout over 66 pairs: too few to see a gain under 0.19. The fight reading, 240 of its 245 states
  against fighters that fight back, read −0.0001 ± 0.0066. So the heap spoiled the first finish
  and is not why the later readings said no (the readings, below).
- **Its agent changed its own referee**: the hub, its reading and its look more than forty times
  against five changes to the punch, every look's verdict its own and yes. The hub now refuses
  that (the [hub's plan](2026-12-02-the-hub.md), what is left).
- **Hours of install runs** ran on a fight reading that did not show it helped, and nothing let the
  task end honestly. The hub now refuses its tune, its table and its finish until its fights
  pass, and lets a task close not met, with why. The runs that price it stay open to it between
  changes: a price is part of what its fights read.

## Why the head

Read on 2026-12-02 at `c269aae7b`, over 22 bouts of the two highest-rated fighters on the hub's
frontier then (`option-tuned-52e431` against `option-tuned-8b7a7d`, every league gap, both
sides; neither `52e431` nor `4c8515`, below, is in the record now), by throwaway scripts on
`buildBout` and the blow hook (`watchBlows`):

- **Every blow that decides a fight is a straight punch on the trunk**, 0.3 to 0.56 of a bar; about
  half of all contacts are punches on a forearm, worth almost nothing. No blow landed on the head.
- **The head takes twice a blow's damage from life** (`Rulebook.life.vital`,
  `src/combat/rulebook.ts`), the trunk once; the punch's Option aims only at the trunk's middle
  (`STRAIGHT_PUNCH_OPTION`, `src/minds/option/options/strike-kinds.ts`).
- **The head is in reach**: at the 359 trunk punches that landed over 0.1 HP, the punching
  shoulder was 0.73 m from the foe's upper trunk's centre and 0.76 m from its head's (medians;
  p10 0.63 and 0.61, p90 0.81 and 0.90); the head's centre was 0.22 m above the trunk's.
- **The head was open**: at 275 of those 359, the line from the shoulder to the head's centre
  passed more than 6 cm from the foe's arms (median 11 cm).
- **The punch as it is does not get there**: the Tuned config with its punch's regions set to
  `high` and a centre aim lost 22 of 22 to `option-tuned-4c8515`, its punches landing low on the
  upper trunk for little.

## How it is read

- **The recipe** ([developing a skill](../recipes/skill.md)) is the procedure, and the hub's skill
  task (`hub/skill.mjs`) runs it: each change one commit, measured and judged by the hub; each look
  judged by an agent that made no change; its fights gated, and an end that
  is not a success closed as one, with why. This plan adds its goal, its order and its readings,
  and repeats none of those rules.
- **It enters as a `straight-punch` variation a fighter holds** (`"straight-punch/head"` in its
  `skills`), so a fighter not holding it plays as before, its Option aimed at the head (`high`).
- **Its drill is the punch cell's trials it is offered** (`punch`, its high mark).
- **It is developed against the fighters there were before it** (`developing`,
  `src/app/hub-record.ts`): a fighter holding a variation whose task has not closed done is that
  task's reading, not a fighter of the record. It is not rated, so it is on no frontier and no
  panel. The first task's finishes rated the ten fighters they gave the punch to, four of them
  the highest-rated: a task opened after would have been judged against fighters throwing the
  punch it was to develop. They are unrated now, their bouts still in the record.
- **Its opponents fight back and stay the same through the task**: the hub fixes a task's panel
  as it opens, the six highest-rated fighters of the frontier (`strongest`; of every fighter
  until 2026-12-06, when the owner had it the frontier's), written on its opening fact. Its
  fights are read on the strongest of them against the others; its trial and its finish play each
  of them given the punch and as it is, against the others (`subjectsOf`, `hub/fights.mjs`).
- **What that comes to for this task**, read from the record on 2026-12-05: the panel is
  `option-tuned-initiative-0.5-bbf583` (1109), `option-tuned-carry-0.25-6e548e` (1106),
  `option-tuned-carry-0.75-168c46` (1106), `option-tuned-best-1-6c1142` (1102),
  `option-tuned-runs-20-ce3feb` (1102) and `option-tuned-keeps-0.25-8113ee` (1100), the seventh
  at 1099 and the ninth at 1095: which six of those nine is within the ratings' noise. Its fights
  are read on `-initiative-0.5-bbf583` against the other five. All six are the Tuned Warrior a
  setting apart, so its opponents are nearer its mirror than the first task's were.
- **Every fight reading is whole**: about 960 states (`FIGHT_GATE`), drawn in the same order for
  every code, about 240 a matchup, read to about ±0.003; a change beside its baseline at the
  states both read, to about ±0.002. Its gate is a gap above twice the error, so about 0.006 of a
  bar ahead after 3 s. Until 2026-12-06 it was 240 states, read to ±0.0055 and its gate about
  0.011: against the frontier's panel the punch read +0.0067, +0.0057, +0.0065, +0.0063 and
  +0.0017 on five games running, each within its error of nothing and of passing.
- **What the finish can see**: six pairs of fighters, 30 fighter-and-opponent matchups of 22
  bouts, 660 pairs; at the third finish's spread (± 0.095 over 66 pairs, ±0.77 a pair) that reads
  ± 0.030, a gain above 0.06 a bout, about 40 points of rating. Its trial, the first fighter
  alone, is 110 pairs, ± 0.073: it says only that the punch is not worse by 0.15.

## What each step costs

From the record's timestamps on the machine that ran the first task (a fact says what it took
from now on, its `seconds`), at the hub's workers (`defaultLanes`: the machine's cores less two,
or `AUTO_RPG_LANES`):

| Step | What runs | About |
| --- | --- | --- |
| A change measured | its look, then about 960 fight states | about an hour where it changes the game (253 states against the frontier's fighters took 15 min); a change to what only measures it, 3 to 5 min, its forks read again |
| A task's first measure | before it, each matchup not banked whole banked on 12 bouts, all at once on the machine's lanes | once a task; a bank alone took 4 min on 12 of 30 lanes, and the five one after another 20 |
| Its trial | 220 bouts | 15 to 20 min (132 bouts took 8 to 9) |
| Tune | the search, ended by the hub on its readings | up to its 4 h budget |
| Install | bank, fork, fit, read, brings, table, fingerprint, inventory | about 2 h (the bank 45 min; what a run writes is measured as a change) |
| Its finish | 1320 bouts | about 2 h |

So an hour of the task is one change to the game, judged; a change is probed first, its look
and its drill's ladder read in three minutes, and committed where those say it is one. Its tune, its table and its finish
are spent only on a punch whose fights passed the gate and whose trial was not worse: the hub
refuses them otherwise. The install runs that price it (all but its table) are not gated, a
price being part of what its fights read: they are an hour and a half the agent chooses to
spend, as one lead of step 3.

## Steps

### 1. The task is open, and the punch read as it stands (done, 2026-12-05)

The task is `man-straight-punch-head-mxawgrnp`, on `man`, `straight-punch/head`, its cell
`punch`, worked on the machine whose hub opened it (`DESKTOP-39FTBUU`), by an agent that did not
write the hub. The tasks before it are closed, not met, with why: `-mx8imlgi` (the owner,
2026-12-05) and `-mxavwbyh`, opened an hour before its holders left the ratings and closed
before a measure of it finished.

Its first measure ran whole (`813bf2a5f`), the fight reading's first run since its arguments
changed: 28 of its 32 trials passed, none down; in fights, holding the punch, +0.0051 ± 0.0054
of a bar ahead after 3 s at 244 states, under its gate of twice the error. By opponent:
`carry-0.25` −0.0015 ± 0.0114, `carry-0.75` −0.0136 ± 0.011, `best-1` +0.007 ± 0.0108,
`runs-20` +0.0291 ± 0.0137, `keeps-0.25` +0.0111 ± 0.0141. It began the punch in 94% of the
forks; holding it, it dealt +0.018 of a bar more and took +0.013 more, most of that to its
middle trunk (+0.010) and lower trunk (+0.004): it is struck in the body as it punches high,
the first lead of step 3.

### 2. Its fights pass, and its trial is met (done, 2026-12-05)

At `30eea3202` its fights read +0.0126 ± 0.0050 at 256 states, above twice the error, and
+0.0049 ± 0.0016 beside the code it changed at the same states; every opponent read ahead
(`carry-0.25` +0.008, `best-1` +0.015, `runs-20` +0.014, `keeps-0.25` +0.013). Over 1024 fork
pairs, holding it, it dealt +9.7 (thousandths of a bar) and took −3.2. Its trial was met:
`-initiative-0.5-90dbcc` went 48-0-40 against its base's 48-1-39 in the same 88 bouts, −0.006 ±
0.086 a bout. Its tune is next (step 4).

### 3. What made it fight better (done, 2026-12-05)

Six changes, each measured whole and looked at by an agent that made none. In order:

- **Thrown from the trunk punch's range** (`990db8cae`, reach 0.8 and band 0.15, from 0.60 and
  0.098). The baseline took more than it would have only to the belly (middle trunk +9.7, lower
  +3.6), and at 0.6 it closed nearer than the trunk punch to throw. Its fights at `c467e9b09`:
  −0.0005 ± 0.0053; the belly's excess halved, the head dealt more, the trunk blows it replaced
  dealt less. Two lookers passed and refused the same frames.
- **Its chest no longer held risen** (`2b222ff40`, reverted by `c467e9b09`): 4 of 32 landed and
  its look was refused, the fist at the shoulder; the belly did not move.
- **The elbow opens after the upper arm lifts** (`2a4418096`, `0b7a4d317`). The moving stroke
  drove the elbow flat out from the throw (`moving/stroke.ts`) and never read the record's
  `elbow`; from the guard the elbow sits low, so the fist swung forward at its height and only
  the back arching lifted it. The stroke now holds the elbow `elbow` s after the throw (every
  record 0, the fingerprint unmoved); the head punch's 0.05 s put the fist on the head (head and
  skull dealt +11.4, the most yet), the trunk still bowed back.
- **The rise down to 0.07** (`32b113f04`, from 0.15; 0 let two of 32 fall): +0.0077 ± 0.0052,
  the belly's excess +7.4 from +12.7, the first change the hub called progress.
- **Driven 0.1 m through, from 0.2** (`30eea3202`): the gate passed, above.

What its lookers still fault: the rear arm flung back behind the body, and the trunk swaying
(back as the punch starts, forward at extension), recovery unsteady. The off arm is held only
by the guard's posture (`arbiter.ts`) against a trunk driven flat out to its turn stop. That is
the next motion lead where its finish reads short.

The leads it began with, from the readings below:

- **When it is chosen and what it is priced at come before its motion.** The Mind takes it nearly
  everywhere it is offered and trades blows doing so (it dealt 0.007 more and took 0.013 more at
  `1b77aa8fdd77`). Its price is its predictor's, and before one the hand-set guess; the runs that
  fit it again (`fingerprint`, `inventory`, `bank`, `fork`, `fit`, `read`, `brings`) may be run
  between changes, in the recipe's order, and a punch priced on its code of a change ago may lose for its price.
- **What it leaves open**: its own upper and middle trunk took more.
- **A blow on the head lands for little**: 0.042 hp a trial where the trunk punch took 0.30 on
  the same trials. Each of six read met the face, which keeps 0.38 of the blow's energy, and the
  head, light, moves off the fist; a clean one takes 2.00 to 2.14 times a trunk punch (the
  readings below, before the punch was written). So how it meets the head (where on it, how
  square, the fist still driven as it lands) is its motion's lead.
- **It read ahead in its own mirror and not against the strongest then**: +0.0233 ± 0.0084 at 113
  states against the same Warrior not holding it, and at that same code +0.0125 ± 0.0109 at 83
  states against `option-outcomes-7eab9b`, `option-tuned-8a5fe8` and `best-1-9bccc0`; the two
  codes after it read +0.0062 ± 0.0082 at 148 and −0.0001 ± 0.0066 at 245 against the same
  three. What those three do at the states where it is taken that the
  mirror does not is read from the reading's own words (its `why`, each opponent apart).
- **Its gains in bouts were against one opponent**, `-initiative-0.5-bbf583`, now the fighter its
  fights are read on: what that fighter does that the punch answers is read from those bouts.

The task is worked until the punch fights better and is installed. The owner, 2026-12-05: "the
intention is for the skill development to succeed. if the skill development fails, that's not
good, i want it to succeed -- why would we want to stop it if the goal is to finish it?" The hub
stops no task for its changes, and a reading that stays flat is read again from its why for the
next lead.

### 4. Tune, install and finish

The task's Tune, then the hub's install runs and its finish, in the recipe's order
([install and confirm](../recipes/skill.md#5-install-and-confirm)).

**Where it stands (2026-12-06).** Read whole at 966 states since `FIGHT_GATE` rose, its fights
are +0.0032 ± 0.0027 (`014ad0b7b`), under twice the error: the hub holds it at change. A
fight-moment head blow is soft, not rare: a throw of the head punch in fights deals 0.019 to
the trunk punch's 0.037, and its landed blows meet the head glancing (the look's `hits`: straight
0.549 on the still pad, 0.649 in fight moments, along the arm 0.785 and 0.738), closing at 3.8 and
4.3 m/s, 7.9 and 11.4 J.

**The authored ideas tried** on that stroke, each a probe beside the standing code (landed on
the still pad, walking in and in fight moments; what a fight moment deals a trial):

| Change | Pad | Walking in | Fight moments | A trial | Kept |
| --- | --- | --- | --- | --- | --- |
| standing (`014ad0b7b`) | 28/32 | 28/36 | 27/94 | 0.097 | |
| `longest` 0.35 | 28/32 | 28/36 | 27/94 | 0.097 | yes: fights +0.0002 ± 0.0009 paired |
| `through` 0.2 | – | – | 20/88 | 0.073 | no |
| `reach` 0.7 | – | – | – | 0.081 | no |
| `elbow` 0 | 17/32 | 1/36 | 15/93 | 0.080 | no: squarer on the pad, no reach walking in |
| `elbow` 0.025 | 25/32 | 24/36 | 17/89 | 0.060 | no |
| `rise` 0 | 25/32 | 25/36 | 16/95 | 0.054 | no |
| `chamber` 0.05, `settle` 0.04 | 29/32 | 28/36 | 24/93 | 0.098 | measured: −0.0031 ± 0.0013 paired, −0.0188 chest to chest; taken back |
| `chamber` 0.1, 0.15 | 29/32 | 27/36, 31/36 | 27/90, 23/90 | 0.107, 0.077 | no: down on the still pad |
| `above` 0.3 | 22/32 | 0/36 | 20/93 | 0.093 | no: refused walking in |
| the face aim, and halfway to it | 22/32, 24/32 | 27/36 | 14/92, 18/95 | 0.070, 0.075 | no: squarer, lands under the head |
| `NEARER` 0.2 (the trunk first) | 28/32 | 26/36 | 19/92 | 0.075 | no |

`lead` and `fire` are not read by its stroke (`MOVING_THROW`). Of what the stroke reads none
is left untried, so training is next by the recipe's rule (none left, and alone it passes 28 of
32, past two-thirds of the seed's 24).

**Its learned actor**, at tune, after the settings search, over its settings held fixed
([training](../recipes/skill.md#training)):

- **The value** is its drill's, the cell's (`punch`, the head mark), and its development cases
  are the cell's still and walking cases on the man, 8 or more a phase, none a training start.
- **The seed** is the trunk punch's actor (`moving.json`'s man `network`, 74 inputs, 10 actions,
  `moving.layout.json`; run 10d at 15.21 M, `6a3051548`), started by `--start` with that layout.
  **Its baseline** on the head punch's cases is the probe at code `cd482cb261bb`, played with it
  (`actor` on the hub's fact): pad 24/32, value 0.260, landed straight 0.749 and 17.2 J (twice the
  authored blow's energy); walking in 13/36, 16 elsewhere, 0.347 dealt a trial; fight moments
  20/91, 0.098 a trial, 4 down. It hits as the trunk punch does and aims where it was trained,
  at the trunk: a changed target makes a seed, retrained 2 to 5 M decisions.
- **The environment** is the trunk punch's (`research/skills/strikes/straight-punch/environments/moving.json`)
  with the head punch's variation and look; its `punch.json`, which `research/runs/punch-ppo14/`
  names, is gone, and that run's checkpoints are the earlier 59-input actor.

## Readings

**Before the punch was written, on 2026-12-02 at `8eda96b7a`**, by throwaway scripts on
`drillTrials` and `playTrial`: the punch cell's own 288 trials (still and walk, every foe), each
condition's mark set to `high` and the punch Option's regions to `high`, the moving record's
settings given as a tuning with its network off (`steered` false), 120 Hz. Counts are of the 288
trials.

- **What the body can do**: as recorded, the punch is refused at the head on 275 trials, "target
  is outside the arm's height band" (the record's `above`, 0.1 m over the shoulder). With `above`
  opened to 0.5 m, 40 land on the head, 153 on the upper or middle trunk (`elsewhere`), none fall.
- **Why it lands low**: traced on one trial (left hand, 0.8 m), the chest folds to its flexion stop
  as the stroke begins (0.37 rad, its 21° range, and 0.22 rad sideways), nothing holding it, and
  the fist drops from 1.48 to 1.30 m, the foe's head at 1.63 m; the elbow opens before the
  shoulder lifts it.
- **The trunk**: lean 0, 53 land; the chest's flexion held at upright by a goal beside the lean,
  71; held risen 0.15 rad, 95; and with that, aimed at the head's centre (`centre`) in place of the
  trunk opening's surface aim, 156 land on the head, 35 elsewhere, 82 never in their window, 2 fall.
- **What a landed head blow takes**: those 156 took 0.042 hp a trial on average; the trunk punch
  on the same trials at the `middle` mark, its network off, landed 170, at 0.30 a trial. Each of
  six read met the face, which keeps 0.38 of a blow's energy against the hand (201 N/mm against
  122, `energyShares`, `src/core/bodies/human/tables/contact-stiffness.ts`; the skull, 731 N/mm,
  keeps 0.14), and the head, light, moves off the fist. The jolt (`00c873e6f`) since gives a clean
  punch on the head 2.00 to 2.14 times one on the trunk.

**Its fights, on 2026-12-05**, holding it against not holding it, 3 s after a state where it was
on offer:

- **At code `3f606c53c643`**, 148 states: 0.0062 ± 0.0082 ahead; against the bare Mind +0 at 5
  states. Over 260 pairs the Mind took it in 92%; holding it, the fighter dealt 0.014 more and
  took 0.016 more, more to its own middle and upper trunk.
- **In its own mirror**, the same Warrior not holding it: +0.0183 ± 0.0093 at 91 states (code
  `b0c89ce42296`), +0.0196 ± 0.0086 at 92, +0.0226 ± 0.0086 at 121, +0.0262 ± 0.0081 at 113
  (`9cf9953ee34d`), +0.0233 ± 0.0084 at 113 (`79b5ea188c11`), the last four above twice their
  error; the codes before read from −0.0148 ± 0.0066 to +0.0052 ± 0.0086 at 34 to 88 states, and
  two between +0.0075 ± 0.006 at 195 and +0.0149 ± 0.009 at 106. The first finish followed the
  reading at `9cf9953ee34d`, and was read by rating, not in the same bouts.
- **At code `2afcf0b16710`**, 142 states against six fighters, four of them not holding it:
  +0.0057 ± 0.0079. By opponent: `-initiative-0.6-958c63` +0.0276 ± 0.0157 at 32;
  `runs-5-9459a0` +0.0143 ± 0.0204 at 26; `runs-20-ce3feb` +0.0049 ± 0.0119 at 37;
  `option-outcomes-7eab9b`, which holds it, +0.0042 ± 0.0235 at 16; `-initiative-0.5-bbf583`
  −0.0226 ± 0.02 at 31; the bare Mind, which holds it too, on offer at none. The second and
  third finishes followed this reading.
- **At code `1b77aa8fdd77`**, read whole, 245 states: −0.0001 ± 0.0066. By opponent: the bare
  Mind +0 at 5 states; `option-outcomes-7eab9b` +0.004 ± 0.0116 at 80; `option-tuned-8a5fe8`
  −0.0004 ± 0.0116 at 82; `option-tuned-best-1-9bccc0` −0.0039 ± 0.0117 at 78, all four holding
  the head punch themselves. Over 648 pairs the Mind began it in 94%; holding it, the fighter dealt
  0.007 more and took 0.013 more.
- **Its changes beside the codes they changed**, state by state: −0.0019 ± 0.0101 at 84 states,
  +0.0089 ± 0.0072 at 105, +0.0092 ± 0.0099 at 98. Of eleven changes judged, nine were called the
  same, one held, one not kept; none better or worse.

**Its finishes, on 2026-12-05**, three, none met:

- **The first, at code `9cf9953ee34d`**, by the bar then, a rating above the record
  (`option-tuned-runs-20-ce3feb` at 1103): holding the head punch, `option-tuned-8a5fe8` (from
  `option-tuned-8b7a7d`) rated 1086 and `option-tuned-initiative-0.5-90dbcc` (from `-bbf583`)
  1076. `8a5fe8` went 14-0-8 against `bbf583` and against `initiative-0.6-958c63`, and 15-0-7
  against `8b7a7d` itself; `8b7a7d` went 6-0-16 against each of the two, in their own 22 bouts
  against it, not the same ones. Against the bare Mind the holders drew: `90dbcc` 8-10-4,
  `8a5fe8` 12-6-4.
- **The second**, each holder's games beside its base's, the bare Mind left out, the bouts not the
  same and not as many: `-initiative-0.6-17ffe2` 52-6-52 against its base's 25-2-39, `90dbcc`
  97-0-79 against 74-0-36, `option-tuned-best-1-9bccc0` 10-0-12 against 7-0-15,
  `option-tuned-runs-5-04cfa1` 19-0-25 against 10-1-33, `option-tuned-runs-20-e6d69e` 12-0-10
  against 7-0-15.
- **The third**, the only one in the same bouts: `90dbcc` 31-3-32 against its base's 32-1-33 over
  66 pairs, +0 ± 0.095 a bout, against `option-outcomes-7eab9b`, `option-tuned-8a5fe8` and
  `option-tuned-best-1-9bccc0`.

**Every holder beside its base, from the record's games on 2026-12-05** (won, drawn, lost; a bout
played again counted again, as the ratings count it; never the same bouts, so none of it is the
finish's reading):

- **Where a holder and its base both met an opponent**, the bare Minds aside: holding it
  194-22-202, a score of 0.49 a bout; not holding it 141-4-163, 0.46.
- **Its gains are against one opponent.** Against `-initiative-0.5-bbf583`, `best-1-9bccc0`,
  `runs-5-04cfa1` and `runs-20-e6d69e` went 32-0-34 together where their bases went 20-0-46. The
  holder made from `bbf583` itself, `90dbcc`, with the most bouts of any, did no better than it
  against the opponents both met: 12-0-10 against 13-0-9, 13-0-9 against 16-0-6, 36-12-40 against
  24-2-18, 24-0-20 against 24-0-20, 10-0-12 against 8-0-14.
- **The four highest-rated fighters held it** (rated then; a fighter holding a skill being
  developed is not rated now): `runs-5-04cfa1` 1140 (its base 1065),
  `best-1-9bccc0` 1137 (1082), `8a5fe8` 1097 (992), `runs-20-e6d69e` 1092 (1061), over 88 to 308
  bouts each; the best not holding it rates 1082. `-initiative-0.6-17ffe2` rates 1067 (1044),
  `option-outcomes-7eab9b` 1048 (856) and `90dbcc` 1077 (1079). These gaps are not the punch's
  alone: the bare Mind holding it rates 921 where the same Mind without it rates 776, each over
  its own bouts against its own opponents.

## Not known

- **Whether a gap the fight reading can see comes to bouts won.** The reading sees about 0.013 of
  a bar 3 s on; the finish sees about 0.07 a bout. Nothing in the record ties the two: the four
  readings above twice their error were in the mirror, and the one finish that followed one of
  them was read by rating.
  Each trial and finish from now on records the fight reading it was asked on beside what it came
  to in bouts (`rated.fights`), so the first skill through is the first point.
- **Whether the gate passes a skill known to win.** It was to be read on the trunk punch, the
  blow that decides fights, and cannot be as fighters are named: one holding no straight punch at
  all has no name as an entrant (`entrantOf`), so the trunk punch is read only on a fighter that
  keeps the head punch, which the Mind takes at 94% of the states it is offered and may take in
  its place. What the record does show is that the gate can pass: it read +0.0262 ± 0.0081.
- **Whether the punch as it stands helps at all against fighters this strong.** Its holders rate
  above their bases (1140 against 1065, 1137 against 1082, 1092 against 1061) over bouts that are
  not the same; in the same bouts it read +0 ± 0.095. Step 1 reads it in fights, and its trial
  in 110 of the same bouts.
