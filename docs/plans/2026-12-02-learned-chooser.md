# A learned Option chooser

**Begun 2026-12-02.** The owner's questions were “can we learn the Option values via reinforcement learning or something like that, and then be able to choose an action in a small constant amount of time?” and “is there any way to push beyond the tree chooser, to train something that could outperform it?”

Start with the 4 m empty-handed Warrior fight. Train a small model offline to price the Options a fighter can take now. First teach it from the current tree. Then let fight outcomes teach it when another choice works better. Both versions should be pickable in the Arena. Keep the physics and motor at 120 Hz.

## 1. Freeze the comparison and record what the tree knows

- [ ] Pin the game revision, Warrior configs, skills, and `option-tuned` teacher. Time the current 4 m fight and Replay on the same laptop at full resolution and uncapped FPS. Record chooser time per decision, decisions per simulated second, and sustained steps/s. Keep the original ten-unit swords-versus-clubs case as a separate scaling benchmark with its own stock baseline.
- [ ] At each actual decision, record the fighter's observations, running Options and commitments, all legal Option/target/foe offers, the tree's root value for each, and the compatible set ultimately selected. Audit the [fight recorder](../../research/minds/record.mjs) for fields already available. Preserve margins as well as winners so a near tie carries less weight than missing an obvious recovery.
- [ ] Assign whole starts, including their mirrored bouts and any forks, to training, tuning, or final evaluation before fitting. Reserve unseen starts and opponents. Include positions reached after contact, during recovery, and near the life-drain timer. Keep 4 m as a named result so the wider sample cannot hide a regression there.

## 2. Put a cheap imitator in the Arena

- [ ] Fit a shared scorer with a small fixed number of arithmetic operations per offer. Encode observations shared by candidates once per decision or foe. Score each candidate from that encoding and inexpensive Option and target descriptors, such as claims, target location, and whether the Option is running. Use only information available to the fighter at that moment. Measure the cost of obtaining each input. The existing [action prior](../approaches.md) still needs first-step forecasts, which would carry part of the tree's cost into every decision.
- [ ] Fit root values and their relative ordering. Keep values comparable across foes and on the scale used for commitment costs. Route scores through the existing [selection policy](../../src/minds/option/choosers/select-set.ts) so orders, claims, concurrent skills, and seeded tie handling use the game's rules. Check cue subscriptions and decision cadence explicitly because changing which observations the scorer reads can change when the Mind wakes up.
- [ ] Land the first fitted model on main as a selectable chooser through the normal Mind config. Show its actual scores in the inspector. Exercise fight start, Replay, firm orders, and save/restore. Report held-out choice agreement, the teacher's value gap on disagreements, and results of whole fights. Freeze this preset for comparison with the outcome-trained version.

The cost target is fixed work **per legal offer**. Doubling the number of targets can still increase decision time. Include offer construction and selection in timings so a cheap model cannot conceal expensive preparation.

## 3. Learn where the tree is wrong

- [ ] Start with a small batch of saved decisions. Extend the [fork runner](../../research/minds/fork-bank.mjs) to try alternative legal choices from the same saved state. Compare the tree's choice, the imitator's choice when different, and a sampled alternative, including some states where both agree. Change one decision, respecting compatible skills, then resume the same frozen continuation policy at its normal decision times. Pair the seed and opponent across alternatives.
- [ ] Use completed-fight win/draw/loss as the objective. Record short-horizon damage and falls to explain differences. A previous walk experiment found a predicted advantage of 0.155 translated to only 0.028 over six seconds. A local improvement needs a whole-fight test. [Previous experiments](../approaches.md)
- [ ] Fine-tune the same small scorer to prefer alternatives with better paired outcomes. Measure rollout cost and uncertainty in the pilot before expanding it. Collect fresh decisions from the improved chooser's own fights and mix them with earlier examples and frozen opponents. Keep each candidate's data, weights and evaluation reproducible. Make the first outcome-trained candidate separately selectable before judging it.

## 4. Judge fighting strength and speed independently

- [ ] Run side-swapped bouts against the frozen tree and imitator across reserved seeds and starting ranges. Also play a fixed panel of other Minds to detect a narrow exploit of one opponent. Publish wins, draws and losses, score counting a draw as half, and an interval grouped by mirrored start. Claim the learner beats the tree when its held-out head-to-head interval clears 50%. Show the 4 m result, the opponent breakdown, and how often life drain decides the fight.
- [ ] Repeat the baseline timing procedure for both learned presets. Report median and 99th-percentile whole-decision latency, worker reply time, and the slowest rolling 600-step window after the opening 600 steps. Report the opening separately. Check full fights and Replay in the browser. The target is sustained 120 steps/s, a budget of 8.33 ms per simulation step shared with motors and physics. After weapon coverage is established, repeat the ten-unit benchmark with matched equipment, worker count and settings.
- [ ] Run one timing experiment at a time, with training stopped. Size training and rollout batches to keep sustained total laptop CPU under 50%. Report both strength and speed even if only one improves.

## When skills change

Enumerate offers from the active skill config and share weights across them. Removing a skill removes its offers immediately. For an added or retuned skill, test the frozen model first, collect forks where that skill is offered, and fine-tune from the saved weights with a sample of old fights. Recheck old matchups for regressions. If two materially different skills look identical to the scorer, extend the general Option descriptors, version the input schema, and refit. Publish the bodies, equipment and skills covered by each preset. The Warrior pilot establishes the method; weapon and crowd results need their own evidence.

**Status:** Plan written. The first experiment is to freeze the 4 m teacher baseline and inspect a recorded decision before collecting a training batch.
