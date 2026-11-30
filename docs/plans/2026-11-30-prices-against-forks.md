# The Mind's prices read against forks

**Begun 2026-11-30, by the owner's order.** The Mind prices an Option by a prediction of what it
will do. A fork is a saved fight state played again with one Option forced, so it shows what that
Option really did. This plan reads the Mind's prices against forks, as a kept tool, and mends the
predictions that reading names. It is the half of "Predictors in place of the profiles"
(2026-11-29) that tries to make the Mind read truer. The other half,
[the profiles shipped as stored fits](2026-11-30-stored-profiles.md), is download size.

It began as "a predictor of what each Option does, fitted from forks". A fresh reader refuted
that plan, and earlier readings in [the approaches](../approaches.md#minds) had already tried its
main step in other forms. What is left is smaller, and says so below.

## The goal, in the owner's words

Of the profiles (2026-11-29): "what i want is to get something better than the profiles, by using
predictors -- without having to ship large datasets to the client." And: "Everything except for
Options chaining can be done better with trained predictors (and in many cases is already in
place)."

Of finding mistakes (2026-11-28): "how can we measure the quality of the implemented Option Mind,
to be able to systematically identify mistakes in order to iterate on improving it". And what the
mistakes look like: "each fight has (frequent) moments of sub-optimal behaviour. for example,
standing up results in frequently switching between different actions, which looks like shaking
on the ground (walking is very indecisive also)."

Of forks (2026-11-26): "Offline we have the ability to save and fork and replay the fight state,
and it's deterministic -- can we use that somehow to solve our issues with predictors?"

Of how predictors are made (2026-11-28): "we know that we want predictors to be systematically
trained in a principled way."

Of scale (2026-11-25): "This game will have dozens of bodies and items, with hundreds of skills."
And (2026-11-18): "i don't want anything in this game to be N^2 (or worse)".

Of what gets measured (2026-11-25): "when I'm developing the empty-handed warrior, i don't want to
waste time on calculations that are unrelated to the empty-handed warrior." And: "it's
fundamentally a best effort, what i want is for existing measurements to go gradually stale as
new measurements are made, and from time to time we can refresh them."

Of a fix (2026-11-25): "if the change is fixing something that's broken, then it should apply to
all minds". And: "if a fix does worse, that's an indicator that something else is broken".

On 2026-11-30, offered the split of the first plan in two: "yes, rewrite the plan that way."

## Where an Option's price comes from today

The search asks each Option on offer for a model: how long it runs, the life it deals and takes,
and where it leaves the body (`Terms`, `src/minds/option/contract/terms.ts`).

- **Each kind of Option has its own measured source inside its model.** A strike reads its
  drill's profile through a fitted curve. A walk reads when the record's walks arrived (`walks`).
  A way up reads what the record's tries did (`ground`). A hold or a walk reads how often the
  record's bodies fell (`falls`).
- **Then the search corrects every Option's dealing and taking** by what the record's bodies
  dealt and took while one like it ran (`brings`, applied in
  `src/minds/option/choosers/space.ts`). It reads the state and the Option's modelled numbers,
  never its kind or its name, so it prices a new skill the day it is added.
- **The record holds one future a decision**: the Option the Mind chose.
- All of these are fitted for one pairing, the empty-handed man against himself.

## What a fork adds, and what it cannot

A fork loads a saved decision state, makes the Mind take a named Option, holds it while it
yields, and writes down what it did beside what the search priced it at
(`research/minds/fork-bank.mjs`, on a bank of saves from `research/minds/bank.mjs`).

- Every Option on offer at a state is measured, not only the one chosen, each under the same
  small nudges. An Option the Mind seldom takes is forked alone wherever it is on offer
  (`--only`), and a skill the body does not hold is added and forked (`--skill`).
- **It can only force an Option that is on offer** (`force`, `research/option-fork-hook.mjs`).
- **It does not rank a state's Options.** A playout's worth spreads 0.09 to 0.18 of a bar where
  the Options' means spread 0.02 to 0.04. So forks check what an Option is predicted to do. They
  do not say which Option was best, and no bank scores a Mind by its regret.
- **It does not time most walks.** A fork that holds a walk ends it when its site flickers. Walks
  are fitted from the record's own, and forked only where the record has none.
- **A label measures the Minds around it too**, the foe's above all. Labels go stale as the Mind
  changes and are not redone for that, only by choice.

Forks have been used so far to read the models' errors once (on the Mind before the walks, the
ways up and `brings` were read from the record), to time the staggered walk past
where the record timed it, to price the roll from the back, and to price letting an Option go.

## What earlier work says

- **Truer timing has won; truer strike prices have not.** A walk timed as the record's walks
  arrived won 0.614 against the Mind before it. The value weighed by when its life comes won
  0.575. But strikes repriced by what 12,239 strikes drawn at random in fights gave (0.93 of what
  they give, where today's price is 1.49) played 0.500, and `brings` alone played 0.511. `brings`
  won (0.581) only together with each Option searched as its own line.
- **What one strike deals is mostly not predictable from where it began.** On those drawn
  strikes the price explained 5 % of what a strike gave, and a refit with more of the state 8 %.
  "The tree already takes the best its Options offer at every state the data resolves."
- **Fork labels agree.** At 8 nudges over 100 states, an Option's seconds are very sure (the
  noise of its mean is 0.08 of the spread between Options) and where it leaves the body fairly
  sure (0.17 to 0.26). The life taken is not (0.59; only 17 % of one fork's life taken is which
  Option it was). That reading was of an older Mind.
