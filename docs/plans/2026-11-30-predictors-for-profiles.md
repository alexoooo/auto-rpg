# Predictors in place of the profiles

**Begun 2026-11-30, by the owner's order.** The game stops shipping recordings. What a skill is
expected to bring is read from a small predictor fitted offline, not from tables of trials sent to
the browser. The predictor is judged by being faster, smaller and more capable than the profiles,
not by giving their answers. Alongside it, the tools to iterate on skills, predictors and Minds.
This replaces two plans of the same day, "The profiles shipped as stored fits" and "The Mind's
prices read against forks".

## The goal, in the owner's words

On 2026-11-30: "the main thing i want is to get a simpler/faster alternative to profiles, with the
intention of moving away from shipping recordings to the browser as part of the game. ideally
what's shipped in the game should be small and efficient, and more capable than the slow and
bloated profile recordings -- i want things to be fast and scalable. we need to have the tools to
iterate on skills and predictors/minds, fixing any particular skill defect is a separate scope."

And: "as far as i understand the profiles system is fundamentally broken and unsacable, so i don't
know why we would want the new solutino to be the 'same'".

On 2026-11-29: "what i want is to get something better than the profiles, by using predictors --
without having to ship large datasets to the client." Of the Arena: "it takes a very long time to
load". Of scale (2026-11-25): "This game will have dozens of bodies and items, with hundreds of
skills." And (2026-11-18): "i don't want anything in this game to be N^2 (or worse)".

## What a profile is, and why it does not scale

A profile is a table of trials of one skill, one limb, one body, at one set of a Mind's settings.
Each trial says where it began (range, closing speed, the window, how both bodies stood, the body
struck) and what it brought (did it land, life dealt and taken, seconds, recovery, did the body
fall, where it ended). Sizes in millions of bytes:

| Table | Profiles | Trials | In the repository | In the built game, each copy |
| --- | --- | --- | --- | --- |
| strikes (`strike-profiles.json`) | 30 | 28,023 | 23.0 | 7.6 |
| the back step (`step-profiles.json`) | 1 | 463 | 0.4 | 0.15 |
| the ways up (`edge-profiles.json`) | 17 | 1,784 | 0.4 | 0.34 |

The Mind asks a profile through one interface (`ProfileReading`,
`src/skills/framework/profile/reading.ts`): how far it reaches (`reach`), what it brings from a
start (`expect`: landed, dealt, taken, seconds, recovery, down, where it ends, what letting it go
costs), life a second (`rate`), the most it takes and its fastest blow (`peak`, `fastest`), and
where the reading came from (`source`). Its callers are the strike and back-step Options, the foe's
threat (`exchange/model.ts`, `exchange/pressure.ts`, `exchange/profile.ts`), the hand-set guesses
(`by-hand.ts`) and the outcome models (`src/skills/framework/outcomes.ts`).

What is wrong with it:

- **It grows with every body, skill, limb, posture pair and setting.** A table per body and limb
  and Mind's rate (the man's front kick and stomps are stored twice, at 60 and at 20). A reading
  is cut again by the pair of postures and the phase: 150 such units for strikes, 46 of them with
  four trials or fewer.
- **It is found by names and one number**: the skill's and limb's names, the striker by stature
  alone (`profilesFor`, `nearestStature`). Two bodies of one stature and different mass read as
  one; a body of a new stature reads another body's table.
- **It answers nothing where nothing was measured.** A posture pair with no trials gives the
  body's own strike a guess set by hand (`priceOf`, `strike.ts`) and makes the foe's strike
  thrown nowhere (`modelOf`, `exchange/model.ts`).
- **It is slow.** The curve (`formReading`, `src/skills/framework/form.ts`) is fitted in the
  browser from the trials every time a fight loads. Peak and fastest read every trial by its
  nearest trials: 368 ms for the foe's pool in one phase, the same again for a second, 184 ms for
  the body's own strikes. A mirror bout's first step takes about 1 s, each step after 3 to 13 ms.
- **The foe is read by a pool**, every strike's trials in one, by the trials nearest the start,
  never by a curve. Which strikes go in depends on the two bodies.
- **The ways up are read by nearest trials** of the body's own loadout, since each begins at no
  range and no speed.

## What earlier work says

