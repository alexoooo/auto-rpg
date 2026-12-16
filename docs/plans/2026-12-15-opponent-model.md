# Predicting an unfamiliar opponent

**Begun 2026-12-15.** The owner asked “are we predicting attacks that the opponent can't
actually perform?” and “keep in mind that opponents can be arbitrary, e.g. they don't even
have to be Option Mind”.

Predict **how much life we stand to lose and where the opponent will be** from what our
fighter can see. A custom controller can invent a movement we have never named. It should
need no adapter, skill list or training run to face our fighter.

**Status** — planned. First reproduce the effect of an unused predictor on the current game.
The first deliverable is a stable comparison for skill development. The playing goal is more
wins in full fights against unfamiliar opponents.

## What changes

At `a1787398b`, removing the unused low front kick moved 53 of 112 fingerprint cases, even
Rogue versus Skeleton. [The senses](../../src/core/bodies/senses.ts) deliberately hide
another fighter's skills. [The opponent reader](../../src/minds/option/predictions/exchange/foe.ts)
takes the fitted strikes of a physically similar body with compatible limbs and equipment.
An extra predictor can move the mean damage, longest reach and fastest onset it expects.

Keep the information boundary. Keep individual skill predictors for the fighter's **own**
choices. Give the [exchange](../../src/minds/option/predictions/exchange/profile.ts) a
separate estimate of the opponent, fitted from real fighting. Freeze that estimate when
comparing skills. Updating it is a separate Mind change with its own evidence.

Start with [the existing pressure model](../../src/minds/option/predictions/exchange/pressure-model.ts).
It already estimates life lost over time. [Earlier measurements](../approaches.md#the-foe)
found that summing up danger from strike rates greatly overpriced time in reach, and that
adding an incoming blow to measured pressure counted damage twice. The model still needs
a way to handle unfamiliar bodies, gaps in its data and the cost of lying down.

## Work and gates

### 1. Reproduce the coupling and freeze the comparison

- Work through the hub. Record the build, settings, data hashes, opponents, sides, gaps and
  seeds. Begin with the empty-handed Warrior against Warrior and Skeleton. Add Rogue versus
  Skeleton as a case with no Warrior. Keep the same locomotion and skills on both sides of
  each comparison.
- Use a temporary hub comparison that includes or omits the ordinary `kick/front` predictor
  while neither fighter can select that kick. Keep the actual opponent and observations
  identical. Include a control with the kick enabled to check its own predictor still works.
- Trace the first difference through reach, time to contact, pressure, danger, cost of being
  down and the decision. Check the scorecard and back-step readers of `foeReach` separately
  so the measuring stick cannot change during a comparison.

**Gate.** Show a changed opponent estimate on today's code and an identical repeat with no
change. Save the smallest reproducing case. Record current full-fight results and decision
cost once for reuse. No mass replay to rediscover a fault already reproduced.

### 2. Make opponent estimates independent of the skill catalogue

- Put the candidate beside the current model through Mind configuration, selectable in the
  Arena. Use the existing measured pressure where it applies. For missing cases start from
  comparable observed bodies, equipment, posture and distance. Report where the estimate
  has little support. Keep a physical estimate for a body unlike any in the record.
- Replace every remaining opponent-side use of the strike catalogue, including reach,
  timing, fallback damage and danger while down. Keep [immediate threat perception](../../src/skills/perception/threat.ts)
  responsive to observed motion even on the first encounter. Count each expected loss once.
- Keep the existing model as the comparison while developing. Do not copy today's catalogue
  into a frozen list of imagined attacks.

**Gate.** Under the candidate, adding, removing or reordering an unused predictor leaves
opponent estimates, decisions and replayed movement identical in the reproducing cases.
Changing a hidden controller or skill list under the same observation history also leaves
the estimates identical. Once the opponent moves differently the prediction may change.
Check the enabled control from step 1. Keep this regression check even if later work stalls.

### 3. Improve estimates on captured fights

- Reuse the hub's fight record and `/measures` where sufficient. If missing, add a bounded
  hub capture of observations at regular times throughout real fights, including quiet
  stretches, misses, falls and recoveries. Sampling only attacks or steps biases the estimate.
  Keep whole fights together. Reserve an opponent controller family and fresh starts for
  final evaluation before fitting. Keep them out of tuning too.
- Use only information available at decision time, respecting sensory delay. Try relative
  motion and posture first, then recent segment motion if it earns its cost. Exclude controller
  identity, skill names, intentions, future observations and private state. Use the future
  only to label what happened. Start with duels so damage has an unambiguous opponent.
- Predict life lost over 0.5, 1.65 and 3 seconds and relative displacement at 0.5 seconds.
  Compare against today's pressure and movement estimates on the same moments. Report
  mean squared error for life, predicted versus actual totals, position error in metres,
  and sample counts by opponent, range and who was down. Estimate uncertainty by fight.
  A quiet second far away must not hide poor estimates in reach.
- What happened while following the recorded policy cannot establish what an unchosen
  approach would cost. Check changed choices from captured saves in the hub, then in full
  fights. Use short bouts to rank changes only where they predict the full-fight result.

**Gate.** Keep a change that improves its target on held-out development fights beyond
repeat variation without a material loss in the other supported situations. Report sparse
situations as unknown. Advance the simplest useful estimate. An accuracy gain alone does
not justify switching the default.

### 4. Adapt within a fight only if it helps

Compare the best fixed estimate with a small correction per observed opponent. Start each
fight at the fixed estimate. Track how actual loss differs from expected loss during
comparable exposure. A long spell out of reach says little about close danger. Never having
been down says nothing about this opponent's threat over a fallen body. Give sparse evidence
little weight, allow recent evidence to change the estimate and retain uncertainty about
unseen behaviour. Update only once outcomes are observable. Keep each opponent's history
separate and save it with the Mind.

**Gate.** Compare early and late predictions for the same bodies under different controllers,
including a passive opponent and one that changes behaviour. Check a restored bout against
uninterrupted play with `--relay 127`. Keep adaptation only if it improves on the fixed model
in prediction and play. Otherwise stop at the fixed model. Consider a larger temporal model
only for a recurring, measured error the simpler one cannot address.

### 5. Decide in full fights

- Compare the same fighter with the old and candidate models against the same opponents
  from identical starts on both sides. Include the reserved controller, different bodies
  and at least one active opponent outside Option Mind. A passive controller checks for
  false alarms but cannot establish success against an unfamiliar fighter. If the hub
  cannot seat such an opponent, extend its matchup support before claiming that result.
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
