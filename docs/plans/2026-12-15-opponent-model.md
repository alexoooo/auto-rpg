# Predicting an unfamiliar opponent

**Begun 2026-12-15.** The owner asked “are we predicting attacks that the opponent can't
actually perform?” and “keep in mind that opponents can be arbitrary, e.g. they don't even
have to be Option Mind”.

Predict **how much life we stand to lose** from what our fighter can see. A custom controller
can invent a movement we have never named. It should need no adapter, skill list or training
run to face our fighter. Where the opponent goes stays with
[the measured going](../../src/minds/option/predictions/goes.ts), which reads the state already
and [plays even](../approaches.md#the-foe).

**Status** — planned. The effect of an unused predictor is already reproduced; step 1 pins it
in a check. The first deliverable is a stable comparison for skill development. The playing
goal is more wins in full fights against unfamiliar opponents.

## What changes

At `a1787398b`, removing the unused low front kick moved 53 of 112 fingerprint cases, even
Rogue versus Skeleton. [The senses](../../src/core/bodies/senses.ts) deliberately hide
another fighter's skills. [The measured predictions](../../src/minds/option/predictions/part.ts)
hand every fitted strike to [the opponent reader](../../src/minds/option/predictions/exchange/foe.ts),
which takes the strikes of a physically similar body with compatible limbs and equipment.
An extra predictor can move the mean damage, longest reach and fastest onset it expects.

Keep the information boundary. Keep individual skill predictors for the fighter's **own**
choices. Give the [exchange](../../src/minds/option/predictions/exchange/profile.ts) a
separate estimate of the opponent, fitted from real fighting. Freeze that estimate when
comparing skills. Updating it is a separate Mind change with its own evidence.

Start with [the existing pressure model](../../src/minds/option/predictions/exchange/pressure-model.ts).
It already estimates life lost over time. [Earlier measurements](../approaches.md#the-foe)
found that summing up danger from strike rates greatly overpriced time in reach, and that
adding an incoming blow to measured pressure counted damage twice. Today it reads little:

- It was fitted on 2026-12-04 from 39 empty-handed bouts, 13 of man against man and 26 of
  man against rat.
- It reads no body that holds anything. An armed fight is priced by the catalogue's strike
  rate alone, the reading that priced a second in reach 17 to 20 times its loss.
- It reads only a standing opponent, and one seen striking only between 0.32 and 1.32 m.
- Where it does read, the catalogue still sets reach, peak damage and the cost of lying
  down. Measured pressure sets latency to zero. Elsewhere the fastest strike affects it.

## Work and gates

### 1. Pin the coupling

- The reproduction exists. `a1787398b` removed one unused predictor: its fingerprint moved
  fights with no Warrior in them, and its inventory lost the opponent's `low-kick/front`
  readings. Replay nothing to rediscover it.
- Write the check that step 2 keeps. Build the exchange twice, as
  [the lying test](../../tests/minds/option/lying.test.mjs) builds one: with every fitted
  strike, and with the ordinary `kick/front` left out while neither fighter holds that kick.
  Stand the empty-handed Warrior in front of the Warrior and the Skeleton, and the Rogue in
  front of the Skeleton, as [the inventory](../../scripts/inventory.mjs) stands a body, the
  opponent standing and lying. Compare reach, onset, the most dealt a second, life lost over
  0.5, 1.65 and 3 seconds, the blow coming and the cost of each posture down. It plays no bout.
- Through the hub, record current full-fight results and decision cost once, for step 5: the
  build, settings, data hashes, opponents, sides, gaps and seeds, on the same three pairings
  with the same locomotion and skills on both sides.

**Gate.** On today's code the check names each estimate the left-out predictor moves, and an
identical repeat moves none. The baseline is recorded once.

### 2. Make opponent estimates independent of the skill catalogue

- The first candidate is what the code already holds. Use the measured pressure where it
  reads the pair. Elsewhere read each of the opponent's limbs by
  [its guess](../../src/minds/option/predictions/by-hand.ts), as the prior alone already
  does (`predictedFoe([], BY_HAND)`). Add it as one choice of the measured predictions'
  config, beside `pressure: "rate"`, selectable in the Arena. Build its exchange without the
  predictor list, so it cannot read the catalogue. It adds no number set by hand.
- Under it the opponent's reach is its limb's with what it holds, a blow is the damage rules
  at a guessed speed, and a second down costs a guessed limb over the body. Expect armed
  opponents and lying down to be priced roughly. How it plays is not known. Its sources
  already say where an estimate rests on a guess; step 3 replaces guesses with fits.
- The scorecard and back-step readers take the opponent's reach from the catalogue too
  (`foeReach`). Give them a reach that does not move with it, in a commit of its own: it
  changes what their readings mean.
- Keep [immediate threat perception](../../src/skills/perception/threat.ts) responsive to
  observed motion even on the first encounter. Count each expected loss once.
- Keep the existing model as the comparison while developing. Do not copy today's catalogue
  into a frozen list of imagined attacks.

**Gate.** Under the candidate the step 1 check moves nothing when an unused predictor is
added, removed or reordered, and stays as a test. The inventory lists no reading of the
opponent that comes from the strike predictors. Changing a hidden controller or skill list
under the same observation history also leaves the estimates identical. Once the opponent
moves differently the prediction may change. A fighter that holds `kick/front` still prices
its own kick by its predictor. Keep this regression check even if later work stalls.

### 3. Fit the estimate on captured fights

Three pieces are missing and come first:

- **An active opponent outside Option Mind.** None exists: of
  [the entrants](../../src/app/entrants.ts) the walker only walks, the no-op does nothing
  and bare has no network. Build the simplest controller that closes and strikes, as an
  entrant, and extend the hub's matchup support to seat it. Put one behaviour of it in the
  development fights. Reserve a different behaviour and fresh starts for final evaluation
  before any fitting, and keep them out of tuning too. Also reserve an active opponent
  with a different decision mechanism. Neither its fights nor its behaviour inform tuning.
- **The fit in the hub.** Pressure is not among the fits `/measures` runs
  ([the fits](../../research/minds/fits.mjs)). [Its fit](../../research/minds/pressure-fit.mjs)
  reads bout saves written outside the hub, refuses a body that holds anything and leaves out
  the first 3 seconds after a fall, the moments the cost of lying down needs. Add it
  to the hub's fits, reading the fight record.
- **A wider record.** On 2026-12-15 the record holds nine matchups, all Option Mind, all
  empty-handed, men and the Skeleton. Play armed matchups and the built controller's into
  it, sized to the question. A row keeps each decision's positions, motion, postures and
  lives. Check that its decisions fall at regular times through quiet stretches, misses,
  falls and recoveries, and add a bounded hub capture if they do not. Sampling only attacks
  or steps biases the estimate. Keep whole fights together.

Then fit:

- Use only information available at decision time, respecting sensory delay. Start from
  what a row holds: relative motion, both postures and what each body holds, as mass and
  reach. A row holds no segment motion. Add a bounded hub capture of it only for a recurring
  error the first features leave. Exclude controller identity, skill names, intentions,
  future observations and private state. Use the future only to label what happened. Start
  with duels so damage has an unambiguous opponent.
- Replace the fallback's use of the observer's own hit rate for the opponent. Hold the
  scene fixed and vary the observer's hit history to check that independence.
- Measure life lost while down separately by posture and time exposed. Connect it to
  `downCostOf`, which currently uses peak damage. Check short and long exposures against
  held-out fights and keep the opportunity cost of getting up separate.
- Try perceiving feet as well as other incoming limbs. Count missed threats and false
  alarms from steps. Keep feet if they improve incoming damage prediction overall within
  the [runtime budget](../reference/step-cost.md).
- Predict life lost over 0.5, 1.65 and 3 seconds. Compare against today's pressure on the
  same moments. Report mean squared error, predicted versus actual totals, and sample counts
  by opponent, range, what the opponent held and who was down. Estimate uncertainty by
  fight. A quiet second far away must not hide poor estimates in reach.
- What happened while following the recorded policy cannot establish what an unchosen
  approach would cost. Check changed choices from captured saves in the hub, then in full
  fights. Use short bouts to rank changes only where they predict the full-fight result.

**Gate.** Keep a change that improves its target on held-out development fights beyond
repeat variation without a material loss in the other supported situations. Report sparse
situations as unknown. Advance the simplest useful estimate. An accuracy gain alone does
not justify switching the default.

### 4. Adapt within a fight

A fixed estimate is an average of the controllers in the record. Only what the fighter
observes during a fight can tell a different controller from them, so this step is tried
whatever step 3 gains.

Compare the best fixed estimate with a small correction per observed opponent. Start each
fight at the fixed estimate. Track how actual loss differs from expected loss during
comparable exposure. A long spell out of reach says little about close danger. Never having
been down says nothing about this opponent's threat over a fallen body. Give sparse evidence
little weight, allow recent evidence to change the estimate and retain uncertainty about
unseen behaviour. Update only once outcomes are observable. Keep each opponent's history
separate and save it with the Mind.

**Gate.** Compare early and late predictions for the same bodies under different controllers,
including the built controller, a passive opponent and one that changes behaviour. Check a
restored bout against uninterrupted play with `--relay 127`. Keep adaptation only if it
improves on the fixed model in prediction and play. Otherwise stop at the fixed model.
Consider a larger temporal model only for a recurring, measured error the simpler one cannot
address.

### 5. Decide in full fights

- Compare the same fighter with the old and candidate models against the same opponents
  from identical starts on both sides. Include both reserved opponents, different bodies
  and armed opponents. A passive controller checks for false alarms but cannot establish
  success against an unfamiliar fighter.
- Changes to how the Mind models its opponent have not moved mirror play before (0.469 to
  0.498, `42690292f`). Read the mirror as a check against regression. The decision rests on
  the unfamiliar controllers.
- Report wins, draws, losses and paired score change with uncertainty overall and by
  opponent. Show damage dealt and taken, time without contact, falls, losses while down,
  decision time and allocations. Check how often the model needed a fallback.
- **Default gate.** Prefer the simplest candidate that wins more and improves paired score
  beyond baseline variation without a repeatable regression against unfamiliar controllers
  or exceeding the [runtime budget](../reference/step-cost.md). If results are mixed, report
  the split and keep the candidate selectable. Catalogue independence is a separate result.

## Budget and landing

Use the [skill recipe](../recipes/skill.md) and the hub for all Mind work, fits and fights.
Reuse saved readings first. Start with the smallest paired panel, budget each expansion
before running it and expand only if the result could change the decision. Stop a line of
work when it stalls. Keep sustained laptop CPU below 50%.

For code changes follow [the project checks](../../AGENTS.md), including inventory,
fingerprint, the Arena with its Mind editor open and the relay for memory changes. Record
which cases moved and why. Land each verified step on main. Move findings to
[the approaches](../approaches.md#the-foe) and any reusable procedure to the recipe when
this plan closes.
