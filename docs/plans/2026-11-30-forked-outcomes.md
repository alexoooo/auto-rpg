# What each Option does, fitted from forks

**Begun 2026-11-30, by the owner's order.** The Mind prices an Option by a model of what it will
do. This plan finds where those models are still wrong, and fits what an Option does from forks:
saved fight states played again with that Option forced. It is the half of "Predictors in place
of the profiles" (2026-11-29) that tries to make the Mind read truer. The other half,
[the profiles shipped as stored fits](2026-11-30-stored-profiles.md), is download size.

It also takes over what the measured-mind and forked-record plans left open about what an Option
does. The owner had those two deleted on 2026-11-30.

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
And (2026-11-18): "i don't want anything in this game to be N^2 (or worse)". Of an Option's kind
as something a predictor reads (2026-11-26): "I do agree about removing 'kind'."

Of what gets measured (2026-11-25): "when I'm developing the empty-handed warrior, i don't want to
waste time on calculations that are unrelated to the empty-handed warrior." And: "it's
fundamentally a best effort, what i want is for existing measurements to go gradually stale as
new measurements are made, and from time to time we can refresh them."

Of a fix (2026-11-25): "if the change is fixing something that's broken, then it should apply to
all minds". And: "if a fix does worse, that's an indicator that something else is broken".

On 2026-11-30, offered this split and a predictor trained from forks: "yes, rewrite the plan
that way."

## Where an Option's price comes from today

The search asks each Option on offer for a model: how long it runs, the life it deals and takes,
and where it leaves the body (`Terms`, `src/minds/option/contract/terms.ts`).

- **A strike's model** is read from its drill's profile: one strike thrown from a drawn start,
  thousands of times, fitted by a curve. A strike with no drill is priced by a guess set by hand:
  it lands 3 times in 10 and runs 0.6 s (`PRIOR`, `src/minds/option/predictions/by-hand.ts`). The
  man's kick and stepping kick (`kick/kick`, `kick/stepping`) have no profile.
- **On top of the model**, in the empty-handed man's mirror, sit predictors fitted from the fight
  record, which is whole recorded bouts of the Mind against itself: what an Option deals and
  takes (`brings`), when a walk arrives (`walks`), what a try on the ground does (`ground`), how a
  body falls (`falls`), where the foe goes (`goes`) and what letting an Option go costs
  (`switches`). They read the state and the Option's modelled numbers, never its kind or its name.
- **The record holds one future a decision**: the Option the Mind chose. So an Option the Mind
  seldom takes has few rows, an Option it never takes has none, and what it learns of a strike is
  learned only where the Mind already liked that strike.

## What a fork adds

A fork loads a saved decision state, makes the Mind take a named Option, holds it to its exit,
and writes down what it did (`research/minds/fork-bank.mjs`, on a bank of saves taken by
`research/minds/bank.mjs`). Beside each run is what the search priced that Option at.

- Every Option on offer at a state is measured, not only the one chosen.
- Each is run under the same small nudges, so there is a mean and a spread, not one sample.
- An Option the Mind seldom takes is forked alone wherever it is on offer (`--only`), and a skill
  the body does not hold yet is added and forked (`--skill`).

Forks have been used so far to read the models' errors, to time the staggered walk past where the
record timed it, to price the roll from the back, and to price letting an Option go. No strike
has been fitted from them.

## The rules, kept from the forked record

1. **The game never forks.** Forks run offline and write rows. The game reads only what is fitted
   from them.
2. **The cost grows with the Options, never with their square.** A state's forks are its Options
   times its nudges. A new Option adds its own forks and nothing else is forked again.
3. **A label is what the Option did, to its exit.** Nothing estimated is read into it: no fitted
   value and no model.
4. **Every Option at a state gets the same nudges**, and only comparisons under the same nudges
   are read. Any small push moves outcomes one way.
5. **Labels go stale and are not redone.** A label belongs to the Minds that played the fork.
   Each row names them. Nothing is forked again because the Mind changed, only by choice.
6. **A predictor never reads an Option's kind or name.** It reads the state as numbers and what
   the Option's model says. So a new skill is priced the day it is added, and trued when its own
   forks are.

## The bar

The agent's reading of "better than the profiles"; the owner's to change.

1. **It reads truer.** For each error step 1 names, the error on states held out falls by more
   than twice its standard error, and no other named error rises by more than twice its own.
2. **A strike with no drill is priced by a predictor.** Shown on one: its inventory row moves
   from "by hand" to measured.
