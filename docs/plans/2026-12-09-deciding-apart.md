# Deciding apart from moving

**PAUSED 2026-12-25. Not work in hand: nothing here is started without the owner's word.** One against one the game held 119.9 steps/s
without it and 120.0 with it (the first 11 s, one reading each), so no need is shown; the crypt and a crowd are not read. The owner: "if
that works then it's a good option to have, but I wasn't aware that one thread per fighter is a bottleneck with think ahead." On main: the
two halves of an Option Mind, and a delay that is 0 unless set, which nothing uses. Off main and unproved: the threads, `405d821a4` in
`.tmp/apart/threads`. The delay's cost is not known: .025 s rated 1321, .0167 s 1159, none 1330. If the delay is to go, `e0745420c`,
`a0b01f974`, `2cbeee8b6` and `ba2e513d4` come out in that order without a conflict (tried on paper, no check run).

**Planned 2026-12-09. Built: the two halves of step 1 and step 2's delay, 0 unless set; no fight is decided apart yet.** The owner asked “how can we really get to a steady state 120 steps/s”. On
how: “the implementation must be done in a simple and general way, without any ad-hoc hard-coded
hacks. for example, it shouldn't only work in the Arena, and it should be configurable”; “not all
minds will have slow thinking, we already have fast-thinking minds (i.e. that don't do any tree
search), and splitting those would not buy anything”; and “i want communication between threads
to be efficient”, with “low/zero steady state allocations and shared memory”.

## Why the world still waits

Each fighter's mind has its own worker, but that worker does two jobs in turn. Every step it
carries out the current decision (`CommandingMind.carry`: the skills' command, then the motor
solve). Some steps it also decides (`CommandingMind.decide`; for an Option Mind, a chooser pricing
its Options). The world goes on as soon as a fighter answers its motor command. Before the
fighter can answer the next step, though, it must finish its decision
([thread.ts](../../src/app/apart/thread.ts), `if (deciding.includes(seat)) decide(seat)`). So a
long decision holds the world for nearly its whole length.

[step-cost.md](../reference/step-cost.md) has the readings: tree search is 33–39% of a fighter's
worker time and the motor reply 41–46%. In slow stretches the world sleeps 4.8–7.0 ms a step
waiting for motor commands. The first decision of a fight took 171–184 ms. In Node the tuned
tree's decision has a median of 5–8 ms and a 99th percentile of 14–33 ms, at about 12 decisions
per fighter per simulated second
(`504f49216`, on a 4 m start).
The page's quarter-second lead now hides short stalls. It cannot hide a long decision, or
decisions that together cost more than real time.

## The idea

A decision made at step t from the state at t takes effect at step t + k, never earlier or later.
How many steps k is part of the Mind, set in its config like its other timings. Where the decision
runs is not part of the Mind. In one thread it runs at t and is held until t + k. Apart, it runs on
another worker while the body goes on, and the world waits at t + k only if it is not back. A
fight then plays out the same on every machine, in Node and the browser, live and in a replay. The
rule the minds' threads already keep holds here too: which thread runs something changes nothing
of a bout.

Decisions form a stream, not one at a time. The tuned presets decide 20–60 times a second
(`rate`) and search afresh every 0.1–0.2 s or on a cue (`rethink`). Most decisions are cheap and
keep the Options running. Each one takes effect k steps after it was made, in order, the way the
command layers already hold each decision for the world's command delay (`CommandLayers.decided`,
`take`). A Mind with a delay is a Mind whose decisions wait k steps longer in that queue. Allowing
only one decision in flight would instead cap a Mind at one decision every k steps.

The seam already exists for every commanding Mind (`CommandingMind`). `decide` makes a decision;
`carry` turns the decision now due into a body command each step. Deciding apart moves `decide`
and leaves `carry`, the skills and the motor where they are. A long search then holds only the
decisions after it, and those catch up during the k steps of slack.

A Mind with k = 0 decides as it does today, in line, with no second thread. Every Mind keeps k = 0
until its config says otherwise. Fast minds (the learned choosers, By rank, Bare, scripts) gain
nothing from a second thread and keep 0. Which presets are slow enough to set it is measured,
not assumed: By tree for certain, By worth to be checked.

## 1. Split what a decision owns from what the body owns

- [x] What a decision reads and what it writes. An Option Mind's state is in two halves
  ([option-mind.ts](../../src/minds/option/option-mind.ts), `OptionMindState`): its body's (the command layers', the skills',
  the pace, the intent last decided) and its `decision`'s (the situation reader's, the record, the chooser's, the Options',
  what it said, the count of actions it asked). A decision reads its body's half and writes nothing of it; nothing that carries
  a decision out writes the decision's. Read by comparing both halves about every decision of fights with falls, on the Warrior,
  the skeleton, the rat and the reptile. What crossed, and how each went: the skills resuming when the body is back is the body's
  side's (`CommandingMind.regained`); the decision numbers its own actions (`Sight.instance`); a question of the room by a fallen
  body reads what the navigator keeps and writes nothing (`lyingNow`); an aim's memory is the skills', and a decision's question
  keeps nothing (`keepingNothing`).