From [the approaches](../approaches.md#minds). Each is a warning for a step below.

- **A smooth reading beats a lumpy one.** The curve played 0.559 against the nearest trials on
  `warrior-drawn`; the same answers rounded to cells lost (0.451). The Mind picks whichever Option
  reads highest, and part of a high reading is noise.
- **What one strike deals is mostly not predictable from where it began.** Of 12,239 strikes drawn
  at random in fights, the price explained 5 % of what a strike gave, a refit with more of the state
  8 %. Strikes repriced by what those strikes gave played even (0.500). So "more capable" is
  mostly reach, coverage, scale and speed, not a sharper price.
- **The curve is wrong in two known places.** Past the edge of reach it prices blows that do not
  land (the moving punch reads 0.137 of a life at 1.2 m where its nearest trials read 0.009), and
  nearer than any trial it runs off along its quadratic. In the man's mirror `brings` corrects
  what an Option brings after the curve, so these reach the Mind as its inputs.
- **The most of several noisy readings is too high**, which is why the foe's strikes were pooled
  into one mean.
- **A reading merged across loadouts moved a body that had its own** (the ways up of every
  loadout together moved the empty-handed mirror in 5 of 24 bouts, and the fingerprint did not
  show it). A predictor that reads what is held as an input has to be checked for this.
- **Fork labels are sure of seconds and place, not of life taken.** At 8 nudges over 100 states,
  the noise of an Option's mean seconds is 0.08 of the spread between Options, of where it leaves
  the body 0.17 to 0.26, of the life taken 0.59 (an older Mind).
- **The fitted predictors are of one pairing.** The value, the action prior and `brings` read the
  foe's reach, peak and fastest blow as part of the state, and were fitted on the man's mirror.
  Anything that moves those three moves what they read, so they are fitted again on play with it
  (`npm run measure -- <entrant> --again --workers 4`, about an hour and a half).

## The bar

The agent's reading of the owner's words; the owner's to change.

1. **No recordings shipped.** The built game holds no table of trials. What replaces the three
   tables is under 500,000 bytes, one copy counted, for every body and skill the tables hold.
2. **Fast.** A mirror bout's first step in Node under 100 ms. A reading costs no more than
   today's, per question asked.
3. **More capable.** It answers at every start a Mind asks: every posture pair and phase, every
   body by its numbers, every setting. Where the profile and it both answer, its error on trials
   held out is no worse than the profile's by more than twice the standard error, per quantity.
   Past the farthest trial it says the blow does not land.
4. **Scalable.** A new body adds nothing shipped. A new skill adds its own predictor, a few KB.
   Nothing is found by a body's name or by stature alone.
5. **It fights at least as well.** Against `option-lean` over the 288 bouts of `warrior-drawn`,
   both the empty-handed man, after the value, the prior and `brings` are fitted again on play
   with it. The interval is about 0.06 either side; a score wholly under 0.5 is traced to the
   decisions it moves, not waved through. Today's mirror stands off from a start 4 m or more apart
   (below), and a bout neither side lands a blow in is a draw that says nothing of the prices, so
   each reading also names its share of such bouts, each arm's, and its score over the rest.
6. **The tools stay**, described in [the skill recipe](../recipes/skill.md).

Scope: the empty-handed man is what is judged. What is built serves every body the tables hold.

## The tools

What it takes to iterate on a skill, a predictor or a Mind. Built first, since every step below is
judged by them.

- **Fit.** One command fits a skill's predictor from its drill's trials and writes its weights
  beside the skill. A test fits it again and refuses a difference, so the two cannot drift.
- **Read a predictor.** One command reads any predictor (the profiles, the new one, a candidate)
  against data it was not fitted on: drill trials held out, the fight record held out by bout
  (`HELD`, `research/minds/measure.mjs`), and fork rows where the record has none
  (`research/minds/fork-bank.mjs`, `research/minds/run-models.mjs`). For each quantity: its bias,
  its error, how sure each is, by range, by the postures of both bodies, by body; and the share of
  asked starts where it answers at all.
- **What is on offer.** A reader of the record: for each Option, the share of decisions it is on
  offer, by how the foe stands or lies and his phase.
- **What a fight costs.** One command times a mirror bout's first step in Node and says where it
  went, and lists what a Fight fetches from the built game, with sizes.
- **The record keeps each Option's own price.** A root's line holds the search's price
  (`research/minds/record-worker.mjs`), which since `brings` (`6637a887c`) is already corrected by
  `brings`. Fitted again on newer plays, `brings` would learn from its own output. So the line
  keeps the Option's own model beside the search's price, and `brings` is fitted on that. Every
  refit below needs it.

## Steps

Each step lands with its checks and a fresh reader told to refute it. Runs use 4 workers, are
stopped by their PID and go on when run again.

1. **The tools, and today read by them.** The profiles' error and coverage against held-out
   trials and the record, the first step's time, what a Fight fetches. This is the baseline the
   bar's 2 and 3 are read against.
2. **A predictor for the body's own strikes and back step.** One per skill, fitted over every
   body's and limb's trials of it. It reads the start, the postures of both bodies and the phase,
   the striker's and the struck body's numbers, and the Mind's settings, as inputs, not as
   separate tables. It answers the five questions; reach is fitted where landing falls away, not
   the farthest trial; peak and fastest are worked out when it is fitted and stored with it.
   - *Its first form is the simplest that reads all of that*: today's curve (a quadratic in range,
     a line in speed) widened with the new inputs. A richer form is tried only where the reading
     tool shows the simple one leaves error that the data can resolve.
   - *Pickable* as a third kind of outcome model (`src/minds/option/predictions/part.ts`), so it
     shows in the mind editor from this step on. Until step 3 such a Mind still reads the tables
     for the foe and the ways up, and names both among what it reads.
   - *Judged* by the reading tool against the profiles (the bar's 3), its prices looked at at
     traced decisions, then a tripwire of 24 `warrior-drawn` bouts against `option-lean`.
3. **The foe's strikes through the same predictors.** Each of his strikes read as its own; his
   reach the farthest of them, his fastest blow the quickest, what he deals from a start the mean
   of those that reach it, for the reason the pool was a mean. The measured pressures
   (`pressure-profiles.json`) are a recording too: read against the predictors by the reading
   tool, and replaced where they read no truer. Then the value, the prior and `brings` are fitted
   again on play with it, and a tripwire.
4. **The ways up.** A predictor per way up, reading the starting posture and what is held as
   numbers, fitted on the drills' tries and, for the man's mirror, the record's
   (`ground-tries.json`, read today wherever it holds 20 tries). Checked for the merged-loadout
   warning above: the empty-handed mirror's ways up read against today's.
5. **Install it.** It becomes what every preset reads. Then the bar is read: the full match, the
   first step, what a Fight fetches, the size. Then the profile readings (`outcomes: "nearest"` and
   `"written"`) leave the game, by the owner's word (2026-11-30: "yes, they can go once it's
   installed"); the tables stay in the repository as what the predictors are fitted from, and the
   drills keep writing them.
6. **What else is shipped large.** Every fitted asset in one compact binary form, not text: the
   trees a fight loads (where the foe goes 2.4 MB, the value 1.3 MB, what an Option brings 1.1 MB,
   walk times 0.8 MB) and the punch's networks (5.2 MB and 1.8 MB, the larger 253,000 weights at
   20 characters each). And one copy of each in the built game, where today there are three, one
   for each place it runs code.

