# What a step costs

What one world step (`World.step`, `src/core/world/world.ts`) takes in time and memory, and how to
read it. Time, heavy-work counts and [allocation](#allocation) are read with the diagnostics here when
a change affects them; nothing holds them to a ceiling.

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
- **The page's own costs.** Every screen draws by one setting, Quality (`render/graphics.ts`), which the browser keeps:
  High, the default, draws at most 1920 × 1080, and less while frames take over 1/30 s; Reduced starts at 1280 × 720, with coarser
  shadows; Full draws all the screen's pixels. No screen has its own. On the laptop's Intel graphics at 3456 × 1890, a fight in
  the Robbed Crypt drew 10 frames a second in Full and 30 in High, and its steps/s were the same.
  The Arena's `measure=1` shows completed steps/s. The meter's time a step is the simulation's: packing the pose
  and posting the frame come after it.
- **A cache or a faster kernel is judged by the whole step**: one can halve its own function's time and
  move the step by less than its noise.

```powershell
node research/step-garbage.mjs --bodies 1,2,4,8,16,32,48   # time and allocation as bodies are added
node research/step-garbage.mjs --sites                     # where a bout's steps allocate
node research/step-time.mjs --profile                      # one bout's steps: the solver and the rest
node research/step-time.mjs --crowd --runs 4 --minds 4     # the crowd fight, its minds on worker threads
node research/call-count.mjs --crowd --cap 30              # the step's heavy work, counted
node research/offline-cost.mjs --cores 555                 # where a fight's and a drill's time goes, as the hub plays them
node research/reach-bed.mjs                                # a bout's reach solves, solved again
node research/crypt-plan.mjs --seeds 1,2,3,4 --profile     # a crypt run's planning in its step
node research/crypt-step.mjs --seeds 10,25 --seconds 60 --runs 3 --minds 4
node research/rest-probe.mjs --bodies 4                    # limp bodies put to sleep
node research/mind-make.mjs                                # making a Crypt mind
node research/mind-split.mjs --threads 1,3,4,5 --cap 60    # what splitting the minds off could give
node research/minds-apart.mjs --entrants --threads 1,2 --fork 10   # minds on worker threads and forks, the same to the bit
```

## Allocation

KiB a body a step by fixture, each reading in a process of its own: `standing`, a body with a club asked to
stand; `down`, a Warrior lying on his back; `fall`, a Skeleton as its rise takes over from a fall; and `mind`, a bout of two Warriors under the Mind named.
The heap profiler samples every 16 KiB in the bout and every 2 KiB in the smaller fixtures. A lower
allocation alone does not establish faster execution: time is read apart from it.

```powershell
node tests/harness/step-allocation.mjs standing
node tests/harness/step-allocation.mjs down                # diagnostic for the ground reader
node tests/harness/step-allocation.mjs fall
node tests/harness/step-allocation.mjs mind option-standard man sword
```
