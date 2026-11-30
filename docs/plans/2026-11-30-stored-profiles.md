# The profiles shipped as stored fits

**Begun 2026-11-30, by the owner's order.** A fight should load small stored fits, not the tables
of trials they were fitted from. This is the download and loading half of the plan "Predictors in
place of the profiles" (2026-11-29), which the owner had split in two. It does not try to make the
Mind choose better. The half that looks for wrong prices is
[the Mind's prices read against forks](2026-11-30-prices-against-forks.md).

## The goal, in the owner's words

On 2026-11-29: "what i want is to get something better than the profiles, by using predictors --
without having to ship large datasets to the client."

Before that, of the Arena: "it takes a very long time to load", and of the strike profiles: "Wow
that's a lot of data".

On 2026-11-30, told that most of the first plan was packaging and only one step a new predictor,
and offered the split: "yes, rewrite the plan that way."

## What a profile is

A profile is a table of trials of one skill on one body. Each trial says where it began (range,
closing speed, how both bodies stood, what the target was) and what it brought (did it land, life
dealt and taken, seconds, did the body fall, where it ended). There are three tables. Sizes are in
millions of bytes.

| Table | Profiles | Trials | In the repository | In the built game |
| --- | --- | --- | --- | --- |
| strikes (`strike-profiles.json`) | 30 | 28,023 | 23.0 MB | 7.6 MB |
| the back step (`step-profiles.json`) | 1 | 463 | 0.4 MB | 0.15 MB |
| the ways up off the ground (`edge-profiles.json`) | 17 | 1,784 | 0.4 MB | 0.34 MB |

The Mind asks a profile five things (`ProfileReading`, `src/skills/framework/profile/reading.ts`):
how far away it can be used (`reach`), what it brings from here (`expect`), how much life a second
it takes from here (`rate`), the most it takes and its fastest blow (`peak`, `fastest`), and where
the reading came from (`source`).

## Who reads the trials in a fight today

Three readers, and each needs its own answer. This is why "store the fit" is not one step.

1. **The body's own strikes and back step.** What they bring is read from a fitted curve: a
   quadratic in the range and a straight line in the speed (`formReading`,
   `src/skills/framework/form.ts`). But the curve is fitted in the browser from the trials each
   time a fight loads. Its reach, peak and fastest are read from the trials directly.
2. **The foe's strikes.** Every strike the foe could throw has its trials poured into one pool,
   and the pool is read by the trials nearest the start asked, never by a curve (`pooled`,
   `src/minds/option/predictions/exchange/model.ts`). Which strikes go in the pool depends on the
   two bodies in the fight. The foe's reach, his peak and his fastest blow come from it. Every
   fitted predictor reads those as part of the state.
3. **The ways up.** Every trial of a way up begins at no range and no speed, so no curve can be
   fitted. They are read by the nearest trials of the body's own loadout. In the empty-handed
   man's mirror the installed Mind prices every way up, the regain and the brace from the fight
   record's tries (`ground-tries.json`, 9 KB; the inventory says "measured for the pairing"). It
   still loads the table, and each of those Options still builds its profile's reading when it
   is made (`edgeExpected`, `src/minds/option/options/rise.ts`). That reading is the price
   wherever the record has no tries: a start it holds fewer than 20 of, or a foe the tries were
   not fitted on. In the asset in place every start the man's drills have has tries, but a refit
   need not keep that. Every other body and pairing reads the profile for every price.

A reading is made only from trials begun with the two bodies in the postures they are in now
(`startedAt`, `src/skills/framework/profile/profile.ts`). A sensed foe has six postures: standing,
lying on his front, his back, his left or his right, and between (`sensedPosture`,
`src/skills/perception/threat.ts`). Where a strike has no trial at the foe's posture:

- the body's own strike is priced by a guess set by hand, where its Mind has guesses, as the
  game's does (`priceOf`, `src/minds/option/options/strike.ts`); a Mind with none does not price it;
- the foe's strike is taken as not thrown there (`modelOf`, `exchange/model.ts`).

A stored profile has to keep which postures were measured, so both rules read as they do today.

## What does not change

**The tree search stays, and so does chaining.** The search chains Options by asking each one
where it leaves the body, then looking at what is on offer from there. Standing up is that: one
try leaves the body sitting, and from sitting another try is on offer. This plan changes where
those answers are stored, not who asks them.

**Nothing is removed.** The tables stay in the repository as what the stored fits are made from.
The two ways of reading them in a fight (`outcomes: "nearest"` and `"written"`) stay pickable,
and a Mind set to either still loads the tables.

## The bar

The agent's reading of "without having to ship large datasets"; the owner's to change.

1. **A fight loads no trials.** A fight of two installed Minds loads none of the three tables.
   What it loads in their place is under 500,000 bytes in the built game, one copy counted. This
   is read after step 4: until then a stored Mind still loads the tables for the foe and the
   ways up.
2. **The body's own strikes and back step answer the same.** Over a grid of starts on every unit,
   the stored fit and today's curve give the same numbers. No step changes the body's own curve.
3. **It fights at least as well.** Step 4 changes what the Mind reads of the foe. Against
   `option-lean` over the 288 bouts of `warrior-drawn`, both the empty-handed man. At 288 bouts the
   interval is about 0.06 either side, so "even" means inside that. A score whose interval lies
   wholly under 0.5 is worse: it is traced to the decisions it moves and its prices looked at
   again, not waved through. In this match the foe's rate comes from the measured pressures
   wherever they read, so it hardly reads step 4's new rate. A second match is read where it
   does: both Minds with `pressure: "rate"`, one stored and one not.
4. **A fight starts faster.** The first step of a mirror bout in Node takes under 100 ms. Today it
   takes about 1 s, against 3 to 13 ms for each step after.

Scope: the empty-handed man is what is judged. What is built is written for every body the tables
hold, as a gain in scale is set for every body.

## What earlier work says

From [the approaches](../approaches.md#minds), and from a fresh reader who tried to refute the
first plan. Each is a warning for a step below.

- **The curve already plays better than the nearest trials** (0.559 on `warrior-drawn`). Smooth
  readings win because the Mind picks whichever Option reads highest, and part of a high reading
  is noise.
- **A coarse table lost** (0.451): the same answers rounded to cells.
- **The curve is wrong in two known places.** Past the edge of reach it prices blows that do not
  land: the man's moving punch reads 0.137 of a life at 1.2 m where the nearest trials read 0.009.
  And nearer than any trial began it runs off along the quadratic: the drive punch reads 0.871 of
  a life at 0.5 m, its nearest trial 0.77 m. In the man's mirror, what an Option brings is
  corrected after the curve (`brings`), so these reach the Mind only as that predictor's inputs.
- **The foe's pool was chosen on purpose.** The most of several noisy readings is too high, so
  the foe's strikes are read as one mean. Any replacement has to answer that.
- **A reading merged across loadouts moves a body that had its own.** The ways up of every loadout
  read together once moved the empty-handed mirror in 5 of 24 bouts, and the fingerprint did not
  show it. So step 3 keeps each loadout's own.
- **Taking a profile's reach and peak from the trials begun holding what the body holds** left a
  club holder's bonk alone to set his reach and peak (tried at `fc2df9923`, not kept). A pooled
  reading mixes what each hand held by design. With each strike read as its own (step 4), its
  reach and peak are its own unit's.

## Steps

Each step lands with its checks and with a fresh reader told to refute it. Runs use 4 workers,
are stopped by their PID and go on when run again.

1. **Measure where things stand.** Nothing is built for the game here.
   - *The fit's units.* A reading is cut four ways before anything is fitted: the profile, the
     body struck, the pair of postures, the phase. The strikes' table has 150 such units: 104 get
     a curve (27,950 trials) and 46 have four trials or fewer (73 trials), where the nearest
     trials are simply all of them. The same count for the other two tables.
   - *The first step.* A kept tool that times a mirror bout's first step in Node and says where
     it went, and that lists what a Fight fetches from the built game.
   - *The curve past its trials.* For each of the man's strikes, the curve against the nearest
     trials by range, inside and outside the span its trials began in. Step 4 reads the foe's
     strikes no nearer and no farther than that span, and this says how much that moves.
2. **The body's own strikes and back step, with the same answers.**
   - *First, the cheap part.* A phase with no trials of its own is read at the clear phase, but
     its peak is searched for again. Found once, by the phase actually read, the first step is
     shorter today. A refactor: the fingerprint moves no case.
   - *A stored profile* is a profile with its trials taken out. It keeps the settings it was
     measured at whole (`measured`), since a profile is picked fresh or stale by them. In the
     trials' place, for each unit: its reach, peak and fastest; its curve's weights, or its
     trials' means where it has too few; the span its trials covered; the share of each way they
     ended; and what the lookups ask of the trials today (the bodies struck, what was held, which
     postures were measured, and what its source says of it).
   - *A unit is not always one curve.* Where its trials began at more than one loadout or body
     struck, there is a curve for each that has enough trials of its own, and one over all of
     them (`ownForms`, `src/skills/framework/form.ts`). All are stored.
   - *Written* by one research tool from a table, into a file beside it. *Held by* a test that
     fits them again from the table and refuses a difference, so the two cannot drift apart.
   - *Read* through a third kind of outcome model, `outcomes: "stored"`
     (`src/minds/option/predictions/part.ts`). That is the config path, so it is pickable in the
     mind editor from this step on. Until step 4 such a Mind reads the stored files for its own
     strikes and back step and the tables for the foe and the ways up, and names both among what
     it reads. The stored files are found by body as the tables are (`bodyProfiles`,
     `src/skills/framework/profile/lookup.ts`), so saved evaluation results still cover what the
     Mind read.
   - *Checked*: the bar's 2. `npm run check`, `npm test`, `npm run build`; a headless look at
     the Arena with it picked.
3. **The ways up.** A stored way up holds, for each loadout its trials began with, the means of
   its trials at each posture: how long, whether it got there, where it left the body. A body is
   read at the loadout nearest what it holds, as today. *Checked*: for every body and loadout in
   the table, the stored reading against today's. Where they differ, the difference is named and
   its size said. With the asset in place the man's mirror prices from the record's tries at
   every start his drills have, so its fingerprint should move no case; a case that moves is
   named.
4. **The foe's strikes without their trials.** This is the part that changes what the Mind reads.
   - Each of the foe's strikes is read as its own, through its stored curve. His reach is the
     farthest of them, his fastest blow the quickest of them.
   - What he deals from a start is the mean of the strikes that reach it. A mean, not the most,
     for the reason the pool was a mean. Weighing each strike by the chance he throws it is the
     fuller version. Nothing senses the foe's Options or his state as the action prior reads
     them, so the mean is the first version.
   - The curve's rate has never been read in a fight (only the pool's was) and runs off at short
     range. So this reader, and only this one, asks a foe's curve at a range no nearer and no
     farther than its trials began. The speed is read as asked. The body's own strikes are read
     as today, past the span: holding those within it was tried and cost about 3.7 points of
     silence (`e1d6b1d7d`, undone in `76f63b6ec`).
   - *Its prices, looked at*: at traced decisions, the foe's threat by the pool and by this, side
     by side, standing and with the foe over a body lying. And the foe's reach, peak and fastest
     blow by each. Every fitted predictor reads those three as part of the state. If they move,
     the predictors are fitted again on play with it before the match is read (`npm run measure
     -- <entrant> --again --workers 4`, the mirror's 144 bouts, about an hour and a half).
   - *Pickable*: `option-stored`, `option-lean` with `outcomes: "stored"`. The reach the back
     step's evaluation and the scorecard read (`measuredReach`) comes from the stored files too,
     since a fight of stored Minds no longer has the tables loaded.
   - *Checks*: as step 2's, and the fingerprint moves no installed case; the inventory names the
     new readings for `option-stored` alone; a headless look at the Arena with it picked.
   - *Read*: the full match against `option-lean` and the second match with `pressure: "rate"`
     (the bar's 3), the first step (4), what a Fight fetches (1).
5. **Install it.** A gain in scale is set for every body in the commit that installs it: `stored`
   becomes what every preset reads unless it says otherwise, and `written` an explicit pick. The
   fingerprint names each case moved, the inventory each row. If step 4's match reads worse, its
   prices are looked at again first: only a wrong price sends it back.
6. **List what is still large.** Not fixed here; reported to the owner as what could come next.
   - The punch's trained networks (5.2 MB and 1.8 MB): a skill's controller, not a dataset. The
     larger is 253,000 weights written as text at 20 characters each.
   - The fitted trees a fight loads (where the foe goes 2.4 MB, the value 1.3 MB, what an Option
     brings 1.1 MB, walk times 0.8 MB), also text.
   - The built game holds three copies of each large file, one for each place it runs code.
   - Every Fight and Replay builds a new worker and loads everything again.

## What is known before it starts

- **Where the first second goes.** Finding a peak means reading every trial by its nearest
  trials: 368 ms for the foe's pool in one phase, the same again for a second phase that reads
  the same trials, and 184 ms for the body's own strikes (Node, the fresh reader's timing).
- **The stored numbers should be small.** 150 units of strikes at about 60 numbers each is about
  9,000 numbers, more where a unit has several curves; step 1 counts them. The ways up and the
  back step have to be stored too: their two tables are 0.49 MB in the built game, nearly the
  whole of the bar's first limit.
- **The largest profile has 4,083 trials** (the man's push kick) and the smallest 16. Strikes
  have one loadout to a profile, so their curves weigh no loadout; the ways up have five.
- **No table holds a trial that was let go**, so what letting go costs is never read from one.
- **The measured pressures** (`pressure-profiles.json`, 0.14 MB) are a small table already and
  are left as they are. The man against the man reads his foe's rate from it; the foe's reach,
  peak and fastest blow still come from the pool.
- **A profile is found by names, one number and its settings**: its skill and limb by name, its
  striker by stature alone (`profilesFor`, `nearestStature`), and among those the one measured
  at the Mind's own settings (the world's rate, the Mind's rate, its command's delay and its
  reaction time; `changes`, `src/skills/framework/profile/lookup.ts`). The table holds the man's
  front kick and his two stomps twice, measured at a Mind's rate of 60 and of 20, and
  `option-lean` runs at 20. A stored profile is found the same way. Two bodies of one stature
  and different mass read as one; that is left as it is here.
- **`option-fitted` is taken** (a preset of the fitted leaf), so this plan's preset is
  `option-stored`.

## Where it stands

Not started. A fresh reader refuted the first plan's first draft: it had one step for what are
three readers of the trials, missed that the foe's strikes are never read by a curve, counted 86
units where there are 150, and set bars that noise alone would fail. A second reader refuted this
plan: holding the curve to its span would have changed the body's own strikes against a recorded
finding, a stored Mind was said not to need the tables while it still did, the judged match
hardly read step 4's new rate, and a stored profile's list left out the settings it is found by.
The steps above answer both.

## What done is

Steps 1 to 5 landed and the bar read, step 6's list given to the owner, each with its checks and a
fresh reader's refutation answered. Then this plan is deleted, and what it found moves into
[the approaches](../approaches.md#minds) and [the skill recipe](../recipes/skill.md).