Checks at each step that builds for the game: `npm run check`, `npm test`, `npm run build`; the
fingerprint, each case it moves named (step 2 moves cases by design); the inventory, each row
named; a headless look at the Arena with the new kind picked in the mind editor.

## Not this plan's

- **The mirror's stand-off**, the owner's next work (2026-11-30: "I don't care about the default
  value of this setting ... I want to make sure this doesn't interfere with the predictors work").
  Since `b6899c153` installed where the foe goes as measured (`goes`), the empty-handed man's
  mirror under `option-lean` throws no blow in 30 s from the Arena's 4 m start, nor from 5 m;
  from 2.7 m it lands 34, from 3.5 m 111; with that setting alone off, 79 from 4 m. The default
  stays as it is; this plan keeps it out of its readings (the bar's 5).
- **Fixing any skill's or Option's defects** the tools find: the kick seldom on offer at a foe who
  is down ([the low attack](2026-11-26-low-attack.md)), switching between ways up and indecisive
  walking, a walk to a new skill's window arriving 0.3 to 1.1 s late, the cover not told apart from
  a hold. Each is its skill's or its Mind's own work, done with these tools.
- **Rules in the search's imagined lines**: no blow is coming past a line's first step, an Option
  run again deals and takes the same each try, the foe's timing taken for this Mind's own.
- **The value, the prior and `brings` fitted over every body**, the bodies' numbers among their
  inputs: they are fitted again here, on the man's mirror, as they are today.
- **Parked by the owner**: trials that cross what is held, the sword thrust's and the club blow's
  profiles, the back step's sways and gait stances on bodies other than the man, a match set that
  is not the empty-handed Warrior alone, and the body with the most Options.

## Where it stands

**Steps 2 to 4 built, installed in the shared settings (step 5).** One predictor a skill (`src/skills/framework/predictor/`),
fitted by `research/skills/predictors.mjs` and held to its profiles by
`tests/skills/predictors.test.mjs`: every body's strikes, the back step and the ways up, 83 KB,
where their tables are 8.1 MB a copy in the built game. Pickable as "Its skill's predictor" under
"What an act brings is read" (`outcomes: "predicted"`); such a Mind reads no profile. Its form is
the written form's widened: each number, and each level of the phase, both postures, the limb and
which limbs hold (`holdsOf`), moves the curve and bends it in range; a level's columns shrunk by a
penalty counted in trials. It reaches as far as its trials began.

- *Read by `research/skills/predictor-read.mjs`, the man's drill trials held out.* Every quantity
  of his strikes, back step and ways up within twice its standard error of the written forms but
  one: the ways up's seconds, 0.25 ± 0.12 worse over 66 trials. Over every body, landed reads
  0.0019 ± 0.0005 worse, from the skeleton's and the woman's strikes.
- *Read on the fight record.* The man's mirror, 576 bouts, 44,889 strikes as the Mind priced them.
  Dealt: predictor 0.0530 RMSE, nearest 0.0560, written 0.0594, the predictor's squared error
  0.00061 ± 0.00003 below the forms'. It answers every strike; the profiles leave 1,766 unanswered,
  most at a foe who is down.
- *The foe* (`src/minds/option/predictions/exchange/foe.ts`): each strike thrown with each of his
  limbs that holds as a body it was fitted on held there, of those bodies the nearest his numbers;
  read as one by their mean. Matched by his whole hold at first, a man holding a sword was read
  kicking with no kick, his feet left to the guess (`tests/minds/inventory.test.mjs`).
- *The measured pressures stay* (`pressure-profiles.json`, 138 KB): read against what the man's
  mirror took after each standing root held out (`research/minds/pressure-read.mjs`), where they
  hold the foe's strikes' rate by the predictors reads worse, its squared error higher by
  0.00008 ± 0.00002 over the next second and 0.00228 ± 0.00010 over three, 69,595 roots of 122
  bouts. Over every root the rate is unbiased: 0.0141 priced against 0.0142 taken in a second.
- *The first step* of the man's mirror in Node: 193 ms with it, 843 ms with the forms.
- *The ways up as the record tried them* (`ground-tries.json`, 9.5 KB of means by way and posture,
  not trials) are read as before, ahead of the predictor wherever they hold 20 tries.
- *Without its back step until `de6c76fe6`.* It was offered only where an act was answered from
  profiles, so every reading with it before was of a Mind that could not sway back: from 3.5 m the
  mirror landed no blow (the forms 111), and the tripwire read 0.463 (0.351 to 0.574) over 47
  units. `brings` reads each Option's price and was fitted on the forms'; the record now keeps each
  Option's own price (`LINE`'s `ownDealt`, `ownTaken`, `Terms.own`) and `brings` is fitted on it.

- *Installed.* The value, the prior and `brings` fitted again on the mirror played with it (144
  bouts on `measuring`). Played under the `brings` in place, that mirror held in 82 % of decisions
  (0.7 % before) and weighed a strike in 6.8 % (34.9 %): `brings` read a standing hold as dealing
  0.124 a run against 0.0005 dealt. Fitted again it reads 0.0008; the value's R² held out over
  3 s, dealt 0.319 against 0.210 in place.
- *The bar's 5*, against `option-tail`, which reads none of the three, over the 288 bouts of
  `warrior-drawn`: 0.813 (0.764 to 0.858), where before it 0.747 (0.694 to 0.799); paired by
  condition 0.066 ± 0.034 better. No bout without a blow, either. Its bouts run 46.4 s against
  39.4, knockouts within 60 s 0.601 against 0.663.
- *The bar's 2*: the first step 208 ms in Node, of it 90 in the physics engine, 45 building the
  bodies' hulls, 37 laying the trees out, 9 reading the predictors (`research/minds/fight-cost.mjs
  --profile`).

- *The profile readings out of the game*, by the owner's word: the two kinds, the foe read by the
  profiles, the profile tables among the game's data (`strike-profiles`, `edge-profiles`,
  `step-profiles`), and the experiments' own ground profiles (`edges`). The evaluations read a
  foe's reach by the predictors (`foeReach`). The tables stay in `assets/` for the drills to write
  and the predictors to be fitted from; the written forms are the reading tool's
  (`research/skills/written-forms.ts`). The built game 90.9 MB, 114.8 before.

Next: step 6.

Of the two plans it replaces, a fresh reader refuted each first draft; what they found
that still stands is above: three readers of the trials, not one; the foe never read by a curve;
150 units, not 86; `brings` cannot carry a corrected seconds or place; bouts, not states, are what
is held out; the settings a profile is found by.

## What done is

Steps 1 to 6 landed and the bar read, each with its checks and a fresh reader's refutation
answered. Then this plan is deleted, the tools' use moves into [the skill
recipe](../recipes/skill.md), and what was found into [the approaches](../approaches.md#minds).