- [x] A scripted Mind's driver has one state, whole: its decisions are quick and take no delay.
- [ ] When to decide (`Pace.since`: on a beat, on new orders, when an action ends, or when the
  chooser's time to decide afresh comes) is checked every step and is cheap, so it stays on the
  body side, where its state is. It is still asked inside `decide`, and reads one thing the decision owns, the chooser's next
  time to search (`Chooser.next`). With a delay it reads that as the last decision to take effect left it.
  That way neither side waits on the other. Moves with step 2.

## 2. The delay, in one thread, pickable in the game

- [x] The delay is an Option Mind's setting (`delay`, "Acts on a decision after" in the Mind editor), in seconds, rounded to steps, 0
  unless set. It adds to the command's own delay in the queue that was already there (`CommandLayers`), so everything that
  predicts from `Body.delay` allows for it, and an undelivered decision is dropped where the queue's always were. Orders given
  by a person are read when a decision is made, so they too act that much later.
- [x] When a chooser next decides unasked travels with its decision (`Decided.next`) and is asked for once, so the body's side
  needs nothing of the chooser's memory.
- [x] A save holds the decisions not yet in effect: four fights at delays of .05, .1 and .2 s, saved and loaded into fresh Minds
  every 37 to 53 steps, each save with decisions waiting, end on straight play's save. Apart, a save waits until the decisions
  up to its step are back.
- [x] At 0 the sample fingerprint moves no pose and no row of the inventory differs.
- [ ] Read what a delay costs in strength, through the hub's `ratings` task: the Tuned Warrior at .05, .1 and .2 s against the
  frontier, beside the same fighter at 0 on the same opponents. The delay a preset gets is the longest that costs little; the
  owner can pick any of them in the Arena.

## 3. Decisions on their own workers

- [ ] Each fighter with a delay above 0 gets a copy of its Mind on a deciding worker, built from
  the same recipe and data. The copy holds the decision's part of the state for the whole fight,
  so that part never crosses during play. At each decision the body side sends what the decision
  reads of the body at that step: the body's numbers and the body's part of the state. The copy
  makes the decision and sends it back. At t + k the body side takes it, waiting only if it has
  not arrived. A fighter with delay 0 has no copy and no deciding worker.
- [ ] A fighter keeps the same deciding worker throughout the fight, dealt out like the motor
  seats (`mindThreads`), so each worker loads only the minds it serves. Count the workers from
  the machine, as the motor seats are counted now (processors less the page's and the world's,
  at most 4). Pages run deciding apart only where they are cross-origin isolated. Otherwise, and
  in Node, decisions run in one thread with the same result. The hub and evaluations keep
  running fights side by side in Node lanes, where a second thread per fighter would buy no
  throughput.
- [ ] Prove deciding apart changes nothing: the same fight at the same k, in one thread and apart,
  matches pose for pose and decision for decision in Node and in the browser, through Fight,
  Replay, pause and a saved fork.

## 4. What crosses, and what it allocates

- [ ] What crosses is per decision, out and back, 20–60 times a second per fighter at today's
  rates, not per step. The body's numbers go into a ring of shared slots, as many as can be in
  flight in k steps, made when the seat is made and grown only as its contacts and senses grow,
  like the motor channel's numbers. A snapshot is then a copy into memory that is already there,
  and the copy reads it in place. A shared counter says which slots are filled and which are
  read. None of this allocates once the fight is running.
- The body's half whole is too much: 54 kB as text at a decision of the tuned Warrior, 2.9 ms to save, 1.6 to copy and 2.0 to
  load on a busy machine, against 7 ms for the decision (medians). Most of it is the view (19 kB), the actions (12), the navigator
  (11) and the motor (7).
- A decision reads little of it. Watching every plain field over two Warrior fights found 76 kinds of field read: the balance's
  reading, the view's hands, feet, head, trunk and ground, which actions are live, the gait, and the navigator's reach and fallen
  bodies. That is a floor: the watch does not see into maps, number arrays, frozen values or getters. So send what is read, as
  numbers in the slots, and have a check fail where a decision reads something that was not sent.
- [ ] The body's part of the state is plain data of any shape and crosses as text
  (`encodeExact`) or as a structured copy. Measure its bytes and its allocation per decision
  before choosing. If it is large, send only what changed since the last decision, or write the
  parts the decision reads into the shared slots as numbers. Compare with the fighter's own
  allocation per step ([the allocation ceilings](../reference/step-cost.md#allocation-ceilings)).
- [ ] The decision coming back is small (for an Option Mind, the Intent its chosen Options make)
  and what the Mind reports with it (`Said`) crosses only as it changes, as the motor replies'
  does now.

## 5. Measure in the browser

- [ ] On the Iris Xe laptop at full resolution, the 4 m empty-handed Warrior mirror at seed 0 with
  the delayed By tree preset: steps/s from step 600 to the verdict, the slowest 600-step window,
  and the world's sleep per step on motor commands. Compare against the same preset at 0, deciding
  apart against in one thread, and Fight against Replay. The target: the slowest window at 120
  drawn steps/s. If it falls short, report the per-step motor work, the motor reply of 3–4 ms a
  step, which stays on the fighter's own worker.
- [ ] Repeat for the crowd fight and a Crypt run. They have more fighters than workers, so
  decisions queue. Report the slowest windows and how often the world waited at t + k.

## 6. Make up for the delay, if strength drops

- [ ] If step 2 shows a delayed preset losing strength, try searching from where the fighter
  expects to be at t + k: the running Options' predicted exits at t + k. This is a Mind change
  and goes through a hub task, pickable beside the plain delayed preset and judged against it.
