# The head punch

**Begun 2026-12-02.**

## The goal, in the owner's words

On 2026-12-02: "i want to attain a new record rating"; "we can try developing a head punch". On
the cost of trying: "i want to avoid spending an hour+, and then it's not on the frontier, and
repeat for many wasted hours". On a run left to itself: "the problem with you doing the whole loop
is you tend to make up fake requirements and hallucinate".

The record is the highest rating in the hub's record (`GET /ratings`); on 2026-12-03, with the
fighters more than 50 below the frontier deleted from it, 1143: the Warrior's `option-tuned` at
initiative 0.5 (`option-tuned-initiative-0.5-bbf583`). The work is the empty-handed man (the
Warrior).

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
  upper trunk for little. With the head punch beside the trunk one it went 37–29 over 66 bouts
  against three Tuned fighters, no blow on the head: noise.

Not known: whether a foe's guard rises to a punch thrown high, whether one leaves the puncher's
trunk open, and what a punch angled about 17° higher keeps of its energy (more than half pays for
the head's 2×).

## How it is read

- **The recipe** ([developing a skill](../recipes/skill.md)) is the procedure, every step and rule
  of it; this plan adds only its goal, its order and where it stops.
- **Through the hub's skill task** (the owner, 2026-12-03: "i need to be able to develop skills
  using the hub skills workflow"; "the LLM needs to be able to run unattended to develop a skill
  end-to-end"; `hub/skill.mjs`): opened by the agent on `man`, `straight-punch/head`, its cell
  `punch`, and worked by its instruction to its close, unattended. Steps 1 to 5 are the task's:
  each change one commit, measured and judged by the hub, kept or reverted by the agent; each code given a verdict
  on its look's strips by the agent; the search begun by its Tune. Their readings are the task's record (its facts, notes and verdicts: the hub's
  page, `GET /tasks/<id>`), not written here again.
- **It enters as a `straight-punch` variation a fighter holds** (`skills`, `"straight-punch/<it>"`),
  so a fighter not holding it plays as before (the fingerprint moves only cases that hold it) and
  the hub reads a fighter holding it as a configuration of its own. Its Option aims at the head
  (`high`, the human's `marks.high`); how the Option is offered beside the trunk punch is step 1's
  to settle, the kick's two regions (`KICK_REGIONS`) the precedent.
- **Its drill is the punch cell's trials it is offered** (`punch`, its high mark: a target at
  head height that lets it land, as the punch's pad), as step 1 read it. A foe's guard is the
  fight's question, read only in the hub's ratings.
- **A reading the task does not take is written under its step here, with its commit**: step 1's,
  read before the task.
- **Where it stops** (the stop on a landed head blow taking less life than a trunk blow, chosen
  on step 1's reading, is dropped: the owner, 2026-12-03, "why would we drop the head-punch, when
  my goal is to work on the head-punch?"; what a head blow takes is what developing it raises,
  and the finish reads whether it serves):
  - the task stuck (`STUCK_AFTER` changes in a row making no progress on its best) with every authored idea listed under
    step 1 tried: the run ends and reports what each idea read;
  - otherwise it ends at the hub's ratings, with the finish read.
- **The finish**: the task's `rate` run (the recipe's step 5): each frontier Warrior holding the
  head punch beside its skills, played by the hub one at a time, read from the hub's numbers
  (`GET /ratings`, `/compute`, `/frontier`); a proposal plays in minutes. It is met where one is
  rated above the record when it is read (1143 on 2026-12-03, 1115 on 2026-12-04) and stays there
  after a rematch. Otherwise the run ends and reports each fighter's rating and compute.

## Steps

### 1. Author it

The recipe's step 1: what the body can do first (the arm flat out at a target the height of a
standing foe's head, at the reach the readings above give), then the simplest controller. Ideas,
each tried and read here:

- the `moving` stroke driven at a point 0.22 m higher, its shape kept;
- a lean or rise of the trunk into the punch, from the stance it is thrown from.

**Read on 2026-12-02 at `8eda96b7a`**, by throwaway scripts on `drillTrials` and `playTrial`: the
punch cell's own 288 trials (still and walk, every foe), each condition's mark set to `high` and
the punch Option's regions to `high`, the moving record's settings given as a tuning with its
network off (`steered` false), 120 Hz. Counts are of the 288 trials.

- **What the body can do**: as recorded, the punch is refused at the head on 275 trials, "target
  is outside the arm's height band" (the record's `above`, 0.1 m over the shoulder). With `above`
  opened to 0.5 m, 40 land on the head, 153 on the upper or middle trunk (`elsewhere`), none fall.
- **Why it lands low**: traced on one trial (left hand, 0.8 m), the chest folds to its flexion stop
  as the stroke begins (0.37 rad, its 21° range, and 0.22 rad sideways), nothing holding it, and
  the fist drops from 1.48 to 1.30 m, the foe's head at 1.63 m; the elbow opens before the
  shoulder lifts it.
