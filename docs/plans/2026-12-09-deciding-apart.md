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

**The idea**: a decision made at step t takes effect at step t + k, never earlier or later, k being part of the Mind's config.
In one thread it is held until t + k; apart, another worker makes it while the body goes on. Which thread runs it changes
nothing of a bout. At k = 0 a Mind decides as it does today.

## What is on main

- **An Option Mind's state in two halves**, its body's and its decision's (`OptionMindState`): a decision reads its body's half
  and writes nothing of it, and nothing that carries a decision out writes the decision's.
- **The delay** (`delay`, "Acts on a decision after" in the Mind editor), 0 unless set, which nothing uses. A save holds the
  decisions not yet in effect. If it is to go, `e0745420c`, `a0b01f974`, `2cbeee8b6` and `ba2e513d4` come out in that order.

## What is left

1. **What a delay costs in strength**, through the hub's `ratings` task, beside the same fighter at 0. One reading each: .025 s
   rated 1321, .0167 s 1159, none 1330, which settles nothing.
2. **A deciding worker for each fighter with a delay** (begun, unproved, at `405d821a4`), holding the decision's half of the state
   for the whole fight. Only where the page is cross-origin isolated; Node's lanes gain nothing from it. The same fight in one
   thread and apart must match pose for pose, through Fight, Replay, pause and a saved fork.
3. **What crosses, without allocating**: the body's half whole is too much, 54 kB as text and 2 to 3 ms each to save and load. A
   decision reads some 76 kinds of field of it, so send those as numbers in shared slots, and have a check fail where a
   decision reads something that was not sent.
4. **Read in the browser**: the slowest 600-step window at 120 drawn steps a second, one against one, in the crowd fight and in a
   Crypt run.
5. **If strength drops**, search from where the fighter expects to be at t + k.