3. **It fights at least as well.** Against `option-lean` over the 288 bouts of `warrior-drawn`,
   both the empty-handed man. The interval is about 0.06 either side, so "even" means inside
   that. A score whose interval lies wholly under 0.5 is worse: it is traced to the decisions it
   moves and its prices looked at again, not waved through.
4. **Its thinking is said.** The Mind's wall time a simulated second beside `option-lean`'s, on a
   machine with nothing else running. The fitted trees are already the Mind's largest cost. A
   kind that costs a tenth more is installed only if it wins the match outright.

Scope: the empty-handed man's mirror. What is installed is set for every body; a body with no
fit of its own reads as it does today.

## Steps

Each step lands with its checks and with a fresh reader told to refute it. Runs use 4 workers,
are stopped by their PID and go on when run again. A run that reads time has the machine to
itself.

1. **Read today's prices against forks.** Nothing is built for the game here. This is the list
   of mistakes the rest works from.
   - *A bank on the game in hand*: the mirror played again (`npm run measure --
     option-lean/man/empty,empty --again`, about 19 minutes), then banked, saving only where the
     Mind can decide.
   - *Forked whole*: every Option on offer at each state under 8 nudges. A fork has cost 0.69
     worker-seconds and a state about 43, so 400 states is about 75 minutes on 4 workers. The
     price is said again from the first batch.
   - *Read* by `research/minds/run-models.mjs`: by kind of Option, what the search priced against
     what the Option did, for its seconds, the life dealt and taken, whether a strike landed, and
     where it left the body. Each with its bias, how sure the bias is, and the noise of the
     measured mean. Then the same for strikes by range, and by how the foe stood or lay.
   - *Both prices kept*: a fork's row holds what the search priced the Option at
     (`rollout`'s `predicted`, `research/rollouts.mjs`), which already includes `brings`. The
     Option's own model before `brings` is kept beside it, so the reading says which of the two
     is wrong.
   - *What is on offer*, from the record alone: for each strike, the share of decisions it is on
     offer and the share a walk to its window is, by how the foe stands or lies. A strike that is
     hardly ever on offer is not a pricing mistake, and no predictor mends it.
   - The report names the largest errors. Steps 2 to 4 work on those and nothing else.
2. **What an Option brings, fitted from forks.** Today `brings` learns from the Option chosen.
   - *The rows*: each fork's run as a row of the fit, its state read as the record's roots are.
     The forks of step 1, and each strike forked alone (`--only`) at every banked state it is on
     offer, since a state seldom has more than one strike on offer.
   - *What is fitted*: the life dealt and taken, as today. Then the seconds to its exit and how
     far it moved the body, which today come from the Option's model alone.
   - *Held out by state*, never by fork: a state's forks share its nudges.
   - *Two candidates.* The first reads the Option's modelled numbers, as `brings` does, so the
     drill's curve stays an input. The second, for strikes, does not read the drill's price: it
     reads the state and the strike's own start (its range, its place in its window, its height).
     If the second reads as true, a strike needs no drill profile in a fight at all.
   - *A label too noisy is not fitted.* The life taken in one fork is mostly the nudge's doing
     (only 17 % of it is which Option was taken), so it is fitted on a state's mean over its
     nudges, and a quantity whose spread swamps the gap to be learned at a count the machine
     affords is said and left as it is.
   - *Its prices, looked at* at traced decisions before any bout. Then *pickable*: a new value of
     the `brings` setting (`src/minds/option/predictions/part.ts`), and a preset, `option-forked`.
   - *Checks*: `npm run check`, `npm test`, `npm run build`; the fingerprint moves no installed
     case; the inventory names the new readings for `option-forked` alone; a headless look at the
     Arena with it picked. A tripwire of 24 `warrior-drawn` bouts against `option-lean`.
3. **A skill with no drill, shown once.** The man's kick (`kick/kick`), which has no profile.
   - A bank played with the skill held, since a save loaded under another set of skills starts
     its Mind cold and loses a strike under way.
   - Its strike forked alone, fitted as step 2's, and read held out. The price is said: forks
     for one skill, and nothing else forked again.
   - Its walks. A walk to an added skill's window arrived 0.3 to 1.1 s later than priced, because
     walk times were fitted on walks to the held skills' windows and nothing they read says which
     window a walk goes to. The walk fit is given what the window is as numbers, and read again.
4. **What is still set by hand that a fork can measure.** Each read first, and fitted only where
   its label is sure enough.
   - *The cover* keeps off six tenths of any blow by hand (`STOPS`). Forked against the hold at
     200 states it could not be told apart from it, because the blows coming at those states were
     small. It needs states with a blow worth covering, so the bank is taught to keep states by a
     test (here, a blow coming), not only every so many decisions.
   - *A guard and a brace* are priced as holding, and *a hold* as standing still whatever the
     body was moving at.
   - *A walk's end.* Walks end moving where they were priced as still, and their bearing around
     the foe at the end was off by a median 2 rad.
5. **Install, then read the fight.** What reads truer is set for every body in the commit that
   installs it. A truer price moves the inputs of what was fitted on the old one (the fitted
   value, the action prior), so those are fitted again on play with it (`npm run measure --
   <entrant> --again`), and the full match (the bar's 3) and the thinking (4) are read after
   that, not before. A fix whose prices are right stays; a match that reads worse is traced.

## What is known before it starts

- **How sure a label is**, at 8 nudges of 0.5 N s over 100 states: an Option's seconds are very
  sure (noise 0.08 of the spread between Options), where it leaves the body fairly (0.17 to
  0.26), the life taken poorly (0.59). The models were wrong by more than the noise for 90 % of
  Options in seconds and 76 % of strikes in life dealt. That was before `brings`, the measured
  walks and strikes priced to their exit; step 1 reads it again.
- **Forks do not rank a state's Options.** Scored on playouts it was not picked on, the Option
  picked by playing each forward was worth +0.014 ± 0.019 of a bar at 2 s and nothing by 4 s. A
  playout's worth spreads 0.09 to 0.18 where the Options' means spread 0.02 to 0.04. So forks
  mend what an Option is predicted to do. They do not say which Option was best, and a bank that
  scores a Mind by its regret is not built on them.
- **A forced Option must be on offer.** The hook takes an Option only where the selection priced
  it at that decision (`force`, `research/option-fork-hook.mjs`). So forks cannot measure a
  strike where its skill says it is not ready.
- **Forks do not time most walks.** A fork that holds a walk ends it when its site flickers. So
  walks are fitted from the record's own, and forked only where the record has none.
- **A label measures the Minds around it too.** A profile measured in fights "measures the Mind
  as much as the punch", and a fork is a fight. `brings` has that fault already and wins with it
  (0.581 against the Mind without it). It is why rule 5 lets labels go stale.
- **Smooth beats stepped.** The curve plays 0.559 against the nearest trials, and the same
  answers rounded to a coarse table lost (0.451). Boosted trees answer in steps. So a candidate
  is judged in play as well as held out.
- **The kick is hardly ever on offer at a foe who is down.** In the record of 2026-11-27 (231
  bouts, the Mind then holding one kick), with the body standing: the kick was on offer at 11 to
  21 % of decisions against a standing foe, and at 0.1 to 1.7 % against one down. A walk to its
  window was on offer at 7 to 14 % against 0.0 to 0.2 %. When it was on offer against a foe down
  it was taken 48 times in 51. So the Mind does not weigh it and pass: the kick's own rule seldom
  finds a window there. That is the skill's, and is
  [the low attack](2026-11-26-low-attack.md)'s work, not a predictor's.
- **One body, one pairing.** Every fitted predictor is of the empty-handed man against himself.
  A body near none of the bodies a fit was made on reads none of it. One fit pooled over every
  body, the bodies' numbers among what it reads, was the measured-mind plan's answer and was put
  out of scope with the rat's work (the owner, 2026-11-27).

## Left open by the measured-mind plan, and not this plan's

Kept here so they are not lost with that plan. None is a step of this one.

- **Rules in the search's imagined lines**, not predictors of an Option. The foe keeps his
  posture, stance and life along a whole line. No blow is coming past a line's first step. An
  Option run again deals and takes the same each try. The foe's timing is taken for this Mind's
  own. Step 1's reading may show one of these under a large error; it is then named there.
- **A profile is found by its skill's and limb's names**, a weapon's strike by its item's name,
  and a skill's Option is offered only to a body its record names.
- **Parked by the owner** until the work is on them: trials that cross what is held (a sparring
  rung drawing loadouts), the sword thrust's and the club blow's profiles, the back step's sways
  and the gait stances on bodies other than the man, a match set that is not the empty-handed
  Warrior alone, and the body with the most Options the game offers.

## Where it stands

Not started.

## What done is

Steps 1 to 5 landed and the bar read, or for a part that did not meet it, what was tried and what
it read; each with its checks and a fresh reader's refutation answered. Then this plan is
deleted, and what it found moves into [the approaches](../approaches.md#minds) and
[the skill recipe](../recipes/skill.md).
