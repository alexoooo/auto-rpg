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
fight back. A new record rating (`GET /ratings`) is read beside that, not the bar.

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
  task end honestly. The hub now gates them and lets a task close not met, with why.

## Why the head

Read on 2026-12-02 at `c269aae7b`, over 22 bouts of the two highest-rated fighters on the hub's
frontier (`option-tuned-52e431` against `option-tuned-8b7a7d`, every league gap, both sides),
by throwaway scripts on `buildBout` and the blow hook (`watchBlows`):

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
  judged by an agent that made no change; its fights gated, its changes counted, and an end that
  is not a success closed as one, with why. This plan adds its goal, its order and its readings,
  and repeats none of those rules.
- **It enters as a `straight-punch` variation a fighter holds** (`"straight-punch/head"` in its
  `skills`), so a fighter not holding it plays as before, its Option aimed at the head (`high`).
- **Its drill is the punch cell's trials it is offered** (`punch`, its high mark).
- **Its opponents fight back, and stay the same through the task** (step 0): the strongest
  fighters rated as the task opens, not a panel drawn from the frontier at each reading.
- **The gate is read before the punch is read by it** (step 1). The fight reading says the punch
  as it stands does nothing; some of its bouts say it helps. Which to believe is settled on a skill
  known to win, in minutes, before hours are spent changing the punch toward a reading that may
  not be able to pass anything.

## Steps

### 0. Judge against opponents that fight back

A change to the hub, made by whoever keeps it, before the task. It is one rule for every skill.

- **A task's panel is fixed as it opens**: the highest-rated fighters of its body, as many as a
  panel holds now (`PANEL_SIZE`), written on the task's opening fact. The fight reading
  (`fightMatchups`, `hub/fights.mjs`) and the finish (`hub/finish.mjs`) play those through the
  whole task, in place of a panel drawn from the frontier at each reading. The ratings are fitted
  again after every trial and finish, so a panel read from them each time would change under the
  task, and a change could not be set beside the code it changed state by state.
- **The finish's subjects are the panel's fighters too**: each paired with itself holding the
  skill and not, a pair once however many of the panel share it, its own pair left out of its
  opponents. The frontier's cheapest is no longer one: the first finish played two bare Minds
  holding the punch as its fighters, and their pairs add bouts that differ by nothing.
- **What that comes to for this task**, read from the record on 2026-12-05: the six highest-rated
  are `option-tuned-runs-5-04cfa1`, `option-tuned-best-1-9bccc0`, `option-tuned-8a5fe8` and
  `option-tuned-runs-20-e6d69e`, all four holding the head punch from the first run, then
  `option-tuned-best-1-6c1142` and `option-tuned-keeps-0.75-9b2e14`. So the punch is judged
  against fighters that throw it, and its panel was shaped by the first run's bouts: it is fixed
  before any bout of the new task, not before any bout of the punch. The fighters the first
  finish's gains were against (`option-tuned-initiative-0.5-bbf583`, eighth by rating,
  `-initiative-0.6-958c63` and `option-tuned-8b7a7d`) are not on it.
- **What the finish can see**: at the third finish's spread (± 0.095 over 66 pairs), five pairs
  of fighters against the rest of the panel, 22 bouts each, are about 500 pairs, read to ± 0.035:
  a gain above 0.07 a bout. Its trial, one fighter, is about 110 pairs, ± 0.073.

### 1. See that the fight reading can pass a skill that wins

A task opened on `man`, `straight-punch/moving`, its cell `punch`: the trunk punch every fighter
holds, which decided every fight read above. Its measure is the reading the head punch gets: the
best Warrior holding it against not holding it, 3 s on (`FIGHT_HORIZON`), against the same panel.
It is probed to `FIGHT_GATE` states whatever its first states say, then closed with its reading as
why; nothing is changed on it.

- **Its gap above twice its error**: the gate can see a skill that decides fights. The head
  punch's flat reading then says the head punch adds little to a Warrior that already has the
  trunk punch, and step 3 works from it.
