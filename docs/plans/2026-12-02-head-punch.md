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

- **Its first bar could not be met by punching.** A rating above the record counts every bout,
  and the frontier the hub plays (`opponentsOf`, `hub/server.mjs`: a panel drawn from
  `frontierOf`) always holds its cheapest fighter, the bare Mind with no network, whose body sinks
  to a heap within a second; the head punch's fighters drew it, which held them under the record.
  The hub's own finish had already left the bare Mind out (never on offer), and on the best Warrior
  it read no gain: 0 ± 0.095 a bout over 66 paired bouts against three standing opponents, one of
  them itself holding the head punch. The finish also gave the head punch to the frontier's bare
  fighters, its holders drawn from the frontier too.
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
- **Its opponents fight back** (step 0): the strongest fighters rated, not the frontier's panel.
- **The cheapest reading first**: what a reading in minutes can answer is not spent hours on. The
  punch as it stands showed no gain either reading can see (its fights +0.006 ± 0.008, its paired
  bouts 0 ± 0.095), so step 1 only confirms that against the new opponents, and step 2 is the work.

## Steps

### 0. Judge against opponents that fight back

A change to the hub, made by whoever keeps it, before the task: the fight reading
(`fightMatchups`, `hub/fights.mjs`) and the finish (`hub/finish.mjs`) play the highest-rated
fighters that do not hold the skill, as many as a panel holds now (`PANEL_SIZE`), in place of a
panel drawn from the frontier; and the finish gives the skill to its body's highest-rated fighters,
not the frontier's (which handed it to the bare Minds). It is one rule for every skill, chosen
before any bout of the skill is played.

### 1. Read the punch as it stands

The old task closed, not met, with why; a new one opened on `man`, `straight-punch/head`, its
cell `punch`, on the code as it stands. Its measure, its look judged by a fresh agent, its fights
read whole against the new opponents; where they show it helps, its trial (the finish on the best
Warrior holding it). Met there, it goes on to step 3.

### 2. Make it fight better, where it does not

The task's changes. The leads, from the readings below: the Mind takes it nearly everywhere it is
offered and trades blows doing so (the fight reading at `3f606c53c643`), so when it is chosen and
what it is priced at (its predictor; before one, the hand-set guess) come before its motion; and
what it leaves open, its own trunk taking more.

### 3. Tune, install and finish

The task's Tune, then the hub's install runs and its finish, in the recipe's order
([install and confirm](../recipes/skill.md#5-install-and-confirm)).

## Readings

**Step 1 of the first run, on 2026-12-02 at `8eda96b7a`**, by throwaway scripts on `drillTrials`
and `playTrial`: the punch cell's own 288 trials (still and walk, every foe), each condition's mark
set to `high` and the punch Option's regions to `high`, the moving record's settings given as a
tuning with its network off (`steered` false), 120 Hz. Counts are of the 288 trials.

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

**Its fights, on 2026-12-05 at code `3f606c53c643`**, against the frontier's panel, 148 states
where it was on offer: holding it, the fight 0.0062 ± 0.0082 ahead of not holding it after 3 s;
against the bare Mind +0 at 5 states. Over 260 pairs the Mind took it in 92%; holding it, the
fighter dealt 0.014 more and took 0.016 more, more to its own middle and upper trunk.

**The first finish, on 2026-12-05 at `38a851d22`**, past its install: not met by the bar then (a
rating above the record, `option-tuned-runs-20-ce3feb` at 1103). Holding the head punch,
`option-tuned-8a5fe8` (from `option-tuned-8b7a7d`) rated 1086, and
`option-tuned-initiative-0.5-90dbcc` (from `-bbf583`) 1076. From the hub's games (won, drawn, lost):

- **Against the Tuned Warriors it beat them**: `8a5fe8` 14-0-8 against `bbf583` and against
  `initiative-0.6-958c63`, where `8b7a7d` without it went 6-0-16 against each; 15-0-7 against
  `8b7a7d` itself.
- **Against the bare Mind it drew**: `90dbcc` 8-10-4 where `bbf583` went 14-2-6, and `8a5fe8`
  12-6-4 where `8b7a7d` went 15-4-3, holding its rating under the record.

**Its trial, on 2026-12-05 at 15:55**, the finish on the best Warrior alone, paired: holding it,
`option-tuned-initiative-0.5-90dbcc` went 31-3-32 where its base `-bbf583` went 32-1-33 in the
same 66 bouts, 0 ± 0.095 a bout, against `option-outcomes-7eab9b`, `option-tuned-8a5fe8` (itself
holding the head punch) and `option-tuned-best-1-9bccc0`, the bare Mind left out.

The 14 wins to 6 above are two opponents of five, 22 bouts each, against which a bout's chaos
(a pair's difference ±0.77) hides less than about 0.3 a bout; against the other three nothing
moved. Both readings, the fights and the paired bouts, say the punch as it stands does not
measurably help.
