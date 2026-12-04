# A tuned punch against an opponent it has never met

The owner's requirement: “a punch should be able to punch anything.” Adding a new fighter as a
**target** should need no new fits for the punchers that already exist.

## Today

- [The straight punch](../../src/skills/strikes/straight-punch/index.ts) takes its settings and
  steering network from the striker. It takes its aim point from the aim skill, which reads the
  foe's marked segments as sensed ([openings](../../src/skills/perception/openings.ts)).
- The Mind prices a punch with the skill's shared predictor, which reads the target's height,
  mass, equipment and posture ([predictor](../../src/skills/framework/predictor/predictor.ts),
  [selection](../../src/skills/framework/outcomes.ts)). Where that predictor gives no estimate,
  [the strike Option](../../src/minds/option/options/strike.ts) uses the Mind's guess.
- Earlier held-out profile measurements covered three human-shaped targets
  ([findings](../approaches.md)).

So nothing is fitted per striker and target pair. What is unknown is whether the punch finds an
opening on an unfamiliar body shape, and whether the Mind prices that opening well.

## Check

Use the Warrior's installed punch, with its controller and steering weights frozen. Pick a target
body shape that appears in none of the punch data. Run a fixed number of trials, reported by
target shape:

1. **Ordered.** Place a reachable marked surface at punching distance and order the punch. Record
   whether it found an opening, whether it began, and whether it made contact. As a control,
   start once out of reach.
2. **Chosen.** Let the Mind choose from the same starts, once with the shared predictor and once
   with that predictor withheld so the guess is used. Record where each estimate came from, check
   the punch gets a finite score, and compare predicted hit chance and damage with what happened.

A miss still counts as an attempt. Hits, misses and damage are quality measures, not pass or fail.
For a retrospective check, keep the target body out of every input to the predictor being scored.
Trials are run with the [strike drill](../../src/evaluation/strike/cases.ts).

## If it fails

- **Refused or missed:** trace it through the marks, the sensed surfaces, the aim and the reach.
  Fix the skill for every target that has the same problem, not for this one target.
- **Mispriced but reachable:** trace it through the shared predictor.

Routine coverage of a new target is the strike drills' target rotation (`<rung>-rotated`,
[the table](../reference/the-table.md)): each starting place meets one target, so that rotation
is safe only if a strike works on targets it was not sampled against, which this check tests.
