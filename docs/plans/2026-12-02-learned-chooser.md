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

## Pilot measurements

The baseline is revision `504f49216`, open Arena, unmodified Warrior skills, both hands empty, `option-tuned` on both sides, 4 m, seed 0, 120 Hz. In local headless Edge the canvas was 1250 × 705 at native resolution with the default uncapped drawing. Fight and Replay both ended by wounds on step 2,965 (24.708 s), left winning. For the timing comparison only, the Replay harness pinned the usual small gap redraw to exactly 4 m. Rates use completed simulation steps at rendered frames, interpolated at each window boundary and clipped at the verdict.

| Teacher run | Opening 600 steps/s | Steps/s afterward | Slowest subsequent 600 steps/s |
| --- | ---: | ---: | ---: |
| Fight | 87.9 | 120.0 | 119.6 |
| Replay | 109.5 | 120.0 | 119.2 |

The browser and its launcher shared four of twenty logical processors. Across this pair the sampled total CPU mean was 20.5% and the peak was 41.3%. Separately, in Node on the same start, the median fresh decision took 5.04 ms and the 99th percentile took 14.35 ms. Each fighter averaged 12.10 decisions per simulated second. Recording produced the same verdict and 598 decisions, with 14,994 priced offers. The opening had 27 offers and selected a run toward a punch window alongside a guard.

The [decision sampler](../../research/minds/chooser-sample.mjs) records actual entry and target checks, the raw root worth, claims, running set and final compatible set. Pass `--rows <file.json.gz>` to collect, or omit it to time the decision. The initial [fit](../../research/minds/fit-chooser.py) uses shared linear coefficients over range, bearing, life lead, time, posture, phase and Option descriptors. The runtime computes the state basis once and reuses each descriptor's price across the offers that share it. It adds no search.

The fit used 95,230 offers at 4,012 decisions, including 289 decisions in a posture other than standing. Its longest training fight lasted 47.025 s. Play after the 60 s drain threshold is outside this pilot's imitation data.

| Use | Seed and gap in metres |
| --- | --- |
| Frozen reference | 0 at 4 |
| Imitation training | 11 at 4, 12 at 3.5, 13 at 4.5, 14 at 2.5, 15 at 3.95 |
| On-policy collection | 16 at 4 |
| Development only | 21 at 4, 22 at 3, 23 at 5 |
| Held-out fights | Side-swapped `warrior-drawn` matches and a separate 4 m head-to-head |

On the three development bouts, respectively, the imitator picked a highest-valued free offer on 34.6%, 31.1%, and 26.7% of decisions with multiple offers. The mean root-value gaps were 0.081, 0.095, and 0.110 in teacher units. These comparisons use raw root worth before the selection policy applies commitments. The separate Arena preset is **Learned from tree (unarmed Warrior)**.

The [paired fork sampler](../../research/minds/chooser-forks.mjs) reuses the existing one-decision mode of `rollout`. It restores one save for each alternative, forces the choice once, and plays to the verdict with the original Minds. The pilot sampled three decisions from each of the five training starts and three more from the imitator playing the teacher at seed 16. All 18 original picks reproduced the recorded winner and time. Seven groups had different winners across their alternatives. The 52 completions yielded 13 pairs with different outcomes.

**Learned from outcomes (unarmed Warrior)** starts from the frozen imitation weights. A regularized update increases the value margins of choices that won their paired comparison. A shared descriptor carries that adjustment to other offers using it. The two fits and the tree remain separate Arena controller choices. The original 4 m reference, recordings, paired outcomes, and local reproduction commands are kept under `research/runs/learned-chooser/`. On a fresh checkout, the sampler regenerates the training bouts from the listed starts. Use three states per recorded bout to reproduce the fork selection.

### Fighting strength

At exactly 4 m, each candidate faced the tree on both sides at seeds 0, 31 and 32. The imitator won 4 of 6, with no draws or drain endings. The outcome fit won 2 of 6, with no draws and two drain endings. Resampling complete side-swapped starts gave 95% score intervals of 0.50–1.00 and 0.00–1.00 respectively. The three starts provide little precision.

| First Mind | Opponent | Wins–draws–losses | 95% score interval | Drain endings | Match digest |
| --- | --- | ---: | ---: | ---: | --- |
| Imitator | Tuned tree | 4–0–4 | 0.125–0.875 | 0 | `fa8eeb37bab86528` |
| Outcome fit | Tuned tree | 3–0–5 | 0.000–0.750 | 2 | `36d12ca785758b7b` |
| Outcome fit | Imitator | 3–1–4 | 0.125–0.813 | 4 | `dc25bffc36c1d3d6` |
| Imitator | Original tree | 4–0–4 | 0.125–0.875 | 1 | `d1cf9683f250ea6c` |
| Outcome fit | Original tree | 3–0–5 | 0.125–0.500 | 2 | `6658a70c2d04400f` |

Each line is `npm run match -- <first> <opponent> --protocol warrior-drawn --shard 1/36 --workers 1`, four held-out starts with both Minds on both sides. The match tool shuffles starts per matchup, so the exact gaps vary between lines. The intervals are the match's paired bootstrap. Neither fit cleared 50% at its lower bound against the tuned tree.
