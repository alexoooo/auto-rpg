# The head punch

**Begun 2026-12-02.**

## The goal, in the owner's words

On 2026-12-02: "i want to attain a new record rating"; "we can try developing a head punch". On
the cost of trying: "i want to avoid spending an hour+, and then it's not on the frontier, and
repeat for many wasted hours". On a run left to itself: "the problem with you doing the whole loop
is you tend to make up fake requirements and hallucinate".

The record is the highest rating in the hub's record (`GET /ratings`); today it is 1161, the
Warrior's `option-tuned` holding the authored run (`option-tuned-52e431`). The work is the
empty-handed man (the Warrior).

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
- **It enters as a `straight-punch` variation a fighter holds** (`skills`, `"straight-punch/<it>"`),
  so a fighter not holding it plays as before (the fingerprint moves only cases that hold it) and
  the hub reads a fighter holding it as a configuration of its own. Its Option aims at the head
  (`high`, the human's `marks.high`); how the Option is offered beside the trunk punch is step 1's
  to settle, the kick's two regions (`KICK_REGIONS`) the precedent.
- **Its drill is a target at head height that lets it land**, as the punch's pad: a foe's guard is
  the fight's question, read only in the hub.
- **Each step's reading is written under it here, with its commit**, when read.
- **Where it stops**:
  - authored, looked at and worked by hand, it lands on none of its drill's trials after every
    authored idea listed under step 1 is tried: the run ends and reports what each idea read;
  - a landed head blow takes less life than a landed trunk blow on the same trials (the
    owner's stop, 2026-12-02, chosen on step 1's reading): the run ends and reports;
  - otherwise it ends at the hub, with the finish read.
- **The finish**: proposed to the hub by its instruction (`GET /tasks/ratings`), each frontier
  Warrior holding the head punch beside its skills, one proposal at a time, read from the hub's
  numbers (`GET /ratings`, `/compute`, `/frontier`); a proposal plays in minutes. It is met where one is rated above 1161, or
  above the record when it is read, and stays there after a rematch. Otherwise the run ends and
  reports each fighter's rating and compute.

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

The stop the plan names (it lands on none) is not met: it lands on more than half. So the run
goes on to the hub, as the plan reads, though these readings expect no gain there.

### 2. Look at it

`npm run look -- man straight-punch/<it>`, its verdict written; a look that does not look like a
punch goes back to step 1.

### 3. Make it land some of the time

By hand, on its drill.

### 4. Tune

Its timings and gains, by the recipe's search.

### 5. Install and confirm

Its Option registered, its record, profiles and predictor in one change; its table cell played;
the fingerprint, each case it moves named.

### 6. The hub

The finish above.
