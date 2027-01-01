# Deciding apart from moving

**Paused. Nothing here is started without the owner's word**: no need is shown. One against one the game holds 120 steps a
second with it and without; the crypt and a crowd are not read.

**The goal**: a steady 120 steps a second. The owner: "the implementation must be done in a simple and general way, without
any ad-hoc hard-coded hacks. for example, it shouldn't only work in the Arena, and it should be configurable"; "not all minds
will have slow thinking ... splitting those would not buy anything"; "i want communication between threads to be efficient",
with "low/zero steady state allocations and shared memory".

**Why the world can wait**: a fighter's worker carries out its decision every step and on some steps also makes the next one,
and cannot answer the next step until that is done ([thread.ts](../../src/app/apart/thread.ts)). A tree's decision has a
median of 5 to 8 ms and a 99th percentile of 14 to 33, for a step of 8.33.

**The idea**: a decision begun at step t takes effect at step t + k, never earlier or later, k being part of the Mind's config.
In one thread it is held until t + k; apart, another worker makes it while the body goes on. Which thread runs it changes
nothing of a bout. At k = 0 a Mind decides as it does today. It is for live play alone: offline, a bout's minds share the
world's thread, and the same work is done either way.

## What a decision sees: the moment it takes effect

A decision begun at t is made for the moment t + k and reads that moment, as nearly as it is known at t. So it is not k steps
later than today's.

- **The foe, exactly.** A fighter sees every other body .15 s late (`REACTION`, 18 steps), and the senses keep those frames
  (`createSenses`, [senses.ts](../../src/core/world/senses.ts)). What he is to be shown at t + k is the frame of step
  t + k - 18, which is in hand at t. The decision reads that one. What it acts on is still .15 s old as it takes effect, so he
  reacts no later than today and sees nothing sooner. It holds for every k up to the fighter's own reaction time; a longer k is
  refused, and so is any k for a character whose reaction time is 0.
- **What he has asked of himself, exactly**: `Asked` ([asked.ts](../../src/minds/option/situation/asked.ts)) already reads his
  skills as what is on its way will leave them.
- **His own body, foretold**: he feels it at once, so the next k steps of it are not in hand. Its place and facing are carried on
  by its speed and its turning: at 3 steps and 2 m/s, 5 cm.
- **What cannot be foretold**: a blow that lands on him, or a foot that slips, in those k steps. Balance and motor control answer it
  every step as now. The choice made before it stands until the next.
- **The clock is that moment's too**, and the predictors are asked as they are by a decision that takes effect at once: with the
  command's own delay and not k on top of it. So nothing fitted is fitted again.

**The delay on main does none of this.** It reads the foe as he is shown at t and then waits, so what it acts on is .15 s and k steps
old, and it tells the predictors of the longer delay. Its ratings (.025 s 1321, .0167 s 1159, none 1330, one reading each) are of
that, and say nothing of this.

## What is on main

- **An Option Mind's state in two halves**, its body's and its decision's (`OptionMindState`): a decision reads its body's half
  and writes nothing of it, and nothing that carries a decision out writes the decision's.
- **The delay** (`delay`, "Acts on a decision after" in the Mind editor), 0 unless set, which nothing uses. A save holds the
  decisions not yet in effect. If it is to go, `e0745420c`, `a0b01f974`, `2cbeee8b6` and `ba2e513d4` come out in that order.

## What is left

1. **The decision's view of t + k**, in one thread. The senses show one body at several ages already, one for each reaction time among
   the others (`shown`), so a deciding Mind is shown the others at its reaction time less k as well. Its skills and its guard go on
   reading them at the whole of it. At k = 0 no fingerprint case moves. A test holds that the foe a decision reads at t is, number for
   number, the one its body is shown at t + k.
2. **What it costs in strength**, through the hub's `ratings` task, at k = 3 steps beside the same fighter at 0, on two plays. Only what
   is foretold of his own body can cost anything, so where strength drops that is what is bettered.
3. **A deciding worker for each fighter with a delay**, holding the decision's half of the state for the whole fight. None is begun on
   main. Only where the page is cross-origin isolated. The same fight in one thread and apart must match pose for pose, through Fight,
   Replay, pause and a saved fork.
4. **What crosses, without allocating**: the body's half whole is too much, 54 kB as text and 2 to 3 ms each to save and load. A
   decision reads some 76 kinds of field of it, so send those as numbers in shared slots, and have a check fail where a
   decision reads something that was not sent.
5. **Read in the browser**: the slowest 600-step window at 120 drawn steps a second, one against one, in the crowd fight and in a
   Crypt run.
