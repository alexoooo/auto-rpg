# Turn Learned from tree’s draws against Bare into wins

The owner asked how to improve “Learned from tree” on the hub frontier “within the skill development workflow”. Start with the empty-handed Warrior. The goal is to win more of the exchanges the tuned tree can already finish, while keeping the learner’s advantage in compute. The first experiment changes one thing. Its first deliverable is a pair of replays showing which change to try.

## Frozen comparison

| Empty-handed Warrior | Hub rating | Hub compute¹ | Wins / draws / losses against Bare |
| --- | ---: | ---: | ---: |
| Learned from tree (`option-imitator-20184b`) | 1012 | 95 | 4 / 17 / 1 |
| Tuned tree (`option-tuned-4c8515`) | 1150 | 207 | 20 / 1 / 1 |

Use the same Bare opponent (`bare-02f344`, **Bare (no network) · + At rest**) and the full fighter configurations from the log. These are the 22 bouts at 11 starting gaps from 3 to 5 m, each played from both sides. ¹Compute is CPU milliseconds per fighter per simulated second, measured in a 4 m mirror. [Hub results](../../hub/log.jsonl) · [Frontier](../../assets/hub/frontier.json) · [Bout and timing definitions](../../hub/play.mjs)

## 1. Find the first missed opportunity

- [ ] Pin the revision and reserve whole starts for evaluation, keeping both sides and any forks of a start together. Begin the diagnosis at 4 m. The log stores aggregate results, so reproduce individual bouts until one gap and side gives a learner draw and a tree win against the same Bare. Save both recipes and the decisive exchange from each replay.
- [ ] At the first plausible attack, record the range and motion of the fighters, whether a strike was available, which compatible Options the Mind chose, and whether the blow landed and took life. If the strike was unavailable, read the failed entry condition. Check a second exchange for the same failure. An earlier tuned-tree study found fighters stopping just outside a moving punch window. That is a hypothesis to test in the learner. [Previous approach measurements](../approaches.md)

## 2. Develop one candidate from the observed failure

| What the replay shows | First experiment |
| --- | --- |
| A useful Option is available and the learner repeatedly passes it over | Save those decision states from the learner’s own fights. Score their legal offers offline with the frozen tree from the same state. Confirm on a few paired continuations that taking the alternative can improve the exchange. Refit the existing scorer on these examples mixed with its original bouts, preserving its inputs and runtime cost per offer. Include late-fight states where the stall persists. The original imitation bouts ended by 47.025 s, while the measured learner mirror lasted 107 s. [Pilot measurements](2026-12-02-learned-chooser.md#pilot-measurements) |
| The approach repeatedly leaves the strike outside its entry window | Reproduce the miss on a moving-target drill. Record whether the fighter enters the existing window and stays upright long enough to begin the strike. Author one approach variation, inspect its motion, and get it working on some trials by hand. Then tune its timings and gains, inspect the best again, and confirm it through the skill’s usual drill and table cells. Keep the step and the punch as independent Options. [Skill recipe](../recipes/skill.md) |
| The learner chooses and starts the strike, but it misses or deals little damage | Trace the striking hand and target through contact. Reproduce the miss on the strike’s own drill before proposing a change to that skill. If the replays do not show a repeatable failure, inspect another matched pair. |

## 3. Confirm the gain in the Arena and the hub

- [ ] Make the candidate pickable through its normal Mind preset or skill variation on main. Start it from Arena setup and inspect the exchange that motivated the change. Keep the original frontier fighter available for direct comparison.
- [ ] On reserved side-swapped starts, play both the candidate and the frozen learner against Bare and the tuned tree. Report wins, draws and losses by opponent and the paired score change by start, with draws worth half a win. Show how many former Bare draws became wins or losses. Report drain endings separately. Keep the 4 m diagnostic replay identifiable alongside the held-out results.
- [ ] Submit the candidate through the hub’s ratings workflow. Compare its rating and 4 m mirror compute with the frozen learner. The desired result is more wins against Bare, competitive play against the tree, and compute near 95. Report any trade-off and the observed timing variation. Keep training and compute measurements separate, and size runs to keep sustained total laptop CPU below 50%. [Hub workflow](2026-12-02-the-hub.md#the-ratings-workflow-built)
