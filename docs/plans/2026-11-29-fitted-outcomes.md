# Predictors in place of the profiles

**Begun 2026-11-29, by the owner's order.** A fight should load small fitted predictors, not the
tables of trials they were fitted from. This plan replaces the direct read's, which the owner
dropped the same day.

## The goal, in the owner's words

"what i want is to get something better than the profiles, by using predictors -- without having
to ship large datasets to the client."

Before that, of the Arena: "it takes a very long time to load", and of the strike profiles:
"Wow that's a lot of data". And of the Mind as a whole: "Everything except for Options chaining
can be done better with trained predictors (and in many cases is already in place)."

## What a profile is

A profile is a table of trials of one skill on one body. Each trial says where it began (range,
closing speed, how both bodies stood, what the target was) and what it brought (did it land,
life dealt and taken, seconds, did the body fall, where it ended). There are three tables.
Sizes are in millions of bytes.

| Table | Profiles | Trials | In the repository | In the built game |
| --- | --- | --- | --- | --- |
| strikes (`strike-profiles.json`) | 30 | 28,023 | 23.0 MB | 7.6 MB |
| the back step (`step-profiles.json`) | 1 | 463 | 0.4 MB | 0.15 MB |
| the ways up off the ground (`edge-profiles.json`) | 17 | 1,784 | 0.4 MB | 0.34 MB |

The Mind asks a profile five things (`ProfileReading`, `src/skills/framework/profile/reading.ts`):
how far away it can be used (`reach`), what it brings from here (`expect`), how much life a
second it takes from here (`rate`), the most it takes and its fastest blow (`peak`, `fastest`),
and where the reading came from (`source`).

## Who reads the trials in a fight today

Three readers, and each needs its own answer. This is why "store the fit" is not one step.

1. **The body's own strikes and back step.** What they bring is read from a fitted curve: a
   quadratic in the range and a straight line in the speed (`formReading`,
   `src/skills/framework/form.ts`). But the curve is fitted in the browser from the trials each
   time a fight loads. Its reach, peak and fastest are read from the trials directly.
2. **The foe's strikes.** Every strike the foe could throw has its trials poured into one pool,
   and the pool is read by the trials nearest the start asked, never by a curve (`pooled`,
   `src/minds/option/predictions/exchange/model.ts`). Which strikes go in the pool depends on
   the two bodies in the fight. The foe's reach, his peak and his fastest blow come from it.
3. **The ways up.** Every trial of a way up begins at no range and no speed, so no curve can be
   fitted. They are read by the nearest trials of the body's own loadout. The man's installed
   Mind reads the fight record's tries first (`ground-tries.json`, 9 KB) and the profile only
   where the record has none. The woman and the skeleton always read the profile.

## A strike nobody measured somewhere is never weighed there

