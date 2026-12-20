# What a step costs

What one world step (`World.step`, `src/core/world/world.ts`) takes in time and memory, and how to
read it. `tests/core-step-cost.test.mjs` holds the step's allocation under ceilings
([below](#allocation-ceilings)); time and heavy-work counts are read with the diagnostics here
when a change affects them.

## Reading a step

- **Bytes and counts are the same on any machine. Times are the machine's.** Read times on a quiet
  machine and compare rows of one run. A step is 8.33 ms of game time (120 Hz). At real time a
  60 Hz Arena page receives two steps per rendered frame on average.
- **A bout plays the same to the bit each playing**, so the least of step k's times over the
  playings is what that work takes; the rest was the machine's or the collector's. The first
  playing warms the compiler and is not read.
- **Lag behind real time** after step k is `max(0, lag + t_k - dt)` (`lagOf`, `research/lag.mjs`).
  A lag under the page's lead is never seen: a page draws its world `lead` behind the newest frame
  (`Playback`, `src/app/browser/worker/client.ts`; 0.25 s unless the address says `lead=<s>`), on a
  steady clock, and tells the stage's news as the moment drawn reaches its step. The frame meter's
  steps/s are those drawn; its panel gives those that arrived beside them.
- **A speed rewrite** moves no pose in the fingerprint (`node scripts/fingerprint.mjs --json
  <before>`, then `--compare <before>`; both with `--full` where it rewrites arithmetic, since
  the sample's short fights reach fewer states), and where it touches a mind or its saved state,
  `research/minds-apart.mjs --fork` plays the same to the bit. Its time is read paired with
  `research/step-time.mjs`: the code before and after played alternately, each warmed, against a
  noise band from the same reading taken twice on the code before (the hub plays the three for
  whoever asks, `POST /step-times`, `hub/step-times.mjs`). It is kept when its time is
  equal or better and its allocation is not worse; a slower rewrite is dropped whatever it saves
  in allocation. A change too small for the band is read by its profile's own time and allocation
  sites, and the time once over a group of them.
- **The crowd fight's sensing.** In a Node profile of the ten-body crowd fight, seed 0, 30 s cap
  (`step-time.mjs --crowd --cap 30 --runs 2 --profile`, at `62027fbd2`), the senses
  (`src/core/world/senses.ts`), foe choice (`situation/reader.ts`) and threat checks
  (`perception/threat.ts`) were each under 1.2% of the bout. Tree search took 53%, the Rapier
  solver 9%. A mean step took 62 ms, so the 30 s fight played about 7.5 times slower than real
  time. Most of the search was each Mind pricing every other foe it might switch to. With
  `CONSIDERS` at 2 (the nearest two others, `situation/reader.ts`), at `471116b12` with the change,
  the fight's searches went from 1.7 to 1.2 a step and its mean step from 47.6 to 33.4 ms (99th
  per cent 613 to 335 ms), against `CONSIDERS` set past the fight's four others.
- **Arena decision spikes.** In two headless Edge runs of `?play=arena&matchup=warrior,warrior&gap=3`,
  steps 121–3557 averaged 11–14 ms when neither fighter searched, 50–70 ms when one searched and
  98–133 ms when both searched. Those duels ran both Minds on the world worker. In the Node profile
  (`step-time.mjs --link "?matchup=warrior,warrior&gap=3" --profile`), tree search used 35% of
  sampled time, most of it evaluating the actions available at imagined positions. Rapier's
  physics step used 12%. A change to what the search computes is judged on the Mind's play
  (`npm run match`).
- **Repeated follow-up scores.** In the first 720 steps of that sword matchup, all 142 searches
  used the fallback leaf. Of its 196,702 calls, 178,287 repeated the same imagined state, kind of
  follow-up, elapsed time, damage dealt and taken, and order progress within one search.
  An in-memory Node experiment reused those scores. Across three warmed runs per version, the
  median of the mean decision-step times fell from 52.3 to 37.5 ms, and the mean across all steps
  from 13.7 to 12.1 ms (medians across runs). The saved duel state and physics snapshot matched
  after 720 steps in every run. The Arena now keeps each fallback score for the search that
  computed it, keyed by the situation, the kind of follow-up and all four numbers in the tally.
- **Empty-handed Warriors at the same 3 m gap.** Across the first 720 steps, both fighters used
  `option-tuned`. All 131 searches used the state value. Its cache answered 1,783 of 3,218
  requests for the same imagined state and time remaining. The other 1,435 requests read the
  predictor, and none called the fallback. In a Node profile of those steps, listing and modelling
  actions at imagined states accounted for about 35% of sampled time. Reading the state value
  from those inputs took about 2%. Within the action modelling, predicting damage dealt and
  taken accounted for about 18% of the total and pricing walks about 13%. In headless Edge,
  consecutive runs of empty hands, swords, swords and empty hands delivered 27, 28, 82 and
  81 steps/s respectively. Machine load varied during this comparison. The damage predictor
  now reads the situation's features once per search for each imagined state. For consecutive
  moves there, each tree resumes at its first move-dependent branch or its final value. Values
  are still added in the original tree order.
- **Both optimizations together.** Two default Warriors started 3 m apart. Over the first 720
  steps, Node worker CPU time per step fell from 34.7 to 27.2 ms with swords and from 34.7 to
  32.1 ms empty-handed. Decision steps averaged 74.3 to 44.9 ms with swords and 73.6 to 60.9 ms
  empty-handed (wall time, median of four alternating runs per build after warm-up, with the
  fingerprint running). Both fighters chose the same actions and targets and issued the same
  requests at every step of both complete fights. The verdicts and final physics snapshots
  matched at step 7,200 with swords and step 3,509 empty-handed.
  With the fingerprints finished, four alternating pairs of production builds in headless Edge
  delivered a median 44.4 to 45.6 Arena steps/s with swords and 34.6 to 47.0 empty-handed over
  the same opening. Swords ran faster in three of four pairs and empty hands in all four.
  The median 99th-percentile worker step fell from 122 to 96 ms with swords and from 216 to
  131 ms empty-handed. All 284 fingerprint case records matched.
- **Pricing moves in the empty-handed Warrior mirror after both optimizations.** A production
  Edge world-worker profile around steps 24–756 of the 3 m matchup put 50% of sampled world-step
  time in tree search and 42% in finding and pricing the available moves. Pricing candidate walks
  took 21%, predicting moves' damage took 15%, and reading the state value once its inputs were
  ready took 3%. The physics step took 12%. These shares include callees and overlap. Across the
  full 3,509-step fight in Node, the corresponding shares of the bout profile were 39%, 31%,
  13%, 11%, 3%, and 12%. A separate count found that 14,754 of 89,556 walk prices repeated the
  same gait, destination, facing, tolerance and route in the same situation. Of 119,993 damage
  predictions, 29,708 repeated all six move features in the same situation.
- **Caching a walk price or calculating it faster.** A Node experiment compared four ways to
  price each of those 89,556 walks, rotating their order after a 720-step warm-up. Total time
  inside walk pricing was 2.69 s for the existing calculation, 2.60 s with an exact cache by
  situation, gait and spot, 1.50 s with a faster walk-arrival predictor, and 1.39 s with both.
  Each gait's arrival predictor reads four inputs across 200 trees for duration and 200 for speed.
  The experiment precomputed which leaves each input interval admits. A prediction located
  the four inputs among the thresholds once and intersected their masks to select each tree's
  leaf, summing the original values in order. Across three gaits the tables took 750 KiB of
  typed-array storage and 34 ms to prepare. All four methods returned identical terms on every
  call. The fight's choices and final physics matched the recorded bout.
  Timing each version alone for 720 steps gave rankings that varied by run. Interleaving the
  same 24-step stretches of four fights gave median whole-step times of 6.51, 6.49, 6.34 and
  6.42 ms respectively over three warmed 720-step trials. The faster calculation beat the
  existing one in all three. Adding the cache to it won two trials and lost one. These are
  simulation timings in Node.
  The Arena now uses the interval calculation for walk arrivals. Each gait's two frozen models
  share their tables across fighters in the same worker. Ordinary traversal handles trees
  too large for a leaf mask, shared subtrees and models with too many distinct thresholds.
  On the full empty-handed mirror, all 75,496 pairs of arrival times and speeds matched
  ordinary traversal exactly. Evaluating both on the same inputs in alternating order took
  4.65 s with intervals and 9.25 s with traversal, including initial preparation.
- **Two mind workers in an Arena duel.** In a headless Edge comparison of the same 3 m
  empty-handed matchup, the original build delivered 60.7 steps/s, the interval predictor
  67.4, and the interval predictor with a trial worker per fighter 83.2. These are medians
  over six fresh page loads per build, the first 720 steps of each, once in every build order.
  Mean world-step times were 13.9, 12.2 and 9.4 ms respectively. The corresponding 99th
  percentiles were 91, 81 and 45 ms. The two-worker trial beat the updated single-worker
  duel in five of six rounds. Median navigation to the first step was 4.78 s on the updated
  Arena and 5.46 s in the trial, which started two workers for each bout. All builds sent
  identical pose bytes at each 120-step checkpoint.
- **Keeping the Arena mind workers for Replay.** In headless Edge, two empty-handed Warriors
  at a 3 m gap delivered a median 112.7 steps/s over their first 720 steps with a worker per
  fighter, compared with 106.4 on the previous build. Every pose frame matched byte for byte.
  Each build ran in three fresh browser sessions with 1.8 s at fighter selection before Fight
  and two Replays per session. From click to first physics frame, Fight took 1.735 s with the
  warmed workers and 1.722 s previously. Replay took 0.896 s and 0.872 s respectively.
- **Reusing boosted-tree predictions.** In the first 720 steps of two empty-handed Warriors
  starting 3 m apart, each fighter ran on its own Node worker. A count kept the last 512 distinct
  insertions per model per worker. For the damage dealt and taken models, 25.2% of 44,488 calls
  repeated their input vector and 44.6% repeated the interval of every feature the trees split on.
  Two inputs in the same intervals reach the same leaves. By that interval measure, fall risk
  repeated 39.5% of 14,638 calls, the search-order prior 67.0% of 3,498, fitted follow-up value 4.1%
  of 8,532 and foe movement none of 1,310. The sword mirror made no boosted-tree calls in its
  first 720 steps.
  A temporary 512-slot cache per reader compared the full interval key on lookup. Across 3,600
  empty-handed steps, timing both readers on every call in alternating order gave 1,837 to
  1,414 ms for damage, 422 to 385 ms for fall risk and 126 to 94 ms for the search-order prior.
  These are totals inside the readers summed across the two workers. Every cached result
  matched ordinary evaluation exactly. With all three caches enabled, four paired Node runs
  timed simulation steps 241–1,440, reversing run order each pair after a warm-up pair.
  Median elapsed time was 6.19 s ordinarily and 6.07 s with caching. The cache took 2–7%
  less time in three pairs and 22% more in the fourth. Every final physics snapshot matched.
- **Sharing thresholds across the damage trees.** The standing Warrior's damage-dealt and
  damage-taken models split on six move features. Across their 600 trees, 2,740 nodes use
  just 94 distinct move-feature thresholds. Each candidate move locates its interval once
  per feature. Both models then read the resulting branch choices. The lying models share
  43 thresholds across three move features. State features are classified once per situation.
  In 3,600 steps of an empty-handed Warrior mirror at 3 m, all 98,058 pairs of raw damage
  predictions matched the previous reader exactly, including 4,041 pairs from the lying models.
  Replaying those inputs took a median 1.007 s with shared intervals and 1.340 s with the
  previous reader across four warmed runs each. Both fighters chose the same Options at the
  same times in all 1,677 decisions in that bout and all 697 decisions in the sword mirror.
  With one Node worker per fighter and real-time pacing off, empty-handed steps 241–3,600
  took 13.16 s before and 12.73 s after (medians of two pairs run in opposite orders).
  In headless Edge, median throughput over the first 720 steps went from 110.0 to 109.4
  steps/s empty-handed and from 115.4 to 116.1 with swords, across four paired runs per
  loadout with balanced run order. The empty-handed simulation averaged 6.75 ms per step
  on both builds. Every pose frame matched for both loadouts.
- **Arena fighter replies.** Two empty-handed Warriors at a 4 m gap and seed 0 played to the
  same verdict at 20.233 s in production Chrome. With both inspectors closed, the two mind workers
  sent 201.7 MB of reply text per bout before separating command readiness and display updates,
  and 2.6 MB afterward. Across two runs per build in reversed order, steps after the first second
  averaged 5.53 ms before and 3.66 ms after. Throughput rose from 117.0 to 119.3 steps/s.
  Spinning 0.25 ms before sleeping gave 119.5 steps/s. The browser world sleeps immediately.
  With one inspector open from 2 s, reply traffic fell from 234.6 MB to 19.4 MB. For the first
  64 detailed engagements read by that inspector, writing repeated objects once reduced the
  median from 48,901 to 17,518 characters for the same data. All 1,069 decisions through the
  verdict and all 2,427 pre-verdict pose frames matched.
- **The Arena meter's per-step time covers the simulation.** Packing the pose, reading HUD and
  sound updates, and posting the message happen after that timer. Together they averaged
  0.6–0.9 ms per step in those Edge runs. Both bouts averaged 33–44 steps/s over the first
  3557 steps. A third run with the render loop stopped early reached 42 steps/s.
- **Arena dips inside a fight.** In a 1920×1080 headless Chrome window with both inspectors
  closed, two empty-handed Warriors at seed 0 and a 4 m gap opened at 47 steps/s on the HUD.
  A mid-fight reading of 68 covered 518 ms. The world spent 397 ms stepping, including 272 ms
  asleep waiting for fighter replies. In a separate trace the first move selection took
  171–184 ms per fighter. During steps 730–789 of a second trace, body control took
  239 ms on the left and 210 ms on the right, including 162 and 141 ms turning the current
  intent into skill commands. Selecting moves took 137 ms on each side. The two fighters run
  concurrently. These are elapsed times in their workers.
- **Pacing the world worker.** The worker times its next wake from the step's deadline and counts
  time spent simulating and sending the frame toward the next step. It yields after 33 ms of
  work and bounds catch-up when it resumes. Across four alternating pairs of the 4 m bout above,
  after the first simulated second the median of the whole-bout rates went from 96.8 to
  103.9 steps/s. Three pairs improved and one fell from 82.8 to 63.1. The pose-stream
  checksums matched in every pair. Running both schedulers on six recorded step-cost traces with a 4 ms
  minimum timer delay, gained 2.8–7.8 steps/s on those traces.
- **Fixed-step Arena throughput.** The worker keeps up to one second of active play due after a
  hitch. An overdue pass posts its continuation so input gets a turn without waiting for a nested
  timer. Pausing discards outstanding time. A fighter alone on its thread starts deciding as soon
  as it publishes its motor command and report, saving a separate dispatch message per fighter per step.
  On screen, the damage diagram crosses the worker boundary only when it changes. The same 4 m
  Warrior fight sent 74 diagrams across both sides, down from 4,880, with the same damage readings.
- **Batches and frames in shared memory.** In the browser the world puts each batch for a fighter's
  worker in a shared box and counts it; the fighter's worker sleeps on the count rather than
  waiting for a message. The world writes each frame into the page's ring rather than posting a
  new array. In headless Edge on the laptop, in a 1280 × 720 window, the Arena's default fight at
  4 m ended by wounds at 33.6 s in every run, cross-origin isolated or not. Across two alternating
  pairs on the same opening, the worker's mean step over the page's measured window went from
  11.02 to 10.79 ms and from 11.55 to 11.01 ms. Its 95th percentile went from 36.5 to 30.1 ms and
  from 35.6 to 30.2 ms. Steps/s went from 86.5 to 88.6 and from 82.6 to 86.8. The world ran slower
  than real time throughout, so these are steps the machine took, not steps drawn at real time.
- **Cost of the fighter calculations.** In three alternating Node comparisons, 2,500 inferences
  with the Warrior's moving punch network took a median 4.54 s with the frozen JavaScript rows
  and 0.64 s with dense double-precision rows. Replaying the inputs from the opening of the 4 m
  empty-handed fight, 30,668 damage predictions took 389 ms before and 291 ms after reusing moves
  in the same threshold intervals. For 20,373 fall predictions, reusing the fixed state and move
  intervals reduced 129 ms to 80 ms. A separate five-run comparison on the same damage inputs
  reduced the median from 473 to 382 ms by encoding leaves directly in child references and
  updating only the threshold tests crossed since the last prediction. Each comparison checked
  every output for exact equality.
- **Rendering while the duel runs.** The Arena draws at its full CSS canvas dimensions with no
  frame-rate cap by default. With `drawing=adaptive` in the Arena URL, it starts at up to
  1920 × 1080 and checks completed steps and time spent in the world worker every half second.
  If delivery falls below 97% of target or steps consume more than 90%
  of their time budget, the next drawing level reduces both the 3D resolution and render rate.
  The torch depth texture follows the canvas dimensions. The 3D canvas scales down to half its
  width and height. If 18 FPS still leaves the simulation behind, the last level draws at 15 FPS,
  reduces the shadow map from 1024 to 512 px and disables bloom and multisampling. The colour
  grade and FXAA stay active. Six seconds at real time with spare
  worker capacity restore a level. Pausing or ending the bout restores full detail. Add
  `measure=1` to an Arena URL to see completed steps/s over the first 600 active frame samples.
- **Hidden tactical geometry.** In a 4 m empty-handed Warrior fight, rebuilding the changing
  hand and foot collision meshes consumed 858 ms of 6080 ms of sampled active main-thread time
  while World view was showing the character art. The page now skips hidden shapes and rebuilds
  them from the current pose before drawing them again in Tactical view.
- **Browser throughput with two empty-handed Warriors.** On an i7-13700H with Intel Iris Xe, a
  1920 × 1080 headless Chrome window and seed 0, count completed world steps from step 600 to
  the verdict. The 3 m fight (65.84 s simulated) ran at 120.8 steps/s, with a low of 118.9 over
  600 consecutive steps. In a consecutive before/after run the default 4 m fight (20.23 s)
  went from 61.9 to 112.8 steps/s. The slowest 600 steps went from 55.5 to 107.1. Replaying
  the same opening gave 107.6. In a later Chrome run, the 4 m and 5 m fights averaged 120.1 and
  120.0, with a low of 119.6 over 600 steps in both. Repeating Fight and Replay in Chrome gave
  120.1 and 120.0 at 4 m, and 120.0 and 119.9 at 5 m. Fresh Firefox fights at those distances
  averaged 119.7 and 119.9, with 600-step lows of 111.4 and 116.0. Earlier Firefox measurements
  at the same distances were 110.6 and 100.3. In one Firefox session, Fight and two Replays of the
  same 4 m opening gave 118.0, 118.8 and 120.0 steps/s. Machine load and the opening affect the
  result. Rates above 120 include real steps taken to catch up after a hitch.
- **Holding full drawing quality.** On the same Iris Xe in headless Chrome, two empty-handed
  Warriors at seed 0 played with adaptive drawing and with the starting graphics settings held
  throughout the fight (1898 × 982 canvas, full shadows and post-processing, uncapped FPS).
  From step 629 to the 4 m verdict, two runs per setting in opposite order gave 109.5 and 112.9
  steps/s at 15.0 and 15.2 rendered FPS with adaptive drawing, and 111.8 and 109.0 steps/s at
  16.8 and 16.5 FPS at full quality. At 3 m, over the final 7272 steps, adaptive drawing gave
  119.8 steps/s at 18.6 FPS and full quality gave 119.0 at 17.5 FPS. Their slowest 600-step
  windows ran at 102.5 and 100.6 steps/s respectively. Each opening ended on the same step with
  the same winner at either setting.
- **Where the full-resolution 4 m fight waits.** In Chrome on the same machine, with both
  inspectors closed, seed 0 and empty hands, a timed run around steps 610–2336 took 10.91 ms
  of wall time per step. The world spent 6.27 ms per step waiting for motor commands and
  0.013 ms waiting for completed reports. In a separate worker profile around steps 623–2329,
  waiting took 60% of the world's non-idle samples, the Rapier step 19.5% and pose packing
  1.8%. On the two fighter workers, producing a motor command took 43–44% of non-idle samples.
  The whole-body solve took 8–12% and updating body dynamics 7–8%. Tree search took 34–39%,
  including 20–24% modelling candidate moves at imagined states. These are inclusive shares
  within each worker. The two fighters run concurrently, and a decision after one motor reply
  can delay the next. Two fresh runs with worker profiling and wait timing off averaged 119.99
  and 119.97 steps/s over about steps 600–2330, drawing at 28.6 and 23.9 FPS at 1898 × 982.
  Their slowest 600-step windows delivered 119.6 and 116.2 steps/s. Every run ended at step 2428.
- **Work repeated in that opening.** Counting steps 601–2330 of the same fight in Node gave
  8,919 motor row solves. Of 30.49 million inner coefficient checks while assembling the
  normal matrix, 9.73 million read zero. A sparse row traversal could avoid those checks while
  keeping accumulation order. Across both fighters, only 3,046 of the 66,518 damage and fall
  evaluations that reached the tree sums revisited the same feature intervals when counted
  between successive tree searches. Of 37,126 ordinary boosted-model evaluations, 7,142
  repeated a model and its intervals over those same spans. The fitted leaf missed its
  state-and-time cache 4,057 times. None revisited a cached
  state with a different time remaining. These counts measure work available to remove. The
  net time saved depends on what it costs to find the same inputs or skip the zero entries.
- **Sparse motor rows and shared horizon tests.** With the refitted Warrior models from
  `8e33aa7b6`, the 4 m empty-handed mirror at seed 0 ends at step 4030. The motor solver
  collects a row's nonzero unknown coefficients while subtracting its known terms, then
  accumulates their products in the original column order. The state value evaluates each
  distinct feature/threshold comparison once for an input vector and shares its result across
  the damage-dealt and damage-taken forests for the requested time horizons. Alternating the
  old and new functions on the same inputs checked every acceleration in 20,580 solves and
  every prediction in 9,330 state-value reads. After the first 600 steps, three paired Node
  runs reduced time in the motor row solves by 30–32% and in the fitted horizon reads by
  36–37% (rounded). Two copies of the baseline timed the same way differed by at most 1%.
  Median allocation over five empty-handed `option-tuned` fixture runs was 641.7 KiB per
  fighter per step before and 640.0 after. Both fighters' action and target reports, the pose
  trace and the final physics snapshot also matched across complete bouts.
  With a separate worker per fighter in Node, alternating the same 120-step blocks between
  builds reduced elapsed time per step from 3.44 to 3.28 ms, and from 4.52 to 4.31 ms with
  the starting order reversed. In production Chrome with drawing stopped, each timed tab in
  the foreground, the same block comparisons went from 2.36 to 2.32 ms and 2.30 to 2.26 ms.
  In three full-resolution Chrome pairs at 1898 × 982, from step
  600 to the verdict, the before/after rates were 119.3/122.4, 114.8/114.1 and 120.0/111.1
  steps/s. The slowest 600-step windows after the change ran at 108.1, 87.9 and 76.6 steps/s.
  Full-fight timing did not show a consistent gain under rendering load.
- **What delays the next motor command after the sparse-row and horizon changes.** In full-resolution
  Chrome on the same Iris Xe, empty-handed Warriors at 4 m and seed 0 delivered 84.5 steps/s in
  one 600-step stretch (steps 1084–1684). The world spent 6.67 ms per step asleep awaiting motor
  commands and under 0.01 ms awaiting completed reports. In a separate 100.2 steps/s stretch
  (steps 600–1200), timing the last fighter to answer each step gave 2.48 ms from dispatch
  while its previous decision was still running, 0.29 ms from availability to receipt and
  2.96 ms from receipt to motor reply. The world spent 5.59 ms per step asleep on those commands.
  A CPU profile over steps 604–3903 put 41–42% of each fighter's non-idle samples in producing
  its motor reply (including 8–9% updating body dynamics), and 38–39% in tree search (including
  26–27% modelling candidate moves, 13% in the damage/fall tree reader and 9–10% pricing
  walks). These shares include callees and overlap. On the world worker, sleeping in the reply
  wait accounted for 52%, the Rapier step 23% and pose packing 2.3% of non-idle samples.
- **Damage and fall trees in the 4 m empty-handed Warrior mirror.** Over steps 601–3900,
  the previous traversal visited 148.35 million splits. Of those visits, 63.69 million
  repeated a situation test whose result still held. The readers now combine the situation's
  feature intervals into one mask of possible leaves per tree. Each candidate move narrows
  those masks to one leaf per tree and sums the leaves in training order. The three tables
  exercised by this fight occupy 4.16 MiB in total. Forests that exceed the table limits
  or share subtrees use the previous traversal.
  Replaying the fight's inputs in Node matched all 138,657 pairs of damage predictions
  and 90,060 fall predictions exactly. From step 601 to the verdict at step 4030, median
  damage evaluation time fell from 1,028 to 493 ms and fall evaluation from 150 to 106 ms
  in three runs with alternating 512-call blocks. Both fighters' action and target reports,
  the pose trace and the final physics snapshot matched. With drawing paused in production
  Chrome, alternating the same 120-step blocks between builds took 11.99 versus 11.71 ms
  per step and 5.10 versus 4.86 ms with the starting order reversed. These two comparisons
  shared the machine with the fingerprint suite.
  After validation finished, full-resolution Chrome (1898 × 982, uncapped rendering) delivered
  120.9 to 118.1 and 120.0 to 120.0 steps/s from step 600 to the verdict in two before/after
  pairs with reversed run order. The slowest consecutive 600 steps improved from 104.5 to
  108.2 and from 118.1 to 118.5 steps/s. While validation was active, the corresponding
  whole-fight intervals measured 117.5 to 118.5 and 62.7 to 66.5 steps/s.
- **What holds up a step with the damage and fall masks.** In full-resolution Chrome with
  the same seed and matchup, the slowest 600 consecutive steps after step 600 ran at 115.1
  steps/s in one bout and 80.1 in another. The world spent 4.76 and 7.01 ms per step asleep
  on motor commands respectively, with no measured sleep on completed reports. In the slower
  window (603–1203), the last fighter to reply averaged 3.16 ms still finishing its previous
  batch after dispatch, 0.30 ms from availability to receipt and 3.78 ms from receipt to
  motor readiness. That window averaged 12.48 ms of elapsed time per step.
  In a separate Chrome CPU profile over steps 604–3907, producing the motor reply took
  about 46% of each fighter's active samples, including 9–10% for body dynamics and 9–10%
  for the whole-body solve. Sharing the ground reaction between bearing contacts took about
  5%, included in the solve. Tree search took 33–34%, including 21–22% modelling candidate
  moves. Pricing walks took about 9% and the damage and fall reader took 8–9%. These
  inclusive shares overlap. On the world worker, sleeping on replies accounted for 44%
  of samples outside idle and unattributed time, the Rapier step 24% and pose packing 2.6%.
  Across both fighters from step 601 to the verdict in Node, 6,860 whole-body solves asked
  for 16,206 ground-reaction solutions. In 9,346 calls the patch geometry, load shares,
  centre, lever and friction exactly matched the previous call within that solve. The
  requested force or moment differed in every one of those calls. Of 101,845 linear
  systems the contact solver eliminated, 41,657 had a coefficient matrix identical to
  one already eliminated in that whole-body solve. The comparison excluded the right-hand
  side and checked the coefficients byte for byte.
  The scene render accounted for 85% of the main thread's active samples. Switching the
  draw on and off in opposite orders across two more bouts gave 8.57 ms per world step
  with drawing and 9.07 without over nine matched 320-step intervals. Drawing increased
  step time in four of those intervals.
- **Reusing ground-contact factorizations.** During a whole-body motor update the patches,
  load shares and ordered constraint rows determine the matrix. Each new contact problem
  prepares those coefficients once. Each active constraint count retains its most recent
  ordered set and pivoted LU factor. A new force and moment supply the right-hand side.
  In the 4 m empty-handed Warrior mirror, steps 601–4030 reused 39,618 of 101,845 factors
  across 16,206 ground-contact requests. Across the entire fight, all 18,881 requests
  produced bit-identical contact forces, moments and residuals. Both fighters' choices,
  their pose trace and the final physics snapshot matched.
  Replaying the post-warmup requests in alternating blocks of 80 motor updates took a
  median 403 ms before and 362 ms after across six runs. Forcing a fresh factorization
  in the updated solver on those same requests took 420 ms. Benchmark processes shared
  a Windows job with a 40% hard CPU limit.
  In two before/after pairs at full resolution in Chrome (1898 × 982, uncapped rendering),
  step 600 to the verdict averaged 120.0 to 120.0 and 121.2 to 121.4 steps/s with the
  build order reversed. The slowest 600 steps went from 117.2 to 118.7 and from 110.7
  to 107.5 steps/s.
- **Inside a motor reply after factor reuse.** In Chrome, both fighter workers were sampled
  at a requested 250 µs interval during steps 605–3903 of the seed-0, 4 m empty-handed Warrior
  mirror. Scene drawing was suspended after startup. Of 10,167 samples inside `answer`
  (`src/minds/execution.ts`), 25.9% ran the selected skills, 25.0% updated body dynamics,
  19.3% solved the whole body, 12.3% read the body and its feedback, and 10.1% computed the
  balance command. Other motor application took 4.6%, reading or writing the mirror outside
  dynamics took 1.8%, and the remaining 1.1% fell elsewhere. These groups count each sample
  once. Within those totals, combining the carried segments' mass, centre and inertia took
  6.7% of reply samples, the punch reach solve 4.4%, and neural inference 2.1%. The fight
  ended at step 4030. The profiling build kept function names. Its process tree had a 10%
  CPU cap and the highest six-second mean for the laptop during capture was 26%.
  The dynamics update reads each segment's mass once, then accumulates each joint's carried
  mass, weighted centre and inertia in local numbers before writing its output. It preserves
  the order of additions. On identical inputs in Node, alternating which version
  ran first every 64 updates, total dynamics time after step 600 went from 315 to 242 ms
  and from 322 to 247 ms with reversed starting order. All 8,060 updates in each bout
  matched bit for bit on joint and root mass matrices, gravity and bias vectors, root centre
  and root coupling. These timings cover the dynamics update alone.
  In full-resolution Chrome (1898 × 982, uncapped drawing), timing the two fighter workers
  over steps 601–4030 gave 2,124 to 1,503 ms in dynamics across both workers and 10,050 to
  10,170 ms for their complete motor replies. With the run order reversed, dynamics took
  1,340 to 885 ms and the replies took 6,719 to 6,087 ms. Over the same interval the Arena
  averaged 120.0 to 121.8 and 120.0 to 120.2 steps/s. The slowest 600-step windows ran at
  113.4 to 110.7 and 118.4 to 118.4 steps/s. Each pair used the same CPU cap for both
  versions (28% in the first pair, 14% in the second). All four bouts ended on step 4030.
- **The same matchup at a 60 Hz world rate.** With the Arena recipe and its one-step command
  delay, Node ran physics and both fighters in one thread, with drawing absent. After a short
  warm-up at each rate, seeds 0, 1 and 2 were played at both rates, reversing order for seed 1.
  Between simulated seconds 2 and 20, mean process CPU time per simulated second was 454 ms
  at 120 Hz and 339 ms at 60 Hz (25% lower). At 120 Hz the victors were left, right and
  right at 33.58, 21.66 and 25.31 s, all by combat damage. At 60 Hz the victors were
  left by life drain at 89.85 s, right by combat damage at 36.03 s and left by life drain
  at 88.78 s. Both bodies stayed up throughout all three 120 Hz bouts. At 60 Hz the total
  transitions into the down state across both fighters were one, zero and five by seed.
  The world's one-step command delay spans 8.33 ms at 120 Hz and 16.67 ms at 60 Hz.
- **Scene drawing and simulation headroom.** In two Chrome bouts with the scene draw switched
  on and off every 360 steps in opposite orders, both kept the regular page loop. Over the same
  nine 320-step intervals away from the switches, mean world-step time was 6.12 ms with drawing
  and 3.60 ms with the draw skipped. Motor waits averaged 3.40 and 1.88 ms respectively.
  In another full-resolution fight, WebGL timer queries sampled one pass per frame. The GPU
  averaged 12.28 ms for the scene, 3.62 ms for the main opaque geometry, 2.77 ms for camera
  post-processing, 2.61 ms for the sides' highlight target including its blur, 1.13 ms for
  the sun shadow map and 0.44 ms for the depth target. Each reading had at least 149 samples.

```powershell
node research/step-garbage.mjs --bodies 1,2,4,8,16,32,48   # time and allocation as bodies are added
node research/step-garbage.mjs --sites                     # where a bout's steps allocate
node research/step-time.mjs --profile                      # one bout's steps: the solver and the rest
node research/step-time.mjs --crowd --runs 4 --minds 4     # the crowd fight, its minds on worker threads
node research/call-count.mjs --crowd --cap 30              # the step's heavy work, counted
node research/reach-bed.mjs                                # a bout's reach solves, solved again
node research/crypt-plan.mjs --seeds 1,2,3,4 --profile     # a crypt run's planning in its step
node research/crypt-step.mjs --seeds 10,25 --seconds 60 --runs 3 --minds 4
node research/rest-probe.mjs --bodies 4                    # limp bodies put to sleep
node research/mind-make.mjs                                # making a Crypt mind
node research/mind-split.mjs --threads 1,3,4,5 --cap 60    # what splitting the minds off could give
node research/minds-apart.mjs --entrants --threads 1,2 --fork 10   # minds on worker threads and forks, the same to the bit
```

## Allocation ceilings

`CEILING` in `tests/core-step-cost.test.mjs`, KiB a body a step by fixture (`standing`,
`fall`, `mind`; each test's comment says what its fixture plays), each reading in a process of its
own. A ceiling is the highest of five readings plus a quarter, rounded up; the `mind` fixture
uses the base Option Mind on two Warriors holding swords. The heap profiler samples every
16 KiB in that bout and every 2 KiB in the smaller fixtures. A change that goes over a ceiling
takes its allocation out of the step or, where the allocation is the feature's, raises the
ceiling by this rule and says why in its commit;
an allocation that falls well below its ceiling lowers it. A lower allocation alone does not
establish faster execution: time is read apart from it.

```powershell
node tests/harness/step-allocation.mjs standing
node tests/harness/step-allocation.mjs down                # diagnostic for the ground reader
node tests/harness/step-allocation.mjs fall
node tests/harness/step-allocation.mjs mind option-standard man sword
node --test tests/core-step-cost.test.mjs                  # every ceiling
```