- **A truer seconds can read worse until what sits beside it is true too.** The first fork
  reading found a punch modelled at 1.1 s running 0.27 s, since its model counted the limb's
  recovery. Priced to its exit while walks were still priced at twice their run, the Mind scored
  0.454; with walks timed as measured, even (0.518); and it is installed for every body
  (`strikesTo` exit). So a mend that reads worse alone is traced before it is dropped.
- **So this plan looks first at seconds and at where an Option leaves the body**, which chain
  into every line the search imagines, and which are what the owner's examples (switching between
  ways up, indecisive walking) turn on.
- **The kick is hardly ever on offer at a foe who is down.** In this machine's record (231 plays
  of 144 bouts, 2026-11-27, the Mind then before `brings`), with the body standing: the kick was
  on offer at about 12 % of decisions against a standing foe and 0.3 % against one down, a walk
  to its window at 13 % against 0.3 %, and when on offer against a foe down it was taken nearly
  every time. The Mind does not weigh it and pass: the kick's own rule seldom finds a window
  there. That is the skill's, [the low attack](2026-11-26-low-attack.md)'s work. No predictor
  mends an Option that is not on offer, which is why step 1 reads offers too.

## The bar

The agent's reading of "systematically identify mistakes" and "better than the profiles"; the
owner's to change.

1. **The reading exists as a kept tool**: one command on a bank says, for each kind of Option and
   each quantity, how far the Mind's price is from what forks measured, with how sure that is, by
   range and by how the foe stands or lies; and one command on the record says how often each
   Option is on offer.
2. **Each error it names is mended or explained.** Step 1's report fixes the list before anything
   is fitted. For each, the error on bouts held out falls by more than twice its standard error,
   taken over bouts, and the errors not worked on, summed, do not rise by more than twice theirs.
   Or the report says what was tried and why the error stands.
3. **It fights at least as well.** Against `option-lean` over the 288 bouts of `warrior-drawn`,
   both the empty-handed man. The interval is about 0.06 either side, so "even" means inside
   that. A score whose interval lies wholly under 0.5 is worse: it is traced to the decisions it
   moves and its prices looked at again, not waved through.
4. **Its thinking is said**, as the share of a profiled mirror bout spent in the predictors
   changed, before and after. Wall time a simulated second varies by a tenth between two readings
   of one Mind, so it is not the measure.

Scope: the empty-handed man's mirror. What is installed is set for every body; a body with no
fit of its own reads as it does today.

## Steps