- **Not above**: the reading cannot pass the skill fights are won by, and would pass no other. It
  is mended first, by whoever keeps the hub (it is the referee's, never the task's agent's), from
  how long after a state it reads, what it scores there and which states it forks; then this step
  is run again. The head punch's task is not opened on a gate that fails here.
- **One thing clouds a flat reading**: the Warrior the hub reads (`bestOn`, the best of the
  frontier) holds the head punch since the first run, and the Mind took that at 94% of the states
  it was on offer, so it may stand in for the trunk punch taken away. Before the gate is blamed, a
  flat reading is read again on that Warrior's base, `option-tuned-runs-5-9459a0`, which holds no
  head punch: the fight reading given the fighter to read, a change to the hub with step 0's.

### 2. Read the punch as it stands

The old task closed, not met, with why; a new one opened on `man`, `straight-punch/head`, its
cell `punch`, on the code as it stands. Its measure, its look judged by a fresh agent, its fights
probed to `FIGHT_GATE` states against the new panel whatever its first states say: this step is
the reading. Where they show it helps, its trial (the finish on the best Warrior holding it). Met
there, it goes on to step 4. The record says to expect a flat reading: two of the three
opponents that fought back in its last one are on the new panel, and it read nothing against
them.

### 3. Make it fight better, where it does not

The task's changes. The leads, from the readings below: the Mind takes it nearly everywhere it is
offered and trades blows doing so (it dealt 0.007 more and took 0.013 more at `1b77aa8fdd77`), so
when it is chosen and what it is priced at (its predictor; before one, the hand-set guess) come
before its motion; and what it leaves open, its own upper and middle trunk taking more. Its gains
in bouts were against one opponent, `-initiative-0.5-bbf583`: what that fighter does that the
punch answers is read from those bouts (`GET /bouts/<fighter>`).

### 4. Tune, install and finish

The task's Tune, then the hub's install runs and its finish, in the recipe's order
([install and confirm](../recipes/skill.md#5-install-and-confirm)).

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
- **At code `1b77aa8fdd77`**, read whole, 245 states: −0.0001 ± 0.0066. By opponent: the bare
  Mind +0 at 5 states; `option-outcomes-7eab9b` +0.004 ± 0.0116 at 80; `option-tuned-8a5fe8`
  −0.0004 ± 0.0116 at 82; `option-tuned-best-1-9bccc0` −0.0039 ± 0.0117 at 78, all three holding
  the head punch themselves. Over 648 pairs the Mind began it in 94%; holding it, the fighter dealt
  0.007 more and took 0.013 more.

**Its finishes, on 2026-12-05**, three, none met:

- **The first, at `38a851d22`**, by the bar then, a rating above the record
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

**Every holder beside its base, from the record's games on 2026-12-05** (won, drawn, lost; never
the same bouts, so none of it is the finish's reading):

- **Where a holder and its base both met an opponent**, the bare Minds aside: holding it
  194-22-202, a score of 0.49 a bout; not holding it 141-4-163, 0.46.
- **Its gains are against one opponent.** Against `-initiative-0.5-bbf583`, `best-1-9bccc0`,
  `runs-5-04cfa1` and `runs-20-e6d69e` went 32-0-34 together where their bases went 20-0-46. The
  holder made from `bbf583` itself, `90dbcc`, with the most bouts of any, did no better than it
  against the opponents both met: 12-0-10 against 13-0-9, 13-0-9 against 16-0-6, 36-12-40 against
  24-2-18, 24-0-20 against 24-0-20, 10-0-12 against 8-0-14.
- **The four highest-rated fighters hold it**: `runs-5-04cfa1` 1140 (its base 1065),
  `best-1-9bccc0` 1137 (1082), `8a5fe8` 1097 (992), `runs-20-e6d69e` 1092 (1061), over 88 to 308
  bouts each; the best not holding it rates 1082. `-initiative-0.6-17ffe2` rates 1067 (1044),
  `option-outcomes-7eab9b` 1048 (856) and `90dbcc` 1077 (1079). These gaps are not the punch's
  alone: the bare Mind holding it rates 921 where the same Mind without it rates 776, each over
  its own bouts against its own opponents.

Not known: whether a skill worth a bout in ten shows as more than a hundredth of a bar 3 s after a
state, the size the fight reading can see at 240 states. Step 1 reads that on the trunk punch; the
finish in the same bouts, at the pairs step 0 gives it, reads the head punch's bouts themselves.