- **The trunk** (the second idea): lean 0, 53 land; the chest's flexion held at upright by a goal
  beside the lean (a `rise` setting tried here, not kept), 71; held risen 0.15 rad, 95; and with
  that, aimed at the head's centre (`centre`) in place of the trunk opening's surface aim, 156 land
  on the head, 35 elsewhere, 82 never in their window, 2 fall.
- **What a landed head blow takes**: those 156 took 0.042 hp a trial on average; the trunk punch
  on the same trials at the `middle` mark, its network off, landed 170, at 0.30 a trial. Each of
  six read met the face, which keeps 0.38 of a blow's energy against the hand (201 N/mm against
  122, `energyShares`, `src/core/bodies/human/tables/contact-stiffness.ts`; the skull, 731 N/mm,
  keeps 0.14), twice that taken from life, where the chest (17 N/mm) keeps 0.88; and the head,
  light, moves off the fist (closing 4 to 7 m/s at a fist of 7 to 9), so less energy meets it. A landed blow on the head takes about a seventh of
  one on the trunk: what the plan did not know (more than half pays for the head's 2×) is answered
  against it.

The stop the plan names (it lands on none) is not met: it lands on more than half. The jolt
(`00c873e6f`) since gives a clean punch on the head 2.00 to 2.14 times one on the trunk; these
blows were not clean (the face, the head moving off the fist), which is what the task works on.

Then, through the task: its first change writes the variation (the `moving` stroke with `above`
0.5 m, the chest held risen 0.15 rad, aimed at the head's centre: what read best above) and an
Option offered only to a fighter holding it, read on the punch cell's trials it is offered; its
look plays only once both are in.

### 2. Look at it

The task's look: a verdict on its strips at every code it measures; a look that does not look
like a punch goes back to step 1.

### 3. Make it land some of the time

The task's changes, by hand, each judged by the hub in fights and on its drill, kept or reverted by the agent.

### 4. Tune

The task's Tune, once the straight punch has a search: a change adding the head punch to
`SEARCHES` (`research/skills/skill-search.mjs`), its timings and gains alone, kept as its drill the
same.

### 5. Install and confirm

The task's changes before its close, each judged on its drill as any other. Its record is the
search's, written by the task.

- **Its predictor is fitted from its forks, not from profiles** (the owner, 2026-12-03: "go with
  (a), fit the predictor from forks"; "make the fork fit its own plan first"), as
  [the skill recipe's install step](../recipes/skill.md#5-install-and-confirm) says (`2a3f30b39`).
  A Mind prices a strike by its variation's predictor (`predicted`,
  `src/skills/framework/outcomes.ts`), else by the hand-set guess (`guesses.strike`,
  `src/minds/option/options/strike.ts`); what an Option brings corrects that price but never reads
  its kind or name (`BRINGS_LINE`, `src/minds/option/predictions/brings.ts`), so with no predictor
  the head punch fights priced as the guess.
- **Its forks**: the mirror of the Warrior holding it, a matchup of its own, banked on the game in
  hand and forked where it is on offer (`bank.mjs option-tuned/man/empty,empty+straight-punch/head
  --every <n>`, then `fork-bank.mjs` on the same entrant `--only '^straight-punch'`), at enough
  states that it is read at hundreds: an added strike was read at 5 to 13 of 200 states
  (`docs/approaches.md`), and a profile needed a hundred trials (`4e0d405ef`). `fork-bank.mjs`
  says its price from its first batch.
- **Then** its entrant named in `PREDICTOR_BANKS` and its predictor written
  (`research/skills/predictors.mjs --write`, past its look), its table cell
  played, the fingerprint and the inventory, each case and row they move named in the change's
  note.

### 6. The hub

The finish above.

**Read on 2026-12-05 at `38a851d22`**, the task's first rate run past its install (the window's
facing read from its middle, `2fd66e2d5`; its search's best, `f6d921d00`; its predictor fitted,
`6ee8e548f`; its brings, `8cc13ff7c`): not met. The record `option-tuned-runs-20-ce3feb` at 1103;
holding the head punch, `option-tuned-8a5fe8` (from `option-tuned-8b7a7d`) 1086, and
`option-tuned-initiative-0.5-90dbcc` (from `-bbf583`) 1076. From the hub's games (won, drawn, lost),
all on today's code:

- **Against the Tuned Warriors it beats them**: `8a5fe8` 14-0-8 against `bbf583` and against
  `initiative-0.6-958c63`, where `8b7a7d` without it went 6-0-16 against each; 15-0-7 against
  `8b7a7d` itself.
- **Against a body that falls limp it draws**: against `bare-9e654d` (the bare Mind, no network: its
  body sinks to a heap within a second), `90dbcc` 8-10-4 where `bbf583` went 14-2-6, and `8a5fe8`
  12-6-4 where `8b7a7d` went 15-4-3. The rating is a fit over every bout (`ratingsOf`), and these
  draws at a fighter rated about 900 hold it under the record.
- **Seen in the Arena** (one bout each way, 3 and 4 m): the head punch is on offer at the sinking
  body only its first half second, out of position, then refused, the head below the arm's band;
  after that both Warriors run to kick the heap and stumble on it, staggered by 2 to 3 s, and
  spend the bout getting up. One bout does not show what the extra Option changes in the first
  half second.