Each step lands with its checks and with a fresh reader told to refute it. Runs use 4 workers
(`--workers 4`; the tools' default is every thread but one), are stopped by their PID and go on
when run again. No fit is written from this machine's record in step 1: its record is of
2026-11-27, and the fitted assets in the repository came from plays it does not hold.

1. **Read today's prices against forks.** Nothing is built for the game here.
   - *The tools first.* A fork's row today holds where the body stood and nothing of the foe's
     posture or phase; for an open Option its price is the Option's own model, for any other the
     search's price with `brings` applied, and the row does not say which
     (`research/rollouts.mjs`). So: a bank's line keeps the state as the fitted value reads it
     (the record's root reading), and a fork's row keeps both prices, the Option's own model and
     the search's, each with where it came from. That is a new measure (`MEASURE`), so older rows
     are not read with it. `research/minds/run-models.mjs` gains its readings by range and by the
     foe's posture and phase.
   - *A bank on the game in hand.* `bank.mjs` plays the bouts itself, into the record. It saves
     before every step, which makes a mirror bout cost about 660 worker-seconds, and at every
     80th decision keeps about 11 states a bout. So 48 bouts is about 530 states and about 2.2
     hours on 4 workers. Saving only where the Mind can decide would cut that several times, and
     is built first if the first bouts confirm the price.
   - *Forked whole*: every Option on offer at each state under 8 nudges. A fork cost 0.69
     worker-seconds and a state about 43 on an older, cheaper Mind, so 530 states is about two
     hours on 4 workers. The price is said again from the first batch.
   - *Read*: by kind of Option, the price against what the Option did, for its seconds, the life
     dealt and taken, and where it left the body. Each with its bias, how sure the bias is over
     bouts, and the noise of the measured mean. A row's seconds and life run to the end of the
     Option's run, which past its exit is the Mind's choice; the reading says which end it used,
     since a blow's life can land after its strike has handed on.
   - *What is on offer*, a new reader of the record: for each Option, the share of decisions it
     is on offer, by how the foe stands or lies and his phase. It needs no fork.
   - The report fixes the list of errors, largest first. Step 2 works on those and nothing else.
     If it names none past the noise, the plan ends here with the tool kept, and that is a result.
2. **Mend what the reading names, each where its Option's model already reads a measurement.**
   - *A wrong seconds or a wrong place* is mended inside the Option's model, as the walks' and
     the ways up's were: through the predictor that kind already asks (`OptionContext`,
     `src/minds/option/contract/context.ts`), fitted on the record where it has the rows and on
     forks where it has not (as `research/minds/ground-fit.mjs` does with its least count). Not
     through `brings`, which returns only the life dealt and taken.
   - *A wrong dealing or taking* is `brings`'s. Its fit gains the forks' rows beside the
     record's, the fork's state read from its bank line. Its inputs stay the Option's own model,
     not the search's corrected price.
   - *Each is a kind a person can pick*, by the config path its predictor already has, looked at
     in its prices at traced decisions before any bout, then read by a tripwire of 24
     `warrior-drawn` bouts against `option-lean`.
   - *Held out by bout* (`HELD`, `research/minds/measure.mjs`), never by state or by fork: a
     bout's states are one trajectory, and the assets in place were fitted on four bouts in five
     by that rule.
   - *A label too noisy is not fitted.* A quantity whose spread swamps the gap to be learned, at
     a count the machine affords, is said and left as it is.
   - *Checks*: `npm run check`, `npm test`, `npm run build`; the fingerprint moves no installed
     case; the inventory names each new reading; a headless look at the Arena with it picked.
3. **Before anything is fitted again from new play: the record keeps the Option's own model.**
   A root's line in the record holds the search's price (`research/minds/record-worker.mjs`).
   Since `brings` was installed (`6637a887c`) that price is already corrected by `brings`. The
   asset in place was fitted on plays before that, so on the Options' own models, which is what
   the game hands it. Fitted again on newer plays it would learn from its own output. So the line
   keeps the Option's own model beside the search's price, and `brings` is fitted on that.
4. **Install, then read the fight.** What reads truer is set for every body in the commit that
   installs it. A truer seconds or place moves what the fitted value, the action prior and
   `brings` read, so those are fitted again on play with it (`npm run measure -- <entrant>
   --again --workers 4`), and the full match (the bar's 3) and the thinking (4) are read after
   that, not before. A fix whose prices are right stays; a match that reads worse is traced.

## Not built here, and why

- **A strike's own predictor fitted from its forks, in place of its drill.** A profile made from
  fights exists (`research/skills/strikes/bout-profiles.mjs`), and strikes priced by what drawn
  strikes gave played even. A new skill is already priced the day it is added: its drill is part
  of making it, and `brings` corrects any Option by its numbers. Forks of a skill added found it
  on offer at 5 to 13 states in 200, so a profile of hundreds of runs would take tens of
  thousands of banked states.
- **The cover, the guard and the brace priced apart from a hold.** A guard's model is a hold's,
  so a predictor that reads no name cannot tell them apart, and the cover's share kept off
  (`STOPS`, 0.6 by hand) reaches the mirror's search only as an input to `brings`. Forked
  against the hold at 200 states the cover could not be told from it: the blows coming were
  small. It waits on a bank that keeps states by a test (here, a blow worth covering).
- **A walk to a new skill's window timed truer.** Such walks arrived 0.3 to 1.1 s later than
  priced. The walk fit reads only the way, the speeds along and across it and the foe's closing,
  and no record line or fork row says which window a walk goes to. Mending it changes the
  record's line and the walk's contract. It is named here for when a skill is added.

## Left open by the measured-mind plan, and not this plan's

Kept here so they are not lost with that plan. None is a step of this one.

- **Rules in the search's imagined lines**, not predictions of an Option: no blow is coming past
  a line's first step, an Option run again deals and takes the same each try, and the foe's
  timing is taken for this Mind's own. Step 1's reading may show one of these under a large
  error; it is then named there.
- **Every fitted predictor is of one pairing.** A body near none of the bodies a fit was made on
  reads none of it. One fit pooled over every body, the bodies' numbers among what it reads, was
  that plan's answer, put out of scope with the rat's work (the owner, 2026-11-27).
- **Found by a name**: a profile by its skill's and limb's names, a weapon's strike by its item's
  name, and a skill's Option offered only to a body its record names.
- **Parked by the owner** until the work is on them: trials that cross what is held (a sparring
  rung drawing loadouts), the sword thrust's and the club blow's profiles, the back step's sways
  and the gait stances on bodies other than the man, a match set that is not the empty-handed
  Warrior alone, and the body with the most Options the game offers.

## Where it stands

Not started. A fresh reader refuted the first draft: its showcase skill was one the Warrior does
not hold, its rule against reading a name contradicted three of its steps, `brings` cannot carry
a corrected seconds or place, its costs were for 18 workers, and it held out by state where bouts
are the unit. This is the plan cut down to what stands.

## What done is

Step 1 landed and its report given; then steps 2 to 4 for each error it named, the bar read, or
for an error left standing what was tried; each with its checks and a fresh reader's refutation
answered. Then this plan is deleted, the tools' use moves into
[the skill recipe](../recipes/skill.md), and what was found into
[the approaches](../approaches.md#minds).