The owner, 2026-11-29: "it never chooses to do a front kick unless the opponent is standing,
even if it would fit (e.g. when they're on the ground or getting up)".

Whether a strike can begin is its skill's own rule. But whether the Mind weighs it is a second,
hidden gate: a reading is made only from trials begun with the two bodies in exactly the
postures they are in now (`startedAt`, `src/skills/framework/profile/profile.ts`). With no such
trial the profile answers nothing, and the Option is not priced. A foe can be in eleven
postures. The man's front kick has 1,436 trials at a foe standing, 16 at one lying on his
front, 11 on his right side, 4 on his left, and none at one on his back, sitting, on all
fours, kneeling, half kneeling or crouching. So against a foe getting up it is never weighed.

Storing the fits as they are would keep that gap. Steps 1 and 6 take it up.

## What does not change

**The tree search stays, and so does chaining.** The search chains Options by asking each one
where it leaves the body, then looking at what is on offer from there. Standing up is that: one
try leaves the body sitting, and from sitting another try is on offer. This plan changes where
those answers are stored, not who asks them.

**Nothing is removed.** The tables stay in the repository as what the predictors are fitted
from. The two ways of reading them in a fight (`outcomes: "nearest"` and `"written"`) stay
pickable, and a Mind set to either still loads the tables.

## The bar

The agent's reading of "better than the profiles"; the owner's to change.

1. **A fight loads no trials.** A fight of two installed Minds loads none of the three tables.
   What it loads in their place is under 500,000 bytes in the built game, one copy counted.
2. **It reads truer.** For each error step 1 names, the error held out, summed over the man's
   profiles, falls by more than twice its standard error, and no other summed error rises by
   more than twice its own.
3. **It fights at least as well.** Against `option-lean` over the 288 bouts of `warrior-drawn`,
   both the empty-handed man. At 288 bouts the interval is about 0.06 either side, so "even"
   means inside that. A score whose interval lies wholly under 0.5 is worse, and is traced as
   the measured-mind plan's procedure says, not waved through.
4. **A fight starts faster.** The first step of a mirror bout in Node takes under 100 ms. Today
   it takes about 1 s, against 3 to 13 ms for each step after.

Scope: the empty-handed man is what is judged. What is built is written for every body the
tables hold, as a gain in scale is set for every body.

## What earlier work says

From [the approaches](../approaches.md#minds), and from a fresh reader who tried to refute this
plan. Each is a warning for a step below.

- **The curve already plays better than the nearest trials** (0.559 on `warrior-drawn`). Smooth
  readings win because the Mind picks whichever Option reads highest, and part of a high
  reading is noise.
- **A coarse table lost** (0.451): the same answers rounded to cells. So a predictor whose
  answers go in steps, as boosted trees' do, is a risk here.
- **The curve is wrong in two known places.** Past the edge of reach it prices blows that do
  not land: the man's moving punch reads 0.137 of a life at 1.2 m where the nearest trials read
  0.009. And nearer than any trial began it runs off along the quadratic: the drive punch reads
  0.871 of a life at 0.5 m, its nearest trial 0.77 m.
- **The foe's pool was chosen on purpose.** The most of several noisy readings is too high, so
  the foe's strikes are read as one mean. Any replacement has to answer that.
- **Other fitted assets read the prices.** What an Option brings (`brings.json`) and the fitted
  value both take an Option's priced seconds, dealing and taking as inputs, and were fitted on
  today's prices. A truer price moves their inputs off what they were fitted on.
- **A profile measured in fights "measures the Mind as much as the punch".** So refitting the
  profiles on fights is not in this plan.

## Steps

Each step lands with its checks and with a fresh reader told to refute it. Runs use 4 workers,
are stopped by their PID and go on when run again.

1. **Measure where things stand.** Nothing is built for the game here.
   - *The fit's units.* A reading is cut four ways before anything is fitted: the profile, the
     body struck, the pair of postures, the phase. The strikes' table has 150 such units: 104
     get a curve (27,950 trials) and 46 have four trials or fewer (73 trials), where the nearest
     trials are simply all of them. The same count for the other two tables.
   - *Held out.* For each of the man's profiles, half its trials read from the other half, by
     the nearest trials and by the curve: the squared error of each thing predicted, with its
     standard error, overall and by range. A tool beside
     `research/skills/strikes/struck-held-out.mjs`, which does this for the struck body today.
   - *In fights.* The profile read at the starts of the punches thrown in saved bouts of
     `option-lean`, against what those punches gave, by range
     (`research/skills/strikes/strike-bouts.mjs --save`, then `bout-readings.mjs --prices`).
     This reads the profile's own price, before what an Option brings is corrected.
   - *The blind spots.* For each of the man's strikes, the foe's postures it has trials at and
     how many, beside the postures its skill's own rule lets it begin at. Where the second list
     is longer, the Mind never weighs a strike it could throw.
   - *The first step.* A kept tool that times a mirror bout's first step in Node and says where
     it went, and that lists what a Fight fetches from the built game.
   - The report names the largest errors. Step 6 works on those and nothing else.
2. **The body's own strikes and back step, with the same answers.**
   - *First, the cheap part.* A phase with no trials of its own is read at the clear phase, but
     its peak is searched for again. Found once, by the phase actually read, the first step is
     shorter today. A refactor: the fingerprint moves no case.
   - *A stored profile* is a profile with its trials taken out. In their place, for each unit:
     its reach, peak and fastest; its curve's weights, or its trials' means where it has too
     few; the span its trials covered; the share of each way they ended; and what the lookups
     ask of the trials today (the bodies struck, what was held, which postures were measured).
   - *Written* by one research tool from a table, into a file beside it. *Held by* a test that
     fits them again from the table and refuses a difference, so the two cannot drift apart.
   - *Read* through a third kind of outcome model, `outcomes: "stored"`
     (`src/minds/option/predictions/part.ts`). Its Mind names the stored files among what it
     reads, and not the tables. The stored files are found by body as the tables are, so saved
     evaluation results still cover what the Mind read.
   - *Checked*: over a grid of starts on every unit, `stored` and `written` give the same
     numbers. `npm run check`, `npm test`, `npm run build`.
   - Not pickable alone: until steps 3 and 4 the Mind still needs the tables.
3. **The ways up.** A stored way up holds, for each loadout its trials began with, the means of
   its trials at each posture: how long, whether it got there, where it left the body. A body is
   read at the loadout nearest what it holds, as today. *Checked*: for every body and loadout in
   the table, the stored reading against today's. Where they differ, the difference is named
   and its size said.
4. **The foe's strikes without their trials.** This is the part that changes what the Mind
   reads, and the measured-mind plan already asks for it (its row "The foe's strikes as one":
   "each strike read as its own, weighted by the chance he throws it").
   - Each of the foe's strikes is read as its own, through its stored curve. His reach is the
     farthest of them, his fastest blow the quickest of them.
   - What he deals from a start is the mean of the strikes that reach it. A mean, not the most,
     for the reason the pool was a mean. Weighing by the chance he throws each waits on a
     predictor of that; the mean is the first version.
   - The curve's rate has never been read in a fight (only the pool's was) and runs off at
     short range. So the curve is held to the span its trials began in before this step reads
     it, and that change is looked at on its own first.
   - *Its prices, looked at*: at traced decisions, the foe's threat by the pool and by this,
     side by side, standing and with the foe over a body lying.
   - *Pickable*: `option-stored`, `option-lean` with `outcomes: "stored"`. The reach the back
     step's evaluation and the scorecard read (`measuredReach`) comes from the stored files
     too, since a fight of stored Minds no longer has the tables loaded.
   - *Checks*: as step 2's, and the fingerprint moves no installed case; the inventory names
     the new readings for `option-stored` alone; a headless look at the Arena with it picked.
   - *Read*: the full match against `option-lean` (the bar's 3), the first step (4), what a
     Fight fetches (1).
5. **Install it.** A gain in scale is set for every body in the commit that installs it:
   `stored` becomes what every preset reads unless it says otherwise, and `written` an explicit
   pick. The fingerprint names each case moved, the inventory each row. If step 4's match reads
   worse, its prices are looked at again first: only a wrong price sends it back.
6. **Make the predictor truer.** The candidates are judged side by side, on the same held-out
   trials (the bar's 2) and the same fights, as step 1 read them. The truest that plays is kept.
   - *The curve, reshaped.* Aimed at the two known faults: the edge of reach, and nearer than
     any trial. A blow lands as a chance that falls off along the range with an edge of its own,
     and deals its size when it lands. That shape can make the cliff a quadratic cannot.
   - *A small neural network for each profile*, a few thousand weights. Two things it can do
     that a curve cannot. It reads what the curve leaves out: how each body stands, where the
     start fell in the strike's window, the struck body's numbers. And one network serves all of
     a profile's units, so the 46 units with four trials or fewer borrow from the rest, where a
     curve cannot be fitted at all. Like the curve it is held to the span its trials covered.
     It is trained with a fixed seed, so step 2's test can fit it again and compare.
   - *Boosted trees* are read on the same held-out trials for comparison and shipped only if
     they win clearly: a set for each thing predicted comes to megabytes, and their answers go
     in steps, as the coarse table's did.
   - *The blind spots* are closed in one of two ways, whichever step 1 shows cheaper. Trials
     are thrown at the postures missing, which is the drill's choice of starts. Or the foe's
     posture is read as numbers (how high his trunk is, how he lies), so one predictor carries
     from the postures measured to those between them; a network or a curve can do that, the
     nearest trials by posture name cannot. Either way a strike with nothing measured at a
     posture says so in its source, as today.
   - What bounds all three: a punch from the same start lands one time and misses the next.
     No predictor reads past that noise, and step 1's held-out error says how much of today's
     error is noise and how much is shape.
   - A truer price moves the inputs of the assets fitted on the old one. So a candidate that
     reads truer is followed by fitting those again on play with it
     (`npm run measure -- <entrant> --again`, 144 bouts), and the match is read after that, not
     before. A fix whose prices are right stays; a match that reads worse is traced.
7. **List what is still large.** Not fixed here; reported to the owner as what could come next.
   - The punch's trained networks (5.2 MB and 1.8 MB): a skill's controller, not a dataset. The
     larger is 253,000 weights written as text at 20 characters each.
   - The fitted trees a fight loads (where the foe goes 2.4 MB, the value 1.3 MB, what an Option
     brings 1.1 MB, walk times 0.9 MB), also text.
   - The built game holds three copies of each large file, one for each place it runs code.
   - Every Fight and Replay builds a new worker and loads everything again.

## What is known before it starts

- **Where the first second goes.** Finding a peak means reading every trial by its nearest
  trials: 368 ms for the foe's pool in one phase, the same again for a second phase that reads
  the same trials, and 184 ms for the body's own strikes (Node, the fresh reader's timing).
- **The stored numbers should be small.** 150 units of strikes at about 60 numbers each is
  about 9,000 numbers. The ways up and the back step have to be stored too: their two tables
  are 0.49 MB in the built game, nearly the whole of the bar's first limit.
- **The largest profile has 4,083 trials** (the man's push kick) and the smallest 16. Strikes
  have one loadout to a profile, so their curves weigh no loadout; the ways up have five.
- **No table holds a trial that was let go**, so what letting go costs is never read from one.
- **The measured pressures** (`pressure-profiles.json`, 0.14 MB) are a small table already and
  are left as they are. The man against the man reads his foe's rate from it; the foe's reach,
  peak and fastest blow still come from the pool.
- **The 2.2 and 9 times overprice at the edge of reach** in the approaches was read on an older
  Mind, before what an Option brings was measured. Step 1 reads it again on today's.
- **`option-fitted` is taken** (a preset of the fitted leaf), so this plan's preset is
  `option-stored`.

## Where it stands

Not started. A fresh reader refuted the first draft: it had one step for what are three readers
of the trials, missed that the foe's strikes are never read by a curve, counted 86 units where
there are 150, and set bars that noise alone would fail. This is the plan rewritten to answer.

## What done is

Steps 1 to 5 landed and the bar's 1, 3 and 4 read; step 6 either meets the bar's 2 or reports
what was tried; each with its checks and a fresh reader's refutation answered. Then this plan is
deleted, what it found moves into [the approaches](../approaches.md#minds) and
[the skill recipe](../recipes/skill.md), and the measured-mind plan's row on the foe's strikes
says what was done.
